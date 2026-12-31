/* The last screen of both quote flows: check it, add a video, send. Used by homes.js and ask.js.
   ?c=<customer's link> fills in their name. ?for=1 as well means Adrian is filling it in for them. */
var CCReq=(function(){var q=new URLSearchParams(location.search),R={c:q.get('c')||'',byUs:q.has('for'),name:''},MAX=400e6,file=null,big=false;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
if(R.c)fetch('/api/request/name?c='+encodeURIComponent(R.c)).then(function(r){return r.json()}).then(function(r){R.name=r.first||''}).catch(function(){});
function dl(lines){var d=el('dl','qz-check');lines.forEach(function(l){var w=el('div');w.append(el('dt','',l[0]),el('dd','',l[1]));d.appendChild(w)});return d}
function link(c,text,href){var a=el('a',c,text);a.href=href;a.target='_blank';a.rel='noopener';return a}
var BY={whatsapp:'WhatsApp',app:'the app',email:'email'};
/* "How should we get back to you?" and the one detail that choice needs. Returns a check: true, or it says what's missing. */
R.reply=function(f,you,er){var fs=el('fieldset'),w=el('div','qz-pills'),l=el('label','qz-l'),i=el('input'),n=el('p','qz-note');i.id='qz-how';i.name='how';i.maxLength=200;i.value=you.how||'';l.htmlFor=i.id;
 function show(){var p=you.pref;l.hidden=i.hidden=n.hidden=!p;if(!p)return;var wa=p==='whatsapp';l.textContent=wa?'Your WhatsApp number':'Your email';i.type=wa?'tel':'email';i.autocomplete=wa?'tel':'email';n.textContent=p==='app'?'The app signs you in by email, so we need yours.':''}
 fs.appendChild(el('legend','','How should we get back to you?'));[['whatsapp','WhatsApp'],['app','The app'],['email','Email']].forEach(function(o){var a=el('label'),r=el('input');r.type='radio';r.name='pref';r.checked=you.pref===o[0];r.addEventListener('change',function(){you.pref=o[0];er.textContent='';show()});a.append(r,el('span','',o[1]));w.appendChild(a)});
 fs.appendChild(w);i.addEventListener('input',function(){you.how=i.value});f.append(fs,l,i,n);show();
 return function(){var p=you.pref,h=(you.how||'').trim();if(!p){er.textContent='Tap how you’d like to hear back.';return false}
  if(p==='whatsapp'?h.replace(/\D/g,'').length<10||/@/.test(h):!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h)){er.textContent=p==='whatsapp'?'Please give your full WhatsApp number.':'Please give your email address.';i.focus();return false}return true}};
/* The end of the thank-you screen: how the quote will reach them. */
R.after=function(pref,how,path){var a=[el('p','','We’ll get your quote done as soon as we can and send it '+(pref==='app'?'to you in the app.':'by '+BY[pref]+'.'))];
 if(pref==='app'){var g=el('a','qz-go','Get the app');g.href=path;g.onclick=function(){try{localStorage.setItem('cc_new',how)}catch(x){}};a.push(g,el('p','qz-note','We email you a code to sign in.'))}return a};
/* box: where to draw. o.lines: what they told us. o.data: the rest to send. o.wa: a WhatsApp link if sending fails.
   o.done(extra): draws the thank-you screen, given any lines to add to it. */
R.check=function(box,o){
 box.appendChild(el('h3','',R.byUs?'Check it':'Is this right?'));box.appendChild(el('p','qz-note','Go back to change anything.'));
 var who=[['Name',o.data.name]];if(o.data.business)who.push(['Business',o.data.business]);if(o.data.pref)who.push(['Hear back by',(o.data.pref==='app'?'The app':o.data.pref==='email'?'Email':'WhatsApp')+', '+o.data.how]);if(o.data.place)who.push(['Where',o.data.place]);
 box.appendChild(dl(o.lines.concat(who)));
 var er=el('p','qz-er'),b=el('button','qz-go',R.byUs?'Save and make the message':'Send it');er.setAttribute('role','alert');b.type='button';
 if(!R.byUs){var l=el('label','qz-l','Add a video (optional)'),i=el('input','qz-file'),n=el('p','qz-note',file?'Ready: '+file.name:'Two or three minutes is fine. Walk round and say what needs doing. Only we see it, and it’s deleted after 30 days.'),x=el('div');
  i.type='file';i.accept='video/*';i.id='qz-video';l.htmlFor=i.id;
  var tooBig=function(){x.textContent='';if(big)x.append(el('p','qz-er','That video is too big to add here. Very long or very sharp videos go over the 400MB we can take.'),el('p','','Still send this form, then send us the video on WhatsApp.'),link('qz-go qz-wa','Send the video on WhatsApp',videoWa(o.data.name)))};
  i.addEventListener('change',function(){var f=i.files[0]||null;big=!!f&&f.size>MAX;file=f&&!big?f:null;n.textContent=file?'Ready: '+f.name:big?'':n.textContent;tooBig()});
  tooBig();box.append(l,i,n,x)}
 box.append(er,b);
 b.addEventListener('click',function(){if(b.disabled)return;b.disabled=true;b.textContent='Sending...';er.textContent='';
  var body=Object.assign({lines:o.lines,c:R.c,byUs:R.byUs,vwa:big},o.data);
  post('/api/request',body).then(function(r){
   if(!r.ok){var e=new Error(r.error||'');e.say=r.error;throw e}
   if(R.byUs)return made(box,r);
   if(big){big=false;return o.done([el('p','','Now send us your video on WhatsApp.'),link('qz-go qz-wa','Send the video on WhatsApp',videoWa(o.data.name))])}
   if(!file||!r.up)return o.done([]);
   video(box,b,r.up,file,o)})
  .catch(function(y){b.disabled=false;b.textContent='Try again';er.textContent=y.say||'Sorry, that didn’t send.';
   if(!R.byUs&&!box.querySelector('.qz-fail'))box.insertBefore(link('qz-go qz-wa qz-fail','Send it on WhatsApp instead',o.wa),er.nextSibling)})})};
function videoWa(name){return 'https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, here’s the video for my quote. '+name)}
function post(url,data){return fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data||{})}).then(function(r){return r.json()})}
/* The request is in. Now the video, a piece at a time. A dropped piece is tried again by itself, and "Try the video again"
   carries on from where it stopped. */
function video(box,b,up,f,o){var q='?u='+up,part=0,tags=[],tries=0,er=el('p','qz-er'),more=el('div');
 box.textContent='';box.scrollTop=0;document.getElementById('qz-back').hidden=true;var sum=document.getElementById('qz-sum');sum.hidden=true;
 var h=el('h3','','Sending your video'),say=el('p','','Your request is in. Keep this page open while the video sends.'),pc=el('p','qz-price','0%');box.append(h,say,pc,er,more);
 function finish(extra){file=null;o.done(extra)}
 function gaveUp(msg,canRetry){er.textContent=msg;more.textContent='';
  if(canRetry){var a=el('button','qz-go','Try the video again');a.type='button';a.onclick=function(){er.textContent='';more.textContent='';tries=0;go()};more.appendChild(a)}
  var w=link('qz-go qz-wa','Send the video on WhatsApp',videoWa(o.data.name));w.addEventListener('click',function(){post('/api/request/video/whatsapp'+q)});
  var s=el('button','qz-link','Finish without it');s.type='button';s.onclick=function(){post('/api/request/video/whatsapp'+q);finish([el('p','','Please send your video on WhatsApp.'),link('qz-go qz-wa','Send the video on WhatsApp',videoWa(o.data.name))])};more.append(w,s)}
 function again(){if(++tries<6)setTimeout(go,tries*1500);else gaveUp('The video stopped part way. Check your signal and try again.',true)}
 function go(){if(!part)return post('/api/request/video/start'+q,{size:f.size,type:f.type||'video/mp4'}).then(function(r){if(!r.ok)return gaveUp(r.error||'That didn’t upload.');part=r.part;tries=0;go()}).catch(again);
  var n=tags.length,count=Math.ceil(f.size/part);
  if(n>=count)return post('/api/request/video/done'+q,{parts:tags}).then(function(r){if(r.ok)return finish([el('p','','Your video is in too.')]);if(r.retry)return again();gaveUp(r.error||'That didn’t upload.')}).catch(again);
  var x=new XMLHttpRequest();x.open('POST','/api/request/video/part'+q+'&n='+(n+1));x.timeout=180000;
  x.upload.onprogress=function(e){pc.textContent=Math.min(99,Math.round((n*part+e.loaded)/f.size*100))+'%'};
  x.onload=function(){var r={};try{r=JSON.parse(x.responseText)}catch(e){}if(r.ok){tags.push(r.etag);tries=0;return go()}if(r.retry||x.status>=500)return again();gaveUp(r.error||'That didn’t upload.')};
  x.onerror=x.ontimeout=again;x.send(f.slice(n*part,(n+1)*part))}
 go()}
/* Adrian's ending: the message to send them. */
function made(box,r){var msg='Hi '+r.first+', here’s what I noted for your clean. Is this right? '+r.link,n=String(r.phone||'').replace(/\D/g,'').replace(/^0/,'44');
 box.textContent='';box.scrollTop=0;var s=document.getElementById('qz-sum'),k=document.getElementById('qz-back');s.hidden=true;k.hidden=true;
 var c=el('button','qz-go qz-wa','Copy the message');c.type='button';c.onclick=function(){navigator.clipboard.writeText(msg).then(function(){c.textContent='Copied'})};
 var a=el('a','qz-link','Back to quote requests');a.href='/admin/requests';
 box.append(el('h3','','Saved. Now send it to them.'),el('p','',msg),link('qz-go','Send on WhatsApp','https://wa.me/'+n+'?text='+encodeURIComponent(msg)),c,a)}
return R})();
