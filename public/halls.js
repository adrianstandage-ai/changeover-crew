/* Halls and offices page: the short form. It lands with the hosts in the admin, set to "One invoice from us". */
(function(){var f=document.getElementById('hf'),er=document.getElementById('he'),b=f.querySelector('button'),v=function(n){return f.elements[n].value.trim()};
function bad(n,m){er.textContent=m;f.elements[n].focus()}
f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;er.textContent='';var h=v('how'),mail=/@/.test(h);
 if(!v('place'))return bad('place','Please tell us the place and the town.');
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'hall',website:v('website'),name:v('name'),business:v('place'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,source:'Halls and offices page',details:'Cleaning for: '+v('what')+'. '+v('more')})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');var d=document.createElement('div');d.className='ok';d.tabIndex=-1;d.innerHTML='<h3>Thank you. We have it.</h3><p>We’ll get back to you as soon as we can. Got a video? Send it now and we can work on your price.</p><a class="btn" target="_blank" rel="noopener">Send a video on WhatsApp</a>';d.querySelector('a').href=document.querySelector('.hlh .btn').href;f.replaceWith(d);d.focus()})
 .catch(function(x){b.disabled=false;b.textContent='Send';er.textContent=x.name==='Error'&&x.message?x.message:'Sorry, that didn’t send. Please try again, or ring us.'})});
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)document.getElementById('ha').textContent=n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0]}).catch(function(){})})();
