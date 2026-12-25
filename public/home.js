/* Home page only: the four-hour changeover, the cost slider, the area check and the looping clip */
(function(){var $=function(i){return document.getElementById(i)},T=window.CC_T||function(s){return s},calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function cl(v){return Math.min(1,Math.max(0,v))}
// 11:00 to 15:00. Each photo wipes in over the last one, on a slant
var day=$('day'),im=day.querySelectorAll('.dst>img'),tx=day.querySelectorAll('.dtx>div'),at=[660,700,770,845,900],busy=false;
function draw(){busy=false;var r=day.getBoundingClientRect(),h=innerHeight;if(r.top>h||r.bottom<0)return;var n=im.length-1,p=cl(-r.top/(r.height-h))*n,k,q,a=Math.min(n-1,Math.floor(p)),m,now=0;
 for(k=1;k<=n;k++){q=cl((p-k+.62)/.5);if(q>.5)now=k;var y=(1-q)*128;im[k].style.clipPath=q>=1?'none':'polygon(0 '+(y-14)+'%,100% '+(y-28)+'%,100% 101%,0 101%)';im[k].style.visibility=q?'visible':'hidden';if(!calm)im[k].style.transform='scale('+(1.14-.14*cl(p-k+.62))+')'}
 for(k=0;k<=n;k++)tx[k].classList.toggle('on',k===now);
 m=Math.round((at[a]+(at[a+1]-at[a])*cl(p-a))/5)*5;$('clk').textContent=Math.floor(m/60)+':'+('0'+m%60).slice(-2);$('clb').style.transform='scaleX('+(m-660)/240+')'}
addEventListener('scroll',function(){if(!busy){busy=true;requestAnimationFrame(draw)}},{passive:true});addEventListener('resize',draw);draw();
// 10% on top, the total rounded up to the next pound, never less than £3
var c=$('cr2');function cost(){var p=+c.value,f=Math.max(3,Math.ceil(p*11/10-1e-9)-p);$('ca').textContent=p;$('cf').textContent=f;$('ct').textContent=p+f;c.style.setProperty('--v',(p-30)/1.7+'%');c.setAttribute('aria-valuetext','£'+p)}c.addEventListener('input',cost);cost();
// is this area covered? Same answer as the pop-up on the other pages
$('af').addEventListener('submit',function(e){e.preventDefault();var v=$('aq').value.trim(),r=$('ar');if(v.length<2){r.textContent=T('Type a town or postcode.');return}r.textContent='...';
 fetch('/api/coverage?role=host&c=uk&q='+encodeURIComponent(v)).then(function(x){return x.json()}).then(function(d){if(!d.ok){r.textContent=T(d.error||'Sorry, that did not work. Please try again.');return}
 r.textContent=d.n>0?T('Cleaning teams signed up near you:')+' '+d.n:T('We are building a team near you.');var a=document.createElement('a');a.className='btn';a.href='contact.html?area='+encodeURIComponent(v)+'&country=United%20Kingdom';a.textContent=d.n>0?T('Request a match'):T('Join the list');r.appendChild(a)}).catch(function(){r.textContent=T('Sorry, that did not work. Please try again.')})});
var v=document.querySelector('.keep video');if(!calm&&'IntersectionObserver' in window)new IntersectionObserver(function(e){if(e[0].isIntersecting){if(!v.src)v.src=v.dataset.src;var p=v.play();if(p)p.catch(function(){})}else v.pause()},{threshold:.2}).observe(v)})();
