/* The admin page shell. The screens live in public/admin.js and public/admin.css.
   `v` changes with every deploy, so the phone always picks up the matching files. */
const css = f => `<link rel="stylesheet" href="/${f}.css?v=`;
export const adminHtml = v => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Changeover Crew admin</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#10282A">
<link rel="manifest" href="/admin.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Crew admin"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
${["style", "ui", "app", "admin"].map(f => css(f) + v + '">').join("")}</head><body class="app" data-v="${v}">
<div id="root"><div class="splash"><span class="brand">Changeover<i>.</i>Crew</span></div></div><script src="/find.js?v=${v}"></script><script src="/areas.js?v=${v}"></script><script src="/doc.js?v=${v}"></script><script src="/admin.js?v=${v}"></script></body></html>`;
