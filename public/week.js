/* The page behind "Same days next week?". One tap for yes, seven day buttons for no. No sign-in. */
(function(){
var q=new URLSearchParams(location.search),c=q.get("c")||"",yes=q.get("a")==="yes",$=function(i){return document.getElementById(i)},D=null,L="en",pick=[],mode="ask",err="",K=["mon","tue","wed","thu","fri","sat","sun"];
var RO={"Hi ":"Bună, ","Next week":"Săptămâna viitoare","This week":"Săptămâna aceasta","Are you free on these days?":"Poți lucra în aceste zile?","Green means free.":"Verde înseamnă că poți lucra.","Yes, same days":"Da, la fel","No, change them":"Nu, schimb zilele","Tap a day to change it.":"Apasă pe o zi ca să o schimbi.","Save my days":"Salvează zilele","Which days are you free?":"În ce zile poți lucra?",
"Thank you":"Mulțumim","That's saved. Adrian can see it.":"Am salvat. Adrian vede zilele tale.","Change my days":"Schimbă zilele","You're not free that week. That's fine.":"Nu poți lucra în acea săptămână. Nu e nicio problemă.","Open the app":"Deschide aplicația","free":"poți lucra","not free":"nu poți lucra","clean booked":"curățenie programată","Orange is a clean you've already said yes to.":"Portocaliu înseamnă o curățenie pe care ai acceptat-o deja.",
"This link doesn't work":"Linkul nu funcționează","This link doesn't work. Please message Adrian.":"Linkul nu funcționează. Scrie-i lui Adrian.","That week has passed. Thank you anyway.":"Săptămâna aceea a trecut. Mulțumim oricum.","That didn't save. Please try again.":"Nu s-a salvat. Încearcă din nou.","We couldn't load your page. Check your signal and refresh.":"Pagina nu s-a încărcat. Verifică semnalul și reîncarcă.","Too many tries. Please wait a few minutes.":"Prea multe încercări. Așteaptă câteva minute.","Something went wrong. Please try again.":"Ceva nu a mers. Încearcă din nou."};
function T(s){return L==="ro"&&RO[s]||s}
function E(s){return String(s).replace(/[&<>"]/g,function(x){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[x]})}
function I(n){return'<svg class="i" aria-hidden="true"><use href="/icons.svg#'+n+'"/></svg>'}
function api(b){return fetch("/api/week?c="+encodeURIComponent(c),b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{}).then(function(r){return r.json()})}
function at(i){var d=new Date(D.week+"T12:00:00");d.setDate(d.getDate()+i);return d}
function f(d,o){return d.toLocaleDateString(L==="ro"?"ro-RO":"en-GB",o)}
function days(live){return'<div class="wd'+(live?"":" ro")+'">'+K.map(function(k,i){var b=D.booked.indexOf(k)>-1,on=pick.indexOf(k)>-1;return'<button type="button" data-k="'+k+'" class="'+(b?"b":on?"y":"")+'" aria-pressed="'+(on||b)+'"'+(b||!live?" disabled":"")+' aria-label="'+f(at(i),{weekday:"long",day:"numeric",month:"long"})+", "+T(b?"clean booked":on?"free":"not free")+'"><em>'+f(at(i),{weekday:"short"}).replace(".","")+'</em><b>'+at(i).getDate()+'</b>'+I(b?"sparkles":on?"check":"minus")+'</button>'}).join("")+'</div>'+(D.booked.length?'<p class="sub">'+T("Orange is a clean you've already said yes to.")+'</p>':"")}
function draw(){var nx=new Date(),t="";document.documentElement.lang=L==="ro"?"ro":"en-GB";nx.setHours(12,0,0,0);
 $("lg").hidden=false;$("lg").textContent=L==="ro"?"English":"Română";
 $("hi").textContent=mode==="done"?T("Thank you")+(D.first!=="there"?", "+D.first:"")+".":D.first!=="there"?T("Hi ")+D.first+".":T(at(0)>nx?"Next week":"This week");
 $("sub").textContent=T(at(0)>nx?"Next week":"This week")+", "+f(at(0),{day:"numeric",month:"long"})+" – "+f(at(6),{day:"numeric",month:"long"});
 if(mode==="ask")t='<h2 class="wq">'+T("Are you free on these days?")+'</h2><p class="sub">'+T("Green means free.")+'</p>'+days()+'<button class="btn wb" id="y">'+I("check")+T("Yes, same days")+'</button><button class="btn wb gy" id="n">'+T("No, change them")+'</button>';
 if(mode==="pick")t='<h2 class="wq">'+T("Which days are you free?")+'</h2><p class="sub">'+T("Tap a day to change it.")+'</p>'+days(true)+'<button class="btn wb" id="s">'+T("Save my days")+'</button>';
 if(mode==="done")t='<h2 class="wq" tabindex="-1" id="dn">'+T("That's saved. Adrian can see it.")+'</h2>'+(pick.length||D.booked.length?"":'<p class="sub">'+T("You're not free that week. That's fine.")+'</p>')+days()+'<button class="btn wb gy" id="n">'+T("Change my days")+'</button>'+(D.app?'<p class="wa1"><a href="/app">'+T("Open the app")+'</a></p>':"");
 $("bx").innerHTML=t+'<p class="fe" role="alert">'+E(T(err))+'</p>';
 if($("y"))$("y").onclick=function(){send({same:true})};
 if($("n"))$("n").onclick=function(){mode="pick";err="";draw()};
 if($("s"))$("s").onclick=function(){send({days:pick})};
 if(mode==="pick")document.querySelectorAll(".wd button").forEach(function(b){b.onclick=function(){var k=b.dataset.k,i=pick.indexOf(k);if(i<0)pick.push(k);else pick.splice(i,1);var y=scrollY;draw();scrollTo(0,y);document.querySelector('[data-k="'+k+'"]').focus({preventScroll:true})}})}
function took(r){D=r;pick=(r.said?r.said.days:r.plan).slice()}
function send(b){document.querySelectorAll("#bx button").forEach(function(x){x.disabled=true});return api(b).then(function(r){if(!r.ok){err=r.error||"Something went wrong. Please try again.";draw();return}took(r);err="";mode="done";draw();scrollTo(0,0);$("dn").focus({preventScroll:true})}).catch(function(){err="That didn't save. Please try again.";draw()})}
$("lg").onclick=function(){L=L==="ro"?"en":"ro";draw()};
api().then(function(r){if(!r.ok){if(/^ro/i.test(navigator.language))L="ro";$("hi").textContent=T("This link doesn't work");$("sub").textContent="";$("bx").innerHTML='<p class="sub">'+E(T(r.error||"Something went wrong. Please try again."))+'</p>';return}
 L=r.lang==="ro"?"ro":"en";took(r);mode=r.said?"done":"ask";draw();
 // "Yes" was tapped in the email, so that's the answer. Only once, and only when someone is really looking at the page.
 var go=function(){if(document.visibilityState!=="visible")return;document.removeEventListener("visibilitychange",go);if(!D.said)send({same:true})};if(yes&&!r.said&&!navigator.webdriver){document.addEventListener("visibilitychange",go);go()}
}).catch(function(){$("bx").innerHTML='<p class="sub">'+E(T("We couldn't load your page. Check your signal and refresh."))+'</p>'})
})();
