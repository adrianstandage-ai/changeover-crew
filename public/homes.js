/* Cleaning at home page: the levels of clean and the enquiry.
   THE ONE PLACE for level names, prices and what's in them. price is pounds an hour; leave it null and no price shows. */
(function(){var LEVELS=[
 {name:'Essentials',price:null,say:'The rooms you use every day.',has:4,kit:'host',kitSay:'You have the hoover and products.'},
 {name:'Plus',price:null,say:'Your cleaner brings the products, so there’s nothing to buy.',has:6,kit:'unsure',kitSay:'Your cleaner brings the products. You have a hoover.',pick:true},
 {name:'Complete',price:null,say:'A very experienced cleaner, with all their own kit.',has:8,kit:'cleaner',kitSay:'Your cleaner brings everything, hoover too.'},
 {name:'Made to fit',say:'Tap what you’d like done. Tell us anything else in the form.',custom:true}];
// each level is the first "has" of these
var JOBS=[['Kitchen','the kitchen'],['Bathroom','the bathroom'],['Dusting','dusting'],['Floors','the floors'],['Beds changed','changing the beds'],['Inside windows','inside windows'],['Ironing','the ironing'],['Inside the fridge','inside the fridge']];
var $=function(i){return document.getElementById(i)},f=$('hf'),er=$('he'),b=f.querySelector('[type=submit]'),v=function(n){return f.elements[n].value.trim()},ticked={},now=0;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function list(a){return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]}
function jobs(){var l=LEVELS[now];return JOBS.filter(function(x,i){return l.custom?ticked[x[1]]:i<l.has}).map(function(x){return x[1]})}
function kit(){var l=LEVELS[now];return l.custom?v('kit'):l.kit}
LEVELS.forEach(function(l,i){var lab=el('label'),r=el('input');r.type='radio';r.name='level';r.value=l.name;r.setAttribute('form','hf');if(l.pick){r.checked=true;now=i}r.addEventListener('change',function(){now=i;pane()});lab.append(r,el('span','',l.name));$('tabs').appendChild(lab)});
function pane(){var l=LEVELS[now];$('lp').style.visibility=l.pick?'visible':'hidden';$('ln').textContent=l.name;$('ls').textContent=l.say;
 var p=$('lc');p.hidden=!l.price;if(l.price){p.textContent='';p.append(el('small','','from '),'£'+l.price,el('small','',' an hour'))}
 var u=$('lj');u.textContent='';u.classList.toggle('mine',!!l.custom);
 JOBS.forEach(function(x,i){var li=el('li'),into=li;
  if(l.custom){into=el('label');var c=el('input');c.type='checkbox';c.checked=!!ticked[x[1]];c.addEventListener('change',function(){ticked[x[1]]=c.checked;show()});into.appendChild(c);li.appendChild(into)}
  else{li.className=i<l.has?'in':'out';if(i>=l.has)li.setAttribute('aria-label','Not included: '+x[0])}
  into.appendChild(el('span','',x[0]));u.appendChild(li)});
 $('lk').textContent=l.custom?'':l.kitSay;$('lb').textContent=l.custom?'Tell us the rest':'Ask for '+l.name;$('kq').hidden=!l.custom;show()}
function show(){var l=LEVELS[now],j=jobs();
 $('pj').textContent=l.custom?'Made to fit'+(j.length?': '+list(j)+'.':'. Tell us what you need below.'):'You’ve picked '+l.name+'.';
 $('hw').href='https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, I’m after a regular cleaner at home'+(v('place')?' in '+v('place'):'')+'. '+v('often')+', '+v('beds')+'. '+l.name+(l.custom&&j.length?': '+list(j):'')+'.')}
f.addEventListener('input',show);f.addEventListener('change',show);pane();
function bad(n,m){er.textContent=m;f.elements[n].focus()}
f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;er.textContent='';var h=v('how'),mail=/@/.test(h),j=jobs(),l=LEVELS[now];
 if(!v('place'))return bad('place','Please tell us your town or postcode.');
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'home',website:v('website'),name:v('name'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,kit:kit(),source:'Home cleaning page',details:'Regular cleaning at home. Level: '+l.name+(l.price?' (from £'+l.price+' an hour)':'')+'. '+v('often')+'. '+v('beds')+'. '+(j.length?'Would hand over: '+list(j)+'. ':'')+({host:'Has a hoover and products.',cleaner:'Cleaner to bring the hoover and products.',unsure:l.custom?'Has some of the hoover and products.':'Cleaner to bring the products, has a hoover.'}[kit()])+(v('more')?' '+v('more'):'')})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');var o=document.createElement('div');o.className='ok';o.tabIndex=-1;o.innerHTML='<h3>Thank you. We have it.</h3><p>We’ll get back to you as soon as we can.</p><p>Get the app to follow your request, book and message Adrian.</p><a class="btn dark getapp" href="/app#home">Get the app</a><p class="sm">We email you a code to sign in, then show you how to put it on your home screen.</p><p class="sm">Or <a href="'+$('hw').href+'" target="_blank" rel="noopener">say hello on WhatsApp</a>.</p>';f.replaceWith(o);o.querySelector('.getapp').onclick=function(){try{if(mail)localStorage.setItem('cc_new',h)}catch(x){}};o.focus()})
 .catch(function(y){b.disabled=false;b.textContent='Ask for a cleaner';er.textContent=y.name==='Error'&&y.message?y.message:'Sorry, that didn’t send. Please try again, or ring us.'})});
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)$('ha').textContent=list(n)}).catch(function(){})})();
