---
name: thai-web-copy
description: "Write or fix clear, natural Thai copy for websites, demos, back offices and sales pages. Use on \"คำงง\", \"ใช้คำไม่รู้เรื่อง\", \"ตรวจคำในเว็บ\", \"เขียนข้อความหน้าเว็บ\", or before shipping Thai UI copy. Covers Thai UI strings too (errors, empty states, buttons). Not for English-only copy (ux-copy for UI, copywriting for marketing), legal text or quotations."
---

# Thai web copy

The test for every line: a customer reads it once and could picture it or act on it. If the customer could ask "หมายความว่าอะไร", the line fails.

## Rules
1. **Say a fact or an action the reader can picture.** Name a thing (ห้องน้ำ, สระ, เตียงคู่), a number, a time or what to do next. A feeling alone is not a fact.
   - Fails: "พร้อมใช้ตั้งแต่คืนแรก" (ready for what? every hotel room is ready), "ชั่วโมงที่ได้หายใจช้าลง".
   - Passes: "ดูห้องพัก ห้องน้ำ และห้องอาหารได้ก่อนจอง", "นวดในห้องเงียบ มองเห็นสวน".
2. **Use the words owners and guests say out loud.** Read the line aloud as if the owner were telling a guest face to face. If nobody would say it, rewrite it.
3. **No translated structures.** Do not write: ได้รับการ…, ทำการ…, มีความ… (as a noun phrase), ซึ่ง… chains, ให้กับ, ในการ…, เป็นอะไรที่…, คุณค่า/ประสบการณ์/โซลูชัน as headings, ก้าวต่อไป, ความจริงตอนนี้. Use a verb: "จองได้", "ดูได้", "เจ้าของได้อะไร".
4. **No vague praise or superlatives.** Cut ที่สุด, ครบครัน, ระดับพรีเมียม, ตอบโจทย์, ไม่เหมือนใคร, เต็มที่, "ขาย…ได้เต็มที่", unless a fact follows that proves it.
5. **Make clear who does what.** Each sentence names its actor when it is not obvious: ลูกค้า, แขก, เจ้าของ, เรา, ระบบ.
6. **One idea per sentence, key fact first.** Keep sentences short, about 20 words or fewer. People scan; the first words of a heading, card or button carry the meaning.
7. **Labels match actions.** A button says what happens ("ถามวันว่าง", "ดูห้องว่าง"). An instruction uses the same words as the button it points at.
8. **Short labels are complete phrases.** Two-word mood tags must still read as Thai: "สดใส ริมทะเล", not "สดใส ทะเล".
9. **Never invent facts** while rewriting: no new prices, sizes, times, reviews or numbers. When a fact is missing, write less, not something made up.

## Audit an existing site
1. Find the source. When pages are generated, edit the generator or data files, never the built HTML.
2. Extract every visible Thai string, plus alt, title, aria-label and placeholder text, into a list (page, text). Deduplicate.
3. Flag each line that breaks a rule above. Write the flag list with page, current text, rule broken and the proposed line.
4. Rewrite only the flagged lines. Leave lines that already pass, even if you would phrase them differently: owners dislike copy that keeps changing.
5. When the site has a translation dictionary, update the matching key and its English value for every changed line. Then read the English of every visible line too, because the owner may not read English: fix values whose meaning differs from the Thai (for example "ผ้าเช็ดตัวและสบู่จากบ้าน" means the house provides them), values copied from another page ("cottage" on a hotel page), and stiff phrasing that no English speaker would write ("Still, relaxing", "massage seekers"). The same rules apply in English: concrete, plain, short.
6. Rebuild, reread the changed lines in place on a phone width, and run the project's missing-translation and layout checks.
7. Report the changed lines as before → after.

## Line breaks (do this on every site with Thai text)
Browsers break Thai between dictionary words, so a phrase like "วิลล่าหลัง|เดี่ยว" splits across lines. CSS cannot stop it: `word-break: keep-all` and `auto-phrase` were tested and do not work for Thai.
1. Install the runtime fix once per site: copy `scripts/thai-linebreak.js` into the site's shared JS (or load it with `defer`). It joins the words of each space-separated phrase with U+2060, then frees the longest phrase in a block when the block would overflow or leave a line under 60% full.
2. When the site has a translation lookup keyed by Thai text, strip `⁠` before the lookup.
3. Write copy with a space between phrases, the way Thai is written by hand. A phrase longer than about 22 letters may still break inside; shorten it or add a space at a natural pause.
4. Check: `node "<skill>/scripts/thai-breaks.mjs" <base_url> <pages,comma> 390` must list no break inside a short phrase. A word the browser splits badly shows with `node "<skill>/scripts/thai-breaks.mjs" --seg "<text>"`; reword it (for example "สดกลางคืน" splits as "สดก|ลาง", so write "สดตอนค่ำ").
5. Then run `node "<site-rework skill dir>/scripts/site-audit.mjs" <base_url> <pages,comma> "<scratch>/audit"` (it checks 1440 and 390; no need to load the whole site-rework skill): the fix must not add `CLIP` or `HALF-EMPTY` lines.

## Write new copy
Write the fact first, then the feeling if room is left. Check each line against the rules before handing it over.

Sources and research notes: [references/sources.md](references/sources.md).
