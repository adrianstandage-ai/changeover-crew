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
var $=function(i){return document.getElementById(i)},qz=$('qz'),box=$('qz-body'),A={extra:{},rooms:{},days:{},you:{}},step=0,sent=false,busy=false;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function list(a){return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]}
function size(){return A.size}
function extras(){return EXTRAS.filter(function(x){return A.extra[x.name]})}
function cost(x){return x.bySize?(size().x==null?null:x.bySize[size().x]):x.price}
function base(){var s=size();return s.beds&&A.beds?s.beds:s.price}
function total(){var p=base();return p&&extras().reduce(function(t,x){return t+(cost(x)||0)},p)}
function rooms(){return ROOMS.filter(function(r){return A.rooms[r[0]]}).map(function(r){return r[0].toLowerCase()})}
function home(){var s=size(),r=rooms();return s.name+(s.beds?(A.beds?' with the bedrooms':', main house'):'')+(s.some&&r.length?': '+list(r):'')}
function price(p,into,after){into.textContent='';if(p)into.append(el('small','','from '),'£'+p,el('small','',after||''));else into.textContent='Ask us'}
// the cards on the page
SIZES.forEach(function(s){var card=el('div','size'),head=el('button','head'),n=el('span','n',s.name),p=el('span','p'),d=el('details');head.type='button';
 n.appendChild(el('small','',s.beds?'Main house. £'+s.beds+' with bedrooms':s.note||''));price(s.price,p);head.append(n,p,el('span','go','Get my quote →'));head.addEventListener('click',function(){open(s)});
 d.appendChild(el('summary','','See what’s included'));
 ROOMS.forEach(function(x){var bed=x[0]==='Bedrooms',u=el('ul');if(bed&&!s.beds&&!s.hasBed&&!s.some&&s.price)return;d.appendChild(el('h4','',bed&&s.hasBed?'Bedroom':bed&&s.beds?'Bedrooms, if you add them':x[0]));x[1].forEach(function(y){u.appendChild(el('li','',y))});d.appendChild(u)});
 d.appendChild(el('p','not',s.price?'Oven, fridge, inside cupboards, windows, ironing and laundry are extras.':'Tell us about your home and we’ll price it for you.'));
 card.append(head,d);$('sizes').appendChild(card)});
// the questions
function steps(){var s=size(),a=[];if(s.beds)a.push(beds);if(s.some)a.push(which);return a.concat(baths,addons,often,quick,you)}
function open(s){if(sent){A={extra:{},rooms:{},days:{},you:{}};sent=false}A.size=s;step=0;qz.hidden=false;document.documentElement.style.overflow='hidden';history.pushState({qz:0},'');draw()}
function shut(){qz.hidden=true;document.documentElement.style.overflow=''}
function next(){step++;history.pushState({qz:step},'');draw()}
var collapsing=false;
addEventListener('popstate',function(e){var s=e.state;if(qz.hidden)return;if(collapsing){collapsing=false;return}if(s&&s.qz!=null&&!sent){step=Math.min(s.qz,steps().length-1);draw()}else shut()});
$('qz-back').addEventListener('click',function(){history.back()});
$('qz-x').addEventListener('click',function(){var s=history.state;shut();if(s&&s.qz!=null)history.go(-(s.qz+1))});
addEventListener('keydown',function(e){if(e.key==='Escape'&&!qz.hidden)$('qz-x').click()});
function sum(){var t=total(),x=extras();$('qz-what').textContent=home()+(A.baths?' · '+A.baths+(A.baths==='1'?' bathroom':' bathrooms'):'')+(x.length?' · '+x.length+(x.length>1?' extras':' extra'):'')+(A.often?' · '+A.often.toLowerCase():'');price(t,$('qz-total'))}
function draw(){var s=steps();box.textContent='';box.scrollTop=0;$('qz-bar').style.width=(step+1)/s.length*100+'%';$('qz-sum').hidden=false;$('qz-back').hidden=false;s[step]();sum();var h=box.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true})}
function ask(q,note){box.appendChild(el('h3','',q));if(note)box.appendChild(el('p','qz-note',note))}
function big(label,small,on,pick){var b=el('button','qz-big',label);b.type='button';if(small)b.appendChild(el('small','',small));if(on)b.classList.add('on');b.addEventListener('click',function(){if(busy)return;busy=true;pick();b.parentNode.querySelectorAll('.qz-big').forEach(function(o){o.classList.toggle('on',o===b)});sum();setTimeout(function(){busy=false;next()},160)});box.appendChild(b)}
function tick(label,right,on,set){var l=el('label','qz-tick'),c=el('input'),s=el('span','',label);c.type='checkbox';c.checked=!!on;c.addEventListener('change',function(){set(c.checked);sum()});l.append(c,s);if(right)l.appendChild(el('em','',right));return l}
function onward(label,check){var b=el('button','qz-go',label||'Next');b.type='button';b.addEventListener('click',function(){if(!check||check())next()});box.appendChild(b)}
function beds(){var s=size();ask('Bedrooms too?','Have them tidy first. They get dusted and hoovered.');big('Main house only','from £'+s.price,A.beds===false,function(){A.beds=false});big('With the bedrooms','from £'+s.beds,A.beds===true,function(){A.beds=true})}
function which(){ask('Which rooms?');ROOMS.forEach(function(r){box.appendChild(tick(r[0],'',A.rooms[r[0]],function(on){A.rooms[r[0]]=on}))});var er=el('p','qz-er');box.appendChild(er);onward('',function(){if(rooms().length)return true;er.textContent='Tick at least one room.'})}
function baths(){ask('Your kitchen and bathrooms','They get the most time.');var er=el('p','qz-er');
 pills([['kitchen','How big is the kitchen?',['Small','Average','Large']],['baths','Bathrooms and toilets',['1','2','3 or more']]],er);
 box.appendChild(er);onward('',function(){if(A.kitchen&&A.baths)return true;er.textContent='Tap one answer for each.'})}
function pills(qs,er){qs.forEach(function(q){var f=el('fieldset'),w=el('div','qz-pills');f.appendChild(el('legend','',q[1]));q[2].forEach(function(o){var l=el('label'),r=el('input');r.type='radio';r.name=q[0];r.checked=A[q[0]]===o;r.addEventListener('change',function(){A[q[0]]=o;er.textContent='';sum()});l.append(r,el('span','',o));w.appendChild(l)});f.appendChild(w);box.appendChild(f)})}
function addons(){ask('Anything extra?','Tap to add. The total changes as you go.');var all=[];
 EXTRAS.forEach(function(x){var p=cost(x),t=tick(x.name,p?'+£'+p:x.hourly?'£'+x.hourly+' an hour':'Ask us',A.extra[x.name],function(on){A.extra[x.name]=on;if(on&&x.group)all.forEach(function(o){if(o.x!==x&&o.x.group===x.group){o.c.checked=false;A.extra[o.x.name]=false}})}),d=el('details'),u=el('ul');all.push({x:x,c:t.firstChild});x.does.forEach(function(y){u.appendChild(el('li','',y))});d.append(el('summary','','What it involves'),u);box.append(t,d)});onward()}
function often(){ask('How often?');['Every week','Every two weeks','Not sure yet'].forEach(function(n){big(n,'',A.often===n,function(){A.often=n})})}
var QUICK=[['pets','Any pets?',['No pets','We have pets']],['kit','Hoover and products?',['Use mine','Bring them','I have some']],['state','How is it right now?',['Fairly tidy','Needs a catch-up']]];
function quick(){ask('A few quick ones','So we allow the right time.');var er=el('p','qz-er');
 pills(QUICK,er);
 box.appendChild(er);onward('',function(){if(A.pets&&A.kit&&A.state)return true;er.textContent='Tap one answer for each.'})}
function you(){ask('Last bit, about you');var f=el('form'),er=el('p','qz-er'),b=el('button','qz-go','Get my quote'),days=el('fieldset'),w=el('div','qz-pills');f.noValidate=true;er.setAttribute('role','alert');b.type='submit';days.appendChild(el('legend','','Best days'));
 ['Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(n){var l=el('label'),c=el('input');c.type='checkbox';c.checked=!!A.days[n];c.addEventListener('change',function(){A.days[n]=c.checked});l.append(c,el('span','',n));w.appendChild(l)});days.appendChild(w);f.appendChild(days);
 var hp=el('input','vh');hp.name='website';hp.tabIndex=-1;hp.autocomplete='off';hp.setAttribute('aria-hidden','true');f.appendChild(hp);
 [['name','Your name','name',120],['how','Your phone number or email','',200],['place','Your postcode or town','postal-code',160],['more','Anything else? (optional)','',600]].forEach(function(x){var i=el(x[0]==='more'?'textarea':'input');i.id='qz-'+x[0];i.name=x[0];i.maxLength=x[3];i.autocomplete=x[2]||'off';if(x[0]==='more')i.rows=3;i.value=A.you[x[0]]||'';i.addEventListener('input',function(){A.you[x[0]]=i.value});var l=el('label','qz-l',x[1]);l.htmlFor=i.id;f.append(l,i)});
 f.append(er,b,el('p','qz-note','We only use this to reply to you and find you a cleaner.'));box.appendChild(f);
 f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;send(f,b,er,hp.value)})}
function words(){var x=extras(),t=total(),d=Object.keys(A.days).filter(function(k){return A.days[k]});
 return ['Home: '+home(),'Kitchen: '+A.kitchen.toLowerCase(),'Bathrooms and toilets: '+A.baths,'Extras: '+(x.length?list(x.map(function(e){return e.name.toLowerCase()+(cost(e)?' (£'+cost(e)+')':e.hourly?' (£'+e.hourly+' an hour, on top)':' (price to work out)')})):'none'),'How often: '+A.often,'Pets: '+(A.pets==='No pets'?'no':'yes'),'Hoover and products: '+{'Use mine':'customer has them','Bring them':'cleaner to bring them','I have some':'customer has some'}[A.kit],'Home now: '+A.state.toLowerCase(),'Best days: '+(d.length?d.join(', '):'not said'),t?'Guide price shown: from £'+t+' a visit':'No price shown, please price it'].join('\n')}
function forUs(){var t=total(),more=[];if(A.kitchen==='Large')more.push('large kitchen');if(A.baths!=='1')more.push(A.baths+' bathrooms');if(A.state==='Needs a catch-up')more.push('needs a catch-up first');
 return 'For Adrian: '+(t?'about '+Math.round(t/24*2)/2+' hours':'hours to work out')+(more.length?'. Allow more time: '+list(more):'')+'.'}
function send(f,b,er,trap){var v=function(n){return (A.you[n]||'').trim()},h=v('how'),mail=/@/.test(h),bad=function(n,m){er.textContent=m;f.querySelector('#qz-'+n).focus()};er.textContent='';
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 if(!v('place'))return bad('place','Please tell us your postcode or town.');
 var w=words(),note=v('more')?'\nNotes: '+v('more'):'',wa='https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, please can I get a quote for a regular clean at home?\n'+w+note+'\nName: '+v('name')+'\nWhere: '+v('place'));
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'home',website:trap,name:v('name'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,kit:{'Use mine':'host','Bring them':'cleaner','I have some':'unsure'}[A.kit],source:'Home cleaning page',details:'Regular cleaning at home.\n'+w+'\n'+forUs()+note})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');done(w,h,mail,wa)})
 .catch(function(y){b.disabled=false;b.textContent='Try again';er.textContent=y.name==='Error'&&y.message?y.message:'Sorry, that didn’t send.';
  var l=f.querySelector('.qz-wa')||f.insertBefore(el('a','qz-go qz-wa','Send it on WhatsApp instead'),er.nextSibling);l.href=wa;l.target='_blank';l.rel='noopener'})}
function done(w,h,mail,wa){sent=true;if(step){collapsing=true;history.go(-step)}box.textContent='';box.scrollTop=0;$('qz-sum').hidden=true;$('qz-back').hidden=true;$('qz-bar').style.width='100%';
 ask('Thank you. We have it.');var p=el('p','qz-price');price(total(),p,' a visit');var u=el('ul','qz-recap');w.split('\n').slice(0,-1).forEach(function(x){u.appendChild(el('li','',x.replace(/\(£(\d+) an hour, on top\)/,'(£$1 an hour)').replace('customer has','you have').replace('cleaner to bring them','your cleaner brings them').replace('price to work out','we’ll price it')))});
 var g=el('a','qz-go','Get the app'),s=el('a','qz-link','Say hello on WhatsApp');g.href='/app#home';g.onclick=function(){try{if(mail)localStorage.setItem('cc_new',h)}catch(x){}};s.href=wa;s.target='_blank';s.rel='noopener';
 box.append(p,el('p','','Adrian will confirm your price before you say yes.'),u,g,el('p','qz-note','Follow your request in the app. We email you a code to sign in.'),s)}
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)$('ha').textContent=list(n)}).catch(function(){})})();
