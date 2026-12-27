"use strict";
/* ============ STATE ============ */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let dir="A",cats=new Set(),plan=null,saved=LS.get("tilt_saved",[]),hazards=LS.get("tilt_haz",[]),prof=LS.get("tilt_prof",{cc:0,kmpl:0,tank:0,rname:"",ec:""});
const fmt=m=>{m=Math.round(m);const h=Math.floor(m/60)%24,mm=m%60;return(h%12||12)+":"+String(mm).padStart(2,"0")+" "+(h>=12?"PM":"AM")};
const peso=n=>"₱"+Math.round(n).toLocaleString();
