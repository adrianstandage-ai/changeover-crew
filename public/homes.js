/* Cleaning at home page: the price for a visit, and the enquiry.
   THE ONE PLACE for home cleaning prices. Pounds a visit, shown as "from". price is the main house, beds is with the bedrooms too. null shows "Ask us". */
(function(){var SIZES=[
 {name:'1-bed home',x:0,price:50,note:'Bedroom included',hasBed:true},
 {name:'2-bed home',x:1,price:55,beds:70,pick:true},
 {name:'3-bed home',x:2,price:70,beds:90},
 {name:'4-bed home',x:3,price:95,beds:125},
 {name:'Just some rooms',x:0,price:50,note:'You choose which',some:true},
 {name:'5 or more bedrooms',price:null}];
// price: added to the visit. bySize: the same, for a 1, 2, 3 and 4 bed. hourly: charged by the hour on top. none of these: we price it for you.
// only one extra in the same group can be ticked. does: what "What it involves" shows
var EXTRAS=[
 {name:'Inside kitchen cupboards',bySize:[20,25,35,50],does:['Everything taken out','Shelves and insides wiped','Out-of-date food put to one side for you to decide on','Everything put back']},
 {name:'Kitchen sort-out',note:'Cupboards reorganised',does:['Pots, pans and food grouped the way you like','Tell us what’s bothering you and we’ll price it']},
 {name:'Fridge and freezer',bySize:[15,20,25,30],does:['Food taken out','Shelves, drawers and door racks washed','Inside and door seals wiped','Food put back','Defrost the freezer first if it’s iced up']},
 {name:'Inside windows',bySize:[15,20,30,40],does:['Inside of the glass cleaned','Sills and handles wiped','Frames dusted and wiped']},
 {name:'Single oven',price:35,group:'oven',does:['Shelves and trays taken out and degreased','Inside of the oven cleaned','Door glass, frame and handle cleaned','Outside and controls wiped']},
 {name:'Double or range oven',price:55,group:'oven',does:['Shelves and trays taken out and degreased','Every oven inside cleaned','Door glass, frames and handles cleaned','Outside and controls wiped']},
 {name:'Ironing',hourly:24,does:['Ironed and folded or hung','Leave the iron and board out']},
 {name:'Laundry',does:['Tell us what you need washed and dried, and we’ll price it']}];
// the least each visit covers
var ROOMS=[
 ['Kitchen',['Worktops and splashback wiped','Hob cleaned','Sink and taps cleaned','Cupboard and appliance fronts wiped','Bins emptied','Floor hoovered and mopped']],
 ['Bathrooms and toilets',['Toilets cleaned inside and out','Bath and shower cleaned','Shower glass polished','Basin, taps and mirrors shined','Floor mopped']],
 ['Living room',['Surfaces dusted','Cushions straightened','Floor hoovered']],
 ['Hallway, stairs and porch',['Hoovered, hard floors mopped','Handrail wiped']],
 ['Bedrooms',['Have them tidy first','Dusted and hoovered']]];
var $=function(i){return document.getElementById(i)},f=$('hf'),er=$('he'),b=f.querySelector('[type=submit]'),v=function(n){return f.elements[n].value.trim()},rooms={},extra={},withBeds=false,now=0,cards=[];
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function list(a){return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]}
function addBeds(s){return !!s.beds&&withBeds}
function picked(){return ROOMS.filter(function(r){return rooms[r[0]]}).map(function(r){return r[0].toLowerCase()})}
function extras(){return EXTRAS.filter(function(x){return extra[x.name]})}
function base(s){return addBeds(s)?s.beds:s.price}
function cost(x,s){return x.bySize?x.bySize[s.x]:x.price}
function total(){var s=SIZES[now],p=base(s);return p&&extras().reduce(function(t,x){return t+(cost(x,s)||0)},p)}
function what(){var s=SIZES[now],r=picked();return s.name+(s.beds?(withBeds?' with the bedrooms':', main house'):'')+(s.some&&r.length?': '+list(r):'')}
function price(p,into,after){into.textContent='';if(p)into.append(el('small','','from '),'£'+p,el('small','',after||''));else into.textContent='Ask us'}
function tick(name,note,right,set){var l=el('label'),c=el('input'),s=el('span','',name);c.type='checkbox';c.addEventListener('change',function(){set(c.checked);show()});if(note)s.appendChild(el('small','',note));l.append(c,s);if(right)l.appendChild(el('em','',right));return l}
SIZES.forEach(function(s,i){var card=el('div','size'),head=el('label','head'),r=el('input'),n=el('span','n',s.name),p=el('span','p'),sub=el('small'),more=el('div','more'),d=el('details'),beds;
 r.type='radio';r.name='size';r.value=s.name;r.setAttribute('form','hf');if(s.pick){r.checked=true;now=i}r.addEventListener('change',function(){now=i;show()});n.appendChild(sub);head.append(r,n,p);card.appendChild(head);
 if(s.beds){var t=tick('Add the bedrooms','','+£'+(s.beds-s.price),function(on){withBeds=on});t.className='bedadd';beds=t.firstChild;more.appendChild(t)}
 if(s.some){var u=el('ul','jobs');ROOMS.forEach(function(x){var li=el('li');li.appendChild(tick(x[0],'','',function(on){rooms[x[0]]=on}));u.appendChild(li)});more.appendChild(u)}
 card.appendChild(more);d.appendChild(el('summary','','See what’s included'));
 var bedList;ROOMS.forEach(function(x){var isBed=x[0]==='Bedrooms',box=el('div'),u=el('ul');if(isBed&&!s.beds&&!s.hasBed&&!s.some&&s.price)return;
  box.appendChild(el('h4','',isBed&&s.hasBed?'Bedroom':x[0]));x[1].forEach(function(y){u.appendChild(el('li','',y))});box.appendChild(u);if(isBed&&s.beds)bedList=box;d.appendChild(box)});
 d.appendChild(el('p','not',s.price?'Oven, fridge, inside cupboards, windows, ironing and laundry are extras.':'Tell us about your home and we’ll price it for you.'));
 card.appendChild(d);$('sizes').appendChild(card);cards.push({s:s,card:card,p:p,sub:sub,more:more,beds:beds,bedList:bedList,radio:r})});
var ex=EXTRAS.map(function(x){var li=el('li'),l=tick(x.name,x.note,' ',function(on){extra[x.name]=on;if(on&&x.group)ex.forEach(function(o){if(o.x!==x&&o.x.group===x.group){o.box.checked=false;extra[o.x.name]=false}})}),d=el('details'),u=el('ul');
 x.does.forEach(function(y){u.appendChild(el('li','',y))});d.append(el('summary','','What it involves'),u);li.append(l,d);$('lx').appendChild(li);return {x:x,box:l.firstChild,em:l.querySelector('em')}});
function show(){var x=extras(),t=total(),s=SIZES[now];
 cards.forEach(function(c,i){c.card.classList.toggle('on',i===now);c.more.hidden=i!==now||!c.more.firstChild;price(base(c.s),c.p);
  c.sub.textContent=c.s.beds?(withBeds?'With the bedrooms':'Main house. £'+c.s.beds+' with bedrooms'):c.s.note||'';if(c.beds)c.beds.checked=withBeds;if(c.bedList)c.bedList.hidden=!withBeds});
 ex.forEach(function(o){var p=cost(o.x,s);o.em.textContent=p?'+£'+p:o.x.hourly?'£'+o.x.hourly+' an hour':'Ask us'});
 price(t,$('tt'),' a visit');$('tw').textContent='Your visit: '+what();
 $('tp').textContent=t?x.filter(function(e){return !cost(e,s)}).map(function(e){return e.hourly?'Plus ironing at £'+e.hourly+' an hour.':'Plus '+e.name.toLowerCase()+', we’ll give you a price.'}).join(' '):'';
 var names=x.map(function(e){return e.name.toLowerCase()});
 $('pj').textContent=what()+(names.length?'. Extras: '+list(names):'')+(t?'. From £'+t+' a visit.':'. We’ll give you a price.');
 $('hw').href='https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, I’m after a regular cleaner at home'+(v('place')?' in '+v('place'):'')+'. '+v('often')+'. '+$('pj').textContent)}
f.addEventListener('input',show);f.addEventListener('change',show);show();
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
