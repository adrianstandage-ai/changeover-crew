/* Cleaning at home page: the price for a visit, and the enquiry.
   THE ONE PLACE for home cleaning prices. Pounds a visit, shown as "from", with our margin already in. null shows "Ask us". */
(function(){var SIZES=[
 {tab:'1 bed',name:'1-bed home',beds:1,price:50},
 {tab:'2 bed',name:'2-bed home',beds:2,price:70,pick:true},
 {tab:'3 bed',name:'3-bed home',beds:3,price:90},
 {tab:'4 bed',name:'4-bed home',beds:4,price:125,noBeds:95},
 {tab:'Some rooms',name:'Just some rooms',price:50,some:true},
 {tab:'5+ bed',name:'Home with 5 or more bedrooms',beds:5,price:null}];
// price: added to the visit. hourly: charged by the hour on top. neither: we price it for you
var EXTRAS=[{name:'Oven',price:35},{name:'Fridge and freezer',note:'Emptied, cleaned, put back',price:20},{name:'Inside windows',price:15},{name:'Ironing',hourly:24},{name:'Laundry'}];
var ROOMS=[['Kitchen','Worktops, hob, sink, cupboard fronts and floor'],['Bathrooms and toilets','Bath, shower glass polished, toilet, basin and floor'],['Living rooms','Dusted, tidied and hoovered'],['Hallway, stairs and porch','Hoovered or mopped, handrails wiped'],['Bedrooms','Dusted, beds made or changed, floors done']];
var $=function(i){return document.getElementById(i)},f=$('hf'),er=$('he'),b=f.querySelector('[type=submit]'),v=function(n){return f.elements[n].value.trim()},rooms={},extra={},now=0;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function list(a){return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]}
function noBeds(){return !!SIZES[now].noBeds&&$('nbx').checked}
function picked(){return ROOMS.filter(function(r){return rooms[r[0]]}).map(function(r){return r[0].toLowerCase()})}
function extras(){return EXTRAS.filter(function(x){return extra[x.name]})}
function base(){var s=SIZES[now];return noBeds()?s.noBeds:s.price}
function total(){return base()&&extras().reduce(function(t,x){return t+(x.price||0)},base())}
function what(){var s=SIZES[now],r=picked();return s.name+(noBeds()?' without the bedrooms':'')+(s.some&&r.length?': '+list(r):'')}
function price(p,into){into.textContent='';if(p)into.append(el('small','','from '),'£'+p,el('small','',' a visit'));else into.textContent='Ask us'}
function row(name,note,right,on,set){var li=el('li'),l=el('label'),c=el('input'),s=el('span','',name);c.type='checkbox';c.checked=!!on;c.addEventListener('change',function(){set(c.checked);show()});if(note)s.appendChild(el('small','',note));l.append(c,s);if(right)l.appendChild(el('em','',right));li.appendChild(l);return li}
SIZES.forEach(function(s,i){var lab=el('label'),r=el('input');r.type='radio';r.name='size';r.value=s.name;r.setAttribute('form','hf');if(s.pick){r.checked=true;now=i}r.addEventListener('change',function(){now=i;pane()});lab.append(r,el('span','',s.tab));$('tabs').appendChild(lab)});
EXTRAS.forEach(function(x){$('lx').appendChild(row(x.name,x.note,x.price?'+£'+x.price:x.hourly?'£'+x.hourly+' an hour':'Ask us',false,function(on){extra[x.name]=on}))});
function pane(){var s=SIZES[now],u=$('lj');$('nb').hidden=!s.noBeds;u.textContent='';
 ROOMS.forEach(function(r){if(r[0]==='Bedrooms'&&noBeds())return;var name=r[0]==='Bedrooms'&&s.beds?(s.beds===1?'Bedroom':s.beds<5?s.beds+' bedrooms':'Bedrooms'):r[0];
  if(s.some)u.appendChild(row(r[0],r[1],'',rooms[r[0]],function(on){rooms[r[0]]=on}));
  else{var li=el('li','in'),t=el('span','',name);t.appendChild(el('small','',r[1]));li.appendChild(t);u.appendChild(li)}});
 $('ls').textContent=s.some?'Tap the rooms you want done.':s.price?'What’s included:':'Tell us about it below and we’ll price it for you. A regular clean covers:';
 $('lk').textContent=s.some||s.noBeds?'':'Want a room left out? Just tell us.';show()}
function show(){var x=extras(),t=total();price(base(),$('lc'));price(t,$('tt'));
 $('tp').textContent=x.filter(function(e){return !e.price}).map(function(e){return e.hourly?'Plus ironing at £'+e.hourly+' an hour.':'Plus laundry, we’ll give you a price.'}).join(' ');
 var names=x.map(function(e){return e.name.toLowerCase()});
 $('pj').textContent=what()+(names.length?'. Extras: '+list(names):'')+(t?'. From £'+t+' a visit.':'. We’ll give you a price.');
 $('hw').href='https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, I’m after a regular cleaner at home'+(v('place')?' in '+v('place'):'')+'. '+v('often')+'. '+$('pj').textContent)}
$('nbx').addEventListener('change',pane);f.addEventListener('input',show);f.addEventListener('change',show);pane();
function bad(n,m){er.textContent=m;f.elements[n].focus()}
f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;er.textContent='';var h=v('how'),mail=/@/.test(h),j=$('pj').textContent;
 if(!v('place'))return bad('place','Please tell us your town or postcode.');
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'home',website:v('website'),name:v('name'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,kit:v('kit'),source:'Home cleaning page',details:'Regular cleaning at home. '+v('often')+'. '+j+(j.slice(-1)==='.'?' ':'. ')+{host:'Has a hoover and products.',cleaner:'Cleaner to bring the hoover and products.',unsure:'Has some of the hoover and products.'}[v('kit')]+(v('more')?' '+v('more'):'')})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');var o=document.createElement('div');o.className='ok';o.tabIndex=-1;o.innerHTML='<h3>Thank you. We have it.</h3><p>We’ll get back to you as soon as we can.</p><p>Get the app to follow your request, book and message Adrian.</p><a class="btn dark getapp" href="/app#home">Get the app</a><p class="sm">We email you a code to sign in, then show you how to put it on your home screen.</p><p class="sm">Or <a href="'+$('hw').href+'" target="_blank" rel="noopener">say hello on WhatsApp</a>.</p>';f.replaceWith(o);o.querySelector('.getapp').onclick=function(){try{if(mail)localStorage.setItem('cc_new',h)}catch(x){}};o.focus()})
 .catch(function(y){b.disabled=false;b.textContent='Ask for a cleaner';er.textContent=y.name==='Error'&&y.message?y.message:'Sorry, that didn’t send. Please try again, or ring us.'})});
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)$('ha').textContent=list(n)}).catch(function(){})})();
