/* The quote and the invoice a host receives, drawn as pictures so Adrian can share them from his phone.
   CCDoc.draw(data) resolves to a canvas. CCDoc.pdf(canvas) resolves to a one-page PDF blob.
   quote:   {kind, date, to, where, day, hours, price, fee, total, free, min}
   A `full` quote or invoice shows one price from us and nothing about how it splits: {kind, full, to, where, days, what, first, hours, total, pay}
   and {kind, full, due, cleans: [{..., total}], ...}. Never pass our share or the cleaner's price into those.
   invoice: {kind, ref, date, to, cleans: [{day, short, place, price, fee}], fee, paid, bank: {n, s, a, addr}}
   `paid` (a date) turns the invoice into a receipt.
   `free` means the launch offer (no fee). `min` means the £3 minimum fee was used. */
(function () {
  var W = 1080, P = 72, SCALE = 1.5;
  var INK = "#10282A", CORAL = "#F2663F", RUST = "#b8401c", PAPER = "#FBF7F0", SAND = "#E9DECB", SOFT = "#4b6466", LINE = "rgba(16,40,42,.16)";
  var HEAD = '"Bricolage Grotesque",system-ui,sans-serif', BODY = "Figtree,system-ui,sans-serif";
  var pics = {};

  function ready() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(["800 40px " + HEAD, "700 40px " + HEAD, "400 30px " + BODY, "600 30px " + BODY, "700 30px " + BODY].map(function (f) { return document.fonts.load(f, "Changeover £0123").catch(function () { /* falls back to the phone's font */ }); }));
  }
  function photo(src) {
    return pics[src] || (pics[src] = new Promise(function (done) { var i = new Image(); i.onload = function () { done(i); }; i.onerror = function () { delete pics[src]; done(null); }; i.src = src; }));
  }
  function money(n) { return "£" + Number(n).toFixed(2); }
  function short(n) { return "£" + (n % 1 ? n.toFixed(2) : n); }
  function hoursText(h) { return h + (h === 1 ? " hour" : " hours"); }

  function type(c, size, weight, face, spacing) { c.font = weight + " " + size + "px " + face; c.letterSpacing = (spacing || 0) + "px"; }
  function say(c, s, x, y, color, align) { c.fillStyle = color; c.textAlign = align || "left"; c.textBaseline = "alphabetic"; c.fillText(s, x, y); }
  /* One line that always fits: smaller first, then cut with dots. */
  function fit(c, s, x, y, max, size, least, weight, face, color, align) {
    s = String(s); type(c, size, weight, face);
    while (size > least && c.measureText(s).width > max) type(c, size -= 2, weight, face);
    if (c.measureText(s).width > max) { while (s.length > 1 && c.measureText(s + "…").width > max) s = s.slice(0, -1); s = s.trim() + "…"; }
    say(c, s, x, y, color, align);
  }
  function para(c, s, x, y, max, lead, color) {
    var line = "";
    s.split(" ").forEach(function (w) { var next = line ? line + " " + w : w; if (line && c.measureText(next).width > max) { say(c, line, x, y, color); y += lead; line = w; } else line = next; });
    say(c, line, x, y, color); return y + lead;
  }
  function wordmark(c, x, y, size, color) {
    type(c, size, 700, HEAD, -size * .025);
    [["Changeover", color], [".", CORAL], ["Crew", color]].forEach(function (b) { say(c, b[0], x, y, b[1]); x += c.measureText(b[0]).width; });
  }
  function cover(c, img, x, y, w, h, fy) {
    if (!img) { c.fillStyle = "#1d3d3f"; c.fillRect(x, y, w, h); return; }
    var s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
    c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, x, y, w, h);
  }
  function shade(c, x, y, w, h, stops) { var g = c.createLinearGradient(0, y, 0, y + h); stops.forEach(function (s) { g.addColorStop(s[0], "rgba(10,28,30," + s[1] + ")"); }); c.fillStyle = g; c.fillRect(x, y, w, h); }
  function box(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /* An address, split over as many lines as it needs, because it must never be cut short. */
  function wrap(c, s, max) { var out = [], line = ""; s = s.replace(/ (\d[A-Z]{2})$/, "\u00a0$1"); s.split(" ").forEach(function (w) { var next = line ? line + " " + w : w; if (line && c.measureText(next).width > max) { out.push(line); line = w; } else line = next; }); return out.concat(line); }
  /* How many lines para() will need. */
  function lines(c, s, max) { var n = 1, line = ""; s.split(" ").forEach(function (w) { var next = line ? line + " " + w : w; if (line && c.measureText(next).width > max) { n++; line = w; } else line = next; }); return n; }
  function same(l, k) { return l.every(function (x) { return x[k] === l[0][k]; }); }
  function facts(c, y, x, w, rows) {
    rows.filter(function (r) { return r[1]; }).forEach(function (r) {
      c.fillStyle = LINE; c.fillRect(x, y, w, 2);
      if (r[2]) { type(c, 40, 400, BODY); say(c, r[0], x, y + 66, SOFT); type(c, 36, 600, BODY); wrap(c, r[1], w - 262).forEach(function (l, i) { say(c, l, x + w, y + 64 + i * 46, INK, "right"); }); y += 56 + r[2] * 46; return; }
      type(c, 40, 400, BODY); say(c, r[0], x, y + 66, SOFT);
      fit(c, r[1], x + w, y + 66, w - 262, 42, 30, 700, BODY, INK, "right"); y += 102;
    });
    c.fillStyle = LINE; c.fillRect(x, y, w, 2); return y;
  }

  function quote(c, d, img) {
    cover(c, img, 0, 0, W, 800, .75);
    shade(c, 0, 0, W, 260, [[0, .72], [1, 0]]); shade(c, 0, 300, W, 500, [[0, 0], [.55, .62], [1, .9]]);
    wordmark(c, P, 118, 50, "#fff");
    type(c, 40, 600, BODY); say(c, "Quote", W - P, 116, "#fff", "right");
    type(c, 112, 800, HEAD, -4); say(c, "Your clean,", P, 634, "#fff"); say(c, "priced.", P, 738, "#fff");

    /* The price, and exactly where it goes. */
    var y = 1046, all = short(d.total); type(c, 270, 800, HEAD, -7); say(c, all, P - 10, y, INK);
    var end = P + c.measureText(all).width + 26;
    if (end < 700) { type(c, 46, 700, BODY); say(c, "in total", end, y - 68, INK); type(c, 42, 400, BODY); say(c, "about " + hoursText(d.hours), end, y - 12, SOFT); }
    y += 74;
    var full = W - P * 2, cut = d.fee ? Math.round(full * d.fee / d.total) : 0;
    c.save(); box(c, P, y, full, 34, 17); c.clip(); c.fillStyle = INK; c.fillRect(P, y, full - cut - (cut ? 6 : 0), 34); if (cut) { c.fillStyle = CORAL; c.fillRect(W - P - cut, y, cut, 34); } c.restore();
    y += 98; type(c, 58, 800, HEAD, -1); say(c, short(d.price), P, y, INK); say(c, d.free ? "No fee" : short(d.fee), W - P, y, RUST, "right");
    type(c, 38, 400, BODY); say(c, "to your cleaner, paid direct", P, y + 52, SOFT); say(c, d.free ? "launch offer, first month" : d.min ? "to us, £3 minimum fee" : "to us, once they say yes", W - P, y + 52, SOFT, "right");

    y = facts(c, y + 112, P, full, [["For", d.to], ["Where", d.where], ["When", d.day], ["Quoted on", d.date]]) + 64;

    /* What happens after a yes. */
    var top = y; c.fillStyle = INK; c.fillRect(0, top, W, 1200); y += 104;
    type(c, 68, 800, HEAD, -2); say(c, "Happy with that?", P, y, "#fff"); y += 92;
    [["Say yes", d.free ? "You agree our short host terms. Nothing to pay us in your first month." : "You agree our short host terms, and we line up your cleaner. If we can't, you pay us nothing."],
     ["Meet your cleaner", "They see it and confirm the price. " + (d.free ? "Then you're booked." : "Then you pay our " + short(d.fee) + ", and you're booked.")],
     ["Clean done", "You pay the cleaner directly on the day." + (d.free ? "" : " If it doesn't happen, we refund our fee.")]].forEach(function (s, i) {
      if (i < 2) { c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(P + 34, y + 45, 3, 165); }
      c.fillStyle = CORAL; c.beginPath(); c.arc(P + 35, y + 10, 35, 0, 7); c.fill();
      type(c, 40, 800, HEAD); say(c, String(i + 1), P + 35, y + 24, INK, "center");
      type(c, 48, 700, HEAD); say(c, s[0], P + 104, y + 26, "#fff");
      type(c, 39, 400, BODY); para(c, s[1], P + 104, y + 84, full - 104, 50, "rgba(255,255,255,.84)"); y += 214;
    });
    y += 26; type(c, 40, 700, BODY); say(c, "hello@changeovercrew.co.uk", P, y, "#fff");
    type(c, 32, 400, BODY); say(c, "Changeover Crew is a trading name of Standage Digital, UK", P, y + 54, "rgba(255,255,255,.68)");
    return y + 116;
  }

  function fullQuote(c, d, img) {
    var full = W - P * 2, y;
    cover(c, img, 0, 0, W, 760, .75);
    shade(c, 0, 0, W, 260, [[0, .72], [1, 0]]); shade(c, 0, 260, W, 500, [[0, 0], [.55, .62], [1, .9]]);
    wordmark(c, P, 118, 50, "#fff"); type(c, 40, 600, BODY); say(c, "Quote", W - P, 116, "#fff", "right");
    type(c, 104, 800, HEAD, -4); say(c, "Your cleaning,", P, 600, "#fff"); say(c, "one price.", P, 698, "#fff");
    y = 1000; var all = short(d.total); type(c, 250, 800, HEAD, -7); say(c, all, P - 10, y, INK);
    var end = P + c.measureText(all).width + 26; if (end < 700) { type(c, 46, 700, BODY); say(c, "a clean", end, y - 66, INK); type(c, 42, 400, BODY); say(c, "about " + hoursText(d.hours), end, y - 10, SOFT); }
    y += 84; type(c, 40, 400, BODY); y = para(c, "One invoice from Changeover Crew. We arrange the cleaner and check their right to work and insurance. Any questions or problems, you come to us.", P, y, full, 54, INK) + 18;
    type(c, 36, 600, BODY); var n = function (s) { return s ? wrap(c, s, full - 262).length : 0; };
    y = facts(c, y, P, full, [["For", d.to], ["Where", d.where, n(d.where)], ["Days", d.days, n(d.days)], [d.ready ? "First clean" : "Hoped-for start", d.first], ["What's cleaned", d.what, n(d.what)], ["Paying", d.pay], ["Quoted on", d.date]]) + 60;
    var top = y; c.fillStyle = INK; c.fillRect(0, top, W, 1200); y += 104;
    type(c, 68, 800, HEAD, -2); say(c, "Happy with that?", P, y, "#fff"); y += 74;
    type(c, 39, 400, BODY); y = para(c, d.ready ? "Say yes with the link we sent, or just reply. Then we line up your cleaner." : "Open the link we sent and tell us. We're still setting up our own insurance and agreement. We'll agree your start date once both are in place.", P, y, full, 52, "rgba(255,255,255,.84)") + 30;
    type(c, 40, 700, BODY); say(c, "hello@changeovercrew.co.uk", P, y, "#fff");
    type(c, 32, 400, BODY); say(c, "Adrian Standage, trading as Changeover Crew. Not VAT registered.", P, y + 54, "rgba(255,255,255,.68)");
    return y + 116;
  }

  function invoice(c, d, img) {
    var M = 44, X = M + 60, w = W - M * 2, iw = w - 120, b = d.bank || {}, L = d.cleans, one = L.length === 1, F = d.full, k = F ? "total" : "fee", each = same(L, k);
    var days = one ? "" : (each ? L.length + " x " + short(L[0][k]) + ": " : "") + L.map(function (x) { return x.short + (each ? "" : " " + short(x[k])); }).join(", ") + ".";
    var note = F ? "We're not VAT registered, so no VAT is charged. Something not right? Tell us within 48 hours of the clean and we'll put it right, or refund a fair part of the price if we can't." : "This is our fee only. You pay your cleaner " + (same(L, "price") ? money(L[0].price) + (one ? "" : " a clean") : "their price") + " separately, on the day. If a clean doesn't happen, we refund its fee or move it to another clean, whichever you prefer.";
    type(c, 37, 400, BODY); var more = days ? lines(c, days, iw) * 48 + 22 : 0; if (F) more += (lines(c, note, iw) - 3) * 48;
    type(c, 36, 600, BODY); var at = d.addr ? wrap(c, d.addr, iw - 262).length : 0; if (at) more += 56 + at * 46;
    type(c, 31, 400, BODY); var own = b.addr ? lines(c, b.addr, iw) : 0;
    var stub = 1450 + more, pay = d.paid ? [["Paid on", d.paid], ["Amount", money(d.fee)], ["Reference", d.ref]] : [["Account name", b.n], ["Sort code", b.s], ["Account number", b.a], ["Reference", d.ref]];
    var foot = 102 + own * 44, end = stub + 238 + pay.length * 98 + foot;
    c.fillStyle = SAND; c.fillRect(0, 0, W, end + M);
    c.save(); c.shadowColor = "rgba(16,40,42,.28)"; c.shadowBlur = 60; c.shadowOffsetY = 22; c.fillStyle = PAPER; box(c, M, M, w, end - M, 44); c.fill(); c.restore();
    c.save(); box(c, M, M, w, end - M, 44); c.clip();
    cover(c, img, M, M, w, 400, .62); shade(c, M, M, w, 400, [[0, .5], [.4, .16], [1, .84]]);
    wordmark(c, X, 144, 48, "#fff");
    type(c, 94, 800, HEAD, -3); say(c, d.paid ? "Receipt" : "Invoice", X, 392, "#fff"); type(c, 48, 700, HEAD); say(c, d.ref, W - X, 390, "#fff", "right");

    var y = 672; type(c, 200, 800, HEAD, -5); say(c, money(d.fee), X - 8, y, INK);
    fit(c, d.paid ? "Paid, thank you" : F ? "Total due. Please pay by " + d.due : "Due now, to confirm your booking" + (one ? "" : "s"), X, y + 76, iw, 46, 34, 700, BODY, RUST);
    y = facts(c, y + 122, X, iw, [["Billed to", d.to], ["Address", d.addr, at], [F ? "Cleaning at" : "Clean at", same(L, "place") ? L[0].place : "Your places"], one ? ["Clean on", L[0].day] : [L.length + " cleans", L[0].short + " to " + L[L.length - 1].short], ["Invoice date", d.date]]) + 66;
    type(c, 37, 400, BODY);
    if (days) y = para(c, days, X, y, iw, 48, INK) + 22;
    para(c, note, X, y, iw, 48, SOFT);

    /* The tear-off: everything needed to pay. */
    c.fillStyle = INK; c.fillRect(M, stub, w, end - stub);
    y = stub + 116; type(c, 64, 800, HEAD, -2); say(c, d.paid ? "All settled" : "Pay by bank transfer", X, y, "#fff"); y += 66;
    pay.forEach(function (r, i) {
      c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(X, y, iw, 2);
      type(c, 38, 400, BODY); say(c, r[0], X, y + 64, "rgba(255,255,255,.76)");
      fit(c, r[1] || "Add yours", W - X, y + 65, iw - 300, 50, 30, 700, HEAD, i === pay.length - 1 ? "#ff9a78" : "#fff", "right"); y += 98;
    });
    y += 54; type(c, 31, 400, BODY); say(c, "Adrian Standage, trading as Changeover Crew. No VAT.", X, y, "rgba(255,255,255,.72)");
    say(c, "hello@changeovercrew.co.uk", X, y + 44, "rgba(255,255,255,.72)");
    if (own) para(c, b.addr, X, y + 88, iw, 44, "rgba(255,255,255,.72)");
    c.restore();
    c.fillStyle = SAND; [M, W - M].forEach(function (x) { c.beginPath(); c.arc(x, stub, 32, 0, 7); c.fill(); });
    c.save(); c.strokeStyle = SAND; c.lineWidth = 5; c.lineCap = "round"; c.setLineDash([1, 17]); c.beginPath(); c.moveTo(M + 50, stub); c.lineTo(W - M - 40, stub); c.stroke(); c.restore();
    return end + M;
  }

  function draw(d) {
    return Promise.all([ready(), photo(d.full ? "/img/hall.webp" : d.kind === "invoice" ? "/img/bedroom.webp" : "/img/bed2.webp")]).then(function (r) {
      var big = document.createElement("canvas"), c = big.getContext("2d"); big.width = W * SCALE; big.height = 3200 * SCALE;
      c.scale(SCALE, SCALE); c.fillStyle = PAPER; c.fillRect(0, 0, W, 3200);
      var h = Math.round((d.kind === "invoice" ? invoice : d.full ? fullQuote : quote)(c, d, r[1]) * SCALE), out = document.createElement("canvas");
      out.width = big.width; out.height = h; out.getContext("2d").drawImage(big, 0, 0); big.width = big.height = 0; return out;
    });
  }
  function jpeg(canvas) { return new Promise(function (done) { canvas.toBlob(done, "image/jpeg", .92); }); }
  /* The smallest PDF there is: one A4-wide page holding the picture. */
  function pdf(canvas) {
    return jpeg(canvas).then(function (b) { return b.arrayBuffer(); }).then(function (img) {
      var w = 595, h = Math.round(w * canvas.height / canvas.width), parts = [], at = [], size = 0, enc = new TextEncoder();
      function add(x) { x = typeof x === "string" ? enc.encode(x) : new Uint8Array(x); parts.push(x); size += x.length; }
      function obj(n, s) { at[n] = size; add(n + " 0 obj\n" + s); }
      add("%PDF-1.4\n");
      obj(1, "<</Type/Catalog/Pages 2 0 R>>\nendobj\n"); obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n");
      obj(3, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + w + " " + h + "]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>\nendobj\n");
      var draw = "q " + w + " 0 0 " + h + " 0 0 cm /I Do Q"; obj(4, "<</Length " + draw.length + ">>\nstream\n" + draw + "\nendstream\nendobj\n");
      obj(5, "<</Type/XObject/Subtype/Image/Width " + canvas.width + "/Height " + canvas.height + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + img.byteLength + ">>\nstream\n"); add(img); add("\nendstream\nendobj\n");
      var start = size; add("xref\n0 6\n0000000000 65535 f \n" + [1, 2, 3, 4, 5].map(function (n) { return String(at[n]).padStart(10, "0") + " 00000 n \n"; }).join("") + "trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n" + start + "\n%%EOF");
      return new Blob(parts, { type: "application/pdf" });
    });
  }
  window.CCDoc = { draw: draw, jpeg: jpeg, pdf: pdf };
})();
