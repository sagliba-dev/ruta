"use strict";
/* ============ MODALS ============ */
function openModal(h){$("#modalBody").innerHTML=h;$("#modal").classList.add("on")}
let MLOCK=false;
function closeModal(){if(MLOCK)return;$("#modal").classList.remove("on")}
function showSOS(){
  openModal(`<h2>Emergency</h2><p style="color:var(--mut);margin:0 0 14px">Demo only. No messages are sent from this prototype.</p>
  <button class="btn" style="background:var(--bad);box-shadow:none" onclick="toast('Would call 911');closeModal()">Call 911</button>
  <button class="btn ghost" style="margin-top:10px" onclick="toast('Live location link copied (demo)');closeModal()">Share live location</button>
  <button class="btn ghost" style="margin-top:10px" onclick="toast('Would alert ${prof.ec||"your contact"}');closeModal()">Alert ${prof.ec||"emergency contact"}</button>
  <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Close</button>`);
}
function showHaz(){
  if(!plan&&!G.on){toast("Generate a route first");return}
  const near=G.on&&G.pos?[{n:"your position",lat:G.pos[1],lon:G.pos[0],exact:true}]:[plan.S,...plan.seq];
  openModal(`<h2>Report hazard</h2><p style="color:var(--mut);margin:0 0 12px">Other riders' routes will score lower near it.</p>
  <div class="chips" id="hz">${Object.entries(HAZ_TYPES).map(([k,v],i)=>`<button class="chip ${i?"":"on"}" data-hz="${k}" style="--c:${v.c}"><b></b>${v.n}</button>`).join("")}</div>
  <div class="field" style="margin:14px 0"><label class="lbl">Near</label><select id="hzNear">${near.map((p,i)=>`<option value="${i}">${p.n}</option>`).join("")}</select></div>
  <button class="btn" id="hzGo">Submit report</button>`);
  let sel="pothole";$$("#hz .chip").forEach(c=>c.onclick=()=>{sel=c.dataset.hz;$$("#hz .chip").forEach(x=>x.classList.toggle("on",x===c))});
  $("#hzGo").onclick=()=>{const p=near[+$("#hzNear").value];let lat=p.lat,lon=p.lon;
    if(!p.exact&&plan.path){let k=0,bd=9;plan.path.forEach((c,i)=>{const d=Math.abs(c[1]-p.lat)+Math.abs(c[0]-p.lon);if(d<bd){bd=d;k=i}});const q=plan.path[Math.min(plan.path.length-1,k+12)];lat=q[1];lon=q[0]}
    hazards.push({type:sel,lat,lon,near:p.n});LS.set("tilt_haz",hazards);closeModal();toast("Hazard reported");
    if(!G.on){const P=generate();if(P){plan.safety=P.safety;plan.notes=P.notes}}
    if(mapReady)drawPlan(false);renderSheet()};
}
let pendSave=false;
function doSave(){saved.unshift({title:plan.S.n+" route · "+Math.round(plan.best.km)+" km",sub:plan.seq.length+" stops · "+plan.best.needDays+" day(s) · "+peso(plan.best.cost),plan});saved=saved.slice(0,8);LS.set("tilt_saved",saved);toast("Saved to Garage")}
function needLogin(){
  openModal(`<h2>Log in to save</h2><p style="color:var(--mut);margin:4px 0 14px">Saved rides belong to an account. Log in or create one, and this ride will be saved for you.</p>
  <button class="btn" onclick="pendSave=true;closeModal();logout()">Log in</button>
  <button class="btn ghost" style="margin-top:10px" onclick="pendSave=true;closeModal();logout(true)">Create account</button>
  <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Not now</button>`);
}
function shareSummary(){
  const t=`RUTA ride: ${plan.S.n} route, ${Math.round(plan.best.km)} km, ${plan.seq.length} stops (${plan.seq.map(s=>s.n).join(" → ")}). ${peso(plan.best.cost)}.`;
  if(navigator.share)navigator.share({title:"RUTA ride",text:t}).catch(()=>{});else{try{navigator.clipboard.writeText(t)}catch(e){}toast("Summary copied")}
}
