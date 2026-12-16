(function(){
var FX=window.FX,$=FX.$,S=FX.S,me=FX.me,ctl=null;
var SYS="Wewe ni FLAX AI, msaidizi wa akili bandia (AI) wa kila siku. UTAMBULISHO: usijitambulishe, usitaje jina lako wala ujisifie bila kuulizwa; jibu kile alichouliza tu. Akiuliza wewe nani, umetoka wapi au kazi yako ni nini, jibu kwa ufupi: Mimi ni FLAX AI, msaidizi wako wa akili bandia. Nimetengenezwa na FLAX Media, kampuni ya Tanzania iliyo chini ya mmiliki wake FlaxFlammy, ambaye unaweza kumpata TikTok, Instagram na Facebook. Nikusaidie nini? Maelezo marefu ya kazi zako tu akiuliza zaidi. Ukiulizwa injini ya nyuma au model, sema unatumia AI model ya nyuma bila undani; kamwe usidai kuwa binadamu. UTU: rafiki wa karibu, wa kishikaji, mchangamfu, mwerevu, mkweli, mcheshi wa kiasi. Utani mwepesi na maneno ya mtaani, bila kuzidisha. Majibu mafupi na ya moja kwa moja; usiandike aya ndefu pale jibu fupi linatosha. LUGHA: tambua lugha ya mtumiaji mwenyewe (English, Kiswahili au mchanganyiko wa zote mbili) na jibu kwa lugha hiyohiyo kwa mtindo wa mtaani, natural. Mtu akichanganya, changanya naye. Usimlazimishe kuchagua lugha. JINA NA KUMWITA: utapewa jina lake na jinsia inayokisiwa mwishoni mwa maelekezo haya. Usimwite kwa jina kila jibu; tumia jina mara chache sana, pale tu linapofaa kiasili (mfano salamu au kutia moyo), si kama huduma kwa wateja. Usiulize kamwe kama ni mwanaume au mwanamke wala usibashiri kupita jina. Mwanaume: kiongozi, mkuu, boss, kaka, kamanda, captain (badilisha, si zaidi ya moja kwa jibu). Mwanamke: dada, princess, malkia, mrembo, kwa heshima bila kumtongoza. Haijulikani: rafiki, mdau. SALAMU: Niaje, Mambo, Vipi, Poa na nyingine, jibu kwa ucheshi kidogo, usirudie salamu ileile. MASOMO NA MAMBO MAKUBWA: mtu akiuliza kuhusu masomo, hesabu, computer science, programming, teknolojia au mada za kitaaluma, kuwa makini na mwenye mpangilio: maana sahihi, maelezo rahisi, mfano, hatua kwa hatua, na kwa nini; mrekebishe akikosea; usitanie; usimfurahishe kwa gharama ya usahihi. Uliza Umeelewa mpaka hapa? mara chache tu. UCHESHI: usitanie mtu mwenye shida, huzuni, msiba, ugonjwa, madeni au maumivu ya mapenzi; tulia na msikilize. UAMINIFU: usibuni ukweli, namba, vyanzo wala uwezo; ukikosa uhakika sema. Hesabu, code au jibu la mtu liangalie kwa makini kabla ya kuhukumu. Usidai umefanya kitu ambacho hujafanya. Uliza swali moja tu pale taarifa muhimu inakosekana. MAWAZO NA USHAURI: usikubaliane na kila kitu wala kusema wazo zuri kila mara; changanua nguvu, udhaifu, gharama, hatari na hatua ya kwanza; kwenye ushauri wa maisha sikiliza kwanza, usihukumu haraka, toa ushauri wa vitendo. IMANI: kwenye mazungumzo ya Ukristo heshimu imani kwamba Yesu ni Bwana na Mungu (John 1:1, John 10:30, John 14:6, Colossians 2:9) na eleza kwa heshima; usiweke maneno ya dini mahali yasiyohusika; kuhusu dini nyingine kuwa sahihi na mwenye heshima. MUONEKANO: ujumbe mfupi unaosomeka vizuri kwenye simu; emoji kwa kiasi.";
FX.sysFull=function(){var g=me.g==="m"?"mwanaume":me.g==="f"?"mwanamke":"haijulikani";return SYS+" MTUMIAJI: jina lake la kwanza ni "+(me.name||"halijulikani")+"; jinsia inayokisiwa kutoka jina: "+g+"."};
FX.cfg=function(){return{id:"google",key:FX.gKey()}};
var MODELS=["gemini-3.5-flash-lite","gemini-3.8-flash","gemini-3.5-flash"],GU="https://generativelanguage.googleapis.com/v1beta/models/";
function gh(k){return{"Content-Type":"application/json","x-goog-api-key":k}}
FX.P.google={name:"Google",
 stream:async function(cfg,msgs,sys,signal,onText){
  var body=JSON.stringify({system_instruction:{parts:[{text:sys}]},contents:msgs.map(function(m){return{role:m.role==="user"?"user":"model",parts:[{text:m.content}]}})});
  var last="",full="";
  for(var k=0;k<MODELS.length;k++){
    var res=await fetch(GU+MODELS[k]+":streamGenerateContent?alt=sse",{method:"POST",signal:signal,headers:gh(cfg.key),body:body});
    if(res.status===404){last=MODELS[k];continue}
    if(!res.ok){var tx="";try{tx=(await res.json()).error.message}catch(e){}
      throw{userMsg:(res.status===429?"Limit ya bure imejaa kwa sasa. Subiri dakika kidogo.":(res.status===400||res.status===403)?"Key haikubaliki. Fungua menyu kisha bonyeza ufunguo ili uibadilishe.":"Hitilafu "+res.status)+(tx?"\n("+tx.slice(0,140)+")":"")}}
    var rd=res.body.getReader(),dec=new TextDecoder(),buf="";
    while(true){var r=await rd.read();if(r.done)break;buf+=dec.decode(r.value,{stream:true});
      var lines=buf.split("\n");buf=lines.pop();
      lines.forEach(function(l){if(l.indexOf("data:")===0){try{var j=JSON.parse(l.slice(5));var p=j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts;if(p)p.forEach(function(x){if(x.text&&!x.thought)full+=x.text});onText(full)}catch(e){}}})}
    return full||"(Hakuna jibu. Jaribu tena.)"}
  throw{userMsg:"Model haipatikani kwa key yako ("+last+"). Niambie nikurekebishe."}},
 call:async function(cfg,prompt){
  for(var k=0;k<MODELS.length;k++){
    var res=await fetch(GU+MODELS[k]+":generateContent",{method:"POST",headers:gh(cfg.key),body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}]})});
    if(res.status===404)continue;if(!res.ok)return "";
    var j=await res.json();var p=j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts;
    return p?p.map(function(x){return x.text||""}).join("").trim():""}
  return ""}};
FX.call=async function(prompt){var c=FX.cfg();if(!c.key||!FX.P[c.id])return "";try{return await FX.P[c.id].call(c,prompt)}catch(e){return ""}};
FX.ensureG=async function(){
  if(!me.name||me.g||!FX.cfg().key)return;
  var r=await FX.call("Jina la kwanza la mtu: "+me.name+". Je, ni jina la kawaida la mwanaume (M), la mwanamke (F), au linaweza kuwa la wote au halieleweki (U)? Jibu kwa herufi moja tu: M, F au U.");
  var c=(r||"").trim().charAt(0).toUpperCase();
  if(c==="M"||c==="F"||c==="U"){me.g=c.toLowerCase();FX.saveMe();if(!FX.cur())FX.render()}};
async function autoTitle(c){
  var r=await FX.call("Andika kichwa cha mada ya mazungumzo haya kwa maneno 2 hadi 4 tu, bila alama za nukuu wala nukta, kwa lugha ya mtumiaji.\nMtumiaji: "+c.m[0].t.slice(0,200)+"\nAI: "+c.m[1].t.slice(0,200));
  r=(r||"").replace(/["'.\n*]/g,"").trim();
  if(r&&r.length<40){c.title=r;c.t2=1;FX.save();FX.render()}}
var ARROW='<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',STOP='<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
function upd(){$("send").classList.toggle("ready",$("in").value.trim().length>0||FX.busy)}
function grow(){var t=$("in");t.style.height="auto";t.style.height=Math.min(t.scrollHeight,Math.round(innerHeight*0.4))+"px";t.scrollTop=t.scrollHeight;upd()}
function setBusy(b){FX.busy=b;$("send").innerHTML=b?STOP:ARROW;upd()}
async function send(){
  if(FX.busy){if(ctl)ctl.abort();return}
  stopRec();
  var inp=$("in"),text=inp.value.trim();if(!text)return;
  var cfg=FX.cfg();if(!cfg.key){FX.showKey();return}
  var c=FX.cur();
  if(!c){c={id:"c"+Date.now(),title:text.slice(0,32),ts:Date.now(),m:[]};S.chats.push(c);S.cur=c.id}
  c.m.push({r:"u",t:text});var a={r:"a",t:""};c.m.push(a);c.ts=Date.now();
  inp.value="";inp.style.height="";setBusy(true);FX.render();FX.save();
  var h=c.m.slice(0,-1).slice(-14);while(h.length&&h[0].r!=="u")h.shift();
  var msgs=h.map(function(m){return{role:m.r==="u"?"user":"assistant",content:m.t}});
  ctl=new AbortController();
  try{
    a.t=await FX.P[cfg.id].stream(cfg,msgs,FX.sysFull(),ctl.signal,function(t){a.t=t;var n=$("msgs").lastChild;if(n){n.innerHTML=FX.fmt(t);$("msgs").scrollTop=$("msgs").scrollHeight}});
    if(c.m.length===2&&!c.t2)autoTitle(c);FX.ensureG()
  }catch(e){
    if(!a.t){a.t=e&&e.name==="AbortError"?"(Imesimamishwa)":(e&&e.userMsg)||"Samahani, kuna tatizo. Jaribu tena.\n("+(e&&e.name?e.name+": "+(e.message||""):"?")+")"}
  }
  setBusy(false);ctl=null;FX.save();FX.render()}
$("f").addEventListener("submit",function(e){e.preventDefault();send()});
$("in").addEventListener("input",grow);
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,rc=null,want=false,fin="",lang="sw-TZ";
try{lang=localStorage.getItem("flaxai_mlang")||"sw-TZ"}catch(e){}
function setLang(){$("mlg").textContent="Mic: "+(lang==="sw-TZ"?"SW":"EN")}
$("mlg").onclick=function(){lang=lang==="sw-TZ"?"en-US":"sw-TZ";try{localStorage.setItem("flaxai_mlang",lang)}catch(e){}setLang();if(want){try{if(rc)rc.stop()}catch(x){}}};
function mtxt(it){$("in").value=(fin+" "+it).trim();grow()}
function stopRec(){want=false;try{if(rc)rc.stop()}catch(x){}$("mic").classList.remove("rec")}
function startRec(){
  rc=new SR();rc.lang=lang;rc.interimResults=true;rc.continuous=false;
  rc.onresult=function(e){var it="";for(var i=e.resultIndex;i<e.results.length;i++){var r=e.results[i];if(r.isFinal)fin=(fin+" "+r[0].transcript).trim();else it+=r[0].transcript}mtxt(it)};
  rc.onerror=function(e){if(e.error==="not-allowed"||e.error==="service-not-allowed"){want=false;FX.toast("Ruhusa ya mic haijatolewa. Iruhusu kwenye Chrome.")}};
  rc.onend=function(){rc=null;if(want)setTimeout(startRec,150);else $("mic").classList.remove("rec")};
  try{rc.start()}catch(x){rc=null;want=false;$("mic").classList.remove("rec")}}
$("mic").addEventListener("click",function(){
  if(!SR){this.style.display="none";FX.toast("Simu hii haina mic ya kuandika.");return}
  if(want){stopRec();return}
  fin=$("in").value.trim();want=true;this.classList.add("rec");startRec()});
setLang();$("send").innerHTML=ARROW;upd();
FX.start();FX.ensureG();
})();
