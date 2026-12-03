"""Quantum worker for Moundshroud's Quantum tab (Qiskit + Qiskit Aer, all local).

Reads one JSON request per line on stdin, answers one JSON line per request on stdout.
Request:  {"id": 1, "cmd": "run", "n": 2, "ops": [{"g": "h", "q": [0]}, {"g": "cx", "q": [0, 1]}],
           "shots": 1024, "noise": {"p1": 0.001, "p2": 0.01, "ro": 0.02}, "seed": 7}
          {"id": 2, "cmd": "ping"}
Bit order follows Qiskit: in a result string such as "01", qubit 0 is the RIGHTMOST character.
"""
import sys, json, math, time, warnings

sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore", message=".*limited charset.*")

from qiskit import QuantumCircuit, transpile, qasm2, __version__ as QISKIT_VERSION
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator, __version__ as AER_VERSION
from qiskit_aer.noise import NoiseModel, depolarizing_error, ReadoutError

MAX_QUBITS = 16          # shots simulation limit
MAX_EXACT = 12           # exact probabilities from the statevector
MAX_AMPS = 6             # full amplitude list returned (64 numbers)
MAX_OPS = 600
MAX_SHOTS = 100000

ONE = {"h", "x", "y", "z", "s", "sdg", "t", "tdg", "sx", "id"}
ONE_P = {"rx": 1, "ry": 1, "rz": 1, "p": 1, "u": 3}
TWO = {"cx", "cy", "cz", "ch", "swap"}
TWO_P = {"crx": 1, "cry": 1, "crz": 1, "cp": 1, "rzz": 1, "rxx": 1}
THREE = {"ccx", "cswap"}
SPECIAL = {"measure", "barrier", "reset"}
ALL = ONE | set(ONE_P) | TWO | set(TWO_P) | THREE | SPECIAL


def arity(g):
    if g in ONE or g in ONE_P or g in ("measure", "reset"):
        return 1
    if g in TWO or g in TWO_P:
        return 2
    if g in THREE:
        return 3
    return None  # barrier: any number


def nparams(g):
    return ONE_P.get(g) or TWO_P.get(g) or 0


def fmt_angle(v):
    """Write an angle as a readable multiple of pi when it is one."""
    for den in (1, 2, 3, 4, 6, 8, 16):
        k = v * den / math.pi
        if abs(k - round(k)) < 1e-9 and round(k) != 0:
            k = int(round(k))
            num = "pi" if k == 1 else "-pi" if k == -1 else f"{k}*pi"
            return num if den == 1 else f"{num}/{den}"
    return repr(round(v, 10))


def check(req):
    n = req.get("n")
    if not isinstance(n, int) or not 1 <= n <= MAX_QUBITS:
        raise ValueError(f"The circuit needs between 1 and {MAX_QUBITS} qubits.")
    ops = req.get("ops") or []
    if not isinstance(ops, list) or len(ops) > MAX_OPS:
        raise ValueError(f"A circuit can have at most {MAX_OPS} steps.")
    clean = []
    for i, o in enumerate(ops):
        g = str(o.get("g", "")).lower()
        if g not in ALL:
            raise ValueError(f"Step {i + 1}: unknown gate '{g}'.")
        q = o.get("q") or []
        if not isinstance(q, list) or not all(isinstance(x, int) and 0 <= x < n for x in q):
            raise ValueError(f"Step {i + 1} ({g}): qubit numbers must be 0 to {n - 1}.")
        a = arity(g)
        if g == "barrier":
            q = q or list(range(n))
        elif len(q) != a:
            raise ValueError(f"Step {i + 1}: {g} needs {a} qubit{'s' if a > 1 else ''}.")
        if len(set(q)) != len(q):
            raise ValueError(f"Step {i + 1} ({g}): the same qubit is used twice.")
        p = [float(x) for x in (o.get("p") or [])]
        if len(p) != nparams(g) or not all(math.isfinite(x) for x in p):
            raise ValueError(f"Step {i + 1}: {g} needs {nparams(g)} angle{'s' if nparams(g) != 1 else ''}.")
        clean.append({"g": g, "q": q, "p": p})
    shots = int(req.get("shots") or 1024)
    shots = max(1, min(MAX_SHOTS, shots))
    return n, clean, shots


def build(n, ops, with_measure=True):
    """The QuantumCircuit; measures every qubit at the end when the circuit has no measure of its own."""
    has_m = any(o["g"] == "measure" for o in ops)
    qc = QuantumCircuit(n, n)
    for o in ops:
        g, q, p = o["g"], o["q"], o["p"]
        if g == "measure":
            if with_measure:
                qc.measure(q[0], q[0])
        elif g == "barrier":
            qc.barrier(*q)
        elif g == "reset":
            qc.reset(q[0])
        elif g == "id":
            qc.id(q[0])
        else:
            getattr(qc, g)(*p, *q)
    if with_measure and not has_m:
        qc.measure(range(n), range(n))
    return qc


def python_code(n, ops, shots, noise):
    has_m = any(o["g"] == "measure" for o in ops)
    L = ["from qiskit import QuantumCircuit, transpile", "from qiskit_aer import AerSimulator"]
    if noise:
        L.append("from qiskit_aer.noise import NoiseModel, depolarizing_error, ReadoutError")
    L += ["", f"qc = QuantumCircuit({n}, {n})"]
    for o in ops:
        g, q, p = o["g"], o["q"], o["p"]
        if g == "measure":
            L.append(f"qc.measure({q[0]}, {q[0]})")
        elif g == "barrier":
            L.append("qc.barrier(" + ", ".join(map(str, q)) + ")")
        else:
            args = [fmt_angle(x) for x in p] + [str(x) for x in q]
            L.append(f"qc.{g}(" + ", ".join(args) + ")")
    if not has_m:
        L.append(f"qc.measure(range({n}), range({n}))")
    if any("pi" in line for line in L[4:]):
        L.insert(2, "from math import pi")
    L.append("")
    if noise:
        L += ["noise = NoiseModel()",
              f"noise.add_all_qubit_quantum_error(depolarizing_error({noise['p1']}, 1), ['h', 'x', 'y', 'z', 's', 'sdg', 't', 'tdg', 'sx', 'rx', 'ry', 'rz', 'p', 'u'])",
              f"noise.add_all_qubit_quantum_error(depolarizing_error({noise['p2']}, 2), ['cx', 'cy', 'cz', 'ch', 'swap', 'crx', 'cry', 'crz', 'cp', 'rzz', 'rxx'])",
              f"noise.add_all_qubit_readout_error(ReadoutError([[{1 - noise['ro']}, {noise['ro']}], [{noise['ro']}, {1 - noise['ro']}]]))",
              "sim = AerSimulator(noise_model=noise)"]
    else:
        L.append("sim = AerSimulator()")
    L += [f"counts = sim.run(transpile(qc, sim), shots={shots}).result().get_counts()",
          "print(counts)  # qubit 0 is the rightmost bit of each key"]
    return "\n".join(L)


def noise_model(noise):
    nm = NoiseModel()
    if noise["p1"] > 0:
        nm.add_all_qubit_quantum_error(depolarizing_error(noise["p1"], 1), ["h", "x", "y", "z", "s", "sdg", "t", "tdg", "sx", "rx", "ry", "rz", "p", "u"])
    if noise["p2"] > 0:
        nm.add_all_qubit_quantum_error(depolarizing_error(noise["p2"], 2), ["cx", "cy", "cz", "ch", "swap", "crx", "cry", "crz", "cp", "rzz", "rxx"])
    if noise["ro"] > 0:
        r = noise["ro"]
        nm.add_all_qubit_readout_error(ReadoutError([[1 - r, r], [r, 1 - r]]))
    return nm


def clean_noise(raw):
    if not raw:
        return None
    try:
        nz = {k: float(raw.get(k) or 0) for k in ("p1", "p2", "ro")}
    except (TypeError, ValueError):
        raise ValueError("The noise settings must be numbers.")
    nz["p1"] = min(max(nz["p1"], 0.0), 0.5)
    nz["p2"] = min(max(nz["p2"], 0.0), 0.5)
    nz["ro"] = min(max(nz["ro"], 0.0), 0.5)
    return nz if any(nz.values()) else None


def run(req):
    t0 = time.time()
    n, ops, shots = check(req)
    noise = clean_noise(req.get("noise"))
    seed = req.get("seed")
    qc = build(n, ops)
    sim = AerSimulator(noise_model=noise_model(noise)) if noise else AerSimulator()
    tqc = transpile(qc, sim, seed_transpiler=7)
    opts = {"shots": shots}
    if isinstance(seed, int):
        opts["seed_simulator"] = seed
    counts = sim.run(tqc, **opts).result().get_counts()
    out = {"ok": True, "n": n, "shots": shots, "counts": dict(sorted(counts.items()))}

    # exact answer: possible when nothing measures or resets in the middle of the circuit
    pure = [o for o in ops if o["g"] not in ("measure", "barrier")]
    mid = any(o["g"] == "reset" for o in ops) or any(
        o["g"] == "measure" and any(p["g"] not in ("measure", "barrier") and o["q"][0] in p["q"] for p in ops[i + 1:])
        for i, o in enumerate(ops))
    if not mid and n <= MAX_EXACT:
        sv = Statevector.from_instruction(build(n, pure, with_measure=False))
        probs = sv.probabilities_dict(decimals=12)
        out["probs"] = {k: round(v, 10) for k, v in sorted(probs.items()) if v > 1e-10}
        if n <= MAX_AMPS:
            out["amps"] = [[round(float(a.real), 10), round(float(a.imag), 10)] for a in sv.data]

    # what a real chip would have to run: only rz, sx, x and cx between neighbouring qubits
    try:
        coupling = [[i, i + 1] for i in range(n - 1)] + [[i + 1, i] for i in range(n - 1)]
        hw = transpile(qc, basis_gates=["rz", "sx", "x", "cx"], coupling_map=coupling if n > 1 else None, optimization_level=1, seed_transpiler=7)
        out["hardware"] = {"depth": hw.depth(), "size": hw.size(), "ops": {k: int(v) for k, v in hw.count_ops().items()},
                           "logical_depth": qc.depth(), "logical_ops": {k: int(v) for k, v in qc.count_ops().items()}}
    except Exception as e:  # a transpile problem should not hide the result
        out["hardware"] = {"error": str(e)[:200]}

    out["drawing"] = str(qc.draw(output="text", fold=-1))
    out["qasm"] = qasm2.dumps(qc)
    out["python"] = python_code(n, ops, shots, noise)
    out["noise"] = noise
    out["ms"] = int((time.time() - t0) * 1000)
    return out


def main():
    print(json.dumps({"ready": True, "qiskit": QISKIT_VERSION, "aer": AER_VERSION}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        rid = None
        try:
            req = json.loads(line)
            rid = req.get("id")
            cmd = req.get("cmd", "run")
            if cmd == "ping":
                res = {"ok": True, "qiskit": QISKIT_VERSION, "aer": AER_VERSION}
            elif cmd == "run":
                res = run(req)
            else:
                res = {"ok": False, "error": f"Unknown command '{cmd}'."}
        except ValueError as e:
            res = {"ok": False, "error": str(e)}
        except Exception as e:
            res = {"ok": False, "error": (type(e).__name__ + ": " + str(e))[:300]}
        res["id"] = rid
        print(json.dumps(res), flush=True)


if __name__ == "__main__":
    main()
