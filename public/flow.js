/* Step-by-step forms. One <section class="st" data-t="Name"> per step; phone Back goes back a step; answers survive a reload. */
(function(){
var f=document.querySelector('form[data-flow]');if(!f)return;
var kind=f.dataset.flow,S=[].slice.call(f.querySelectorAll('.st')),cur=0,sent=false,KEY='cc_draft_'+kind,T=window.CC_T||function(s){return s},$=function(i){return document.getElementById(i)};
var bk=$('bk'),nx=$('nx'),go=$('go');
S.forEach(function(){$('prog').appendChild(document.createElement('i'))});$('stot').textContent=S.length;
function I(n){return'<svg class="i" aria-hidden="true"><use href="/icons.svg#'+n+'"/></svg>'}
function show(i,back){i=Math.max(0,Math.min(S.length-1,i));var ch=i!==cur;cur=i;
 S.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('bk',!!back)});
 [].forEach.call($('prog').children,function(b,k){b.classList.toggle('on',k<=i)});
 $('snum').textContent=i+1;$('sname').textContent=T(S[i].dataset.t);
 document.body.classList.toggle('go',i>0);bk.hidden=i===0;nx.hidden=i===S.length-1;go.hidden=i!==S.length-1;
 if(kind==='host')brief();if(ch){scrollTo({top:0,behavior:'instant'});var h=S[i].querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true})}}
/* answers */
function val(n){var e=f.elements[n];if(!e)return'';if(e.length!==undefined&&!e.tagName){var c=[].filter.call(e,function(x){return x.checked})[0];return c?c.value:''}return e.value.trim()}
/* checks */
function clearErr(q){q.classList.remove('bad');var e=q.querySelector('.fe');if(e)e.remove()}
function err(q,m){clearErr(q);q.classList.add('bad');var s=document.createElement('span');s.className='fe';s.setAttribute('role','alert');s.textContent=T(m);(q.querySelector('.ck span')||q).appendChild(s)}
var OKM=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function check(s){var bad=null;s.querySelectorAll('.q').forEach(function(q){clearErr(q);var m='',r=q.dataset.req;
  if(r==='pick'&&!q.querySelector('input:checked'))m='Please choose one.';
  else if(r==='tick'&&!q.querySelector('input:checked'))m=q.dataset.msg||'Please tick the box so we can store your details.';
  else if(r==='text'&&!q.querySelector('input').value.trim())m='Please fill this in.';
  else if(r==='phone'&&q.querySelector('input').value.replace(/\D/g,'').length<10)m='Please give a full mobile number, with at least 10 digits.';
  else if(r==='email'&&!OKM.test(q.querySelector('input').value.trim()))m='Please give a valid email address.';
  else if(r==='either'){var e=val('Email');if(!e&&!val('Phone'))m='Please give an email or a phone number, so we can reply.';else if(e&&!OKM.test(e))m='Please give a valid email address.'}
  if(m){err(q,m);bad=bad||q}});
 if(bad){bad.scrollIntoView({block:'center',behavior:'smooth'});var i=bad.querySelector('input:not([type=radio]):not([type=checkbox])');if(i)i.focus({preventScroll:true})}return!bad}
function next(){if(!check(S[cur]))return;history.pushState({s:cur+1},'');show(cur+1)}
addEventListener('cc-lang',function(){if(sent)return;$('sname').textContent=T(S[cur].dataset.t);if(kind==='host')brief()});
nx.onclick=next;bk.onclick=function(){if(history.state&&history.state.s)history.back();else show(cur-1,true)};
addEventListener('popstate',function(e){if(sent)return;var n=(e.state&&e.state.s)||0;show(n,n<cur)});
f.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.tagName==='INPUT'&&cur<S.length-1){e.preventDefault();e.target.blur();next()}});
/* keep a draft in this tab only */
function save(){var d={};[].forEach.call(f.elements,function(e){if(!e.name||e.name==='website')return;if(e.type==='radio'){if(e.checked)d[e.name]=e.value}else if(e.type==='checkbox'){if(e.checked)d[e.name]=1}else d[e.name]=e.value});try{sessionStorage.setItem(KEY,JSON.stringify(d))}catch(x){}}
function restore(){var d;try{d=JSON.parse(sessionStorage.getItem(KEY)||'null')}catch(x){}if(!d)return;[].forEach.call(f.elements,function(e){if(!e.name||d[e.name]===undefined)return;if(e.type==='radio')e.checked=e.value===d[e.name];else if(e.type==='checkbox')e.checked=true;else e.value=d[e.name]})}
f.addEventListener('input',function(e){var q=e.target.closest('.q');if(q&&q.classList.contains('bad'))clearErr(q);save();sync()});
/* small helpers on the page */
function sync(){var c=val('country');document.querySelectorAll('.mny').forEach(function(m){m.classList.toggle('gb',c==='United Kingdom')});var dd=$('dbsq');if(dd)dd.hidden=val('dbs')!=='yes'}
document.querySelectorAll('.agq button').forEach(function(b){b.onclick=function(){var w=b.dataset.w,set=[].filter.call(f.querySelectorAll('.ag input'),function(c){var we=/sat|sun/.test(c.dataset.d);return w==='all'||(w==='we'?we:!we)}),on=!set.every(function(c){return c.checked});set.forEach(function(c){c.checked=on});save()}});
function brief(){var p=['Beds','Turns','Extra'].map(val).filter(Boolean).map(T),b=$('brief');if(!b)return;b.parentNode.hidden=!p.length;b.textContent=p.join(' · ')}
/* what gets sent */
function money(v){return v&&val('country')==='United Kingdom'&&/^\d/.test(v)?'£'+v:v}
function payload(){
 if(kind==='host'){var br=[['Property',val('Beds')],['Changeovers',val('Turns')],['Needs',val('Extra')]].filter(function(x){return x[1]}).map(function(x){return x[0]+': '+x[1]+'.'}).join(' '),k=val('Kit');
  return{kind:'host',website:val('website'),name:val('Name'),place:val('Where'),country:val('Country'),email:val('Email'),phone:val('Phone'),source:val('Found us'),kit:k,
   details:'Cleaning for: '+val('Needs')+'. How often: '+val('Often')+'. Starts: '+(val('Starts')||'-')+'. Target price per clean: '+(val('Budget')||'-')+'. '+[br,val('Details')].filter(Boolean).join(' ')+' Kit: '+(k==='host'?'host supplies':k==='cleaner'?'cleaner brings':'not sure')+'.'}}
 var o={avail:{},sk:[],kits:[],spec:[]};['website','name','phone','email','area','country','langs','ride','cant','extra','load','rate','laundry','dbs','ins','pid','exp','expnote','refby','weekly','r1n','r1p','r2n','r2p'].forEach(function(k){o[k]=val(k)});
 o.rate1=money(val('rate1'));o.rate2=money(val('rate2'));o.hourly=money(val('hourly'));o.dbsdate=o.dbs==='yes'?val('dbsdate'):'';o.consent=f.elements.consent.checked;if(f.elements.over18)o.over18=f.elements.over18.checked;o.lang=/^ro/.test(document.documentElement.lang)?'ro':'en';
 f.querySelectorAll('.ag input:checked').forEach(function(c){(o.avail[c.dataset.d]=o.avail[c.dataset.d]||[]).push(c.dataset.s)});
 f.querySelectorAll('input[data-kit]:checked').forEach(function(c){o.kits.push(c.dataset.kit)});
 f.querySelectorAll('input[data-k]:checked').forEach(function(c){o.sk.push(c.dataset.k)});f.querySelectorAll('input[data-sp]:checked').forEach(function(c){o.spec.push(c.dataset.sp)});return o}
/* The app is the main next step. The email they typed is left for the sign-in page, which sends the code by itself. */
function getApp(mail){return mail?'<p>'+T(kind==='host'?'Get the app to follow your request and message Adrian.':'Get the app to see what’s still needed and message Adrian.')+'</p><a class="btn getapp" href="/app'+(kind==='host'?'':/^ro/.test(document.documentElement.lang)?'#crew-ro':'#crew')+'">'+T('Get the app')+I('arrow-right')+'</a><p class="fine2">'+T('We email you a code to sign in, then show you how to put it on your home screen.')+'</p>':''}
/* The new cleaner can message Adrian straight away. The words are in English so he can read them. */
function hello(who){return'<p>'+T('Or say hello on WhatsApp. You can send a photo of your insurance certificate there too.')+'</p><a class="wa" target="_blank" rel="noopener" href="https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, I’ve just completed the joining form.'+(who?' My name is '+who+'.':''))+'"><em>'+I('message-circle')+'</em>'+T('WhatsApp Adrian')+I('arrow-right')+'</a><p class="fine2">'+T('Prefer email?')+' <a href="mailto:adrian@changeovercrew.co.uk">adrian@changeovercrew.co.uk</a></p>'}
function finish(){var who=val('name').slice(0,60),mail=val(kind==='host'?'Email':'email');sent=true;try{sessionStorage.removeItem(KEY)}catch(x){}
 var L=kind==='host'?['We read it and reply as soon as we can.','We look for cleaning teams that fit your place.','You start with a trial clean.']:['A quick call with Adrian','Two references','One paid trial clean'];
 var h='<div class="done" tabindex="-1"><div class="tk">'+I('check')+'</div><h2>'+T(kind==='host'?'Thank you. We have it.':'Thank you. We have your details.')+'</h2><p>'+T(kind==='host'?'Here is what happens next.':'Adrian will be in touch by WhatsApp or phone within 48 hours.')+'</p><ol class="nxt">'+L.map(function(x,i){return'<li><b>'+(i+1)+'</b><span>'+T(x)+'</span></li>'}).join('')+'</ol>'+getApp(mail)+(kind==='host'?'':hello(who))+'<p class="fine2">'+T(kind==='host'?'A cleaner only gets your details once you book. Then you each see the other’s first name and number.':'We can’t promise any amount of work yet, as we’re just starting.')+'</p></div>';
 document.body.classList.add('go','fin');f.innerHTML=h;var g=f.querySelector('.getapp');if(g)g.onclick=function(){try{localStorage.setItem('cc_new',mail)}catch(x){}};f.firstChild.focus({preventScroll:true});scrollTo({top:0,behavior:'instant'})}
f.addEventListener('submit',function(e){e.preventDefault();if(go.disabled)return;
 for(var i=0;i<S.length;i++){if(!check(S[i])){if(i!==cur){show(i,true);check(S[i])}return}}
 var lab=go.querySelector('span'),old=lab.textContent,ge=$('ge');ge.textContent='';go.disabled=true;lab.textContent=T('Sending...');
 fetch(kind==='host'?'/api/enquiry':'/api/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload())}).then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'x');finish()})
 .catch(function(x){go.disabled=false;lab.textContent=old;ge.textContent=x.message&&x.message!=='x'&&x.name!=='TypeError'&&x.name!=='SyntaxError'?T(x.message):T('Sorry, that did not send. Please try again in a moment.');ge.scrollIntoView({block:'center'})})});
if(!/[?&](area|country|ref)=/.test(location.search))restore();
sync();show((history.state&&history.state.s)||0);
})();
