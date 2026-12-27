"use strict";
/* ============ INIT ============ */
applyPrefs();try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",applyPrefs)}catch(e){}setInterval(applyPrefs,300000);
renderPlan();renderLegend();renderGarage();renderMenu();bindMap();
if(plan){$("#hdrInfo").textContent=Math.round(plan.roadKm||plan.best.km)+" km ride";needFit=true}
if(sess){$("#auth").classList.remove("on");enterApp()}else{renderAuth();$("#auth").classList.add("on")}
/* hard limits on distance and days: clamp as the rider types or pastes */
[["maxkm",LIMITS.km,"km"],["days",LIMITS.days,"days"]].forEach(([id,[lo,hi],u])=>{const e=$("#"+id);
  e.addEventListener("input",()=>{if(e.value!==""&&+e.value>hi){e.value=hi;toast("Max is "+hi.toLocaleString()+" "+u)}});
  e.addEventListener("blur",()=>{if(e.value!==""&&+e.value<lo){e.value=lo;toast("Min is "+lo+" "+u)}})});
if("ResizeObserver" in window)new ResizeObserver(resize).observe($("#map"));
