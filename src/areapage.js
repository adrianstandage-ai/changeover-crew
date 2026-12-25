/* A page for each running area: /areas/basingstoke. It's made from the areas table, so opening an area in the admin makes its page.
   The menu and footer come from an ordinary page of the site, so there's only one copy of them. */
import { esc } from "./worker.js";

const OPEN = "FROM areas WHERE stage IN ('open','on')";
export const slug = n => String(n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const PICS = [["living", "78% 50%"], ["sofa", "50% 50%"], ["kitchen", "50% 50%"], ["bed2", "50% 50%"]];

function middle(a, i) {
  const n = esc(a.name), q = encodeURIComponent(a.name), open = a.stage === "open", [pic, at] = PICS[i % PICS.length], towns = String(a.towns || "").split(/[,\n/]/).map(t => t.trim()).filter(t => t && t.toLowerCase() !== a.name.toLowerCase());
  const codes = esc(String(a.codes || "").replace(/([A-Z]{1,2})(\d+)\s*[-–]\s*(?=\d)/g, "$1$2 to $1").replace(/\s*,\s*/g, ", "));
  return `<section class="page-hero" style="--ph:url(/img/${pic}.webp);--pp:${at}"><div class="wrap"><h1>Changeover cleaners in ${n}.</h1><p>${open ? "For Airbnb and holiday-let hosts. Independent local cleaners, checked before we introduce them. Tell us about your place and we’ll look for a fit." : "For Airbnb and holiday-let hosts. We’re building the local team now. Tell us about your place, and we’ll look for a cleaner who fits."}</p><p><a class="btn" href="/contact.html?area=${q}&amp;country=United%20Kingdom">${open ? "Get a cleaner" : "Join the list"}</a></p></div></section>
<section class="chx"><div class="wrap"><h2>${towns.length ? "Round here, that means" : "Where we mean"}</h2><p class="tw">${[a.name, ...towns].map(t => `<span>${esc(t)}</span>`).join(" ")}</p>${codes ? `<p class="pc">Postcodes ${codes}</p>` : ""}</div></section>
<section class="chx how"><div class="wrap"><h2>How it goes</h2><ol><li><b>Tell us about your place</b><span>Beds, bathrooms, checkout time, who does the linen.</span></li><li><b>We look for a fit</b><span>We check right to work, and ask for insurance and a reference, before we introduce anyone.</span></li><li><b>Start with one clean</b><span>Carry on if you’re happy.</span></li><li><b>You know the price first</b><span>You pay the cleaner their price. Our fee is 10% on top, minimum £3, rounded up to the next pound.</span></li></ol><a class="btn dark" href="/how-we-vet.html">See exactly what we check</a></div></section>
<section class="area" id="area"><div class="wrap"><h2>Not sure you’re in it?</h2><form id="af"><label class="vh" for="aq">Town or postcode</label><input id="aq" autocomplete="off" maxlength="40" placeholder="Town or postcode"><button class="btn" type="submit">Check</button></form><p id="ar" class="ar" aria-live="polite"></p></div></section>
<section class="keep"><div class="wrap" style="padding-bottom:92px"><h2>Clean round here? Keep all of it.</h2><p>You set your price and the host pays you, on the day. We never take a cut.</p><a class="btn dark" href="/for-cleaners.html">Join free</a></div></section>
`;
}

export async function areaPage(env, url, p) {
  const { results } = await env.DB.prepare(`SELECT id,name,codes,towns,stage ${OPEN} ORDER BY id`).all(), i = results.findIndex(a => slug(a.name) === p.slice(7).replace(/\/$/, ""));
  if (i < 0) return new Response(null, { status: 302, headers: { location: "/#area", "cache-control": "no-store" } }); // closed, planned or mistyped
  const a = results[i], n = esc(a.name), html = await (await env.ASSETS.fetch(new Request(url.origin + "/how-we-vet"))).text(), from = html.indexOf("<section"), to = html.indexOf("<footer");
  const abs = s => s.replace(/(href|src)="(?![a-z]+:|\/|#)/g, '$1="/');
  const top = abs(html.slice(0, from)).replace(/<title>.*?<\/title>/, () => `<title>Airbnb and holiday-let cleaners in ${n} | Changeover Crew</title><link rel="canonical" href="${esc(env.SITE_URL)}/areas/${slug(a.name)}">`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, x) => `${x}Changeover cleaners for Airbnb and holiday lets in ${n}. Independent local cleaners, right to work checked. Fee shown up front.`);
  return new Response(top + middle(a, i) + abs(html.slice(to)), { headers: { "content-type": "text/html;charset=utf-8", "cache-control": "public, max-age=300" } });
}
/* The ordinary sitemap, plus a line for each running area. */
export async function sitemap(env, req) {
  const xml = await (await env.ASSETS.fetch(req)).text(), { results } = await env.DB.prepare(`SELECT name ${OPEN} ORDER BY id`).all();
  return new Response(xml.replace("</urlset>", results.map(a => `<url><loc>${env.SITE_URL}/areas/${slug(a.name)}</loc></url>\n`).join("") + "</urlset>"), { headers: { "content-type": "application/xml", "cache-control": "public, max-age=300" } });
}
