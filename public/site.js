(function(){
var NL=(navigator.language||'en').slice(0,2),LG='en',DICT={ro:window.CC_RO||{},it:window.CC_IT||{}};
function T(s){var d=DICT[LG];return d&&d[s]?d[s]:s}
window.CC_T=T;
/* /join-ro opens a page already in Romanian, and only there is the way back to English on show. */
var RO1=/[?&]lang=ro\b/.test(location.search);if(RO1){LG='ro';document.body.classList.add('ro1')}
function applyLang(){var d=DICT[LG]||{};document.documentElement.lang=LG==='ro'?'ro':LG==='it'?'it':'en-GB';
 var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:function(n){var p=n.parentNode&&n.parentNode.nodeName;return p==='SCRIPT'||p==='STYLE'||p==='TEXTAREA'||(n.parentNode&&n.parentNode.classList&&n.parentNode.classList.contains('ltog'))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}}),n;
 while(n=w.nextNode()){if(n.__o===undefined)n.__o=n.nodeValue;var k=n.__o.trim();if(!k)continue;var r=d[k]?n.__o.replace(k,d[k]):n.__o;if(n.nodeValue!==r)n.nodeValue=r}
 document.querySelectorAll('[placeholder]').forEach(function(e){if(e.__p===undefined)e.__p=e.placeholder;e.placeholder=d[e.__p]||e.__p});
 if(document.__t===undefined)document.__t=document.title;document.title=d[document.__t]?d[document.__t]:document.__t;
 document.querySelectorAll('.ltog').forEach(function(b){if(RO1){b.textContent=LG==='ro'?'English':'Română';return}b.innerHTML=['en','ro'].map(function(l){return l===LG?'<b>'+l.toUpperCase()+'</b>':'<span style="opacity:.55">'+l.toUpperCase()+'</span>'}).join(' ')})}
document.querySelectorAll('.ltog').forEach(function(b){b.addEventListener('click',function(){var o=['en','ro'];LG=o[(o.indexOf(LG)+1)%2];try{localStorage.setItem('cc_lang',LG)}catch(e){/* private window */}applyLang();dispatchEvent(new Event('cc-lang'))})});
applyLang();
var n=document.querySelector('.nav');var sk=document.querySelector('.sticky');function s(){sk&&sk.classList.toggle("show",scrollY>520);n&&n.classList.toggle('solid',!!(scrollY>40||n.dataset.solid))}s();addEventListener('scroll',s,{passive:true});
var io=new IntersectionObserver(function(e){e.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.12});
document.querySelectorAll('.rv').forEach(function(el,i){el.style.transitionDelay=(i%4)*80+'ms';io.observe(el)});
var mn=document.querySelector('.menu'),bg=document.querySelector('.burger');
function om(o){mn.classList.toggle('open',o);document.body.style.overflow=o?'hidden':'';bg.setAttribute('aria-expanded',o)}
bg&&bg.addEventListener('click',function(){om(true)});document.querySelector('.menu .x').addEventListener('click',function(){om(false)});
mn.addEventListener('click',function(e){if(e.target.tagName==='A')om(false)});addEventListener('keydown',function(e){if(e.key==='Escape')om(false)});
var pars=document.querySelectorAll('.par');function pp(){pars.forEach(function(p){var r=p.parentNode.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;p.style.transform='translateY('+((r.top+r.height/2-innerHeight/2)*-.12)+'px)'})}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){addEventListener('scroll',pp,{passive:true});pp()}
// forms: send to /api/enquiry
document.querySelectorAll('form[data-kind]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();
var btn=f.querySelector('button[type=submit]'),d={},k=f.dataset.kind;new FormData(f).forEach(function(v,key){d[key]=v});
var map={Name:'name',Business:'business',Email:'email',Phone:'phone',Where:'place',Areas:'place',Contact:'email',Details:'details',Country:'country',Experience:'details','Found us':'source',Insurance:'insurance',website:'website'};
var o={kind:k};Object.keys(d).forEach(function(x){var m=map[x]||x;o[m]=o[m]?o[m]+' | '+d[x]:d[x]});
if(k==='cleaner'){o.details='Insurance: '+(d.Insurance||'')+'. Read what hosts expect: '+(d.Read?'yes':'no')+'. '+(d.Experience||'');delete o.Read;o.phone=/@/.test(d.Contact||'')?'':d.Contact;o.email=/@/.test(d.Contact||'')?d.Contact:''}
var old=btn.textContent;btn.disabled=true;btn.textContent=T('Sending...');
fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)}).then(function(r){return r.json()}).then(function(r){
 if(r.ok){f.innerHTML='<div class="result" style="font-size:20px">'+T('Thank you. We have your details. We will reply as soon as we can.')+'</div>'}else{throw new Error(r.error||'x')}})
.catch(function(er){btn.disabled=false;btn.textContent=old;var m=f.querySelector('.err')||f.appendChild(document.createElement('p'));m.className='err small';m.style.color='#c0392b';m.textContent=(er.message&&er.message!=='x'&&er.message!=='Failed to fetch')?er.message:T('Sorry, that did not send. Please try again in a moment.')})})});

// which of our areas is a place in? The list comes from the app, the rules from areas.js
var AR;window.CC_areas=function(){return AR||(AR=Promise.all([fetch('/api/areas').then(function(x){return x.json()}),new Promise(function(ok,no){var s=document.createElement('script');s.src='/areas.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})]).then(function(x){if(!x[0].ok)throw 0;return x[0].areas}).catch(function(e){AR=null;throw e}))};
function hostArea(v,r){r.textContent='...';CC_areas().then(function(l){var a=CCA.all(v,l)[0],b=document.createElement('a');
 r.textContent=T(!a?'Not there yet. Tell us about your place, it helps us pick where’s next.':a.stage==='open'?'Yes, we’re there.':'Good timing. We’re building the team there now.');
 b.className='btn';b.href='/contact.html?area='+encodeURIComponent(v)+'&country=United%20Kingdom';b.textContent=T(!a?'Tell us where you are':a.stage==='open'?'Request a match':'Join the list');r.appendChild(b)}).catch(function(){r.textContent=T('Sorry, that did not work. Please try again.')})}
var af=document.getElementById('af');af&&af.addEventListener('submit',function(e){e.preventDefault();var v=af.querySelector('input').value.trim(),r=document.getElementById('ar');if(v.length<2)r.textContent=T('Type a town or postcode.');else hostArea(v,r)});

// area coverage checker: buttons with .covbtn (data-role host|cleaner)
(function(){var m;function open(role){close();m=document.createElement('div');m.className='covm';
m.innerHTML='<div class="covc" role="dialog"><button class="covx" type="button" aria-label="'+T('Close')+'">×</button><h2>'+T(role==='cleaner'?'Are hosts looking near you?':'Is my area covered?')+'</h2><label>'+T('Town or postcode')+'<input id="cq" autocomplete="off" maxlength="40"></label><label>'+T('Country')+'<select id="cc"><option value="uk">United Kingdom</option><option value="ro">Romania</option><option value="it">Italy</option><option value="">Other</option></select></label><button class="btn" id="cgo" type="button">'+T('Check')+'</button><p class="covr" id="cr" aria-live="polite"></p></div>';
document.body.appendChild(m);var q=m.querySelector('#cq'),c=m.querySelector('#cc'),r=m.querySelector('#cr');q.focus();
m.querySelector('.covx').onclick=close;m.onclick=function(e){if(e.target===m)close()};
function go(){var v=q.value.trim();if(v.length<2){r.textContent=T('Type a town or postcode.');return}if(role!=='cleaner'&&c.value==='uk')return hostArea(v,r);r.textContent='...';
fetch('/api/coverage?role='+role+'&c='+encodeURIComponent(c.value)+'&q='+encodeURIComponent(v)).then(function(x){return x.json()}).then(function(d){
 if(!d.ok){r.textContent=T(d.error||'Sorry, that did not work. Please try again.');return}
 var area=encodeURIComponent(v),co=encodeURIComponent(c.options[c.selectedIndex].text),msg,href,lab;
 if(role==='cleaner'){msg=d.n>0?T('Hosts near you are looking.'):T('No host enquiries near you yet. Sign up and we will tell you when one comes in.');href='for-cleaners.html?area='+area+'&country='+co+'#join';lab=T('Sign up')}
 else{msg=d.n>0?T('Cleaning teams signed up near you:')+' '+d.n:T('We are building a team near you.');href='contact.html?area='+area+'&country='+co;lab=d.n>0?T('Request a match'):T('Join the list')}
 r.innerHTML='';var s=document.createElement('b');s.textContent=msg;r.appendChild(s);var a=document.createElement('a');a.className='btn';a.href=href;a.textContent=lab;r.appendChild(document.createElement('br'));r.appendChild(a)}).catch(function(){r.textContent=T('Sorry, that did not work. Please try again.')})}
m.querySelector('#cgo').onclick=go;q.addEventListener('keydown',function(e){if(e.key==='Enter')go()})}
function close(){if(m){m.remove();m=null}}
document.querySelectorAll('.covbtn').forEach(function(b){b.addEventListener('click',function(){open(b.dataset.role)})});
// prefill from ?area= &country=
var P=new URLSearchParams(location.search),a=P.get('area'),k=P.get('country');
if(a){var i=document.querySelector('input[name=Where],input[name=Areas]');if(i)i.value=a.slice(0,80)}
var rf=P.get('ref');if(rf){var ta=document.querySelector('textarea');if(ta)ta.value="I'd like an introduction to "+rf.slice(0,40)+"."}
if(k){var j=document.querySelector('input[name=Country]');if(j)j.value=k.slice(0,60)}})();
})();
