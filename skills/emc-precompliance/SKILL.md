---
name: emc-precompliance
description: "EMC pre-compliance risk screen of a KiCad PCB (ground planes, decoupling, filtering, clocks, return paths, ESD) against FCC Part 15, CISPR 32/25 and MIL-STD-461G. Use on \"will this pass FCC/CE\", \"check my EMC\", \"ตรวจ EMC\". Risk screen, not certification."
---

> Install notes (this library): distributor skills (`digikey`, `mouser`, `lcsc`, `element14`, `bom`, `pcbway`) are not installed here; use `jlcpcb-parts-matcher`, `ee-datasheet-master`, `pcb-fab-prep` instead. Scripts find the shared helpers by themselves; run them with plain `python3 <script>`. Work on a copy of the board in the scratch directory; never write analysis output into the project folder unless asked.

# EMC Pre-Compliance Skill

Automated EMC risk analysis for KiCad PCB designs. Identifies the most common causes of EMC test failures using geometric rule checks, analytical emission formulas, and optional SPICE simulation.

**This is a risk analyzer, not a compliance predictor.** It catches ~70% of common EMC design mistakes before fabrication. It cannot guarantee FCC/CISPR compliance — only a calibrated measurement in an accredited lab can do that. But it can reduce the first-spin failure rate from ~50% toward ~20-30%, potentially saving $5K-$50K per avoided board respin.

**Set the base paths once per shell:**

```bash
EM="$HOME/.claude/skills/emc-precompliance"
KA="$HOME/.claude/skills/kicad-analyzer"
```

## Related Skills

| Skill | Purpose |
|-------|---------|
| `kicad-analyzer` | Schematic/PCB analysis — produces the analyzer JSON this skill consumes |
| `kicad-analyzer` (thermal) | Thermal hotspot analysis — MLCC derating and ferrite/inductor overheating findings can amplify EMC decoupling and filter issues (an over-stressed MLCC degrades; a hot ferrite drifts impedance). Worth cross-checking when EMC flags DC-001/DC-002 or EF-001/EF-002. |
| `spice-simulation` | SPICE simulation — provides simulator backend for SPICE-enhanced PDN checks |

**Handoff guidance:** Run the `kicad-analyzer` skill's `analyze_schematic.py` and `analyze_pcb.py --schematic` first — this skill consumes their JSON output. Use `--full` on the PCB analyzer for best results (enables per-track coordinates for ground plane crossing, edge proximity, and return path checks). During a design review, run EMC analysis after the schematic/PCB analyzers, SPICE simulation, and thermal analysis, then incorporate EMC findings into the report.

## Requirements

- **Python 3.10+** — stdlib only, no pip dependencies
- **Schematic analyzer JSON** — from `analyze_schematic.py --output`
- **PCB analyzer JSON** — from `analyze_pcb.py --full --schematic <sch> --output` (recommended with `--full`)
- **SPICE simulator** *(optional)* — ngspice, LTspice, or Xyce for SPICE-enhanced PDN checks. Auto-detected. Without one, analytical models run unchanged.

## Workflow

### Step 1: Run the analyzers

```bash
python3 "$KA/scripts/analyze_schematic.py" design.kicad_sch --analysis-dir analysis/
python3 "$KA/scripts/analyze_pcb.py" design.kicad_pcb --full --schematic analysis/<run_id>/schematic.json --analysis-dir analysis/
```

### Step 2: Run EMC analysis

Pass `--analysis-dir analysis/`: the script auto-resolves `schematic.json` and `pcb.json` from the manifest's current run and writes `emc.json` into the same folder so the manifest tracks it. Explicit `--schematic/-s` and `--pcb/-p` are accepted (and needed to point at a non-current run). `--output/-o` writes one-off JSON (bypasses the cache).

```bash
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/                       # recommended
python3 "$EM/scripts/analyze_emc.py" -s schematic.json -p pcb.json --output emc.json   # one-off
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/ --spice-enhanced      # better PDN accuracy; needs ngspice/LTspice/Xyce
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/ --standard cispr-class-b
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/ --market eu           # sets all applicable standards
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/ --severity high       # high = error findings only
python3 "$EM/scripts/analyze_emc.py" --analysis-dir analysis/ --text                # human-readable
```

Other flags: `--compact` (omit INFO findings), `--stage {schematic,layout,pre_fab,bring_up}`, `--audience {designer,reviewer,manager}`, `--config FILE`, `--schema`.

### Optional: Screen supplied harmonic lines against supplied limits

For spectral lines that are already expressed as RMS dBµV, dBµV/m, or dBµA, use the standalone screen. Levels must be RMS: subtract 3.01 dB from peak-amplitude spectra first. This skill's `harmonic_spectrum()` gives switch-node source amplitudes, not emission levels, so it is not a valid input without a coupling/path model.

**Limit values must come from the user.** Build a limit profile only from limit values the user provides, together with their source (for example a standard's edition and table or clause, where applicable), and record that source in `source.citation`. Never write limit tables from memory or fill in missing bands, detectors, or units; if the user has not supplied limits, ask for them instead of running the screen.

```bash
python3 "$EM/scripts/analyze_harmonic_limits.py" \
  --spectrum harmonic-lines.json \
  --limits limit-profile.json \
  --limit-column peak \
  --output harmonic-limit-screen.json
```

This command is separate from `analyze_emc.py`. It does not calculate a spectrum, add an EMC finding, change the risk score, write `emc.json`, or determine compliance. See [Harmonic-Limit Screening](references/harmonic-limit-screen.md) for the input schemas and interpretation boundary.

### Step 3: Interpret results

Read the JSON report and incorporate findings into the design review. Each finding has a severity, rule ID, description, and actionable recommendation. Rule list (44 rule IDs, 18 categories), output format, risk score and per-category interpretation are in `references/rules-output-interpretation.md`.

| Severity | Meaning | Action |
|----------|---------|--------|
| **error** | Likely to cause an EMC failure | Fix before fabrication |
| **warning** | May cause issues depending on specifics | Review and assess |
| **info** | Informational: frequencies, estimates, good practice | Useful for lab prep |

`--severity` takes `error`, `warning` or `info`, or the older five-level names: `critical` and `high` keep `error` findings, `medium` keeps `error` and `warning`, `low` and `all` keep everything. Risk score: 0 worst, 100 best; below 50 means significant EMC risk.

## When X, read Y (under `$EM/references/`)

| Situation | Read |
|-----------|------|
| Rule IDs, thresholds by category, output JSON shape, risk-score formula, how to read each finding type | `rules-output-interpretation.md`, then `pcb-emc-rules.md` for rationale and sources |
| Architecture, data flow, SPICE-enhanced mode | `emc-methodology.md` |
| Limit values by standard (FCC, CISPR 32/25, MIL-STD-461G) | `emc-standards.md` |
| Screening supplied spectral lines against user-supplied limits | `harmonic-limit-screen.md` |

## EMC Standards

| Standard | Flag | Use Case |
|----------|------|----------|
| FCC Part 15 Class B | `fcc-class-b` | US residential (default) |
| FCC Part 15 Class A | `fcc-class-a` | US commercial/industrial |
| CISPR 32 Class B | `cispr-class-b` | International (EU CE marking) |
| CISPR 32 Class A | `cispr-class-a` | International commercial |
| CISPR 25 Class 5 | `cispr-25` | Automotive (strictest) |
| MIL-STD-461G RE102 | `mil-std-461` | Military/defense |

The `--market` flag maps markets to all applicable standards: `us`, `eu`, `automotive`, `medical`, `military`.

## Limitations

- Cannot predict absolute emission levels better than ±10-20 dB
- Cannot account for enclosure effects (shielding, apertures, seams)
- Cannot predict cable radiation without knowing external cable routing
- Cannot replace full-wave simulation for complex geometries
- Cannot guarantee compliance — only accredited lab measurement can
