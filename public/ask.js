/* The quote link (/quote): home or business first. Homes go to the questions on /home-cleaning, businesses answer here.
   No prices for businesses. */
(function(){var $=function(i){return document.getElementById(i)},qz=$('qz'),box=$('qz-body'),A={},step=0,sent=false,busy=false;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
function fresh(){A={areas:{},days:{},times:{},you:{}}}
var TYPES=['Hall or community centre','Office','Shop','Holiday let','Factory or warehouse','Something else'];
var AREAS={'Hall or community centre':['Main hall','Smaller rooms','Kitchen','Toilets','Entrance and corridors','Stage or storage'],
 'Office':['Open office','Private offices','Meeting rooms','Kitchen or tea point','Toilets','Reception and stairs'],
 'Shop':['Shop floor','Windows and doors','Stock room','Staff room','Toilets'],
 'Holiday let':['Bedrooms','Bathrooms','Kitchen','Living room','Linen change','Outside space'],
 'Factory or warehouse':['Warehouse floor','Production area','Offices','Canteen','Changing rooms','Toilets'],
 'Something else':['Main rooms','Offices','Kitchen','Toilets','Entrance and corridors']};
var DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],TIMES=['Early morning','Daytime','Evening','Any time'];
function on(o,keys){return keys.filter(function(k){return o[k]})}
function ask(q,note){box.appendChild(el('h3','',q));if(note)box.appendChild(el('p','qz-note',note))}
function next(){step++;history.pushState({qz:step},'');draw()}
function onward(check){var er=el('p','qz-er'),b=el('button','qz-go','Next');er.setAttribute('role','alert');b.type='button';b.addEventListener('click',function(){var m=check&&check();if(m)er.textContent=m;else next()});box.append(er,b)}
function big(label,isOn,pick){var b=el('button','qz-big',label);b.type='button';if(isOn)b.classList.add('on');b.addEventListener('click',function(){if(busy)return;busy=true;pick();b.classList.add('on');sum();setTimeout(function(){busy=false;next()},160)});box.appendChild(b)}
function group(title,type,name,opts,isOn,set){var f=el('fieldset'),w=el('div','qz-pills');f.appendChild(el('legend','',title));opts.forEach(function(o){var l=el('label'),i=el('input');i.type=type;i.name=name;i.checked=isOn(o);i.addEventListener('change',function(){set(o,i.checked);sum()});l.append(i,el('span','',o));w.appendChild(l)});f.appendChild(w);box.appendChild(f)}
function one(title,key,opts){group(title,'radio',key,opts,function(o){return A[key]===o},function(o){A[key]=o})}
function many(title,key,opts){group(title,'checkbox',key,opts,function(o){return A[key][o]},function(o,v){A[key][o]=v})}
function field(into,key,label,max,auto,area){var i=el(area?'textarea':'input'),l=el('label','qz-l',label);i.id='qz-'+key;i.name=key;i.maxLength=max;i.autocomplete=auto||'off';if(area)i.rows=3;i.value=A.you[key]||'';i.addEventListener('input',function(){A.you[key]=i.value});l.htmlFor=i.id;into.append(l,i)}
var v=function(k){return (A.you[k]||'').trim()};
var STEPS=[
 function(){ask('What kind of place?');TYPES.forEach(function(t){big(t,A.type===t,function(){if(A.type!==t)A.areas={};A.type=t})})},
 function(){ask('Which rooms, and how big?','A rough idea is fine.');many('Tick what needs cleaning','areas',AREAS[A.type]);one('How big is it altogether?','size',['Small','Medium','Large','Very large']);onward(function(){return on(A.areas,AREAS[A.type]).length&&A.size?'':'Tick at least one, and pick a size.'})},
 function(){ask('Toilets and kitchens');one('Toilets','toilets',['None','1 or 2','3 to 5','6 or more']);one('Kitchens','kitchens',['None','1','2 or more']);onward(function(){return A.toilets&&A.kitchens?'':'Tap one answer for each.'})},
 function(){ask('How often, and when?');one('How often?','often',['Once a week','A few times a week','Every day','Every two weeks','After each booking','Not sure yet']);many('Which days?','days',DAYS);many('What time?','times',TIMES);onward(function(){return A.often?'':'Tap how often.'})},
 function(){ask('Keys and supplies');one('Who lets the cleaner in?','keys',['We will','Key or code to collect','Not sure yet']);one('Who supplies the products and hoover?','kit',['We do','The cleaner','Not sure yet']);onward(function(){return A.keys&&A.kit?'':'Tap one answer for each.'})},
 function(){ask('Anything special?','Floors, windows, deadlines, anything that bothers you now.');field(box,'more','Tell us (optional)',600,'',true);onward()},
 function(){ask('Last bit, about you');var f=el('form'),er=el('p','qz-er'),b=el('button','qz-go','Check it');f.noValidate=true;er.setAttribute('role','alert');b.type='submit';
  var hp=el('input','vh');hp.name='website';hp.tabIndex=-1;hp.autocomplete='off';hp.setAttribute('aria-hidden','true');f.appendChild(hp);
  field(f,'name','Your name',120,'name');field(f,'org','Business or organisation',160,'organization');if(!CCReq.byUs){field(f,'how','Your phone number or email',200);field(f,'place','Postcode or town of the place',160,'postal-code')}
  f.append(er,b,el('p','qz-note','We only use this to reply to you and find you a cleaner.'));box.appendChild(f);
  f.addEventListener('submit',function(e){e.preventDefault();var h=v('how'),bad=function(k,m){er.textContent=m;f.querySelector('#qz-'+k).focus()};er.textContent='';
   if(!v('name'))return bad('name','Please tell us your name.');
   if(!CCReq.byUs&&(!CCReq.c||h)&&(/@/.test(h)?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10))return bad('how','Please give a full phone number or an email, so we can reply.');
   if(!CCReq.byUs&&!CCReq.c&&!v('place'))return bad('place','Please tell us your postcode or town.');
   A.trap=hp.value;next()})},
 function(){var lines=words();CCReq.check(box,{lines:lines,done:done,data:{kind:'business',type:A.type,website:A.trap,name:v('name'),business:v('org'),how:v('how'),place:v('place'),kit:{'We do':'host','The cleaner':'cleaner','Not sure yet':'unsure'}[A.kit]},
  wa:'https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, please can I get a quote for cleaning?\n'+lines.map(function(l){return l[0]+': '+l[1]}).join('\n')+'\nName: '+v('name')+'\nWhere: '+v('place'))})}];
function words(){var d=on(A.days,DAYS),t=on(A.times,TIMES),l=[['Place',A.type],['Rooms',on(A.areas,AREAS[A.type]).join(', ')],['Size',A.size],['Toilets',A.toilets],['Kitchens',A.kitchens],['How often',A.often],['Days',d.length?d.join(', '):'Not said'],['Time',t.length?t.join(', '):'Not said'],['Getting in',A.keys],['Products and hoover',A.kit]];if(v('more'))l.push(['Anything special',v('more')]);return l}
function sum(){$('qz-what').textContent=[A.type,A.size,A.often].filter(Boolean).join(' · ')}
function draw(){box.textContent='';box.scrollTop=0;$('qz-bar').style.width=(step+1)/STEPS.length*100+'%';$('qz-sum').hidden=!A.type;$('qz-back').hidden=false;STEPS[step]();sum();var h=box.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true})}
function open(){if(sent){fresh();sent=false}if(CCReq.name&&!A.you.name)A.you.name=CCReq.name;step=0;qz.hidden=false;document.documentElement.style.overflow='hidden';history.pushState({qz:0},'');draw()}
function shut(){qz.hidden=true;document.documentElement.style.overflow=''}
function done(extra){sent=true;collapsing=true;history.go(-step);box.textContent='';box.scrollTop=0;$('qz-sum').hidden=true;$('qz-back').hidden=true;$('qz-bar').style.width='100%';
 ask('Thank you. We have it.');box.appendChild(el('p','','Adrian will be in touch with your quote.'));extra.forEach(function(x){box.appendChild(x)})}
var collapsing=false;
addEventListener('popstate',function(e){var s=e.state;if(qz.hidden)return;if(collapsing){collapsing=false;return}if(s&&s.qz!=null&&!sent){step=s.qz;draw()}else shut()});
$('qz-back').addEventListener('click',function(){history.back()});
$('qz-x').addEventListener('click',function(){var s=history.state;shut();if(s&&s.qz!=null)history.go(-(s.qz+1))});
addEventListener('keydown',function(e){if(e.key==='Escape'&&!qz.hidden)$('qz-x').click()});
fresh();
$('q-home').href='/home-cleaning'+location.search+'#prices';
$('q-biz').addEventListener('click',open);
// Adrian filling it in for a customer: /quote?for=<their number> fetches their link, which needs him signed in.
var id=new URLSearchParams(location.search).get('for');
if(id&&!CCReq.c){$('q-pick').hidden=true;fetch('/api/admin/requestlink?c='+encodeURIComponent(id)).then(function(r){return r.json()}).then(function(r){
 if(!r.ok){$('q-say').textContent='Please sign in to the Crew app first, then tap the button again.';return}
 location.replace('/quote?for=1&c='+r.link.split('c=')[1])}).catch(function(){$('q-say').textContent='That didn’t load. Please try again.'})}
else if(CCReq.byUs)$('q-say').textContent='Filling it in for a customer.';
})();
