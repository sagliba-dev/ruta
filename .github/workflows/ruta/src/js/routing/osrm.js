"use strict";
/* ============ REAL ROADS (OSRM demo router) ============ */
function slim(coords,total){const minD=Math.max(12,total/7000),out=[coords[0]];let acc=0;
  for(let i=1;i<coords.length;i++){acc+=hm(coords[i-1],coords[i]);if(acc>=minD||i===coords.length-1){out.push([+coords[i][0].toFixed(5),+coords[i][1].toFixed(5)]);acc=0}}return out}
/* Shortest, safest road: every leg asks OSRM for alternatives, then keeps the one with the lowest
   distance + hazard penalty (20 km per reported hazard within ~300 m of the road). */
function hzPenalty(coords){let n=0;hazards.forEach(h=>{for(let i=0;i<coords.length;i+=4)if(hm([h.lon,h.lat],coords[i])<300){n++;break}});return n*20}
const OSRM_HOSTS=["https://router.project-osrm.org","https://routing.openstreetmap.de/routed-car"],RCACHE=new Map();
const qs=w=>w.map(p=>p.lon.toFixed(5)+","+p.lat.toFixed(5)).join(";");
function xfetch(u,ms){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  return fetch(u,{signal:c.signal}).then(r=>r.json()).then(j=>{if(j.code==="Ok"&&j.routes&&j.routes.length)return j.routes;throw new Error("no route")}).finally(()=>clearTimeout(t))}
/* ONE request per route. Both public routers are asked at once and the first answer wins, so one slow server can't stall the plan.
   Tollways are excluded when the bike can't use them, and motorways when the rider wants twisty roads. */
async function routeReq(w,R,alt){
  const key=qs(w)+"|"+(R.toll?1:0)+(R.twisty?1:0)+(alt?1:0);if(RCACHE.has(key))return RCACHE.get(key);
  const url=(h,x)=>h+"/route/v1/driving/"+qs(w)+"?overview=full&geometries=geojson&steps=true"+(alt?"&alternatives=true":"")+(x?"&exclude="+x:"");
  const ex=R.twisty?"motorway":(R.toll?"":"toll");
  const plain=Promise.any(OSRM_HOSTS.map(h=>xfetch(url(h),15000))).catch(()=>null);
  let rs=ex?await xfetch(url(OSRM_HOSTS[0],ex),9000).catch(()=>null):null;const tf=!!rs&&ex==="toll";
  if(!rs)rs=await plain;
  const out=rs?{rs,tf}:null;if(out){RCACHE.set(key,out);if(RCACHE.size>6)RCACHE.delete(RCACHE.keys().next().value)}return out
}
async function pmap(a,f,n){const out=new Array(a.length);let i=0;await Promise.all(Array.from({length:Math.min(n,a.length)},async()=>{while(i<a.length){const k=i++;out[k]=await f(a[k],k)}}));return out}
/* curviness = total sharp-ish direction change per km */
function curvy(c,km){let s=0,pb=null;for(let i=3;i<c.length;i+=3){const b=brg(c[i-3],c[i]);if(pb!=null){let d=Math.abs(b-pb);if(d>180)d=360-d;if(d>10&&d<140)s+=d}pb=b}return s/Math.max(.5,km)}
function pickRoute(rs,twisty){
  const min=Math.min(...rs.map(x=>x.distance)),sc=rs.map(x=>({x,h:hzPenalty(x.geometry.coordinates),c:twisty&&x.distance<=min*1.25?curvy(x.geometry.coordinates,x.distance/1000):0}));
  return sc.sort((a,b)=>twisty?(a.h-b.h)||(b.c-a.c):(a.x.distance/1000+a.h)-(b.x.distance/1000+b.h))[0].x}
function parseSteps(r){const steps=[],toll=[];let inT=false;
  r.legs.forEach((l,k)=>l.steps.forEach(x=>{const tl=(x.intersections||[]).some(n=>(n.classes||[]).includes("toll")),lc=x.maneuver.location;
    steps.push({loc:lc,type:x.maneuver.type,mod:x.maneuver.modifier||"",name:x.name||"",leg:k});
    if(tl!==inT)toll.push({lon:lc[0],lat:lc[1],k:tl?"entry":"exit"});inT=tl}));
  return{steps,toll}}
/* Plain trips take a single request for the whole loop. Trips with reported hazards or twisty mode compare alternatives leg by leg (4 at a time). */
async function osrm(w,R){
  if(hazards.length||R.twisty){
    const legs=await pmap(w.slice(1),(p,k)=>routeReq([w[k],p],R,true).then(q=>{if(!q)return null;const r=pickRoute(q.rs,R.twisty),s=parseSteps(r);return{coords:r.geometry.coordinates,steps:s.steps,toll:s.toll,dist:r.distance,dur:r.duration,tf:q.tf}}),4);
    if(!legs.some(l=>!l)){
      const dist=legs.reduce((a,l)=>a+l.dist,0);let path=[];const bounds=[];
      legs.forEach(l=>{const sl=slim(l.coords,l.dist);path=path.length?path.concat(sl.slice(1)):sl;bounds.push(path.length-1)});
      return{path,bounds,steps:legs.flatMap((l,k)=>l.steps.map(x=>({...x,leg:k}))),km:dist/1000,min:legs.reduce((a,l)=>a+l.dur,0)/60,tf:legs.every(l=>l.tf),toll:legs.flatMap(l=>l.toll)}}
  }
  const q=await routeReq(w,R,false);if(!q)return null;
  const r=q.rs[0],{steps,toll}=parseSteps(r),path=slim(r.geometry.coordinates,r.distance);
  return{path,bounds:legBounds({path,seq:w.slice(1,-1),S:w[w.length-1]}),steps,km:r.distance/1000,min:r.duration/60,tf:q.tf,toll}
}
async function fetchRoad(P){
  const r=await Promise.race([osrm([P.S,...P.seq,P.S],P.R),new Promise(res=>setTimeout(()=>res(null),45000))]).catch(()=>null);
  if(!r)return false;P.path=r.path;P.bounds=r.bounds;P.legTo=P.seq.map((_,i)=>i).concat(-1);P.steps=r.steps;P.roadKm=r.km;P.roadMin=r.min;P.tollFree=r.tf;P.toll=r.toll||[];return true}
/* progress card above the bottom nav, with a running timer */
function busy(on,t){const e=$("#busy");clearInterval(busy.i);e.classList.toggle("on",!!on);if(!on)return;
  const t0=Date.now(),sp=e.querySelector("span");busy.t=t;const f=()=>{sp.textContent=busy.t+" · "+Math.round((Date.now()-t0)/1000)+"s"};f();busy.i=setInterval(f,1000)}
async function genBtn(){
  const b=$("#gen");b.disabled=true;b.textContent="Planning…";busy(true,"Picking your stops");
  try{
    if($("#start").value==="gps"&&!userPos)await locate(false);
    if($("#start").value==="gps"&&!userPos){toast("Allow location, or pick a start city");return}
    await new Promise(r=>setTimeout(r,30));
    const P=generate();if(!P)return;
    busy.t="Snapping to real roads";b.textContent="Snapping to real roads…";const ok=await fetchRoad(P);
    plan=P;LS.set("tilt_last",plan);$("#hdrInfo").textContent=Math.round(P.roadKm||P.best.km)+" km ride";
    go(innerWidth>=900?"trip":"map");setTimeout(()=>{resize();setupScene()},90);
    toast(ok?"Route ready · real roads":"Router is slow or offline · straight-line preview");
  }finally{b.disabled=false;b.textContent="Generate route";busy(false)}
}
