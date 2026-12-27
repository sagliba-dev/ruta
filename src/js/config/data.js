"use strict";
/* ============ DATA ============ */
const CATS={coffee:{n:"Coffee",c:"#B7791F"},food:{n:"Food",c:"#E5484D"},viewpoint:{n:"Viewpoint",c:"#0E9F8E"},heritage:{n:"Heritage",c:"#6E56CF"},beach:{n:"Beach",c:"#2F80ED"}};
const STARTS={
 manila:{n:"Manila",lat:14.5995,lon:120.9842},qc:{n:"Quezon City",lat:14.6760,lon:121.0437},makati:{n:"Makati",lat:14.5547,lon:121.0244},
 cavite:{n:"Imus, Cavite",lat:14.4297,lon:120.9367},antipolo:{n:"Antipolo",lat:14.5860,lon:121.1760},sanfer:{n:"San Fernando, Pampanga",lat:15.0286,lon:120.6898},batangas:{n:"Batangas City",lat:13.7565,lon:121.0583}};
// d: dir, t: tags, w: dwell min, c: est. stop cost PHP, e: elevation m, k: twisty road 0/1
const DEST=[
 {n:"Subic Bay",lat:14.8113,lon:120.2760,d:"N",t:["beach","viewpoint"],w:90,c:500,e:20,k:0},
 {n:"Dambana ng Kagitingan",lat:14.5690,lon:120.4130,d:"N",t:["viewpoint","heritage"],w:60,c:150,e:560,k:1},
 {n:"Clark Food Strip",lat:15.1859,lon:120.5600,d:"N",t:["food","coffee"],w:60,c:400,e:150,k:0},
 {n:"Malolos Barasoain",lat:14.8430,lon:120.8110,d:"N",t:["heritage"],w:45,c:100,e:10,k:0},
 {n:"Capas Shrine",lat:15.3300,lon:120.5900,d:"N",t:["heritage","viewpoint"],w:50,c:100,e:70,k:0},
 {n:"Cabanatuan Longganisa",lat:15.4860,lon:120.9680,d:"N",t:["food"],w:45,c:250,e:40,k:0},
 {n:"Pantabangan Lake",lat:15.8000,lon:121.1000,d:"N",t:["viewpoint","food"],w:60,c:300,e:230,k:1},
 {n:"Baler, Aurora",lat:15.7586,lon:121.5612,d:"N",t:["beach","viewpoint","coffee"],w:120,c:600,e:5,k:1},
 {n:"Hundred Islands",lat:16.2000,lon:120.0300,d:"N",t:["beach","viewpoint"],w:90,c:700,e:5,k:0},
 {n:"Dalton Pass",lat:16.2833,lon:121.0167,d:"N",t:["viewpoint","heritage"],w:40,c:80,e:900,k:1},
 {n:"Baguio · Burnham",lat:16.4110,lon:120.5930,d:"N",t:["coffee","food","viewpoint"],w:120,c:600,e:1500,k:1},
 {n:"Kennon Road Lookout",lat:16.3200,lon:120.5800,d:"N",t:["viewpoint"],w:30,c:50,e:900,k:1},
 {n:"San Juan, La Union",lat:16.6700,lon:120.3300,d:"N",t:["beach","coffee","food"],w:100,c:650,e:5,k:0},
 {n:"Paoay Church",lat:18.0600,lon:120.5200,d:"N",t:["heritage","viewpoint"],w:60,c:150,e:15,k:0},
 {n:"Vigan Calle Crisologo",lat:17.5747,lon:120.3869,d:"N",t:["heritage","food","coffee"],w:120,c:600,e:10,k:0},
 {n:"Iba, Zambales",lat:15.3280,lon:119.9780,d:"N",t:["beach","food"],w:75,c:450,e:5,k:0},
 {n:"Tagaytay Skyline",lat:14.1153,lon:120.9621,d:"S",t:["coffee","viewpoint","food"],w:90,c:500,e:640,k:1},
 {n:"Taal Heritage Town",lat:13.8800,lon:120.9210,d:"S",t:["heritage","food"],w:75,c:350,e:30,k:0},
 {n:"Mt. Batulao",lat:14.0500,lon:120.8000,d:"S",t:["viewpoint","coffee"],w:60,c:200,e:600,k:1},
 {n:"Nasugbu Beach",lat:14.0700,lon:120.6300,d:"S",t:["beach","food"],w:100,c:550,e:5,k:0},
 {n:"Lipa Coffee Row",lat:13.9411,lon:121.1631,d:"S",t:["coffee","food"],w:60,c:300,e:330,k:0},
 {n:"Caliraya Lake",lat:14.2670,lon:121.5500,d:"S",t:["viewpoint","coffee"],w:70,c:250,e:290,k:1},
 {n:"Pagsanjan Falls",lat:14.2700,lon:121.4550,d:"S",t:["viewpoint","heritage"],w:90,c:600,e:20,k:0},
 {n:"Lucban Pahiyas",lat:14.1130,lon:121.5560,d:"S",t:["food","heritage"],w:60,c:300,e:240,k:1},
 {n:"Lucena Pancit",lat:13.9370,lon:121.6170,d:"S",t:["food"],w:45,c:200,e:10,k:0},
 {n:"Sariaya Heritage",lat:13.9620,lon:121.5270,d:"S",t:["heritage","coffee"],w:50,c:200,e:90,k:0},
 {n:"Calatagan Lighthouse",lat:13.8300,lon:120.6290,d:"S",t:["beach","viewpoint"],w:70,c:300,e:10,k:0},
 {n:"Daet, Camarines Norte",lat:14.1122,lon:122.9550,d:"S",t:["beach","food"],w:75,c:400,e:5,k:0},
 {n:"Naga City",lat:13.6218,lon:123.1948,d:"S",t:["heritage","food","coffee"],w:90,c:450,e:10,k:0},
 {n:"Legazpi · Mayon View",lat:13.1391,lon:123.7438,d:"S",t:["viewpoint","food","coffee"],w:120,c:550,e:20,k:0},
 {n:"Tiaong Bukid Cafe",lat:13.9570,lon:121.3200,d:"S",t:["coffee","food"],w:50,c:250,e:120,k:1},
 {n:"Mt. Banahaw Ridge",lat:14.0640,lon:121.4850,d:"S",t:["viewpoint"],w:45,c:80,e:520,k:1}
];
const LIMITS={km:[20,1000],days:[1,7]};
const HAZ_TYPES={pothole:{n:"Pothole",c:"#F5A524"},wet:{n:"Wet / slippery",c:"#2F80ED"},slide:{n:"Landslide",c:"#E5484D"},flood:{n:"Flooded",c:"#2F80ED"},police:{n:"Checkpoint",c:"#6E56CF"}};
