(function(){
var FX=window.FX={P:{}},S=FX.S={chats:[],cur:null},me=FX.me={name:"",g:""},edit=null,ask=null;
var $=FX.$=function(i){return document.getElementById(i)};
FX.busy=false;FX.logo=document.querySelector("#splash img").src;
FX.esc=function(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")};
FX.fmt=function(s){return FX.esc(s).replace(/`([^`\n]+)`/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>")};
FX.load=function(){
  try{var r=localStorage.getItem("flaxai_v1");if(r){var o=JSON.parse(r);S.chats=o.chats||[]}}catch(e){}
  try{var m=localStorage.getItem("flaxai_me");if(m){var q=JSON.parse(m);me.name=q.name||"";me.g=q.g||""}}catch(e){}
  S.cur=null};
FX.save=function(){try{localStorage.setItem("flaxai_v1",JSON.stringify({chats:S.chats,cur:null}))}catch(e){}};
FX.saveMe=function(){try{localStorage.setItem("flaxai_me",JSON.stringify(me))}catch(e){}};
FX.cur=function(){for(var i=0;i<S.chats.length;i++)if(S.chats[i].id===S.cur)return S.chats[i];return null};
FX.toast=function(m){var t=$("tt");t.textContent=m;t.style.display="block";clearTimeout(FX.toast.h);FX.toast.h=setTimeout(function(){t.style.display="none"},3500)};
FX.copy=function(t,b){
  var ok=function(){b.textContent="Imenakiliwa";setTimeout(function(){b.textContent="Copy"},1500)};
  function fb(){try{var x=document.createElement("textarea");x.value=t;document.body.appendChild(x);x.select();document.execCommand("copy");x.remove();ok()}catch(e){}}
  try{navigator.clipboard.writeText(t).then(ok,fb)}catch(e){fb()}};
FX.render=function(){
  var c=FX.cur(),box=$("msgs");box.innerHTML="";
  $("ttl").textContent=c&&c.title&&c.m.length?c.title:"FLAX AI";
  if(!c||!c.m.length){
    var nm=me.name,sf=me.g==="m"?", bro":me.g==="f"?", sister":"";
    box.innerHTML='<div id="welcome"><img alt="" src="'+FX.logo+'"><h2>'+(nm?"Welcome, "+FX.esc(nm):"Welcome to FLAX AI")+'</h2><p>How can I help you today'+(nm?sf:"")+'?</p></div>';return}
  c.m.forEach(function(m,i){
    var d=document.createElement("div");d.className="m "+(m.r==="u"?"u":"a");
    if(m.r==="a"&&!m.t){d.innerHTML='<span class="dots"></span>'}else{d.innerHTML=FX.fmt(m.t)}
    if(m.r==="a"&&m.t&&!(FX.busy&&i===c.m.length-1)){var b=document.createElement("button");b.className="cp";b.textContent="Copy";b.onclick=function(){FX.copy(m.t,b)};d.appendChild(b)}
    box.appendChild(d)});
  box.scrollTop=box.scrollHeight};
function btn(cls,txt,fn,label){var b=document.createElement("button");b.className=cls;b.textContent=txt;if(label)b.setAttribute("aria-label",label);b.onclick=fn;return b}
FX.drawer=function(){
  $("me").textContent=me.name||"FLAX AI";$("av").textContent=(me.name||"F").charAt(0).toUpperCase();
  var L=$("list");L.innerHTML="";
  S.chats.slice().sort(function(a,b){return b.ts-a.ts}).forEach(function(c){
    var d=document.createElement("div");d.className="it"+(c.id===S.cur?" cur":"");
    if(edit===c.id){
      var i=document.createElement("input");i.value=c.title;d.appendChild(i);
      var sv=function(){c.title=i.value.trim()||c.title;edit=null;FX.save();FX.drawer();FX.render()};
      i.onkeydown=function(e){if(e.key==="Enter")sv()};
      d.appendChild(btn("x","✓",sv,"Save"))}
    else if(ask===c.id){
      var q=document.createElement("span");q.className="n";q.textContent="Futa mazungumzo haya?";d.appendChild(q);
      d.appendChild(btn("x","Ndiyo",function(){S.chats=S.chats.filter(function(z){return z.id!==c.id});if(S.cur===c.id)S.cur=null;ask=null;FX.save();FX.drawer();FX.render()}));
      d.appendChild(btn("x","Hapana",function(){ask=null;FX.drawer()}))}
    else{
      d.appendChild(btn("n",c.title,function(){S.cur=c.id;FX.closeD();FX.render()}));
      d.appendChild(btn("x","✎",function(){edit=c.id;FX.drawer()},"Rename"));
      d.appendChild(btn("x","🗑",function(){ask=c.id;FX.drawer()},"Delete"))}
    L.appendChild(d)});
  if(!S.chats.length)L.innerHTML='<div class="empty">Hakuna mazungumzo bado.</div>'};
FX.openD=function(){FX.drawer();$("drawer").classList.add("open");$("scrim").classList.add("on")};
FX.closeD=function(){$("drawer").classList.remove("open");$("scrim").classList.remove("on");edit=ask=null};
FX.newChat=function(){S.cur=null;FX.closeD();FX.render();FX.save()};
FX.gKey=function(){try{return localStorage.getItem("flaxai_key")||""}catch(e){return window.__k||""}};
FX.showKey=function(){$("kd").style.display="flex";$("ki").value=""};
FX.showName=function(){$("ni").value=me.name||"";$("nd").style.display="flex";setTimeout(function(){$("ni").focus()},100)};
$("ks").onclick=function(){var v=$("ki").value.trim();if(v.length<20)return;try{localStorage.setItem("flaxai_key",v)}catch(e){window.__k=v}$("kd").style.display="none";if(FX.ensureG)FX.ensureG()};
$("kc").onclick=function(){$("kd").style.display="none"};
$("ns").onclick=function(){
  var v=$("ni").value.trim().split(/\s+/)[0];if(!v)return;v=v.slice(0,20);
  if(v!==me.name){me.name=v;me.g=""}
  FX.saveMe();$("nd").style.display="none";FX.render();
  if(!FX.cfg().key)FX.showKey();else FX.ensureG()};
$("ni").onkeydown=function(e){if(e.key==="Enter")$("ns").click()};
$("en").onclick=function(){FX.closeD();FX.showName()};
$("ke").onclick=function(){FX.closeD();(FX.openSettings||FX.showKey)()};
$("menu").onclick=FX.openD;$("scrim").onclick=FX.closeD;$("new").onclick=FX.newChat;
$("call").onclick=function(){$("co").style.display="flex"};
$("cc").onclick=function(){$("co").style.display="none"};
FX.start=function(){
  FX.load();FX.render();
  setTimeout(function(){var s=$("splash");s.style.opacity=0;setTimeout(function(){s.remove()},500);
    if(!me.name)FX.showName();else if(!FX.cfg().key)FX.showKey()},3000)};
})();
