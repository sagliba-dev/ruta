"use strict";
/* ============ LIVE GPS GUIDE (real position, no simulation) ============ */
const rad=Math.PI/180;
const hm=(a,b)=>{const R=6371000,dl=(b[1]-a[1])*rad,dn=(b[0]-a[0])*rad,x=Math.sin(dl/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const brg=(a,b)=>{const dn=(b[0]-a[0])*rad,y=Math.sin(dn)*Math.cos(b[1]*rad),x=Math.cos(a[1]*rad)*Math.sin(b[1]*rad)-Math.sin(a[1]*rad)*Math.cos(b[1]*rad)*Math.cos(dn);return(Math.atan2(y,x)/rad+360)%360};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const HZ_ON=new Set(Object.keys(HAZ_TYPES));
const G={on:false,leg:0,legs:[],wid:null,mk:null,added:false,path:[],cum:[],total:0,steps:[],stops:[],i:0,s:0,pos:null,hd:0,v:0,maxv:0,follow:true,ov:false,off:0,t0:0,trav:0,lt:0,lastCam:0,lastDone:0,rr:false,wl:null};
const NAV='<svg viewBox="0 0 34 34" width="34" height="34"><circle cx="17" cy="17" r="16" fill="#FF5A1F" stroke="#fff" stroke-width="3"/><path d="M17 7l7 18-7-4-7 4z" fill="#fff"/></svg>';
const dfmt=d=>d<1000?Math.max(10,Math.round(d/10)*10)+" m":(d/1000).toFixed(1)+" km";
const mfmt=m=>m<60?Math.max(1,Math.round(m))+" min":Math.floor(m/60)+" h "+String(Math.round(m%60)).padStart(2,"0")+" min";
const ANG={"straight":0,"slight right":45,"right":90,"sharp right":135,"uturn":180,"sharp left":-135,"left":-90,"slight left":-45};
const VERB={"straight":"Continue straight","slight right":"Bear right","slight left":"Bear left","right":"Turn right","left":"Turn left","sharp right":"Sharp right","sharp left":"Sharp left","uturn":"Make a U-turn"};
function gArrow(st){
  if(st.type==="arrive")return'<path d="M12 21s6-5.500 6-11a6 6 0 1 0-12 0c0 5.500 6 11 6 11z"/><circle cx="12" cy="10" r="2"/>';
  if(st.type==="roundabout"||st.type==="rotary")return'<circle cx="12" cy="14" r="5"/><path d="M12 9V3M9 6l3-3 3 3"/>';
  const a=ANG[st.mod]??0;return`<g transform="rotate(${a} 12 12)"><path d="M12 20V5M6 11l6-6 6 6"/></g>`}
function gTxt(st){
  if(st.type==="arrive")return"Arrive at your stop";
  if(st.type==="roundabout"||st.type==="rotary")return"Roundabout"+(st.name?" · "+st.name:"");
  const v=VERB[st.mod]||"Continue";return v+(st.name?" onto "+st.name:"")}
function gBuild(){
  ensureLegs(plan);
  G.path=planPath();G.cum=[0];for(let i=1;i<G.path.length;i++)G.cum[i]=G.cum[i-1]+hm(G.path[i-1],G.path[i]);G.total=G.cum[G.cum.length-1];
  const B=plan.bounds,T=plan.legTo;
  G.legs=B.map((b,k)=>({a:k?B[k-1]:0,b:Math.min(b,G.path.length-1),to:T[k]}));
  const near=(ll,a,b)=>{let bi=a,bd=1e12;for(let j=a;j<=b;j++){const d=hm(G.path[j],ll);if(d<bd){bd=d;bi=j}}return bi};
  G.steps=(plan.steps||[]).filter(x=>x.type!=="depart"&&G.legs[x.leg]).map(x=>{const L=G.legs[x.leg];return{...x,s:G.cum[near(x.loc,L.a,L.b)]}});
}
/* current leg = the first leg whose target stop is not done yet (the last leg is the way back) */
function gCur(){const k=G.legs.findIndex(L=>L.to<0||!G.stops[L.to].done);return k<0?G.legs.length-1:k}
function gAdvance(){
  G.leg=gCur();const L=G.legs[G.leg];G.i=L.a;G.s=G.cum[L.a];G.off=0;
  if(mapReady&&map.getSource("done"))map.getSource("done").setData(EMPTY);
  paintLegs();
}
/* snap the rider to the CURRENT leg only, so an out-and-back road can never jump the guide to another leg */
function gSnap(lat,lon){
  const L=G.legs[G.leg],P=G.path,c=G.cum,k=Math.cos(lat*rad)*111320,m=110540;
  const seg=i=>{const ax=(P[i][0]-lon)*k,ay=(P[i][1]-lat)*m,dx=(P[i+1][0]-P[i][0])*k,dy=(P[i+1][1]-P[i][1])*m,l=dx*dx+dy*dy,t=l?clamp(-(ax*dx+ay*dy)/l,0,1):0;return{d:Math.hypot(ax+dx*t,ay+dy*t),i,t}};
  let best=null;const scan=(a,b)=>{for(let i=a;i<b;i++){const r=seg(i);if(!best||r.d<best.d)best=r}};
  scan(Math.max(L.a,G.i-5),Math.min(L.b,G.i+250));
  if(!best||best.d>60)scan(L.a,L.b);
  if(!best)return{d:1e9,i:L.a,t:0,s:c[L.a]};
  return{...best,s:c[best.i]+best.t*(c[best.i+1]-c[best.i])};
}
function simStart(){
  if(!plan){toast("Generate a route first");return}
  if(!mapReady){toast("The map isn't loaded yet");return}
  if(!plan.path){toast("Road data isn't loaded. Generate the route again while online.");return}
  const ck=["Helmet strap fastened","Gloves, jacket and closed shoes","Tire pressure and tread","Brake and signal lights work","Chain, oil and coolant","Phone mounted, power bank charged"];
  openModal(`<div class="pre"><h2>Ride safe</h2>  <div class="lbl">Before you ride</div>${ck.map(c=>`<label class="ck"><input type="checkbox" class="pck"><span>${c}</span></label>`).join("")}
  <div class="lbl" style="margin-top:14px">Emergency contact</div>
  <div class="row"><div class="field"><label class="lbl" for="ecN">Name</label><input id="ecN" placeholder="Contact name" value="${esc(prof.ecN||"")}"></div><div class="field"><label class="lbl" for="ecP">Phone</label><input id="ecP" type="tel" placeholder="e.g. 0917 123 4567" value="${esc(prof.ecP||"")}"></div></div>
  <button class="btn" id="goG" disabled style="margin-top:14px">Start guide</button><button class="btn ghost" style="margin-top:8px" onclick="closeModal()">Cancel</button></div>`);
  const upd=()=>{$("#goG").disabled=!$$(".pck").every(x=>x.checked)};$$(".pck").forEach(x=>x.onchange=upd);
  $("#goG").onclick=()=>{prof.ecN=val("ecN").trim();prof.ecP=val("ecP").trim();prof.ec=[prof.ecN,prof.ecP].filter(Boolean).join(" · ");LS.set("tilt_prof",prof);try{renderGarage()}catch(e){}beginGuide()};
}
function beginGuide(){
  closeModal();if(!navigator.geolocation){toast("GPS isn't available on this device");return}
  gBuild();Object.assign(G,{on:true,pend:[],rvd:new Set(),sr:{},i:0,s:0,pos:null,hd:0,v:0,maxv:0,follow:true,ov:false,off:0,trav:0,t0:Date.now(),lt:0,lastCam:0,lastDone:0,rr:false,added:false,fin:false,leg:0});G.stops=plan.seq.map((p,i)=>({p,i,done:false,skipped:false}));
  if(!G.mk){const w=document.createElement("div");w.innerHTML=NAV;G.mk=new maplibregl.Marker({element:w.firstChild,rotationAlignment:"map",pitchAlignment:"map"})}
  if(userMk)userMk.getElement().style.display="none";
  $("#app").classList.add("sim");$("#s-map").classList.add("sim");go("map");setTimeout(resize,30);
  $("#gOv").textContent="Overview";$("#gSpd").textContent="0";$("#gDist").textContent="–";$("#gStreet").textContent="Waiting for GPS…";$("#gArw").innerHTML='<path d="M12 20V5M6 11l6-6 6 6"/>';
  $("#gEta").textContent=mfmt(plan.roadMin||G.total/1000*1.5)+" · "+(G.total/1000).toFixed(1)+" km";$("#gNext").textContent="Drive to the highlighted line to begin";
  $("#gWait").textContent="Waiting for GPS… allow location access";$("#gWait").style.display="block";
  G.wid=navigator.geolocation.watchPosition(gFix,gErr,{enableHighAccuracy:true,maximumAge:1000,timeout:20000});
  try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>G.wl=l).catch(()=>{})}catch(e){}
  map.easeTo({pitch:50,zoom:14,duration:800});paintLegs();
}
function gErr(e){if(!G.on)return;const w=$("#gWait");w.style.display="block";w.textContent=e.code===1?"Location is blocked. RUTA needs GPS to guide you. Allow it in your browser settings.":"Waiting for a GPS signal…"}
function gFix(p){
  if(!G.on||!map)return;
  const lat=p.coords.latitude,lon=p.coords.longitude,now=performance.now(),acc=p.coords.accuracy||0,w=$("#gWait");
  if(acc>80){w.style.display="block";w.textContent="Getting a precise GPS fix…";return}
  w.style.display="none";
  const prev=G.pos;G.pos=[lon,lat];
  let v=(p.coords.speed!=null&&!isNaN(p.coords.speed))?p.coords.speed*3.6:null;
  if(prev){const d=hm(prev,G.pos);if(d>Math.max(5,acc*.5)&&d<300)G.trav+=d;if(v==null&&G.lt)v=d/Math.max(.5,(now-G.lt)/1000)*3.6;if((p.coords.heading==null||isNaN(p.coords.heading))&&d>4)G.hd=brg(prev,G.pos)}
  if(p.coords.heading!=null&&!isNaN(p.coords.heading)&&(v||0)>4)G.hd=p.coords.heading;
  G.lt=now;G.v=v||0;G.maxv=Math.max(G.maxv,G.v);
  const sn=gSnap(lat,lon);G.i=sn.i;G.s=sn.s;
  G.off=sn.d>Math.max(60,acc*1.5)?G.off+1:0;
  if(G.off>=8&&!G.rr)gReroute();
  let L=G.legs[G.leg];
  /* a stop counts as reached only when the rider arrives at the END of its own leg (or is within 100 m of it) */
  if(L&&L.to>=0){const x=G.stops[L.to];
    if(!x.done&&(hm(G.pos,[x.p.lon,x.p.lat])<100||(G.cum[L.b]-G.s<50&&sn.d<60))){x.done=true;G.pend.push(x.i);toast("Arrived · "+x.p.n);gAdvance();L=G.legs[G.leg]}}
  if(!G.added){G.mk.setLngLat(G.pos).addTo(map);G.added=true}
  G.mk.setLngLat(G.pos).setRotation(G.hd);
  if(mapReady){
    if(G.follow&&!G.ov&&now-G.lastCam>(LITE?1400:700)){G.lastCam=now;map.easeTo({center:G.pos,bearing:G.hd,pitch:55,zoom:clamp(17.4-G.v/60,15.2,17.4),padding:{top:Math.round(innerHeight*.28),bottom:0,left:0,right:0},duration:900,easing:x=>x})}
    if(now-G.lastDone>2500&&map.getSource("done")){G.lastDone=now;map.getSource("done").setData({type:"Feature",geometry:{type:"LineString",coordinates:G.path.slice(L.a,G.i+1).concat([G.pos])}})}
  }
  gHud();gMaybeReview();
  if(L.to<0&&(hm(G.pos,[plan.S.lon,plan.S.lat])<120||(G.cum[L.b]-G.s<50&&sn.d<60)))endGuide(true);
}
function gHud(){
  const L=G.legs[G.leg],nx=G.steps.find(x=>x.leg===G.leg&&x.s>G.s+10),legLeft=Math.max(0,G.cum[L.b]-G.s);
  if(nx){$("#gDist").textContent=dfmt(nx.s-G.s);$("#gStreet").textContent=gTxt(nx);$("#gArw").innerHTML=gArrow(nx)}
  else{$("#gDist").textContent=dfmt(legLeft);$("#gStreet").textContent=L.to>=0?"Continue to stop "+(L.to+1):"Continue to "+plan.S.n;$("#gArw").innerHTML='<path d="M12 20V5M6 11l6-6 6 6"/>'}
  const rem=Math.max(0,G.total-G.s),base=plan.roadMin||G.total/1000*1.5;
  $("#gEta").textContent=mfmt(rem/G.total*base)+" · "+(rem/1000).toFixed(1)+" km";
  $("#gNext").textContent=L.to>=0?`Stop ${L.to+1}: ${plan.seq[L.to].n} · ${dfmt(legLeft)}`:"Heading back to "+plan.S.n;
  $("#gSkip").style.display=L.to>=0?"":"none";
  $("#gSpd").textContent=Math.round(G.v);
  let al="",wc="";
  if(G.off>=3){al="Off route · return to the highlighted line";wc=""}
  else{const hz=hazards.filter(h=>HZ_ON.has(h.type)).map(h=>({h,d:hm(G.pos,[h.lon,h.lat])})).filter(x=>x.d<350).sort((a,b)=>a.d-b.d)[0];if(hz){al="⚠ "+HAZ_TYPES[hz.h.type].n+" · "+Math.round(hz.d)+" m";wc="w"}}
  const a=$("#hAlert");if(G.rr)al="Recalculating…";a.textContent=al;a.classList.toggle("on",!!al);a.classList.toggle("w",wc==="w"&&!G.rr);
}
/* Re-route from the rider's real position through the stops that are still left, in the planned order. */
async function gReroute(){
  if(G.rr||!G.pos)return;G.rr=true;gHud();
  const rest=G.stops.filter(x=>!x.done);
  const r=await osrm([{lon:G.pos[0],lat:G.pos[1],n:"You"},...rest.map(x=>x.p),plan.S],plan.R||rules(+prof.cc||150));
  if(r&&G.on){
    plan.path=r.path;plan.steps=r.steps;plan.roadKm=r.km;plan.roadMin=r.min;plan.bounds=r.bounds;plan.legTo=rest.map(x=>x.i).concat(-1);
    gBuild();gAdvance();setLegs();
  }else if(G.on)toast("Couldn't recalculate. Head back to the highlighted line.");
  G.rr=false;G.off=0;
}
function gSkip(){
  const L=G.legs[G.leg];if(!G.on||!L||L.to<0)return;const x=G.stops[L.to];
  openModal(`<h2>Skip this stop?</h2><p style="color:var(--mut);margin:4px 0 14px">${esc(x.p.n)} is dropped from this ride and RUTA routes you to the next stop.</p><button class="btn" id="skYes">Skip stop</button><button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Keep going</button>`);
  $("#skYes").onclick=()=>{closeModal();const c=G.legs[G.leg],y=c&&c.to>=0?G.stops[c.to]:null;if(!y||y.done)return;y.done=true;y.skipped=true;gAdvance();gReroute()};
}
function gRecenter(){G.follow=true;G.ov=false;$("#gOv").textContent="Overview";paintLegs();if(G.pos)map.easeTo({center:G.pos,bearing:G.hd,pitch:55,zoom:16.5,padding:{top:Math.round(innerHeight*.28),bottom:0,left:0,right:0},duration:700})}
function gOverview(){
  if(!G.on)return;if(G.ov){gRecenter();return}
  G.ov=true;G.follow=false;paintLegs();$("#gOv").textContent="Resume";const b=new maplibregl.LngLatBounds();
  for(let i=G.i;i<G.path.length;i+=5)b.extend(G.path[i]);if(G.pos)b.extend(G.pos);
  map.setPadding({top:0,bottom:0,left:0,right:0});map.fitBounds(b,{padding:{top:120,bottom:130,left:40,right:40},pitch:0,bearing:0,duration:900,maxZoom:15});
}
function endGuide(fin){
  if(!G.on)return;G.on=false;
  if(G.wid!=null)navigator.geolocation.clearWatch(G.wid);G.wid=null;
  try{G.wl&&G.wl.release()}catch(e){}G.wl=null;
  if(G.mk)G.mk.remove();G.added=false;
  $("#app").classList.remove("sim");$("#s-map").classList.remove("sim");$("#hAlert").classList.remove("on");
  if(userMk)userMk.getElement().style.display="";
  paintLegs();
  if(mapReady){map.setPadding({top:0,bottom:0,left:0,right:0});needFit=true;setTimeout(()=>{resize();tryFit()},60)}
  if(fin!=="silent")rideReview(fin===true);
}
/* the screen-lock request is dropped when the tab is hidden, so ask again when the rider returns */
document.addEventListener("visibilitychange",()=>{if(G.on&&document.visibilityState==="visible"&&navigator.wakeLock)navigator.wakeLock.request("screen").then(l=>G.wl=l).catch(()=>{})});
function exitSim(){endGuide("silent")}

/* ---- required reviews: each stop on arrival, whole ride at the end ---- */
const RSC=[0,20,42,57,72,90];let RVS={};
let ridesRv=LS.get("tilt_rides",{}),hist=LS.get("tilt_hist",[]);
function finishRide(lv,text){
  hist.unshift({id:Date.now(),title:plan.S.n+" route",at:Date.now(),km:+(G.trav/1000).toFixed(1),min:Math.max(1,Math.round((Date.now()-G.t0)/60000)),top:Math.round(G.maxv),done:!!G.fin,lv,text:text||"",
    stops:plan.seq.map((x,i)=>({n:x.n,lv:G.sr[i]||0,reached:!!(G.stops[i]&&G.stops[i].done&&!G.stops[i].skipped)}))});
  hist=hist.slice(0,30);LS.set("tilt_hist",hist);
  resetPlan();toast("Ride saved to History in Menu");
}
function resetPlan(){
  plan=null;LS.set("tilt_last",null);cats.clear();
  ["maxkm","days","budget"].forEach(id=>$("#"+id).value="");$("#twisty").checked=false;if(window.clearTime)window.clearTime();
  $("#hdrInfo").textContent="No ride yet";
  if(mapReady){map.getSource("route").setData(EMPTYFC);map.getSource("done").setData(EMPTY);drawPlan(false);
    map.easeTo({center:userPos?[userPos.lon,userPos.lat]:[121,14.6],zoom:userPos?12:9,pitch:0,bearing:0,duration:800})}
  renderPlan();renderSheet();renderTrip();renderMenu();go("plan");
}
function histHtml(){
  const rows=hist.length?hist.map(h=>`<div class="list-item" style="align-items:flex-start"><div style="display:flex;gap:10px">${emo(RSC[h.lv]||57,34)}<div><b>${esc(h.title)}</b><br><small style="color:var(--mut)">${new Date(h.at).toLocaleDateString()} · ${h.km} km · ${mfmt(h.min)}${h.done?"":" · ended early"}</small><div style="font-size:calc(13px*var(--ts));margin-top:2px">${h.stops.map(x=>esc(x.n)).join(" → ")}</div>${h.text?`<div style="font-size:calc(13px*var(--ts));color:var(--mut);margin-top:2px">“${esc(h.text)}”</div>`:""}</div></div></div>`).join(""):`<div style="color:var(--mut);padding:6px 0">No rides yet. Finished rides show up here.</div>`;
  return`<div class="card"><div class="lbl"><span>Ride history</span><span>${hist.length}</span></div>${rows}</div>`;
}
const loopKey=()=>plan.S.n+"|"+plan.seq.map(x=>x.n).join(",");
const emBtns=()=>[1,2,3,4,5].map(n=>`<button type="button" data-lv="${n}" aria-label="${LBLS[n]}">${emo(RSC[n],36)}<span>${LBLS[n]}</span></button>`).join("");
const bindEm=()=>$$(".emrow").forEach(r=>[...r.children].forEach(b=>b.onclick=()=>{RVS[r.dataset.i]=+b.dataset.lv;[...r.children].forEach(x=>x.classList.toggle("on",x===b))}));
const mkRev=(lv,t)=>{t=(t||"").trim().slice(0,300);const em=(lv-3)/2;return{text:t,s:t.length>=4?clamp(.5*em+.5*sentiment(t),-1,1):em,lv,at:Date.now(),who:sess?sess.name:"Rider"}};
function gMaybeReview(){if(MLOCK||!G.pend.length||G.v>8)return;stopReview(G.pend.shift())}
function stopReview(i){
  const st=plan.seq[i];RVS={};MLOCK=true;
  openModal(`<h2>You've arrived</h2><p style="margin:2px 0 6px"><b>${i+1}. ${esc(st.n)}</b></p><div class="lbl" style="margin-top:10px">How was this stop?</div>
  <div class="emrow" data-i="${i}">${emBtns()}</div><textarea id="rvT${i}" style="height:72px" placeholder="Comment on this stop (optional)"></textarea>
  <button class="btn" style="margin-top:12px" onclick="postStop(${i})">Post review</button>`);bindEm();
}
function postStop(i){
  if(!RVS[i])return toast("Tap an emoji to rate this stop");
  const st=plan.seq[i];(revs[st.n]=revs[st.n]||[]).push(mkRev(RVS[i],document.getElementById("rvT"+i).value));
  G.rvd.add(i);G.sr[i]=RVS[i];LS.set("tilt_rev",revs);MLOCK=false;closeModal();toast("Review posted. Ride safe");if(mapReady)drawPlan(false);
}
function rideReview(done){
  RVS={};MLOCK=true;G.fin=!!done;const km=(G.trav/1000).toFixed(1),min=Math.max(1,Math.round((Date.now()-G.t0)/60000)),vis=G.stops.filter(x=>x.done&&!x.skipped&&!G.rvd.has(x.i));
  openModal(`<h2>${done?"You made it. Ride complete":"Ride ended"}</h2>
  <div class="stat" style="margin:10px 0"><div><b>${km}</b><small>km ridden</small></div><div><b>${mfmt(min)}</b><small>ride time</small></div><div><b>${Math.round(G.maxv)}</b><small>top km/h</small></div></div>
  ${vis.length?`<div class="lbl">Rate the stops you haven't reviewed</div>`+vis.map(x=>`<div class="card soft" style="margin:8px 0"><b>${x.i+1}. ${esc(x.p.n)}</b><div class="emrow" data-i="${x.i}">${emBtns()}</div><textarea id="rvT${x.i}" style="height:64px" placeholder="Comment on this stop (optional)"></textarea></div>`).join(""):""}
  <div class="lbl" style="margin-top:14px">Whole ride experience</div>
  <div class="card soft" style="margin:8px 0"><div class="emrow" data-i="W">${emBtns()}</div><textarea id="rvW" style="height:64px" placeholder="How was the whole ride? (optional)"></textarea></div>
  <button class="btn" onclick="postRide()">Post review</button>`);bindEm();
}
function postRide(){
  const vis=G.stops.filter(x=>x.done&&!x.skipped&&!G.rvd.has(x.i));
  if(vis.some(x=>!RVS[x.i])||!RVS.W)return toast("Rate every stop and the whole ride to continue");
  vis.forEach(x=>{const st=plan.seq[x.i];(revs[st.n]=revs[st.n]||[]).push(mkRev(RVS[x.i],document.getElementById("rvT"+x.i).value));G.rvd.add(x.i);G.sr[x.i]=RVS[x.i]});
  const k=loopKey(),w=mkRev(RVS.W,document.getElementById("rvW").value);w.km=+(G.trav/1000).toFixed(1);(ridesRv[k]=ridesRv[k]||[]).push(w);
  LS.set("tilt_rev",revs);LS.set("tilt_rides",ridesRv);MLOCK=false;closeModal();finishRide(RVS.W,w.text);
}
function rideRevHtml(){
  const l=ridesRv[loopKey()]||[];if(!l.length)return"";const a=50+50*(l.reduce((x,r)=>x+r.s,0)/l.length);
  return`<div class="lbl" style="margin-top:14px"><span>Whole-ride reviews (${l.length})</span></div><div style="display:flex;gap:10px;align-items:center;margin-bottom:6px">${emo(a,34)}<b>${LBL(a)}</b></div>`+l.slice(-3).reverse().filter(r=>r.text).map(r=>`<div class="list-item" style="align-items:flex-start"><div style="display:flex;gap:10px">${emo(50+50*r.s,24)}<div>${esc(r.text)}<br><small style="color:var(--mut)">${esc(r.who)} · ${new Date(r.at).toLocaleDateString()}</small></div></div></div>`).join("")}
