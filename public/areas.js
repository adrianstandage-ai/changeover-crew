/* Which area is this in? One set of rules for the admin, the public site and the tests.
   An area has postcode districts ("RG21-29, RG14") and town names ("Basingstoke, Hook"). A postcode always beats a town name.
   People write postcodes any old way: "RG217RU", "Rg249re", "Rg20-27", "Gu52/Rg27" and "RG21, 22, 23" all work. */
var CCA={
 codes:function(s){var out=[],m,re=/([A-Z]{1,2})(\d{1,2})\s*(?:-|–|TO\s)\s*(?:\1)?(\d{1,2})(?![\dA-Z])|([A-Z]{1,2}\d[A-Z\d]?)\s*\d[A-Z]{2}(?![A-Z\d])|([A-Z]{1,2}\d{1,2}[A-Z]?)(?![A-Z\d])((?:\s*[,\/&]\s*\d{1,2}(?![A-Z\d]))*)/g,add=function(c){if(out.indexOf(c)<0)out.push(c)};
  s=" "+String(s==null?"":s).toUpperCase();re.lastIndex=0;
  while((m=re.exec(s))){if(/[A-Z\d]/.test(s.charAt(m.index-1)))continue; /* the end of a longer word */
   if(m[1]){for(var a=Number(m[2]),b=Number(m[3]);a<=b;a++)add(m[1]+a)}else if(m[4])add(m[4]);else{add(m[5]);(m[6].match(/\d+/g)||[]).forEach(function(n){add(m[5].replace(/\d.*/,"")+n)})}}
  return out},
 say:function(s){return" "+String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim()+" "},
 towns:function(a){return[a.name].concat(String(a.towns||"").split(/[,\n\/]/)).map(CCA.say).filter(function(t){return t.length>4})},
 /* Every area the words mention. A cleaner can cover more than one. */
 all:function(text,areas){var c=CCA.codes(text),t=CCA.say(text),by=c.length?areas.filter(function(a){var k=CCA.codes(a.codes);return c.some(function(x){return k.indexOf(x)>-1})}):[];
  if(c.length&&by.length)return by;
  /* A real postcode somewhere else wins too, so Whitchurch SY13 isn't ours. "A30" or "Flat B12" isn't a postcode. */
  if(/\b[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}\b/.test(t)||c.some(function(x){return/^[A-Z]{2}/.test(x)}))return[];
  var hits=[];areas.forEach(function(a){var at=-1;CCA.towns(a).forEach(function(w){at=Math.max(at,t.lastIndexOf(w))});if(at>-1)hits.push([at,a])});
  return hits.sort(function(x,y){return y[0]-x[0]}).map(function(h){return h[1]})},
 /* The one area a home is in: its postcode, then its town, then the last town named in its address. */
 one:function(address,city,areas){var c=CCA.codes([address,city].join(" , ")),l=c.length?CCA.all(c.join(" "),areas):[];return l[0]||CCA.all(city,areas)[0]||CCA.all(address,areas)[0]||null}
};
