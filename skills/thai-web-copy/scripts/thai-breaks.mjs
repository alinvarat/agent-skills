// Usage: node thai-breaks.mjs <baseUrl> <page1,page2,...> [width=390]
//        node thai-breaks.mjs --seg "<thai text>"   (show how the browser's dictionary splits the words)
// Lists line breaks that fall inside a short Thai phrase (between two Thai letters, no space, phrase <= 22 letters).
// A trailing space at a line end has zero width; breaks with whitespace between the two letters are not counted.
import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs';
const a = process.argv.slice(2);
if (a[0] === '--seg') { const s = new Intl.Segmenter('th', { granularity: 'word' }); console.log([...s.segment(a[1] || '')].map((x) => x.segment).join('|')); process.exit(0); }
const [base, list, w = '390'] = a;
if (!base || !list) { console.error('usage: node thai-breaks.mjs <baseUrl> <pages,comma> [width] | --seg "<text>"'); process.exit(2); }
const DEP = process.env.HOME + '/.cache/site-rework';
if (!fs.existsSync(DEP + '/node_modules/puppeteer-core')) execSync(`npm i --silent --prefix "${DEP}" puppeteer-core@23`, { stdio: 'inherit' });
const puppeteer = createRequire(DEP + '/node_modules/')('puppeteer-core');
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
const b = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox'] });
let total = 0;
for (const pg of list.split(',')) {
  const p = await b.newPage(); await p.setViewport({ width: +w, height: 844 });
  await p.goto(base.replace(/\/$/, '') + '/' + pg, { waitUntil: 'networkidle2' }); await new Promise((r) => setTimeout(r, 1000));
  const r = await p.evaluate(() => {
    const TH = /[ก-๏]/, bad = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const el = n.parentElement; if (!el || !el.offsetParent || /SCRIPT|STYLE/.test(el.nodeName)) continue;
      const s = n.data; let prev = null;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '⁠') continue;
        const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1); const q = rg.getClientRects()[0]; if (!q || !q.width) continue;
        if (prev && q.top > prev.top + 4 && !/[\s ]/.test(s.slice(prev.i + 1, i)) && TH.test(s[i]) && TH.test(s[prev.i])) {
          const st = s.slice(0, prev.i).search(/\S*$/), en = s.slice(i).search(/\s|$/) + i, ph = s.slice(st, en).replace(/⁠/g, '');
          if (ph.length <= 22) bad.push(s.slice(Math.max(st, prev.i - 10), prev.i + 1).replace(/⁠/g, '') + '|' + s.slice(i, i + 10).replace(/⁠/g, ''));
        }
        prev = { top: q.top, i };
      }
    }
    return bad;
  });
  total += r.length; console.log(`${pg} ${r.length}`); r.forEach((x) => console.log('  ' + x)); await p.close();
}
await b.close(); console.log(total ? `FOUND ${total} mid-phrase break(s)` : 'NO MID-PHRASE BREAKS');
