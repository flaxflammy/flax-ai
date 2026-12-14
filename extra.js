(function(){
var $=function(i){return document.getElementById(i)};
$("mic").innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4"/><path d="M8 22h8"/></svg>';
function upd(){$("send").classList.toggle("ready",$("in").value.trim().length>0||$("send").textContent==="■")}
setInterval(upd,250);$("in").addEventListener("input",upd);upd();
var h=document.querySelector(".hint"),b=document.createElement("button");
b.style.cssText="color:var(--cyan);display:block;margin-bottom:8px";
function t(){b.textContent="🎤 Lugha ya mic: "+$("lg").textContent}
b.onclick=function(){$("lg").click();t()};t();h.insertBefore(b,h.firstChild);
})();
