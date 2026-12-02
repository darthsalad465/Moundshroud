# Kronos forecast worker (Markets > Kronos forecast). Moundshroud starts one per forecast with the Python in
# engines\kronos\venv. It reads one JSON request on stdin and prints one JSON answer on stdout.
# Request: {root, model, bars: [{t, o, h, l, c, v}], future: [t, ...], samples, temp, top_p}
#   t values are milliseconds since 1970 (UTC). Every sample is its own path, so the page can draw a range.
# Answer: {ok, model, ms, paths: [[{o, h, l, c, v}, ...], ...]} or {error}.
# tqdm progress ("6/48") goes to stderr; lib/kronos.js reads it for the progress bar. No network: HF_HUB_OFFLINE.
import os, sys, json, time
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

MODELS = {  # model folder -> (tokenizer folder, longest history it reads)
    "Kronos-mini": ("Kronos-Tokenizer-2k", 2048),
    "Kronos-small": ("Kronos-Tokenizer-base", 512),
    "Kronos-base": ("Kronos-Tokenizer-base", 512),
}


def main():
    req = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    root = req["root"]
    name = req.get("model") or "Kronos-small"
    if name not in MODELS:
        return {"error": "unknown model " + name}
    sys.path.insert(0, os.path.join(root, "src"))
    import numpy as np, pandas as pd, torch
    from model import Kronos, KronosTokenizer, KronosPredictor

    bars, future = req["bars"], req["future"]
    tok_name, ctx = MODELS[name]
    bars = bars[-ctx:]
    if len(bars) < 32:
        return {"error": "Kronos needs at least 32 bars of history; this chart has " + str(len(bars)) + "."}
    if not future:
        return {"error": "nothing to forecast"}
    samples = max(1, min(int(req.get("samples") or 1), 32))
    torch.manual_seed(int(req.get("seed") or 0))
    torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))  # leave one core for the app

    df = pd.DataFrame({
        "open": [b["o"] for b in bars], "high": [b["h"] for b in bars],
        "low": [b["l"] for b in bars], "close": [b["c"] for b in bars],
        "volume": [b.get("v") or 0 for b in bars],
    }).astype("float64")
    df["amount"] = df["volume"] * df[["open", "high", "low", "close"]].mean(axis=1)
    xt = pd.Series(pd.to_datetime([b["t"] for b in bars], unit="ms"))
    yt = pd.Series(pd.to_datetime(future, unit="ms"))

    t0 = time.time()
    tk = KronosTokenizer.from_pretrained(os.path.join(root, "models", tok_name))
    m = Kronos.from_pretrained(os.path.join(root, "models", name))
    p = KronosPredictor(m, tk, device="cpu", max_context=ctx)
    # the same history once per sample, so each sample comes back as its own path
    out = p.predict_batch([df] * samples, [xt] * samples, [yt] * samples, pred_len=len(future),
                          T=float(req.get("temp") or 1.0), top_p=float(req.get("top_p") or 0.9),
                          sample_count=1, verbose=True)
    paths = [[{"o": float(r.open), "h": float(r.high), "l": float(r.low), "c": float(r.close),
               "v": max(0.0, float(r.volume))} for r in o.itertuples()] for o in out]
    return {"ok": True, "model": name, "history": len(bars), "ms": int((time.time() - t0) * 1000), "paths": paths}


if __name__ == "__main__":
    try:
        res = main()
    except Exception as e:  # report, so the page can show it
        res = {"error": type(e).__name__ + ": " + str(e)[:400]}
    sys.stdout.write("\n" + json.dumps(res) + "\n")
    sys.stdout.flush()
