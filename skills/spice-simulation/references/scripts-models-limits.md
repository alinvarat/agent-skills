# Model accuracy, script reference, per-part models, known limitations

`$SP` = `$HOME/.claude/skills/spice-simulation`, `$KA` = `$HOME/.claude/skills/kicad-analyzer`. Text below is moved verbatim from the former SKILL.md.

## Model Accuracy Reference

For detailed information about the behavioral models used, their accuracy envelopes, and known limitations, read `references/simulation-models.md`. Consult this reference when:
- A user questions the accuracy of a simulation result
- An opamp or crystal simulation shows unexpected behavior
- You need to explain what "ideal model" means in concrete terms

## Script Reference

| Script | Purpose |
|--------|---------|
| `scripts/simulate_subcircuits.py` | Main orchestrator — CLI entry point, reads JSON, generates testbenches, runs simulator, produces report |
| `scripts/spice_templates.py` | Testbench generators per detector type — one function per detector name |
| `scripts/spice_models.py` | Behavioral model definitions (ideal opamp, generic semiconductors), net sanitization, engineering notation formatting |
| `scripts/spice_results.py` | Simulation output parsing and per-type evaluation with pass/warn/fail/info/skip logic |
| `scripts/spice_simulator.py` | Simulator backends — ngspice, LTspice, Xyce auto-detection and batch execution |
| `scripts/spice_part_library.py` | Lookup table of electrical specs for 103 op-amps, LDOs, comparators and references, plus 24 crystal-driver and 10 MOSFET entries |
| `scripts/spice_model_generator.py` | Parameterized behavioral .subckt generation from specs dicts |
| `scripts/spice_model_cache.py` | Project-local model cache in `spice/models/` beside the schematic the analysis JSON names (`file` or `inputs.source_files[0]`); an analysis that names no source file, or a relative one not found from the current directory, caches under the run's workdir (`--model-cache-dir` to share one cache) |
| `scripts/spice_spec_fetcher.py` | Queries distributor APIs (LCSC, DigiKey, element14, Mouser), structured datasheet extractions, and PDF regex for parametric specs |
| `scripts/extract_parasitics.py` | Compute trace R, via L, coupling C from PCB analysis JSON |

## Per-Part Behavioral Models

When the analyzer detects an opamp with a recognized MPN (e.g., LM358, TL072, MCP6002), the skill uses a **per-part behavioral model** instead of the generic ideal opamp. The model captures the actual GBW, input offset, and output swing from the part's datasheet.

Model resolution cascade:
1. **Project cache** (`<project>/spice/models/`, beside the schematic the analysis JSON names) — previously resolved models
2. **Distributor API specs** — LCSC (no key, needs network), then DigiKey, element14 and Mouser when their keys are set; the first source with usable specs wins
3. **Legacy structured extraction** — a `spice_specs` record from `<project>/datasheets/extracted/` (score ≥ 6 of 10). It reads the datasheets skill's cache and older hand-made caches; the typed `lookup()` facts are not used by this resolver.
   This tier and the PDF tier run only when the analysis names its project.
4. **Datasheet PDF regex extraction** — reads from `<project>/datasheets/`, extracts via text pattern matching (needs `pdftotext`)
5. **Built-in lookup table** — 103 op-amps, LDOs, comparators and references as offline fallback
6. **Ideal model fallback** — if the MPN isn't recognized by any source

`--offline` skips the distributor and datasheet sources: only the project cache, the built-in lookup table and the ideal fallback are used.

The `model_note` field in the report indicates which model was used: `"LM358 behavioral (lookup:LM358, GBW=1.0MHz)"` vs `"ideal opamp (Aol=1e6, GBW~10MHz)"`.

Models are cached project-locally in a `spice/` directory beside the schematic the analysis JSON names (`file` or `inputs.source_files[0]`), the same pattern as `datasheets/`. An analysis that names no source file, or a relative one not found from the current directory, caches under the run's workdir. This keeps models co-located with the design and handles board revisions and subprojects naturally.

## Known Limitations

- **Voltage dividers are simulated unloaded.** The analyzer's ratio is R_bot/(R_top+R_bot) without loading. Adding a load resistor would make the simulation more "real" but would create false "errors" relative to the analyzer's calculated value. The purpose is to validate the calculation, not model the full circuit.
- **LC filter Q factor uses estimated inductor ESR.** A default Q=100 is assumed for the inductor, so the reported `Q_factor` reflects that assumption (`model_note`) and never sets the status. Real inductor Q varies from 10 (power inductors) to 300+ (RF inductors). The resonant frequency is accurate regardless of Q.
- **Opamp supply rails are inferred from net names.** May default to +/-5V if the power nets aren't labeled with voltage. Negative rails are read from names like `-12V`, `NEG15V`, `-3V3` or `(-)5V`, and a `4V5_N` beside a `4V5_P` is -4.5 V; a negative rail named without a voltage (`VEE`, `V-`, `-VCC`) is assumed at -VCC and the result's `model_note` says so. Single-supply designs are detected when only VCC is found (VEE defaults to 0V); their benches are biased at mid-supply, the stage's AC ground. A supply below the part model's minimum is never a pass: `warn` when the rails' voltages are in their net names, `info` when the supply was assumed. A bench whose output never moved (hundreds of dB down) is `info` with no gain error.
- **Per-part models cover 103 built-in parts.** Uncommon opamps/LDOs fall back to ideal models. The lookup table can be extended by adding entries to `spice_part_library.py`.
- **High-gain opamp circuits with realistic GBW** may show lower-than-expected gain at the measurement point (GBW / (100 x gain), clamped to 1-1000 Hz) when bandwidth is limited. This is physically correct behavior (the model correctly captures the GBW limitation) but may need lower-frequency measurement for accurate gain comparison.
- **Net names from the analyzer may be `__unnamed_N`.** These are KiCad internal net names for unlabeled wires. They work correctly in simulation but make `.cir` files less readable.
