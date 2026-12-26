/* After-builders cleans page: the dusty photo, and the message that writes itself. */
(function(){
/* wipe the dust off the photo. A sideways drag wipes, an up or down one still scrolls the page */
var box=document.getElementById('dust'),c=box.querySelector('canvas'),x=c.getContext('2d'),W,H,done=0,last;
function dust(){W=c.width=box.clientWidth;H=c.height=box.clientHeight;done=0;box.classList.remove('off');x.globalCompositeOperation='source-over';
 var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(214,207,195,.72)');g.addColorStop(.6,'rgba(210,202,189,.86)');g.addColorStop(1,'rgba(222,216,205,.97)');x.fillStyle=g;x.fillRect(0,0,W,H);
 for(var i=0,n=W*H/60;i<n;i++){x.fillStyle=Math.random()<.5?'rgba(255,252,245,.45)':'rgba(120,108,92,.2)';x.fillRect(Math.random()*W,Math.random()*H,1+Math.random()*1.6,1+Math.random()*1.6)}}
function rub(a,b){x.globalCompositeOperation='destination-out';x.lineCap='round';x.lineJoin='round';[[84,.35],[62,.6],[44,1]].forEach(function(s){x.strokeStyle='rgba(0,0,0,'+s[1]+')';x.lineWidth=s[0];x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0]+.1,b[1]);x.stroke()});box.classList.add('off')}
function at(e){var r=box.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
box.addEventListener('pointerdown',function(e){last=at(e);if(e.pointerType==='mouse')e.preventDefault()});
addEventListener('pointermove',function(e){if(!last)return;var p=at(e);rub(last,p);last=p});
['pointerup','pointercancel'].forEach(function(n){addEventListener(n,function(){last=null})});
document.getElementById('wipe').addEventListener('click',function(){var b=this;if(done){dust();b.textContent='Wipe the lot';return}
 done=1;b.textContent='Bring the dust back';box.classList.add('off');
 var r=box.getBoundingClientRect();if(r.bottom<200)box.scrollIntoView({block:'center'});
 if(matchMedia('(prefers-reduced-motion:reduce)').matches){x.clearRect(0,0,W,H);return}
 var t0,rows=Math.ceil(H/54),p=[0,20];(function go(t){if(!done)return;t0=t0||t;var k=Math.min(1,(t-t0)/1500)*rows,i=Math.floor(k),f=k-i,q=[(i%2?1-f:f)*W,Math.min(i,rows)*54+20];rub(p,q);p=q;if(k<rows)requestAnimationFrame(go);else x.clearRect(0,0,W,H)})(performance.now())});
var w0=0;function size(){if(box.clientWidth!==w0){w0=box.clientWidth;dust()}}addEventListener('resize',size);size();

/* the message */
var f=document.getElementById('bf'),er=document.getElementById('be'),b=f.querySelector('[type=submit]'),v=function(n){return f.elements[n].value.trim()};
function words(){var w=v('what'),pl=v('place'),job={kitchen:'a new kitchen fitted',bathroom:'a new bathroom fitted',extension:'an extension built',loft:'a loft conversion done','whole house':'the whole house done'}[w]||'some building work done';
 return 'We’ve had '+job+(pl?' in '+pl:'')+'. '+v('when')}
function show(){var m='Hi Adrian, please can I get a price for an after-builders clean? '+words()+' Here’s a video.';document.getElementById('bm').textContent=m;document.getElementById('bw').href='https://wa.me/447751435993?text='+encodeURIComponent(m)}
f.addEventListener('input',show);show();
function bad(n,m){er.textContent=m;f.elements[n].focus()}
f.addEventListener('submit',function(e){e.preventDefault();if(b.disabled)return;var d=f.querySelector('details');
 if(!d.open){d.open=true;return}
 er.textContent='';var h=v('how'),mail=/@/.test(h);
 if(!v('place'))return bad('place','Please tell us the town or village.');
 if(!v('name'))return bad('name','Please tell us your name.');
 if(mail?!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h):h.replace(/\D/g,'').length<10)return bad('how','Please give a full phone number or an email, so we can reply.');
 b.disabled=true;b.textContent='Sending...';
 fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'host',site:'builders',website:v('website'),name:v('name'),place:v('place'),country:'United Kingdom',email:mail?h:'',phone:mail?'':h,source:'After-builders page',details:'After-builders clean. '+words()})})
 .then(function(r){return r.json()}).then(function(r){if(!r.ok)throw new Error(r.error||'');var o=document.createElement('div');o.className='ok';o.tabIndex=-1;o.innerHTML='<h3>Thank you. We have it.</h3><p>We’ll get back to you as soon as we can.</p>';f.replaceWith(o);o.focus()})
 .catch(function(y){b.disabled=false;b.textContent='Send';er.textContent=y.name==='Error'&&y.message?y.message:'Sorry, that didn’t send. Please try again, or ring us.'})});
// the areas we're in, from the app
CC_areas().then(function(l){var n=l.map(function(a){return a.name});if(n.length)document.getElementById('ha').textContent=n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0]}).catch(function(){})})();
