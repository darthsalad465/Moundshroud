"""Inspect and preserve embedded vision/audio weights in GGUF files across Heretic runs.

Heretic only modifies the language model's decoder layers; vision encoders,
multimodal projectors, and audio encoders remain untouched. When a local GGUF
has embedded vision/audio tensors (for example Ollama's unified Gemma 3/4 or
Qwen-VL GGUFs), this script transplants those untouched tensors and their
metadata keys from the original GGUF into the newly converted abliterated GGUF.
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import sys
import tempfile
from pathlib import Path
from typing import Any

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass

MULTIMODAL_TENSOR_PREFIXES = (
    "v.",
    "mm.",
    "vision.",
    "visual.",
    "vision_tower.",
    "multi_modal_projector.",
    "multimodal_projector.",
    "a.",
    "audio.",
    "audio_tower.",
    "embed_vision.",
    "embed_audio.",
)

MULTIMODAL_KV_MARKERS = (
    ".vision.",
    ".audio.",
    ".mm.",
    "clip.",
    "projector",
    ".image_",
    ".patch_",
)


def is_multimodal_tensor(name: str) -> bool:
    low = name.lower()
    return low.startswith(MULTIMODAL_TENSOR_PREFIXES)


def is_multimodal_kv(key: str) -> bool:
    low = key.lower()
    return any(m in low for m in MULTIMODAL_KV_MARKERS)


def _field_value_and_types(field: Any):
    """Extract (python_value, GGUFValueType, sub_type_or_None) from a GGUFReader field."""
    from gguf import GGUFValueType

    vtype = field.types[0]
    sub_type = field.types[1] if len(field.types) > 1 else None
    val = field.contents()
    if vtype == GGUFValueType.STRING and isinstance(val, bytes):
        val = val.decode("utf-8", errors="replace")
    elif vtype == GGUFValueType.ARRAY and sub_type == GGUFValueType.STRING:
        val = [x.decode("utf-8", errors="replace") if isinstance(x, bytes) else str(x) for x in val]
    return val, vtype, sub_type


def inspect_gguf(gguf_path: str) -> dict[str, Any]:
    from gguf import GGUFReader

    reader = GGUFReader(gguf_path, mode="r")

    def get_str(key: str) -> str:
        f = reader.get_field(key)
        if f is None:
            return ""
        val = f.contents()
        return val.decode("utf-8", errors="ignore") if isinstance(val, bytes) else str(val)

    arch = get_str("general.architecture").strip()
    name = get_str("general.name").strip()
    vision_tensors = [t.name for t in reader.tensors if is_multimodal_tensor(t.name)]
    vision_keys = [k for k in reader.fields.keys() if not k.startswith("GGUF.") and is_multimodal_kv(k)]
    return {
        "arch": arch,
        "name": name,
        "tensor_count": len(reader.tensors),
        "has_embedded_vision": len(vision_tensors) > 0,
        "vision_tensor_count": len(vision_tensors),
        "vision_key_count": len(vision_keys),
    }


def _add_raw_tensor(writer: Any, tensor: Any) -> None:
    """Copy a GGUFReader tensor verbatim (exact raw bytes and GGML quantization type)."""
    import numpy as np

    # GGUFReader exposes tensor.shape in GGML order (innermost dim first),
    # while GGUFWriter.add_tensor expects NumPy order (outermost dim first).
    np_shape = list(tensor.shape)[::-1]
    raw_bytes = tensor.data if tensor.data.flags.c_contiguous else np.ascontiguousarray(tensor.data)
    if raw_bytes.dtype == np.uint8:
        # Quantized tensors store packed byte buffers; pass the reversed byte shape
        # so add_tensor_info -> quant_shape_from_byte_shape recovers np_shape.
        byte_shape = list(raw_bytes.shape)
        writer.add_tensor(
            tensor.name,
            raw_bytes,
            raw_shape=byte_shape,
            raw_dtype=tensor.tensor_type,
        )
    else:
        writer.add_tensor(
            tensor.name,
            raw_bytes,
            raw_shape=np_shape,
            raw_dtype=tensor.tensor_type,
        )


def transplant_embedded_vision(source_path: str, target_path: str) -> dict[str, Any]:
    """Copy missing embedded vision/audio tensors and KV metadata from source_path into target_path."""
    from gguf import GGUFReader, GGUFWriter

    src = GGUFReader(source_path, mode="r")
    src_mm_tensors = [t for t in src.tensors if is_multimodal_tensor(t.name)]
    src_mm_keys = [k for k in src.fields.keys() if not k.startswith("GGUF.") and is_multimodal_kv(k)]

    if not src_mm_tensors:
        return {"transplanted": False, "tensors_added": 0, "keys_added": 0}

    tgt = GGUFReader(target_path, mode="r")
    tgt_tensor_names = {t.name for t in tgt.tensors}
    missing_tensors = [t for t in src_mm_tensors if t.name not in tgt_tensor_names]

    if not missing_tensors:
        return {"transplanted": False, "tensors_added": 0, "keys_added": 0}

    arch_field = tgt.get_field("general.architecture")
    arch = "llama"
    if arch_field is not None:
        v = arch_field.contents()
        arch = v.decode("utf-8", errors="ignore") if isinstance(v, bytes) else str(v)

    tgt_dir = os.path.dirname(os.path.abspath(target_path))
    fd, tmp_path = tempfile.mkstemp(prefix="heretic-vision-", suffix=".gguf", dir=tgt_dir)
    os.close(fd)

    try:
        writer = GGUFWriter(tmp_path, arch=arch)

        # 1. Copy all existing target KV fields (except GGUF.* header keys & general.architecture already set).
        written_keys = {"general.architecture"}
        for key, field in tgt.fields.items():
            if key.startswith("GGUF.") or key in written_keys:
                continue
            val, vtype, sub_type = _field_value_and_types(field)
            writer.add_key_value(key, val, vtype, sub_type=sub_type)
            written_keys.add(key)

        # 2. Add missing vision/audio KV fields from source GGUF.
        keys_added = 0
        for key in src_mm_keys:
            if key in written_keys:
                continue
            field = src.fields[key]
            val, vtype, sub_type = _field_value_and_types(field)
            writer.add_key_value(key, val, vtype, sub_type=sub_type)
            written_keys.add(key)
            keys_added += 1

        # 3. Copy all language tensors from target GGUF, then append untouched vision/audio tensors from source.
        for tensor in tgt.tensors:
            _add_raw_tensor(writer, tensor)
        for tensor in missing_tensors:
            _add_raw_tensor(writer, tensor)

        writer.write_header_to_file()
        writer.write_kv_data_to_file()
        writer.write_tensors_to_file()
        writer.close()

        tensors_added = len(missing_tensors)

        # Explicitly release GGUFReader memmaps before replacing target file on Windows.
        for reader in (tgt, src):
            data = getattr(reader, "data", None)
            mm = getattr(data, "_mmap", None)
            if mm is not None:
                try:
                    mm.close()
                except Exception:
                    pass
        del tgt, src, missing_tensors, src_mm_tensors
        gc.collect()
        os.replace(tmp_path, target_path)
        return {
            "transplanted": True,
            "tensors_added": tensors_added,
            "keys_added": keys_added,
        }
    except Exception:
        try:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
        except Exception:
            pass
        raise


def main() -> int:
    ap = argparse.ArgumentParser(description="Inspect or transplant embedded GGUF vision weights.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_ins = sub.add_parser("inspect")
    p_ins.add_argument("gguf")

    p_tr = sub.add_parser("transplant")
    p_tr.add_argument("--source", required=True)
    p_tr.add_argument("--target", required=True)

    args = ap.parse_args()
    if args.cmd == "inspect":
        info = inspect_gguf(args.gguf)
        print(json.dumps(info), flush=True)
        return 0

    if args.cmd == "transplant":
        res = transplant_embedded_vision(args.source, args.target)
        print(json.dumps(res), flush=True)
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
