/* Cleaning at home page: jobs crossed off the list, the cost slider and the enquiry. */
(function(){var $=function(i){return document.getElementById(i)},f=$('hf'),er=$('he'),b=f.querySelector('[type=submit]'),v=function(n){return f.elements[n].value.trim()};
function jobs(){return [].map.call(document.querySelectorAll('.off input:checked'),function(x){return x.value})}
function list(a){return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]}
function show(){var j=jobs(),p=$('pj');if(!p)return;p.hidden=!j.length;p.textContent=j.length?'Off your list: '+list(j)+'.':'';
 $('tally').textContent=j.length?'Hand over '+(j.length>1?'these '+j.length:'this one'):'Ask for a cleaner';
 $('hw').href='https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, I’m after a regular cleaner at home'+(v('place')?' in '+v('place'):'')+'. '+v('often')+', '+v('beds')+'.'+(j.length?' I’d like help with '+list(j)+'.':''))}
document.addEventListener('change',show);f.addEventListener('input',show);show();
// 10% on top, the total rounded up to the next pound, never less than £3. Same sums as the front page
var c=$('cr2');function cost(){var p=+c.value,t=Math.max(p+3,Math.ceil(p*11/10-1e-9));$('ca').textContent=p;$('cf').textContent=t-p;$('ct').textContent=t;c.style.setProperty('--v',(p-20)/.8+'%');c.setAttribute('aria-valuetext','£'+p)}c.addEventListener('input',cost);cost();
function bad(n,m){er.textContent=m;f.elements[n].focus()}
f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;er.textContent='';var h=v('how'),mail=/@/.test(h),j=jobs();
 if(!v('place'))return bad('place','Please tell us your town or postcode.');
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'home',website:v('website'),name:v('name'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,kit:v('kit'),source:'Home cleaning page',details:'Regular cleaning at home. '+v('often')+'. '+v('beds')+'. '+(j.length?'Would hand over: '+list(j)+'. ':'')+({host:'Has a hoover and products.',cleaner:'Cleaner to bring the hoover and products.',unsure:'Has some of the hoover and products.'}[v('kit')])+(v('more')?' '+v('more'):'')})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');var o=document.createElement('div');o.className='ok';o.tabIndex=-1;o.innerHTML='<h3>Thank you. We have it.</h3><p>We’ll get back to you as soon as we can.</p><p>Get the app to follow your request, book and message Adrian.</p><a class="btn dark getapp" href="/app#home">Get the app</a><p class="sm">We email you a code to sign in, then show you how to put it on your home screen.</p><p class="sm">Or <a href="'+$('hw').href+'" target="_blank" rel="noopener">say hello on WhatsApp</a>.</p>';f.replaceWith(o);o.querySelector('.getapp').onclick=function(){try{if(mail)localStorage.setItem('cc_new',h)}catch(x){}};o.focus()})
 .catch(function(y){b.disabled=false;b.textContent='Ask for a cleaner';er.textContent=y.name==='Error'&&y.message?y.message:'Sorry, that didn’t send. Please try again, or ring us.'})});
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)$('ha').textContent=list(n)}).catch(function(){})})();
