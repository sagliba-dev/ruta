"use strict";
/* ============ MAP CONTROLS ============ */
function bindMap(){
  $("#zin").onclick=()=>map&&map.zoomIn();$("#zout").onclick=()=>map&&map.zoomOut();
  let ti=0;$("#tiltb").onclick=()=>{if(!map)return;ti=(ti+1)%3;map.easeTo({pitch:[55,30,0][ti],duration:700})};
  $("#rst").onclick=()=>{if(!map)return;if(plan){needFit=true;tryFit()}else map.flyTo({center:[121,14.6],zoom:9,pitch:0,bearing:0})};
  $("#liteb").onclick=()=>{LITE=!LITE;LS.set("tilt_lite",LITE);applyLite();toast(LITE?"Lite mode on: flat map, easier on battery":"Lite mode off")};
  $("#play").onclick=simStart;$("#loc").onclick=()=>locate(true);
  $("#gSkip").onclick=gSkip;$("#gEnd").onclick=()=>endGuide(false);$("#gRec").onclick=gRecenter;$("#gOv").onclick=gOverview;
  addEventListener("resize",resize);
  $("#start").onchange=()=>{if($("#start").value==="gps")locate(false);updGps()};
  $("#locBtn").onclick=async()=>{$("#start").value="gps";await locate(true);updGps()};
}
