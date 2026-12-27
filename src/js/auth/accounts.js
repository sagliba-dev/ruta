"use strict";
/* ============ ACCOUNTS (device-local prototype) ============ */
const A={mode:"login",method:"phone",step:"form",pend:null,code:"",tm:0,cd:0};
let users=LS.get("tilt_users",{}),sess=LS.get("tilt_sess",null);
if(!sess){try{sess=JSON.parse(sessionStorage.getItem("tilt_sess"))}catch(e){}}
async function sha(s){try{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("tilt:"+s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}catch(e){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return"x"+h}}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const val=id=>(document.getElementById(id)||{}).value||"";
const aerr=m=>{const e=$("#authErr");if(e){e.textContent=m;e.style.display=m?"block":"none"}};
const setMode=m=>{A.mode=m;A.step="form";renderAuth()};
const setMethod=m=>{A.method=m;A.step="form";renderAuth()};
const normPhone=s=>{let d=s.replace(/\D/g,"");if(d.startsWith("63"))d=d.slice(2);if(d.startsWith("0"))d=d.slice(1);return/^9\d{9}$/.test(d)?d:null};
const pwScore=p=>(p.length>=8)+(/[a-z]/.test(p)&&/[A-Z]/.test(p))+/\d/.test(p)+/[^A-Za-z0-9]/.test(p);
function pwMeter(){const s=pwScore(val("aPw")),w=[8,30,55,80,100][s],c=["#E5484D","#E5484D","#F5A524","#12B76A","#12B76A"][s];$("#pwBar").style.width=w+"%";$("#pwBar").style.background=c;$("#pwTxt").textContent=["Too short","Weak · add a number","Okay · add a capital letter","Good","Strong"][s]}
function togglePw(){const i=$("#aPw"),b=i.nextElementSibling;i.type=i.type==="password"?"text":"password";b.textContent=i.type==="password"?"Show":"Hide"}
const GSVG='<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.200 5.300-4.600 6.900l7.400 5.700c4.300-4 6.900-9.900 6.900-17.100z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.900-6.100a24 24 0 0 0 0 21.600l7.900-6.100z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.400-5.700c-2.100 1.400-4.900 2.300-8.500 2.300-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg>';
function formView(){
  const su=A.mode==="signup",ph=A.method==="phone";
  return`<h1 class="h1">${su?"Create your account":"Welcome back, rider"}</h1>
  <p class="sub">${su?"Free. Your bike profile makes every route fit your motorcycle.":"Log in to get your saved rides and bike profile."}</p>
  <button class="soc" onclick="A.step='google';renderAuth()">${GSVG}Continue with Google</button>
  <div class="or"><span>or use</span></div>
  <div class="seg" style="margin-bottom:14px"><button class="${ph?"on":""}" onclick="setMethod('phone')">Mobile number</button><button class="${ph?"":"on"}" onclick="setMethod('email')">Email</button></div>
  <div class="stack">
  ${su?`<div class="field"><label class="lbl">Your name</label><input id="aName" autocomplete="name" placeholder="Juan dela Cruz"></div>`:""}
  ${ph?`<div class="field"><label class="lbl">Mobile number</label><div class="phone"><span>🇵🇭 +63</span><input id="aPhone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="13" placeholder="9XX XXX XXXX"></div></div>`
  :`<div class="field"><label class="lbl">Email</label><input id="aEmail" type="email" autocomplete="email" placeholder="you@gmail.com"></div>
  <div class="field"><label class="lbl">Password</label><div class="pw"><input id="aPw" type="password" autocomplete="${su?"new-password":"current-password"}" placeholder="${su?"At least 8 characters":"Your password"}" ${su?'oninput="pwMeter()"':""}><button type="button" onclick="togglePw()">Show</button></div>${su?'<div class="meter"><i id="pwBar"></i></div><small id="pwTxt">Use 8+ characters with a number</small>':""}</div>`}
  ${su?`<div class="field"><label class="lbl">Engine size, cc (optional)</label><input id="aCC" type="number" inputmode="numeric" placeholder="150"><small>Sets tollway rules and average speed automatically.</small></div>
  <label class="chk"><input type="checkbox" id="aTerms"><span>I agree to the Terms and Privacy Policy, and to share my location while using RUTA.</span></label>`
  :`<div class="between"><label class="chk" style="align-items:center"><input type="checkbox" id="aKeep" checked><span>Keep me signed in</span></label>${ph?"":`<a href="#" onclick="A.step='forgot';renderAuth();return false">Forgot password?</a>`}</div>`}
  </div>
  <div class="err" id="authErr"></div>
  <button class="btn" onclick="submitAuth()">${ph?"Send code":su?"Create account":"Log in"}</button>
  <p class="swap">${su?"Already riding with RUTA?":"New to RUTA?"} <a href="#" onclick="setMode('${su?"login":"signup"}');return false">${su?"Log in":"Sign up"}</a></p>
  <button class="guest" onclick="guestIn()">Continue as guest</button>
  <small class="fine">Prototype: accounts live on this device only. No real SMS, email or Google request is sent.</small>`;
}
function otpView(){
  const p=A.pend,ph=p.id.startsWith("+"),dest=ph?p.id.replace(/(\+63)(\d{3})(\d{3})(\d{4})/,"$1 $2 *** $4"):p.id.replace(/^(.{2}).*(@.*)$/,"$1•••$2");
  return`<h1 class="h1">Enter your code</h1><p class="sub">We sent a 6-digit code to <b>${esc(dest)}</b>.</p>
  <div class="demo">Demo mode, nothing was sent. Your code is <b>${A.code}</b></div>
  <input class="otp" id="aOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="······" oninput="if(this.value.length===6)verifyOtp()">
  <div class="err" id="authErr"></div>
  <button class="btn" onclick="verifyOtp()">Verify</button>
  <div class="between" style="margin-top:14px"><button class="lnk" id="resend" ${A.cd>0?"disabled":""} onclick="sendCode()">${A.cd>0?"Resend in "+A.cd+"s":"Resend code"}</button><button class="lnk" onclick="A.step='form';renderAuth()">Go back</button></div>`;
}
const googleView=()=>`<h1 class="h1">Continue with Google</h1><p class="sub">Demo: pick any Gmail address. No request goes to Google. A real build needs a Google OAuth client ID and a server.</p>
  <div class="stack"><div class="field"><label class="lbl">Gmail address</label><input id="gMail" type="email" placeholder="you@gmail.com" autocomplete="email"></div></div>
  <div class="err" id="authErr"></div><button class="btn" onclick="googleIn()">Continue</button>
  <p class="swap"><a href="#" onclick="A.step='form';renderAuth();return false">Back</a></p>`;
const forgotView=()=>`<h1 class="h1">Reset password</h1><p class="sub">Enter your email and we'll send a code.</p>
  <div class="stack"><div class="field"><label class="lbl">Email</label><input id="aEmail" type="email" autocomplete="email"></div></div>
  <div class="err" id="authErr"></div><button class="btn" onclick="forgotGo()">Send code</button>
  <p class="swap"><a href="#" onclick="A.step='form';renderAuth();return false">Back to log in</a></p>`;
const resetView=()=>`<h1 class="h1">New password</h1><p class="sub">Choose something you haven't used before.</p>
  <div class="stack"><div class="field"><label class="lbl">New password</label><div class="pw"><input id="aPw" type="password" autocomplete="new-password" oninput="pwMeter()"><button type="button" onclick="togglePw()">Show</button></div><div class="meter"><i id="pwBar"></i></div><small id="pwTxt">Use 8+ characters with a number</small></div></div>
  <div class="err" id="authErr"></div><button class="btn" onclick="doReset()">Save and log in</button>`;
function renderAuth(){
  const v={form:formView,otp:otpView,google:googleView,forgot:forgotView,reset:resetView}[A.step]();
  $("#authBody").innerHTML=`<div class="logo big"><i></i>RUTA</div>`+v;
}
function sendCode(){A.code=String(Math.floor(100000+Math.random()*900000));A.step="otp";A.cd=30;renderAuth();clearInterval(A.tm);
  A.tm=setInterval(()=>{A.cd--;const e=$("#resend");if(e){e.textContent=A.cd>0?"Resend in "+A.cd+"s":"Resend code";e.disabled=A.cd>0}if(A.cd<=0)clearInterval(A.tm)},1000)}
async function submitAuth(){
  aerr("");const su=A.mode==="signup",ph=A.method==="phone",name=val("aName").trim();let id,pwh=null;
  if(su&&name.length<2)return aerr("Please enter your name.");
  if(ph){const d=normPhone(val("aPhone"));if(!d)return aerr("Enter a valid PH mobile number, e.g. 9171234567.");id="+63"+d}
  else{id=val("aEmail").trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(id))return aerr("Enter a valid email address.");
    const pw=val("aPw");if(pw.length<(su?8:1))return aerr(su?"Password needs at least 8 characters.":"Enter your password.");
    if(su&&pwScore(pw)<2)return aerr("Make the password stronger: add a number or a capital letter.");pwh=await sha(pw)}
  if(su){if(!$("#aTerms").checked)return aerr("Please accept the Terms to continue.");
    if(users[id])return aerr("This "+(ph?"number":"email")+" already has an account. Try logging in.");
    A.pend={intent:"signup",id,name,pwh,cc:+val("aCC")||0,type:ph?"phone":"email"};return sendCode()}
  const u=users[id];if(!u)return aerr("No account found. Check the "+(ph?"number":"email")+" or sign up.");
  if(ph){A.pend={intent:"login",id,keep:$("#aKeep").checked};return sendCode()}
  if(u.pwh!==pwh)return aerr("Wrong password. Try again or reset it.");
  startSession(u,$("#aKeep").checked);
}
function verifyOtp(){
  if(val("aOtp").trim()!==A.code)return aerr("That code doesn't match. Check and try again.");
  clearInterval(A.tm);const p=A.pend;
  if(p.intent==="signup"){const u={id:p.id,name:p.name,pwh:p.pwh,cc:p.cc,type:p.type};users[p.id]=u;LS.set("tilt_users",users);startSession(u,true)}
  else if(p.intent==="reset"){A.step="reset";renderAuth()}
  else startSession(users[p.id],p.keep);
}
function forgotGo(){const id=val("aEmail").trim().toLowerCase();if(!users[id]||!users[id].pwh)return aerr("No email account found for that address.");A.pend={intent:"reset",id};sendCode()}
async function doReset(){const pw=val("aPw");if(pw.length<8||pwScore(pw)<2)return aerr("Use 8+ characters with a number or capital letter.");const u=users[A.pend.id];u.pwh=await sha(pw);LS.set("tilt_users",users);startSession(u,true)}
function googleIn(){const m=val("gMail").trim().toLowerCase();if(!/^[^@\s]+@(gmail|googlemail)\.com$/.test(m))return aerr("Enter a Gmail address.");
  const id="g:"+m;if(!users[id]){const n=m.split("@")[0].replace(/[._]+/g," ").replace(/\b\w/g,c=>c.toUpperCase());users[id]={id,name:n,type:"google",cc:0};LS.set("tilt_users",users)}startSession(users[id],true)}
function guestIn(){startSession({id:"guest",name:"Guest",type:"guest",guest:true},false)}
function startSession(u,keep){
  sess={id:u.id,name:u.name,type:u.type,guest:!!u.guest};
  try{(keep&&!u.guest?localStorage:sessionStorage).setItem("tilt_sess",JSON.stringify(sess))}catch(e){}
  if(!u.guest){prof.rname=u.name;if(u.cc)prof.cc=u.cc;LS.set("tilt_prof",prof)}
  enterApp();toast(u.guest?"Browsing as guest":"Welcome, "+u.name.split(" ")[0]);if(pendSave&&plan&&!u.guest){pendSave=false;doSave()}
}
function logout(toSignup){try{localStorage.removeItem("tilt_sess");sessionStorage.removeItem("tilt_sess")}catch(e){}
  sess=null;exitSim();A.step="form";A.mode=toSignup?"signup":"login";renderAuth();$("#auth").classList.add("on")}
function renderAcct(){
  const e=$("#acct");if(!e||!sess)return;
  const id=sess.id.startsWith("+")?sess.id.replace(/(\+63)(\d{3})\d{3}(\d{4})/,"$1 $2 *** $3"):sess.id.replace(/^g:/,"");
  e.innerHTML=sess.guest?`<div><b>Guest</b><br><small style="color:var(--mut)">Data stays on this device. Create an account to keep it.</small></div><button class="btn sm" onclick="logout(true)">Create account</button>`
  :`<div><b>${esc(sess.name)}</b><br><small style="color:var(--mut)">${esc(id)}</small></div><button class="btn sm ghost" onclick="logout()">Log out</button>`;
}
function enterApp(){
  $("#auth").classList.remove("on");
  renderPlan();renderGarage();renderMenu();go("plan");setTimeout(resize,80);if(!userPos)locate(false);importRide();
}
