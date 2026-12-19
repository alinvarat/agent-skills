# Step 2b PCB parasitics and Step 2c Monte Carlo (prose)

`$SP` = `$HOME/.claude/skills/spice-simulation`, `$KA` = `$HOME/.claude/skills/kicad-analyzer`. Text below is moved verbatim from the former SKILL.md.

### Step 2b (optional): PCB parasitic-aware simulation

When both schematic and PCB exist, low-pass RC filters can be simulated with the PCB trace resistance and via inductance of their output net:

```bash
# Analyze PCB with full trace segment detail
python3 "$KA/scripts/analyze_pcb.py" design.kicad_pcb --full --output pcb.json

# Extract parasitic R/L/C from PCB geometry
python3 "$SP/scripts/extract_parasitics.py" pcb.json --output parasitics.json

# Run simulation with PCB parasitics injected into testbenches
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --parasitics parasitics.json --output sim_report.json
```

With `--parasitics`, low-pass RC-filter testbenches insert the PCB trace resistance and via inductance of the filter's output net (matched by its exact net name) between R and C. Other testbenches ignore the parasitics file, and extracted coupling capacitance and via resistance are not inserted. The report shows the simulated result with those elements in place; it does not compare against the ideal run.

**When to use parasitic simulation:** to see whether layout series R/L moves a low-pass RC filter. It does not model LC filters, op-amp feedback networks, RF matching or crosstalk; for typical designs the ideal simulation is sufficient.

### Step 2c (optional): Monte Carlo tolerance analysis

Run N simulations per subcircuit with randomized component values within tolerance bands. Reports statistical distributions and sensitivity analysis — which component contributes most to output variation.

```bash
# Run 100 Monte Carlo trials per subcircuit
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --monte-carlo 100 --output sim_report.json

# Use uniform distribution (conservative worst-case envelope) instead of Gaussian
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --monte-carlo 100 --mc-distribution uniform

# Set random seed for reproducibility (default: 42)
python3 "$SP/scripts/simulate_subcircuits.py" analysis.json --monte-carlo 100 --mc-seed 123
```

**Tolerance sourcing:** Tolerances are extracted from component value strings first (e.g., "680K 1%" → 1%, "22uF/6.3V/20%/X5R" → 20%). When not specified in the value string, defaults are used: resistors 5%, capacitors 10%, inductors 20%.

**Output:** Each simulation result gains a `tolerance_analysis` section with:
- **statistics**: mean, std, min, max, 3-sigma bounds, spread percentage for the primary output metric (fc, Vout, gain, etc.)
- **sensitivity**: per-component contribution percentage showing which component dominates variation (e.g., "C3 (10% tol) contributes 68% of fc variation, R5 (5% tol) contributes 32%")
- **components**: list of toleranceable components with their resolved tolerance values

**When to use Monte Carlo:** Use it for feedback networks (regulator output accuracy), precision voltage dividers, RC/LC filters near spec limits, and any circuit where tolerance stacking could push behavior outside acceptable bounds. For N=100 at ~5-50ms per simulation, expect ~0.5-5s per subcircuit.
