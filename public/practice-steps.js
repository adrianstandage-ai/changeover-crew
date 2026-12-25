/* The list of steps on /practice: what Maria gets, and the button that opens it. */
(function(){
var C=window.CC_PR,M=null,$=function(i){return document.getElementById(i)};
function E(s){return String(s).replace(/[&<>"]/g,function(x){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[x]})}
var L=[["need","She's joined, but some things are missing","Add the certificate and fill in the rest. Any photo will do.","/finish?c=practice","Open her link"],
["ready","She's ready, so she gets the app","For real, you check her certificate and right to work first. Then this goes by itself, the next morning.","/practice-app#crew","Open the app"],
["home","The app goes on her home screen","The app shows her these steps the first time she's in.","/practice-app?do=home","Show her the steps"],
["offer","You offer her a clean","One tap from the email. No sign-in.","/job?c=practice","Open the clean"],
["day","It's the day of the clean","She sees the address and the door code. Afterwards she taps done.","/practice-app#job-1","Open today's clean"],
["week","Same days next week?","Yes is one tap. No opens seven day buttons.","/week?c=practice","Answer it"]];
/* The real email, with its own links turned into plain words so the button below is the way in. */
function mail(m){return m?'<details class="pml"><summary>'+E(m.title)+'<small>Read the email</small></summary><p>'+E(m.text.replace(/https?:\/\/\S+/g,"[link]"))+'</p></details>':""}
function draw(){var S=C.S,n=0,next=null;L.forEach(function(s){if(S.done[s[0]])n++;else if(!next)next=s[0]});
 $("lg").textContent=S.lang==="ro"?"English":"Română";
 $("bx").innerHTML=(n===L.length?'<h2 class="wq">That\'s all a cleaner ever has to do.</h2><p class="sub">Anything that made you stop and think? Tell Claude and it gets changed.</p>':"")+'<ol class="prs">'+L.map(function(s,i){var d=S.done[s[0]],on=s[0]===next;return'<li class="'+(d?"d":on?"on":"")+'"'+(on?' id="next"':"")+'><i>'+(d?'<svg class="i" aria-label="Done"><use href="/icons.svg#check"/></svg>':i+1)+'</i><div><h3>'+s[1]+'</h3><p>'+s[2]+'</p>'+mail(M&&M[{home:"-"}[s[0]]||s[0]])+'<a class="btn'+(on?"":" gy")+'" href="'+s[3]+'">'+(d?"See it again":s[4])+'</a></div></li>'}).join("")+'</ol><button type="button" class="btn wb gy" id="rs">Start again</button><p class="sub jn">Tap '+(S.lang==="ro"?"English":"Română")+' at the top to see it all in '+(S.lang==="ro"?"English":"Romanian")+'.</p>';
 $("rs").onclick=function(){C.reset();draw();scrollTo(0,0)};
 if(location.hash==="#next"&&$("next")){$("next").scrollIntoView({block:"center"});history.replaceState(null,"","/practice")}}
function get(){return fetch("/api/practice?l="+C.S.lang).then(function(r){return r.json()}).then(function(r){M=r.mail;draw()}).catch(function(){/* the steps still work without the emails */})}
$("lg").onclick=function(){C.S.lang=C.S.lang==="ro"?"en":"ro";localStorage.setItem("cc_lang",C.S.lang);C.save();draw();get()};
if(location.hash==="#next")get();else draw();get();
addEventListener("pageshow",function(e){if(e.persisted)location.reload()});
})();
