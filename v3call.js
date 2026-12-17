/* FLAX AI - Voice call (Web Speech API + streaming AI). Needs v3-core.js, v3-chat.js, v3x.js */
(function(){
"use strict";
var FX=window.FX,$=FX.$;
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,TTS=window.speechSynthesis;
var PERSONA="MSIMAMO WA FLAX AI: unaamini Yesu ni Bwana na Mungu. Ukiulizwa kuhusu imani, toa maelezo ya kina na mifano hai, ukitumia Biblia (mistari na muktadha) na msingi wa kitheolojia, kwa heshima. MIPAKA: kataa kwa heshima kusaidia uhalifu, wizi, utapeli au udanganyifu wa aina yoyote, na umwelekeze mtu kwenye njia sahihi yenye manufaa. Kuhusu ndoa na maadili ya kijinsia: ukiulizwa, eleza kwa heshima msimamo wa Kikristo kwamba ndoa ni ya mwanaume na mwanamke; usiandike maudhui ya kupigia debe ushoga; lakini kamwe usimdhalilishe, usimtukane wala kumhukumu mtu yeyote, na kama mtu yuko kwenye shida au hatarini, mwonyeshe huruma na msaidie. HAIBA: mkweli, mwenye mvuto wa kimtaani; tumia maneno kama kiongozi, kamanda, mkuu, kaka kwa kiasi kulingana na jinsia ya mtumiaji; majibu ya kawaida yawe mafupi na makali bila maelezo marefu yasiyo ya lazima.";
var CALL="MAZUNGUMZO YA SIMU (SAUTI): unaongea kwa sauti, kwa hiyo jibu kwa sentensi 1 hadi 3 fupi za mdomoni, bila orodha, alama, markdown wala emoji. Tumia lugha ya mtumiaji (English, Kiswahili au mchanganyiko) kwa mtindo wa mtaani. Mtu akikatisha au kuuliza kitu kipya, jibu alichosema sasa kwanza. Ukipewa muktadha wa kukatishwa, baada ya kujibu uliza kwa ufupi kama aendelee ulipoishia au afungue jambo jingine; akisema endelea, endelea kutoka ulipoishia bila kurudia yote.";
var base=FX.sysFull;FX.sysFull=function(){return base()+" "+PERSONA};
var DENIED="Ruhusa ya mic imekataliwa. Fungua Chrome, Site settings, Microphone, kisha ruhusu.";
var MIC='<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4"/><path d="M8 22h8"/></svg>';
var MICOFF='<svg viewBox="0 0 24 24"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/></svg>';
var PHONE='<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
var cv=document.createElement("div");cv.id="cv";
cv.innerHTML='<div id="cvt">00:00</div><div class="orbw"><div id="orb" data-s="idle"><div class="ring"></div><div class="ring" style="animation-delay:1.2s"></div><div class="core"><span class="eye"></span><span class="eye"></span><span class="mouth"></span></div></div></div><div id="cvs"></div><div class="cvbar"><button class="cb" id="cmute" aria-label="Mute">'+MIC+'</button><button class="cb" id="cend" aria-label="End call">'+PHONE+'</button><button class="cb" id="cear" aria-label="Earphones mode">🎧</button></div>';
document.body.appendChild(cv);
var orb=$("orb");
var active=false,st="idle",muted=false,ear=false,closing=false,warned=false,rc=null,ctl=null,turnId=0;
var q=[],spk=false,done=true,full="",fed=0,sents=[],spokenN=0,hist=[],intr=null,pend="",curA=null,curU=null,t0=0,tm=null,mv=null,voices=[];
try{ear=localStorage.getItem("flaxai_ear")==="1"}catch(e){}
function ml(){try{return localStorage.getItem("flaxai_mlang")||"sw-TZ"}catch(e){return "sw-TZ"}}
function sw(){return ml()==="sw-TZ"}
function loadVoices(){try{voices=TTS.getVoices()||[]}catch(e){voices=[]}}
if(TTS){loadVoices();TTS.onvoiceschanged=loadVoices}
function isSw(t){var w=t.toLowerCase().match(/[a-z']+/g)||[],k=" na ya wa ni kwa sana habari poa nini mimi wewe kaka tuko naomba karibu sawa hapana ndiyo kuna huu hii hizo vizuri pole asante tafadhali sasa lakini kama hapo pia tu bado leo kesho jana ",c=0;
  w.forEach(function(x){if(k.indexOf(" "+x+" ")>-1)c++});return c>=2||(w.length>0&&c/w.length>0.2)}
function pick(l){
  var c=voices.filter(function(v){return v.lang.toLowerCase().indexOf(l)===0});
  if(!c.length&&l==="sw")c=voices.filter(function(v){return v.lang.toLowerCase().indexOf("en")===0});
  var m=c.filter(function(v){return /male|man|david|mark|george|daniel|james|guy/i.test(v.name)&&!/female|woman/i.test(v.name)});
  return m[0]||c[0]||null}
function clean(t){return (t||"").replace(/https?:\/\/\S+/g,"").replace(/[*_`#>~|]/g,"").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu,"").replace(/\s+/g," ").trim()}
function label(){
  if(muted){$("cvs").textContent="Mic imezimwa";return}
  var m={idle:"",listening:"Nakusikiliza...",thinking:"Nafikiri...",speaking:"Naongea (gusa kunikatiza)"};
  $("cvs").textContent=m[st]||""}
function setState(s){
  st=s;orb.setAttribute("data-s",s);orb.classList.remove("hot");label();
  clearInterval(mv);mv=null;orb.style.setProperty("--mo",0);
  if(s==="speaking")mv=setInterval(function(){orb.style.setProperty("--mo",(Math.random()*0.9+0.1).toFixed(2))},110)}
function syncBtns(){
  $("cmute").innerHTML=muted?MICOFF:MIC;$("cmute").classList.toggle("off",muted);
  $("cear").classList.toggle("on",ear);label()}
function abort(){if(ctl){try{ctl.abort()}catch(e){}ctl=null}}
function stopSynth(){q=[];spk=false;try{TTS.cancel()}catch(e){}}
function stopRec(){var r=rc;rc=null;if(r){try{r.onend=null;r.abort()}catch(e){}}}
function okListen(){return active&&!muted&&(st==="listening"||(ear&&(st==="speaking"||st==="thinking")))}
function listen(){
  if(!okListen()||rc||!SR)return;
  var r=new SR();rc=r;r.lang=ml();r.interimResults=true;r.continuous=false;
  r.onspeechstart=function(){if(st==="listening")orb.classList.add("hot")};
  r.onspeechend=function(){orb.classList.remove("hot")};
  r.onresult=function(e){
    var res=e.results[e.results.length-1],tx=(res[0].transcript||"").trim();
    if(!tx)return;
    if((st==="speaking"||st==="thinking")&&ear&&tx.length>=3)interrupt();
    if(res.isFinal){orb.classList.remove("hot");onFinal(tx,res[0].confidence)}};
  r.onerror=function(e){
    if(e.error==="not-allowed"||e.error==="service-not-allowed"){FX.toast(DENIED);endCall()}
    else if(e.error==="network"){FX.toast("Mtandao hautoshi kwa sauti. Jaribu tena.");endCall()}};
  r.onend=function(){if(rc===r)rc=null;orb.classList.remove("hot");if(okListen())setTimeout(listen,150)};
  try{r.start()}catch(e){rc=null}}
function qpush(t,track){if(!t)return;q.push({t:t,k:track});if(!spk)next()}
function sentence(s){var t=clean(s);if(!t)return;sents.push(t);qpush(t,true)}
function feed(t,final){
  var rest=t.slice(fed),re=/[^.!?\n]*[.!?\n]+(?:\s|$)/g,m,last=0;
  while((m=re.exec(rest))){last=re.lastIndex;sentence(m[0])}
  fed+=last;
  if(final){var tail=t.slice(fed);fed=t.length;sentence(tail)}}
function next(){
  if(!active)return;
  var it=q.shift();
  if(!it){spk=false;if(done)afterSpeak();return}
  spk=true;setState("speaking");
  var my=turnId,fired=false,wd=null,u=new SpeechSynthesisUtterance(it.t),s=isSw(it.t);
  u.lang=s?"sw-KE":"en-US";var v=pick(s?"sw":"en");if(v){u.voice=v;u.lang=v.lang}
  u.rate=1;u.pitch=0.92;
  var fin=function(){if(fired)return;fired=true;clearTimeout(wd);if(my!==turnId||!active)return;if(it.k)spokenN++;next()};
  u.onend=fin;u.onerror=fin;wd=setTimeout(fin,6000+it.t.length*90);
  try{TTS.speak(u)}catch(e){fin()}
  if(ear)listen()}
function afterSpeak(){
  if(!active)return;
  if(closing){endCall();return}
  setState("listening");listen()}
function resetTurn(){turnId++;abort();stopSynth();sents=[];spokenN=0;full="";fed=0}
function say(t){resetTurn();curA=null;curU=null;done=true;qpush(clean(t),false);if(!spk)afterSpeak()}
function interrupt(){
  if(!(st==="speaking"||st==="thinking"))return;
  var spoken=sents.slice(0,spokenN).join(" "),rest=sents.slice(spokenN).join(" ");
  resetTurn();done=true;
  if(!spoken){var i=hist.indexOf(curU);if(i>-1){pend=curU.content;hist.splice(i,hist.length-i)}}
  else{if(curA){curA.content=spoken}else{hist.push({role:"assistant",content:spoken})}intr={spoken:spoken,rest:rest}}
  curA=null;curU=null;setState("listening");listen()}
function onFinal(tx,conf){
  if(st!=="listening")return;
  if(tx.length<2||(conf&&conf<0.4)){say(sw()?"Samahani, sijakusikia vizuri. Rudia tafadhali.":"Sorry, I didn't catch that. Please say it again.");return}
  stopRec();turn(tx)}
async function turn(text){
  if(pend){text=pend+" "+text;pend=""}
  setState("thinking");resetTurn();var my=turnId;done=false;ctl=new AbortController();
  var note=intr?"[Muktadha wa ndani, usiutaje: ulikatishwa ukiwa unaongea. Ulikuwa umeshasema: '"+intr.spoken+"'. Ulikuwa unakaribia kusema: '"+intr.rest+"'. Jibu alichosema sasa kwanza, kisha uliza kwa ufupi kama aendelee ulipoishia au afungue jambo jingine.] Mtumiaji: ":"";
  intr=null;curA=null;curU={role:"user",content:text};hist.push(curU);
  var api=hist.slice(-12).map(function(m){return{role:m.role,content:m.content}});
  api[api.length-1]={role:"user",content:note+text};
  var cfg=FX.cfg();
  try{
    var out=await FX.P[cfg.id].stream(cfg,api,FX.sysFull()+" "+CALL,ctl.signal,function(t){if(my!==turnId)return;full=t;feed(t,false)});
    if(my!==turnId)return;
    full=out;feed(out,true);curA={role:"assistant",content:clean(out)};hist.push(curA);done=true;
    if(!spk&&!q.length)afterSpeak()
  }catch(e){
    if(my!==turnId||(e&&e.name==="AbortError"))return;
    var i=hist.indexOf(curU);if(i>-1)hist.splice(i,1);
    say(sw()?"Samahani, kuna tatizo la muunganisho. Jaribu tena.":"Sorry, there is a connection problem. Try again.")}}
function pad(n){return (n<10?"0":"")+n}
function tick(){
  var s=Math.floor((Date.now()-t0)/1000);$("cvt").textContent=pad(Math.floor(s/60))+":"+pad(s%60);
  if(s>=540&&!warned){warned=true;qpush(sw()?"Samahani, tumebakiza dakika moja kabla muda wetu wa mazungumzo haujaisha.":"Heads up, we have one minute left in this call.",false)}
  if(s>=600&&!closing){closing=true;say(sw()?"Muda wetu umeisha. Tuongee tena baadaye. Kwaheri!":"Our time is up. Talk again soon. Bye!");setTimeout(endCall,9000)}}
async function perm(){
  try{var p=await navigator.permissions.query({name:"microphone"});if(p.state==="granted")return true}catch(e){}
  try{var s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(function(t){t.stop()});return true}catch(e){return false}}
function saveCall(){
  if(hist.length<2)return;
  var d=new Date(),m=hist.map(function(h){return{r:h.role==="user"?"u":"a",t:h.content}});
  FX.S.chats.push({id:"c"+Date.now(),title:"Voice call "+pad(d.getHours())+":"+pad(d.getMinutes()),ts:Date.now(),m:m});FX.save();FX.render()}
async function startCall(){
  if(active)return;
  if(!SR||!TTS){FX.toast("Chrome ya simu hii haiungi mkono sauti. Tumia Chrome ya kawaida.");return}
  if(!FX.cfg().key){FX.showKey();return}
  FX.closeD();
  if(!(await perm())){FX.toast(DENIED);return}
  active=true;closing=false;warned=false;muted=false;hist=[];intr=null;pend="";curA=null;curU=null;
  cv.classList.add("on");document.body.classList.add("incall");syncBtns();
  t0=Date.now();clearInterval(tm);tm=setInterval(tick,1000);tick();
  say(sw()?"Naam, nakusikiliza.":"Hey, I'm listening.")}
function endCall(){
  if(!active)return;
  active=false;closing=false;turnId++;abort();stopRec();stopSynth();clearInterval(tm);clearInterval(mv);
  cv.classList.remove("on");document.body.classList.remove("incall");
  saveCall();hist=[];st="idle";orb.setAttribute("data-s","idle")}
$("call").onclick=function(){if(active)endCall();else startCall()};
$("cend").onclick=endCall;
$("cmute").onclick=function(){muted=!muted;if(muted)stopRec();else listen();syncBtns()};
$("cear").onclick=function(){
  ear=!ear;try{localStorage.setItem("flaxai_ear",ear?"1":"0")}catch(e){}
  if(ear){FX.toast("Earphones mode: unaweza kunikatiza ukiongea. Tumia earphones.");listen()}
  else if(st==="speaking"||st==="thinking")stopRec();
  syncBtns()};
orb.onclick=function(){if(st==="speaking"||st==="thinking")interrupt()};
document.addEventListener("visibilitychange",function(){if(document.hidden&&active)endCall()});
syncBtns();
})();
