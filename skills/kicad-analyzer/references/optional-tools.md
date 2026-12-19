# Optional tools: diff, thermal, what-if, findings summary, lifecycle audit

`$KA` = `$HOME/.claude/skills/kicad-analyzer` (set it in the shell first: `KA="$HOME/.claude/skills/kicad-analyzer"`). Text below is moved verbatim from the former SKILL.md.

### Diff-Aware Design Comparison

Compare two analysis JSON outputs to see what changed between design revisions (e.g., base branch vs PR, v1 vs v2). Use when the user says things like "compare designs", "what changed", "diff my schematic", "show changes from main", or "diff base vs head". Full reference: `references/diff-analysis.md`.

```bash
# Compare two schematic analysis outputs (JSON to stdout)
python3 "$KA/scripts/diff_analysis.py" base.json head.json

# Human-readable text output
python3 "$KA/scripts/diff_analysis.py" base.json head.json --text

# Write to file, custom threshold (ignore <2% deltas)
python3 "$KA/scripts/diff_analysis.py" base.json head.json --output diff.json --threshold 2.0

# Ignore small percentage changes (e.g., rounding noise)
python3 "$KA/scripts/diff_analysis.py" base.json head.json --threshold 5.0 --text
```

Auto-detects analyzer type (schematic, PCB, EMC, SPICE). Reports:
- **Components**: new, removed, value/footprint/MPN changes
- **Signal analysis**: parameter shifts per detection type, driven by `detection_schema.SCHEMAS` identity and value fields
- **BOM**: added/removed line items, quantity changes
- **Connectivity/ERC**: new/resolved single-pin nets, floating nets, multi-driver nets, ERC warnings
- **EMC findings**: new/resolved findings with severity, risk score delta, per-net score changes
- **SPICE results**: status transitions (pass->fail regressions, fail->pass fixes), Monte Carlo concern changes
- **Severity classification**: `none` (no changes), `minor` (statistics only), `major` (component/signal/finding changes), `breaking` (SPICE regressions, new EMC `error` findings, new ERC warnings)

Also used programmatically by `analysis_cache.should_create_new_run()` to decide whether new outputs warrant a new timestamped run folder.

### Thermal Hotspot Estimation

Estimates junction temperatures of power-dissipating components by combining schematic power data with PCB thermal infrastructure (copper pour, thermal vias, package type). Use when the user says "check thermals", "thermal analysis", "will this overheat", "junction temperature", "power dissipation", or "thermal design".

```bash
# Recommended: integrate into the current run
python3 "$KA/scripts/analyze_thermal.py" \
    -s analysis/<run_id>/schematic.json \
    -p analysis/<run_id>/pcb.json \
    --analysis-dir analysis/

# Human-readable text report
python3 "$KA/scripts/analyze_thermal.py" -s schematic.json -p pcb.json --text

# Custom ambient temperature (default: 25°C), one-off output file
python3 "$KA/scripts/analyze_thermal.py" -s schematic.json -p pcb.json --ambient 40 -o thermal.json
```

Models each power component (LDO, switching regulator, shunt resistor) as a point heat source. Computes Tj = T_ambient + P_diss × Rθ_JA_effective, where Rθ_JA comes from a package lookup table (SOT-223: 60°C/W, QFN-5x5: 25°C/W, etc.) and is corrected for PCB thermal vias and copper pour. Rules:

| Rule | Condition | Severity |
|------|-----------|----------|
| TS-001 | Tj exceeds absolute maximum | error |
| TS-002 | Tj within 15°C of absolute maximum | error |
| TS-003 | Tj > 85°C (may affect nearby passives) | warning |
| TS-004 | P > 0.5W with no thermal vias | warning |
| TS-005 | Significant power, within safe limits | info |
| TP-001 | MLCC within 10mm of hot component | info |
| TP-002 | Electrolytic cap within 10mm of hot component | warning |

Thermal findings and assessments include the rich format envelope (detector, rule_id, summary, evidence_source, report_context). Rule IDs: TS-001..005 (safety), TP-001..002 (proximity), TH-DET (assessments).

### Interactive "What-If" Parameter Sweep

Instantly see the impact of component value changes on circuit behavior without re-running the full analyzer. Use when the user says "what if I change", "what happens if", "try a different value", "swap R5 to 4.7k", "parameter sweep", "what value gives me X", or wants to explore design trade-offs. Full reference: [`references/what-if.md`](what-if.md).

```bash
# Single value change
python3 "$KA/scripts/what_if.py" analysis.json R5=4.7k --text

# Sweep: comma list or log range
python3 "$KA/scripts/what_if.py" analysis.json R5=1k,2.2k,4.7k,10k --text
python3 "$KA/scripts/what_if.py" analysis.json R5=1k..100k:10 --text

# Tolerance corner analysis (±5% worst-case)
python3 "$KA/scripts/what_if.py" analysis.json R5=4.7k+-5% C3=100n+-10% --text

# Inverse solver, E-series snapping (divider target = Vout/Vin, e.g. 3.3 V of 5 V; filter = Hz)
python3 "$KA/scripts/what_if.py" analysis.json --fix 'voltage_dividers[0]' --target 0.66 --text
python3 "$KA/scripts/what_if.py" analysis.json --fix 'rc_filters[0]' --target 1000 --text

# EMC impact preview
python3 "$KA/scripts/what_if.py" analysis.json C3=1u --emc --text

# SPICE re-simulation on affected subcircuits
python3 "$KA/scripts/what_if.py" analysis.json R5=4.7k --spice --text

# Export patched JSON for further analysis (EMC, thermal, diff)
python3 "$KA/scripts/what_if.py" analysis.json R5=4.7k --output patched.json
```

Patches component values in the analyzer JSON, recalculates derived fields (filter cutoff, divider ratio, opamp gain, crystal load, current sense range, regulator Vout), and shows before/after comparison with percentage deltas. Supports single changes, multi-point sweeps (comma or log-range), tolerance corner analysis, inverse fix suggestions with E-series snapping, EMC impact preview, PCB parasitic awareness (auto-discovered or via `--pcb`), and SPICE re-verification.

### Findings Summary

Summarises findings across all analyzers in a run. Use when the user wants a top-N list, a severity-filtered view, or a machine-readable roll-up without reading individual JSON files. Reads the current run from `analysis/manifest.json`.

```bash
# Top findings from the current run (default: top 20)
python3 "$KA/scripts/summarize_findings.py" analysis/

# Limit to the top 10 error findings
python3 "$KA/scripts/summarize_findings.py" analysis/ --top 10 --severity error

# JSON output for programmatic consumption
python3 "$KA/scripts/summarize_findings.py" analysis/ --json

# Summarise a specific run by ID
python3 "$KA/scripts/summarize_findings.py" analysis/ --run <run_id>
```

Flags: `--top N` (default 20), `--severity` (filter to `error`/`warning`/`info`; `critical`/`high` mean `error`), `--run` (explicit run ID instead of latest), `--json` (machine-readable output); also `--confidence`, `--evidence-source`, `--by-confidence`, `--only-deterministic`, `--no-deep-review` (see `--help`).

### Component Lifecycle & Temperature Audit

Queries distributor APIs to check component lifecycle status (active, NRND, EOL, obsolete) and operating temperature range coverage. Use when the user says "check for obsolete parts", "lifecycle audit", "are any parts end of life", "temperature audit", "will this work at industrial temp range", or during production readiness reviews.

```bash
# Basic lifecycle check
python3 "$KA/scripts/lifecycle_audit.py" analysis.json

# With temperature range validation (preset or custom)
python3 "$KA/scripts/lifecycle_audit.py" analysis.json --temp-range industrial
python3 "$KA/scripts/lifecycle_audit.py" analysis.json --temp-range="-40,105"

# Query specific distributors only
python3 "$KA/scripts/lifecycle_audit.py" analysis.json --only digikey,lcsc

# Search for replacement parts when EOL/NRND found
python3 "$KA/scripts/lifecycle_audit.py" analysis.json --suggest-alternatives

# Save results
python3 "$KA/scripts/lifecycle_audit.py" analysis.json --output lifecycle.json
```

Reads the analyzer JSON BOM section, extracts unique MPNs, queries distributors (LCSC no-auth, DigiKey, element14, Mouser) for lifecycle status and operating temperature. Temperature presets: `commercial` (0/70°C), `industrial` (-40/85°C), `extended` (-40/105°C), `automotive` (-40/125°C), `military` (-55/125°C). Also checks datasheet extraction cache for temperature data before making API calls.

The lifecycle audit produces rich format findings: LC-001 (obsolete/discontinued), LC-002 (last time buy), LC-003 (NRND), LC-004 (unknown status), LC-005 (single source), LC-006 (long lead time), LT-001 (temperature violation). When `--lifecycle` is NOT passed (the default), `analyze_schematic.py` emits an `LC-007` info finding noting that the audit was skipped — keeps the gap explicit in the report's findings list instead of being a silent omission.

**Requires network access** — unlike the core analyzers, this script calls distributor APIs. Same environment variables as the distributor skills (DIGIKEY_CLIENT_ID/SECRET, MOUSER_SEARCH_API_KEY, ELEMENT14_API_KEY). LCSC requires no credentials.
