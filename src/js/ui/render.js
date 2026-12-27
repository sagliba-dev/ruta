"use strict";
/* ============ UI RENDER ============ */
function renderPlan(){
  const cur=$("#start").value;$("#start").innerHTML=`<option value="gps">📍 Current location (GPS)</option>`+Object.entries(STARTS).filter(([k])=>k!=="gps").map(([k,v])=>`<option value="${k}">${v.n}</option>`).join("");$("#start").value=cur||"gps";updGps();
  $("#cats").innerHTML=Object.entries(CATS).map(([k,v])=>`<button class="chip ${cats.has(k)?"on":""}" data-cat="${k}" style="--c:${v.c}"><b></b>${v.n}</button>`).join("");
  refreshBike();
}
function refreshBike(){
  $("#bikeLine").textContent=prof.cc&&prof.kmpl?`${prof.cc}cc · ${prof.kmpl} km/L`:"Add your bike in Garage";
  $("#autoRules").innerHTML=rulesChips(+prof.cc);$("#autoRules2").innerHTML=rulesChips(+prof.cc);
}
function renderLegend(){$("#legend").innerHTML=`<span>Line colour = road to the stop with the same colour</span><span><i style="background:#F5A524"></i>Hazard</span>`}
function safetyBadge(s){const c=s>=80?"var(--ok)":s>=60?"var(--warn)":"var(--bad)";return `<span class="safety" style="--c:${c}">● Safety ${s}</span>`}
function renderTrip(){
  const el=$("#s-trip");
  if(!plan){el.innerHTML=`<div class="empty"><h2>No trip yet</h2><p>Generate a route and the timeline appears here.</p><button class="btn" data-go="plan">Plan a ride</button></div>`;return}
  const b=plan.best,tot=plan.inp.budget,seg=[[b.fuel,"#FF5A1F"],[b.stops,"#FF9A3C"],[b.lodge,"#6E56CF"]];
  let html=`<h1 class="h1">Your route</h1><p class="sub">${plan.S.n} → ${plan.seq.length} stops → back · ${safetyBadge(plan.safety)}</p>
  <div class="stat"><div><b>${Math.round(b.km)}</b><small>km total</small></div><div><b>${b.fuelL.toFixed(1)} L</b><small>fuel</small></div><div><b>${plan.fuelStops}</b><small>fuel stops</small></div></div>
  <div class="card" style="margin-top:12px"><div class="lbl"><span>Budget</span><b style="color:var(--ink)">${peso(b.cost)} / ${peso(tot)}</b></div>
  <div class="bar">${seg.map(s=>`<i style="width:${s[0]/tot*100}%;background:${s[1]}"></i>`).join("")}</div>
  <div class="auto"><span><i style="color:#FF5A1F">●</i> Fuel <b>${peso(b.fuel)}</b></span><span><i style="color:#FF9A3C">●</i> Stops <b>${peso(b.stops)}</b></span><span><i style="color:#6E56CF">●</i> Lodging <b>${peso(b.lodge)}</b></span></div></div>`;
  const tn=plan.notes.slice(),nt=(plan.toll||[]).filter(x=>x.k==="entry").length;
  if(nt)tn.push("Toll road on this route: "+nt+" entry point"+(nt>1?"s":"")+" shown on the map. Check your RFID balance and the fee.");else if(plan.tollFree)tn.push("Tollways avoided for your bike ("+plan.cc+"cc)");
  if(tn.length)html+=`<div class="card soft"><div class="lbl">Heads up</div>${tn.map(n=>`<div>• ${n}</div>`).join("")}</div>`;
  html+=worthCard();
  html+=`<div class="card"><div class="tl">`;
  let d=0;
  plan.ev.forEach(e=>{if(e.day!==d){d=e.day;html+=`</div><span class="day">Day ${d}</span><div class="tl">`}
    html+=`<div class="ev" style="--c:${e.color}"><span class="dot"></span><time>${fmt(e.t)}</time><b>${e.title}</b><small>${e.sub}</small>${e.warn?`<small class="warn">⚠ ${e.warn}</small>`:""}${e.dest&&e.si!=null?`<button class="skipb" data-skip="${e.si}">Skip or swap</button>`:""}</div>`});
  html+=`</div></div><div class="row" style="margin-top:14px"><button class="btn ghost act" id="saveRide"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>Save ride</button><button class="btn ghost act" id="shareB"><svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M5 13v7h14v-7"/></svg>Share summary</button></div><button class="btn ghost" id="grpB" style="margin-top:10px">Share with friends</button>`;
  el.innerHTML=html;
}
function renderGarage(){renderAcct();
  $("#cc").value=prof.cc||"";$("#kmpl").value=prof.kmpl||"";$("#tank").value=prof.tank||"";$("#rname").value=prof.rname||"";
  $("#ecTxt").textContent=prof.ec||"Not set";
  $("#saved").innerHTML=saved.length?saved.map((s,i)=>`<div class="list-item"><div><b>${s.title}</b><br><small style="color:var(--mut)">${s.sub}</small></div><div style="display:flex;gap:6px"><button class="btn sm ghost" data-load="${i}">Open</button><button class="btn sm ghost" data-del="${i}">✕</button></div></div>`).join(""):`<div style="color:var(--mut)">Nothing saved yet.</div>`;
}
function setHtml(){
  const seg=(k,o)=>`<div class="seg" role="group">${o.map(([v,l])=>`<button type="button" class="${String(pref[k])===String(v)?"on":""}" data-pref="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const sw=(k,t,s)=>`<label class="opt"><span><b>${t}</b><br><small>${s}</small></span><input type="checkbox" class="sw" data-sw="${k}" ${(k==="lite"?LITE:pref[k])?"checked":""}></label>`;
  return`<div class="card"><div class="lbl"><span>Settings</span></div>
  <div class="lbl" style="margin-top:2px">Appearance</div>${seg("theme",[["auto","Auto"],["light","Light"],["dark","Dark"]])}
  <small style="display:block;color:var(--faint);margin:6px 0 14px">Auto follows your phone's setting and goes dark from 6 PM to 5 AM, which is easier on the eyes for night rides.</small>
  <div class="lbl">Text size</div>${seg("ts",[[1,"Normal"],[1.15,"Large"],[1.3,"Larger"]])}
  <div style="margin-top:14px">${sw("hc","High contrast","Stronger text and borders for sun glare")}${sw("rm","Reduce motion","Turns off screen animations")}${sw("lite","Lite map","Flat map, lighter on battery")}</div></div>`;
}
function renderMenu(){
  const e=$("#s-menu");if(!e)return;
  const g=!sess||sess.guest,name=g?"Guest":sess.name;
  const id=g?"Log in to save rides":(sess.id.startsWith("+")?sess.id.replace(/(\+63)(\d{3})\d{3}(\d{4})/,"$1 $2 *** $3"):sess.id.replace(/^g:/,""));
  e.innerHTML=`<h1 class="h1">Menu</h1>
  <div class="card"><div style="display:flex;gap:12px;align-items:center"><div style="width:48px;height:48px;border-radius:16px;background:var(--grad);color:#fff;display:grid;place-items:center;font-weight:800;font-size:calc(20px*var(--ts))">${esc(name.charAt(0).toUpperCase())}</div><div><b>${esc(name)}</b><br><small style="color:var(--mut)">${esc(id)}</small></div></div></div>
  <div class="card" style="padding:4px 16px">
    <button class="list-item mi" data-go="garage"><span>My bike</span><small>${prof.cc&&prof.kmpl?prof.cc+"cc · "+prof.kmpl+" km/L":"Not set"}</small></button>
    <button class="list-item mi" data-go="garage"><span>Saved rides</span><small>${saved.length}</small></button>
    <button class="list-item mi" data-go="garage" style="border-bottom:0"><span>Emergency contact</span><small>${esc(prof.ec||"Not set")}</small></button>
  </div>
  ${setHtml()}${histHtml()}
  ${g?`<button class="btn" onclick="logout()">Log in</button><button class="btn ghost" style="margin-top:10px" onclick="logout(true)">Create account</button>`:`<button class="btn ghost" style="color:var(--bad)" onclick="logout()">Log out</button>`}
  <p style="text-align:center;color:var(--faint);font-size:calc(12px*var(--ts));margin-top:16px">RUTA · rider route planner</p>`;
}
