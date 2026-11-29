#!/usr/bin/env python3
"""Usage: python3 promises.py <site_dir> <page.html> [page.html ...]
Prints every heading, button/link label and list item per page in reading order,
so the promises a site makes can be compared page by page and against its demos."""
import html, re, sys, os, signal
signal.signal(signal.SIGPIPE, signal.SIG_DFL)
root, pages = sys.argv[1], sys.argv[2:]
if not pages: sys.exit(__doc__)
for f in pages:
    s = open(os.path.join(root, f), encoding='utf-8').read()
    s = re.sub(r'<(script|style|svg)[\s\S]*?</\1>', '', s)
    s = re.sub(r'<header[\s\S]*?</header>', '', s, count=1)
    s = re.sub(r'<footer[\s\S]*?</footer>', '', s)
    print('=====', f)
    for m in re.finditer(r'<(h[1-4]|li|button|a|p|dd|figcaption)\b[^>]*>([\s\S]*?)</\1>', s):
        t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', m.group(2)))).strip().replace('⁠', '')
        if t: print(f'  {m.group(1):10} {t[:140]}')
