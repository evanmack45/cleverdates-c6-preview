// E2E for the C6 scan-first home (promoted 11/27; Shears PASS 4df9dfa). Usage: node e2e-scan.mjs <home-url>. qa/make-e2e.py folds this into e2e.mjs.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const url = process.argv[2];
const data = JSON.parse(readFileSync(new URL('../trios.json', import.meta.url)));
const KIND = JSON.parse(readFileSync(new URL('../kinds.json', import.meta.url)));
const HOME = 'https://closer.cleverdates.com/';
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS  ' : 'FAIL  ') + m); if (!c) fails++; };
const isAllowedForeign = (u) => {
  try {
    const h = new URL(u).hostname;
    return h === 'static.cloudflareinsights.com' || h === 'cloudflareinsights.com';
  } catch {
    return false;
  }
};
const origin = new URL(url).origin, home = new URL(url).origin + '/';
const foldProse = () => { let w = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = walk.nextNode())) { const el = t.parentElement; if (!el || el.closest('button,a,label,input,select,svg,summary,[hidden],script,style,template') || !el.closest('h1,h2,h3,h4,h5,h6,p,figcaption') || !el.checkVisibility()) continue;
    const r = document.createRange(); r.selectNodeContents(t); const rc = r.getBoundingClientRect(); if (rc.height === 0 || rc.top >= innerHeight) continue;
    w += (t.textContent.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length; } return w; };
const smallTaps = () => [...document.querySelectorAll('a,button,input,summary,select')].filter((e) => e.checkVisibility() && !e.disabled).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.tagName).trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((r) => r.w > 0 && (r.h < 48 || r.w < 48));
const icons = () => [...document.querySelectorAll('.ev')].map((e) => ({ id: e.dataset.id, use: e.querySelector('.ev-ic use')?.getAttribute('href'), sym: !!document.querySelector(e.querySelector('.ev-ic use')?.getAttribute('href') || '#none') }));
// QUALITY-BAR v1.3 hero: ONE element's visible box clipped to the viewport / (innerWidth*innerHeight). evaluate only, no scrolling.
const heroArea = (sel) => { const e = document.querySelector(sel); if (!e) return { sel, w: 0, h: 0, r: 0, sy: scrollY }; const b = e.getBoundingClientRect();
  const w = Math.max(0, Math.min(b.right, innerWidth) - Math.max(b.left, 0)), h = Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0));
  return { sel, w: +w.toFixed(2), h: +h.toFixed(2), r: +(w * h / (innerWidth * innerHeight)).toFixed(6), sy: scrollY }; };
// every element fully inside the viewport and the topmost thing at its centre (not under the sticky bar). evaluate only.
const inFold = (sel) => [...document.querySelectorAll(sel)].map((e) => { const b = e.getBoundingClientRect(); const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  const full = b.width > 0 && b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth; const at = full ? document.elementFromPoint(cx, cy) : null;
  return { t: e.textContent.trim().slice(0, 4), ok: full && !!at && (at === e || e.contains(at)), top: Math.round(b.top), bottom: Math.round(b.bottom), at: at ? (at.id || at.className || at.tagName) : 'out' }; }).filter((x) => !x.ok);
for (const w of [390, 1280]) {
  const tag = `(${w})`, mobile = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: mobile ? 844 : 800 }, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [], foreign = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !/^(data|blob):/.test(u) && !isAllowedForeign(u)) foreign.push(u); });
  await p.goto(url, { waitUntil: 'networkidle' });
  const head = await p.evaluate(() => ({ robots: document.querySelector('meta[name=robots]')?.content, canon: document.querySelector('link[rel=canonical]')?.href }));
  ok(!head.robots && head.canon === HOME, `indexable (no robots meta), canonical is the home ${head.canon} ${tag}`);
  const lk = await p.evaluate(() => { const l = document.querySelector('header .lockup'); const s = l?.querySelector('svg'); const r = s?.getBoundingClientRect(); return { has: !!s, name: l?.textContent.trim() || l?.getAttribute('aria-label'), w: r?.width }; });
  ok(lk.has && /Clever Dates/.test(lk.name) && lk.w >= 24, `header lockup: mark ${Math.round(lk.w)}px + "${lk.name}" ${tag}`);
  if (mobile) { const ha = await p.evaluate(heroArea, '#picks');
    ok(ha.sy === 0 && ha.r >= 0.35, `hero = one element #picks (three moment tiles): visible ${ha.w}x${ha.h}, ${ha.r} of 390x844 (need 0.35), scrollY ${ha.sy} ${tag}`); }
  const tf = await p.evaluate(inFold, '.ev, #lock');
  ok(tf.length === 0, `three tiles and Pick two fully in the first screen, not covered ${JSON.stringify(tf)} ${tag}`);
  const fp = await p.evaluate(foldProse);
  ok(fp <= 40, `prose above the fold is ${fp} words (cap 40) ${tag}`);
  let sm = await p.evaluate(smallTaps);
  ok(sm.length === 0, `every visible tap target is >= 48x48 ${JSON.stringify(sm.slice(0, 5))} ${tag}`);
  let ic = await p.evaluate(icons);
  ok(ic.length === 3 && ic.every((x) => x.sym && x.use === `#k-${KIND[x.id]}`), `each moment tile has its kind pictogram ${ic.map((x) => x.id + ':' + x.use).join(' ')} ${tag}`);
  const art = await p.evaluate(() => [...document.querySelectorAll('main > section')].map((s) => ({ c: s.className, g: !!s.querySelector('img, svg') })));
  ok(art.length >= 3 && art.every((x) => x.g), `every section carries an image or graphic ${JSON.stringify(art)} ${tag}`);
  // play the first round with the right answer
  const ids = await p.$$eval('.ev', (bs) => bs.map((x) => x.dataset.id));
  const t = data.trios.find((x) => x.e.join('.') === ids.join('.'));
  ok(!!t, `round 1 is a real trio (${ids.join('.')}) ${tag}`);
  for (const id of t.answer) await p.click(`.ev[data-id="${id}"]`);
  await p.click('#lock'); await p.waitForSelector('#reveal:not([hidden])'); await p.waitForTimeout(400);
  ok((await p.textContent('#verdict')) === 'Right.' && (await p.textContent('#hook')) === t.hook, `right pair gives "Right." and the hook ${tag}`);
  sm = await p.evaluate(smallTaps);
  ok(sm.length === 0, `reveal: every visible tap target is >= 48x48 ${JSON.stringify(sm.slice(0, 5))} ${tag}`);
  ok((await p.$$('#srcs a')).length >= 1, `reveal lists source links ${tag}`);
  await p.click('#dare-btn'); await p.waitForTimeout(200);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(clip.startsWith(HOME + '#t=') && clip.includes(t.e.join('.')), `Dare a friend copies a home link for this trio (${clip}) ${tag}`);
  const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null); await p.click('#card-btn'); const d = await dl;
  ok(!!d && /\.png$/.test(d.suggestedFilename()), `Save card image hands over a PNG (${d?.suggestedFilename()}) ${tag}`);
  await p.click('#next'); await p.waitForTimeout(400);
  ic = await p.evaluate(icons);
  const ids2 = ic.map((x) => x.id);
  ok(ids2.join('.') !== ids.join('.') && ic.every((x) => x.sym && x.use === `#k-${KIND[x.id]}`), `Next round: pictograms follow the new moments ${ids2.join('.')} ${tag}`);
  // every event in the data has a kind with a symbol
  const allK = await p.evaluate((ks) => ks.every((k) => !!document.querySelector('#k-' + k)), [...new Set(Object.values(KIND))]);
  ok(Object.keys(data.events).every((id) => KIND[id]) && allK, `all ${Object.keys(data.events).length} events map to a drawn pictogram ${tag}`);
  ok(/for sale/i.test(await p.textContent('footer')), `for-sale footer kept ${tag}`);
  const store = await p.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie }));
  ok(store.ls === 0 && store.ss === 0 && store.ck === '', `nothing stored (${JSON.stringify(store)}) ${tag}`);
  ok(errs.length === 0 && foreign.length === 0, `no console errors, no third-party requests ${errs.concat(foreign).join(' | ')} ${tag}`);
  await ctx.close();
}
const ctx = await b.newContext(); const p = await ctx.newPage();
const smx = await (await p.request.get(new URL('sitemap.xml', home).href)).text();
ok(!/scan-preview/.test(smx) && /<loc>[^<]*\/<\/loc><lastmod>2026-\d\d-\d\d<\/lastmod>/.test(smx), 'sitemap lists the home with a lastmod and not /scan-preview/');
const ht = await (await p.request.get(home)).text();
ok(!/scan-preview/.test(ht), 'the home does not link /scan-preview/');
const rd = await (await p.request.get(new URL('scan-preview/', home).href)).text();
ok(/name="robots" content="noindex"/.test(rd) && rd.includes(`rel="canonical" href="${HOME}"`) && rd.includes("location.replace('../' + location.search + location.hash)") && rd.includes('http-equiv="refresh"'), '/scan-preview/ is a noindex redirect page that keeps the query and hash');
const tr = data.trios[12], key = tr.e.join('.');
await p.goto(new URL(`scan-preview/#t=${key}`, home).href, { waitUntil: 'networkidle' }); await p.waitForSelector('.ev'); await p.waitForTimeout(200);
const shown = await p.$$eval('.ev', (bs) => bs.map((x) => x.dataset.id).join('.'));
ok(new URL(p.url()).pathname === '/' && new URL(p.url()).hash === `#t=${key}` && shown === key, `old /scan-preview/#t=${key} lands on the home with the same trio (${new URL(p.url()).pathname}${new URL(p.url()).hash})`);
await b.close();
console.log(fails ? `FAILED ${fails} of ${n}` : `ALL PASS (${n})`);
process.exit(fails ? 1 : 0);
