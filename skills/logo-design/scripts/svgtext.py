#!/usr/bin/env python3
"""Convert text to SVG path outlines with fontTools, including Thai/combining-mark
placement from the font's GPOS mark-to-base anchors (no HarfBuzz needed).

Usage as a module:
    from svgtext import Font
    d, width = Font("/path/Font.ttf").text("Brand Name", size=100, x=0, y=0, tracking=0)
    # d = SVG path data with baseline at y; place it with <path d="..."/>
CLI preview:
    python3 svgtext.py FONT.ttf "ข้อความ" > out.svg
Limits: no GSUB (ligatures/contextual forms), no kerning, no mark-to-mark stacking.
Check stacked Thai marks (e.g. ปั้น) visually against a browser rendering.
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen


class Font:
    def __init__(self, path):
        self.f = TTFont(path)
        self.gs = self.f.getGlyphSet()
        self.cmap = self.f.getBestCmap()
        self.upm = self.f["head"].unitsPerEm
        self.hmtx = self.f["hmtx"]
        self.markbase = []
        if "GPOS" in self.f:
            g = self.f["GPOS"].table
            for fr in g.FeatureList.FeatureRecord:
                if fr.FeatureTag != "mark":
                    continue
                for li in fr.Feature.LookupListIndex:
                    for st in g.LookupList.Lookup[li].SubTable:
                        if st not in self.markbase:
                            self.markbase.append(st)

    def mark_offset(self, base, mark):
        for st in self.markbase:
            mc, bc = st.MarkCoverage.glyphs, st.BaseCoverage.glyphs
            if mark in mc and base in bc:
                mr = st.MarkArray.MarkRecord[mc.index(mark)]
                ba = st.BaseArray.BaseRecord[bc.index(base)].BaseAnchor[mr.Class]
                if ba is None:
                    continue
                return ba.XCoordinate - mr.MarkAnchor.XCoordinate, ba.YCoordinate - mr.MarkAnchor.YCoordinate
        return None

    def text(self, s, size, x, y, tracking=0.0):
        """Return (path_d, width). Baseline at y. Thai marks are zero-advance in Sarabun."""
        k = size / self.upm
        d, pen_x, base, base_x = [], 0.0, None, 0.0
        for ch in s:
            g = self.cmap.get(ord(ch))
            if g is None:
                continue
            adv = self.hmtx[g][0]
            gx, gy = x + pen_x, y
            off = self.mark_offset(base, g) if (adv == 0 and base) else None
            if off:
                gx, gy = x + base_x + off[0] * k, y - off[1] * k
            elif adv:
                base, base_x = g, pen_x
            sp = SVGPathPen(self.gs)
            tp = TransformPen(sp, (k, 0, 0, -k, gx, gy))
            self.gs[g].draw(tp)
            d.append(sp.getCommands())
            if adv:
                pen_x += adv * k + tracking * size
        return " ".join(d), pen_x - (tracking * size if s else 0)

if __name__ == "__main__":
    f, txt = Font(sys.argv[1]), sys.argv[2]
    d, w = f.text(txt, 100, 20, 120)
    print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w + 40:.0f} 160"><path d="{d}"/></svg>')
