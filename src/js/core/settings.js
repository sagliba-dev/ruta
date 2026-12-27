"use strict";
/* ============ SETTINGS (theme + accessibility) ============ */
let pref=Object.assign({theme:"auto",ts:1,hc:false,rm:!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)},LS.get("tilt_pref",{}));
let lastDark=null;
function isDark(){
  if(pref.theme==="dark")return true;if(pref.theme==="light")return false;
  const h=new Date().getHours();
  return !!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)||h>=18||h<5;
}
function applyPrefs(){
  const R=document.documentElement,d=isDark();
  R.dataset.theme=d?"dark":"light";R.dataset.contrast=pref.hc?"high":"normal";R.dataset.motion=pref.rm?"reduce":"normal";
  R.style.setProperty("--ts",pref.ts||1);
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=d?"#0E1116":"#ffffff";
  if(lastDark!==null&&lastDark!==d)setMapStyle();
  lastDark=d;
}
function savePref(){LS.set("tilt_pref",pref);applyPrefs();renderMenu()}
function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2000)}
