# What gets simulated per detector, and what is not

`$SP` = `$HOME/.claude/skills/spice-simulation`, `$KA` = `$HOME/.claude/skills/kicad-analyzer`. Text below is moved verbatim from the former SKILL.md.

## What Gets Simulated

The script selects subcircuits from the analyzer's `findings[]` array (grouped by detector type). Not every detection is simulatable — the script skips configurations that can't produce meaningful results (comparators, open-loop opamps, active oscillators).

| Detector | Analysis | What's Measured | Model Fidelity | Trustworthiness |
|----------|----------|-----------------|----------------|-----------------|
| `rc_filters` | AC sweep | -3dB frequency, phase at fc | Exact (ideal passives) | High — mathematically exact |
| `lc_filters` | AC sweep | Resonant frequency (status); Q factor, bandwidth of the assumed ESR | Near-exact (ideal L/C + assumed ESR) | High for resonance; Q is the bench's assumption |
| `voltage_dividers` | DC operating point | Output voltage, error % | Exact (ideal passives) | High — unloaded |
| `feedback_networks` | DC operating point | FB pin voltage, regulator Vout | Exact (ideal passives) | High — cross-refs power_regulators |
| `opamp_circuits` | AC sweep | Gain, -3dB bandwidth | Per-part or ideal | High with behavioral model, medium with ideal |
| `crystal_circuits` | AC sweep | Series and load resonance, pulling, Rm (`info`); calculated CL range | Approximate (generic BVD) | Medium |
| `transistor_circuits` | DC sweep | Threshold voltage, on-state current (`info`: generic model's values; PNP VBE(on) and P-channel VGS(th) are negative; a diode-connected part, or a PNP/P-channel part whose collector/drain is on ground, is skipped) | Approximate (generic FET/BJT) | Low |
| `current_sense` | DC operating point | Current at 50mV/100mV drop (`info` without an expected current) | Exact (ideal resistor) | High |
| `protection_devices` | DC sweep | Diode presence, clamping onset | Approximate (generic diode) | Low |
| `decoupling_analysis` | AC impedance | PDN impedance profile | Exact + ESR estimates | High for passives |
| `power_regulators` | DC operating point | FB voltage vs the part's Vref at the rail's named voltage (`info` when Vref is not from the part, its table entry is a family prefix shorter than the part number or comes from a symbol whose value names another part, an arm is a pot/trimmer, the divider top is not on the output rail, or the rail name carries no voltage) | Exact (ideal passives) | High |
| `rf_matching` | AC sweep | Impedance profile (`info`); L/pi/T networks with shunt elements are skipped | Exact (ideal L/C) | Low — series-chained bench |
| `bridge_circuits` | DC sweep | Low-side turn-on threshold and on-state current (`info`: generic model's values) | Approximate (generic) | Low |
| `snubber_circuits` | AC impedance | Snubber damping frequency and the R·C time constant (`info`; `warn` when the time constant is outside 1 ns–100 µs) | Exact (ideal R/C) | High |
| `rf_chains` | Gain budget | Per-stage gain/loss estimate (`info`; `warn` outside -30..+40 dB) | Heuristic | Low — role-based |
| `bms_systems` | DC operating point | Cell balance resistor validation | Exact | High |
| `inrush_analysis` | Transient | Peak inrush current and the time it is first reached (`info`: on the assumed soft-start, not compared against a limit) | Approximate | Medium |

### What is NOT simulated

- **Comparators / open-loop opamps** — no feedback network to validate, skipped
- **Active oscillators** — self-contained modules, nothing to verify externally
- **Regulator control loop stability** — requires full compensator model (behavioral models cover DC feedback only)
- **Level-shifter FETs** — require modeling both FETs together, skipped
- **High-side power switches** — source and drain both on power rails, need full load context
- **Fuses and varistors** — require manufacturer-specific models
- **Anything without parsed component values** — if `parse_value()` couldn't extract R/C/L values, the detection is skipped
