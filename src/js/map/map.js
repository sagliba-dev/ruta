"use strict";
/* ============ REAL-WORLD 3D MAP (MapLibre + OpenFreeMap + terrain) ============ */
let map=null,mapReady=false,mks=[],needFit=false,mapTm=0,mapRaster=false,darkBad=false;
const EMPTY={type:"Feature",geometry:{type:"LineString",coordinates:[]}};
const EMPTYFC={type:"FeatureCollection",features:[]};
/* One colour per leg. Leg k is the road to stop k+1, and its pin uses the same colour. */
const PAL=["#6D28D9","#0284C7","#F97316","#059669","#DB2777","#CA8A04","#0D9488","#DC2626","#4F46E5","#65A30D","#9333EA","#0891B2","#EA580C","#BE185D","#475569"];
const legColor=to=>to<0?"#334155":PAL[to%PAL.length];
const planPath=()=>plan.path||[plan.S,...plan.seq,plan.S].map(p=>[p.lon,p.lat]);
function resize(){if(map)map.resize()}
const RASTER={version:8,sources:{osm:{type:"raster",tiles:["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],tileSize:256,maxzoom:19,attribution:"© OpenStreetMap contributors"}},layers:[{id:"osm",type:"raster",source:"osm"}]};
const mapStyle=()=>mapRaster?RASTER:(isDark()&&!darkBad?"https://tiles.openfreemap.org/styles/dark":"https://tiles.openfreemap.org/styles/positron");
function webglOK(){try{const c=document.createElement("canvas");return!!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){return false}}
function mapNote(h,retry){
  const e=$("#mapMsg");if(!e)return;
  if(!h){e.classList.remove("on");e.innerHTML="";return}
  e.innerHTML=h+(retry?'<button class="btn sm" id="mapRetry">Try again</button>':"");e.classList.add("on");
  const b=$("#mapRetry");if(b)b.onclick=()=>{mapRaster=false;darkBad=false;killMap();ensureMap()}
}
function killMap(){
  clearTimeout(mapTm);mks.forEach(m=>m.remove());mks=[];
  if(userMk){try{userMk.remove()}catch(e){}userMk=null}
  if(map){try{map.remove()}catch(e){}}
  map=null;mapReady=false;
}
/* The map is created only once its box is visible. On phones the Map tab starts hidden (0 x 0), and a WebGL canvas made in a hidden box often stays blank. */
function ensureMap(){if(map||!$("#map").clientWidth)return;initMap()}
function initMap(){
  if(!window.maplibregl)return mapNote("<b>Map library didn't load</b><span>Check your internet connection and try again. If you opened this file from a chat or file app, open it in Chrome or Safari instead.</span>",true);
  if(!webglOK())return mapNote("<b>This browser can't draw the map</b><span>WebGL is off or unsupported. Open RUTA in Chrome or Safari, not inside another app, and make sure hardware acceleration is on.</span>",false);
  mapNote("<b>Loading map…</b>",false);
  let m;
  try{m=map=new maplibregl.Map({container:"map",style:mapStyle(),center:[121.0,14.6],zoom:9,pitch:0,bearing:0,maxPitch:70,fadeDuration:0,antialias:false,attributionControl:{compact:true}})}
  catch(e){map=null;return mapNote("<b>Map failed to start</b><span>"+esc(e&&e.message||"Unknown error")+"</span>",true)}
  m.addControl(new maplibregl.NavigationControl({visualizePitch:true,showZoom:false}),"top-left");
  m.on("style.load",()=>{if(m===map)onStyle()});
  m.on("dragstart",()=>{if(G.on&&!G.ov)G.follow=false});
  m.on("error",e=>{if(m!==map||mapReady)return;const x=e&&e.error;if(x&&!e.sourceId&&!m.isStyleLoaded())mapFail(x.message)});
  clearTimeout(mapTm);mapTm=setTimeout(()=>{if(m===map&&!mapReady)mapFail("timed out")},12000);
}
/* Fallback chain: dark style, then light style, then plain OpenStreetMap tiles, then a message with Try again. */
function mapFail(why){
  if(mapReady)return;
  if(isDark()&&!darkBad&&!mapRaster){darkBad=true;killMap();ensureMap();return}
  if(!mapRaster){mapRaster=true;killMap();ensureMap();toast("Using a simpler map");return}
  killMap();mapNote("<b>Map didn't load</b><span>Your phone couldn't reach the map server"+(why?" ("+esc(String(why).slice(0,80))+")":"")+". Check your connection and try again.</span>",true);
}
function setMapStyle(){
  if(!map||!mapReady||mapRaster)return;
  mapReady=false;clearTimeout(mapTm);mapTm=setTimeout(()=>{if(!mapReady)mapFail("timed out")},12000);
  try{map.setStyle(mapStyle())}catch(e){mapReady=true}
}
/* Runs on the first style load and again after every style change (dark or light). */
function onStyle(){
  mapReady=true;clearTimeout(mapTm);mapNote("");applyLite();
  map.getStyle().layers.forEach(l=>{const sl=l["source-layer"];if(["building","poi","housenumber","aeroway","mountain_peak","landcover"].includes(sl)||/building|poi|housenumber/.test(l.id)){try{map.setLayoutProperty(l.id,"visibility","none")}catch(e){}}});
  const dk=isDark(),wd=["interpolate",["linear"],["zoom"],8,3.5,16,11],lay={"line-cap":"round","line-join":"round"};
  if(!map.getSource("route"))map.addSource("route",{type:"geojson",data:plan?legFC():EMPTYFC});
  if(!map.getSource("done"))map.addSource("done",{type:"geojson",data:EMPTY});
  map.addLayer({id:"r-case",type:"line",source:"route",layout:lay,paint:{"line-color":dk?"#0B0D12":"#ffffff","line-width":["interpolate",["linear"],["zoom"],8,6,16,17]}});
  map.addLayer({id:"r-line",type:"line",source:"route",layout:lay,paint:{"line-color":["get","c"],"line-width":wd}});
  map.addLayer({id:"d-line",type:"line",source:"done",layout:lay,paint:{"line-color":dk?"#6B7280":"#A6A0B8","line-width":wd}});
  paintLegs();if(userPos)locate(false);if(plan)needFit=true;tryFit();
}
/* ---- route legs: end index of each leg inside the path, one leg per stop plus the way back ---- */
function legBounds(P){
  const path=P.path,n=P.seq.length;
  if(!path)return P.seq.map((_,i)=>i+1).concat(n+1);
  const w=[...P.seq,P.S],out=[];let from=0;
  w.forEach((p,k)=>{
    if(k===w.length-1){out.push(path.length-1);return}
    let bi=from,bd=1e12;for(let j=from;j<path.length;j++){const d=hm(path[j],[p.lon,p.lat]);if(d<bd){bd=d;bi=j}}
    out.push(bi);from=bi;
  });
  return out;
}
function ensureLegs(P){
  const n=P.seq.length;
  if(!P.bounds||P.bounds.length!==n+1||!P.legTo||P.legTo.length!==n+1){P.bounds=legBounds(P);P.legTo=P.seq.map((_,i)=>i).concat(-1)}
}
function legFC(){
  ensureLegs(plan);const path=planPath(),B=plan.bounds;
  return{type:"FeatureCollection",features:B.map((b,k)=>{const a=k?B[k-1]:0;
    return{type:"Feature",properties:{leg:k,c:legColor(plan.legTo[k])},geometry:{type:"LineString",coordinates:path.slice(a,Math.max(b,a+1)+1)}}})};
}
function setLegs(){if(!mapReady||!map.getSource("route"))return;map.getSource("route").setData(plan?legFC():EMPTYFC);paintLegs()}
/* While guiding, only the current leg and its target pin are shown. Overview shows every leg, with the current one brightest. */
function paintLegs(){
  if(!mapReady||!map.getLayer("r-line"))return;
  const act=G.on&&!G.ov,f=act?["==",["get","leg"],G.leg]:null;
  ["r-case","r-line"].forEach(id=>map.setFilter(id,f));
  map.setPaintProperty("r-line","line-opacity",G.on?["case",["==",["get","leg"],G.leg],1,.35]:1);
  const cur=G.on&&G.legs[G.leg]?G.legs[G.leg].to:-9;
  mks.forEach(m=>{if(m._si==null)return;m.getElement().style.display=(!G.on||G.ov||m._si===cur)?"":"none"});
}
function tryFit(){if(!needFit||!mapReady||!plan||!map.getContainer().clientWidth)return;needFit=false;drawPlan(true)}
function setupScene(){needFit=true;renderSheet();tryFit()}
function mkEl(cls,html,c){const w=document.createElement("div");w.className="pinw";const i=document.createElement("div");i.className=cls;i.style.setProperty("--c",c);i.innerHTML=html;w.appendChild(i);return w}
function drawPlan(fit){
  mks.forEach(m=>m.remove());mks=[];if(!plan||!mapReady)return;
  const path=planPath();setLegs();
  if(!G.on)map.getSource("done").setData(EMPTY);
  const add=(el,ll,html,si)=>{const m=new maplibregl.Marker({element:el,anchor:"bottom"}).setLngLat(ll);m._si=si;if(html)m.setPopup(new maplibregl.Popup({offset:26,closeButton:false}).setHTML(html));m.addTo(map);mks.push(m)};
  add(mkEl("pin start","<span>S</span>","#0F1521"),[plan.S.lon,plan.S.lat],`<b>${esc(plan.S.n)}</b><br>Start and finish`);
  plan.seq.forEach((s,i)=>{const c=CATS[s.t[0]]?CATS[s.t[0]].c:"#667085";
    add(mkEl("pin",`<span>${i+1}</span>`,legColor(i)),[s.lon,s.lat],`<b>${i+1}. ${esc(s.n)}</b><br>${s.t.map(t=>CATS[t].n).join(" · ")}<br><span style="color:var(--mut)">${s.w} min · est. ${peso(s.c)} · ${s.e} m</span><br>${vibeLine(s)}`,i)});
  hazards.forEach(h=>{if(!HZ_ON.has(h.type))return;const hz=HAZ_TYPES[h.type];const w=document.createElement("div");w.innerHTML=`<div class="hzm" style="--c:${hz.c}">!</div>`;
    const m=new maplibregl.Marker({element:w.firstChild}).setLngLat([h.lon,h.lat]).setPopup(new maplibregl.Popup({offset:18,closeButton:false}).setHTML(`<b>${hz.n}</b><br>near ${esc(h.near)}`)).addTo(map);mks.push(m)});
  (plan.toll||[]).forEach(x=>{const w=document.createElement("div");w.innerHTML=`<div class="hzm" style="--c:#0E7490">T</div>`;
    mks.push(new maplibregl.Marker({element:w.firstChild}).setLngLat([x.lon,x.lat]).setPopup(new maplibregl.Popup({offset:18,closeButton:false}).setHTML(`<b>Tollway ${x.k}</b>`)).addTo(map))});
  paintLegs();if(fit){const b=new maplibregl.LngLatBounds();path.forEach(c=>b.extend(c));
    map.fitBounds(b,{padding:{top:70,bottom:innerWidth<900?290:150,left:50,right:70},pitch:40,bearing:0,duration:1200,maxZoom:13})}
}
function renderSheet(){
  const el=$("#mapSheet");$("#s-map").classList.toggle("has",!!plan);
  if(!plan){el.innerHTML=`<h3>No route yet</h3><p>Build one in Plan to see it on the map.</p><button class="btn sm" data-go="plan">Open planner</button>`;return}
  const b=plan.best;
  el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><h3>${esc(plan.S.n)} route · ${plan.seq.length} stops</h3><p style="margin:2px 0 0">${Math.round(plan.roadKm||b.km)} km ${plan.path?"on real roads":"(estimate)"} · ${b.needDays} day${b.needDays>1?"s":""} · ${peso(b.cost)}</p></div>${safetyBadge(plan.safety)}</div>
  <div style="margin-top:8px">${verdictLine()}</div><div class="stops">${plan.seq.map((s,i)=>`<button class="chip on" data-fly="${i}" style="--c:${legColor(i)}"><b></b>${i+1} ${esc(s.n)}</button>`).join("")}</div>
  <button class="btn" id="simGo" style="margin-top:10px;padding:13px">▶ Start guide route</button>`;
}
