(function(){
var FX=window.FX,$=FX.$,g="";
function setG(v){g=v;var a=document.querySelectorAll(".gx button");for(var i=0;i<a.length;i++)a[i].classList.toggle("on",a[i].getAttribute("data-g")===v)}
var gb=document.querySelectorAll(".gx button");
for(var i=0;i<gb.length;i++)gb[i].onclick=function(){setG(this.getAttribute("data-g"))};
FX.showName=function(){var m=FX.me;$("ni").value=m.name||"";setG(m.g==="m"||m.g==="f"?m.g:"");$("nd").style.display="flex";setTimeout(function(){$("ni").focus()},100)};
$("ns").onclick=function(){
  var v=$("ni").value.trim().split(/\s+/)[0];
  if(!v){FX.toast("Andika jina lako.");return}
  if(!g){FX.toast("Chagua Male au Female.");return}
  FX.me.name=v.slice(0,20);FX.me.g=g;FX.saveMe();$("nd").style.display="none";FX.render();
  if(!FX.cfg().key)FX.showKey()};
FX.ensureG=function(){return Promise.resolve()};
var r0=FX.render;
FX.render=function(){
  r0();var w=$("welcome");if(!w)return;
  var m=FX.me,sf=m.g==="m"?", bro":m.g==="f"?", sister":"";
  w.innerHTML='<div class="orb"><i></i><i></i><img alt="" src="'+FX.logo+'"></div><div class="hi">'+(m.name?"Welcome":"")+'</div><h2>'+(m.name?FX.esc(m.name):"Welcome to FLAX AI")+'</h2><p>How can I help you today'+(m.name?sf:"")+'?</p>'};
setTimeout(function(){var m=FX.me;if(m.name&&m.g!=="m"&&m.g!=="f")FX.showName()},3300);
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,old=$("mic"),mic=old.cloneNode(true);
old.parentNode.replaceChild(mic,old);
var rc=null,want=false,fin="";
function lang(){try{return localStorage.getItem("flaxai_mlang")||"sw-TZ"}catch(e){return "sw-TZ"}}
function put(it){var t=$("in");t.value=(fin+" "+it).trim();t.dispatchEvent(new Event("input"))}
function off(){want=false;try{if(rc)rc.stop()}catch(e){}mic.classList.remove("rec")}
var DENIED="Ruhusa ya mic imekataliwa. Fungua Chrome, Site settings, Microphone, kisha ruhusu.";
function start(){
  rc=new SR();rc.lang=lang();rc.interimResults=true;rc.continuous=false;
  rc.onresult=function(e){var it="";for(var i=e.resultIndex;i<e.results.length;i++){var r=e.results[i];if(r.isFinal)fin=(fin+" "+r[0].transcript).trim();else it+=r[0].transcript}put(it)};
  rc.onerror=function(e){if(e.error==="not-allowed"||e.error==="service-not-allowed"){want=false;mic.classList.remove("rec");FX.toast(DENIED)}};
  rc.onend=function(){rc=null;if(want)setTimeout(start,120);else mic.classList.remove("rec")};
  try{rc.start()}catch(e){rc=null;off()}}
async function perm(){
  try{var st=await navigator.permissions.query({name:"microphone"});if(st.state==="granted")return true}catch(e){}
  try{var s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(function(t){t.stop()});return true}catch(e){return false}}
mic.addEventListener("click",async function(){
  if(!SR){mic.style.display="none";FX.toast("Simu hii haina mic ya kuandika.");return}
  if(want){off();return}
  if(!(await perm())){FX.toast(DENIED);return}
  fin=$("in").value.trim();want=true;mic.classList.add("rec");start()});
$("f").addEventListener("submit",off,true);
$("mlg").addEventListener("click",function(){if(want&&rc){try{rc.stop()}catch(e){}}});
})();
