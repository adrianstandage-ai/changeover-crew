/* "Put this on your home screen", for the app and the admin.
   CCI.setup({sheet, close, icon, redraw, toast, lang, key}) then:
     CCI.row()     the button on the main page. It stays until the app is on the home screen, so skipping it is fine.
     CCI.welcome() asks once after signing in, then again two weeks later if they said not now. Three times at most.
     CCI.open()    the same sheet, any time.
     CCI.find()    after installing on Android: many phones only put it in the apps list, so this shows how to get it on the
                   home screen. A website can't do that step. Samsung's own words: Apps, hold the icon, Add to Home.
     CCI.lost()    true on an Android phone that has it installed, so the menu can always offer find().
   Chrome, Edge and Samsung Internet can offer a one-tap install (beforeinstallprompt). They decide when, so the steps by hand
   are always there too. iPhones have no such thing: it's always Share, then Add to Home Screen. */
var CCI=(function(){
var ev=null,O=null,ua=navigator.userAgent,touchMac=/Macintosh/.test(ua)&&navigator.maxTouchPoints>1,
 IOS=/iPhone|iPad|iPod/.test(ua)||touchMac,DROID=/Android/.test(ua),inside=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
var W={
 en:{t:"Put it on your home screen",d:"Put it on your computer",p:"Then it opens with one tap. No link to remember.",rt:"Add to your home screen",rd:"Add to your computer",rs:"Then it opens with one tap",go:"Add it now",later:"Not now",ok:"Got it",done:"Done. Look for the Crew icon.",
  ft:"One more step",fp:"It's on your phone now. Some phones only put it in the apps list, so here's how to get it on your home screen too.",fs:["Go to your home screen and <b>swipe up</b> to see all your apps.","<b>Press and hold</b> the %a icon.","Tap <b>Add to Home</b>, or drag it onto your home screen."],fy:"It's on my home screen",fr:"Can't see it on your home screen?",fr2:"One more step puts it there",tell:"Your phone will ask you to confirm.",telld:"Your browser will ask you to confirm.",again:"It asks you to sign in once more the first time you open it. After that you stay in.",find:"Skip it if you like. The button stays on your main page.",
  ios:["Tap the <b>Share</b> button %s. Can't see it? Tap <b>•••</b> first.","Scroll down and tap <b>Add to Home Screen</b>.","Tap <b>Add</b>."],iosx:"No such choice? Open this page in Safari and try there.",
  sam:["Tap the <b>menu</b> ☰ at the bottom.","Tap <b>Add page to</b>, or <b>Add to</b>.","Tap <b>Home screen</b>."],
  droid:["Tap the <b>⋮</b> menu at the top.","Tap <b>Add to Home screen</b> or <b>Install app</b>.","Tap <b>Install</b> or <b>Add</b>."],droidx:"No such choice? Tap <b>Open in Chrome</b> in that menu and try there.",
  desk:["Look for the <b>install</b> icon at the right end of the address bar.","Not there? Open the <b>⋮</b> menu, then <b>Cast, save and share</b>, then <b>Install page as app</b>.","Click <b>Install</b>."],
  edge:["Open the <b>•••</b> menu at the top right.","Click <b>Apps</b>, or <b>More tools</b> then <b>Apps</b>.","Click <b>Install this site as an app</b>."],
  mac:["Open the <b>File</b> menu at the top of the screen.","Click <b>Add to Dock</b>.","Click <b>Add</b>."],
  ff:["Press <b>Ctrl</b> and <b>D</b> together (<b>⌘</b> and <b>D</b> on a Mac).","Pick <b>Bookmarks toolbar</b>.","Click <b>Save</b>. It's now a button at the top of your browser."]},
 ro:{t:"Pune aplicația pe ecranul principal",d:"Pune aplicația pe calculator",p:"Se deschide cu o singură atingere. Nu mai cauți linkul.",rt:"Adaugă pe ecranul principal",rd:"Adaugă pe calculator",rs:"Se deschide cu o atingere",go:"Adaugă acum",later:"Nu acum",ok:"Am înțeles",done:"Gata. Caută iconița Crew.",
  ft:"Încă un pas",fp:"Aplicația e pe telefon. Unele telefoane o pun doar în lista de aplicații. Așa o pui și pe ecranul principal.",fs:["Mergi la ecranul principal și <b>glisează în sus</b> ca să vezi toate aplicațiile.","<b>Ține apăsat</b> pe iconița %a.","<b>Trage-o</b> pe ecranul principal."],fy:"E pe ecranul principal",fr:"Nu o vezi pe ecranul principal?",fr2:"Mai e un singur pas",tell:"Telefonul îți va cere să confirmi.",telld:"Browserul îți va cere să confirmi.",again:"Prima dată când o deschizi, te autentifici încă o dată. După aceea rămâi autentificat.",find:"Poți sări peste. Butonul rămâne pe pagina principală.",
  ios:["Apasă butonul <b>Partajare</b> %s. Nu îl vezi? Apasă întâi <b>•••</b>.","Derulează în jos și apasă <b>Adaugă pe ecranul principal</b>.","Apasă <b>Adaugă</b>."],iosx:"Nu găsești opțiunea? Deschide pagina în Safari și încearcă acolo.",
  sam:["Apasă <b>meniul</b> ☰ din partea de jos.","Apasă <b>Adăugare pagină la</b>.","Apasă <b>Ecran principal</b>."],
  droid:["Apasă meniul <b>⋮</b> de sus.","Apasă <b>Adaugă pe ecranul de pornire</b> sau <b>Instalează aplicația</b>.","Apasă <b>Instalează</b> sau <b>Adaugă</b>."],droidx:"Nu găsești opțiunea? Apasă <b>Deschide în Chrome</b> din același meniu și încearcă acolo.",
  desk:["Caută iconița de <b>instalare</b> în partea dreaptă a barei de adrese.","Nu e acolo? Deschide meniul <b>⋮</b> și caută opțiunea de a instala pagina ca aplicație.","Apasă <b>Instalează</b>."],
  edge:["Deschide meniul <b>•••</b> din dreapta sus.","Apasă <b>Aplicații</b>.","Alege opțiunea de a instala site-ul ca aplicație."],
  mac:["Deschide meniul <b>Fișier</b> din partea de sus a ecranului.","Alege opțiunea de a adăuga în <b>Dock</b>.","Apasă <b>Adaugă</b>."],
  ff:["Apasă împreună <b>Ctrl</b> și <b>D</b> (<b>⌘</b> și <b>D</b> pe Mac).","Alege <b>bara de marcaje</b>.","Apasă <b>Salvează</b>. Acum ai un buton în partea de sus a browserului."]},
 it:{t:"Mettila nella schermata Home",d:"Mettila sul computer",p:"Si apre con un tocco. Nessun link da ricordare.",rt:"Aggiungi alla schermata Home",rd:"Aggiungi al computer",rs:"Si apre con un tocco",go:"Aggiungi ora",later:"Non ora",ok:"Ho capito",done:"Fatto. Cerca l'icona Crew.",
  ft:"Ancora un passo",fp:"L'app è sul telefono. Alcuni telefoni la mettono solo nell'elenco delle app. Ecco come averla anche nella schermata Home.",fs:["Vai alla schermata Home e <b>scorri verso l'alto</b> per vedere tutte le app.","<b>Tieni premuta</b> l'icona %a.","<b>Trascinala</b> nella schermata Home."],fy:"È nella schermata Home",fr:"Non la vedi nella schermata Home?",fr2:"Manca un solo passo",tell:"Il telefono ti chiederà di confermare.",telld:"Il browser ti chiederà di confermare.",again:"La prima volta che la apri devi accedere ancora una volta. Poi resti dentro.",find:"Puoi saltare. Il pulsante resta nella pagina principale.",
  ios:["Tocca il pulsante <b>Condividi</b> %s. Non lo vedi? Tocca prima <b>•••</b>.","Scorri in basso e tocca <b>Aggiungi alla schermata Home</b>.","Tocca <b>Aggiungi</b>."],iosx:"Non trovi la voce? Apri questa pagina in Safari e prova da lì.",
  sam:["Tocca il <b>menu</b> ☰ in basso.","Tocca <b>Aggiungi pagina a</b>.","Tocca <b>Schermata Home</b>."],
  droid:["Tocca il menu <b>⋮</b> in alto.","Tocca <b>Aggiungi a schermata Home</b> o <b>Installa app</b>.","Tocca <b>Installa</b> o <b>Aggiungi</b>."],droidx:"Non trovi la voce? Tocca <b>Apri in Chrome</b> nello stesso menu e prova da lì."}
};
var SHARE='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Share"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
function get(k){try{return localStorage.getItem(O.key+k)}catch(e){return null}}
function put(k,v){try{localStorage.setItem(O.key+k,v)}catch(e){/* private window */}}
function w(k){var l=O.lang&&O.lang();return(W[l]&&W[l][k])||W.en[k]}
function way(){return IOS?"ios":DROID?/SamsungBrowser/.test(ua)?"sam":"droid":/Firefox/.test(ua)?"ff":/Edg\//.test(ua)?"edge":/Chrome/.test(ua)?"desk":/Macintosh/.test(ua)?"mac":"desk"}
function phone(){return IOS||DROID}
/* Android and computers share storage between the browser and the installed app, so opening it once settles it. An iPhone can't tell us. */
function has(){return inside||get("in")==="1"}
function open(){var one=!!ev,x=way(),steps=one?"":'<ol class="cci-s">'+w(x).map(function(s){return"<li><span>"+s.replace("%s",SHARE)+"</span></li>"}).join("")+"</ol>"+(w(x+"x")?'<p class="cci-n">'+w(x+"x")+"</p>":"");
 O.sheet('<div class="cci"><div class="cci-p" aria-hidden="true"><i></i><i></i><i></i><i></i><img src="/icon-192.png" alt=""><i></i></div><h2>'+w(phone()?"t":"d")+'</h2><p class="m">'+w("p")+"</p>"+steps+(one?'<button class="b2 c w" data-cci="go">'+O.icon("download")+w("go")+'</button><p class="cci-n">'+w(phone()?"tell":"telld")+"</p>":"")+(IOS?'<p class="cci-n">'+w("again")+"</p>":"")+'<button class="b2 l w" data-cci="no">'+w(one?"later":"ok")+'</button><p class="cci-n">'+w("find")+"</p></div>");
 shown=true}
var shown=false;
function up(){return!!document.querySelector(".sheet.open .cci")}
function lost(){return!!O&&DROID&&has()}
function find(){O.sheet('<div class="cci"><h2>'+w("ft")+'</h2><p class="m">'+w("fp")+'</p><ol class="cci-s">'+w("fs").map(function(s){return"<li><span>"+s.replace("%a","<b>"+(O.app||"Crew")+"</b>")+"</span></li>"}).join("")+'</ol><button class="b2 c w" data-cci="there">'+O.icon("check")+w("fy")+'</button></div>')}
function row(always){return!O||lost()&&(always||get("hs")!=="1")?!O?"":'<button class="cci-r" data-cci="find"><img src="/icon-192.png" alt="" width="44" height="44"><span><b>'+w("fr")+"</b>"+w("fr2")+"</span>"+O.icon("arrow-right")+"</button>":has()?"":'<button class="cci-r" data-cci="open"><img src="/icon-192.png" alt="" width="44" height="44"><span><b>'+w(phone()?"rt":"rd")+"</b>"+w("rs")+"</span>"+O.icon("plus")+"</button>"}
function welcome(){if(!O||has()||shown)return;var n=Number(get("n")||0),last=Number(get("at")||0);if(n>=3||Date.now()-last<14*864e5)return;shown=true;
 setTimeout(function(){if(has()||document.querySelector(".sheet.open"))return;put("n",n+1);put("at",Date.now());open()},1200)}
addEventListener("beforeinstallprompt",function(e){e.preventDefault();ev=e;if(!O)return;put("in","");if(up())open();else O.redraw()});
addEventListener("appinstalled",function(){ev=null;if(!O)return;put("in","1");if(up())O.close();O.redraw();if(DROID)setTimeout(find,700);else O.toast(w("done"))});
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-cci]");if(!b||!O)return;var a=b.getAttribute("data-cci");
 if(a==="open")open();else if(a==="find")find();else if(a==="there"){put("hs","1");O.close();setTimeout(O.redraw,300)}else if(a==="no")O.close();else if(a==="go"&&ev){var x=ev;ev=null;x.prompt();O.close()}});
return{setup:function(o){O=o;if(inside)put("in","1")},row:row,welcome:welcome,open:open,has:has,find:find,lost:lost}})();
