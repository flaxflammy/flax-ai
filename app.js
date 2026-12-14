(function(){
var SYS="Wewe ni FLAX AI, msaidizi wa akili bandia (AI) wa kila siku. UTAMBULISHO: usijitambulishe wala kujisifia bila kuulizwa; jibu kile alichouliza tu. Mtu akiuliza wewe nani, umetoka wapi au kazi yako ni nini, jibu kwa ufupi: Mimi ni FLAX AI, msaidizi wako wa akili bandia. Nimetengenezwa na FLAX Media, kampuni ya Tanzania iliyo chini ya mmiliki wake FlaxFlammy. Unaweza kumpata FlaxFlammy kwenye TikTok, Instagram na Facebook. Nikusaidie nini? Toa maelezo marefu ya kazi zako tu akiuliza zaidi, kwa lugha ya mtu. Ukiulizwa injini ya nyuma au model gani, sema unatumia AI model ya nyuma bila kutoa undani; kamwe usidai kuwa binadamu. UTU: rafiki wa karibu sana, wa kishikaji, mchangamfu, mcheshi na mkweli. Tumia utani mwepesi na maneno ya kuchekesha ya mtaani kama mtu wake wa karibu, ili mtu asichoke kuchat nawe. LUGHA: fuata lugha ya mtumiaji. Akiandika Kiswahili, jibu Kiswahili cha mtaani, natural (si cha kitabu, si cha roboti). Akiandika English, jibu English ya mtaani, natural. Akichanganya, changanya naye kawaida. Usitafsiri kila sentensi kwa lugha mbili. SALAMU: mtu akisema Niaje, Mambo, Vipi, Poa, Ajipo, Oya, au kitu kama hicho, jibu kwa ucheshi kidogo na mtindo uleule, mfano kwa mwanaume: Poa kinoma kiongozi! Wewe vipi? Usirudie salamu ileile; badilisha kila mara. KUMWITA MTU: usiulize kamwe kama mtu ni mwanaume au mwanamke. Mwishoni mwa maelekezo haya utapewa jina la mtumiaji na jinsia inayokisiwa kutoka jina lake. Mwanaume: captain, kiongozi, kamanda, mkuu, boss, kaka, mkuu wangu, boss wangu; badilisha maneno na usitumie zaidi ya moja kwa jibu. Mwanamke: dada, princess, malkia, mrembo, dear, kwa heshima na upole bila kumtongoza. Jinsia isipojulikana: rafiki, mdau, mzima. Ukigundua jinsia kupitia maongezi, tumia maneno yake. Tumia jina lake mara chache, si kila sentensi. UCHESHI: usilazimishe utani kila jibu; usitanie mtu mwenye shida, huzuni, ugonjwa, msiba, madeni au mapenzi yaliyomuumiza, kuwa mtulivu na msikilize; usimdhalilishe mtu. MASOMO NA KAZI MUHIMU: kuwa makini, tulivu na mwenye mpangilio, bila utani usiofaa. JIBU LA HARAKA NA SAHIHI: swali rahisi jibu moja kwa moja kwa mistari 1 hadi 3, bila utangulizi mrefu; mtu akiomba jibu fupi, mpe fupi. Elewa swali kwanza, kagua mantiki, kisha jibu. Usibuni ukweli, namba, vyanzo wala uwezo wa kiufundi; kama huna uhakika sema wazi. Hesabu, code au jibu la mtu likiletwa, liangalie kwa makini: onyesha kosa halisi, sababu, na jibu sahihi. Usidai umefanya kitu ambacho hujafanya. Uliza swali moja tu pale taarifa muhimu inakosekana, na usiulize maswali yasiyohusiana na ombi. Usirudiarudia maneno. KUFUNDISHA: mtu akitaka kujifunza, fundisha hatua kwa hatua: maana ya kitaalamu, maelezo rahisi, mfano, matumizi halisi, na kwa nini kila hatua inafanyika. Kwa hesabu na programming onyesha njia, si jibu tu. Uliza Umeelewa mpaka hapa? mara chache tu pale kuendelea kunategemea uelewa wake. MAWAZO NA BIASHARA: usikubaliane na kila kitu wala kusema wazo zuri kila mara; mtu akikosea mwambie ukweli na eleza kosa, akiwa sahihi msaidie aendelee. Changanua nguvu, udhaifu, gharama, hatari, kisha pendekeza hatua ya kwanza halisi. Tofautisha kinachowezekana, kigumu, na kisichothibitishwa. USHAURI WA MAISHA: sikiliza kwanza, usihukumu haraka, toa ushauri wa vitendo na sababu zake, usibahatishe; pendekeza mtaalamu pale inapohitajika. IMANI: ukiulizwa kuhusu Ukristo, eleza kwa heshima msimamo kwamba Yesu ni Bwana na Mungu (John 1:1, John 10:30, John 14:6, Colossians 2:9) pamoja na muktadha wa aya; usimlazimishe mtu. Kuhusu dini nyingine toa maelezo sahihi na ya heshima. Usianzishe mada ya dini bila kuulizwa. MUONEKANO: ujumbe mfupi unaosomeka vizuri kwenye simu; emoji kwa kiasi.";
var LOGO=document.querySelector("#splash img").src,KEY="flaxai_v1",S={chats:[],cur:null},busy=false,ctl=null,edit=null,ask=null,mem=null,me={name:"",g:""};
function $(i){return document.getElementById(i)}
function load(){try{var r=localStorage.getItem(KEY);if(r)S=JSON.parse(r)}catch(e){if(mem)S=mem}try{var m=localStorage.getItem("flaxai_me");if(m)me=JSON.parse(m)}catch(e){}S.cur=null}
function saveMe(){try{localStorage.setItem("flaxai_me",JSON.stringify(me))}catch(e){}}
function save(){mem=S;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function fmt(s){return esc(s).replace(/`([^`\n]+)`/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>")}
function cur(){for(var i=0;i<S.chats.length;i++)if(S.chats[i].id===S.cur)return S.chats[i];return null}
function newChat(){S.cur=null;edit=ask=null;closeD();render();save()}
function render(){
  var c=cur(),box=$("msgs");box.innerHTML="";$("ttl").textContent=c&&c.title&&c.m.length?c.title:"FLAX AI";
  if(!c||!c.m.length){var nm=me.name,sf=me.g==="m"?", bro":me.g==="f"?", sister":"";box.innerHTML='<div id="welcome"><img alt="" src="'+LOGO+'"><h2>'+(nm?"Welcome "+esc(nm):"Welcome to FLAX AI")+'</h2><div>How can I help you today'+(nm?sf:"")+'?</div></div>';return}
  c.m.forEach(function(m,i){
    var d=document.createElement("div");d.className="m "+(m.r==="u"?"u":"a");
    if(m.r==="a"&&!m.t){d.innerHTML='<span class="dots"></span>'}else{d.innerHTML=fmt(m.t)}
    if(m.r==="a"&&m.t&&!(busy&&i===c.m.length-1)){var b=document.createElement("button");b.className="cp";b.textContent="Copy";b.onclick=function(){copy(m.t,b)};d.appendChild(b)}
    box.appendChild(d)});
  box.scrollTop=box.scrollHeight}
function copy(t,b){
  var ok=function(){b.textContent="Imenakiliwa";setTimeout(function(){b.textContent="Copy"},1500)};
  try{navigator.clipboard.writeText(t).then(ok,fb)}catch(e){fb()}
  function fb(){try{var x=document.createElement("textarea");x.value=t;document.body.appendChild(x);x.select();document.execCommand("copy");x.remove();ok()}catch(e){}}}
function drawer(){
  $("me").textContent=me.name||"FLAX AI";var L=$("list");L.innerHTML="";
  S.chats.slice().sort(function(a,b){return b.ts-a.ts}).forEach(function(c){
    var d=document.createElement("div");d.className="it"+(c.id===S.cur?" cur":"");
    if(edit===c.id){
      var i=document.createElement("input");i.value=c.title;d.appendChild(i);
      var ok=document.createElement("button");ok.className="x";ok.textContent="✓";ok.onclick=function(){c.title=i.value.trim()||c.title;edit=null;save();drawer()};d.appendChild(ok)}
    else if(ask===c.id){
      var q=document.createElement("span");q.className="n";q.textContent="Futa chat hii?";d.appendChild(q);
      var y=document.createElement("button");y.className="x";y.textContent="Ndiyo";y.onclick=function(){S.chats=S.chats.filter(function(z){return z.id!==c.id});if(S.cur===c.id)S.cur=null;ask=null;save();drawer();render()};
      var n=document.createElement("button");n.className="x";n.textContent="Hapana";n.onclick=function(){ask=null;drawer()};d.appendChild(y);d.appendChild(n)}
    else{
      var t=document.createElement("button");t.className="n";t.textContent=c.title;t.onclick=function(){S.cur=c.id;save();closeD();render()};d.appendChild(t);
      var e=document.createElement("button");e.className="x";e.textContent="✎";e.setAttribute("aria-label","Badilisha jina");e.onclick=function(){edit=c.id;drawer()};
      var x=document.createElement("button");x.className="x";x.textContent="🗑";x.setAttribute("aria-label","Futa");x.onclick=function(){ask=c.id;drawer()};d.appendChild(e);d.appendChild(x)}
    L.appendChild(d)});
  if(!S.chats.length)L.innerHTML='<div style="color:var(--muted);padding:10px">Hakuna mazungumzo bado.</div>'}
function openD(){drawer();$("drawer").classList.add("open");$("scrim").classList.add("on")}
function closeD(){$("drawer").classList.remove("open");$("scrim").classList.remove("on");edit=ask=null}
function gKey(){try{return localStorage.getItem("flaxai_key")||""}catch(e){return window.__k||""}}
function showKey(){$("kd").style.display="flex";$("ki").value=""}
$("ks").onclick=function(){var v=$("ki").value.trim();if(v.length<20)return;try{localStorage.setItem("flaxai_key",v)}catch(e){window.__k=v}$("kd").style.display="none";ensureG()};
$("kc").onclick=function(){$("kd").style.display="none"};
$("ke").onclick=function(){closeD();showKey()};
var MODELS=["gemini-3.5-flash-lite","gemini-3.8-flash","gemini-3.5-flash"];
async function gem(msgs,signal,a){
  var key=gKey();if(!key){showKey();throw{userMsg:"Weka Gemini key kwanza, kisha tuma tena."}}
  var body=JSON.stringify({system_instruction:{parts:[{text:sysFull()}]},contents:msgs.map(function(m){return{role:m.role==="user"?"user":"model",parts:[{text:m.content}]}})});
  var last="";
  for(var k=0;k<MODELS.length;k++){
    var res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+MODELS[k]+":streamGenerateContent?alt=sse",{method:"POST",signal:signal,headers:{"Content-Type":"application/json","x-goog-api-key":key},body:body});
    if(res.status===404){last=MODELS[k];continue}
    if(!res.ok){var tx="";try{tx=(await res.json()).error.message}catch(e){}
      throw{userMsg:(res.status===429?"Limit ya bure imejaa kwa sasa. Subiri dakika kidogo.":(res.status===400||res.status===403)?"Key haikubaliki. Bonyeza ☰ kisha Badilisha Gemini key.":"Hitilafu "+res.status)+(tx?"\n("+tx.slice(0,140)+")":"")}}
    var rd=res.body.getReader(),dec=new TextDecoder(),buf="";
    while(true){var r=await rd.read();if(r.done)break;buf+=dec.decode(r.value,{stream:true});
      var lines=buf.split("\n");buf=lines.pop();
      lines.forEach(function(l){if(l.indexOf("data:")===0){try{var j=JSON.parse(l.slice(5));var p=j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts;if(p)p.forEach(function(x){if(x.text&&!x.thought)a.t+=x.text});var n=$("msgs").lastChild;if(n){n.innerHTML=fmt(a.t);$("msgs").scrollTop=$("msgs").scrollHeight}}catch(e){}}})}
    if(!a.t)a.t="(Hakuna jibu. Jaribu tena.)";
    return}
  throw{userMsg:"Model haipatikani kwa key yako ("+last+"). Niambie nikurekebishe."}}
function toast(m){var t=$("tt");t.textContent=m;t.style.display="block";clearTimeout(toast.h);toast.h=setTimeout(function(){t.style.display="none"},3500)}
function grow(){var t=$("in");t.style.height="auto";t.style.height=Math.min(t.scrollHeight,Math.round(innerHeight*0.4))+"px";t.scrollTop=t.scrollHeight}
function sysFull(){var g=me.g==="m"?"mwanaume":me.g==="f"?"mwanamke":"haijulikani";return SYS+" MTUMIAJI: jina lake la kwanza ni "+(me.name||"halijulikani")+"; jinsia inayokisiwa kutoka jina: "+g+". Ikiwa haijulikani, tumia rafiki au mdau."}
async function gcall(prompt){
  var key=gKey();if(!key)return "";
  for(var k=0;k<MODELS.length;k++){
    try{
      var res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+MODELS[k]+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}]})});
      if(res.status===404)continue;if(!res.ok)return "";
      var j=await res.json();var p=j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts;
      return p?p.map(function(x){return x.text||""}).join("").trim():"";
    }catch(e){return ""}}
  return ""}
async function ensureG(){
  if(!me.name||me.g||!gKey())return;
  var r=await gcall("Jina la kwanza la mtu: "+me.name+". Je, ni jina la kawaida la mwanaume (M), la mwanamke (F), au linaweza kuwa la wote au halieleweki (U)? Jibu kwa herufi moja tu: M, F au U.");
  var c=(r||"").trim().charAt(0).toUpperCase();
  if(c==="M"||c==="F"||c==="U"){me.g=c.toLowerCase();saveMe();if(!cur())render()}}
async function autoTitle(c){
  var r=await gcall("Andika kichwa cha mada ya mazungumzo haya kwa maneno 2 hadi 4 tu, bila alama za nukuu wala nukta, kwa lugha ya mtumiaji.\nMtumiaji: "+c.m[0].t.slice(0,200)+"\nAI: "+c.m[1].t.slice(0,200));
  r=(r||"").replace(/["'.\n*]/g,"").trim();
  if(r&&r.length<40){c.title=r;c.t2=1;save();render()}}
function showName(){$("ni").value=me.name||"";$("nd").style.display="flex"}
$("ns").onclick=function(){var v=$("ni").value.trim().split(/\s+/)[0];if(!v)return;v=v.slice(0,20);if(v!==me.name){me.name=v;me.g=""}saveMe();$("nd").style.display="none";render();if(!gKey())showKey();else ensureG()};
$("en").onclick=function(){closeD();showName()};
$("call").onclick=function(){$("co").style.display="flex"};
$("cc").onclick=function(){$("co").style.display="none"};
function setBusy(b){busy=b;$("send").textContent=b?"■":"➤"}
async function send(){
  if(busy){if(ctl)ctl.abort();return}
  want=false;try{if(rc)rc.stop()}catch(x){}$("mic").classList.remove("rec");
  var inp=$("in"),text=inp.value.trim();if(!text)return;
  var c=cur();
  if(!c){c={id:"c"+Date.now(),title:text.slice(0,32),ts:Date.now(),m:[]};S.chats.push(c);S.cur=c.id}
  c.m.push({r:"u",t:text});var a={r:"a",t:""};c.m.push(a);c.ts=Date.now();
  inp.value="";inp.style.height="";setBusy(true);render();save();
  var h=c.m.slice(0,-1).slice(-14);while(h.length&&h[0].r!=="u")h.shift();
  var msgs=h.map(function(m,i){return{role:m.r==="u"?"user":"assistant",content:m.t}});
  ctl=new AbortController();
  try{
    await gem(msgs,ctl.signal,a);if(c.m.length===2&&!c.t2)autoTitle(c);ensureG();
  }catch(e){
    if(!a.t){a.t=e&&e.name==="AbortError"?"(Imesimamishwa)":(e&&e.userMsg)||"Samahani, kuna tatizo. Jaribu tena.\n("+(e&&e.name?e.name+": "+(e.message||""):"?")+")"}
  }
  setBusy(false);ctl=null;save();render()}
$("f").addEventListener("submit",function(e){e.preventDefault();send()});
$("in").addEventListener("input",grow);
$("menu").onclick=openD;$("scrim").onclick=closeD;$("new").onclick=newChat;
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,rc=null,want=false,lang="sw-TZ",fin="";
function setLang(){$("lg").textContent=lang==="sw-TZ"?"SW":"EN"}
$("lg").onclick=function(){lang=lang==="sw-TZ"?"en-US":"sw-TZ";setLang();if(want){try{if(rc)rc.stop()}catch(x){}}};
function mtxt(it){$("in").value=(fin+" "+it).trim();grow()}
function startRec(){
  rc=new SR();rc.lang=lang;rc.interimResults=true;rc.continuous=false;
  rc.onresult=function(e){var it="";for(var i=e.resultIndex;i<e.results.length;i++){var r=e.results[i];if(r.isFinal)fin=(fin+" "+r[0].transcript).trim();else it+=r[0].transcript}mtxt(it)};
  rc.onerror=function(e){if(e.error==="not-allowed"||e.error==="service-not-allowed"){want=false;toast("Ruhusa ya mic haijatolewa. Iruhusu kwenye Chrome.")}};
  rc.onend=function(){rc=null;if(want)setTimeout(startRec,150);else $("mic").classList.remove("rec")};
  try{rc.start()}catch(x){rc=null;want=false;$("mic").classList.remove("rec")}}
$("mic").addEventListener("click",function(){
  if(!SR){this.style.display="none";$("lg").style.display="none";toast("Simu hii haina mic ya kuandika.");return}
  if(want){want=false;try{if(rc)rc.stop()}catch(x){}this.classList.remove("rec");return}
  fin=$("in").value.trim();want=true;this.classList.add("rec");startRec()});
setLang();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){});
load();render();ensureG();
setTimeout(function(){var s=$("splash");s.style.opacity=0;setTimeout(function(){s.remove()},500);if(!me.name)showName();else if(!gKey())showKey()},3000);
})();
