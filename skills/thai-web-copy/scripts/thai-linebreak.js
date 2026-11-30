// Drop-in runtime fix for Thai line breaks. Load once per page: <script src="thai-linebreak.js" defer></script>
// If the site translates text nodes, strip U+2060 before dictionary lookups.
/* Thai writers separate phrases with spaces, but the browser also breaks between dictionary words inside a phrase
   ("วิลล่าหลัง | เดี่ยว"). CSS word-break cannot stop that for Thai, so join the words of each space-separated
   Thai phrase with a word joiner (U+2060); lines then break only at spaces. After layout, any phrase that still
   spans two lines is wider than its box, so it goes back to normal word breaks instead of being cut mid-word.
   i18n lookups already strip U+2060. */
(function () {
  if (!(window.Intl && Intl.Segmenter)) return;
  const seg = new Intl.Segmenter('th', { granularity: 'word' }), TH = /[฀-๿]/, WJ = /⁠/g;
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE|NOSCRIPT)$/;
  const nodes = new Set();
  const join = (c) => (TH.test(c) ? [...seg.segment(c)].map((x) => x.segment).join('⁠') : c);
  const lines = (n, a, z) => { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, z); return new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 4))).size; };
  const blockOf = (el) => { while (el && el !== document.body && /^inline/.test(getComputedStyle(el).display)) el = el.parentElement; return el; };
  const inner = (b) => { const cs = getComputedStyle(b); return b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
  /* true when text spills out of its block (or the block out of its parent), or a line other than the last fills under 60% of the block */
  const poor = (b) => {
    const pa = b.parentElement, r = document.createRange(); r.selectNodeContents(b);
    if (b.scrollWidth > b.clientWidth + 1 || (pa && pa.scrollWidth > pa.clientWidth + 1)) return true;
    const box = b.getBoundingClientRect(), m = {};
    for (const q of r.getClientRects()) { if (q.width < 2) continue; if (q.right > box.right + 1 || q.left < box.left - 1) return true; const k = Math.round(q.top / 4); (m[k] = m[k] || []).push(q); }
    const ws = Object.values(m).map((a) => Math.max(...a.map((q) => q.right)) - Math.min(...a.map((q) => q.left)));
    return ws.length > 1 && ws.slice(0, -1).some((w) => w < inner(b) * 0.6);
  };
  /* glue every Thai phrase, then free the longest glued phrases one at a time until the block reads well */
  function layout() {
    nodes.forEach((n) => {
      if (!n.isConnected) return nodes.delete(n);
      const plain = n.data.replace(WJ, ''), parts = plain.split(/(\s+)/), g = parts.map((c, i) => (i % 2 ? c : join(c)));
      const set = () => { const v = g.join(''); if (n.data !== v) n.data = v; };
      set();
      const b = n.parentElement && n.parentElement.offsetParent ? blockOf(n.parentElement) : null; if (!b) return;
      const order = g.map((c, i) => i).filter((i) => !(i % 2) && g[i] !== parts[i]).sort((x, y) => parts[y].length - parts[x].length);
      const split = () => { let at = 0; for (let i = 0; i < g.length; i++) { const a = at; at += g[i].length; if (g[i] !== parts[i] && lines(n, a, at) > 1) return i; } return -1; };
      for (let k = 0; k < 40; k++) { const i = split(); if (i < 0) break; g[i] = parts[i]; set(); }
      for (const i of order) { if (!poor(b)) break; g[i] = parts[i]; set(); }
    });
    mo.takeRecords();
  }
  let t; const later = () => { clearTimeout(t); t = setTimeout(layout, 120); };
  const add = (n) => { const p = n.parentNode; if (p && !SKIP.test(p.nodeName) && TH.test(n.data)) { nodes.add(n); later(); } };
  const walk = (root) => { if (root.nodeType === 3) return add(root); if (root.nodeType !== 1 || SKIP.test(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) add(n); };
  const mo = new MutationObserver((ms) => ms.forEach((m) => { if (m.type === 'characterData') add(m.target); else m.addedNodes.forEach(walk); }));
  const boot = () => { walk(document.body); mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true }); };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  addEventListener('resize', later); document.addEventListener('toggle', later, true);
})();
