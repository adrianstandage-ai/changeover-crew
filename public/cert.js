/* Sends a photo or PDF of an insurance certificate. A photo is made smaller on the phone first, so it goes quickly on a weak signal,
   and that also takes off the place it was taken. CCU.send(file, address) gives back the server's answer. */
var CCU=(function(){
var MAX=5e6;
function shrink(f){return new Promise(function(ok,no){var u=URL.createObjectURL(f),im=new Image();im.onload=function(){var k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){if(b)ok(b);else no()},"image/jpeg",.82)};im.onerror=function(){URL.revokeObjectURL(u);no()};im.src=u})}
/* Some phones can't open their own photo format in a page. Then the file goes as it is, and the server says if it can't read it. */
function send(f,to){return(f.type==="application/pdf"||/\.pdf$/i.test(f.name)?Promise.resolve(f):shrink(f).catch(function(){return f})).then(function(b){if(b.size>MAX)return{error:"That file is too big. Please send a photo of it instead."};return fetch(to,{method:"POST",headers:{"content-type":"application/octet-stream"},body:b,credentials:"same-origin"}).then(function(r){return r.json()})})}
return{send:send}})();
