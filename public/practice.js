/* Practice run. On the practice pages every call to our server is answered right here, by a made-up cleaner called Maria,
   so nothing can reach a real record or message anyone. On every other page this does nothing at all. */
(function(){
var P=location.pathname.replace(/\.html$/,""),APP=P==="/practice-app",HOME=P==="/practice",q=new URLSearchParams(location.search);
if(!APP&&!HOME&&q.get("c")!=="practice")return;
/* What the pages remember is kept apart from the real app on this phone. */
["getItem","setItem","removeItem"].forEach(function(k){var f=Storage.prototype[k];Storage.prototype[k]=function(){var a=[].slice.call(arguments);a[0]="practice:"+a[0];return f.apply(this,a)}});
/* ?as=home is the same idea for a home customer, made-up Sue. It stays on for this tab, as the app tidies the address. */
var CUST=false;try{if(APP){if(q.get("as")==="home")sessionStorage.setItem("as","home");else if(q.get("do")||location.hash)sessionStorage.removeItem("as");CUST=sessionStorage.getItem("as")==="home"}else sessionStorage.removeItem("as")}catch(e){/* private window */}
var KEY=CUST?"cust":"run",real=window.fetch.bind(window);
function iso(n){var d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function toMon(){return-((new Date()).getDay()+6)%7}
function fresh(){if(CUST)return{lang:"en",prop:null,jobs:[],msgs:[],done:{}};return{lang:"en",need:["insp","hourly","kit","refs"],refs:0,cert:false,inn:false,job:"offered",today:false,off:[],week:null,msgs:[],done:{},code:String(100000+Math.floor(Math.random()*9e5)),
 profile:{name:"Maria Example",phone:"07700 900123",area:"RG21",drives:"yes",ride:"own",avail:{mon:["morning","afternoon"],wed:["morning","afternoon"],fri:["morning"]},extra:"5-10",load:"some",rate1:"£45",rate2:"£60",hourly:"£18",ins:"yes",kit:"yes",laundry:"yes",pid:"yes",exp:"1-3",sk:["bed","linen"],r1n:"Ann Example",r1p:"07700 900124",r2n:"Bea Example",r2p:"07700 900125"}}}
var S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}if(!S)S=fresh();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){/* private window */}}
function did(k){S.done[k]=1;save();bar()}
var K=["mon","tue","wed","thu","fri","sat","sun"],NW=function(){return iso(toMon()+7)};
function usual(){return K.filter(function(k){return((S.profile.avail||{})[k]||[]).length})}
function booked(){return S.job==="accepted"&&!S.today?["wed"]:[]}
function clean(app){var yes=S.job!=="offered",o={id:1,date:S.today?iso(0):iso(toMon()+9),checkout_time:"11:00",next_checkin:"same day",status:S.job,price:45,full:0,pname:"Seaview Flat",city:"Basingstoke"};
 if(app){o.address=yes?"9 Example Street":"";o.notes="";o.pnotes=yes?"Key safe by the door, code 4321.\nClean towels are in the hall cupboard.":"";o.crew_paid="";if(yes){o.fee="paid";o.host={name:"Holly",phone:""}}}else o.past=false;return o}
function jobView(said){return{ok:true,first:"Maria",lang:S.lang,job:S.job==="no"?null:clean(),said:said}}
function weekView(){return{ok:true,first:"Maria",lang:S.lang,week:NW(),app:true,usual:usual(),booked:booked(),plan:usual(),said:S.week}}
function answer(b){S.job=b.accept?"accepted":"no";did("offer")}
function setWeek(b){var d=b.same?usual():K.filter(function(k){return(b.days||[]).indexOf(k)>-1||booked().indexOf(k)>-1});S.week={days:d,same:String(d)===String(usual())};did("week");return S.week}
function custReply(p,b){
 if(p==="/api/app/me")return{user:{id:2,role:"host",name:"Sue Example",email:"sue@example.com",lang:"en",full:false,home:true},properties:S.prop?[S.prop]:[],jobs:S.jobs,msgs:S.msgs,terms:"1",fees:{owed:0,log:[]},invoices:{list:[]}};
 if(p==="/api/app/property"){S.prop={id:1,name:b.name||"Our house",address:b.address||"",city:b.city||"",country:b.country||"",ical_url:"",checkout_time:b.checkout_time||"11:00",notes:b.notes||"",last_sync:"",sync_note:""};save();return{ok:true}}
 if(p==="/api/app/property/delete"){S.prop=null;S.jobs=[];save();return{ok:true}}
 if(p==="/api/app/job"){var got=(b.dates||[b.date]).map(function(d,i){S.jobs.push({id:S.jobs.length+1,property_id:1,date:d,checkout_time:b.checkout_time||"11:00",next_checkin:"",status:"requested",source:"manual",notes:b.notes||"",pname:S.prop.name,full:0,home:1,log:[{k:"booked",at:new Date().toISOString()}]});return d});save();bar();return{ok:true,booked:got,taken:[]}}
 if(p==="/api/app/job/cancel"){S.jobs.forEach(function(j){if(j.id===b.id)j.status="cancelled"});save();bar();return{ok:true}}
 if(p==="/api/app/msg"){S.msgs.push({us:0,body:String(b.body),at:new Date().toISOString(),seen:1});S.msgs.push({us:1,body:"This is only practice, so nobody gets your message. A real one comes straight to Adrian.",at:new Date().toISOString(),seen:0});save();return{ok:true,msgs:S.msgs}}
 if(p==="/api/app/msg/seen"){S.msgs.forEach(function(m){m.seen=1});save();return{ok:true}}
 return{ok:true}}
function waiting(){return CUST&&S.jobs.filter(function(j){return j.status==="requested"})[0]}
function reply(p,b){
 if(CUST)return custReply(p,b);
 if(p==="/api/finish"){if(b){var n=function(k){return S.need.indexOf(k)>-1},got=function(k){S.need=S.need.filter(function(x){return x!==k})};
   if(n("hourly")&&b.hourly){if(!/\d/.test(b.hourly))return{error:"Please write your prices as numbers."};got("hourly")}if(n("kit")&&(b.kits||[]).length)got("kit");
   if(n("refs")){var full=(b.refs||[]).filter(function(r){return r.n&&String(r.p).replace(/\D/g,"").length>9}),half=(b.refs||[]).some(function(r){return(r.n||r.p)&&!(r.n&&String(r.p).replace(/\D/g,"").length>9)});if(half)return{error:"Please give a name and a full phone number for each person."};S.refs=Math.min(2,S.refs+full.length);if(S.refs>1)got("refs")}
   save();did("need")}return{ok:true,first:"Maria",lang:S.lang,need:S.need,refs:S.refs,told:false,r1:false,r2:false}}
 if(p==="/api/doc"||p==="/api/app/team/doc"){S.cert=true;S.need=S.need.filter(function(x){return x!=="insp"});did("need");return{ok:true,need:S.need}}
 if(p==="/api/job"){if(b){if(S.job==="offered")answer(b);return jobView(b.accept?"yes":"no")}return jobView()}
 if(p==="/api/week"){if(b)setWeek(b);return weekView()}
 if(p==="/api/app/login"){bar(true);return{ok:true,sent:true}}
 if(p==="/api/app/code"){if(String(b.code||"").replace(/\D/g,"")!==S.code)return{error:"That code isn't right. Check the newest email from us."};S.inn=true;did("ready");return{ok:true}}
 if(p==="/api/app/me"){if(!S.inn)return null;return{sub:null,user:{id:1,role:"team",name:S.profile.name,email:"maria@example.com",lang:S.lang},jobs:S.job==="no"?[]:[clean(true)],late:[],off:S.off,profile:S.profile,complete:true,checks:{rtw:true,ins:true,cert:false},crew:{notices:[],earn:S.job==="done"?{done:1,month:45,total:45}:{done:0,month:0,total:0}},msgs:S.msgs,weeks:S.week?[{week:NW(),days:S.week.days,same:S.week.same}]:[]}}
 if(p==="/api/app/team/respond"){answer(b);return{ok:true}}
 if(p==="/api/app/team/done"){S.job="done";did("day");return{ok:true}}
 if(p==="/api/app/team/week"){if(b.week===NW())setWeek(b);return{ok:true}}
 if(p==="/api/app/team/school"){if(b.want)S.profile.school=b.want;if(b.dbs){S.profile.dbs=b.dbs;S.profile.dbskind=b.kind;S.profile.dbsdate=b.date}save();return{ok:true}}
 if(p==="/api/app/team/off"){S.off=b.on?S.off.concat(b.date):S.off.filter(function(d){return d!==b.date});save();return{ok:true}}
 if(p==="/api/app/team/profile"){Object.keys(b).forEach(function(k){S.profile[k]=b[k]});save();return{ok:true,complete:true}}
 if(p==="/api/app/profile"){S.profile.name=b.name;save();return{ok:true}}
 if(p==="/api/app/lang"){S.lang=b.lang==="ro"?"ro":"en";save();return{ok:true}}
 if(p==="/api/app/msg"){S.msgs.push({us:0,body:String(b.body),at:new Date().toISOString(),seen:1});S.msgs.push({us:1,body:"This is only practice, so nobody gets your message. A real one comes straight to Adrian.",at:new Date().toISOString(),seen:0});save();return{ok:true,msgs:S.msgs}}
 if(p==="/api/app/msg/seen"){S.msgs.forEach(function(m){m.seen=1});save();return{ok:true}}
 if(p.indexOf("/api/app/photo")===0)return{error:"This is only practice, so photos aren't saved."};
 if(p==="/api/app/logout"){S.inn=false;save();return{ok:true}}
 return{ok:true}}
window.fetch=function(u,o){var x=new URL(typeof u==="string"?u:u.url,location.href);if(x.origin!==location.origin||x.pathname.indexOf("/api/")!==0||x.pathname==="/api/practice"&&!(o&&o.method==="POST"))return real(u,o);
 var b=null;if(o&&o.method==="POST"){b={};if(typeof o.body==="string")try{b=JSON.parse(o.body)}catch(e){/* a file */}}
 return new Promise(function(ok){setTimeout(function(){var r=reply(x.pathname,b);ok(new Response(JSON.stringify(r||{error:"login"}),{status:r?200:401,headers:{"content-type":"application/json"}}))},x.pathname==="/api/app/team/doc"||x.pathname==="/api/doc"?900:150)})};
/* The strip at the bottom says it's practice and leads back to the steps. */
var RO={"Practice. Nothing here is real.":"Exercițiu. Nimic nu e real.","Next step":"Pasul următor","All steps":"Toți pașii"},code=false,EL=null;
function T(s){return S.lang==="ro"&&RO[s]||s}
function bar(c){if(c)code=true;if(HOME||!document.body)return;if(!EL){EL=document.createElement("div");EL.className="prb"+(APP?" up":"");document.body.appendChild(EL);document.body.classList.add(APP?"pru":"prd")}
 if(CUST){var w=waiting();EL.innerHTML='<span>'+T("Practice. Nothing here is real.")+'</span><a href="#" id="prc">'+(w?"A cleaner says yes":"Start again")+'</a>';
  EL.querySelector("#prc").onclick=function(e){e.preventDefault();var j=waiting();if(j){j.status="accepted";j.who={name:"Maria",phone:""};j.fee="later";j.log.push({k:"yes",at:new Date().toISOString()})}else{S=fresh()}save();location.reload()};return}
 if(S.inn)code=false;var here=APP?S.today?"day":S.done.ready?"home":"ready":{"/finish":"need","/job":"offer","/week":"week"}[P],ok=S.done[here];
 EL.innerHTML='<span>'+(code?"The email to Maria says: your code is <b>"+S.code.slice(0,3)+" "+S.code.slice(3)+"</b>":T("Practice. Nothing here is real."))+'</span><a href="/practice#next">'+T(ok?"Next step":"All steps")+'</a>'}
function say(m){document.querySelectorAll(".prt").forEach(function(x){x.remove()});var d=document.createElement("div");d.className="prt";d.setAttribute("role","status");d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},4200)}
/* Links that would leave the practice stay in it, and nothing is really sent. */
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href],[data-a=alr]");if(!a||a.closest(".prb"))return;var h=a.getAttribute("href")||"";
 if(a.getAttribute("data-a")==="alr"){e.preventDefault();e.stopPropagation();say("For real, the phone now asks to allow alerts. Then it buzzes for every new job.")}
 else if(/wa\.me/.test(h)){e.preventDefault();e.stopPropagation();say("For real, this opens WhatsApp to you, with the job already written in.")}
 else if(/^tel:/.test(h)){e.preventDefault();e.stopPropagation();say("For real, this rings the number.")}
 else if(/^\/app(?=[#?]|$)/.test(h)){e.preventDefault();location.href="/practice-app"+h.slice(4)}},true);
window.CC_PR={S:S,save:save,reset:function(){var l=S.lang;S=fresh();S.lang=l;this.S=S;["cc_i_n","cc_i_at"].forEach(function(k){localStorage.removeItem(k)});save()}};
if(CUST){try{localStorage.setItem("cc_i_n","3")}catch(e){/* private window */}sessionStorage.setItem("cc_n","1")}
else if(APP){if(/^#job-/.test(location.hash)&&S.job!=="done"){S.inn=true;S.job="accepted";S.today=true;save()}
 if(q.get("do")==="home"){S.inn=true;S.done.ready=1;save();did("home");addEventListener("load",function(){setTimeout(function(){localStorage.removeItem("cc_i_in");if(window.CCI)window.CCI.open()},900)})}
 else{try{localStorage.setItem("cc_i_n","3")}catch(e){/* private window */}}}
bar();
})();
