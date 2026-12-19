# Deep Review pass

`$KA` = `$HOME/.claude/skills/kicad-analyzer` (set it in the shell first: `KA="$HOME/.claude/skills/kicad-analyzer"`). Text below is moved verbatim from the former SKILL.md.

## Deep Review Pass

After the analyzers have run, perform the Deep Review pass: a per-IC
comparison of actual usage against datasheet requirements. The
analyzers provide facts; this pass is where the judgment happens.

For each IC in the design:

1. Pull its datasheet facts — extraction cache first
   (`datasheets/extracted/<sanitized_mpn>.json`), PDF fallback (read it
   directly). If neither exists, say "<REF> unverified — no datasheet
   available" in the review text, not in deep_review.json, and move on.
2. Compare against actual usage in the analyzer JSON: supply voltages
   vs ratings, pin functions vs connections, required externals
   (inductors, caps, resistors) vs what the schematic has, thermal
   context. Derive the checks from the datasheet — every part has
   its own.
3. Where a limit needs computing, write a disposable helper script
   under `analysis/helpers/` that reads the analyzer JSON and prints
   the numbers. Cite script + result as evidence.
4. Record findings in `analysis/deep_review.json` (shape:
   `$KA/review/schemas/deep_review.schema.json`). Every
   finding needs an evidence block: at least one design anchor
   (component/net/pin) and at least one source (datasheet quote
   and/or computation).

Then check interacting pairs: shared rails (sequencing, combined load), bus partners (voltage levels, pull-up ownership), thermal neighbors. Freestyle digging is encouraged — follow what looks wrong.

Validate before reporting:

```bash
python3 "$KA/review/scripts/deep_review_gate.py" \
    analysis/deep_review.json --analysis-dir analysis/
```

The gate verifies citations, stamps finding_ids, and moves failures
to `quarantined[]` with reasons. Fix or accept quarantined entries;
the report renders them as unverified claims.

Re-review: if `analysis/deep_review.json` already exists from a prior
review, copy it aside first and open the new pass with a diff —
report fixed / still-open / new in the Previous Review Delta section:

```bash
cp analysis/deep_review.json analysis/deep_review.prev.json
# ... run the pass, then the gate ...
python3 "$KA/scripts/diff_analysis.py" \
    analysis/deep_review.prev.json analysis/deep_review.json --text
```

Big BOM: chunk by subsystem, or fan out per IC-group with subagents. See `references/deep-review.md` for comparison heuristics per part class, pair-check patterns, and helper-script conventions. `analysis/design_context.json` (if present) steers priorities — e.g. automotive tightens derating attention. Optional; never block on it.
