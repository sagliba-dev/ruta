"use strict";
/* ============ GPS ============ */
let userPos=null,userMk=null;
function updGps(){const e=$("#gpsInfo");if(!e)return;e.textContent=$("#start").value!=="gps"?"":userPos?"Using your current location":"Waiting for GPS… allow location access"}
function locate(center){
  return new Promise(res=>{
    if(!navigator.geolocation){toast("GPS isn't available here");res(null);return}
    navigator.geolocation.getCurrentPosition(p=>{
      userPos={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy};STARTS.gps={n:"My location",lat:userPos.lat,lon:userPos.lon};
      if(mapReady){if(!userMk){const el=document.createElement("div");el.className="me";userMk=new maplibregl.Marker({element:el}).setLngLat([userPos.lon,userPos.lat]).addTo(map)}else userMk.setLngLat([userPos.lon,userPos.lat]);
        if(center)map.flyTo({center:[userPos.lon,userPos.lat],zoom:14.5,pitch:45,duration:1200})}
      updGps();res(userPos);
    },err=>{toast(err.code===1?"Location permission denied":"Couldn't get a GPS fix");updGps();res(null)},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
  });
}
