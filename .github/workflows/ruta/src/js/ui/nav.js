"use strict";
/* ============ NAV ============ */
function go(s){
  $$(".screen").forEach(x=>x.classList.remove("on"));
  const wide=innerWidth>=900;
  if(wide&&s==="map")s="plan";
  $("#s-"+s).classList.add("on");
  $$("nav button").forEach(b=>b.classList.toggle("on",b.dataset.go===s));
  if(s==="trip")renderTrip();if(s==="garage")renderGarage();if(s==="menu")renderMenu();
  if(s==="map"||wide){setTimeout(()=>{ensureMap();resize();renderSheet();tryFit()},30)}
}
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]");if(g){go(g.dataset.go);return}
  const pf=e.target.closest("[data-pref]");if(pf){const k=pf.dataset.pref;pref[k]=k==="ts"?+pf.dataset.v:pf.dataset.v;savePref();return}
  const c=e.target.closest("[data-cat]");if(c){const k=c.dataset.cat;cats.has(k)?cats.delete(k):cats.add(k);c.classList.toggle("on");return}
  const sv=e.target.closest("#dirSeg button");if(sv){dir=sv.dataset.v;$$("#dirSeg button").forEach(b=>b.classList.toggle("on",b===sv));return}
  const l=e.target.closest("[data-load]");if(l){plan=saved[+l.dataset.load].plan;LS.set("tilt_last",plan);go("map");setTimeout(()=>{resize();setupScene()},90);return}
  const d=e.target.closest("[data-del]");if(d){saved.splice(+d.dataset.del,1);LS.set("tilt_saved",saved);renderGarage();return}
  const id=e.target.id;
  if(id==="gen")genBtn();
  if(id==="simGo")simStart();
  const rv=e.target.closest("[data-rev]");if(rv){showRev(+rv.dataset.rev);return}
  const fl=e.target.closest("[data-fly]");if(fl&&map){const s=plan.seq[+fl.dataset.fly];map.flyTo({center:[s.lon,s.lat],zoom:15.5,pitch:65,duration:1600})}
  if(id==="saveRide"){if(!sess||sess.guest){needLogin();return}doSave()}
  if(id==="shareB")shareSummary();
  if(id==="grpB")shareGroup();
  const sk=e.target.closest("[data-skip]");if(sk){skipMenu(+sk.dataset.skip);return}
  if(id==="ecB"){const v=prompt("Emergency contact name / number",prof.ec||"");if(v!==null){prof.ec=v;LS.set("tilt_prof",prof);renderGarage()}}
  if(id==="sosb")showSOS();
  if(id==="hazb")showHaz();
  if(id==="modal")closeModal();
});
document.addEventListener("change",e=>{const s=e.target.closest&&e.target.closest("[data-sw]");if(!s)return;const k=s.dataset.sw;
  if(k==="lite"){LITE=s.checked;LS.set("tilt_lite",LITE);applyLite()}else{pref[k]=s.checked}savePref()});
(function(){const H=$("#tH"),M=$("#tM"),AP=$("#tAP");let ap="";
  H.innerHTML='<option value="">Hr</option>'+Array.from({length:12},(_,i)=>`<option>${i+1}</option>`).join("");
  M.innerHTML='<option value="">Min</option>'+Array.from({length:12},(_,i)=>`<option>${String(i*5).padStart(2,"0")}</option>`).join("");
  const upd=()=>{$("#stime").value=(H.value&&M.value!==""&&ap)?String((+H.value%12)+(ap==="PM"?12:0)).padStart(2,"0")+":"+M.value:""};
  H.onchange=M.onchange=upd;window.clearTime=()=>{H.value="";M.value="";ap="";[...AP.children].forEach(x=>x.classList.remove("on"));$("#stime").value=""};AP.onclick=e=>{const b=e.target.closest("button");if(!b)return;ap=b.dataset.v;[...AP.children].forEach(x=>x.classList.toggle("on",x===b));upd()};
})();

["cc","kmpl","tank","rname"].forEach(k=>$("#"+k).oninput=e=>{prof[k]=k==="rname"?e.target.value:+e.target.value||0;LS.set("tilt_prof",prof);refreshBike()});
