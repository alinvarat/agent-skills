---
name: spice-simulation
description: "Auto-generate and run SPICE (ngspice, LTspice, Xyce) simulations for KiCad subcircuits (RC/LC filters, dividers, opamps, crystal load) with pass/warn/fail report. Use on \"simulate my circuit\", \"check my filter cutoff\", \"จำลองวงจร\"."
---

> Install notes (this library): distributor skills (`digikey`, `mouser`, `lcsc`, `element14`, `bom`, `pcbway`) are not installed here; use `jlcpcb-parts-matcher`, `ee-datasheet-master`, `pcb-fab-prep` instead. Scripts find the shared helpers by themselves; run them with plain `python3 <script>`. Work on a copy of the board in the scratch directory; never write analysis output into the project folder unless asked.

# SPICE Simulation Skill

Automatically generates and runs SPICE testbenches for circuit subcircuits detected by the `kicad-analyzer` skill's schematic analyzer. Supports ngspice, LTspice, and Xyce (auto-detected). Validates calculated values (filter frequencies, divider ratios, opamp gains) against actual simulation results and produces a structured report.

This skill inverts the typical simulation workflow: instead of requiring users to create simulation sources and configure analysis (which ~2.5% of KiCad users do), it generates targeted testbenches automatically from the analyzer's subcircuit detections.

**Set the base paths once per shell:**

```bash
SP="$HOME/.claude/skills/spice-simulation"
KA="$HOME/.claude/skills/kicad-analyzer"
which ngspice ltspice xyce    # at least one must print a path, else skip simulation and say so in the report
```

## Related Skills

| Skill | Purpose |
|-------|---------|
| `kicad-analyzer` | Schematic/PCB analysis, produces the analyzer JSON this skill consumes |
| `ee-datasheet-master` | Datasheet facts for behavioral models (the distributor skills are not installed here) |
| `emc-precompliance` | EMC pre-compliance, uses this skill's simulator infrastructure for SPICE-enhanced PDN impedance and switching-harmonic analysis |



## Requirements

- **A SPICE simulator** — one of the following (auto-detected, first available wins):
  - **ngspice** — `sudo apt install ngspice` (Linux) / `brew install ngspice` (macOS) / ngspice.sourceforge.io (Windows). Most common choice.
  - **LTspice** — free from analog.com/ltspice. Popular on Windows, works via wine on Linux.
  - **Xyce** — from xyce.sandia.gov. Parallel SPICE for large circuits.
  - Override with `--simulator ngspice|ltspice|xyce` or `SPICE_SIMULATOR` env var.
- **Python 3.10+** — stdlib only, no pip dependencies
- **Schematic analyzer JSON** — from `analyze_schematic.py --output`

If no simulator is installed, skip simulation gracefully and note it in the report. Do not treat a missing simulator as an error — it's an optional enhancement.

## Workflow

1. Run the schematic analyzer (`$KA`):

```bash
python3 "$KA/scripts/analyze_schematic.py" design.kicad_sch --analysis-dir analysis/
```

2. Run the simulations. With `--analysis-dir analysis/` the script auto-resolves `schematic.json` from the manifest's current run, writes `spice.json` into the same run folder, and parks intermediate `.cir` / `.raw` files in a new `spice_sim_*` folder under `<run>/spice_work/`.

```bash
python3 "$SP/scripts/simulate_subcircuits.py" --analysis-dir analysis/                        # recommended
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --output sim_report.json          # explicit input (positional or --schematic/-s)
python3 "$SP/scripts/simulate_subcircuits.py" --analysis-dir analysis/ --types rc_filters,voltage_dividers
python3 "$SP/scripts/simulate_subcircuits.py" --analysis-dir analysis/ --workdir ./spice_runs  # keep files (default: <run>/spice_work/ with --analysis-dir, else a temp dir removed at exit)
python3 "$SP/scripts/simulate_subcircuits.py" --analysis-dir analysis/ --timeout 10           # default 5 s per subcircuit
python3 "$SP/scripts/simulate_subcircuits.py" --analysis-dir analysis/ --compact              # omit file paths
```

Other flags: `--text`, `--simulator {auto,ngspice,ltspice,xyce}`, `--offline`, `--model-cache-dir DIR`, `--parasitics FILE`, `--monte-carlo N`, `--mc-distribution {gaussian,uniform}`, `--mc-seed N`.

Optional, PCB parasitics for low-pass RC filters (needs the `--full` PCB JSON), then pass the file as an argument:

```bash
python3 "$KA/scripts/analyze_pcb.py" design.kicad_pcb --full --output pcb.json
python3 "$SP/scripts/extract_parasitics.py" pcb.json --output parasitics.json
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --parasitics parasitics.json --output sim_report.json
```

Optional, Monte Carlo tolerance (feedback networks, precision dividers, filters near limits): `python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --monte-carlo 100 [--mc-distribution uniform] [--mc-seed 123] --output sim_report.json`.

A complete user-supplied deck (trusted input; PSpice is explicit-only): `python3 "$SP/scripts/run_external_deck.py" deck.cir --simulator {pspice,ngspice,ltspice,xyce} [--timeout 600] [--output result.json]`. The long-form doc named "External Decks and PSpice" is not installed here.

3. Read the JSON report and put it in the design review (statuses below; how to word each in `references/interpreting-and-presenting.md`).

## When X, read Y (under `$SP/references/`)

| Situation | Read |
|-----------|------|
| Which detectors are simulated, model fidelity and trust, what is skipped | `what-gets-simulated.md` |
| Parasitic and Monte Carlo prose, tolerance sourcing, output sections | `parasitics-montecarlo.md` |
| Judging pass/warn/fail/skip for passives, opamps, crystals, failures; wording the report section | `interpreting-and-presenting.md` |
| Script list, per-part model cascade, known limitations | `scripts-models-limits.md` |
| Accuracy envelope of a behavioral model, unexpected opamp/crystal result | `simulation-models.md` |

## Output Format

```json
{
  "summary": {"total": 5, "pass": 3, "warn": 1, "fail": 0, "skip": 1, "info": 0},
  "simulation_results": [
    {
      "subcircuit_type": "rc_filter",
      "components": ["R5", "C3"],
      "filter_type": "low-pass",
      "status": "pass",
      "expected": {"fc_hz": 15915, "type": "low-pass"},
      "simulated": {"fc_hz": 15878, "phase_at_fc_deg": -45},
      "delta": {"fc_error_pct": 0.23},
      "cir_file": "/tmp/spice_sim_xxx/rc-filter_R5_C3.cir",
      "log_file": "/tmp/spice_sim_xxx/rc-filter_R5_C3.log",
      "elapsed_s": 0.004
    }
  ],
  "workdir": "/tmp/spice_sim_xxx",
  "total_elapsed_s": 0.032,
  "simulator": "ngspice"
}
```

**Status values and what they mean:**

| Status | Meaning | Action |
|--------|---------|--------|
| **pass** / **info** | pass: measured and within tolerance of the check's criterion. info: measured, but the bench has no criterion (no expected value, or the part model is generic) | Report pass as confirmed; report info as a measurement, not a verification. |
| **warn** | Simulation shows something worth noting — small deviation, model limitation, or edge case | Report with context. Often the "warn" reflects a real but minor issue (e.g., slight gain error from ideal opamp model). |
| **fail** | Simulation contradicts the analyzer — wrong frequency, large gain error, unexpected behavior | Investigate. Could be a real design issue, a topology misdetection by the analyzer, or a testbench generation bug. Check the `.cir` file and log. |
| **skip** | Could not simulate — missing data, unsupported configuration, simulator error | Note in report. Check the `note` field for the reason. |
