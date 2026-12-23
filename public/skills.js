/* A cleaner's own skills page. The link comes from Adrian and only opens their record. */
(function(){
var c=new URLSearchParams(location.search).get("c")||"",$=function(i){return document.getElementById(i)},ticks=function(){return Array.prototype.slice.call(document.querySelectorAll(".tile input"))};
function api(b){return fetch("/api/skills?c="+encodeURIComponent(c),b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{}).then(function(r){return r.json()})}
function msg(h,p){$("bx").innerHTML='<div class="done" tabindex="-1"><h2></h2><p></p></div>';$("bx").querySelector("h2").textContent=h;$("bx").querySelector("p").textContent=p;scrollTo(0,0)}
api().then(function(r){if(r.error){msg("This link doesn't work",r.error);return}if(r.first)$("hi").textContent="Hi "+r.first+".";ticks().forEach(function(t){t.checked=r.sk.indexOf(t.value)>-1})}).catch(function(){$("er").textContent="We couldn't load your page. Check your signal and refresh."});
$("f").onsubmit=function(e){e.preventDefault();var b=$("go");b.disabled=true;$("er").textContent="";api({sk:ticks().filter(function(t){return t.checked}).map(function(t){return t.value})}).then(function(r){b.disabled=false;if(r.error){$("er").textContent=r.error;return}msg("Thank you. That's saved.","You can open the same link any time to change it.")}).catch(function(){b.disabled=false;$("er").textContent="That didn't save. Please try again."})};
})();
