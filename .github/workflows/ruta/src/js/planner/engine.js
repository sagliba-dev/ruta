"use strict";
/* ============ ROUTE ENGINE ============ */
function generate(){
  const cc=+prof.cc,kmpl=+prof.kmpl,R=rules(cc);
  for(const [id,n] of [["maxkm","max ride distance"],["days","number of days"],["budget","budget"]]){if(!(+$("#"+id).value>0)){toast("Enter your "+n);$("#"+id).focus();return null}}
  {const k=+$("#maxkm").value,d=+$("#days").value;
    if(k<LIMITS.km[0]||k>LIMITS.km[1]){toast("Distance must be "+LIMITS.km[0]+" to "+LIMITS.km[1].toLocaleString()+" km");$("#maxkm").focus();return null}
    if(d<LIMITS.days[0]||d>LIMITS.days[1]||d%1){toast("Days must be "+LIMITS.days[0]+" to "+LIMITS.days[1]);$("#days").focus();return null}}
  if(!$("#stime").value){toast("Pick a start time");return null}
  if(!(+prof.cc>0&&+prof.kmpl>0)){toast("Add your bike's CC and km/L in Garage first");go("garage");return null}
  const inp={dir,start:$("#start").value,maxkm:+$("#maxkm").value,days:+$("#days").value,hpd:8,budget:+$("#budget").value,fuelp:62,stime:$("#stime").value||"06:00",curv:$("#twisty").checked?1:0,cats:[...cats]};
  const S=STARTS[inp.start];R.twisty=!!inp.curv;if(R.twisty)R.spd=Math.round(R.spd*.88);
  const [sh,sm]=inp.stime.split(":").map(Number),t0=sh*60+sm;
  // 3. candidates (location based)
  let c=DEST.filter(d=>(dir==="A"||d.d===dir)&&!been.has(d.n)).map(d=>({...d,dist:hav(S,d)*R.rf})).filter(d=>d.dist<=inp.maxkm*.6)
    .map(d=>({...d,score:1+d.t.filter(x=>cats.has(x)).length*3+(inp.curv&&d.k?4:0)}));
  if(!cats.size)c.forEach(d=>d.score=1+(inp.curv&&d.k?4:0));
  c=c.sort((a,b)=>b.score-a.score||a.dist-b.dist).slice(0,12).sort((a,b)=>a.dist-b.dist);
  if(!c.length){toast("No stops in range. Raise max distance.");return null}
  const n=c.length,D=[];
  const pts=[S,...c];for(let i=0;i<=n;i++){D[i]=[];for(let j=0;j<=n;j++)D[i][j]=hav(pts[i],pts[j])*R.rf}
  // 4. knapsack — every subset; stops ordered by nearest-neighbour loop (shorter than distance order)
  let best=null;
  for(let m=1;m<(1<<n);m++){
    const idx=[];for(let i=0;i<n;i++)if(m>>i&1)idx.push(i+1);
    let cur=0,left=idx.slice(),order=[],km=0;
    while(left.length){let bi=0,bd=1e9;left.forEach((x,i)=>{if(D[cur][x]<bd){bd=D[cur][x];bi=i}});km+=bd;cur=left[bi];order.push(cur);left.splice(bi,1)}
    km+=D[cur][0];
    if(km>inp.maxkm)continue;
    const rideH=km/R.spd,dwell=order.reduce((a,x)=>a+c[x-1].w,0);
    const tot=rideH*60+Math.floor(rideH/2)*20+dwell;
    const needDays=Math.ceil(tot/(inp.hpd*60));
    if(needDays>inp.days)continue;
    const fuelL=km/kmpl,fuel=fuelL*inp.fuelp,stops=order.reduce((a,x)=>a+c[x-1].c,0),lodge=(needDays-1)*1200;
    const cost=fuel+stops+lodge;if(cost>inp.budget)continue;
    const score=order.reduce((a,x)=>a+c[x-1].score,0);
    if(!best||score>best.score||(score===best.score&&cost<best.cost))best={order,km,score,cost,fuel,fuelL,stops,lodge,needDays,tot};
  }
  if(!best){toast("Nothing fits. Add days, budget or distance.");return null}
  const seq=best.order.map(x=>c[x-1]);
  const P={inp,S,seq,best,cc,R,at:Date.now()};recalc(P);return P;
}
