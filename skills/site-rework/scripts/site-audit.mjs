// Usage: node site-audit.mjs <baseUrl> <page1,page2,...> <outDir> [widths=1440,390]
// For every page and width: scrolls the whole page (triggers reveal/lazy content), records
// page errors, horizontal overflow, clipped text, half-empty multi-line text, blank bands
// inside sections, images that failed to load, then saves a full-page screenshot.
import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs';
const DEP = process.env.HOME + '/.cache/site-rework';
if (!fs.existsSync(DEP + '/node_modules/puppeteer-core')) execSync(`npm i --silent --prefix "${DEP}" puppeteer-core@23`, { stdio: 'inherit' });
const puppeteer = createRequire(DEP + '/node_modules/')('puppeteer-core');
const [base, list, out, ws = '1440,390'] = process.argv.slice(2);
if (!base || !list || !out) { console.error('usage: node site-audit.mjs <baseUrl> <pages,comma> <outDir> [widths]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
const b = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
let bad = 0;
for (const w of ws.split(',').map(Number)) for (const u of list.split(',')) {
  const p = await b.newPage(); const errs = [];
  await p.evaluateOnNewDocument(() => { window.__e = []; addEventListener('error', (e) => __e.push(String(e.message))); addEventListener('unhandledrejection', (e) => __e.push(String(e.reason))); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setViewport({ width: w, height: 900 });
  await p.goto(base.replace(/\/$/, '') + '/' + u, { waitUntil: 'networkidle0', timeout: 30000 });
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } scrollTo(0, 0); });
  await new Promise((r) => setTimeout(r, 600));
  const r = await p.evaluate((W) => {
    const o = [], vis = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && e.getClientRects().length; };
    if (document.documentElement.scrollWidth > W + 1) o.push('OVERFLOW page is ' + document.documentElement.scrollWidth + 'px wide');
    for (const e of document.querySelectorAll('main p, main li, main dd, main td')) {
      if (!vis(e) || e.closest('iframe')) continue;
      const multi = /flex|grid/.test(getComputedStyle(e).display) || [...e.querySelectorAll('*')].some((c) => getComputedStyle(c).display !== 'inline');
      const bw = e.getBoundingClientRect().width, L = e.getBoundingClientRect().left;
      if (e.scrollWidth > e.clientWidth + 2) o.push('CLIP ' + e.textContent.trim().slice(0, 50));
      const g = document.createRange(); g.selectNodeContents(e); const rows = {};
      [...g.getClientRects()].filter((x) => x.width > 2).forEach((x) => { const k = Math.round(x.top / 6); rows[k] = Math.max(rows[k] || 0, x.right); });
      const n = Object.keys(rows).length, used = Math.max(...Object.values(rows)) - L;
      if (!multi && n >= 2 && bw > 300 && used < bw * 0.6) o.push('HALF-EMPTY ' + Math.round(used) + '/' + Math.round(bw) + 'px ' + e.textContent.trim().slice(0, 50));
    }
    for (const s of document.querySelectorAll('main > section, main > div, body > section')) {
      if (!vis(s)) continue; const R = s.getBoundingClientRect(); let lo = R.bottom, hi = R.top;
      s.querySelectorAll('*').forEach((c) => { if ((!c.children.length || /IMG|IFRAME|VIDEO|CANVAS|SVG/.test(c.tagName)) && vis(c)) { const q = c.getBoundingClientRect(); if (q.height && q.width) { lo = Math.min(lo, q.top); hi = Math.max(hi, q.bottom); } } });
      if (lo - R.top > 220 || R.bottom - hi > 220) o.push('BLANK-BAND ' + (s.id || s.className || s.tagName).toString().slice(0, 30) + ' top ' + Math.round(lo - R.top) + 'px bottom ' + Math.round(R.bottom - hi) + 'px');
    }
    document.querySelectorAll('img').forEach((i) => { if (vis(i) && i.complete && !i.naturalWidth) o.push('IMG-FAILED ' + i.getAttribute('src')); });
    return o.concat((window.__e || []).map((x) => 'JS-ERROR ' + x));
  }, w);
  const all = r.concat(errs.map((x) => 'JS-ERROR ' + x)); bad += all.length;
  const shot = `${out}/${u.replace(/[^\w.-]/g, '_')}-${w}.png`;
  await p.screenshot({ path: shot, fullPage: true });
  console.log('##', w, u, '->', shot, all.length ? '\n  ' + all.join('\n  ') : 'clean');
  await p.close();
}
await b.close();
console.log(bad ? `FOUND ${bad} issue(s)` : 'ALL CLEAN');
