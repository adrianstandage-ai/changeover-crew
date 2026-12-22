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
 booked:"Sent. We'll find a team and confirm.",saved:"Saved",err:"Something went wrong. Please try again.",name:"Your name",welcome:"Welcome! What should we call you?",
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
var L="en";
function t(k){return (D[L]&&D[L][k])||D.en[k]||k}
function E(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
var R=document.getElementById("root"),ME=null,view="cal",month=new Date(),selDay=null;
function api(p,b){return fetch(p,{method:b?"POST":"GET",headers:{"content-type":"application/json"},body:b?JSON.stringify(b):undefined,credentials:"same-origin"}).then(function(r){if(r.status===401)throw new Error("login");return r.json()})}
function toast(m){var d=document.createElement("div");d.className="toast";d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},2400)}
function setLang(l){return;L=l;localStorage.setItem("cc_lang",l);if(ME)api("/api/app/lang",{lang:l});render()}
function top(){return '<div class="a-top"><span class="brand">Changeover<i>.</i>Crew</span><div class="r">'+(ME?'<button class="b2 l" id="lo" style="padding:8px 14px;font-size:14px">'+t("out")+'</button>':'')+'</div></div>'}
function bindTop(){document.querySelectorAll(".lang button").forEach(function(b){b.onclick=function(){setLang(b.dataset.l)}});var lo=document.getElementById("lo");if(lo)lo.onclick=function(){api("/api/app/logout",{}).then(function(){ME=null;render()})}}
function login(){R.innerHTML='<div class="login"><div class="card"><div class="brand" style="font:600 26px Fraunces,serif">Changeover<i style=\"font-style:normal;color:#F2663F\">.</i>Crew</div><h1>Welcome</h1><ul class="lb"><li>Every checkout becomes a clean, automatically</li><li>Pick the date. We line up a team</li><li>No password. We email you a link</li></ul><p>'+t("loginp")+'</p><div class="field"><label>'+t("email")+'</label><input id="em" type="email" autocomplete="email"></div><button class="btn" id="sb" style="width:100%;justify-content:center;margin-top:16px">'+t("send")+'</button><p id="lm" class="small" style="margin-top:12px"></p></div></div>';
document.querySelectorAll(".lang button").forEach(function(b){b.onclick=function(){setLang(b.dataset.l)}});
document.getElementById("sb").onclick=function(){var m=document.getElementById("lm");m.textContent="";api("/api/app/login",{email:document.getElementById("em").value,lang:L}).then(function(r){m.style.color=r.error?"#c0392b":"#1c7a4a";m.textContent=r.error||(r.sent?t("sent"):t("sentno"));if(r.link){m.innerHTML+='<br><a href="'+r.link+'">dev link</a>'}}).catch(function(){})}}
function load(){return api("/api/app/me").then(function(r){ME=r;render()}).catch(function(){ME=null;login()})}
function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function fmt(s){var d=new Date(s+"T12:00:00");return d.toLocaleDateString(({ro:"ro-RO",it:"it-IT"}[L]||"en-GB"),{weekday:"short",day:"numeric",month:"short"})}
function daysTo(s){var x=new Date(iso(new Date())+"T12:00:00"),y=new Date(s+"T12:00:00");return Math.round((y-x)/864e5)}
function when(s){var n=daysTo(s);return n===0?"today":n===1?"tomorrow":n>1?"in "+n+" days":""}
function steps(st){if(st==="cancelled")return"";var S=["requested","offered","accepted","done"],Lb=["Finding","Offered","Confirmed","Done"],i=S.indexOf(st);return'<div class="tl">'+S.map(function(s,k){return'<span class="'+(k<=i?"on":"")+'"><i></i>'+Lb[k]+'</span>'}).join("")+'</div>'}
function dbadge(s){var d=new Date(s+"T12:00:00");return'<div class="dbadge"><b>'+d.getDate()+'</b><span>'+d.toLocaleDateString("en-GB",{month:"short"})+'</span></div>'}
function hostJob(j,ex){return'<div class="jc'+(ex?" ex":"")+'">'+dbadge(j.date)+'<div class="jb"><div class="t"><span>'+E(j.pname)+'</span><span class="pill '+j.status+'">'+t("s_"+j.status)+'</span></div><small>'+fmt(j.date)+" · "+E(j.checkout_time||"")+(j.next_checkin==="same day"?" · <b>"+t("sameday")+"</b>":"")+'</small>'+steps(j.status)+(!ex&&j.status!=="done"&&j.status!=="cancelled"?'<div class="row2"><button class="b2 l" data-a="cx" data-id="'+j.id+'">'+t("cancel")+'</button></div>':'')+'</div></div>'}
function jobCard(j,team){if(!team)return hostJob(j);var s='<div class="job"><div class="t"><span>'+E(j.pname)+'</span><span class="pill '+j.status+'">'+t("s_"+j.status)+'</span></div><small>'+fmt(j.date)+" · "+E(j.checkout_time||"")+(j.next_checkin==="same day"?" · <b>"+t("sameday")+"</b>":(j.next_checkin?" · "+t("nextin")+" "+fmt(j.next_checkin):""))+'</small>';
 if(team){s+='<small>'+E([j.address,j.city].filter(Boolean).join(", "))+'</small>'+(j.address?'<a class="b2 l" style="display:inline-block;text-decoration:none;margin-top:6px" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([j.address,j.city].filter(Boolean).join(", "))+'">Open in Maps</a>':(j.status==="offered"?'<small>Full address shown once you accept.</small>':''))+(j.pnotes?'<small>'+E(j.pnotes)+'</small>':'')+(j.notes?'<small>'+E(j.notes)+'</small>':'');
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
var PIMG=["living","bedroom","kitchen","sofa","view","bed2","kitchen2"];
function firstName(){return(ME.user.name||"").trim().split(/\s+/)[0]||""}
function greet(){var h=new Date().getHours();return h<12?"Good morning":h<18?"Good afternoon":"Good evening"}
function homeView(){var P=ME.properties,td=iso(new Date()),J=ME.jobs.filter(function(j){return j.date>=td&&j.status!=="cancelled"}).sort(function(x,y){return x.date<y.date?-1:1}),nx=J[0],
 wait=J.filter(function(j){return j.status==="requested"||j.status==="offered"}).length,conf=J.filter(function(j){return j.status==="accepted"}).length,
 hasIcal=P.some(function(p){return p.ical_url}),done=[true,P.length>0,hasIcal,ME.jobs.length>0],n=done.filter(Boolean).length;
 var o=alertsCard()+installHelp()+'<div class="hhero"><div class="hg">'+greet()+(firstName()?", "+E(firstName()):"")+'</div>'+(nx?'<div class="hn"><small>Next clean</small><b>'+E(nx.pname)+'</b><span>'+fmt(nx.date)+' · '+when(nx.date)+'</span><span class="pill '+nx.status+'">'+t("s_"+nx.status)+'</span></div>':'<div class="hn"><b>Let’s line up your first clean</b><span>It takes about two minutes.</span></div>')+'</div>';
 o+='<div class="stats"><div><b>'+J.length+'</b>coming up</div><div><b>'+wait+'</b>finding a team</div><div><b>'+conf+'</b>confirmed</div></div>';
 if(n<4){var first=P[0];o+='<div class="setup"><div class="sh"><b>Get set up</b><span>'+n+' of 4</span></div><div class="bar"><i style="width:'+(n*25)+'%"></i></div><ul>'+
  '<li class="ok"><i>✓</i>Create your account</li>'+
  '<li class="'+(done[1]?"ok":"nx")+'"><i>'+(done[1]?"✓":"2")+'</i><div>Add your place'+(done[1]?"":'<button class="b2 c" id="ap">+ Add a property</button>')+'</div></li>'+
  '<li class="'+(done[2]?"ok":done[1]?"nx":"")+'"><i>'+(done[2]?"✓":"3")+'</i><div>Paste your Airbnb calendar link'+(done[2]?"":'<small>Airbnb app: Calendar, Availability, Connect calendars, Export calendar. Copy the link and paste it.</small>'+(done[1]?'<button class="b2 c" data-a="ep" data-id="'+first.id+'">Add the link</button>':''))+'</div></li>'+
  '<li class="'+(done[3]?"ok":done[2]?"nx":"")+'"><i>'+(done[3]?"✓":"4")+'</i><div>Your cleans appear here<small>Every checkout becomes a clean automatically. We then find a team.</small></div></li></ul></div>'}
 if(J.length){o+='<div class="h2" style="margin-top:22px">Coming up</div>'+J.slice(0,3).map(function(j){return hostJob(j)}).join("")}
 else{var ex=new Date();ex.setDate(ex.getDate()+3);o+='<div class="h2" style="margin-top:22px">What you will see</div><div class="exl">EXAMPLE, not a real booking</div>'+hostJob({date:iso(ex),pname:"Seaview Flat",status:"accepted",checkout_time:"11:00"},true)}
 o+='<div class="qa"><button class="b2 c" data-a="qb">＋ Book a clean</button>'+(P.length?'':'')+'</div>';return o}
function hostView(){var jobs=ME.jobs,out="";
 if(view==="home")return homeView();
 if(view==="cal"){out+='<div class="h2">'+t("cal")+'</div>'+calendar(jobs,null);var list=selDay?jobs.filter(function(j){return j.date===selDay}):jobs.filter(function(j){return j.date>=iso(new Date())&&j.status!=="cancelled"}).slice(0,15);
  out+=list.length?list.map(function(j){return jobCard(j,false)}).join(""):'<div class="empty"><b>'+t("nojobs")+'</b>'+t("nojobsp")+'</div>'}
 if(view==="props"){out+='<div class="h2">'+t("props")+'</div>'+(ME.properties.length?ME.properties.map(function(p){return'<div class="pc"><div class="pi" style="background-image:url(img/'+PIMG[p.id%PIMG.length]+'.webp)"><b>'+E(p.name)+'</b></div><div class="pb"><small>'+E([p.address,p.city,p.country].filter(Boolean).join(", "))+'</small>'+(p.ical_url?'<span class="chip">'+E(p.sync_note||t("never"))+'</span>':'<span class="chip warn">No calendar link yet</span>')+'<div class="row2"><button class="b2 l" data-a="ep" data-id="'+p.id+'">'+t("edit")+'</button>'+(p.ical_url?'<button class="b2 l" data-a="sy" data-id="'+p.id+'">'+t("sync")+'</button>':'')+'</div></div></div>'}).join(""):'<div class="empty"><b>'+t("noprops")+'</b>'+t("nopropsp")+'</div>')+'<div class="row2"><button class="b2 c" id="ap">+ '+t("addprop")+'</button></div>'}
 return out}
function pf(){return ME.profile||{}}
function sel(id,l,opts,v){return'<div class="f"><label>'+l+'</label><select id="q_'+id+'"><option value="">Choose</option>'+opts.map(function(o){return'<option value="'+o[0]+'"'+(v===o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")+'</select></div>'}
function profileView(){var p=pf(),av=p.avail||{},D=[["mon","Mon"],["tue","Tue"],["wed","Wed"],["thu","Thu"],["fri","Fri"],["sat","Sat"],["sun","Sun"]],S=["morning","afternoon","evening"];
 var g='<div class="ag"><span></span><span>Morning</span><span>Afternoon</span><span>Evening</span>'+D.map(function(d){return'<b>'+d[1]+'</b>'+S.map(function(s){return'<label><input type="checkbox" data-d="'+d[0]+'" data-s="'+s+'"'+((av[d[0]]||[]).indexOf(s)>=0?" checked":"")+'><i></i></label>'}).join("")}).join("")+'</div>';
 function I(id,l,v,ty,ph){return'<div class="f"><label>'+l+'</label><input id="q_'+id+'" type="'+(ty||"text")+'" value="'+E(v||"")+'"'+(ph?' placeholder="'+ph+'"':"")+'></div>'}
 return'<div class="h2">My profile</div>'+(ME.complete?'<p class="hint" style="margin-bottom:12px">Profile complete. Keep it up to date so we can match you to the right jobs.</p>':'<div class="banner">Please finish your profile. You need to do this before you can accept jobs.</div>')+
 I("name","Your name",p.name||ME.user.name)+I("phone","Phone (WhatsApp is fine)",p.phone,"tel")+I("area","Postcode or area you cover",p.area)+I("langs","Languages you speak",p.langs)+
 sel("drives","Do you drive?",[["yes","Yes"],["no","No"]],p.drives)+'<div class="f"><label>When can you work? Tick all that fit.</label>'+g+'</div>'+
 '<div class="f"><label>Any times you can\'t work?</label><textarea id="q_cant" rows="2">'+E(p.cant)+'</textarea></div>'+
 sel("extra","Extra hours a week you would like",[["0-5","Up to 5"],["5-10","5 to 10"],["10-20","10 to 20"],["20+","More than 20"]],p.extra)+
 sel("load","How busy are you at the moment?",[["quiet","Quiet, I need work"],["some","Some free time"],["busy","Fairly busy"],["full","Full"]],p.load)+
 I("rate","Your usual rate",p.rate,"text","For example £15 an hour, or £50 per changeover")+
 sel("laundry","Can you wash and return linen?",[["yes","Yes"],["no","No"]],p.laundry)+
 sel("ins","Public liability insurance",[["yes","Yes, I have it"],["soon","I will get it"],["no","Not yet"]],p.ins)+
 sel("pid","Can you show photo ID?",[["yes","Yes"],["no","No"]],p.pid)+
 sel("exp","Short-let or hotel cleaning experience",[["none","None yet"],["<1","Under 1 year"],["1-3","1 to 3 years"],["3+","More than 3 years"]],p.exp)+
 '<div class="f"><label>Anything else about your experience?</label><textarea id="q_expnote" rows="2">'+E(p.expnote)+'</textarea></div><div class="row2"><button class="b2 c" id="pfs">'+t("save")+'</button></div><p class="hint">We store these details to match you to work. See changeovercrew.co.uk/privacy</p>'}
function saveProfile(){var b={avail:{},country:pf().country||""};["name","phone","area","langs","drives","cant","extra","load","rate","laundry","ins","pid","exp","expnote"].forEach(function(k){b[k]=document.getElementById("q_"+k).value});
 document.querySelectorAll(".ag input:checked").forEach(function(c){(b.avail[c.dataset.d]=b.avail[c.dataset.d]||[]).push(c.dataset.s)});
 api("/api/app/team/profile",b).then(function(r){if(r.error){toast(r.error);return}toast(r.complete?t("saved"):"Saved. A few answers are still missing.");view=r.complete?"cal":"profile";load()})}
function money(n){return"£"+(Math.round((n||0)*100)/100).toLocaleString("en-GB",{minimumFractionDigits:0,maximumFractionDigits:2})}
function teamHome(){var c=ME.crew||{notices:[],earn:{}},e=c.earn||{},td=iso(new Date()),J=ME.jobs.filter(function(j){return j.date>=td&&(j.status==="accepted"||j.status==="offered")}).sort(function(a,b){return a.date<b.date?-1:1}),nx=J[0],fn=firstName(),o="";
 o+=alertsCard()+installHelp()+(canInstall()?'<button class="b2 l" data-a="inst" style="margin-bottom:12px">Install this app on your phone</button>':"");
 o+='<div class="h2">'+greet()+(fn?", "+E(fn):"")+' 👋</div><p class="hint" style="margin:-6px 0 14px">You are part of the Changeover Crew. Thanks for being here.</p>';
 if(!ME.complete)o+='<div class="banner">Finish your profile to start accepting jobs. <button class="b2 c" data-a="gop" style="margin-top:8px">Open my profile</button></div>';
 var off=J.filter(function(j){return j.status==="offered"}).length;
 if(off)o+='<div class="banner"><b>'+off+' new clean'+(off>1?"s":"")+' offered to you.</b> <button class="b2 c" data-a="gojobs" style="margin-top:8px">Have a look</button></div>';
 o+='<div class="stats"><div><b>'+(e.done||0)+'</b>cleans done</div><div><b>'+J.length+'</b>coming up</div><div><b>'+money(e.month)+'</b>this month</div></div>';
 o+=nx?'<div class="job"><div class="t"><span>Next: '+E(nx.pname)+'</span><span class="pill '+nx.status+'">'+t("s_"+nx.status)+'</span></div><small>'+fmt(nx.date)+" · "+E(nx.checkout_time||"")+" · "+when(nx.date)+'</small></div>':'<div class="empty"><b>Nothing booked yet</b>When we have a clean for you it shows here, and your phone buzzes.</div>';
 if(e.total>0)o+='<small class="hint" style="display:block;margin-top:8px">All time so far: '+money(e.total)+' across '+(e.done||0)+' cleans.</small>';
 var N=c.notices;if(N.length){o+='<div class="h2" style="margin-top:22px">Crew board</div>'+N.map(function(n){var th=n.kind==="thanks",cv=n.kind==="cover";return'<div class="job" style="'+(th?"background:#fff4e6;border-color:#f2c9a0":"")+'"><div class="t"><span>'+(th?"💛 ":cv?"📅 ":"📌 ")+E(n.title)+'</span></div>'+(n.body?'<small style="white-space:pre-wrap">'+E(n.body)+'</small>':"")+(cv?'<div class="row2"><button class="b2 '+(n.mine===1?"c":"l")+'" data-a="nyes" data-id="'+n.id+'">'+(n.mine===1?"✓ I\'m free":"I\'m free")+'</button><button class="b2 '+(n.mine===0?"c":"l")+'" data-a="nno" data-id="'+n.id+'">'+(n.mine===0?"✓ Not free":"Not free")+'</button></div>':"")+'</div>'}).join("")}
 o+='<div class="row2" style="margin-top:20px"><button class="b2" data-a="msg">💬 Message Adrian</button></div>';
 return o}
function msgForm(){sheet('<div class="h2">Message Adrian</div><p class="hint">Question, idea, problem, or just hello. Adrian reads every one.</p><div class="f"><textarea id="mb" rows="5"></textarea></div><div class="row2"><button class="b2 c" id="ms">Send</button><button class="b2 l" id="mc">Close</button></div>',function(){document.getElementById("mc").onclick=closeSheet;document.getElementById("ms").onclick=function(){var v=document.getElementById("mb").value;if(!v.trim())return;api("/api/app/team/msg",{body:v}).then(function(){closeSheet();toast("Sent. Adrian will get back to you.")})}})}
function teamView(){var out="";
 if(view==="home")return teamHome();
 if(view==="profile")return profileView();
 if(view==="cal"){out+=alertsCard()+installHelp()+(ME.complete?"":'<div class="banner">Finish your profile to start accepting jobs. <button class="b2 c" data-a="gop" style="margin-top:8px">Open my profile</button></div>')+(canInstall()?'<button class="b2 l" data-a="inst" style="margin-bottom:12px">Install this app on your phone</button>':"")+'<div class="h2">'+t("tjobs")+'</div>'+calendar(ME.jobs,ME.off);var list=selDay?ME.jobs.filter(function(j){return j.date===selDay}):ME.jobs.filter(function(j){return j.date>=iso(new Date())});out+=list.length?list.map(function(j){return jobCard(j,true)}).join(""):'<div class="empty"><b>'+t("tnone")+'</b>'+t("tnonep")+'</div>'}
 if(view==="off"){out+='<div class="h2">'+t("days")+'</div><p class="hint" style="margin-bottom:12px">'+t("offtip")+'</p>'+calendar([],ME.off)}
 return out}
function tabs(){var h=ME.user.role==="team"?[["home","🏠","Home"],["cal","📅",t("jobs")],["profile","👤","My profile"],["off","🌴",t("days")]]:[["home","🏠","Home"],["cal","📅",t("cal")],["props","🏡",t("props")],["book","＋",t("book")]];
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
var dip=null;window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();dip=e;if(ME)render()});
function canInstall(){return !!dip&&!window.matchMedia("(display-mode: standalone)").matches}
function doInstall(){if(dip){dip.prompt();dip=null;render()}}
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").then(checkSub).catch(function(){});

/* phone alerts + install help (ported from the Adalina owner app) */
var pushOK="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window,subscribed=false,IOS=/iPhone|iPad/i.test(navigator.userAgent),standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone;
function b64k(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";var r=atob(s),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
function checkSub(){if(!pushOK)return;navigator.serviceWorker.getRegistration("/").then(function(r){return r&&r.pushManager.getSubscription()}).then(function(s){var was=subscribed;subscribed=!!s&&Notification.permission==="granted";if(s&&subscribed)api("/api/app/push/sub",{endpoint:s.endpoint}).catch(function(){});if(was!==subscribed&&ME)render()}).catch(function(){})}
function alertsCard(){if(subscribed)return"";
 if(IOS&&!standalone)return'<div class="banner">To get job alerts on iPhone: tap Share, then Add to Home Screen. Open the app from your home screen and turn alerts on there.</div>';
 if(!pushOK)return"";
 if(Notification.permission==="denied")return'<div class="banner">Alerts are blocked in your phone settings for this site.</div>';
 return'<div class="banner">Get a buzz on your phone for new jobs and updates. <button class="b2 c" data-a="alr" style="margin-top:8px">Turn on alerts</button></div>'}
function installHelp(){if(standalone||canInstall()||localStorage.getItem("cc_ih"))return"";
 return'<div class="banner">'+(IOS?"Keep this like an app: tap Share, then Add to Home Screen.":"Keep this like an app: tap the ⋮ menu in Chrome, then Install app or Add to Home screen.")+' <button class="b2 l" data-a="ihx" style="margin-top:8px">Got it</button></div>'}
function turnOnAlerts(){Notification.requestPermission().then(function(p){if(p!=="granted")throw 0;return navigator.serviceWorker.ready})
 .then(function(reg){return api("/api/app/push/key").then(function(k){return reg.pushManager.getSubscription().then(function(s){return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64k(k.key)})})})})
 .then(function(s){return api("/api/app/push/sub",{endpoint:s.endpoint})}).then(function(){subscribed=true;toast("Alerts are on");render()}).catch(function(){toast("Could not turn alerts on");render()})}
var inited=false;
var jumped=false;
function render(){if(!ME){login();return}
 if(!inited){inited=true;view="home"}
 if(!jumped&&ME.jobs&&ME.jobs.length){jumped=true;var nx=ME.jobs.filter(function(x){return x.date>=iso(new Date())})[0];if(nx){var dd=new Date(nx.date+'T12:00:00');month=new Date(dd.getFullYear(),dd.getMonth(),1)}}
 R.innerHTML=top()+'<div class="a-wrap">'+(ME.user.role==="team"?teamView():hostView())+'</div>'+tabs();bindTop();
 document.querySelectorAll(".tabs-b button").forEach(function(b){b.onclick=function(){var v=b.dataset.v;if(v==="book"){bookForm();return}view=v;selDay=null;render()}});
 if(document.querySelector(".cal"))bindCal(render,function(d){if(ME.user.role==="team"&&view==="off"){var on=ME.off.indexOf(d)===-1;api("/api/app/team/off",{date:d,on:on}).then(load)}else{selDay=selDay===d?null:d;render()}});
 var pfs=document.getElementById("pfs");if(pfs)pfs.onclick=saveProfile;
 var ap=document.getElementById("ap");if(ap)ap.onclick=function(){propForm()};
 document.querySelectorAll("[data-a]").forEach(function(b){b.onclick=function(){var id=Number(b.dataset.id),a=b.dataset.a;
  if(a==="ep")propForm(ME.properties.filter(function(p){return p.id===id})[0]);
  if(a==="sy")api("/api/app/property/sync",{id:id}).then(function(){toast(t("saved"));load()});
  if(a==="cx")api("/api/app/job/cancel",{id:id}).then(load);
  if(a==="acc")api("/api/app/team/respond",{id:id,accept:true}).then(function(r){if(r.error){toast(r.error);if(r.code==="profile"){view="profile";render()}return}load()});
  if(a==="gop"){view="profile";render()}
  if(a==="gojobs"){view="cal";render()}
  if(a==="msg")msgForm();
  if(a==="nyes"||a==="nno")api("/api/app/team/notice-reply",{id:id,yes:a==="nyes"}).then(function(){toast("Thanks, noted");load()});
  if(a==="qb")bookForm();
  if(a==="alr")turnOnAlerts();
  if(a==="ihx"){localStorage.setItem("cc_ih","1");render()}
  if(a==="inst")doInstall();
  if(a==="dec")api("/api/app/team/respond",{id:id,accept:false}).then(load);
  if(a==="done")api("/api/app/team/done",{id:id}).then(load)}});
 if(ME.user.role==="host"&&!ME.user.name&&!sessionStorage.getItem("cc_n")){sessionStorage.setItem("cc_n","1");sheet('<div class="h2">'+t("welcome")+'</div><div class="f"><label>'+t("name")+'</label><input id="nn"></div><div class="row2"><button class="b2 c" id="ns">'+t("save")+'</button></div>',function(){document.getElementById("ns").onclick=function(){api("/api/app/profile",{name:document.getElementById("nn").value}).then(function(){closeSheet();load()})}})}}
load();
})();
