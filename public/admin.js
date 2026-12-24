/* Changeover Crew admin. One page: Today, People, Match, Jobs, Crew and the Ledger. */
(function(){
var R=document.getElementById("root"),VER=document.body.dataset.v;
function $(id){return document.getElementById(id)}
function E(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function I(n){return'<svg class="i" aria-hidden="true"><use href="/icons.svg#'+n+'"/></svg>'}
function api(p,b){return fetch(p,{method:b?"POST":"GET",headers:{"content-type":"application/json"},body:b?JSON.stringify(b):undefined,credentials:"same-origin"}).then(function(r){if(r.status===401)throw new Error("login");return r.json()})}
function toast(m){document.querySelectorAll(".toast").forEach(function(x){x.remove()});var d=document.createElement("div");d.className="toast";d.setAttribute("role","status");d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},3000)}
function oops(e){if(e&&e.message==="login"){hideSheet();login();return}toast(e&&e.say||"That didn't work. Please try again.")}
/* Buttons stay disabled until the request is back, so nothing is sent twice. */
function busy(b,p){b.disabled=true;return p.then(function(r){b.disabled=false;return r},function(e){b.disabled=false;oops(e);throw e}).catch(function(){return new Promise(function(){})})}

/* ---------- words ---------- */
var SK={bed:["Bed making","Hotel-style bed making"],linen:["Linen","Linen swap and laundry"],restock:["Restocking","Restocking supplies (loo roll, soap, coffee)"],turn:["Same-day turnarounds","Same-day tight turnarounds"],photos:["Photos for the host","Before and after photos for the host"],dmg:["Damage reports","Reporting damage and lost property"],keys:["Key safes","Key safes and self check-in"],tub:["Hot tub","Hot tub care"],deep:["Deep cleans","Deep cleans (oven, limescale, fridge)"],fin:["Guest-ready finish","Guest-ready finish (towel folding, welcome touches)"],out:["Bins and outside","Bins, recycling and outside areas"]};
var ST={"new":"New",contacted:"Contacted",matched:"Matched",won:"Signed up",lost:"Not going ahead"};
var JS={requested:"Needs a cleaner",offered:"Waiting for an answer",accepted:"Confirmed",done:"Done",cancelled:"Cancelled"};
var DW=["sun","mon","tue","wed","thu","fri","sat"],DN={mon:"Mon",tue:"Tue",wed:"Wed",thu:"Thu",fri:"Fri",sat:"Sat",sun:"Sun"},WEEK=["mon","tue","wed","thu","fri","sat","sun"],SL=["morning","afternoon","evening"];
var EXP={none:"New to it","<1":"Under 1 year","1-3":"1 to 3 years","3+":"Over 3 years"};
var KIND={notice:"Notice",cover:"Cover ask",thanks:"Thank-you"};

/* ---------- dates ---------- */
function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function today(){return iso(new Date())}
function plus(n){var d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return iso(d)}
function D8(s){return new Date(s+"T12:00:00")}
function fmt(s){return s?D8(s).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}):""}
function dow(s){return DW[D8(s).getDay()]}
function near(s){var n=Math.round((D8(s)-D8(today()))/864e5);return n===0?"today":n===1?"tomorrow":n===-1?"yesterday":fmt(s)}
function ago(s){if(!s)return"";var m=Math.max(0,(Date.now()-new Date(s))/6e4);return m<60?"just now":m<1440?Math.floor(m/60)+(Math.floor(m/60)===1?" hour ago":" hours ago"):m<2880?"yesterday":m<20160?Math.floor(m/1440)+" days ago":fmt(s.slice(0,10))}
function dbadge(s){var d=D8(s);return'<div class="dbadge"><b>'+d.getDate()+'</b><span>'+d.toLocaleDateString("en-GB",{month:"short"})+'</span></div>'}

/* ---------- data ---------- */
var DATA=null,PP=[],LED=null,at=0,view="today";
var F={tab:"all",q:"",sort:"asc"},LF="all";
var M0={day:"",slot:"",area:"",kit:"",dbs:false,need:[],tpl:"offer",txt:"",job:null},M=Object.assign({},M0,{need:[]});
var HM=[];try{HM=JSON.parse(localStorage.getItem("cc_adm_msgs")||"[]")}catch(e){/* private tab */}
function digits(p){var d=String(p||"").replace(/[^0-9+]/g,"");d=d.replace(/^\+/,"").replace(/^00/,"");return d.charAt(0)==="0"?"44"+d.slice(1):d}
function first(n){return String(n||"").trim().split(/\s+/)[0]||"there"}
function low(s){return String(s||"").trim().toLowerCase()}
/* One entry per person: the contact, their join answers and their app account together. */
function build(){
 var apps=[],used={};PP=[];
 DATA.app.users.forEach(function(u){var row=DATA.match.rows.filter(function(x){return x.user_id===u.id})[0],info=(u.role==="team"?DATA.match.teams.filter(function(t){return t.id===u.id}):DATA.match.hosts.filter(function(h){return low(h.email)===low(u.email)}))[0]||{};apps.push({u:u,pf:row?row.p:null,info:info})});
 DATA.rows.forEach(function(c){var role=c.kind==="cleaner"?"team":"host",a=apps.filter(function(x){return!used[x.u.id]&&x.u.role===role&&((c.email&&low(c.email)===low(x.u.email))||(x.pf&&digits(x.pf.phone).length>9&&digits(x.pf.phone)===digits(c.phone)))})[0];
  if(a)used[a.u.id]=1;PP.push(person(c,a))});
 apps.forEach(function(a){if(!used[a.u.id])PP.push(person(null,a))});
}
function person(c,a){var p={},src=c&&c.pf||{},ap=a&&a.pf||{};
 [src,ap].forEach(function(o){Object.keys(o).forEach(function(k){var v=o[k];if(v===""||v==null||(typeof v==="object"&&!Array.isArray(v)&&!Object.keys(v).length)||(Array.isArray(v)&&!v.length&&p[k]))return;p[k]=v})});
 var o={c:c,u:a?a.u:null,info:a?a.info:null,p:p,key:c?"c"+c.id:"u"+a.u.id,kind:c?c.kind:(a.u.role==="team"?"cleaner":"host"),status:c?c.status:"",name:(c&&c.name)||p.name||(a&&a.u.name)||(a&&a.u.email)||"No name",email:(c&&c.email)||(a&&a.u.email)||p.email||"",phone:(c&&c.phone)||p.phone||"",place:(c&&c.place)||p.area||"",country:(c&&c.country)||p.country||""};
 o.kit=o.kind==="cleaner"?(ap.kit||(c&&c.kit)||p.kit||""):(c&&c.kit)||"";
 o.sk=Array.isArray(p.sk)?p.sk:null;o.avail=p.avail||{};return o}
function find(k){return PP.filter(function(x){return x.key===k})[0]}
function byUser(id){return PP.filter(function(x){return x.u&&x.u.id===id})[0]}
function cleaners(){return PP.filter(function(x){return x.kind==="cleaner"})}
function due(x){return!!(x.c&&x.c.follow_up&&x.c.follow_up<=today()&&x.status!=="won"&&x.status!=="lost")}
function num(s){var m=String(s||"").replace(/,/g,"").match(/\d+(\.\d+)?/);return m?Number(m[0]):null}
/* A bare number means pounds. */
function gbp(s){return/^\s*\d+(\.\d+)?\s*$/.test(s)?"£"+String(s).trim():s}
function price(p){return p.rate1||p.rate2?"1 bed "+(gbp(p.rate1)||"?")+", 2 bed "+(gbp(p.rate2)||"?"):gbp(p.rate)||""}
function refs(p){return(p.r1n&&p.r1p?1:0)+(p.r2n&&p.r2p?1:0)}
function isOff(x,d){return!!(x.u&&DATA.app.off.some(function(o){return o.user_id===x.u.id&&o.date===d}))}
function booked(x,d,not){return x.u?DATA.app.jobs.filter(function(j){return j.team_id===x.u.id&&j.date===d&&j.id!==not&&(j.status==="accepted"||j.status==="offered")})[0]:null}
function hasDays(x){return Object.keys(x.avail).length>0}
/* "" free, "unknown" no days given, or the reason they can't. */
function clash(x,d,slot,not){if(!d)return"";if(isOff(x,d))return"Marked "+fmt(d)+" as a day off";var j=booked(x,d,not);if(j)return(j.status==="offered"?"Already offered ":"Already booked at ")+j.pname+" that day";if(!hasDays(x))return"unknown";var a=x.avail[dow(d)];if(!a||(slot&&a.indexOf(slot)<0))return"Doesn't usually work "+DN[dow(d)]+(slot&&a?" "+slot+"s":"");return""}
function missing(x){var p=x.p,m=[];
 if(!x.phone)m.push(["phone number","your mobile number"]);if(!x.email)m.push(["email","your email address, for the app"]);
 if(x.kind==="cleaner"){if(!price(p))m.push(["prices","your price for a 1 bed and a 2 bed clean"]);if(!hourly(x))m.push(["hourly rate","your hourly rate for regular commercial cleaning"]);if(!hasDays(x))m.push(["days they work","which days and times you can work"]);if(!x.kit)m.push(["cleaning kit","whether you have your own cleaning kit"]);if(!p.dbs)m.push(["DBS","whether you have a DBS certificate, and its date"]);if(!x.sk)m.push(["Airbnb skills","what Airbnb work you have done (beds, linen, restocking, key safes, photos)"]);if(!p.laundry)m.push(["laundry","whether you can do laundry"]);if(!p.ins)m.push(["insurance","whether you have insurance"]);if(!refs(p))m.push(["references","a past client or two we can ring"])}
 else if(!x.kit&&x.c)m.push(["who brings the kit","whether you supply the cleaning kit, or the cleaner brings it"]);
 return m}
function load(){return Promise.all([api("/api/admin/list"),api("/api/admin/match"),api("/api/admin/app/crew").then(function(c){return api("/api/admin/app").then(function(a){return[a,c]})})]).then(function(r){
  if(r[0].ver&&r[0].ver!==VER){var k="cc_v_"+r[0].ver,seen=1;try{seen=sessionStorage.getItem(k);sessionStorage.setItem(k,"1")}catch(e){/* skip */}if(!seen&&!sheetOpen()){location.reload();return}}
  DATA={rows:r[0].rows,match:r[1],app:r[2][0],crew:r[2][1]};CL={};PAST=null;at=Date.now();build();render()})}
function again(){return load().catch(oops)}
/* Coming back to the tab after a while fetches fresh data, and the new page after an update. */
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&DATA&&Date.now()-at>6e4&&!sheetOpen()&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName))load().catch(function(e){if(e.message==="login")login()})});

/* ---------- messages ---------- */
function hello(x){var f=first(x.name);if(x.kind==="host")return"Hi "+f+", it's Adrian from Changeover Crew. Thanks for telling us about your place"+(x.place?" in "+x.place:"")+". When is a good time for a quick chat?";if(x.status==="new"&&asks(x).length)return askText(x);return x.status==="new"?"Hi "+f+", it's Adrian from Changeover Crew. Thanks for joining us. When is a good time for a quick call?":"Hi "+f+", it's Adrian from Changeover Crew. "}
/* The rate Adrian typed in, then the hourly box on the join form, then one they wrote in another box, like "£15 an hour", "£24ph" or "18h". */
function hourly(x){var c=x.c&&x.c.hourly;if(c)return"£"+c;var n=(String(x.p.hourly||"").match(/\d+(?:\.\d+)?/g)||[]).map(Number);if(!n.length)[x.p.rate,x.p.rate1,x.p.rate2].forEach(function(r){String(r||"").replace(/(\d+(?:\.\d+)?)\s*(?:p\/?h|\/\s*h(?:r|our)?|h(?:r|our)?|(?:an|per) hour)\b/gi,function(m,v){n.push(Number(v))})});
 if(!n.length)return"";var lo=Math.min.apply(null,n),hi=Math.max.apply(null,n);var m=function(v){return"£"+(v%1?v.toFixed(2):v)};return m(lo)+(hi>lo?" to "+m(hi):"")}
function beds(p){return p.rate1||p.rate2?price(p):""}
function hrBox(x,id){var h=hourly(x),v=x.c&&x.c.hourly||(/^£[\d.]+$/.test(h)?h.slice(1):"");return'<div class="pin"><label class="vh" for="'+id+'">Hourly rate for '+E(x.name)+'</label><input id="'+id+'" inputmode="decimal" value="'+E(v)+'"></div><button class="sq" data-a="hr" data-k="'+x.key+'" data-i="'+id+'" aria-label="Save hourly rate">'+I("check")+'</button>'}
/* One message with everything still to ask. The holiday questions drop out by themselves after 4 January. */
var HOL="2027-01-04";
function asks(x){var p=x.p,q=[],hol=x.kind==="cleaner"&&today()<=HOL;
 if(x.kind==="host")return missing(x).map(function(m){return cap(m[1])});
 if(hol)q.push(today()<="2026-12-27"?"Which days are you free between 27 Dec and 4 Jan?":"Which days are you free up to 4 Jan?","Does your price change over the holidays?");
 if(!x.phone)q.push("What's your mobile number?");if(!x.email)q.push("What's your email? It's for the app.");
 if(!price(p))q.push("What's your price for a 1 bed and a 2 bed clean?");if(!hourly(x))q.push("What's your hourly rate for regular commercial cleaning?");if(!hasDays(x))q.push("Which days and times do you normally work?");
 if(!x.kit)q.push("Do you have your own cleaning kit?");
 if(!p.ins)q.push("Do you have public liability insurance? If so, a photo of the certificate would help.");else if(p.ins==="yes"&&!(x.c&&x.c.chk_ins))q.push("Could you send a photo of your public liability insurance certificate, if you have it?");
 if(!p.dbs)q.push("Do you have a DBS certificate? Fine if not.");if(!p.laundry)q.push("Can you do laundry?");
 if(!x.sk)q.push(x.c&&x.c.skl?"Tick the Airbnb jobs you've done, it takes a minute: "+x.c.skl:"What Airbnb work have you done (beds, linen, restocking, key safes, photos)?");
 return q}
function askText(x){var q=asks(x),hol=x.kind==="cleaner"&&today()<=HOL;return"Hi "+first(x.name)+", it's Adrian from Changeover Crew. "+(x.status==="new"?"Thanks for "+(x.kind==="host"?"telling us about your place":"joining us")+". ":"")+(hol?"I'm checking who's around over Christmas and New Year":"I'm just filling in a few gaps")+":\n\n"+q.map(function(t,i){return(q.length>1?i+1+". ":"")+t}).join("\n")+"\n\n"+(x.kind==="host"?"Thank you!":"I can't promise work yet, but this helps me match you when something comes up. Thanks!")}
var PROF="please finish your profile in the Changeover Crew app so we can match you to jobs: https://changeovercrew.co.uk/app";
function jobText(){if(M.txt.trim())return M.txt.trim();return[M.day?"on "+fmt(M.day):"",M.slot?"in the "+M.slot:"",M.job?"in "+(M.job.city||M.job.pname):M.area?"in "+M.area:""].filter(Boolean).join(" ")}
function matchText(x){var f=first(x.name),t=jobText();return M.tpl==="profile"?"Hi "+f+", "+PROF:M.tpl==="welcome"?"Hi "+f+", welcome to Changeover Crew. Your app is at https://changeovercrew.co.uk/app . Open it, add it to your home screen and finish your profile.":"Hi "+f+", we have a clean"+(t?" "+t:"")+". Are you free? Please reply yes or no."}
function wa(x,t){return"https://wa.me/"+digits(x.phone)+"?text="+encodeURIComponent(t)}
function mailto(x,t){return"mailto:"+encodeURIComponent(x.email).replace("%40","@")+"?subject="+encodeURIComponent("Changeover Crew")+"&body="+encodeURIComponent(t)}
function talk(x,t,label){return x.phone?'<a class="b2 wa" target="_blank" rel="noopener" href="'+E(wa(x,t))+'">'+I("message-circle")+(label||"WhatsApp")+'</a>':x.email?'<a class="b2" href="'+E(mailto(x,t))+'">'+I("mail")+(label||"Email")+'</a>':""}

/* ---------- sheet: the phone's Back button closes it ---------- */
function sheetOpen(){var s=$("sh");return!!(s&&s.classList.contains("open"))}
function hideSheet(){var s=$("sh");if(s)s.classList.remove("open");document.body.classList.remove("lock")}
function closeSheet(){if(sheetOpen()){hideSheet();if(history.state&&history.state.sh)history.back()}}
function sheet(html,bind){var s=$("sh"),was=sheetOpen();if(!s){s=document.createElement("div");s.id="sh";s.className="sheet";s.setAttribute("role","dialog");s.setAttribute("aria-modal","true");document.body.appendChild(s);s.addEventListener("click",function(e){if(e.target===s)closeSheet()})}
 s.classList.remove("tall");s.innerHTML='<div class="in"><button class="shx" data-a="close" aria-label="Close">'+I("x")+'</button>'+html+'</div>';s.classList.add("open");document.body.classList.add("lock");s.scrollTop=0;if(!was)history.pushState({sh:1},"");if(bind)bind(s)}
addEventListener("popstate",function(){hideSheet();if(DATA)setUrl()});
function fld(id,l,v,type,attr){return'<div class="q"><label class="l" for="'+id+'">'+l+'</label><input id="'+id+'" type="'+(type||"text")+'" value="'+E(v)+'" '+(attr||"")+'></div>'}
function area(id,l,v,rows){return'<div class="q"><label class="l" for="'+id+'">'+l+'</label><textarea id="'+id+'" rows="'+(rows||3)+'">'+E(v)+'</textarea></div>'}
function sel(id,l,v,opts){return'<div class="q"><label class="l" for="'+id+'">'+l+'</label><select id="'+id+'">'+opts.map(function(o){return'<option value="'+E(o[0])+'"'+(String(v||"")===String(o[0])?" selected":"")+'>'+E(o[1])+'</option>'}).join("")+'</select></div>'}
function radios(name,v,opts,cls,act){return'<div class="chs '+(cls||"")+'">'+opts.map(function(o){return'<label class="ch"><input type="radio" name="'+name+'" value="'+E(o[0])+'"'+(String(v)===String(o[0])?" checked":"")+(act?' data-c="'+act+'"':"")+'><span>'+E(o[1])+'</span></label>'}).join("")+'</div>'}
function val(n){var r=document.querySelector('input[name="'+n+'"]:checked');return r?r.value:""}

/* ---------- pieces ---------- */
function ini(x){return'<div class="ini'+(x.kind==="host"?" h":"")+'">'+E(String(x.name).split(/[\s@.]+/).filter(Boolean).slice(0,2).map(function(w){return w[0]}).join("").toUpperCase())+'</div>'}
function pill(x){return x.status?'<span class="st '+x.status+'">'+ST[x.status]+'</span>':'<span class="st">App only</span>'}
function tag(cls,ic,t){return'<span class="'+cls+'">'+(ic?I(ic):"")+E(t)+'</span>'}
function tags(x){var p=x.p,h="";if(x.kind==="host"){var k={host:"Host supplies the kit",cleaner:"Cleaner brings the kit",unsure:"Kit: not sure"}[x.kit];return(k?tag("","spray-can",k):"")+(x.info?tag("","house",x.info.props+(x.info.props===1?" property":" properties")+" in the app"):"")+(x.c&&x.c.matched_with?tag("y","handshake","With "+x.c.matched_with):"")}
 var hr=hourly(x);if(beds(p)||!hr&&price(p))h+=tag("pr","",beds(p)||price(p));h+=hr?tag("pr","clock",hr+" an hour"):tag("n","clock","Hourly: not given yet");
 if(x.kit)h+=x.kit==="yes"?tag("y","spray-can","Own kit"):tag("n","spray-can","No kit");
 if(p.dbs)h+=p.dbs==="yes"?tag("y","shield-check","DBS"+(p.dbsdate?" "+D8(p.dbsdate).toLocaleDateString("en-GB",{month:"short",year:"numeric"}):"")):p.dbs==="applying"?tag("","shield-check","DBS on its way"):tag("n","shield-check","No DBS");
 if(p.laundry)h+=p.laundry==="yes"?tag("y","washing-machine","Laundry"):tag("","washing-machine","No laundry");
 if(x.sk)h+=tag("","sparkles",x.sk.length+" of 11 skills");
 if(p.exp)h+=tag("","star",EXP[p.exp]||p.exp);
 return h}
function missLine(x){var m=missing(x);return m.length?'<div class="mis">'+I("circle-question-mark")+'<span>Still to ask: '+E(m.map(function(y){return y[0]}).join(", "))+'</span></div>':x.kind==="cleaner"?'<div class="mis ok">'+I("check")+'<span>Nothing missing</span></div>':""}
function where(x){return[x.place,x.country&&!/^(uk|united kingdom)$/i.test(x.country)?x.country:""].filter(Boolean).join(", ")}
function card(x){var t=tags(x);return'<div class="cd p"><button class="top" data-a="open" data-k="'+x.key+'">'+ini(x)+'<div class="bd"><b>'+E(x.name)+'</b><span>'+E([x.kind==="host"?"Host":"Cleaner",where(x),x.c&&x.c.business].filter(Boolean).join(", "))+'</span>'+(due(x)?'<span class="due">Follow up, due '+E(near(x.c.follow_up))+'</span>':"")+'</div>'+pill(x)+'</button>'+(t?'<div class="tg">'+t+'</div>':"")+missLine(x)+'</div>'}
function empty(ic,b,t){return'<div class="cd empty"><div class="ic">'+I(ic)+'</div><b>'+b+'</b>'+t+'</div>'}
function rowBtn(a,ic,b,t,cls){return'<button class="rw" data-a="'+a+'"><div class="ic '+(cls||"")+'">'+I(ic)+'</div><div><b>'+b+'</b><span>'+t+'</span></div></button>'}

/* ---------- today ---------- */
function openMsgs(){return DATA.crew.msgs.filter(function(m){return HM.indexOf(m.id)<0&&Date.now()-new Date(m.at)<14*864e5})}
function needs(){var out=[],T=today();
 function add(rank,ic,cls,key,b,t,acts,open){out.push({r:rank,h:'<div class="cd p nd"><button class="top" data-a="'+(open||"open")+'" data-k="'+key+'"><div class="ic '+cls+'">'+I(ic)+'</div><div class="bd"><b>'+b+'</b><span>'+t+'</span></div></button><div class="ac">'+acts+'</div></div>'})}
 openMsgs().forEach(function(m){var x=PP.filter(function(y){return low(y.email)===low(m.email)||(y.u&&low(y.u.email)===low(m.email))})[0]||{name:m.name||m.email,email:m.email,phone:"",key:""};add(0,"message-circle","am",x.key,E(x.name)+" sent a message",'"'+E(m.body.length>140?m.body.slice(0,140)+"...":m.body)+'"',talk(x,"Hi "+first(x.name)+", ","Reply")+'<button class="b2 l" data-a="msgdone" data-id="'+m.id+'">'+I("check")+'Done</button>',x.key?"open":"crew")});
 DATA.app.jobs.forEach(function(j){if(j.date<T)return;if(j.status==="requested")add(j.date<=plus(3)?1:3,"calendar-days","",j.id,"No cleaner for "+E(j.pname),E(cap(near(j.date)))+(j.next_checkin==="same day"?", same-day guests arriving":""),'<button class="b2 c" data-a="jobmatch" data-id="'+j.id+'">Find a cleaner'+I("arrow-right")+'</button>',"job");
  if(j.status==="offered"){var x=byUser(j.team_id);if(x)add(4,"clock","am",j.id,"Waiting for "+E(first(x.name)),E(j.pname)+", "+E(near(j.date)),talk(x,"Hi "+first(x.name)+", did you see the clean at "+j.pname+" on "+fmt(j.date)+"? Please say yes or no in the app: https://changeovercrew.co.uk/app","Nudge"),"job")}});
 PP.forEach(function(x){if(x.status==="new")add(2,x.kind==="host"?"house":"user-round",x.kind==="host"?"":"gn",x.key,E(x.name),"New "+(x.kind==="host"?"host":"cleaner")+(where(x)?" in "+E(where(x)):"")+", "+E(ago(x.c.created_at)),talk(x,hello(x))+'<button class="b2 l" data-a="replied" data-k="'+x.key+'">'+I("check")+'Replied</button>');
  else if(due(x))add(2.5,"bell","am",x.key,E(x.name),"Follow up, due "+E(near(x.c.follow_up)),talk(x,hello(x))+'<button class="b2 l" data-a="fudone" data-k="'+x.key+'">'+I("check")+'Done</button>')});
 cleaners().forEach(function(x){if(x.u&&!x.info.complete&&x.status!=="lost")add(5,"smartphone","",x.key,E(x.name),"Hasn't finished their app profile, so can't accept cleans",talk(x,"Hi "+first(x.name)+", "+PROF,"Remind them"))});
 return out.sort(function(a,b){return a.r-b.r})}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function owed(){var o={};DATA.rows.forEach(function(r){var d=(r.fee_due||0)-(r.fee_paid||0);if(d>0){var c=r.currency||"GBP";o[c]=(o[c]||0)+d}});var k=Object.keys(o);return k.length?k.map(function(c){return(c==="GBP"?"£":c==="EUR"?"€":c==="USD"?"$":c+" ")+(o[c]%1?o[c].toFixed(2):o[c])}).join(" + "):"£0"}
function vToday(){var n=needs(),cl=DATA.rows.filter(function(r){return r.kind==="cleaner"}),hs=DATA.rows.filter(function(r){return r.kind==="host"}),h=(new Date()).getHours(),wk="",anyDays=cleaners().some(hasDays);
 for(var i=0;i<7;i++){var d=plus(i),f=cleaners().filter(function(x){return x.status!=="lost"&&clash(x,d)===""}).length,j=DATA.app.jobs.some(function(y){return y.date===d&&y.status!=="cancelled"});wk+='<button data-a="day" data-d="'+d+'" class="'+(i?"":"t")+(f?"":" z")+(j?" j":"")+'" aria-label="'+E(fmt(d))+", "+f+" free"+(j?", clean booked":"")+'"><em>'+DN[dow(d)]+'</em><b>'+D8(d).getDate()+'</b><i>'+f+'</i><u></u></button>'}
 return head("Adrian",n.length?n.length===1?"One thing needs you.":n.length+" things need you.":"All caught up. Nothing needs you.",h<12?"Good morning,":h<18?"Good afternoon,":"Good evening,",1)+wrap('<div class="cd week">'+wk+'</div><p class="sub" style="margin-top:0">'+(anyDays?"The number is how many cleaners are free. Tap a day to see who.":"No cleaner has given their days yet.")+(DATA.app.jobs.length?" A coral dot means a clean is booked.":"")+'</p>'
 +'<button class="qgo" data-a="quote"><span><b>Quick quote</b>Price a clean and send it</span>'+I("arrow-right")+'</button>'+'<h2 class="h2">Needs you<small>'+(n.length||"")+'</small></h2>'+(n.length?n.map(function(x){return x.h}).join(""):empty("check","Nothing waiting","New people, messages and cleans without a cleaner show up here."))
 +'<h2 class="h2">So far</h2><div class="st4"><button data-a="go" data-f="cleaner"><b>'+cl.filter(function(r){return r.status==="won"}).length+' <small>of '+cl.length+'</small></b>cleaners signed up</button><button data-a="go" data-f="host"><b>'+hs.length+'</b>host enquiries</button><button data-a="go" data-f="matched"><b>'+DATA.rows.filter(function(r){return r.status==="matched"||(r.status==="won"&&r.matched_with)}).length+'</b>matches made</button><button data-a="money"><b>'+E(owed())+'</b>fees owed to us</button></div>'+rowBtn("ledger","notebook","Ledger","Every idea and decision, by month"))}

/* ---------- people ---------- */
var TABS=[["all","Everyone",function(){return true}],["new","To reply to",function(x){return x.status==="new"}],["due","Follow up",due],["cleaner","Cleaners",function(x){return x.kind==="cleaner"}],["host","Hosts",function(x){return x.kind==="host"}],["contacted","Contacted",function(x){return x.status==="contacted"}],["matched","Matched",function(x){return x.status==="matched"||(x.status==="won"&&x.c&&x.c.matched_with)}],["won","Signed up",function(x){return x.status==="won"}],["lost","Not going ahead",function(x){return x.status==="lost"}],["app","Has the app",function(x){return!!x.u}],["owed","Owes a fee",function(x){return x.c&&(x.c.fee_due||0)-(x.c.fee_paid||0)>0}]];
function people(){var t=TABS.filter(function(x){return x[0]===F.tab})[0][2],q=CC.words(F.q),l=PP.filter(function(x){return t(x)&&CC.hit(pHay(x),q)});
 if(F.tab==="cleaner"){var pv=function(x){var v=num(x.p.rate1||x.p.rate);return v==null?num(x.p.rate2):v};l=l.slice().sort(function(a,b){var x=pv(a),y=pv(b);return x==null?(y==null?0:1):y==null?-1:F.sort==="asc"?x-y:y-x})}
 return l}
function pList(){var l=people();return'<div class="bt"><span>'+(l.length===1?"1 person":l.length+" people")+'</span>'+(F.tab==="cleaner"&&l.length>1?'<button class="lk" data-a="sort">'+(F.sort==="asc"?"Cheapest first":"Dearest first")+I("refresh-cw")+'</button>':"")+'</div>'+(l.length?l.map(card).join(""):empty("search","Nobody here","Try another filter or a different word."))}
function vPeople(){return head("People","Tap someone to message them, change their status or see what's missing.")+wrap('<div class="sr">'+I("search")+'<label class="vh" for="qs">Search</label><input id="qs" type="search" placeholder="Name, town, phone..." value="'+E(F.q)+'" autocomplete="off"></div><div class="fl">'+TABS.map(function(t){var n=PP.filter(t[2]).length;return!n&&F.tab!==t[0]&&["cleaner","host"].indexOf(t[0])<0?"":'<button data-a="tab" data-f="'+t[0]+'" class="'+(F.tab===t[0]?"on":"")+'" aria-pressed="'+(F.tab===t[0])+'">'+t[1]+'<small>'+n+'</small></button>'}).join("")+'</div><div id="pl">'+pList()+'</div>')}

function kv(rows){rows=rows.filter(function(r){return r[1]});return rows.length?'<dl class="kv">'+rows.map(function(r){return'<dt>'+r[0]+'</dt><dd>'+E(r[1])+'</dd>'}).join("")+'</dl>':""}
function detail(x){var c=x.c,p=x.p,m=missing(x),YN={yes:"Yes",no:"No",soon:"Soon",applying:"Applying"},hi=hello(x);
 var h='<div class="ph1">'+ini(x)+'<div><h2>'+E(x.name)+'</h2><span>'+E([x.kind==="host"?"Host":"Cleaner",where(x)].filter(Boolean).join(", "))+(c&&c.created_at?'<br>Joined '+E(ago(c.created_at)):"")+'</span></div></div>'
 +'<div class="ab"><a class="g'+(x.phone?"":" no")+'" target="_blank" rel="noopener" href="'+E(wa(x,hi))+'">'+I("message-circle")+'WhatsApp</a><a class="'+(x.phone?"":"no")+'" href="tel:'+E(String(x.phone).replace(/[^0-9+]/g,""))+'">'+I("phone")+'Call</a><a class="'+(x.email?"":"no")+'" href="'+E(mailto(x,hi))+'">'+I("mail")+'Email</a><a class="'+(where(x)?"":"no")+'" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([x.place,x.country].filter(Boolean).join(", "))+'">'+I("map-pin")+'Map</a></div>';
 if(c){h+='<div class="bx"><h3>Where are you with them?</h3>'+radios("d_st",x.status,Object.keys(ST).map(function(k){return[k,ST[k]]}),"st5","status")+'</div>'
  +'<div class="bx"><h3>Remind me'+(c.follow_up?': '+E(fmt(c.follow_up)):"")+'</h3><div class="chs st5">'+[["1","Tomorrow"],["3","3 days"],["7","A week"]].map(function(o){return'<label class="ch"><input type="radio" name="d_fu" data-c="follow" value="'+o[0]+'"'+(c.follow_up===plus(Number(o[0]))?" checked":"")+'><span>'+o[1]+'</span></label>'}).join("")+(c.follow_up?'<button class="lk" data-a="nofu">'+I("x")+'Clear</button>':"")+'</div></div>'}
 if(c&&x.kind==="cleaner")h+='<div class="bx"><h3>Prices</h3>'+kv([["1 bed",p.rate1?gbp(p.rate1):"Not given yet"],["2 bed",p.rate2?gbp(p.rate2):"Not given yet"],["An hour",hourly(x)||"Not given yet"],["They wrote",p.rate]])+'<div class="prc" style="margin-top:14px;padding-bottom:0"><div><b>Hourly rate</b><small>Type it in when they tell you</small></div>'+hrBox(x,"d_hr")+'</div></div>';
 if(!c)h+='<div class="bx">They have the app but aren\'t on your people list yet.<div class="ac"><button class="b2" data-a="adopt">'+I("user-plus")+'Add to my list</button></div></div>';
 var holi=x.kind==="cleaner"&&x.status!=="lost"&&today()<=HOL,li=(holi?["Free 27 Dec to 4 Jan, and holiday price"]:[]).concat(m.map(function(y){return cap(y[0])+(y[0]==="references"?" (ask on the call)":"")}));
 if(li.length)h+='<div class="bx am"><h3>Still to ask</h3><ul>'+li.map(function(y){return'<li>'+I("circle-question-mark")+E(y)+'</li>'}).join("")+'</ul>'+(asks(x).length?talk(x,askText(x),"Ask in one WhatsApp"):"").replace('class="b2','class="b2 w')+'</div>';
 if(x.kind==="cleaner"){h+='<div class="bx"><h3>Days they work</h3>'+(hasDays(x)?'<div class="wk7">'+WEEK.map(function(d){return'<div>'+DN[d]+SL.map(function(s){return'<i class="'+((x.avail[d]||[]).indexOf(s)>-1?"y":"")+'"></i>'}).join("")+'</div>'}).join("")+'</div><p class="wl">Top row is morning, then afternoon, then evening.</p>':"Not given yet.")+'</div>'
  +'<div class="bx"><h3>What they told us</h3>'+(kv([["Own kit",YN[x.kit]],["DBS",p.dbs?YN[p.dbs]+(p.dbsdate?", "+fmt(p.dbsdate)+" "+p.dbsdate.slice(0,4):""):""],["Laundry",YN[p.laundry]],["Drives",YN[p.drives]],["Insurance",YN[p.ins]],["ID ready",YN[p.pid]],["Experience",EXP[p.exp]],["Changeovers now",p.weekly?p.weekly+" a week":""],["Wants",p.extra?p.extra+" hours a week":""],["Workload",{quiet:"Quiet",some:"Some work",busy:"Busy",full:"Full"}[p.load]],["Speaks",p.langs],["Can't do",p.cant],["Reference 1",p.r1n?p.r1n+" "+(p.r1p||""):""],["Reference 2",p.r2n?p.r2n+" "+(p.r2p||""):""],["Sent by",p.refby],["Note",p.expnote]])||"Nothing yet.")+'</div>'
  +(x.sk?'<div class="bx"><h3>Airbnb skills, '+x.sk.length+' of 11</h3><div class="tg" style="margin:0">'+Object.keys(SK).map(function(k){return x.sk.indexOf(k)>-1?tag("y","check",SK[k][0]):tag("","x",SK[k][0])}).join("")+'</div></div>':"")}
 else{if(c&&c.details)h+='<div class="bx"><h3>What they told us</h3>'+E(c.details).replace(/\. (?=[A-Z][^.:]{2,40}:)/g,".<br>")+'</div>';if(x.info)h+='<div class="bx"><h3>In the app</h3>'+kv([["Next clean",x.info.next?fmt(x.info.next):"None booked"],["Joined",fmt(x.info.since)]])+'</div>';var my=x.u?DATA.app.props.filter(function(q){return q.user_id===x.u.id}):[];if(my.length)h+='<h3 class="h3s">'+(my.length===1?"Their place":"Their places")+'</h3>'+my.map(plRow).join("");
  if(c&&(c.fee_due||c.fee_paid)){var o=owes(x),lg=DATA.app.money.filter(function(m){return m.contact_id===c.id});h+='<div class="bx"><h3>Our fees</h3>'+kv([["Still to pay",o?cur1(c,o):"Nothing, all paid"],["Paid so far",cur1(c,c.fee_paid||0)]])+(lg.length?'<ul class="lg2">'+lg.slice(0,12).map(function(m){return'<li><span>'+fmt(m.at.slice(0,10))+", "+(m.kind==="paid"?"paid":"fee")+'</span><b>'+E(cur1(c,m.amount))+'</b></li>'}).join("")+'</ul>':"")+(o?'<button class="b2 g w" style="margin-top:14px" data-a="paid" data-k="'+x.key+'">'+I("check")+'They paid</button>':"")+'</div>'}}
 if(x.u)h+=cleansBox((x.kind==="host"?"host=":"team=")+x.u.id);
 if(c){var bits=kv([["Email",x.email],["Phone",x.phone],["Business",c.business],["Matched with",c.matched_with],["Clean price",c.job_value?(c.currency||"GBP")+" "+c.job_value:""],["Our fee",c.fee_due?(c.currency||"GBP")+" "+c.fee_due+", paid "+(c.fee_paid||0):""],["Found us",c.source]]);h+='<div class="bx"><h3>Details</h3>'+bits+(c.notes?'<div class="nt">'+E(c.notes)+'</div>':"")+'</div><div class="row2"><button class="b2 l" data-a="edit">'+I("pencil")+'Edit everything</button></div>'}
 if(x.u)h+='<div class="bx"><h3>App login</h3>Signs in with '+E(x.u.email)+'<button class="b2 x" id="d_off">'+I("lock")+'Stop their app access</button></div>';
 sheet(h);$("sh").dataset.k=x.key;
 if(x.u)twice($("d_off"),"Tap again. Their booked cleans are freed",function(b){busy(b,api("/api/admin/app/remove",{user_id:x.u.id})).then(function(){closeSheet();toast("Their app access has stopped");again()})})}

/* ---------- edit a person ---------- */
/* Sends only what was changed, with the value this screen was showing, so it can't undo a change made in another window
   or the back office. `o` = the person as they were when a form opened. */
var NUMS=["job_value","fee_due","fee_paid","pub"],WHAT={fee_due:"our fee",fee_paid:"the amount paid",notes:"the notes",follow_up:"the reminder",status:"the status"};
function plain(k,v){return NUMS.indexOf(k)>-1?Number(v)||0:String(v==null?"":v).replace(/\r\n/g,"\n")}
function saveC(c,ch,o){var b={};o=o||c;if(c.id){b={id:c.id,was:{}};Object.keys(ch).forEach(function(k){if(plain(k,ch[k])!==plain(k,o[k])){b[k]=ch[k];b.was[k]=c[k]==null?"":c[k]}});if(!Object.keys(b.was).length)return Promise.resolve({ok:true})}else Object.assign(b,ch);
 return api("/api/admin/save",b).then(function(r){if(r.row){Object.assign(c,r.row);build()}if(!r.error)return r;var e=new Error(r.error);
  if(r.error==="gone")e.say="This person has been deleted.";if(r.error==="changed"){var k=r.fields[0],now=String(r.row[k]==null?"":r.row[k]);if(k==="status")now=ST[now]||now;if(k==="notes"&&now.length>120)now="…"+now.slice(-120);e.say="Not saved: "+(WHAT[k]||k.replace(/_/g," "))+" changed somewhere else. Now: "+(now||"empty")+". Save again to use yours."}throw e})}
function editC(c){c=c||{kind:"host",status:"new"};var o=Object.assign({},c);var kitV=c.kind==="cleaner"?(c.kit||c.pd_kit):c.kit;
 function kits(k){return k==="cleaner"?[["","Not asked"],["yes","Has their own kit"],["no","No kit"]]:[["","Not asked"],["host","Host supplies the kit"],["cleaner","Cleaner brings the kit"],["unsure","Not sure"]]}
 var ck=[["","Not asked yet"],["requested","Requested"],["verified","Verified, we hold a record"]];
 function grp(ic,b,t,inner){return'<details><summary><div class="ic">'+I(ic)+'</div><span>'+b+'<small>'+t+'</small></span>'+I("chevron-down")+'</summary><div class="gb1">'+inner+'</div></details>'}
 sheet('<h2>'+(c.id?"Edit "+E(first(c.name)):"Add someone")+'</h2><p class="m">'+(c.id?"Change anything, then save.":"A name is enough to start.")+'</p><div class="q">'+radios("f_kind",c.kind,[["host","Host"],["cleaner","Cleaner"]])+'</div>'+sel("f_status","Status",c.status,Object.keys(ST).map(function(k){return[k,ST[k]]}))+fld("f_name","Name",c.name)+fld("f_phone","Mobile number",c.phone,"tel")+fld("f_email","Email",c.email,"email")+'<div class="duo">'+fld("f_place","Town or postcode",c.place)+fld("f_country","Country",c.country)+'</div><div id="kitbox">'+sel("f_kit","Cleaning kit",kitV,kits(c.kind))+'</div>'+area("f_notes","My notes",c.notes)+fld("f_follow_up","Remind me on",c.follow_up,"date")
 +'<div class="cd pg">'+grp("banknote","Match and money","Who they're with, price, our 10%",fld("f_matched_with","Matched with",c.matched_with)+fld("f_job_value","Clean price (what the host pays the cleaner)",c.job_value||"","number",'inputmode="decimal" step="any"')+'<div class="duo">'+fld("f_fee_due","Our 10% fee",c.fee_due||"","number",'inputmode="decimal" step="any"')+fld("f_fee_paid","Paid so far",c.fee_paid||"","number",'inputmode="decimal" step="any"')+'</div>'+sel("f_currency","Currency",c.currency||"",[["","Not set"],["GBP","GBP £"],["EUR","EUR €"],["USD","USD $"]].concat(c.currency&&["GBP","EUR","USD"].indexOf(c.currency)<0?[[c.currency,c.currency]]:[])))
 +'</div><div class="cd pg">'+grp("clipboard-list","More about them","Business, what they told us, how they found us",fld("f_business","Business name",c.business)+area("f_details","What they told us",c.details,4)+fld("f_source","How they found us",c.source))
 +'</div><div class="cd pg" id="pubbox">'+grp("star","Public profile","Shown on the Teams page once signed up",'<div class="q"><label class="ck"><input type="checkbox" id="f_pub"'+(c.pub?" checked":"")+'><i></i><span>Show them on the Teams page</span></label></div>'+fld("f_pub_area","Area to show (town only)",c.pub_area)+fld("f_pub_exp","Experience, one line",c.pub_exp)+fld("f_photo","Photo link",c.photo)+sel("f_chk_id","ID",c.chk_id,ck)+sel("f_chk_ins","Public liability insurance",c.chk_ins,ck)+sel("f_chk_ref","References",c.chk_ref,ck))
 +'</div><p class="er" id="fe" role="alert"></p><button class="b2 c w" id="fs">Save</button>'+(c.id?'<button class="b2 x" id="fd">'+I("trash-2")+'Delete this person</button>':""),
 function(){var pb=function(){$("pubbox").hidden=val("f_kind")!=="cleaner"};pb();
  document.querySelectorAll('[name=f_kind]').forEach(function(r){r.onchange=function(){$("kitbox").innerHTML=sel("f_kit","Cleaning kit","",kits(r.value));pb()}});
  $("f_job_value").oninput=function(){var v=Number(this.value)||0;$("f_fee_due").value=v?Math.round(v*10)/100:""};
  $("fs").onclick=function(){var b={kind:val("f_kind")};["kit","status","name","business","email","phone","place","country","matched_with","follow_up","currency","job_value","fee_due","fee_paid","details","notes","source","pub_area","pub_exp","photo","chk_id","chk_ins","chk_ref"].forEach(function(k){b[k]=$("f_"+k).value});b.pub=$("f_pub").checked?1:0;if(!b.name.trim()){$("fe").textContent="Add a name first.";return}busy(this,saveC(c,b,o).catch(function(e){if(e.say)$("fe").textContent=e.say;throw e})).then(function(){closeSheet();toast("Saved");again()})};
  if(c.id)twice($("fd"),"Tap again to delete for good",function(b){busy(b,api("/api/admin/delete",{id:c.id})).then(function(){closeSheet();toast("Deleted");again()})})})}
/* Deleting takes two taps. */
function twice(b,label,fn){var old=b.innerHTML,t;b.onclick=function(){if(t){clearTimeout(t);t=0;fn(b);return}b.textContent=label;b.classList.add("ar");t=setTimeout(function(){t=0;b.innerHTML=old;b.classList.remove("ar")},4000)}}

/* ---------- match ---------- */
function lacks(x){var o=[],p=x.p;if(M.dbs&&p.dbs!=="yes")o.push(p.dbs==="applying"?"DBS still on its way":p.dbs==="no"?"No DBS certificate":"DBS not asked yet");if(M.kit==="cleaner"&&x.kit!=="yes")o.push(x.kit==="no"?"No cleaning kit":"Kit not asked yet");
 if(M.need.length){if(!x.sk)o.push("Airbnb skills not asked yet");else M.need.forEach(function(k){if(x.sk.indexOf(k)<0)o.push("Doesn't tick: "+SK[k][1])})}return o}
function mCard(x,why){var t=matchText(x),l=lacks(x),asked=M.dbs||M.kit==="cleaner"||M.need.length;
 return'<div class="cd p"><button class="top" data-a="open" data-k="'+x.key+'">'+ini(x)+'<div class="bd"><b>'+E(x.name)+'</b><span>'+E([where(x),x.p.drives==="yes"?"drives":x.p.drives==="no"?"no car":""].filter(Boolean).join(", "))+'</span></div>'+pill(x)+'</button><div class="tg">'+tags(x)+'</div>'
 +(why?'<div class="mis bad">'+I("calendar-off")+'<span>'+E(why)+'</span></div>':"")+(l.length?'<div class="mis bad">'+I("triangle-alert")+'<span>'+l.map(E).join("<br>")+'</span></div>':asked?'<div class="mis ok">'+I("check")+'<span>Has everything this job needs</span></div>':"")
 +(M.job&&x.u?'<div class="ac"><button class="b2 c" data-a="offer" data-id="'+x.u.id+'">'+I("smartphone")+'Offer it in the app</button></div>':"")
 +'<div class="ac">'+(talk(x,t)||'<span class="b2 l">No number or email</span>')+(x.phone?'<a class="sq" aria-label="Call" href="tel:'+E(String(x.phone).replace(/[^0-9+]/g,""))+'">'+I("phone")+'</a><a class="sq" aria-label="Text message" href="sms:'+E(String(x.phone).replace(/[^0-9+]/g,""))+'?&body='+encodeURIComponent(t)+'">'+I("smartphone")+'</a>':"")+(x.phone&&x.email?'<a class="sq" aria-label="Email" href="'+E(mailto(x,t))+'">'+I("mail")+'</a>':"")+'</div></div>'}
function mList(){var a=low(M.area),all=cleaners().filter(function(x){return!a||low([x.place,x.p.area].join(" ")).indexOf(a)>-1}),g={y:[],u:[],n:[],l:[]};
 all.forEach(function(x){var w=clash(x,M.day,M.slot,M.job&&M.job.id);if(!M.day&&M.slot){w=!hasDays(x)?"unknown":WEEK.some(function(d){return(x.avail[d]||[]).indexOf(M.slot)>-1})?"":"Doesn't work "+M.slot+"s"}(x.status==="lost"?g.l:w===""?g.y:w==="unknown"?g.u:g.n).push([x,w==="unknown"?"":w])});
 var s=function(l){return l.slice().sort(function(p,q){return lacks(p[0]).length-lacks(q[0]).length||(num(p[0].p.rate1||p[0].p.rate)||999)-(num(q[0].p.rate1||q[0].p.rate)||999)}).map(function(z){return mCard(z[0],z[1])}).join("")},when=M.day?fmt(M.day):M.slot?M.slot+"s":"";
 return(g.y.length?'<h2 class="h2">'+(when?"Free "+E(when):"Cleaners")+'<small>'+g.y.length+'</small></h2>'+s(g.y):empty("users-round",when?"Nobody is free "+E(when):"Nobody here yet",when?"Try another day, or ask the ones below.":"Clear the area to see everyone."))
 +(g.u.length?'<h2 class="h2">Haven\'t said their days<small>'+g.u.length+'</small></h2>'+s(g.u):"")+(g.n.length?'<h2 class="h2">Not free<small>'+g.n.length+'</small></h2>'+s(g.n):"")+(g.l.length?'<h2 class="h2">Not going ahead<small>'+g.l.length+'</small></h2>'+s(g.l):"")}
function needTxt(){var n=[];if(M.area)n.push(M.area);if(M.kit)n.push(M.kit==="host"?"host supplies kit":"cleaner brings kit");if(M.dbs)n.push("DBS");if(M.need.length)n.push(M.need.length+(M.need.length===1?" skill":" skills"));return n.join(", ")||"Area, kit, DBS, skills"}
function vMatch(){var days='<button data-a="mday" data-d="" class="'+(M.day?"":"on")+'">Any<br>day</button>';for(var i=0;i<14||(M.day&&plus(i-1)<M.day&&i<120);i++){var d=plus(i);if(i>=14&&d!==M.day)continue;days+='<button data-a="mday" data-d="'+d+'" class="'+(M.day===d?"on":"")+'">'+(i?DN[dow(d)]:"Today")+'<b>'+D8(d).getDate()+'</b></button>'}
 return head("Match","Pick a day. The best fit comes first.")+wrap((M.job?'<div class="jb">'+I("calendar-check")+'<div><b>'+E(M.job.pname)+'</b>'+E(fmt(M.job.date)+(M.job.next_checkin==="same day"?", same-day guests":""))+'</div><button data-a="nojob" aria-label="Stop matching this clean">'+I("x")+'</button></div>':"")
 +'<div class="fl d">'+days+'</div><div class="fl s">'+radios("m_slot",M.slot,[["","Any time"],["morning","Morning"],["afternoon","Afternoon"],["evening","Evening"]],"sm","mslot")+'</div><div class="cd tun">'
 +'<details id="dn"'+(M.o1?" open":"")+'><summary>'+I("sliders")+'<span>What does the job need?<small id="nt">'+E(needTxt())+'</small></span>'+I("chevron-down")+'</summary><div class="op"><div class="q"><label class="l" for="ma">Area</label><input id="ma" placeholder="Like RG21 or Hook" value="'+E(M.area)+'" autocomplete="off"></div><fieldset class="q"><legend>Cleaning kit</legend>'+radios("m_kit",M.kit,[["","Doesn't matter"],["host","Host supplies it"],["cleaner","Cleaner brings it"]],"sm","mkit")+'</fieldset><div class="q"><label class="ck"><input type="checkbox" data-c="mdbs"'+(M.dbs?" checked":"")+'><i></i><span>Needs a DBS certificate</span></label></div><fieldset class="q"><legend>Airbnb skills</legend><div class="chs sm">'+Object.keys(SK).map(function(k){return'<label class="ch"><input type="checkbox" data-c="mneed" value="'+k+'"'+(M.need.indexOf(k)>-1?" checked":"")+'><span>'+E(SK[k][0])+'</span></label>'}).join("")+'</div></fieldset></div></details>'
 +'<details id="dm"'+(M.o2?" open":"")+'><summary>'+I("message-circle")+'<span>The message they get<small id="mt">'+({offer:"Offer the clean",profile:"Finish your profile",welcome:"Welcome"}[M.tpl])+'</small></span>'+I("chevron-down")+'</summary><div class="op"><div class="q">'+radios("m_tpl",M.tpl,[["offer","Offer the clean"],["profile","Finish your profile"],["welcome","Welcome"]],"sm","mtpl")+'</div><div class="q"><label class="l" for="mx">Job details <span class="o">(or leave it, we use the day and area)</span></label><input id="mx" value="'+E(M.txt)+'" placeholder="on Sat 2 Jan in RG21"></div><div class="msg" id="mp"></div></div></details></div><div id="ml">'+mList()+'</div>')}
function mPrev(){if($("mp"))$("mp").textContent=matchText({name:"Maria"})}
function reMatch(){$("ml").innerHTML=mList();$("nt").textContent=needTxt();$("mt").textContent={offer:"Offer the clean",profile:"Finish your profile",welcome:"Welcome"}[M.tpl];mPrev()}

/* ---------- jobs ---------- */
function job(id){return DATA.app.jobs.filter(function(j){return j.id===Number(id)})[0]||CL[id]}
function jCard(j){var x=byUser(j.team_id),T=today(),open=j.date>=T;
 return'<div class="cd p"><button class="top" data-a="job" data-k="'+j.id+'">'+dbadge(j.date)+'<div class="bd"><b>'+E(j.pname)+'</b><span>'+E([j.city,"host "+(j.hname||j.hemail||"unknown")].filter(Boolean).join(", "))+'</span><span>'+E(cap(near(j.date)))+', out by '+E(j.checkout_time||"11:00")+'</span></div></button><div class="pls"><span class="pill '+j.status+'">'+(x&&j.status==="offered"?"Waiting for "+E(first(x.name)):x&&(j.status==="accepted"||j.status==="done")?E(first(x.name))+(j.status==="done"?" did it":" confirmed"):JS[j.status]||j.status)+'</span>'+(j.next_checkin==="same day"?'<span class="pill sd">Same-day guests</span>':"")+(j.price!=null&&j.price!==""?'<span class="pill">£'+E(j.price)+'</span>':"")+'</div>'
 +(open&&j.status==="requested"?'<div class="ac"><button class="b2 c" data-a="jobmatch" data-id="'+j.id+'">Find a cleaner'+I("arrow-right")+'</button></div>':"")+(j.team_id&&isOff(x||{},j.date)&&open?'<div class="mis bad">'+I("calendar-off")+'<span>'+E(first(x.name))+' marked this day off</span></div>':"")+'</div>'}
var JT="next",PAST=null;
function vJobs(){var J=DATA.app.jobs,T=today(),g=[["Needs a cleaner",function(j){return j.status==="requested"&&j.date>=T}],["Waiting for an answer",function(j){return j.status==="offered"&&j.date>=T}],["Confirmed",function(j){return j.status==="accepted"&&j.date>=T}],["Past, never finished off",function(j){return j.date<T&&j.status!=="done"&&j.status!=="cancelled"}],["Cancelled",function(j){return j.status==="cancelled"&&j.date>=T}]],live=J.filter(function(j){return j.date>=T&&j.status!=="cancelled"}).length,
 top='<div class="fl">'+[["next","Coming up",live],["past","Past",""],["places","Places",DATA.app.props.length]].map(function(t){return'<button data-a="jt" data-f="'+t[0]+'" class="'+(JT===t[0]?"on":"")+'" aria-pressed="'+(JT===t[0])+'">'+t[1]+(t[2]===""?"":'<small>'+t[2]+'</small>')+'</button>'}).join("")+'</div>',body;
 if(JT==="past"){if(!PAST)loadPast();body=PAST&&PAST.rows?PAST.rows.length?byMonth(PAST.rows,cRow)+(PAST.more?'<button class="b2 l w" data-a="older">Show older cleans</button>':""):empty("calendar-days","No past cleans yet","Every clean stays here after its day, for good."):'<p class="sub">Loading...</p>'}
 else if(JT==="places")body=DATA.app.props.length?DATA.app.props.map(plRow).join(""):empty("house","No places yet","When a host adds a property, it shows here with its address, door notes and calendar.");
 else body='<div class="ac" style="margin:0 0 16px"><button class="b2 l" data-a="sync">'+I("refresh-cw")+'Check calendars</button><button class="b2 l" data-a="adduser">'+I("user-plus")+'Add to app</button></div>'+(g.some(function(k){return J.some(k[1])})?g.map(function(k){var l=J.filter(k[1]);return l.length?'<h2 class="h2">'+k[0]+'<small>'+l.length+'</small></h2>'+l.map(jCard).join(""):""}).join(""):empty("calendar-days","No cleans coming up","When a host adds a property and its calendar, every checkout shows up here."));
 return head("Jobs","Every clean and every place.")+wrap(top+body)}
function cleans(q){return api("/api/admin/app/cleans?"+q).then(function(r){r.cleans.forEach(function(j){if(!job(j.id))CL[j.id]=j});return r})}
function loadPast(){var o=PAST&&PAST.rows||[],z=o[o.length-1];PAST=PAST||{};return cleans("until="+today()+(z?"&before="+z.date+"."+z.id:"")).then(function(r){PAST={rows:o.concat(r.cleans),more:r.more};if(view==="jobs"&&JT==="past")render()}).catch(function(e){PAST=null;oops(e)})}
function byMonth(l,f){var h="",k="";l.forEach(function(x){var m=String(x.date||x.at).slice(0,7);if(m!==k){k=m;h+='<h2 class="h2">'+D8(m+"-01").toLocaleDateString("en-GB",{month:"long",year:"numeric"})+'</h2>'}h+=f(x)});return h}

/* ---------- places ---------- */
function place(id){return DATA.app.props.filter(function(p){return p.id===Number(id)})[0]}
function town(p){return[p.city,p.country&&!/^(uk|united kingdom)$/i.test(p.country)?p.country:""].filter(Boolean).join(", ")}
function nextAt(k,id){return DATA.app.jobs.filter(function(j){return j[k]===id&&j.date>=today()&&j.status!=="cancelled"&&j.status!=="done"})[0]}
function rowF(act,k,ic,b,t,end){return'<button class="rw f" data-a="'+act+'" data-k="'+E(k)+'">'+ic+'<div><b>'+E(b)+'</b><span>'+E(t)+'</span></div>'+(end||"")+'</button>'}
function icn(n,c){return'<div class="ic '+(c||"")+'">'+I(n)+'</div>'}
function plRow(p){var h=byUser(p.user_id),n=nextAt("property_id",p.id);return rowF("place",p.id,icn("house"),p.name,[town(p),h?"host "+h.name:"",n?"next clean "+near(n.date):"no clean booked"].filter(Boolean).join(", "))}
function cRow(j){var x=byUser(j.team_id),who=j.tname||(x&&x.name)||"";return rowF("job",j.id,dbadge(j.date),j.pname,[j.city,who&&(j.status==="done"||j.status==="accepted")?first(who):"",j.price!=null&&j.price!==""?gbp(j.price):""].filter(Boolean).join(", "),'<span class="pill '+j.status+'">'+(j.status==="done"?"Done":j.status==="cancelled"?"Cancelled":j.status==="accepted"?"Confirmed":j.status==="offered"?"Offered":j.date<today()?"No cleaner":"To fill")+'</span>')}
function mapUrl(l){return"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(l.filter(Boolean).join(", "))}
/* The cleans box on a place or a person fills in after the sheet opens. */
function cleansBox(q){return'<div class="bx" id="cb" data-q="'+q+'"><h3>Cleans</h3><p class="wl" style="margin:0">Loading...</p></div>'}
function fillCleans(more){var b=$("cb");if(!b)return;var q=b.dataset.q,l=more||[],z=l[l.length-1];cleans(q+(z?"&before="+z.date+"."+z.id:"")).then(function(r){if($("cb")!==b)return;l=l.concat(r.cleans);var T=today(),up=l.filter(function(j){return j.date>=T}).reverse(),old=l.filter(function(j){return j.date<T});
  b.innerHTML='<h3>Cleans</h3>'+(l.length?(up.length?'<p class="k3">Coming up</p>'+up.map(cRow).join(""):"")+(old.length?'<p class="k3">Past</p>'+old.map(cRow).join(""):"")+(r.more?'<button class="b2 l w" id="cbm">Show older</button>':""):"None yet.");if($("cbm"))$("cbm").onclick=function(){this.disabled=true;fillCleans(l)}}).catch(function(){if($("cb")===b)b.innerHTML='<h3>Cleans</h3>Couldn\'t load these. Check your signal and open this again.'})}
function placeSheet(p){var h=byUser(p.user_id),ad=[p.address,p.city,p.country].filter(Boolean).join(", "),ok=/^OK/.test(p.sync_note||"");
 sheet('<h2>'+E(p.name)+'</h2><p class="m">'+E(ad||"No address yet")+'</p>'+(ad?'<a class="b2 l w" target="_blank" rel="noopener" href="'+E(mapUrl([p.address,p.city,p.country]))+'">'+I("map-pin")+'Open in Maps</a>':"")
 +'<div class="bx"><h3>Door code, parking and notes</h3>'+(p.notes?'<div class="nt" style="margin-top:0">'+E(p.notes)+'</div><p class="wl">Cleaners only see this once they accept.</p>':"The host hasn't written any yet.")+'</div>'
 +'<div class="bx">'+kv([["Guests out by",p.checkout_time||"11:00"],["Calendar",!p.cal?"No link yet":ok?"Linked and working":p.sync_note||"Linked, not checked yet"],["Last checked",p.last_sync?ago(p.last_sync):""]])+'</div>'
 +(h?'<h3 class="h3s">Host</h3>'+pRow(h):"")+cleansBox("place="+p.id),function(){fillCleans()})}

/* ---------- find anything ---------- */
var CL={},FQ="",fN=0,fT=0;
function strs(o){return Object.keys(o||{}).map(function(k){return typeof o[k]==="string"?o[k]:""})}
function owes(x){return x.c?Math.max(0,Math.round(((x.c.fee_due||0)-(x.c.fee_paid||0))*100)/100):0}
function cur1(c,n){var s=pnd(Math.abs(n)),k=c&&c.currency;s=k==="EUR"?s.replace("£","€"):k==="USD"?s.replace("£","$"):k&&k!=="GBP"?s.replace("£",k+" "):s;return(n<0?"-":"")+s}
function pHay(x){var o=owes(x);return CC.hay(strs(x.c).concat(strs(x.p),[x.name,x.email,x.phone,digits(x.phone).replace(/^44/,""),x.place,x.country,x.kind,ST[x.status],x.kind==="cleaner"&&x.sk?x.sk.map(function(k){return SK[k]?SK[k].join(" "):""}).join(" "):"",o?"owes unpaid "+o:x.c&&x.c.fee_paid?"paid "+x.c.fee_paid:""]))}
function plHay(p){var h=byUser(p.user_id);return CC.hay([p.name,p.address,p.city,p.country,p.notes,h?h.name+" "+h.email:""])}
function pRow(x){var o=owes(x);return rowF("open",x.key,ini(x),x.name,[x.kind==="host"?"Host":"Cleaner",where(x),x.phone].filter(Boolean).join(", "),o?'<span class="pill sd">Owes '+E(cur1(x.c,o))+'</span>':"")}
function sec(t,l,f){return l.length?'<h3 class="h3s">'+t+(l.length>8?'<small>first 8 of '+l.length+'</small>':"")+'</h3>'+l.slice(0,8).map(f).join(""):""}
function findUI(){sheet('<h2>Find anything</h2><div class="sr" style="margin-top:14px"><label class="vh" for="fq">Find anything</label>'+I("search")+'<input id="fq" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Name, place, phone, date..." value="'+E(FQ)+'"></div><div id="fr" aria-live="polite"></div>',function(s){s.classList.add("tall");var i=$("fq");i.oninput=function(){FQ=i.value;finds()};finds();i.focus();i.select()})}
function finds(){var ws=CC.words(FQ),n=++fN,b=$("fr");clearTimeout(fT);
 if(!ws.length){b.innerHTML='<div class="mn">'+rowBtn("money","banknote","Who owes us","Fees to come in, and what's been paid")+rowBtn("past","calendar-check","Past cleans","Every clean, month by month")+rowBtn("places","house","Places","Addresses, door codes and calendars")+rowBtn("ppl","users-round","People","Hosts and cleaners")+'</div>';return}
 var pp=PP.filter(function(x){return CC.hit(pHay(x),ws)}),pl=DATA.app.props.filter(function(p){return CC.hit(plHay(p),ws)}),h=sec("People",pp,pRow)+sec("Places",pl,plRow);
 b.innerHTML=h+'<div id="fc"><p class="wl">Looking through the cleans...</p></div>';
 fT=setTimeout(function(){cleans("q="+encodeURIComponent(ws.join(" "))).then(function(r){if(n!==fN||!$("fc"))return;var T=today(),l=r.cleans,up=l.filter(function(j){return j.date>=T}).reverse(),old=l.filter(function(j){return j.date<T});
   $("fc").innerHTML=sec("Cleans coming up",up,cRow)+sec("Past cleans",old,cRow)||(h?"":empty("search","Nothing found","Try fewer letters, a town, a phone number or a date like 2 Jan."))}).catch(function(e){if(n===fN&&$("fc")){if(e.message==="login")oops(e);else $("fc").innerHTML='<p class="wl">Couldn\'t look through the cleans. Check your signal.</p>'}})},220)}

/* ---------- money ---------- */
function conOf(id){return PP.filter(function(x){return x.c&&x.c.id===id})[0]}
function mRow(m){var x=conOf(m.contact_id),inn=m.kind==="paid";return rowF(x?"open":"none",x?x.key:"",icn(inn?"check":"send",inn?"gn":""),x?x.name:"Someone deleted",(inn?m.amount<0?"Payment taken off":"Paid":m.amount<0?"Fee taken off":"Fee added")+", "+fmt(m.at.slice(0,10)),'<strong class="amt'+(inn?" in":"")+'">'+E(cur1(x&&x.c,m.amount))+'</strong>')}
function came(from){return DATA.app.money.reduce(function(t,m){var x=conOf(m.contact_id),k=x&&x.c.currency;return m.kind==="paid"&&m.at.slice(0,10)>=from&&(!k||k==="GBP")?t+m.amount:t},0)}
function toBill(){return DATA.app.jobs.filter(function(j){var h=j.status==="done"&&hostOf(j);return h&&String(h.c.notes||"").indexOf(invNo(j)+" invoiced")<0})}
function chase(x){return"Hi "+first(x.name)+", it's Adrian from Changeover Crew. Our fee of "+cur1(x.c,owes(x))+" is still to pay. Could you send it over when you get a minute? Thank you."}
var BA=false;
function vMoney(){var o=PP.filter(owes).sort(function(a,b){return owes(b)-owes(a)}),T=today(),y=Number(T.slice(0,4))-(T.slice(5)<"04-06"?1:0),bill=toBill(),L=DATA.app.money;
 return head("Money","Who owes us, and what's come in.")+wrap('<div class="st4 m3"><button data-a="none" class="w"><b>'+E(owed())+'</b>owed to us now</button><button data-a="none"><b>'+E(pnd(came(T.slice(0,8)+"01")))+'</b>came in this month</button><button data-a="none"><b>'+E(pnd(came(y+"-04-06")))+'</b>since 6 April</button></div>'
 +'<h2 class="h2">Owes us<small>'+(o.length||"")+'</small></h2>'+(o.length?o.map(function(x){var paid=x.c.fee_paid||0;return'<div class="cd p"><button class="top" data-a="open" data-k="'+x.key+'">'+ini(x)+'<div class="bd"><b>'+E(x.name)+'</b><span>'+(paid?"Paid "+E(cur1(x.c,paid))+" of "+E(cur1(x.c,x.c.fee_due)):"Nothing paid yet")+'</span></div><strong class="amt">'+E(cur1(x.c,owes(x)))+'</strong></button><div class="ac"><button class="b2 g" data-a="paid" data-k="'+x.key+'">'+I("check")+'They paid</button>'+talk(x,chase(x),"Remind")+'</div></div>'}).join(""):empty("check","Nobody owes us anything","When you add a fee or make an invoice, it shows here until it's paid."))
 +(bill.length?'<h2 class="h2">Done, not invoiced yet<small>'+bill.length+'</small></h2>'+bill.slice(0,BA?999:4).map(function(j){return'<div class="cd p">'+cRow(j).replace('class="rw f"','class="rw f in"')+'<div class="ac"><button class="b2 c" data-a="inv" data-id="'+j.id+'">'+I("banknote")+'Make the invoice</button></div></div>'}).join("")+(bill.length>4&&!BA?'<button class="b2 l w" data-a="bills">Show all '+bill.length+'</button>':""):"")
 +(L.length?byMonth(L,mRow):""))}
function paidSheet(x){var o=owes(x);sheet('<h2>'+E(first(x.name))+' paid us</h2><p class="m">Check it\'s in the bank first. They owe '+E(cur1(x.c,o))+'.</p>'+fld("py","How much came in?",o%1?o.toFixed(2):o,"text",'inputmode="decimal" autocomplete="off"')+'<p class="er" id="pe" role="alert"></p><button class="b2 g w" id="ps">'+I("check")+'Save payment</button>',function(){$("ps").onclick=function(){var v=Number($("py").value.replace(/[£€$,\s]/g,""));if(!(v>0)){$("pe").textContent="Type the amount, like 7.";return}if(v>o+.001){$("pe").textContent="That's more than the "+cur1(x.c,o)+" they owe.";return}
  busy(this,saveC(x.c,{fee_paid:Math.round(((x.c.fee_paid||0)+v)*100)/100}).catch(function(e){if(e.say)$("pe").textContent=e.say;throw e})).then(function(){closeSheet();toast(v+.001>=o?"All paid. Nice one.":"Saved. "+cur1(x.c,o-v)+" still to come.");again()})}})}
function jobSheet(j){var x=byUser(j.team_id),live=j.status!=="done"&&j.status!=="cancelled",teams=PP.filter(function(y){return y.u&&y.u.role==="team"}),rate=x&&num(x.p.rate1||x.p.rate);
 sheet('<h2>'+E(j.pname)+'</h2><p class="m">'+E(fmt(j.date))+', guests out by '+E(j.checkout_time||"11:00")+'</p><div class="bx">'+kv([["Status",JS[j.status]||j.status],["Address",[j.address,j.city].filter(Boolean).join(", ")],["Next guests",j.next_checkin==="same day"?"Same day":/^\d{4}-/.test(j.next_checkin||"")?fmt(j.next_checkin):j.next_checkin]])+(j.notes?'<div class="nt">'+E(j.notes)+'</div>':"")+'</div>'
 +(place(j.property_id)?plRow(place(j.property_id)):"")+(byUser(j.host_id)?pRow(byUser(j.host_id)):"")+(!live&&x?pRow(x):"")
 +(live?'<div class="bx"><h3>Who cleans it?</h3>'+(teams.length?'<div class="chs col pk">'+[{u:{id:""},name:"Nobody yet"}].concat(teams).map(function(y){var w=y.key?clash(y,j.date,"",j.id):"";return'<label class="ch"><input type="radio" name="j_t" value="'+y.u.id+'"'+(String(j.team_id||"")===String(y.u.id)?" checked":"")+'><span>'+E(y.name)+(y.key?w==="unknown"?'<small>no days given</small>':w?'<small>'+(isOff(y,j.date)?"day off":booked(y,j.date,j.id)?"already booked":"not a usual day")+'</small>':'<small class="k">free</small>':"")+'</span></label>'}).join("")+'</div><p class="wl">They get an alert, and accept or decline in the app.</p><button class="b2 c w" id="js" style="margin-top:14px">Save</button>':'No cleaner has the app yet.')+'<button class="b2 l w" style="margin-top:10px" data-a="jobmatch" data-id="'+j.id+'">See who fits best</button></div>':"")
 +(j.team_id?'<div class="bx"><h3>What '+E(first(x&&x.name))+' earns</h3><div class="ac" style="margin:0"><div class="pin" style="flex:1"><label class="vh" for="jp">Price in pounds</label><input id="jp" inputmode="decimal" value="'+(j.price==null?"":E(j.price))+'" placeholder="'+(rate||"")+'"></div><button class="b2" id="jps">Save price</button></div><p class="wl">Their price, not our fee. It shows in their earnings.</p></div><div class="bx"><h3>Invoice</h3>'+(j.status!=="cancelled"?'<button class="b2 c w" data-a="inv" data-id="'+j.id+'">'+I("banknote")+'Make the invoice</button><p class="wl">Send it once the host says yes. If you can, get the cleaner to confirm their price first.</p>':'<p class="wl" style="margin:0">This clean was cancelled. If the host paid, refund our fee or move it to their next clean.</p>')+'</div>':""),
 function(){if($("js"))$("js").onclick=function(){var v=val("j_t");if(String(j.team_id||"")===v){closeSheet();return}busy(this,assign(j,v))};
  if($("jps"))$("jps").onclick=function(){busy(this,setPrice(j.id,$("jp").value)).then(function(ok){if(ok){closeSheet();again()}})}})}
function assign(j,t){return api("/api/admin/app/assign",{job_id:j.id,team_id:t?Number(t):null}).then(function(r){if(r.error){closeSheet();toast(r.error);return again()}var x=t&&byUser(Number(t));closeSheet();toast(r.warning?"Offered, but they marked that day off":t?"Offered to "+first(x&&x.name):"Taken off the cleaner");return again()})}
function setPrice(id,v){v=String(v).replace(/[£,\s]/g,"");if(v&&!(Number(v)>=0&&Number(v)<1e4)){toast("Just the number, like 45");return Promise.resolve(false)}return api("/api/admin/app/price",{job_id:id,price:v}).then(function(r){if(!r.ok)throw new Error("price");toast("Price saved");return true})}
function addUser(){sheet('<h2>Add to the app</h2><p class="m">They sign in at changeovercrew.co.uk/app with this email.</p><div class="q">'+radios("u_r","team",[["team","Cleaner"],["host","Host"]])+'</div>'+fld("u_n","Name","")+fld("u_e","Email","","email",'inputmode="email" autocomplete="off"')+sel("u_l","Language","en",[["en","English"],["ro","Romanian"],["it","Italian"]])+'<p class="er" id="ue" role="alert"></p><button class="b2 c w" id="us">Add them</button>',function(){$("us").onclick=function(){busy(this,api("/api/admin/app/user",{email:$("u_e").value,name:$("u_n").value,role:val("u_r"),lang:$("u_l").value})).then(function(r){if(r.error){$("ue").textContent=r.error+".";return}closeSheet();toast("Added");again()})}})}

/* ---------- crew ---------- */
function vCrew(){var n=DATA.app.users.filter(function(u){return u.role==="team"}).length,C=DATA.crew,rl=cleaners().filter(function(x){return x.c&&x.status!=="lost"});
 return head("Crew","Talk to every cleaner at once, and see what they say.")+wrap('<div class="cd"><h3 style="margin-bottom:16px">Post to the cleaners</h3><div class="q">'+radios("c_k","notice",[["notice","Notice"],["cover","Cover"],["thanks","Thanks"]],"sm")+'<p class="wl" id="ch">Shows on their home screen.</p></div>'+fld("c_t","Headline","","text",'placeholder="Free 27 Dec to 4 Jan?" maxlength="120"')+area("c_b","Message","",3)+'<p class="er" id="ce" role="alert"></p><button class="b2 c w" data-a="post">'+I("send")+(n?"Post and buzz "+(n===1?"1 phone":n+" phones"):"Post it")+'</button>'+(n?"":'<p class="wl">Nobody has the app yet, so this waits on the board for them.</p>')+'</div>'
 +'<h2 class="h2">Messages from cleaners<small>'+(openMsgs().length||"")+'</small></h2>'+(C.msgs.length?C.msgs.map(function(m){var x=PP.filter(function(y){return y.u&&low(y.u.email)===low(m.email)})[0]||{name:m.name||m.email,email:m.email,phone:"",kind:"cleaner"},dn=HM.indexOf(m.id)>-1;return'<div class="cd p"><div class="top" style="cursor:default">'+ini(x)+'<div class="bd"><b>'+E(x.name)+'</b><span>'+E(ago(m.at))+'</span></div>'+(dn?'<span class="st won">Done</span>':"")+'</div><div class="msg">'+E(m.body)+'</div>'+(dn?"":'<div class="ac">'+talk(x,"Hi "+first(x.name)+", ","Reply")+'<button class="b2 l" data-a="msgdone" data-id="'+m.id+'">'+I("check")+'Done</button></div>')+'</div>'}).join(""):empty("message-circle","No messages yet","When a cleaner taps Message Adrian, it lands here."))
 +'<h2 class="h2">Posted</h2>'+(C.notices.length?C.notices.map(function(o){return'<div class="cd p"><div class="top" style="cursor:default"><div class="ic '+(o.kind==="thanks"?"gn":o.kind==="cover"?"am":"")+'">'+I(o.kind==="thanks"?"heart":o.kind==="cover"?"calendar-days":"megaphone")+'</div><div class="bd"><b>'+E(o.title)+'</b><span>'+KIND[o.kind]+", "+E(ago(o.at))+'</span></div></div>'+(o.body?'<div class="nt">'+E(o.body)+'</div>':"")+(o.kind==="cover"?'<div class="rs"><div class="y">'+I("check")+'<span><b>Free:</b> '+(o.yes.length?E(o.yes.join(", ")):"nobody yet")+'</span></div><div class="n">'+I("x")+'<span><b>Not free:</b> '+(o.no.length?E(o.no.join(", ")):"nobody yet")+'</span></div></div>':"")+'</div>'}).join(""):empty("megaphone","Nothing posted yet","Your first post shows on every cleaner's home screen."))
 +(rl.length?'<h2 class="h2">Cleaners\' prices</h2><p class="sub">Type in an hourly rate when they tell you, then tap the tick.</p><div class="cd p" style="padding-top:4px;padding-bottom:4px">'+rl.map(function(x){var h=hourly(x);return'<div class="prc"><div><b>'+E(x.name)+'</b><small>'+E(beds(x.p)||"1 and 2 bed: not given yet")+'</small><small>'+(h?E(h)+" an hour":'<span class="due">Hourly: not given yet</span>')+'</small></div>'+hrBox(x,"hr_"+x.key)+'</div>'}).join("")+'</div>':"")
 +(C.jobs.length?'<h2 class="h2">What cleaners earn</h2><p class="sub">Their price per clean, not our fee. It feeds their earnings.</p><div class="cd p" style="padding-top:4px;padding-bottom:4px">'+C.jobs.map(function(j){return'<div class="prc"><div><b>'+E(j.pname)+'</b><small>'+E((j.tname||j.temail)+", "+fmt(j.date))+'</small></div><div class="pin"><label class="vh" for="pr'+j.id+'">Price for '+E(j.pname)+'</label><input id="pr'+j.id+'" inputmode="decimal" value="'+(j.price==null?"":E(j.price))+'"></div><button class="sq" data-a="price" data-id="'+j.id+'" aria-label="Save price">'+I("check")+'</button></div>'}).join("")+'</div>':""))}

/* ---------- ledger ---------- */
function lcls(s){return{Done:"won",Doing:"matched","Waiting on Ade":"new","Said no":"lost"}[s]||"wait"}
function vLedger(){if(!LED){api("/api/admin/ledger").then(function(r){LED=r;if(view==="ledger")render()}).catch(oops);return head("Ledger","Every idea and decision.")+wrap('<p class="sub" style="margin-top:0">Loading...</p>')}
 var rows=LED.rows.filter(function(x){return LF==="all"||x.status===LF}),by={};rows.forEach(function(x){var k=(x.date||"").slice(0,7);(by[k]=by[k]||[]).push(x)});
 return head("Ledger","Every idea and decision. Tap one to change it.")+wrap('<div class="fl">'+[["all","All"]].concat(LED.statuses.map(function(s){return[s,s==="Waiting on Ade"?"Waiting on you":s]})).map(function(s){var n=s[0]==="all"?LED.rows.length:LED.rows.filter(function(x){return x.status===s[0]}).length;return'<button data-a="lf" data-f="'+E(s[0])+'" class="'+(LF===s[0]?"on":"")+'">'+E(s[1])+'<small>'+n+'</small></button>'}).join("")+'</div>'
 +(rows.length?Object.keys(by).sort().reverse().map(function(k){return'<h2 class="h2">'+(k?D8(k+"-01").toLocaleDateString("en-GB",{month:"long",year:"numeric"}):"No date")+'</h2>'+by[k].map(function(x){return'<div class="cd p"><button class="top" data-a="led" data-id="'+x.id+'"><div class="bd"><b style="font-size:19px">'+E(x.item)+'</b><span>'+E(fmt(x.date))+(x.note?". "+E(x.note):"")+'</span><span style="margin-top:10px"><span class="st '+lcls(x.status)+'" style="display:inline-block">'+E(x.status==="Waiting on Ade"?"Waiting on you":x.status)+'</span></span></div></button></div>'}).join("")}).join(""):empty("notebook","Nothing here","Tap the plus at the top to add a line.")))}
function editL(r){r=r||{status:"Doing",date:today()};sheet('<h2>'+(r.id?"Change this line":"New line")+'</h2><p class="m"></p>'+area("l_i","What",r.item,2)+'<fieldset class="q"><legend>Status</legend>'+radios("l_s",r.status,LED.statuses.map(function(s){return[s,s==="Waiting on Ade"?"Waiting on you":s]}),"sm")+'</fieldset>'+area("l_n","Note",r.note,3)+fld("l_d","Date",r.date,"date")+'<p class="er" id="le" role="alert"></p><button class="b2 c w" id="ls">Save</button>'+(r.id?'<button class="b2 x" id="ld">'+I("trash-2")+'Delete this line</button>':""),function(){var done=function(m){LED=null;closeSheet();toast(m);render()};
 $("ls").onclick=function(){if(!$("l_i").value.trim()){$("le").textContent="Add a few words first.";return}busy(this,api("/api/admin/ledger/save",{id:r.id,item:$("l_i").value,status:val("l_s"),date:$("l_d").value,note:$("l_n").value})).then(function(){done("Saved")})};
 if(r.id)twice($("ld"),"Tap again to delete",function(b){busy(b,api("/api/admin/ledger/delete",{id:r.id})).then(function(){done("Deleted")})})})}

/* ---------- menu ---------- */
function menu(){sheet('<h2>More</h2><div class="mn">'+rowBtn("quote","banknote","Quick quote","Price a clean and send it")+rowBtn("money","wallet","Money","Who owes us, and what's come in")+rowBtn("places","house","Places","Addresses, door codes and calendars")+rowBtn("ledger","notebook","Ledger","Every idea and decision")+rowBtn("addperson","user-plus","Add a person","A host or cleaner you've met")+rowBtn("adduser","smartphone","Add someone to the app","So they can sign in")+rowBtn("csv","download","Download everyone","A spreadsheet file of your people")+rowBtn("refresh","refresh-cw","Refresh","Get the latest now","gn")+rowBtn("out","log-out","Log out","You'll need a new email link","am")+'</div>')}
function csv(){var h=["id","kind","status","name","business","email","phone","place","country","details","source","matched_with","notes","follow_up","currency","job_value","fee_due","fee_paid","created_at"],t=[h.join(",")].concat(DATA.rows.map(function(r){return h.map(function(k){return'"'+String(r[k]==null?"":r[k]).replace(/^(?=[=+\-@\t])(?!\+?[\d\s().-]+$)/,"'").replace(/"/g,'""')+'"'}).join(",")})).join("\n"),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/csv"}));a.download="changeover-crew.csv";document.body.appendChild(a);a.click();a.remove()}

/* ---------- page ---------- */
var NAV=[["today","house","Today"],["people","users-round","People"],["match","search","Match"],["jobs","calendar-days","Jobs"],["crew","megaphone","Crew"]],VW={today:vToday,people:vPeople,match:vMatch,jobs:vJobs,crew:vCrew,ledger:vLedger,money:vMoney},shown="";
function head(h,p,g,big){return'<header class="hd'+(big?" big":"")+'"><div><div class="bar1"><span class="brand">Changeover<i>.</i>Crew</span><div class="hb"><button class="pl" data-a="find" aria-label="Find anything">'+I("search")+'</button><button class="pl" data-a="add" aria-label="Add">'+I("plus")+'</button><button class="av" data-a="menu" aria-label="More">A</button></div></div>'+(g?'<p class="gr">'+g+'</p>':"")+'<h1>'+h+'</h1><p>'+p+'</p></div></header>'}
function wrap(h){return'<main class="a-wrap'+(shown===view?"":" in")+'">'+h+'</main>'}
function render(){var y=scrollY,same=shown===view,fx=same&&document.querySelector(".fl")?document.querySelector(".fl").scrollLeft:0,html=VW[view](),n=openMsgs().length;
 R.innerHTML=html+'<nav class="tabs-b" aria-label="Screens">'+NAV.map(function(t){return'<button data-a="nav" data-v="'+t[0]+'" class="'+(view===t[0]?"on":"")+'"'+(view===t[0]?' aria-current="page"':"")+'>'+I(t[1])+t[2]+'</button>'}).join("")+'</nav>';shown=view;
 var on=document.querySelector(".fl .on"),fl=document.querySelector(".fl");if(fl)fl.scrollLeft=fx;if(on&&(on.offsetLeft+on.offsetWidth>fl.scrollLeft+fl.clientWidth||on.offsetLeft<fl.scrollLeft))fl.scrollLeft=on.offsetLeft-16;
 if(same)scrollTo(0,y);mPrev()}
function setUrl(){history.replaceState(history.state,"",view==="match"||view==="crew"?"/admin/"+view:view==="today"?"/admin":"/admin#"+view)}
function go(v){view=v;setUrl();render();document.documentElement.style.scrollBehavior="auto";scrollTo(0,0)}
function resetMatch(o){M=Object.assign({},M0,{need:[]},o||{})}
function cur(){return find($("sh").dataset.k)}
function reopen(x){var y=$("sh").scrollTop;detail(find(x.key));$("sh").scrollTop=y;render()}

/* ---------- quotes and invoices ---------- */
/* Our 10% is added ONCE, on top of the cleaner's price, then the total is rounded up to a whole pound (minimum fee £3).
   £21 an hour x 3 hours = £63, plus 10% = £69.30, quoted as £70 (cleaner £63, our fee £7). Not VAT registered, so no VAT.
   The pictures hosts get are drawn in public/doc.js. The quote never names the cleaner: hosts agree the terms first. */
var FEEP=10,MINFEE=3,Q={},PIC=null,pn=0,pt=0;
function pnd(n){n=Math.round(n*100)/100;return"£"+(n%1?n.toFixed(2):n)}
function split(price,free){price=Math.round((Number(price)||0)*100)/100;if(!(price>0))return null;if(free)return{price:price,fee:0,total:price,free:true,min:false};
 var ten=price*FEEP/100,t=Math.ceil(Math.round((price+Math.max(MINFEE,ten))*100)/100);return{price:price,fee:Math.round((t-price)*100)/100,total:t,free:false,min:ten<MINFEE}}
function copyText(t){var old=function(){var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;opacity:0";document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand("copy")}catch(e){/* not allowed */}a.remove();toast(ok?"Copied":"Couldn't copy. Please try again.")};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast("Copied")},old);else old()}
function longDay(s){return s?D8(s).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"}):""}
function stamp(){return D8(today()).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}
/* Files are made as soon as the picture is drawn, because a phone only opens its share box straight after a tap.
   PIC is emptied first, so an out-of-date price can never be shared. */
function picture(data,name){var n=++pn;PIC=null;clearTimeout(pt);document.querySelectorAll("[data-pic]").forEach(function(b){b.disabled=true});
 pt=setTimeout(function(){CCDoc.draw(data).then(function(c){return Promise.all([CCDoc.jpeg(c),data.kind==="invoice"?CCDoc.pdf(c):null])}).then(function(f){if(n!==pn)return;PIC={jpg:new File([f[0]],name+".jpg",{type:"image/jpeg"}),pdf:f[1]&&new File([f[1]],name+".pdf",{type:"application/pdf"})};
  var i=$("pimg");if(i){if(i.src)URL.revokeObjectURL(i.src);i.src=URL.createObjectURL(f[0]);i.classList.add("on")}document.querySelectorAll("[data-pic]").forEach(function(b){b.disabled=false})}).catch(function(){if(n===pn)toast("Couldn't draw the picture. Copy the words instead.")})},180)}
function shareFile(kind,text){var f=PIC&&PIC[kind];if(!f)return;if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],text:text}).catch(function(e){if(e.name!=="AbortError")saveFile(f)});return}saveFile(f)}
function saveFile(f){var a=document.createElement("a"),u=URL.createObjectURL(f);a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4e3);toast("Saved to your downloads")}
function shot(alt){return'<div class="qpic"><img id="pimg" alt="'+alt+'"></div>'}

function qWho(){return Q.who?find(Q.who):null}
/* A range like "£15 to £18" uses the higher rate, so a quote is never too low. */
function qRate(x){var n=x&&hourly(x).match(/\d+(\.\d+)?/g);return n?Math.max.apply(null,n.map(Number)):null}
function qAuto(){var r=qRate(qWho());return r?String(Math.round(r*Q.hrs*100)/100):""}
function hrs(){return Q.hrs+(Q.hrs===1?" hour":" hours")}
function qMsg(sp){return"Hi"+(Q.to?" "+first(Q.to):"")+", it's Adrian from Changeover Crew. The clean on "+longDay(Q.day)+" (about "+hrs()+") comes to "+pnd(sp.total)+" in total. "+(sp.free?"You pay that straight to the cleaner on the day. There's no fee to us in your first month.":"You pay the "+pnd(sp.price)+" straight to the cleaner on the day, and our "+pnd(sp.fee)+" fee to us when you book. If the clean doesn't happen, we refund the "+pnd(sp.fee)+" or move it to your next clean, whichever you prefer.")+" The cleaner confirms their price once they've seen the place. If it changes, I'll tell you the new total before you go ahead. Our terms: changeovercrew.co.uk/host-terms. If you're happy, reply yes"+(sp.free?" and I'll introduce you.":" and I'll send the details for the "+pnd(sp.fee)+".")}
function qHero(sp){var pc=sp?Math.round(sp.fee/sp.total*1000)/10:0;
 return'<div class="qh'+(sp?"":" e")+'"><p>'+(sp?E(fmt(Q.day))+", about "+hrs():"Pick a cleaner to see the price")+'</p><b>'+(sp?pnd(sp.total):"£0")+'</b><div class="qbar"><i></i>'+(pc?'<u style="width:'+pc+'%"></u>':"")+'</div><div class="qsp"><span><strong>'+(sp?pnd(sp.price):"£0")+'</strong>to the cleaner</span><span><strong>'+(sp?sp.free?"No fee":pnd(sp.fee):"£0")+'</strong>'+(sp&&sp.free?"launch offer":sp&&sp.min?"our £3 minimum":"our fee")+'</span></div></div>'}
function crew(){return cleaners().filter(function(x){return x.status!=="lost"})}
function qDays(){var h="";for(var i=0;i<14;i++){var d=plus(i),f=crew().filter(function(x){return clash(x,d)===""}).length;h+='<button data-a="qday" data-d="'+d+'" aria-pressed="'+(Q.day===d)+'" class="'+(f?"":"z")+'"><em>'+DN[dow(d)]+'</em><b>'+D8(d).getDate()+'</b><i>'+(f?f+" free":"None")+'</i></button>'}return h}
function qCleaners(){var g=[[],[],[]];crew().forEach(function(x){var w=clash(x,Q.day);g[w===""?0:w==="unknown"?1:2].push([x,w])});g.forEach(function(l){l.sort(function(a,b){return(qRate(a[0])||1e9)-(qRate(b[0])||1e9)})});
 var all=g[0].concat(g[1],g[2]);if(!all.length)return'<p class="wl">No cleaners yet. Type a price under More details.</p>';
 return all.map(function(a){var x=a[0],w=a[1],r=qRate(x);return'<button class="qw'+(w&&w!=="unknown"?" busy":"")+'" data-a="qwho" data-k="'+x.key+'" aria-pressed="'+(Q.who===x.key)+'">'+ini(x)+'<span><b>'+E(x.name)+'</b><small class="'+(w===""?"k":w==="unknown"?"u":"x")+'">'+(w===""?"Free":w==="unknown"?"Ask if they're free":E(w))+'</small></span><strong>'+(r?pnd(r*Q.hrs)+'<small>'+pnd(r)+' an hour</small>':'<small>No rate yet</small>')+'</strong></button>'}).join("")}
function qFresh(){if(!Q.manual)Q.price=qAuto();if(document.activeElement!==$("q_p"))$("q_p").value=Q.price;var sp=split(Q.price,Q.free),l=$("qd").scrollLeft,f=document.activeElement,k=f&&f.dataset?f.dataset.k||f.dataset.d:"";
 $("qh").innerHTML=qHero(sp);$("qd").innerHTML=qDays();$("qd").scrollLeft=l;$("ql").innerHTML=qCleaners();$("qn").textContent=hrs();
 if(k){var again=document.querySelector('#sh [data-k="'+k+'"],#sh [data-d="'+k+'"]');if(again)again.focus({preventScroll:true})}
 $("qp").hidden=$("qa").hidden=!sp;if(sp)$("qt").textContent="Share "+pnd(sp.total)+" quote";if(sp)picture({kind:"quote",date:stamp(),to:Q.to,where:Q.area,day:longDay(Q.day),hours:Q.hrs,price:sp.price,fee:sp.fee,total:sp.total,free:sp.free,min:sp.min},"Changeover-Crew-quote");else{pn++;PIC=null}}
function quote(){Q={who:"",hrs:3,price:"",day:plus(1),to:"",area:"",free:false,manual:false};
 sheet('<h2>Quick quote</h2><div id="qh"></div><h3 class="h3">Which day?</h3><div class="qd" id="qd"></div>'
 +'<div class="qk"><h3>How long?</h3><button class="sq" data-a="qhrs" data-n="-0.5" aria-label="Half an hour less">'+I("minus")+'</button><b id="qn" aria-live="polite"></b><button class="sq" data-a="qhrs" data-n="0.5" aria-label="Half an hour more">'+I("plus")+'</button></div>'
 +'<h3 class="h3">Who could do it?</h3><div class="qwl" id="ql"></div>'
 +'<details class="qx"><summary>More details</summary><div>'+fld("q_to","Host's name","")+fld("q_a","The place","","text",'placeholder="Hollybank Cottage, 2 bed"')+fld("q_p","Cleaner's price in pounds","","text",'inputmode="decimal"')+'<label class="qf"><input type="checkbox" id="q_f"><span><b>Launch offer</b>No fee in this host\'s first month</span></label></div></details>'
 +'<div id="qp" hidden><h3 class="h3">What the host gets</h3>'+shot("The quote, as the host will see it")+'</div><div class="qa" id="qa" hidden><button class="b2 c" data-a="qshare" data-pic>'+I("send")+'<span id="qt">Share quote</span></button><button class="b2 l" data-a="qcopy">'+I("copy")+'Copy words</button></div>',function(){
  $("q_p").oninput=function(){Q.price=this.value.replace(/[£,\s]/g,"");Q.manual=true;qFresh()};$("q_to").oninput=function(){Q.to=this.value.trim();qFresh()};$("q_a").oninput=function(){Q.area=this.value.trim();qFresh()};$("q_f").onchange=function(){Q.free=this.checked;qFresh()};qFresh()})}

/* Invoice for one clean: our fee only, due when the host books. Ade's bank details stay on this phone.
   Never put a cleaner's bank details on anything a host sees: agencies aren't allowed to pass them on. */
function bank(){try{return JSON.parse(localStorage.getItem("cc_bank")||"{}")}catch(e){return{}}}
function invNo(j){return"CC-"+String(j.id).padStart(4,"0")}
function invText(j,sp,b){return["Invoice "+invNo(j),stamp(),"To: "+(j.hname||j.hemail||""),"","Booking fee for the clean at "+j.pname+" on "+longDay(j.date)+": "+pnd(sp.fee)+(sp.min?" (our £3 minimum).":" (10% of "+pnd(sp.price)+", with the total rounded up to the next £1)."),"Due now, to confirm your booking.","","This is our fee only. You pay your cleaner "+pnd(sp.price)+" separately, on the day. If the clean doesn't happen, we refund this fee or move it to your next clean, whichever you prefer.","","Pay by bank transfer","Name: "+b.n,"Sort code: "+b.s,"Account: "+b.a,"Reference: "+invNo(j),"","Thank you,","Adrian Standage, trading as Changeover Crew"].concat(b.addr?[b.addr]:[]).join("\n")}
function hostOf(j){return j.hemail?PP.filter(function(x){return x.kind==="host"&&x.c&&low(x.email)===low(j.hemail)})[0]:null}
function invSheet(j){var x=byUser(j.team_id),who=x?first(x.name):"the cleaner",hc=hostOf(j),b=bank(),has=b.n&&b.s&&b.a,sp=null,bb={};
 sheet('<h2>Invoice</h2><div id="ih"></div><div class="qk"><h3><label for="i_p">'+E(cap(who))+' charges</label></h3><div class="pin"><input id="i_p" inputmode="decimal" value="'+E(j.price==null?"":j.price)+'"></div></div>'
 +'<details class="qx"'+(has?"":" open")+'><summary>'+(has?"Your bank details":"Add your bank details")+'</summary><div>'+fld("b_n","Account name",b.n||"")+'<div class="duo">'+fld("b_s","Sort code",b.s||"","text",'inputmode="numeric" placeholder="00-00-00"')+fld("b_a","Account number",b.a||"","text",'inputmode="numeric"')+'</div>'+fld("b_addr","Business address",b.addr||"")+'<p class="wl">Saved on this phone only. An invoice needs an address for you as well as your name.</p></div></details>'
 +'<div id="ip" hidden><h3 class="h3">What the host gets</h3>'+shot("The invoice, as the host will see it")+'<div class="ac"><button class="b2 l" id="ij" data-pic>'+I("camera")+'Share picture</button><button class="b2 l" id="ic">'+I("copy")+'Copy words</button></div><div id="il"></div></div><div class="qa" id="qa" hidden><button class="b2 c" id="is" data-pic>'+I("send")+'Share invoice (PDF)</button></div>',function(){
  var short=function(){return"Invoice "+invNo(j)+" from Changeover Crew: "+pnd(sp.fee)+" booking fee for the clean at "+j.pname+" on "+longDay(j.date)+", due now to confirm your booking. You pay your cleaner "+pnd(sp.price)+" separately, on the day. Bank transfer to "+bb.n+", sort code "+bb.s+", account "+bb.a+", reference "+invNo(j)+". Thank you, Adrian"};
  var out=function(){sp=split($("i_p").value.replace(/[£,\s]/g,""));bb={n:$("b_n").value.trim(),s:$("b_s").value.trim(),a:$("b_a").value.trim(),addr:$("b_addr").value.trim()};var ok=!!(sp&&bb.n&&bb.s&&bb.a);
   $("ih").innerHTML='<div class="qh inv'+(sp?"":" e")+'"><p>'+E(j.hname||j.hemail||"Host")+", "+E(j.pname)+'</p><b>'+(sp?pnd(sp.fee):"£0")+'</b><div class="qsp"><span><strong>'+invNo(j)+'</strong>'+E(fmt(j.date))+'</span><span><strong>Due now</strong>'+(sp&&sp.min?"our £3 minimum":"10%, rounded up")+'</span></div></div>';
   document.querySelector("#sh .qx summary").textContent=bb.n&&bb.s&&bb.a?"Your bank details":"Add your bank details";$("ip").hidden=$("qa").hidden=!ok;if(ok)picture({kind:"invoice",ref:invNo(j),date:stamp(),to:j.hname||j.hemail||"",property:j.pname,day:longDay(j.date),price:sp.price,fee:sp.fee,min:sp.min,bank:bb},"Invoice-"+invNo(j));else{pn++;PIC=null}
   var done=hc&&String(hc.c.notes||"").indexOf(invNo(j)+" invoiced")>-1;$("il").innerHTML=!hc?"":done?'<div class="mis ok">'+I("check")+'<span>'+invNo(j)+' is in fees owed</span></div>':'<button class="b2 l w" id="ib" style="margin-top:10px">'+I("banknote")+'Add to fees owed</button>';
   if($("ib"))twice($("ib"),ok?"Tap again to add "+pnd(sp.fee):"",function(bn){var c=hc.c;busy(bn,saveC(c,{currency:c.currency||"GBP",fee_due:Math.round(((Number(c.fee_due)||0)+sp.fee)*100)/100,notes:(c.notes?c.notes+"\n":"")+invNo(j)+" invoiced "+today()+": "+pnd(sp.fee)})).then(function(){hc=hostOf(j);toast("Added to fees owed");out()})})};
  var keep=function(){out();try{localStorage.setItem("cc_bank",JSON.stringify(bb))}catch(e){/* private tab */}};
  $("i_p").oninput=out;["b_n","b_s","b_a","b_addr"].forEach(function(i){$(i).oninput=keep});$("is").onclick=function(){shareFile("pdf",short())};$("ij").onclick=function(){shareFile("jpg",short())};$("ic").onclick=function(){copyText(invText(j,sp,bb))};out()})}

var A={
 close:closeSheet,none:function(){},find:findUI,
 bills:function(){BA=true;render()},money:function(){BA=false;closeSheet();go("money")},past:function(){closeSheet();JT="past";go("jobs")},places:function(){closeSheet();JT="places";go("jobs")},ppl:function(){closeSheet();F.tab="all";F.q="";go("people")},
 jt:function(b){JT=b.dataset.f;render()},older:function(b){b.disabled=true;loadPast()},place:function(b){var p=place(b.dataset.k);if(p)placeSheet(p)},paid:function(b){var x=find(b.dataset.k);if(x)paidSheet(x)},
 quote:quote,qcopy:function(){copyText(qMsg(split(Q.price,Q.free)))},qshare:function(){shareFile("jpg",qMsg(split(Q.price,Q.free)))},qday:function(b){Q.day=b.dataset.d;qFresh()},qwho:function(b){Q.who=b.dataset.k;Q.manual=false;qFresh()},
 qhrs:function(b){Q.hrs=Math.min(12,Math.max(.5,Q.hrs+Number(b.dataset.n)));qFresh()},inv:function(b){var j=job(b.dataset.id);if(j)invSheet(j)},
 nav:function(b){if(b.dataset.v==="match"&&view!=="match")resetMatch();go(b.dataset.v)},
 menu:menu,add:function(){view==="jobs"?addUser():view==="ledger"&&LED?editL():editC()},
 addperson:function(){editC()},adduser:addUser,csv:function(){closeSheet();csv()},
 refresh:function(b){busy(b,load()).then(function(){closeSheet();toast("Up to date")})},
 out:function(b){busy(b,api("/api/admin/logout",{})).then(function(){closeSheet();DATA=null;login()})},
 ledger:function(){closeSheet();go("ledger")},crew:function(){go("crew")},
 open:function(b){var x=find(b.dataset.k);if(x)detail(x)},
 go:function(b){F.tab=b.dataset.f;F.q="";go("people")},tab:function(b){F.tab=b.dataset.f;render()},sort:function(){F.sort=F.sort==="asc"?"desc":"asc";$("pl").innerHTML=pList()},
 replied:function(b){busy(b,saveC(find(b.dataset.k).c,{status:"contacted"})).then(function(){toast("Marked as contacted");render()})},
 fudone:function(b){busy(b,saveC(find(b.dataset.k).c,{follow_up:""})).then(function(){toast("Done");render()})},
 nofu:function(b){var x=cur();busy(b,saveC(x.c,{follow_up:""})).then(function(){reopen(x)})},
 edit:function(){editC(cur().c)},adopt:function(){var x=cur();editC({kind:x.kind,status:"contacted",name:x.name,email:x.email,phone:x.phone,place:x.place,country:x.country,source:"app"})},
 msgdone:function(b){HM.push(Number(b.dataset.id));HM=HM.slice(-300);try{localStorage.setItem("cc_adm_msgs",JSON.stringify(HM))}catch(e){/* private tab */}render()},
 day:function(b){resetMatch({day:b.dataset.d});go("match")},mday:function(b){M.day=b.dataset.d;render()},nojob:function(){resetMatch();render()},
 job:function(b){var j=job(b.dataset.k);if(j)jobSheet(j)},
 jobmatch:function(b){var j=job(b.dataset.id);closeSheet();resetMatch({job:j,day:j.date});go("match")},
 offer:function(b){var j=M.job;busy(b,assign(j,b.dataset.id)).then(function(){resetMatch();go("jobs")})},
 sync:function(b){toast("Checking every calendar...");busy(b,api("/api/admin/app/sync",{})).then(function(){return again()}).then(function(){toast("Calendars checked")})},
 post:function(b){if(!$("c_t").value.trim()){$("ce").textContent="Add a headline first.";return}busy(b,api("/api/admin/app/notice",{kind:val("c_k"),title:$("c_t").value,body:$("c_b").value})).then(function(r){if(r.error){$("ce").textContent=r.error;return}toast("Posted");again()})},
 price:function(b){busy(b,setPrice(b.dataset.id,$("pr"+b.dataset.id).value)).then(function(ok){if(ok)again()})},
 hr:function(b){var x=find(b.dataset.k),v=$(b.dataset.i).value.replace(/[£,\s]/g,"");if(v&&!/^\d{1,3}(\.\d{1,2})?$/.test(v)){toast("Just the number, like 18");return}
  busy(b,saveC(x.c,{hourly:v})).then(function(){toast(v?"Saved: £"+v+" an hour":"Hourly rate cleared");if(sheetOpen())reopen(x);else render()})},
 lf:function(b){LF=b.dataset.f;render()},led:function(b){editL(LED.rows.filter(function(r){return r.id===Number(b.dataset.id)})[0])}
};
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-a],a[href]");if(!b||!b.dataset.a||b.disabled)return;A[b.dataset.a](b)});
var C={
 status:function(i){var x=cur();saveC(x.c,{status:i.value}).then(function(){toast(ST[i.value]);reopen(x)}).catch(function(e){oops(e);if(e.say)reopen(x)})},
 follow:function(i){var x=cur(),d=plus(Number(i.value));saveC(x.c,{follow_up:d}).then(function(){toast("Reminder set for "+fmt(d));reopen(x)}).catch(function(e){oops(e);if(e.say)reopen(x)})},
 mslot:function(i){M.slot=i.value;reMatch()},mkit:function(i){M.kit=i.value;reMatch()},mdbs:function(i){M.dbs=i.checked;reMatch()},mtpl:function(i){M.tpl=i.value;reMatch()},
 mneed:function(){M.need=Array.prototype.map.call(document.querySelectorAll("[data-c=mneed]:checked"),function(x){return x.value});reMatch()}
};
document.addEventListener("change",function(e){var i=e.target;if(i.dataset&&i.dataset.c)C[i.dataset.c](i);else if(i.name==="c_k")$("ch").textContent=i.value==="cover"?"They tap Free or Not free, and you see who.":i.value==="thanks"?"A pat on the back for everyone.":"Shows on their home screen."});
document.addEventListener("input",function(e){var i=e.target;if(i.id==="qs"){F.q=i.value;$("pl").innerHTML=pList()}else if(i.id==="ma"){M.area=i.value;reMatch()}else if(i.id==="mx"){M.txt=i.value;reMatch()}});
document.addEventListener("toggle",function(e){if(e.target.id==="dn")M.o1=e.target.open;if(e.target.id==="dm")M.o2=e.target.open},true);

/* ---------- sign in ---------- */
function login(){shown="";R.innerHTML='<div class="login"><div class="ph"></div><div class="tx"><div class="brand">Changeover<i>.</i>Crew</div><div style="padding-bottom:28px"><h1>Admin</h1><p style="font-size:18px">Your people, cleans and messages.</p></div></div><div class="cd1"><div><p class="m">Type your email. We send you a link. Tap it to get in.</p><form id="lf" novalidate style="display:block"><div class="q" style="margin-bottom:14px"><label class="l" for="em">Email</label><input id="em" type="email" autocomplete="email" inputmode="email"></div><button class="b2 c w" id="sb" type="submit" style="min-height:62px;font-size:20px">Send me the link'+I("arrow-right")+'</button></form><p id="lm" role="status"></p></div></div></div>';
 $("lf").onsubmit=function(e){e.preventDefault();var m=$("lm"),b=$("sb");m.textContent="";b.disabled=true;api("/api/admin/login",{email:$("em").value}).then(function(r){b.disabled=false;m.style.color=r.error?"#b3321b":"#14683f";m.textContent=r.error||"If that's the right email, a link is on its way. Check your inbox."}).catch(function(){b.disabled=false;m.style.color="#b3321b";m.textContent="That didn't work. Please try again."})}}

var pv=location.pathname.split("/")[2]||location.hash.slice(1);if(VW[pv])view=pv;
load().catch(function(e){if(e.message==="login")login();else{R.innerHTML='<main class="a-wrap" style="padding-top:60px">'+empty("refresh-cw","Couldn't load","Check your signal, then try again.")+'<button class="b2 c w" id="rt">Try again</button></main>';$("rt").onclick=function(){location.reload()}}});
})();
