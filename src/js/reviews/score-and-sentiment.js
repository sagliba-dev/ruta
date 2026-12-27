"use strict";
/* ============ RIDE SCORE + REVIEW SENTIMENT ============ */
let revs=LS.get("tilt_rev",{});
const LEX={great:2,amazing:2,awesome:2,epic:2,perfect:2,stunning:2,breathtaking:2,beautiful:2,scenic:1.5,smooth:1.5,fun:1.5,love:2,loved:2,best:2,worth:1.5,delicious:2,tasty:1.5,clean:1,friendly:1.5,safe:1.5,relaxing:1.5,cool:1,nice:1,good:1,twisty:1,curvy:1,fresh:1,quiet:1,peaceful:1.5,solid:1.5,sulit:2,ganda:2,maganda:2,masarap:2,sarap:2,astig:2,malinis:1,paborito:2,
 bad:-1.5,terrible:-2,awful:-2,worst:-2,dangerous:-2,unsafe:-2,delikado:-2,pothole:-1.5,potholes:-1.5,lubak:-1.5,slippery:-2,madulas:-2,wet:-1,traffic:-1.5,crowded:-1.5,congested:-1.5,expensive:-1,overpriced:-1.5,mahal:-1,dirty:-1.5,marumi:-1.5,rough:-1,flooded:-2,landslide:-2,closed:-1.5,boring:-1.5,disappointing:-1.5,waste:-1.5,rude:-1.5,fog:-.8,foggy:-.8,mud:-1,muddy:-1,pangit:-2,panget:-2,mabagal:-1,hirap:-1,sira:-1.5,checkpoint:-.5,construction:-1};
const NEGW=new Set(["not","no","never","hindi","di","walang","wala","isn't","wasn't","dont","don't"]),BOOST=new Set(["very","so","super","really","sobrang","grabe","extremely"]);
function sentiment(t){const w=(t.toLowerCase().match(/[a-zñ']+/g)||[]);let sum=0,n=0;
  w.forEach((x,i)=>{const v=LEX[x];if(v==null)return;const neg=(i>0&&NEGW.has(w[i-1]))||(i>1&&NEGW.has(w[i-2])),b=i>0&&BOOST.has(w[i-1])?1.5:1;sum+=(neg?-.8*v:v)*b;n++});
  return n?Math.tanh(sum/2.2):0}
const LBLS=["","Skip it","Meh","Okay","Good to go","Epic ride"],lvl=s=>s>=80?5:s>=65?4:s>=50?3:s>=35?2:1,LBL=s=>LBLS[lvl(s)];
function emo(sc,sz=28){
  const L=lvl(sc),c=["","#E5484D","#F5832A","#F5A524","#4CC38A","#12B76A"][L];
  const eyes={5:'<path d="M9.500 16.500q3-4.500 6 0M20.500 16.500q3-4.500 6 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
   4:'<circle cx="13" cy="14.500" r="2" fill="#fff"/><circle cx="23" cy="14.500" r="2" fill="#fff"/>',3:'<circle cx="13" cy="14.500" r="2" fill="#fff"/><circle cx="23" cy="14.500" r="2" fill="#fff"/>',
   2:'<circle cx="13" cy="15" r="2" fill="#fff"/><circle cx="23" cy="15" r="2" fill="#fff"/>',1:'<path d="M10.500 12l5 5M15.500 12l-5 5M20.500 12l5 5M25.500 12l-5 5" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>'}[L];
  const mouth={5:'<path d="M10 24q8 9 16 0z" fill="#fff"/>',4:'<path d="M11 24.500q7 6 14 0" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/>',3:'<path d="M12 26h12" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>',
   2:'<path d="M11 28q7-5 14 0" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/>',1:'<path d="M10.500 27q3.500-3.500 7.500 0t7.500 0" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/>'}[L];
  return`<svg width="${sz}" height="${sz}" viewBox="0 0 36 36" style="flex:none" aria-label="${LBLS[L]}"><circle cx="18" cy="18" r="17" fill="${c}"/><rect x="4.500" y="8.500" width="27" height="12" rx="6" fill="#0F1521"/><path d="M5 12.500Q18 1 31 12.500" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>${eyes}${mouth}</svg>`;
}
function stopScore(s){
  let sc=70;const why=[],cv=plan.inp.curv;
  const m=s.t.filter(x=>plan.inp.cats.includes(x)).length;if(m){sc+=m*4;why.push("matches "+m+" of your stop types")}
  if(s.e>=1000){sc-=4;why.push("high and cold, fog likely")}
  if(cv&&s.k){sc+=5;why.push("twisty road")}
  const ev=(plan.ev||[]).find(e=>e.type==="arrive"&&e.ref&&e.ref.n===s.n);
  if(ev){const t=ev.t%1440;if(t>1080||t<300){sc-=12;why.push("you'd arrive after dark")}else if(t>=360&&t<=1020)sc+=3;const leg=parseInt(ev.sub);if(leg>150){sc-=5;why.push("long leg ("+leg+" km)")}}
  const hz=hazards.filter(h=>hav(s,h)<12).length;if(hz){sc-=Math.min(24,hz*8);why.push(hz+" reported hazard"+(hz>1?"s":"")+" nearby")}
  if(s.c>=600){sc-=3;why.push("pricey stop")}
  const list=revs[s.n]||[];let avg=null;
  if(list.length){avg=list.reduce((a,r)=>a+r.s,0)/list.length;const w=Math.min(.6,list.length*.2);sc=sc*(1-w)+(50+50*avg)*w;why.push(list.length+" rider review"+(list.length>1?"s":"")+" lean "+(avg>.25?"positive":avg<-.25?"negative":"mixed"))}
  return{sc:Math.round(clamp(sc,10,98)),why,n:list.length,avg};
}
function vibeLine(s){const v=stopScore(s);return`<span style="display:inline-flex;gap:6px;align-items:center">${emo(v.sc,22)}<b>${v.sc}</b> ${LBL(v.sc)}</span>`}
function verdict(){const a=plan.seq.reduce((x,s)=>x+stopScore(s).sc,0)/plan.seq.length;return{a:Math.round(a),t:a>=75?"Good to go":a>=55?"Go, with care":"Reconsider this route"}}
function verdictLine(){const v=verdict();return`<span style="display:inline-flex;gap:8px;align-items:center;font-weight:800;font-size:calc(13px*var(--ts))">${emo(v.a,24)}${v.t} · ${v.a}/100</span>`}
function worthCard(){
  const v=verdict();
  return`<div class="card"><div class="lbl"><span>Worth the ride?</span><span style="color:var(--ink)">${v.t}</span></div>
  <div style="display:flex;gap:12px;align-items:center;margin-bottom:6px">${emo(v.a,48)}<div><b style="font-size:calc(22px*var(--ts))">${v.a}</b><span style="color:var(--mut)"> / 100 for the whole route</span></div></div>
  ${plan.seq.map((s,i)=>{const x=stopScore(s);return`<div class="list-item" style="align-items:flex-start"><div style="display:flex;gap:10px">${emo(x.sc,34)}<div><b>${i+1}. ${esc(s.n)}</b> <span style="color:var(--mut)">· ${x.sc} ${LBL(x.sc)}</span><br><small style="color:var(--mut)">${x.why.length?x.why.join(" · "):"nothing notable"}</small></div></div><button class="btn sm ghost" data-rev="${i}">Reviews${x.n?" ("+x.n+")":""}</button></div>`}).join("")}
  ${rideRevHtml()}<small style="color:var(--faint);display:block;margin-top:8px">Score = your ride settings, time of arrival, reported hazards and rider reviews posted in RUTA. No online review sites are read.</small></div>`;
}
function showRev(i){
  const s=plan.seq[i],list=revs[s.n]||[],v=stopScore(s);
  openModal(`<h2>${esc(s.n)}</h2><div style="display:flex;gap:12px;align-items:center;margin:6px 0 14px">${emo(v.sc,46)}<div><b style="font-size:calc(20px*var(--ts))">${v.sc}</b> · ${LBL(v.sc)}<br><small style="color:var(--mut)">${v.why.join(" · ")||"no notes"}</small></div></div>
  <div class="lbl">Rider reviews (${list.length})</div>
  ${list.length?list.slice().reverse().map(r=>`<div class="list-item" style="align-items:flex-start"><div style="display:flex;gap:10px">${emo(50+50*r.s,28)}<div>${esc(r.text||LBLS[r.lv||3])}<br><small style="color:var(--mut)">${esc(r.who)} · ${new Date(r.at).toLocaleDateString()}</small></div></div></div>`).join(""):`<div style="color:var(--mut);padding:6px 0">No reviews yet. Write the first one.</div>`}
  <div class="field" style="margin-top:14px"><label class="lbl">Your review</label><textarea id="rvT" style="height:84px" placeholder="e.g. Smooth road and great coffee, but a few potholes after the bridge"></textarea></div>
  <button class="btn" onclick="addRev(${i})">Post review</button>`);
}
function addRev(i){const t=val("rvT").trim();if(t.length<8)return toast("Write a bit more first");const s=plan.seq[i];
  (revs[s.n]=revs[s.n]||[]).push({text:t.slice(0,300),s:sentiment(t),at:Date.now(),who:sess?sess.name:"Rider"});LS.set("tilt_rev",revs);
  toast("Review posted");showRev(i);renderTrip();renderSheet();if(mapReady)drawPlan(false)}
