/* Home page only: the four-hour changeover, the cost slider, the list of areas and the looping clip */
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
// the areas we're in, from the app. The one in the page is only there until this answers
CC_areas().then(function(l){if(!l.length)return;$('al').innerHTML='';l.forEach(function(a){var x=document.createElement('a'),b=document.createElement('b'),s=document.createElement('span');b.textContent=a.name;s.textContent=T(a.stage==='open'?'Taking bookings':'Building the team now');x.href='/areas/'+CCA.say(a.name).trim().replace(/ /g,'-');x.append(b,s);var li=document.createElement('li');li.appendChild(x);$('al').appendChild(li)})}).catch(function(){});
var v=document.querySelector('.keep video');if(!calm&&'IntersectionObserver' in window)new IntersectionObserver(function(e){if(e[0].isIntersecting){if(!v.src)v.src=v.dataset.src;var p=v.play();if(p)p.catch(function(){})}else v.pause()},{threshold:.2}).observe(v)})();
