(function(){
var n=document.querySelector('.nav');var sk=document.querySelector('.sticky');function s(){sk&&sk.classList.toggle("show",scrollY>520);n&&n.classList.toggle('solid',!!(scrollY>40||n.dataset.solid))}s();addEventListener('scroll',s,{passive:true});
var io=new IntersectionObserver(function(e){e.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.12});
document.querySelectorAll('.rv').forEach(function(el,i){el.style.transitionDelay=(i%4)*80+'ms';io.observe(el)});
var mn=document.querySelector('.menu'),bg=document.querySelector('.burger');
function om(o){mn.classList.toggle('open',o);document.body.style.overflow=o?'hidden':'';bg.setAttribute('aria-expanded',o)}
bg&&bg.addEventListener('click',function(){om(true)});document.querySelector('.menu .x').addEventListener('click',function(){om(false)});
mn.addEventListener('click',function(e){if(e.target.tagName==='A')om(false)});addEventListener('keydown',function(e){if(e.key==='Escape')om(false)});
var pars=document.querySelectorAll('.par');function pp(){pars.forEach(function(p){var r=p.parentNode.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;p.style.transform='translateY('+((r.top+r.height/2-innerHeight/2)*-.12)+'px)'})}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){addEventListener('scroll',pp,{passive:true});pp()}
// brief builder
var st={beds:'1 bed',turns:'A few a month',extra:'Linen and laundry'};
document.querySelectorAll('.opts').forEach(function(g){g.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');st[g.dataset.k]=b.textContent;upd()})});
function upd(){var r=document.getElementById('brief');if(!r)return;
var txt=st.beds+', '+st.turns.toLowerCase()+' changeovers, '+st.extra.toLowerCase();
r.innerHTML='<strong>Your brief:</strong> '+txt+'. We pass this to the teams that fit, so nobody asks you the same questions twice.';
var m=document.getElementById('msg');if(m&&!m.dataset.edited)m.value='Property: '+st.beds+'. Changeovers: '+st.turns+'. Needs: '+st.extra+'.'}
var m=document.getElementById('msg');if(m)m.addEventListener('input',function(){m.dataset.edited=1});upd();
// forms: send to /api/enquiry
document.querySelectorAll('form[data-kind]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();
var btn=f.querySelector('button[type=submit]'),d={},k=f.dataset.kind;new FormData(f).forEach(function(v,key){d[key]=v});
var map={Name:'name',Business:'business',Email:'email',Phone:'phone',Where:'place',Areas:'place',Contact:'email',Details:'details',Country:'country',Experience:'details','Found us':'source',Insurance:'insurance',website:'website'};
var o={kind:k};Object.keys(d).forEach(function(x){var m=map[x]||x;o[m]=o[m]?o[m]+' | '+d[x]:d[x]});
if(k==='cleaner'){o.details='Insurance: '+(d.Insurance||'')+'. '+(d.Experience||'');o.phone=/@/.test(d.Contact||'')?'':d.Contact;o.email=/@/.test(d.Contact||'')?d.Contact:''}
var old=btn.textContent;btn.disabled=true;btn.textContent='Sending...';
fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)}).then(function(r){return r.json()}).then(function(r){
 if(r.ok){f.innerHTML='<div class="result" style="font-size:20px"><strong>Thank you.</strong> We have your details. A real person will reply soon.</div>'}else{throw new Error(r.error||'x')}})
.catch(function(er){btn.disabled=false;btn.textContent=old;var m=f.querySelector('.err')||f.appendChild(document.createElement('p'));m.className='err small';m.style.color='#c0392b';m.textContent=(er.message&&er.message!=='x'&&er.message!=='Failed to fetch')?er.message:'Sorry, that did not send. Please try again in a moment.'})})});
})();
