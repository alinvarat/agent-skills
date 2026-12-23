---
name: kicad-analyzer
description: "Run scripted audit of KiCad schematics, PCBs, Gerbers and PDF schematics (net tracing, ERC/DRC/DFM, power tree, BOM, cross-check). Use on .kicad_sch/.kicad_pcb review, \"review my PCB\", \"ERC ผ่านไหม\", \"ตรวจวงจร/บอร์ด\". Not for designing/editing boards (kicad-board-design) or the go/no-go check before ordering (pcb-fab-prep)."
---

# KiCad Project Analysis Skill

> Install notes (this library): distributor skills (`digikey`, `mouser`, `lcsc`, `element14`, `bom`, `pcbway`, `jlcpcb`) and the `datasheets` skill are not installed here; use `jlcpcb-parts-matcher`, `ee-datasheet-master`, `pcb-fab-prep` instead. Scripts find the shared helpers by themselves; run them with plain `python3 <script>`. Work on a copy of the board in the scratch directory; never write analysis output into the project folder unless asked.

**Set the base path once per shell:**

```bash
KA="$HOME/.claude/skills/kicad-analyzer"      # this skill
SK="$HOME/.claude/skills"                       # sibling skills (emc-precompliance, spice-simulation)
```

All commands below use `python3 "$KA/scripts/<script>.py"`. Run `--help` on any script to see its exact flags.

## Related skills

| Skill | Purpose |
|-------|---------|
| `spice-simulation` | SPICE simulation verification of detected subcircuits |
| `emc-precompliance` | EMC pre-compliance risk analysis, consumes schematic + PCB analyzer output |
| `ee-datasheet-master` | Read datasheet PDFs for pin/rating verification |
| `jlcpcb-parts-matcher`, `pcb-fab-prep` | Live JLCPCB/LCSC stock and Gerber/BOM export |

**Handoff guidance:** Use this skill to parse schematics/PCBs and extract structured data. Hand off to `jlcpcb-parts-matcher` for BOM stock/package matching, `ee-datasheet-master` for datasheet facts, and `pcb-fab-prep` for fabrication outputs. During design reviews, run `spice-simulation` when a SPICE simulator is installed (check with `which ngspice ltspice xyce`) and `emc-precompliance` when both schematic and PCB analysis are available. Report each result at its strength: a SPICE `pass` measured against a real criterion (expected cutoff, ratio, gain) is a check; an `info` bench, or one built on a generic part model, is a measurement, not verification; EMC findings with `confidence: heuristic` are pre-compliance screening, not a compliance result.

**Before analysis:** When the user asks to analyze or review a KiCad project, check whether a `datasheets/` directory exists in the project. If not, offer to fetch datasheets for the key ICs first (see `references/datasheet-acquisition.md`; read PDFs with `ee-datasheet-master`) — this enables pin-level verification and decoupling validation against manufacturer specs. If the user declines or none can be found, proceed without datasheets — the analysis works without them but datasheet verification findings won't be available.

**If you see a `DS-001` finding in the analyzer output** (severity `error`, detector `audit_datasheet_coverage`), no part on the BOM has datasheet evidence, so the review cannot make a datasheet-verified claim about any of them. Facts read from the KiCad files themselves (nets, pads, tracks, DRC/ERC results) can still be stated as raw-file verified. Stop and either (a) obtain datasheets (`references/datasheet-acquisition.md`, `ee-datasheet-master`), (b) populate MPNs on the BOM parts, or (c) state explicitly in the report that every pin-level, electrical, and regulator finding is *consistency only*, and do not use the words "verified", "confirmed", or "per datasheet" for those findings. `DS-002` (datasheets missing but MPNs set) and `DS-003` (partial MPN coverage) are softer variants with the same implication for the parts they cite.

## Design Review Contract

When the user asks for a **design review**, **complete report**, **ready-to-fab assessment**, or anything equivalent, do not stop at running one or two analyzers and summarizing their findings. A design review in this skill has a stricter contract:

1. Read the full workflow in this `SKILL.md`, not just the analyzer command sections.
2. Read `references/report-generation.md` before writing the report.
3. Run every applicable analyzer for the files present in the project, then say explicitly which ones were and were not run.
4. Perform raw-file and datasheet cross-verification before claiming anything is "verified".
5. Triage likely analyzer false positives before elevating them into blockers.
6. If a required step could not be done, state it as a review gap, not as silent omission.

Treat this as the minimum bar. Analyzer JSON alone is not the final review.

### Minimum Review Checklist

For a full design review, explicitly account for each item below in the report:

- `datasheets/` present, synced, or verification gap stated
- `analyze_schematic.py`
- `analyze_pcb.py --full --schematic`
- `cross_analysis.py`
- `analyze_emc.py`
- SPICE simulation when any simulator is installed
- `analyze_thermal.py` when both schematic and PCB JSON exist
- `analyze_gerbers.py` when fabrication outputs exist
- lifecycle audit when network access and MPN coverage allow it
- prior review / prior run delta check
- raw schematic/PCB spot-verification elevated to full verification for critical parts
- explicit report sections for blockers, verification basis, false positives, and skipped analyses

If an item is not applicable, say why. If it was skipped, say why. If it failed, say how that limits confidence.

### Common Review Failure Modes

These are the failure modes this contract is meant to prevent:

- Stopping after schematic + PCB + EMC output and calling it a complete review
- Reporting analyzer findings without checking whether they are expected layout artifacts
- Claiming "verified" without direct datasheet evidence or structured extraction evidence
- Omitting thermal, lifecycle, prior-review delta, or gerber checks without disclosure
- Writing a report that lacks a verdict, blockers table, verification basis, or skipped-analysis notes
- Reading only the first part of this skill and missing the design-review workflow later in the file

## Run commands (the scripts exist under `$KA/scripts/`; flags checked against `--help`)

Prefer `--analysis-dir analysis/` (run-folder output tracked by a manifest; what diff/what-if expect). `--output file.json` is for one-off runs; given both, only `--output` is written. Add `--text` for a human-readable report, `--compact` for single-line JSON. `--stage {schematic,layout,pre_fab,bring_up}` and `--audience {designer,reviewer,manager}` filter text output.

```bash
python3 "$KA/scripts/analyze_schematic.py" <file.kicad_sch> --analysis-dir analysis/          # add --lifecycle for the obsolescence audit (network)
python3 "$KA/scripts/analyze_pcb.py" <file.kicad_pcb> --full --analysis-dir analysis/ --schematic analysis/<run_id>/schematic.json   # --proximity adds crosstalk
python3 "$KA/scripts/analyze_gerbers.py" <gerber_dir/> --analysis-dir analysis/                # --full dumps pin-to-net connectivity
python3 "$KA/scripts/cross_analysis.py" -s analysis/<run_id>/schematic.json -p analysis/<run_id>/pcb.json --analysis-dir analysis/
python3 "$KA/scripts/analyze_thermal.py" -s analysis/<run_id>/schematic.json -p analysis/<run_id>/pcb.json --analysis-dir analysis/   # --ambient 40
python3 "$SK/emc-precompliance/scripts/analyze_emc.py" --schematic sch.json --pcb pcb.json
python3 "$SK/spice-simulation/scripts/simulate_subcircuits.py" sch.json
python3 "$KA/scripts/summarize_findings.py" analysis/ --top 20 [--severity error] [--json]
python3 "$KA/scripts/diff_analysis.py" base.json head.json --text [--threshold 2.0]
python3 "$KA/scripts/what_if.py" analysis.json R5=4.7k --text                                 # sweeps, +-5%, --fix, --emc, --spice
python3 "$KA/scripts/lifecycle_audit.py" analysis.json [--temp-range industrial] [--only digikey,lcsc]
python3 "$KA/scripts/cross_verify.py" -s sch.json -p pcb.json                                   # mechanical PCB vs schematic geometry
python3 "$KA/review/scripts/deep_review_gate.py" analysis/deep_review.json --analysis-dir analysis/
```

If JSON shape surprises you, run `python3 "$KA/scripts/analyze_schematic.py" --schema` (same for `analyze_pcb.py`, `analyze_gerbers.py`) before writing a second extraction attempt. Read the analyzer JSON directly; do not write ad-hoc parsers.

## When X, read Y (all under `$KA/references/`)

| Situation | Read |
|-----------|------|
| Writing any design-review report | `report-generation.md` (required first) |
| Reading analyzer JSON by hand, field names, per-analyzer output list, verify-after-every-run notes, PCB rich checks (FD/TE/OR/SK/VP/BV/KO/CP) | `analyzer-guide.md` |
| Output envelope, stage/audience, run cache and `.kicad-happy.json` `analysis` keys, schema top-level keys, schematic rule IDs (SS/NT/RS/LB/PP/SP) | `output-conventions.md`, `output-schema.md`, `config-reference.md` |
| Getting datasheets, no sync scripts installed | `datasheet-acquisition.md`, `datasheet-verification.md` |
| How deep to verify; schematic vs PCB cross-reference checklist | `review-depth-and-cross-reference.md` |
| Thermal rules (TS/TP), what-if modes, lifecycle rules (LC/LT), diff details | `optional-tools.md`, `diff-analysis.md`, `what-if.md` |
| Per-IC datasheet comparison pass and `deep_review.json` | `deep-review-pass.md`, `deep-review.md` |
| In-depth schematic review | `schematic-analysis.md` |
| Advanced PCB: impedance, diff pairs, return paths, copper balance | `pcb-layout-analysis.md` |
| IPC/IEC spacing, current, annular ring, creepage tables; high voltage or mains | `standards-compliance.md` |
| Design intent / product class severity calibration | `design-intent.md` |
| PDF schematic or reference design | `pdf-schematic-extraction.md` (summary in `strategies-and-misc.md`) |
| Legacy KiCad 5 with missing pins | `supplementary-data-sources.md` |
| Analyzer script fails | `manual-schematic-parsing.md`, `manual-pcb-parsing.md`, `manual-gerber-parsing.md`, `net-tracing.md`, `gerber-parsing.md`, `file-formats.md` |
| OSHWA certification question | `oshwa-certification.md` |
| File types, quick checklists, probing practices, security notes, full reference index | `strategies-and-misc.md` |

## Workflow

**Workflow:** When analyzing a KiCad project, scan the project directory for all available file types and run **every applicable analyzer** — not just the one the user mentioned. A complete analysis uses all the data available. Use `--analysis-dir analysis/` on all analyzers to share a single run folder tracked by the manifest. For one-off runs without cache tracking, use `--output file.json` instead.

**Before starting the workflow below for a design review:** read `references/report-generation.md`. The report structure, verification basis rules, skipped-analysis disclosure, and false-positive triage expectations there are part of the review workflow, not optional polish added at the end.

1. **Scan the project directory** for `.kicad_sch`, `.kicad_pcb`, `.kicad_pro`, gerber directories, and `.net`/`.xml` netlist files.
2. **Sync datasheets** (see `references/datasheet-acquisition.md`) — this is a prerequisite for verification, not optional. Without datasheets, all subsequent verification is reduced to internal consistency checks — confirming the design agrees with itself, not that it's correct. Obtain datasheets before reading any analyzer output. The sync scripts are not installed here, so use the fallback methods (Datasheet property URLs, `ee-datasheet-master`, web search, ask the user). If critical IC datasheets can't be obtained, note this prominently in the report as a verification gap.
3. **Run the core analyzers.** If the schematic exists, run `analyze_schematic.py`. If the PCB exists, run `analyze_pcb.py --full --schematic <schematic JSON>` after it (SW-003 needs the schematic for the pad loop). If gerbers exist, run `analyze_gerbers.py` in parallel.
4. **Run cross-domain analysis** — when both schematic and PCB analysis exist, run `cross_analysis.py --schematic sch.json --pcb pcb.json`. This catches dangerous cross-domain bugs (connector current vs trace width, ESD gaps, decoupling adequacy, schematic/PCB sync).
5. **Run EMC pre-compliance** — when both schematic and PCB analysis exist, run `python3 "$SK/emc-precompliance/scripts/analyze_emc.py" --schematic sch.json --pcb pcb.json` (the script lives in the `emc-precompliance` skill — not under this skill's `$KA`). This is **required** during design reviews, not optional. The EMC skill runs 44 rule checks covering ground plane integrity, decoupling, switching harmonics, PDN impedance, diff pair skew, ESD paths, and more. Include results in the EMC section of the report.
6. **Run SPICE simulation** — first run `which ngspice ltspice xyce`. If any simulator is installed, SPICE is **required** before writing the report. Hand off to the `spice-simulation` skill: `python3 "$SK/spice-simulation/scripts/simulate_subcircuits.py" sch.json`. This validates filter frequencies, divider ratios, opamp gains, and more against actual simulation results. SPICE takes <1 second on most boards and catches value-computation errors (wrong resistor ratio, wrong cap for cutoff frequency) that no static analyzer finds. If both schematic and PCB analysis exist, run `python3 "$SK/spice-simulation/scripts/extract_parasitics.py" pcb.json --output parasitics.json` (needs the `--full` PCB JSON) and pass `--parasitics parasitics.json` — a path argument, not a bare flag — to add trace R and via L to low-pass RC-filter benches (other benches ignore it). Include results in the Simulation Verification section of the report. **Output schema:** top-level keys are `summary`, `simulation_results`, `workdir`, `total_elapsed_s`, `simulator`. Each entry in `simulation_results[]` has: `subcircuit_type`, `components` (list of refs, e.g. `["R5", "C3"]`), `reference` (joined refs, e.g. `"R5/C3"`), `status` (`pass`/`warn`/`fail`/`info`/`skip`), `expected` (dict of metric values), `simulated` (dict of measured values), `delta` (dict of error percentages).
7. **Run thermal analysis** — when both schematic and PCB analysis exist, run `analyze_thermal.py --schematic schematic.json --pcb pcb.json`. Estimates junction temperatures from package θJA and board thermal via correction. Include results in the Thermal Hotspot section of the report.
8. **Run lifecycle audit** (when network access and MPNs are available) — invoke via `analyze_schematic.py --lifecycle` flag. Checks component obsolescence status via distributor APIs. Include results in the Component Lifecycle section of the report, or note "Lifecycle audit not performed — [reason: no API keys / no network / no MPNs]."
9. **Read the `.kicad_pro`** project file directly (it's JSON) for design rules, net classes, and DRC/ERC settings.
10. **Check for prior design reviews** — scan the project directory for existing review files (`*review*.md`, `*design-review*.md`). If found, read the most recent one. If `auto_diff` is enabled and prior runs exist, run `diff_analysis.py` on current vs previous run and include the delta in the "Previous Review Delta" section.
11. **Verify each output** against the raw files and datasheets before using the data in your report.
12. **Produce a unified report** covering schematic analysis, PCB layout analysis, cross-domain findings, EMC risk assessment, simulation verification, thermal hotspots, and cross-reference findings. See `references/report-generation.md` for the report template.
13. **Disclose all review gaps explicitly** — if thermal, lifecycle, gerber, datasheet extraction, or prior-review delta were not performed, add a short "Not performed / limits" section to the report instead of omitting them silently.

The more data sources you combine, the more confident the analysis. A schematic-only review misses layout issues; a PCB-only review misses design intent. Always use everything available.
