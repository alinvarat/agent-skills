---
name: logo-design
description: Design an original logo as clean, self-contained SVG (icon, horizontal, stacked, wordmark; dark/light; transparent/background), test it at favicon sizes, iterate on feedback and export PNGs. Use on "ทำโลโก้", "logo", "wordmark", "ไอคอนแบรนด์", favicon or profile-picture marks. Not for brand strategy/naming (founder-brand) or posters (product-photo-poster).
---

# Logo design

Output: SVG + PNG files in the project the user names (default `<project>/docs/03-marketing/brand/logo-vN/`), a preview sheet, and a short note of what each concept means. Nothing is registered, bought or published.

## 1. Brief (read before asking)
1. Read what already exists: brand docs, website CSS colour/font tokens, current logo or profile image, tone guide, trademark check. Summarise it in 3 lines.
2. Ask only what is missing, in one batch (max 4 questions): what the business promises, who sees the logo first, colours or fonts that must be kept, things to avoid. "Just make it" means use the existing site tokens.
3. Write down 3–5 clichés of the category to avoid (e.g. travel: plane, pin, globe; tech: circuit, cloud). The user's own rules win over these defaults.

## 2. Concepts
1. Make 3 concepts that differ by **idea**, not by colour: each is one metaphor from the brand promise, explained in one Thai sentence.
2. Every concept ships the same layouts so they compare fairly: `icon` (square), `horizontal` (icon + wordmark), `stacked` (icon above wordmark), plus one shared `wordmark` (text only).
3. Generate SVG with a script (Python) so every variant comes from one source. Never hand-edit the outputs.

## 3. SVG rules (all must hold)
- `viewBox` set; icon drawn on a 100×100 grid then scaled; group names `icon` / `wordmark` where useful.
- Self-contained: no external fonts, images or `<use>` to other files. **Convert all text to outlines** with `scripts/svgtext.py` (handles Thai marks via GPOS anchors). Then compare the outlined Thai against a browser rendering of the same font; fix any floating or misplaced vowel/tone mark before continuing.
- Flat fills, at most 2 colours plus the background colour. Gradients only on request.
- Strokes at least 4 units on the 100 grid; no detail smaller than 3 units.
- Icon keeps about 19% padding so a circular crop (LINE, Facebook) does not cut it.
- Schemes: `dark` (light marks for dark backgrounds) and `light` (dark marks for light backgrounds), each with `_bg` and transparent. Use a deeper accent on light backgrounds when the dark-mode accent is below 3:1 against it.
- Thai text uses the user's Thai font (Sarabun unless stated). Use only fonts with a licence that allows logo use (OFL fonts are fine).

## 4. Checks before showing the user
1. Render a preview sheet with headless Chrome and look at it: every concept, both schemes, and a favicon strip at 16, 32 and 64 px.
2. When a detail disappears or merges at 32 px, simplify or thicken it, or make a separate small-size icon.
3. Check contrast: wordmark text ≥ 4.5:1 and icon marks ≥ 3:1 against their background (compute from hex).
4. Check the Thai tagline in the zoomed render: marks sit on the right consonant.
5. Look for accidental resemblance to well-known logos in the same category; flag it instead of shipping it.

## 5. Iterate
- Show the preview, recommend one concept with the reason, and ask which to continue. A user remark like "อันนี้ก็ ok" selects that concept.
- One small tweak: edit the generator and rebuild. Each new round goes to `logo-vN+1/`; never overwrite a version the user has seen.
- When the user picks one, build the final kit only for that concept.

## 6. Export and hand off
1. Export PNGs: `bash scripts/export_png.sh "<logo dir>" 1024 2` (icons 1024 px, others 2× the SVG size; transparent when the SVG has no background). The script needs Google Chrome or Chromium.
2. Read back a sample of PNGs: size, mode (RGBA for transparent), corner pixel.
3. For the chosen concept also export favicon sizes (16/32/48/180/192/512) and a monochrome (single-colour) version.
4. Report: file folder, concept chosen, what is still provisional (trademark check, user approval).

Scripts: `scripts/svgtext.py` (text → outlines, Thai marks), `scripts/export_png.sh` (SVG → PNG).
