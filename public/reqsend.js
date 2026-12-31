/* The last screen of both quote flows: check it, add a video, send. Used by homes.js and ask.js.
   ?c=<customer's link> fills in their name. ?for=1 as well means Adrian is filling it in for them. */
var CCReq=(function(){var q=new URLSearchParams(location.search),R={c:q.get('c')||'',byUs:q.has('for'),name:''},MAX=95e6,file=null;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
if(R.c)fetch('/api/request/name?c='+encodeURIComponent(R.c)).then(function(r){return r.json()}).then(function(r){R.name=r.first||''}).catch(function(){});
function dl(lines){var d=el('dl','qz-check');lines.forEach(function(l){var w=el('div');w.append(el('dt','',l[0]),el('dd','',l[1]));d.appendChild(w)});return d}
function link(c,text,href){var a=el('a',c,text);a.href=href;a.target='_blank';a.rel='noopener';return a}
/* box: where to draw. o.lines: what they told us. o.data: the rest to send. o.wa: a WhatsApp link if sending fails.
   o.done(extra): draws the thank-you screen, given any lines to add to it. */
R.check=function(box,o){
 box.appendChild(el('h3','',R.byUs?'Check it':'Is this right?'));box.appendChild(el('p','qz-note','Go back to change anything.'));
 var who=[['Name',o.data.name]];if(o.data.business)who.push(['Business',o.data.business]);if(o.data.how)who.push(['Phone or email',o.data.how]);if(o.data.place)who.push(['Where',o.data.place]);
 box.appendChild(dl(o.lines.concat(who)));
 var er=el('p','qz-er'),b=el('button','qz-go',R.byUs?'Save and make the message':'Send it');er.setAttribute('role','alert');b.type='button';
 if(!R.byUs){var l=el('label','qz-l','Add a video (optional)'),i=el('input','qz-file'),n=el('p','qz-note',file?'Ready: '+file.name:'About a minute is plenty. Walk round and say what needs doing. Only we see it, and it’s deleted after 30 days.');
  i.type='file';i.accept='video/*';i.id='qz-video';l.htmlFor=i.id;
  i.addEventListener('change',function(){var f=i.files[0]||null;file=f&&f.size<=MAX?f:null;n.textContent=!f?'':file?'Ready: '+f.name:'That video is too big to add here. Try a shorter one, or send it on WhatsApp.'});
  box.append(l,i,n)}
 box.append(er,b);
 b.addEventListener('click',function(){if(b.disabled)return;b.disabled=true;b.textContent='Sending...';er.textContent='';
  var body=Object.assign({lines:o.lines,c:R.c,byUs:R.byUs},o.data);
  fetch('/api/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json()}).then(function(r){
   if(!r.ok){var e=new Error(r.error||'');e.say=r.error;throw e}
   if(R.byUs)return made(box,r);
   if(!file||!r.up)return o.done([]);
   upload(r.up,b,function(ok){var f=file;file=null;o.done(ok?[el('p','','Your video is in too.')]:[el('p','qz-er','Your request is in, but the video didn’t go. Please send it on WhatsApp.'),link('qz-go qz-wa','Send the video on WhatsApp','https://wa.me/447751435993?text='+encodeURIComponent('Hi Adrian, here’s the video for my quote. '+o.data.name))])})})
  .catch(function(y){b.disabled=false;b.textContent='Try again';er.textContent=y.say||'Sorry, that didn’t send.';
   if(!R.byUs&&!box.querySelector('.qz-wa'))box.insertBefore(link('qz-go qz-wa','Send it on WhatsApp instead',o.wa),er.nextSibling)})})};
function upload(up,b,done){var x=new XMLHttpRequest();x.open('POST','/api/request/video?u='+up);x.setRequestHeader('content-type',file.type||'video/mp4');
 x.upload.onprogress=function(e){if(e.lengthComputable)b.textContent='Sending your video, '+Math.round(e.loaded/e.total*100)+'%'};
 x.onload=function(){var r={};try{r=JSON.parse(x.responseText)}catch(e){}done(!!r.ok)};x.onerror=function(){done(false)};x.send(file)}
/* Adrian's ending: the message to send them. */
function made(box,r){var msg='Hi '+r.first+', here’s what I noted for your clean. Is this right? '+r.link,n=String(r.phone||'').replace(/\D/g,'').replace(/^0/,'44');
 box.textContent='';box.scrollTop=0;var s=document.getElementById('qz-sum'),k=document.getElementById('qz-back');s.hidden=true;k.hidden=true;
 var c=el('button','qz-go qz-wa','Copy the message');c.type='button';c.onclick=function(){navigator.clipboard.writeText(msg).then(function(){c.textContent='Copied'})};
 var a=el('a','qz-link','Back to quote requests');a.href='/admin/requests';
 box.append(el('h3','','Saved. Now send it to them.'),el('p','',msg),link('qz-go','Send on WhatsApp','https://wa.me/'+n+'?text='+encodeURIComponent(msg)),c,a)}
return R})();
