# Prepares a downloaded local GGUF model (from Ollama or LM Studio) for Heretic.
# Reads GGUF metadata, detects embedded vision/audio weights, unpacks supported architectures
# directly offline via transformers' native GGUF loader (including Gemma 4 mixed-attention GGUFs,
# preserving the chat template), and falls back to the upstream Hugging Face model (including full
# vision weights) only when a GGUF architecture cannot be unpacked locally yet or --prefer-hf is set.
import argparse
import json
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

_SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)

DEFAULT_CHATML_TEMPLATE = (
    "{% for message in messages %}"
    "{{'<|im_start|>' + message['role'] + '\\n' + message['content'] + '<|im_end|>\\n'}}"
    "{% endfor %}"
    "{% if add_generation_prompt %}{{ '<|im_start|>assistant\\n' }}{% endif %}"
)


def _fast_gguf_metadata_and_tensors(gguf_path: str) -> tuple[dict, tuple[str, ...]]:
    """Read GGUF metadata and tensor names quickly (skipping large vocab string arrays when possible)."""
    try:
        from transformers.integrations.gguf.reader import read_gguf_metadata

        return read_gguf_metadata(gguf_path)
    except Exception:
        from gguf import GGUFReader

        reader = GGUFReader(gguf_path, mode="r")
        meta = {}
        for k, f in reader.fields.items():
            if k.startswith("GGUF.") or k.startswith("tokenizer.ggml."):
                continue
            try:
                val = f.contents()
                if isinstance(val, bytes):
                    val = val.decode("utf-8", errors="ignore")
                meta[k] = val
            except Exception:
                pass
        names = tuple(t.name for t in reader.tensors)
        data = getattr(reader, "data", None)
        mm = getattr(data, "_mmap", None)
        if mm is not None:
            try:
                mm.close()
            except Exception:
                pass
        return meta, names


def read_gguf_meta(gguf_path: str) -> dict:
    meta = {
        "arch": "",
        "name": "",
        "base_name": "",
        "chat_template": "",
        "repo_url": "",
        "has_embedded_vision": False,
        "vision_tensor_count": 0,
    }
    try:
        from heretic_gguf_vision import is_multimodal_tensor

        md, tensor_names = _fast_gguf_metadata_and_tensors(gguf_path)

        def get_str(key: str) -> str:
            val = md.get(key)
            if val is None:
                return ""
            if isinstance(val, bytes):
                return val.decode("utf-8", errors="ignore")
            return str(val)

        meta["arch"] = get_str("general.architecture").strip()
        meta["name"] = get_str("general.name").strip()
        meta["base_name"] = get_str("general.base_model.0.name").strip()
        meta["chat_template"] = get_str("tokenizer.chat_template")
        meta["repo_url"] = (
            get_str("general.repo_url").strip()
            or get_str("general.base_model.0.repo_url").strip()
        )
        mm_count = sum(1 for name in tensor_names if is_multimodal_tensor(name))
        meta["vision_tensor_count"] = mm_count
        meta["has_embedded_vision"] = mm_count > 0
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
    for nm in (meta.get("base_name") or "", meta.get("name") or ""):
        nm = nm.strip()
        if not nm:
            continue
        m = re.search(r"qwen\s*3\.5[\s\-_]*(\d+(?:\.\d+)?b)", nm, re.I)
        if m:
            return f"Qwen/Qwen3.5-{m.group(1).upper()}"
        m = re.search(r"qwen\s*3[\s\-_]*vl[\s\-_]*(\d+(?:\.\d+)?b)", nm, re.I)
        if m:
            return f"Qwen/Qwen3-VL-{m.group(1).upper()}-Instruct"
        m = re.search(r"qwen\s*2\.5[\s\-_]*vl[\s\-_]*(\d+(?:\.\d+)?b)", nm, re.I)
        if m:
            return f"Qwen/Qwen2.5-VL-{m.group(1).upper()}-Instruct"
        m = re.search(r"gemma[\s\-_]*4[\s\-_]*(e\d+b|\d+b(?:-a\d+b)?)", nm, re.I)
        if m:
            raw_sz = m.group(1)
            sz = raw_sz.upper() if (raw_sz.lower().startswith("e") or "-a" in raw_sz.lower()) else raw_sz.lower()
            return f"google/gemma-4-{sz}-it"
        m = re.search(r"gemma[\s\-_]*3[\s\-_]*(\d+(?:m|b))", nm, re.I)
        if m:
            return f"google/gemma-3-{m.group(1).lower()}-it"
        m = re.search(r"llama[\s\-_]*3\.2[\s\-_]*(\d+b)[\s\-_]*vision", nm, re.I)
        if m:
            return f"meta-llama/Llama-3.2-{m.group(1).upper()}-Vision-Instruct"
        m = re.search(r"pixtral[\s\-_]*(\d+b)", nm, re.I)
        if m:
            return f"mistralai/Pixtral-{m.group(1).upper()}-2409"
        m = re.search(r"lfm\s*2\.5[\s\-_]*vl[\s\-_]*(\d+(?:\.\d+)?b)", nm, re.I)
        if m:
            return f"LiquidAI/LFM2.5-VL-{m.group(1).upper()}"
    return ""


def _read_gguf_val(reader, key: str, default=None):
    field = reader.get_field(key)
    if field is None:
        return default
    try:
        return field.contents()
    except Exception:
        return default


def patch_transformers_gguf_loader() -> None:
    """Fix Gemma 4 and mixed/per-layer-list GGUF unpacking in transformers at runtime."""
    import transformers.modeling_gguf_pytorch_utils as gguf_utils

    if getattr(gguf_utils, "_moundshroud_gguf_patched", False):
        return
    gguf_utils._moundshroud_gguf_patched = True

    class Gemma4TensorProcessor(gguf_utils.TensorProcessor):
        """Maps Gemma 4 GGUF tensors (such as blk.N.layer_output_scale.weight -> layer_scalar) without Gemma 2/3 norm-1 shifts."""

        def process(self, weights, name, **kwargs):
            # Gemma4TextDecoderLayer.layer_scalar is an nn.Buffer (no .weight suffix in HF state_dict),
            # whereas llama.cpp/Ollama stores it as blk.N.layer_output_scale.weight.
            if name.endswith(".layer_output_scale.weight"):
                name = name[:-len(".weight")]
            return gguf_utils.GGUFTensor(weights, name, {})

    gguf_utils.TENSOR_PROCESSORS["gemma4"] = Gemma4TensorProcessor

    orig_load = gguf_utils.load_gguf_checkpoint
    _gguf_meta_cache: dict[str, dict] = {}

    def _read_gemma4_extras(path: str) -> dict:
        key = os.path.abspath(path)
        if key in _gguf_meta_cache:
            return _gguf_meta_cache[key]
        md, tensor_names = _fast_gguf_metadata_and_tensors(path)
        info = {
            "sw_pattern": md.get("gemma4.attention.sliding_window_pattern"),
            "key_len_swa": md.get("gemma4.attention.key_length_swa"),
            "key_len_full": md.get("gemma4.attention.key_length"),
            "ple_dim": md.get("gemma4.embedding_length_per_layer_input"),
            "shared_kv": md.get("gemma4.attention.shared_kv_layers"),
            "softcap": md.get("gemma4.final_logit_softcapping"),
            "rope_swa": md.get("gemma4.rope.freq_base_swa"),
            "rope_full": md.get("gemma4.rope.freq_base"),
            "expert_count": md.get("gemma4.expert_count"),
            "top_k": md.get("gemma4.expert_used_count"),
            "moe_ffn": md.get("gemma4.expert_feed_forward_length"),
            "tensor_names": set(tensor_names),
        }
        _gguf_meta_cache[key] = info
        return info

    def patched_load_gguf_checkpoint(
        gguf_checkpoint_path, return_tensors=False, model_to_load=None, torch_dtype=None
    ):
        parsed = orig_load(
            gguf_checkpoint_path,
            return_tensors=return_tensors,
            model_to_load=model_to_load,
            torch_dtype=torch_dtype,
        )
        cfg = parsed.get("config")
        if not isinstance(cfg, dict):
            return parsed

        model_type = cfg.get("model_type")

        if model_type == "gemma4_text":
            ex = _read_gemma4_extras(gguf_checkpoint_path)
            sw_pattern = ex["sw_pattern"]
            if isinstance(sw_pattern, list) and sw_pattern:
                layer_types = ["sliding_attention" if bool(x) else "full_attention" for x in sw_pattern]
                cfg["layer_types"] = layer_types
            else:
                n_layers = int(cfg.get("num_hidden_layers") or 0)
                layer_types = [
                    "sliding_attention" if ((i + 1) % 6) else "full_attention"
                    for i in range(n_layers)
                ]

            kv_heads = cfg.get("num_key_value_heads")
            if isinstance(kv_heads, list) and kv_heads:
                sliding_vals = [
                    int(h) for h, lt in zip(kv_heads, layer_types) if lt == "sliding_attention" and int(h) > 0
                ]
                full_vals = [
                    int(h) for h, lt in zip(kv_heads, layer_types) if lt == "full_attention" and int(h) > 0
                ]
                non_zero = [int(h) for h in kv_heads if int(h) > 0]
                sliding_kv = sliding_vals[0] if sliding_vals else (non_zero[0] if non_zero else 4)
                full_kv = full_vals[0] if full_vals else sliding_kv
                cfg["num_key_value_heads"] = sliding_kv
                cfg["num_global_key_value_heads"] = full_kv

            # Detect whether full-attention layers share K=V (no attn_v tensor on full layers).
            tensor_names = ex["tensor_names"]
            full_indices = [i for i, lt in enumerate(layer_types) if lt == "full_attention"]
            if full_indices:
                has_full_v = any(f"blk.{i}.attn_v.weight" in tensor_names for i in full_indices)
                cfg["attention_k_eq_v"] = not has_full_v

            key_len_swa = ex["key_len_swa"]
            if isinstance(key_len_swa, (int, float)) and int(key_len_swa) > 0:
                cfg["head_dim"] = int(key_len_swa)

            key_len_full = ex["key_len_full"]
            if isinstance(key_len_full, (int, float)) and int(key_len_full) > 0:
                cfg["global_head_dim"] = int(key_len_full)

            ple_dim = ex["ple_dim"]
            if ple_dim is not None:
                cfg["hidden_size_per_layer_input"] = int(ple_dim)
            elif not any("per_layer" in n for n in tensor_names):
                cfg["hidden_size_per_layer_input"] = 0

            shared_kv = ex["shared_kv"]
            if shared_kv is not None:
                cfg["num_kv_shared_layers"] = int(shared_kv)

            softcap = ex["softcap"]
            if softcap is not None:
                cfg["final_logit_softcapping"] = float(softcap)

            rope_swa = ex["rope_swa"]
            rope_full = ex["rope_full"]
            if rope_swa is not None or rope_full is not None:
                cfg["rope_parameters"] = {
                    "sliding_attention": {
                        "rope_type": "default",
                        "rope_theta": float(rope_swa if rope_swa is not None else 10_000.0),
                    },
                    "full_attention": {
                        "rope_type": "proportional",
                        "partial_rotary_factor": 0.25,
                        "rope_theta": float(rope_full if rope_full is not None else 1_000_000.0),
                    },
                }

            expert_count = ex["expert_count"]
            if isinstance(expert_count, (int, float)) and int(expert_count) > 0:
                cfg["enable_moe_block"] = True
                cfg["num_experts"] = int(expert_count)
                if ex["top_k"] is not None:
                    cfg["top_k_experts"] = int(ex["top_k"])
                if ex["moe_ffn"] is not None:
                    cfg["moe_intermediate_size"] = int(ex["moe_ffn"])
        else:
            # Generic safety guard: collapse per-layer list fields on hybrid GGUFs when HF config expects int.
            for key in ("num_key_value_heads", "num_attention_heads", "intermediate_size", "head_dim"):
                val = cfg.get(key)
                if isinstance(val, list) and val:
                    non_zero = [int(x) for x in val if isinstance(x, (int, float)) and int(x) > 0]
                    if non_zero:
                        cfg[key] = max(non_zero)

        return parsed

    gguf_utils.load_gguf_checkpoint = patched_load_gguf_checkpoint


def write_result(result_file: str, resolved: str, meta_info: dict | None = None) -> None:
    if result_file:
        res_path = Path(result_file)
        res_path.write_text(resolved, encoding="utf-8")
        if meta_info is not None:
            info_path = res_path.with_name("vision_info.json")
            info_path.write_text(json.dumps(meta_info, indent=2), encoding="utf-8")
    print(f"RESOLVED_MODEL={resolved}", flush=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gguf", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--result-file", required=True)
    ap.add_argument("--ollama-name", default="")
    ap.add_argument("--hf-fallback", default="")
    ap.add_argument("--projector", default="")
    ap.add_argument("--prefer-hf", action="store_true")
    args = ap.parse_args()

    gguf_path = os.path.abspath(args.gguf)
    if not os.path.isfile(gguf_path):
        print(f"ERROR: GGUF file not found: {gguf_path}", flush=True)
        return 1

    meta = read_gguf_meta(gguf_path)
    arch = meta["arch"]
    fallback = hf_id_from_meta(meta) or args.hf_fallback.strip()
    if arch.lower() == "gemma4" and fallback and re.search(r"gemma-3-", fallback, re.I):
        fallback = re.sub(r"gemma-3-", "gemma-4-", fallback, flags=re.I)

    has_projector = bool(args.projector and os.path.isfile(args.projector))
    has_embedded_vision = bool(meta["has_embedded_vision"])

    print(
        f"Preparing local model {args.ollama_name or os.path.basename(gguf_path)} "
        f"(GGUF arch: {arch or 'unknown'}, name: {meta['base_name'] or meta['name'] or 'unknown'})...",
        flush=True,
    )
    if has_projector:
        print(
            "Vision model detected (separate vision projector weights) — Heretic will modify "
            "the language layers and preserve the original vision projector automatically.",
            flush=True,
        )
    elif has_embedded_vision:
        print(
            f"Vision model detected ({meta['vision_tensor_count']} embedded vision/audio tensors) — "
            "Heretic will modify the language layers and preserve the original vision weights automatically.",
            flush=True,
        )

    vision_info = {
        "arch": arch,
        "name": meta["base_name"] or meta["name"],
        "has_projector": has_projector,
        "has_embedded_vision": has_embedded_vision,
        "vision_tensor_count": meta["vision_tensor_count"],
        "hf_fallback": fallback,
        "used_hf_fallback": False,
    }

    if args.prefer_hf:
        if not fallback:
            print("ERROR: No upstream Hugging Face model was identified. Enter the exact Hugging Face ID.", flush=True)
            return 2
        print(f"Using upstream Hugging Face base weights (with full vision/multimodal support): {fallback}", flush=True)
        vision_info["used_hf_fallback"] = True
        write_result(args.result_file, fallback, vision_info)
        return 0

    try:
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer
        try:
            from transformers import GgufConfig
        except ImportError:
            GgufConfig = None  # Older Transformers loaders always unpack GGUF weights.
        patch_transformers_gguf_loader()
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

        print("Unpacking language model weights from local GGUF (offline)...", flush=True)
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
        write_result(args.result_file, str(out_dir), vision_info)
        return 0
    except Exception as e:
        print(f"Direct offline GGUF unpack failed ({arch or 'unknown'}): {e}", flush=True)
        if fallback:
            print(
                f"Falling back to upstream Hugging Face model {fallback} (includes full language + vision weights)...",
                flush=True,
            )
            vision_info["used_hf_fallback"] = True
            write_result(args.result_file, fallback, vision_info)
            return 0
        print(
            "ERROR: Could not unpack this GGUF architecture directly and no upstream Hugging Face ID was recognized. "
            "Enter the model's Hugging Face ID or local Hugging Face folder instead.",
            flush=True,
        )
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
