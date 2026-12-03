# Prepares a downloaded local GGUF model (from Ollama or LM Studio) for Heretic.
# Reads GGUF metadata, unpacks supported architectures directly offline via transformers' native GGUF loader,
# preserves the chat template and only substitutes Hugging Face weights when explicitly requested.
import argparse
import os
import re
import sys
from pathlib import Path

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass


DEFAULT_CHATML_TEMPLATE = (
    "{% for message in messages %}"
    "{{'<|im_start|>' + message['role'] + '\\n' + message['content'] + '<|im_end|>\\n'}}"
    "{% endfor %}"
    "{% if add_generation_prompt %}{{ '<|im_start|>assistant\\n' }}{% endif %}"
)


def read_gguf_meta(gguf_path: str) -> dict:
    meta = {"arch": "", "name": "", "chat_template": "", "repo_url": ""}
    try:
        from gguf import GGUFReader
        reader = GGUFReader(gguf_path, mode="r")

        def get_str(key: str) -> str:
            field = reader.get_field(key)
            if field is None:
                return ""
            try:
                val = field.contents()
                if isinstance(val, bytes):
                    return val.decode("utf-8", errors="ignore")
                return str(val)
            except Exception:
                return ""

        meta["arch"] = get_str("general.architecture").strip()
        meta["name"] = get_str("general.name").strip()
        meta["chat_template"] = get_str("tokenizer.chat_template")
        meta["repo_url"] = get_str("general.repo_url").strip()
    except Exception as e:
        print(f"Note: could not read GGUF metadata header ({e})", flush=True)
    return meta


def hf_id_from_url(url: str) -> str:
    m = re.search(r"huggingface\.co/([A-Za-z0-9._-]+/[A-Za-z0-9._-]+)", url or "", re.I)
    if not m:
        return ""
    repo = m.group(1).rstrip("/")
    if re.search(r"-gguf$", repo, re.I):
        return ""
    return repo


def hf_id_from_meta(meta: dict) -> str:
    url_repo = hf_id_from_url(meta.get("repo_url", ""))
    if url_repo:
        return url_repo
    nm = (meta.get("name") or "").strip()
    if not nm:
        return ""
    m = re.search(r"qwen\s*3\.5[\s\-_]*(\d+(?:\.\d+)?b)", nm, re.I)
    if m:
        return f"Qwen/Qwen3.5-{m.group(1).upper()}"
    m = re.search(r"gemma[\s\-_]*4[\s\-_]*(e\d+b|\d+b)", nm, re.I)
    if m:
        sz = m.group(1).upper() if m.group(1).lower().startswith("e") else m.group(1).lower()
        return f"google/gemma-4-{sz}-it"
    m = re.search(r"gemma[\s\-_]*3[\s\-_]*(\d+(?:m|b))", nm, re.I)
    if m:
        return f"google/gemma-3-{m.group(1).lower()}-it"
    return ""


def write_result(result_file: str, resolved: str) -> None:
    if result_file:
        Path(result_file).write_text(resolved, encoding="utf-8")
    print(f"RESOLVED_MODEL={resolved}", flush=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gguf", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--result-file", required=True)
    ap.add_argument("--ollama-name", default="")
    ap.add_argument("--hf-fallback", default="")
    ap.add_argument("--prefer-hf", action="store_true")
    args = ap.parse_args()

    gguf_path = os.path.abspath(args.gguf)
    if not os.path.isfile(gguf_path):
        print(f"ERROR: GGUF file not found: {gguf_path}", flush=True)
        return 1

    meta = read_gguf_meta(gguf_path)
    arch = meta["arch"]
    fallback = args.hf_fallback.strip() or hf_id_from_meta(meta)
    print(
        f"Preparing local model {args.ollama_name or os.path.basename(gguf_path)} "
        f"(GGUF arch: {arch or 'unknown'}, name: {meta['name'] or 'unknown'})...",
        flush=True,
    )

    if args.prefer_hf:
        if not fallback:
            print("ERROR: No upstream Hugging Face model was identified. Enter the exact Hugging Face ID.", flush=True)
            return 2
        print(f"Using upstream Hugging Face base weights: {fallback}", flush=True)
        write_result(args.result_file, fallback)
        return 0

    try:
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer
        try:
            from transformers import GgufConfig
        except ImportError:
            GgufConfig = None  # Older Transformers loaders always unpack GGUF weights.
    except Exception as e:
        print(f"ERROR: could not import transformers/torch: {e}", flush=True)
        return 1

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    gguf_dir = os.path.dirname(gguf_path)
    gguf_file = os.path.basename(gguf_path)

    try:
        print("Unpacking tokenizer from local GGUF (offline)...", flush=True)
        tok = AutoTokenizer.from_pretrained(gguf_dir, gguf_file=gguf_file, local_files_only=True)
        if not getattr(tok, "chat_template", None):
            tok.chat_template = meta["chat_template"] or DEFAULT_CHATML_TEMPLATE
        tok.save_pretrained(str(out_dir))

        print("Unpacking model weights from local GGUF (offline)...", flush=True)
        dtype = torch.bfloat16 if (torch.cuda.is_available() and torch.cuda.is_bf16_supported()) else torch.float16
        load_options = {"quantization_config": GgufConfig(dequantize=True)} if GgufConfig else {}
        model = AutoModelForCausalLM.from_pretrained(
            gguf_dir, gguf_file=gguf_file, dtype=dtype, local_files_only=True, **load_options
        )
        if GgufConfig and getattr(model, "hf_quantizer", None) is not None:
            model.hf_quantizer.remove_quantization_config(model)
        model.save_pretrained(str(out_dir), max_shard_size="4GB")
        del model
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

        print(f"Unpacked local GGUF to {out_dir}", flush=True)
        write_result(args.result_file, str(out_dir))
        return 0
    except Exception as e:
        print(f"Direct GGUF unpack failed: {e}", flush=True)
        print(
            "ERROR: Could not unpack this GGUF file directly. Try entering its original Hugging Face model ID instead.",
            flush=True,
        )
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
