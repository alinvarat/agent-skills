# Output envelope, stage/audience filters, run cache, schema keys, schematic rule IDs

`$KA` = `$HOME/.claude/skills/kicad-analyzer` (set it in the shell first: `KA="$HOME/.claude/skills/kicad-analyzer"`). Text below is moved verbatim from the former SKILL.md.

### Harmonized Output Format

All analyzers produce a uniform output envelope:

```json
{
    "analyzer_type": "schematic|pcb|emc|cross_analysis|thermal|gerber|lifecycle|spice",
    "schema_version": "1.4.0",
    "summary": {
        "total_findings": 42,
        "by_severity": {"error": 3, "warning": 15, "info": 24}
    },
    "findings": [
        {"rule_id": "...", "detector": "...", "severity": "...", "confidence": "...", "evidence_source": "...", "summary": "...", ...}
    ],
    "trust_summary": {
        "total_findings": 42,
        "trust_level": "high|mixed|low",
        "by_confidence": {"deterministic": 20, "heuristic": 18, "datasheet_backed": 4},
        "by_evidence_source": {"datasheet": 4, "topology": 10, "heuristic_rule": 18, ...},
        "provenance_coverage_pct": 96.5
    }
}
```

The `findings` list is the single authoritative source for all findings. Use `finding_schema.get_findings()` or `finding_schema.group_findings()` to filter by detector, rule prefix, or category. Detector names are available as constants in `finding_schema.Det`. Severities are `error`, `warning`, or `info`; confidence is `deterministic`, `heuristic`, or `datasheet-backed`.

All analyzers support `--text` (human-readable report), `--analysis-dir`
(run-folder output, preferred) and `--output` (one JSON file). Pass only one
JSON destination: given both, every analyzer writes only `--output` (the
`capability_mode.json` sidecar still goes to `--analysis-dir`).

### Stage and Audience Filtering

All analyzers support `--stage` and `--audience` flags:

**Stages:** `schematic`, `layout`, `pre_fab`, `bring_up`
**Audiences:** `designer` (default), `reviewer`, `manager`

```bash
# Show only layout-relevant findings for a reviewer
python3 "$KA/scripts/analyze_pcb.py" board.kicad_pcb --stage layout --audience reviewer --text

# Manager summary of schematic review readiness
python3 "$KA/scripts/analyze_schematic.py" design.kicad_sch --audience manager --text

# Pre-fab checklist for cross-domain analysis
python3 "$KA/scripts/cross_analysis.py" -s sch.json -p pcb.json --stage pre_fab --text
```

JSON output always includes all findings. `--stage` adds `stages` and `in_active_stage` fields to each finding plus a `stage_filter` summary. `audience_summary` is always computed with designer/reviewer/manager views. `--text` output respects both flags.

### Generated Files

Analysis outputs are stored in `analysis/` with timestamped run folders managed by `analysis_cache.py`. The manifest (`analysis/manifest.json`) tracks all runs.

| File Type | Location | Regenerable? | Commit to git? |
|-----------|----------|-------------|----------------|
| Analyzer JSON | `analysis/<timestamp>/*.json` | Yes (expensive) | Configured by `track_in_git` in `.kicad-happy.json` (default: no) |
| Manifest | `analysis/manifest.json` | Yes | Always (tracked by default) |
| Design review report | User-chosen path | Yes | Optional |

When creating design reviews, check the manifest for prior runs. If `auto_diff` is enabled and prior runs exist, automatically diff current vs previous using `diff_analysis.py` and include the delta in the "Previous Review Delta" section.

See also the `bom` skill's cleanup section for datasheets, order CSVs, and backups.

### Analysis Cache Configuration

The `analysis` section in `.kicad-happy.json` controls the shared analysis output directory:

```json
{
  "analysis": {
    "output_dir": "analysis",
    "retention": 0,
    "auto_diff": true,
    "track_in_git": false,
    "diff_threshold": "major"
  }
}
```

| Field | Default | Description |
|-------|---------|-------------|
| `output_dir` | `"analysis"` | Analysis directory; a relative path without `..`, resolved against the working directory |
| `retention` | `0` | Max unpinned runs to keep. `0` = keep all (default) |
| `auto_diff` | `true` | Auto-include delta section in design reviews |
| `track_in_git` | `false` | When false, JSONs gitignored but manifest tracked |
| `diff_threshold` | `"major"` | Severity that triggers new timestamped folder: `all` (= `minor`), `minor`, `major`, `breaking` |

All fields are optional. Missing fields use defaults.

### Output JSON Schema Quick Reference

**Schematic analyzer top-level keys:**
```
analyzer_type, schema_version, summary, findings, trust_summary,
inputs, compat, assessments, diagnostics, kicad_version, file_version, title_block, statistics,
bom, components, nets, subcircuits, ic_pin_analysis, transistor_pin_analysis,
design_analysis, connectivity_issues, rail_voltages
```
Optional (present when non-empty): `hierarchy_warning` (sub-sheet run without its root), `net_classifications`, `pdn_impedance`, `sleep_current_audit`, `power_budget`, `power_sequencing`, `bom_optimization`, `test_coverage`, `assembly_complexity`, `usb_compliance`, `inrush_analysis`, `sheets` (multi-sheet only), `missing_info`, `bom_lock`, `project_settings`

Key nested structures:
- `statistics`: `{total_components, unique_parts, dnp_parts, total_nets, total_wires, total_no_connects, component_types, power_rails, missing_mpn, ...}`
- `bom[]`: `{reference, references[], value, footprint, mpn, manufacturer, datasheet, quantity, dnp, ...}`
- `components[]`: `{reference, value, footprint, lib_id, lib_name, type, category, mpn, datasheet, dnp, in_bom, parsed_value, ...}`
- `nets{net_name}`: `{pins[], wires, labels[], ...}` — each pin: `{component, pin_number, pin_name, pin_type, ...}` (NOT `ref` or `pin`)
- `subcircuits[]`: IC-neighborhood groupings (`{center_ic, ic_value, neighbor_components, ...}`), NOT a categorized detection index — see the JSON field cheat sheet at the top of this file.
- **Detected subcircuits live in `findings[]`** — power regulators, voltage dividers, RC/LC filters, feedback networks, opamp/transistor/bridge/crystal circuits, current sense, decoupling, protection, buzzer/speaker, Ethernet/HDMI/memory interfaces, RF chains/matching, BMS, key matrices, isolation barriers, addressable LED chains, and design observations all emit as findings with matching `Det.*` detectors. Use `get_findings(data, Det.POWER_REGULATORS)` etc. to fetch them. The pre-v1.3 `signal_analysis` wrapper and its top-level detection lists are gone.

**PCB analyzer top-level keys:**
```
analyzer_type, schema_version, summary, findings, trust_summary,
inputs, compat, assessments, diagnostics, kicad_version, file_version, statistics, layers, setup,
nets, net_name_to_id, board_outline, component_groups, footprints,
tracks, vias, zones, keepout_zones, connectivity, net_lengths
```
Optional: `power_net_routing`, `decoupling_placement`, `ground_domains`, `layer_transitions`, `silkscreen`, `board_metadata`, `dimensions`, `groups`, `net_classes`, `dfm_summary`, `placement_density`, `copper_presence_summary`, `board_thickness_mm`, `thermal_pad_scan`, `trace_proximity` (with `--proximity`). Sections previously at top level (`thermal_analysis`, `thermal_pad_vias`, `tombstoning_risk`, `placement_analysis`, `current_capacity`, `copper_presence`, `dfm`) are now in `findings[]`. With `--full`, the output also includes a `connectivity_graph` section (see "Connectivity Graph" above).

Key nested structures:
- `net_lengths` is a **list** (not dict): `[{net, net_number, total_length_mm, segment_count, via_count, layers{}}, ...]` sorted by length descending
- `power_net_routing` is a **list**: `[{net, track_count, total_length_mm, min_width_mm, max_width_mm, widths_used[]}, ...]`
- `footprints[]`: `{reference, value, footprint, layer, pad_nets{}, sch_path, sheetname, sheetfile, connected_nets[], ...}`
- `statistics`: `{footprint_count, copper_layers_used, smd_count, tht_count, zone_count, via_count, routing_complete, ...}`

**Gerber analyzer top-level keys:**
```
analyzer_type, schema_version, summary, findings, trust_summary,
directory, generator, layer_count, statistics, completeness, alignment,
drill_classification, pad_summary, board_dimensions, gerbers, drills
```

### Schematic Analyzer Rule IDs

All schematic rule findings appear in `findings[]`. The following rule IDs are produced by the schematic analyzer:

| Rule | Detector | Condition | Severity |
|------|----------|-----------|----------|
| SS-001 | `audit_sourcing_gate` | MPN coverage < 50% | error |
| SS-002 | `audit_sourcing_gate` | MPN coverage 50–80% | warning |
| SS-003 | `audit_sourcing_gate` | MPN coverage 80–100% | info |
| NT-001 | `analyze_connectivity` | Single-pin net: signal pin | warning |
| NT-001 | `analyze_connectivity` | Single-pin net: power_out or passive pin | info |
| RS-001 | `audit_rail_sources` | Rail has no declared source (no power_out pin, no PWR_FLAG, no bridged-jumper or regulator output) | warning |
| RS-002 | `audit_rail_sources` | Rail depends on user closing an open jumper | error |
| RS-003 | `audit_rail_sources` | Rail sourced indirectly via a bridged-by-default solder jumper or ferrite — functional but consider adding PWR_FLAG | info |
| LB-001 | `detect_label_aliases` | Net has >= 2 distinct global/hierarchical labels (power nets excluded) | info |
| PP-001 | `audit_power_pin_dc_paths` | IC power_in pin reaches a rail only through a capacitor (2-hop BFS) | error |
| SP-001 | `detect_shorted_two_pin_components` | Two-pin passive or diode with both pins on one net (jumpers, net ties, 0R, DNP excluded); >= 5 on one net collapse into one net-level finding | warning |

SS-001 is a pre-fab blocker — an `error` finding that should be resolved before ordering. NT-001 severity depends on pin type: signal pins (digital I/O, bidirectional) are `warning`; power_out and passive pins are `info`. RS-001 is reserved for the "no source at all" case (warning); the softer "sourced via bridged jumper / ferrite" case has its own rule_id RS-003 (info) so reviewers and CI gates can filter the two independently. PP-001 uses a 2-hop BFS over the net graph, rejecting capacitor edges, to confirm a direct DC path from a power rail to each IC power_in pin. PP-001 demotes to `info` on module-internal LDO rails (`VDDPLL_*`, `VDDA_INT_*`, `VDDCORE_*`, `VCAP`, `VDDREG`) where decoupling-only is the correct topology.
