(function(){
var D={en:{
 appname:"Changeover Crew",hi:"Sign in",loginp:"Type your email. We send you a link. Tap it to get in. No password.",email:"Email",send:"Send me the link",sent:"Check your inbox. Tap the link to sign in.",sentno:"We saved your email, but the link email could not be sent yet. Please contact hello@changeovercrew.co.uk.",
 cal:"Calendar",props:"Properties",book:"Book a clean",jobs:"Jobs",days:"Days off",out:"Log out",
 nojobs:"No cleans yet",nojobsp:"Add a property and paste its Airbnb calendar link. Every checkout becomes a clean automatically.",
 noprops:"No properties yet",nopropsp:"Add your first place. It takes a minute.",addprop:"Add a property",edit:"Edit",
 pname:"Property name",addr:"Address",city:"Town or city",country:"Country",ical:"Calendar link (iCal) from Airbnb, Booking.com or Vrbo",icalh:"Paste it once. We check it every 30 minutes and create a clean at each checkout.",cotime:"Usual checkout time",notes:"Notes for the cleaner (door code, parking, linen...)",save:"Save",close:"Close",del:"Delete",delq:"Delete this property?",
 sync:"Check calendar now",synced:"Last checked",never:"Not checked yet",date:"Date",choose:"Choose a property",
 s_requested:"Looking for a team",s_offered:"Offered to a team",s_accepted:"Team confirmed",s_done:"Done",s_cancelled:"Cancelled",
 cancel:"Cancel this clean",accept:"Accept",decline:"Decline",done:"Mark as done",sameday:"Same-day guests arriving",nextin:"Next guests",
 tjobs:"Your cleans",tnone:"Nothing offered yet",tnonep:"When we offer you a clean it appears here.",offtip:"Tap days you cannot work. We won't offer you jobs on those days.",
 booked:"Sent. We'll find a team and confirm.",saved:"Saved",err:"Something went wrong. Please try again.",name:"Your name",welcome:"Welcome",
 today:"Today",free:"Our fee is 10% on top of the team's price, invoiced monthly."},
ro:{
 appname:"Changeover Crew",hi:"Autentificare",loginp:"Scrie adresa ta de email. Îți trimitem un link. Apasă-l ca să intri. Fără parolă.",email:"Email",send:"Trimite-mi linkul",sent:"Verifică inboxul. Apasă linkul ca să intri.",sentno:"Ți-am salvat emailul, dar emailul cu link nu a putut fi trimis încă. Scrie-ne la hello@changeovercrew.co.uk.",
 cal:"Calendar",props:"Proprietăți",book:"Cere o curățenie",jobs:"Lucrări",days:"Zile libere",out:"Ieșire",
 nojobs:"Încă nu sunt curățenii",nojobsp:"Adaugă o proprietate și lipește linkul calendarului Airbnb. Fiecare check-out devine automat o curățenie.",
 noprops:"Încă nu ai proprietăți",nopropsp:"Adaugă primul loc. Durează un minut.",addprop:"Adaugă o proprietate",edit:"Editează",
 pname:"Numele proprietății",addr:"Adresa",city:"Oraș",country:"Țara",ical:"Link calendar (iCal) din Airbnb, Booking.com sau Vrbo",icalh:"Lipește-l o singură dată. Îl verificăm la 30 de minute și creăm o curățenie la fiecare check-out.",cotime:"Ora obișnuită de check-out",notes:"Note pentru curățător (cod ușă, parcare, lenjerie...)",save:"Salvează",close:"Închide",del:"Șterge",delq:"Ștergi această proprietate?",
 sync:"Verifică calendarul acum",synced:"Ultima verificare",never:"Încă neverificat",date:"Data",choose:"Alege o proprietate",
 s_requested:"Căutăm o echipă",s_offered:"Oferit unei echipe",s_accepted:"Echipă confirmată",s_done:"Făcut",s_cancelled:"Anulat",
 cancel:"Anulează această curățenie",accept:"Accept",decline:"Refuz",done:"Marchează ca făcut",sameday:"Sosesc oaspeți în aceeași zi",nextin:"Următorii oaspeți",
 tjobs:"Curățeniile tale",tnone:"Nimic oferit încă",tnonep:"Când îți oferim o curățenie, apare aici.",offtip:"Apasă zilele în care nu poți lucra. Nu îți vom oferi lucrări în acele zile.",
 booked:"Trimis. Găsim o echipă și confirmăm.",saved:"Salvat",err:"Ceva nu a mers. Te rugăm să încerci din nou.",name:"Numele tău",welcome:"Bun venit",
 today:"Azi",free:"Comisionul nostru este 10% peste prețul echipei, facturat lunar."},
it:{
 appname:"Changeover Crew",hi:"Accedi",loginp:"Scrivi la tua email. Ti mandiamo un link. Toccalo per entrare. Nessuna password.",email:"Email",send:"Mandami il link",sent:"Controlla la posta. Tocca il link per accedere.",sentno:"Abbiamo salvato la tua email, ma l'email con il link non è ancora partita. Scrivi a hello@changeovercrew.co.uk.",
 cal:"Calendario",props:"Proprietà",book:"Prenota una pulizia",jobs:"Lavori",days:"Giorni liberi",out:"Esci",
 nojobs:"Ancora nessuna pulizia",nojobsp:"Aggiungi una proprietà e incolla il link del calendario Airbnb. Ogni check-out diventa automaticamente una pulizia.",
 noprops:"Ancora nessuna proprietà",nopropsp:"Aggiungi la tua prima casa. Ci vuole un minuto.",addprop:"Aggiungi una proprietà",edit:"Modifica",
 pname:"Nome della proprietà",addr:"Indirizzo",city:"Città o paese",country:"Paese",ical:"Link del calendario (iCal) da Airbnb, Booking.com o Vrbo",icalh:"Incollalo una volta sola. Lo controlliamo ogni 30 minuti e creiamo una pulizia a ogni check-out.",cotime:"Orario abituale di check-out",notes:"Note per chi pulisce (codice porta, parcheggio, biancheria...)",save:"Salva",close:"Chiudi",del:"Elimina",delq:"Eliminare questa proprietà?",
 sync:"Controlla il calendario ora",synced:"Ultimo controllo",never:"Non ancora controllato",date:"Data",choose:"Scegli una proprietà",
 s_requested:"Cerchiamo una squadra",s_offered:"Proposto a una squadra",s_accepted:"Squadra confermata",s_done:"Fatto",s_cancelled:"Annullato",
 cancel:"Annulla questa pulizia",accept:"Accetta",decline:"Rifiuta",done:"Segna come fatto",sameday:"Arrivano ospiti lo stesso giorno",nextin:"Prossimi ospiti",
 tjobs:"Le tue pulizie",tnone:"Ancora nulla di proposto",tnonep:"Quando ti proponiamo una pulizia, appare qui.",offtip:"Tocca i giorni in cui non puoi lavorare. Non ti proporremo lavori in quei giorni.",
 booked:"Inviato. Troviamo una squadra e confermiamo.",saved:"Salvato",err:"Qualcosa è andato storto. Riprova.",name:"Il tuo nome",welcome:"Benvenuto",
 today:"Oggi",free:"Il nostro costo è il 10% in più sul prezzo della squadra, fatturato ogni mese."}};
var L=localStorage.getItem("cc_lang")||((["ro","it"].indexOf((navigator.language||"en").slice(0,2))>=0?(navigator.language||"en").slice(0,2):"en"));
function t(k){return (D[L]&&D[L][k])||D.en[k]||k}
function E(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
var R=document.getElementById("root"),ME=null,view="cal",month=new Date(),selDay=null;
function api(p,b){return fetch(p,{method:b?"POST":"GET",headers:{"content-type":"application/json"},body:b?JSON.stringify(b):undefined,credentials:"same-origin"}).then(function(r){if(r.status===401)throw new Error("login");return r.json()})}
function toast(m){var d=document.createElement("div");d.className="toast";d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},2400)}
function setLang(l){L=l;localStorage.setItem("cc_lang",l);if(ME)api("/api/app/lang",{lang:l});render()}
function top(){return '<div class="a-top"><span class="brand">Changeover<i>.</i>Crew</span><div class="r"><div class="lang"><button data-l="en" class="'+(L==="en"?"on":"")+'">EN</button><button data-l="ro" class="'+(L==="ro"?"on":"")+'">RO</button><button data-l="it" class="'+(L==="it"?"on":"")+'">IT</button></div>'+(ME?'<button class="b2 l" id="lo" style="padding:8px 14px;font-size:14px">'+t("out")+'</button>':'')+'</div></div>'}
function bindTop(){document.querySelectorAll(".lang button").forEach(function(b){b.onclick=function(){setLang(b.dataset.l)}});var lo=document.getElementById("lo");if(lo)lo.onclick=function(){api("/api/app/logout",{}).then(function(){ME=null;render()})}}
function login(){R.innerHTML='<div class="login"><div class="card"><div class="lang" style="display:inline-flex;border-color:rgba(16,40,42,.25);margin-bottom:14px"><button data-l="en" class="'+(L==="en"?"on":"")+'" style="color:#10282A">EN</button><button data-l="ro" class="'+(L==="ro"?"on":"")+'" style="color:#10282A">RO</button><button data-l="it" class="'+(L==="it"?"on":"")+'" style="color:#10282A">IT</button></div><div class="eyebrow">Changeover Crew</div><h1>'+t("hi")+'</h1><p>'+t("loginp")+'</p><div class="field"><label>'+t("email")+'</label><input id="em" type="email" autocomplete="email"></div><button class="btn" id="sb" style="width:100%;justify-content:center;margin-top:16px">'+t("send")+'</button><p id="lm" class="small" style="margin-top:12px"></p></div></div>';
document.querySelectorAll(".lang button").forEach(function(b){b.onclick=function(){setLang(b.dataset.l)}});
document.getElementById("sb").onclick=function(){var m=document.getElementById("lm");m.textContent="";api("/api/app/login",{email:document.getElementById("em").value,lang:L}).then(function(r){m.style.color=r.error?"#c0392b":"#1c7a4a";m.textContent=r.error||(r.sent?t("sent"):t("sentno"));if(r.link){m.innerHTML+='<br><a href="'+r.link+'">dev link</a>'}}).catch(function(){})}}
function load(){return api("/api/app/me").then(function(r){ME=r;if(ME.user.lang&&!localStorage.getItem("cc_lang"))L=ME.user.lang;render()}).catch(function(){ME=null;login()})}
function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function fmt(s){var d=new Date(s+"T12:00:00");return d.toLocaleDateString(({ro:"ro-RO",it:"it-IT"}[L]||"en-GB"),{weekday:"short",day:"numeric",month:"short"})}
function jobCard(j,team){var s='<div class="job"><div class="t"><span>'+E(j.pname)+'</span><span class="pill '+j.status+'">'+t("s_"+j.status)+'</span></div><small>'+fmt(j.date)+" · "+E(j.checkout_time||"")+(j.next_checkin==="same day"?" · <b>"+t("sameday")+"</b>":(j.next_checkin?" · "+t("nextin")+" "+fmt(j.next_checkin):""))+'</small>';
 if(team){s+='<small>'+E([j.address,j.city].filter(Boolean).join(", "))+'</small>'+(j.pnotes?'<small>'+E(j.pnotes)+'</small>':'')+(j.notes?'<small>'+E(j.notes)+'</small>':'');
  if(j.status==="offered")s+='<div class="row2"><button class="b2 c" data-a="acc" data-id="'+j.id+'">'+t("accept")+'</button><button class="b2 l" data-a="dec" data-id="'+j.id+'">'+t("decline")+'</button></div>';
  if(j.status==="accepted")s+='<div class="row2"><button class="b2" data-a="done" data-id="'+j.id+'">'+t("done")+'</button></div>'}
 else if(j.status!=="done"&&j.status!=="cancelled")s+='<div class="row2"><button class="b2 l" data-a="cx" data-id="'+j.id+'">'+t("cancel")+'</button></div>';
 return s+'</div>'}
function calendar(jobs,offs,onpick){var y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,dim=new Date(y,m+1,0).getDate(),td=iso(new Date());
 var names=L==="ro"?["L","M","M","J","V","S","D"]:["M","T","W","T","F","S","S"];
 var h='<div class="cal"><div class="mh"><button id="pm">‹</button><b>'+first.toLocaleDateString(({ro:"ro-RO",it:"it-IT"}[L]||"en-GB"),{month:"long",year:"numeric"})+'</b><button id="nm">›</button></div><div class="g">'+names.map(function(n){return'<div class="dn">'+n+'</div>'}).join("");
 for(var i=0;i<start;i++)h+="<span></span>";
 for(var d=1;d<=dim;d++){var ds=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0"),js=jobs.filter(function(j){return j.date===ds&&j.status!=="cancelled"}),off=offs&&offs.indexOf(ds)>-1;
  h+='<button class="d'+(ds===td?" t":"")+(ds===selDay?" sel":"")+(off?" off":"")+'" data-d="'+ds+'">'+d+(js.length?'<i class="'+(js.every(function(j){return j.status==="accepted"||j.status==="done"})?"ok":"")+'"></i>':"")+'</button>'}
 h+='</div></div>';return h}
function bindCal(rerender,onday){var p=document.getElementById("pm"),n=document.getElementById("nm");p.onclick=function(){month=new Date(month.getFullYear(),month.getMonth()-1,1);rerender()};n.onclick=function(){month=new Date(month.getFullYear(),month.getMonth()+1,1);rerender()};
 document.querySelectorAll(".cal .d").forEach(function(b){b.onclick=function(){onday(b.dataset.d)}})}
function sheet(html,bind){var s=document.getElementById("sh");if(!s){s=document.createElement("div");s.id="sh";s.className="sheet";document.body.appendChild(s)}s.innerHTML='<div class="in">'+html+'</div>';s.classList.add("open");s.onclick=function(e){if(e.target===s)s.classList.remove("open")};bind&&bind(s);return s}
function closeSheet(){var s=document.getElementById("sh");if(s)s.classList.remove("open")}
function hostView(){var jobs=ME.jobs,out="";
 if(view==="cal"){out+='<div class="h2">'+t("cal")+'</div>'+calendar(jobs,null);var list=selDay?jobs.filter(function(j){return j.date===selDay}):jobs.filter(function(j){return j.date>=iso(new Date())&&j.status!=="cancelled"}).slice(0,15);
  out+=list.length?list.map(function(j){return jobCard(j,false)}).join(""):'<div class="empty"><b>'+t("nojobs")+'</b>'+t("nojobsp")+'</div>'}
 if(view==="props"){out+='<div class="h2">'+t("props")+'</div>'+(ME.properties.length?ME.properties.map(function(p){return'<div class="job"><div class="t"><span>'+E(p.name)+'</span></div><small>'+E([p.address,p.city,p.country].filter(Boolean).join(", "))+'</small><small>'+(p.ical_url?E(p.sync_note||t("never")):"")+'</small><div class="row2"><button class="b2 l" data-a="ep" data-id="'+p.id+'">'+t("edit")+'</button>'+(p.ical_url?'<button class="b2 l" data-a="sy" data-id="'+p.id+'">'+t("sync")+'</button>':'')+'</div></div>'}).join(""):'<div class="empty"><b>'+t("noprops")+'</b>'+t("nopropsp")+'</div>')+'<div class="row2"><button class="b2 c" id="ap">+ '+t("addprop")+'</button></div>'}
 return out}
function teamView(){var out="";
 if(view==="cal"){out+='<div class="h2">'+t("tjobs")+'</div>'+calendar(ME.jobs,ME.off);var list=selDay?ME.jobs.filter(function(j){return j.date===selDay}):ME.jobs.filter(function(j){return j.date>=iso(new Date())});out+=list.length?list.map(function(j){return jobCard(j,true)}).join(""):'<div class="empty"><b>'+t("tnone")+'</b>'+t("tnonep")+'</div>'}
 if(view==="off"){out+='<div class="h2">'+t("days")+'</div><p class="hint" style="margin-bottom:12px">'+t("offtip")+'</p>'+calendar([],ME.off)}
 return out}
function tabs(){var h=ME.user.role==="team"?[["cal","📅",t("jobs")],["off","🌴",t("days")]]:[["cal","📅",t("cal")],["props","🏠",t("props")],["book","＋",t("book")]];
 return '<div class="tabs-b">'+h.map(function(x){return'<button data-v="'+x[0]+'" class="'+(view===x[0]?"on":"")+'"><b>'+x[1]+'</b>'+x[2]+'</button>'}).join("")+'</div>'}
function propForm(p){p=p||{};function F(k,l,ty,h){return'<div class="f"><label>'+l+'</label><input id="p_'+k+'" type="'+(ty||"text")+'" value="'+E(p[k]||(k==="checkout_time"?"11:00":""))+'">'+(h?'<div class="hint">'+h+'</div>':'')+'</div>'}
 sheet('<div class="h2">'+(p.id?t("edit"):t("addprop"))+'</div>'+F("name",t("pname"))+F("address",t("addr"))+'<div class="two">'+F("city",t("city"))+F("country",t("country"))+'</div>'+F("ical_url",t("ical"),"url",t("icalh"))+F("checkout_time",t("cotime"),"time")+'<div class="f"><label>'+t("notes")+'</label><textarea id="p_notes" rows="3">'+E(p.notes)+'</textarea></div><div class="row2"><button class="b2 c" id="ps">'+t("save")+'</button><button class="b2 l" id="pc">'+t("close")+'</button>'+(p.id?'<button class="b2 l" id="pd" style="color:#c0392b">'+t("del")+'</button>':'')+'</div>',function(){
  document.getElementById("pc").onclick=closeSheet;
  document.getElementById("ps").onclick=function(){var b={id:p.id};["name","address","city","country","ical_url","checkout_time","notes"].forEach(function(k){b[k]=document.getElementById("p_"+k).value});api("/api/app/property",b).then(function(r){if(r.error){toast(r.error);return}closeSheet();toast(t("saved"));load()})};
  var pd=document.getElementById("pd");if(pd)pd.onclick=function(){if(confirm(t("delq")))api("/api/app/property/delete",{id:p.id}).then(function(){closeSheet();load()})}})}
function bookForm(){if(!ME.properties.length){view="props";render();toast(t("choose"));return}
 sheet('<div class="h2">'+t("book")+'</div><div class="f"><label>'+t("props")+'</label><select id="b_p">'+ME.properties.map(function(p){return'<option value="'+p.id+'">'+E(p.name)+'</option>'}).join("")+'</select></div><div class="f"><label>'+t("date")+'</label><input id="b_d" type="date" value="'+(selDay||iso(new Date()))+'"></div><div class="f"><label>'+t("cotime")+'</label><input id="b_t" type="time" value="11:00"></div><div class="f"><label>'+t("notes")+'</label><textarea id="b_n" rows="3"></textarea></div><div class="row2"><button class="b2 c" id="bs">'+t("book")+'</button><button class="b2 l" id="bc">'+t("close")+'</button></div><p class="hint">'+t("free")+'</p>',function(){
  document.getElementById("bc").onclick=function(){closeSheet();view="cal";render()};
  document.getElementById("bs").onclick=function(){api("/api/app/job",{property_id:document.getElementById("b_p").value,date:document.getElementById("b_d").value,checkout_time:document.getElementById("b_t").value,notes:document.getElementById("b_n").value}).then(function(r){if(r.error){toast(r.error);return}closeSheet();toast(t("booked"));view="cal";load()})}})}
var jumped=false;
function render(){if(!ME){login();return}
 if(!jumped&&ME.jobs&&ME.jobs.length){jumped=true;var nx=ME.jobs.filter(function(x){return x.date>=iso(new Date())})[0];if(nx){var dd=new Date(nx.date+'T12:00:00');month=new Date(dd.getFullYear(),dd.getMonth(),1)}}
 R.innerHTML=top()+'<div class="a-wrap">'+(ME.user.role==="team"?teamView():hostView())+'</div>'+tabs();bindTop();
 document.querySelectorAll(".tabs-b button").forEach(function(b){b.onclick=function(){var v=b.dataset.v;if(v==="book"){bookForm();return}view=v;selDay=null;render()}});
 if(document.querySelector(".cal"))bindCal(render,function(d){if(ME.user.role==="team"&&view==="off"){var on=ME.off.indexOf(d)===-1;api("/api/app/team/off",{date:d,on:on}).then(load)}else{selDay=selDay===d?null:d;render()}});
 var ap=document.getElementById("ap");if(ap)ap.onclick=function(){propForm()};
 document.querySelectorAll("[data-a]").forEach(function(b){b.onclick=function(){var id=Number(b.dataset.id),a=b.dataset.a;
  if(a==="ep")propForm(ME.properties.filter(function(p){return p.id===id})[0]);
  if(a==="sy")api("/api/app/property/sync",{id:id}).then(function(){toast(t("saved"));load()});
  if(a==="cx")api("/api/app/job/cancel",{id:id}).then(load);
  if(a==="acc")api("/api/app/team/respond",{id:id,accept:true}).then(load);
  if(a==="dec")api("/api/app/team/respond",{id:id,accept:false}).then(load);
  if(a==="done")api("/api/app/team/done",{id:id}).then(load)}});
 if(ME.user.role==="host"&&!ME.user.name&&!sessionStorage.getItem("cc_n")){sessionStorage.setItem("cc_n","1");sheet('<div class="h2">'+t("welcome")+'</div><div class="f"><label>'+t("name")+'</label><input id="nn"></div><div class="row2"><button class="b2 c" id="ns">'+t("save")+'</button></div>',function(){document.getElementById("ns").onclick=function(){api("/api/app/profile",{name:document.getElementById("nn").value}).then(function(){closeSheet();load()})}})}}
load();
})();
