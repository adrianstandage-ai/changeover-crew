/* One way of matching words, shared by the admin and the app. Each word has to be there somewhere, in any order.
   "2" or "2nd" means the 2nd, not any 2. A phone number works with or without spaces, 0 or +44. Accents don't matter. */
var CC={
 strip:function(s){return String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")},
 iso:function(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")},
 words:function(q){q=CC.strip(q).replace(/[£,]/g," ").trim();
  if(/^\+?\d[\d\s()-]{5,}$/.test(q)&&!/^\d{4}-\d\d/.test(q))return[q.replace(/\D/g,"").replace(/^(00)?44|^0/,"")];
  /* "2 jan", "2nd of January" and "jan 2" are one date, so 2 Mill Lane in January doesn't come up too. */
  var out=[];q=q.replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g,function(m,d,k){out.push(Number(d)+" "+k);return" "}).replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?!\d)/g,function(m,k,d){out.push(Number(d)+" "+k);return" "});
  return out.concat(q.split(/\s+/).filter(Boolean).map(function(w){var n={yesterday:-1,today:0,tomorrow:1}[w];if(n!==undefined){var d=new Date();d.setDate(d.getDate()+n);return CC.iso(d)}return w.replace(/^(\d{1,2})(st|nd|rd|th)$/,"$1")}))},
 hay:function(l){return" "+CC.strip(l.join(" ")).replace(/,/g," ").replace(/\s+/g," ")+" "},
 hit:function(h,ws){return ws.every(function(w){return h.indexOf(/^\d{1,2}$/.test(w)?" "+w+" ":/^\d{1,2} /.test(w)?" "+w:w)>-1})},
 day:function(s){var d=new Date(s+"T12:00:00");return d.getDate()+" "+d.toLocaleDateString("en-GB",{month:"long",year:"numeric",weekday:"long"})+" "+s}
};
