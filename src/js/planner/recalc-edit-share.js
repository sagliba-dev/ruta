"use strict";
/* ============ HOURS, RECALC, SKIP/SWAP, SHARE, LITE ============ */
const been=new Set(LS.get("tilt_been",[]));
let LITE=LS.get("tilt_lite",innerWidth<900&&(navigator.deviceMemory||8)<=4);
// Typical opening hours by stop type. A stop can override with h:"HH:MM-HH:MM". Unverified, so riders are told to confirm.
const H_DEF={coffee:"07:00-20:00",food:"10:00-21:00",heritage:"08:00-17:00",viewpoint:"00:00-24:00",beach:"00:00-24:00"};
function hrsOf(s){return s.h||H_DEF[(s.t||[])[0]]||"00:00-24:00"}
function openCheck(s,clk){const h=hrsOf(s),m=h.match(/(\d+):(\d+)-(\d+):(\d+)/);if(!m)return null;const o=+m[1]*60+ +m[2],c=+m[3]*60+ +m[4],x=((clk%1440)+1440)%1440;if(o===0&&c>=1440)return null;return x>=o&&x<=c-15?null:h}
function recalc(P){
  const {inp,S,R,seq}=P,kmpl=+prof.kmpl;
  const [sh,sm]=inp.stime.split(":").map(Number),t0=sh*60+sm;
  let km=0,pp=S;seq.forEach(s=>{km+=hav(pp,s)*R.rf;pp=s});km+=hav(pp,S)*R.rf;
  const rideH=km/R.spd,dwell=seq.reduce((a,s)=>a+s.w,0),tot=rideH*60+Math.floor(rideH/2)*20+dwell;
  const needDays=Math.max(1,Math.ceil(tot/(inp.hpd*60)));
  const fuelL=km/kmpl,fuel=fuelL*inp.fuelp,stops=seq.reduce((a,s)=>a+s.c,0),lodge=(needDays-1)*1200;
  P.best={...(P.best||{}),km,tot,needDays,fuelL,fuel,stops,lodge,cost:fuel+stops+lodge};
  const best=P.best,ev=[],range=kmpl*(+prof.tank||5.5)*.85,closed=[];
  let clock=t0,day=1,dayMin=0,riding=0,sinceFuel=0,pos=S,fuelStops=0;
  const push=(type,title,sub,color,extra)=>ev.push({t:clock,day,type,title,sub,color,...extra});
  push("start","Depart - "+S.n,"Full tank, helmet check","var(--ink)",{lat:S.lat,lon:S.lon});
  const route=[...seq,{...S,n:S.n,w:0,isEnd:true,t:[]}];
  route.forEach((p,i)=>{
    const k=hav(pos,p)*R.rf,mins=k/R.spd*60;
    if(sinceFuel+k>range){clock+=8;dayMin+=18;push("fuel","Fuel stop","Tank range reached - ~"+Math.round(range)+" km","var(--ink)",{lat:pos.lat,lon:pos.lon});clock+=10;sinceFuel=0;fuelStops++}
    clock+=mins;dayMin+=mins;riding+=mins;sinceFuel+=k;
    const cl=p.isEnd?null:openCheck(p,clock);if(cl)closed.push(p.n+" (typical "+cl+")");
    push("arrive",(p.isEnd?"Back at ":"Arrive - ")+p.n,Math.round(k)+" km leg"+(p.isEnd?"":" - "+p.w+" min stop"),p.isEnd?"var(--ink)":(p.t&&p.t[0]?CATS[p.t[0]].c:"#667085"),{lat:p.lat,lon:p.lon,dest:!p.isEnd,tags:p.t,ref:p,si:p.isEnd?null:i,warn:cl?"May be closed when you arrive (typical hours "+cl+", not verified)":""});
    if(!p.isEnd){clock+=p.w;dayMin+=p.w;riding=Math.max(0,riding-p.w/2)}
    if(riding>=120&&!p.isEnd){push("rest","Mandatory fatigue rest","20 min - water, stretch","#98A2B3");clock+=20;dayMin+=20;riding=0}
    if(!p.isEnd&&dayMin>=inp.hpd*60&&day<best.needDays){push("sleep","Overnight stay","Rest early - \u20B11,200 est.","#6E56CF");day++;clock=t0+(day-1)*1440;dayMin=0;riding=0}
    pos=p;
  });
  let sc=100,notes=[];
  const nightMin=ev.filter(e=>e.type==="arrive"&&((e.t%1440)>1080||(e.t%1440)<300)).length;
  if(nightMin){sc-=nightMin*10;notes.push("Arrivals after dark")}
  if(inp.hpd>8){sc-=10;notes.push("Long riding days")}
  const hz=hazards.filter(h=>seq.some(s=>hav(s,h)<12)||hav(S,h)<12);
  if(hz.length){sc-=hz.length*6;notes.push(hz.length+" reported hazard"+(hz.length>1?"s":"")+" nearby")}
  if(inp.curv)notes.push("Twisty mode: highways avoided and the curviest road within about 25% extra distance is chosen. Expect a slower average speed.");
  if(closed.length)notes.push("Possibly closed on arrival: "+closed.join(", ")+". Skip, swap, or change your start time.");
  if(best.needDays>1&&inp.hpd<=6)sc+=3;
  P.ev=ev;P.notes=notes;P.fuelStops=fuelStops;P.safety=Math.max(35,Math.min(100,sc));
}
async function applyEdit(P,msg){
  recalc(P);const ok=await fetchRoad(P);if(!ok){delete P.path;delete P.bounds;delete P.legTo;P.steps=[];P.toll=[]}
  plan=P;LS.set("tilt_last",plan);$("#hdrInfo").textContent=Math.round(P.roadKm||P.best.km)+" km ride";
  renderTrip();renderSheet();if(mapReady)drawPlan(true);toast(msg)
}
function skipMenu(i){
  if(G.on)return toast("End the guide first");const s=plan.seq[i];
  openModal(`<h2>${esc(s.n)}</h2><p style="color:var(--mut);margin:4px 0 14px">The rest of your route stays the same.</p>
  <button class="btn" onclick="dropStop(${i},true)">I've been here. Remove it</button>
  <button class="btn ghost" style="margin-top:10px" onclick="dropStop(${i},false)">Skip it this trip</button>
  <button class="btn ghost" style="margin-top:10px" onclick="swapStop(${i})">Swap for a similar stop</button>
  <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Cancel</button>`)
}
async function dropStop(i,visited){
  closeModal();if(plan.seq.length<2)return toast("Keep at least one stop");
  const s=plan.seq[i];if(visited){been.add(s.n);LS.set("tilt_been",[...been])}
  await applyEdit({...plan,seq:plan.seq.filter((_,j)=>j!==i)},s.n+" removed")
}
async function swapStop(i){
  const s=plan.seq[i],used=new Set(plan.seq.map(x=>x.n));
  const n=DEST.filter(d=>!used.has(d.n)&&!been.has(d.n)&&d.t[0]===s.t[0]&&(plan.inp.dir==="A"||d.d===plan.inp.dir)&&hav(plan.S,d)*plan.R.rf<=plan.inp.maxkm*.6)
    .sort((a,b)=>hav(s,a)-hav(s,b)).find(d=>plan.best.cost-s.c+d.c<=plan.inp.budget);
  closeModal();if(!n)return toast("No similar stop fits your budget");
  const seq=plan.seq.slice();seq[i]={...n,score:s.score||1};await applyEdit({...plan,seq},s.n+" swapped for "+n.n)
}
const loginAsk=(h,p)=>openModal(`<h2>${h}</h2><p style="color:var(--mut);margin:4px 0 14px">${p}</p><button class="btn" onclick="closeModal();logout()">Log in</button><button class="btn ghost" style="margin-top:10px" onclick="closeModal();logout(true)">Create account</button><button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Not now</button>`);
function shareGroup(){
  if(!sess||sess.guest)return loginAsk("Log in to share","Sharing a ride with friends needs an account, so your group knows who it came from.");
  const d={s:{n:plan.S.n,lat:plan.S.lat,lon:plan.S.lon},q:plan.seq.map(s=>s.n),i:plan.inp,by:sess.name||"A rider"};
  const link=location.href.split("#")[0]+"#ride="+btoa(unescape(encodeURIComponent(JSON.stringify(d))));
  if(navigator.share)navigator.share({title:"Ride with me on RUTA",text:"Join my planned ride",url:link}).catch(()=>{});else{try{navigator.clipboard.writeText(link)}catch(e){}toast("Invite link copied")}
}
async function importRide(){
  const m=location.hash.match(/^#ride=(.+)$/);if(!m)return;
  if(!sess||sess.guest)return loginAsk("Log in to open this ride","A friend shared a ride with you. Log in or create an account to open it.");
  try{
    const d=JSON.parse(decodeURIComponent(escape(atob(m[1]))));const cc=+prof.cc||150,R=rules(cc),i=d.i||{};
    const seq=d.q.map(n=>DEST.find(x=>x.n===n)).filter(Boolean).map(x=>({...x,score:1}));if(!seq.length)throw 0;
    const S=Object.values(STARTS).find(x=>x.n===d.s.n)||{n:"Shared start",lat:+d.s.lat,lon:+d.s.lon};if(!isFinite(S.lat)||!isFinite(S.lon))throw 0;
    const inp={dir:["A","N","S"].includes(i.dir)?i.dir:"A",start:"shared",maxkm:clamp(+i.maxkm||500,LIMITS.km[0],LIMITS.km[1]),days:clamp(+i.days||1,LIMITS.days[0],LIMITS.days[1]),hpd:8,budget:+i.budget||5000,fuelp:62,stime:/^\d\d:\d\d$/.test(i.stime)?i.stime:"06:00",curv:0,cats:[]};
    history.replaceState(null,"",location.pathname);go("map");
    await applyEdit({inp,S,seq,cc,R,at:Date.now()},"Ride from "+String(d.by||"a friend").slice(0,30)+" loaded");setTimeout(()=>{resize();setupScene()},90)
  }catch(e){toast("That share link is not valid")}
}
function applyLite(){
  if(!map)return;try{map.setMaxPitch(LITE?0:70);if(LITE)map.setPitch(0);if(map.setPixelRatio)map.setPixelRatio(LITE?Math.min(devicePixelRatio,1.5):devicePixelRatio)}catch(e){}
  const b=$("#liteb");if(b){b.style.background=LITE?"var(--ink)":"";b.style.color=LITE?"var(--bg)":""}
}
function rulesChips(cc){const r=rules(cc);return `<span><b>${cc}cc</b> detected</span><span>${r.toll?"Tollways allowed":"<b>No tollways</b>"}</span><span>Road ×<b>${r.rf}</b></span><span>Avg <b>${r.spd}</b> km/h</span>`}
