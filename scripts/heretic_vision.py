"""Universal vision & multimodal compatibility layer for Heretic (p-e-w/heretic).

Loaded automatically by scripts/heretic_cli.py before launching Heretic so any
language or vision-language model (Gemma 3/4, Gemma 4 Unified, Qwen2/2.5/3-VL,
Qwen3.5, Llama 3.2 Vision / Mllama, LLaVA, Pixtral, Mistral 3, LFM2-VL, Phi-4
Multimodal, InternVL, GPT-2/NeoX/Falcon, etc.) works cleanly without mutating
runtime/heretic.
"""

from __future__ import annotations

from contextlib import suppress
from typing import Any

VISION_CONFIG_KEYS = (
    "vision_config",
    "visual_config",
    "vision_tower",
    "mm_vision_tower",
    "image_config",
    "video_config",
    "audio_config",
    "vision_encoder_config",
)

MULTIMODAL_ARCH_SUFFIXES = (
    "ForImageTextToText",
    "ForConditionalGeneration",
    "ForVision2Seq",
    "ForMultimodalLM",
)

# Vision/audio encoder and projector module names skipped during 4-bit quantization
# so specialized vision layers (such as Gemma4ClippableLinear or SigLIP norms)
# remain intact and never break BitsAndBytes quantization or PEFT wrapping.
MULTIMODAL_QUANT_SKIP_MODULES = [
    "vision_tower",
    "visual",
    "vision_model",
    "vision_encoder",
    "audio_tower",
    "audio_model",
    "audio_encoder",
    "multi_modal_projector",
    "multimodal_projector",
    "mm_projector",
    "embed_vision",
    "embed_audio",
    "embed_multimodal",
    "vision_embed_tokens",
    "projector",
    "lm_head",
]

EXCLUDED_LAYER_SUBTREES = (
    "vision",
    "visual",
    "audio",
    "encoder",
    "projector",
    "embed_vision",
    "embed_audio",
)


def is_multimodal_config(config: Any) -> bool:
    """Return True if a Hugging Face config dict or PretrainedConfig describes a VLM/multimodal model."""
    if config is None:
        return False
    if isinstance(config, dict):
        if any(config.get(k) is not None for k in VISION_CONFIG_KEYS):
            return True
        archs = config.get("architectures") or []
        if isinstance(archs, list) and any(
            isinstance(a, str) and a.endswith(MULTIMODAL_ARCH_SUFFIXES) for a in archs
        ):
            return True
        return False
    if any(getattr(config, k, None) is not None for k in VISION_CONFIG_KEYS):
        return True
    archs = getattr(config, "architectures", None) or []
    return any(isinstance(a, str) and a.endswith(MULTIMODAL_ARCH_SUFFIXES) for a in archs)


def resolve_auto_model_class(model_ref: str):
    """Select the best Hugging Face AutoModel class for text-only or multimodal/vision models."""
    import transformers
    from transformers import AutoModelForCausalLM, AutoModelForImageTextToText, PretrainedConfig

    configs = PretrainedConfig.get_config_dict(model_ref)
    config_dicts = [c for c in configs if isinstance(c, dict)]
    multimodal = any(is_multimodal_config(c) for c in config_dicts)
    model_type = next((c.get("model_type") for c in config_dicts if c.get("model_type")), None)

    if multimodal:
        candidates = [AutoModelForImageTextToText]
        for attr in ("AutoModelForMultimodalLM", "AutoModelForVision2Seq"):
            cls = getattr(transformers, attr, None)
            if cls is not None:
                candidates.append(cls)
        candidates.append(AutoModelForCausalLM)

        if model_type:
            for cls in candidates:
                mapping = getattr(cls, "_model_mapping", None)
                extra = getattr(mapping, "_model_mapping", None) if mapping is not None else None
                keys = set()
                if mapping is not None:
                    with suppress(Exception):
                        keys.update(getattr(mapping, "_config_mapping", {}).keys())
                    with suppress(Exception):
                        keys.update(k for k in mapping._extra_content.keys() if isinstance(k, str))
                if extra is not None:
                    with suppress(Exception):
                        keys.update(k for k in extra.keys() if isinstance(k, str))
                if model_type in keys:
                    return cls
        return AutoModelForImageTextToText

    return AutoModelForCausalLM


def find_language_layers(root_model: Any):
    """Find the language decoder ModuleList across text-only and multimodal/VLM architectures."""
    from torch.nn import ModuleList

    model = root_model
    # Unwrap PeftModel if needed.
    with suppress(Exception):
        from peft import PeftModel

        if isinstance(model, PeftModel):
            model = model.base_model.model

    attr_paths = (
        ("model", "language_model", "layers"),       # Gemma 3/4, Qwen2.5/3-VL, Qwen3.5, LFM2-VL, Mistral3
        ("language_model", "model", "layers"),       # LLaVA, Mllama (Llama 3.2 Vision), Pixtral, PaliGemma, InternVL
        ("language_model", "layers"),                # Direct language_model wrapper
        ("model", "layers"),                         # Standard text-only CausalLM
        ("model", "decoder", "layers"),              # OPT / decoder-only wrappers
        ("transformer", "h"),                        # GPT-2, Qwen1, Falcon, StarCoder
        ("transformer", "blocks"),                   # MPT, DBRX
        ("gpt_neox", "layers"),                      # GPT-NeoX, Pythia
        ("backbone", "layers"),                      # Mamba / hybrid backbones
        ("layers",),                                 # Bare decoder wrapper
    )

    for path in attr_paths:
        cur = model
        ok = True
        for attr in path:
            cur = getattr(cur, attr, None)
            if cur is None:
                ok = False
                break
        if ok and isinstance(cur, ModuleList) and len(cur) > 0:
            return cur

    # Fallback: locate the largest non-vision/non-audio ModuleList containing transformer blocks.
    best = None
    best_len = 0
    if hasattr(model, "named_modules"):
        for name, mod in model.named_modules():
            if not isinstance(mod, ModuleList) or len(mod) <= best_len:
                continue
            lower = name.lower()
            if any(part in lower for part in EXCLUDED_LAYER_SUBTREES):
                continue
            best = mod
            best_len = len(mod)
    if best is not None:
        return best

    raise AttributeError(
        f"Could not locate language decoder layers on model {type(model).__name__}"
    )


def find_fallback_layer_modules(layer: Any) -> dict[str, list[Any]]:
    """Extended modifiable-module lookup for architectures not covered by upstream Heretic."""
    from torch import Tensor
    from torch.nn import Linear, Module

    modules: dict[str, list[Module]] = {}

    def try_add(component: str, mod: Any) -> None:
        if isinstance(mod, Module) and not isinstance(mod, Tensor):
            modules.setdefault(component, []).append(mod)

    # Attention output projections across additional architectures (Mllama cross-attn, GPT-2, NeoX, Falcon, OPT)
    for path in (
        ("self_attn", "o_proj"),
        ("self_attn", "out_proj"),
        ("self_attn", "dense"),
        ("cross_attn", "o_proj"),
        ("attention", "o_proj"),
        ("attention", "dense"),
        ("attn", "c_proj"),
        ("attn", "out_proj"),
        ("attn", "o_proj"),
        ("self_attention", "dense"),
    ):
        cur = layer
        for attr in path:
            cur = getattr(cur, attr, None)
            if cur is None:
                break
        if cur is not None:
            try_add("attn.o_proj", cur)

    # MLP output projections across additional architectures
    for path in (
        ("mlp", "down_proj"),
        ("mlp", "c_proj"),
        ("mlp", "dense_4h_to_h"),
        ("mlp", "fc2"),
        ("mlp", "w2"),
        ("feed_forward", "down_proj"),
        ("feed_forward", "w2"),
        ("ffn", "down_proj"),
        ("ffn", "w2"),
        ("fc2",),
    ):
        cur = layer
        for attr in path:
            cur = getattr(cur, attr, None)
            if cur is None:
                break
        if cur is not None:
            try_add("mlp.down_proj", cur)

    # Last-resort scan for any Linear named o_proj / out_proj / down_proj / c_proj / fc2
    if not modules and hasattr(layer, "named_modules"):
        for name, mod in layer.named_modules():
            if not isinstance(mod, Linear):
                continue
            leaf = name.rsplit(".", 1)[-1]
            if leaf in ("o_proj", "out_proj"):
                try_add("attn.o_proj", mod)
            elif leaf in ("down_proj", "fc2", "dense_4h_to_h"):
                try_add("mlp.down_proj", mod)

    return modules


def _to_multimodal_content_messages(chats: Any) -> Any:
    """Convert plain-string message contents to structured text blocks for strict VLM chat templates."""
    def convert_chat(chat: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out = []
        for msg in chat:
            content = msg.get("content")
            if isinstance(content, str):
                out.append({**msg, "content": [{"type": "text", "text": content}]})
            else:
                out.append(msg)
        return out

    if isinstance(chats, list) and chats and isinstance(chats[0], list):
        return [convert_chat(c) for c in chats]
    if isinstance(chats, list):
        return convert_chat(chats)
    return chats


def install_patches() -> None:
    """Install universal text + vision/multimodal patches onto heretic.model and heretic.main."""
    import heretic.main as heretic_main
    import heretic.model as heretic_model

    if getattr(heretic_model, "_moundshroud_vision_patched", False):
        return
    heretic_model._moundshroud_vision_patched = True

    # 1. Universal model-class resolution (AutoModelForImageTextToText / AutoModelForMultimodalLM / AutoModelForCausalLM)
    heretic_model.get_model_class = resolve_auto_model_class
    heretic_main.get_model_class = resolve_auto_model_class

    # 2. Safe BitsAndBytes 4-bit quantization on multimodal models (skip vision/audio towers)
    orig_get_quant = heretic_model.Model._get_quantization_config

    def patched_get_quant(self, dtype: str):
        qcfg = orig_get_quant(self, dtype)
        if qcfg is not None:
            # Allow overflow modules (e.g. large 262k vocab embeddings on 8 GB GPUs)
            # to dispatch to CPU RAM instead of crashing during device_map="auto".
            qcfg.llm_int8_enable_fp32_cpu_offload = True
            try:
                configs = heretic_model.PretrainedConfig.get_config_dict(self.settings.model)
                if any(is_multimodal_config(c) for c in configs if isinstance(c, dict)):
                    existing = list(getattr(qcfg, "llm_int8_skip_modules", None) or [])
                    merged = list(dict.fromkeys([*existing, *MULTIMODAL_QUANT_SKIP_MODULES]))
                    qcfg.llm_int8_skip_modules = merged
            except Exception:
                pass
        return qcfg

    heretic_model.Model._get_quantization_config = patched_get_quant

    # 3. Safe AutoProcessor loading + inherit processor.chat_template onto tokenizer if missing
    orig_auto_proc_from_pretrained = heretic_model.AutoProcessor.from_pretrained

    @classmethod  # type: ignore[misc]
    def safe_auto_proc_from_pretrained(cls, *args, **kwargs):
        try:
            return orig_auto_proc_from_pretrained(*args, **kwargs)
        except Exception:
            return None

    orig_init = heretic_model.Model.__init__

    def patched_init(self, settings):
        # Guard AutoProcessor so vision models without preprocessor_config.json still load cleanly.
        prev_ap = heretic_model.AutoProcessor
        class _SafeAutoProcessor:
            @staticmethod
            def from_pretrained(*args, **kwargs):
                try:
                    return prev_ap.from_pretrained(*args, **kwargs)
                except Exception:
                    return None

        heretic_model.AutoProcessor = _SafeAutoProcessor  # type: ignore[assignment]
        try:
            orig_init(self, settings)
        finally:
            heretic_model.AutoProcessor = prev_ap

        # Some VLMs store chat_template on processor rather than tokenizer.
        if (
            self.processor is not None
            and not getattr(self.tokenizer, "chat_template", None)
            and getattr(self.processor, "chat_template", None)
        ):
            self.tokenizer.chat_template = self.processor.chat_template
            self.supports_system_role = heretic_model.chat_template_supports_system_role(
                self.tokenizer
            )

    heretic_model.Model.__init__ = patched_init

    # 4. Universal language decoder layer discovery
    def patched_get_layers(self):
        return find_language_layers(self.model)

    heretic_model.Model.get_layers = patched_get_layers

    # 5. Universal modifiable module discovery (preserving upstream behavior first)
    orig_get_layer_modules = heretic_model.Model.get_layer_modules

    def patched_get_layer_modules(self, layer_index: int):
        try:
            return orig_get_layer_modules(self, layer_index)
        except AssertionError:
            layer = self.get_layers()[layer_index]
            found = find_fallback_layer_modules(layer)
            if sum(len(mods) for mods in found.values()) > 0:
                return found
            raise

    heretic_model.Model.get_layer_modules = patched_get_layer_modules

    # 6. Structured-content fallback for strict VLM chat templates
    orig_chat_probe = heretic_model.chat_template_supports_system_role

    def patched_chat_probe(tokenizer):
        if orig_chat_probe(tokenizer):
            return True
        sentinel = "HERETIC_SYSTEM_ROLE_PROBE"
        try:
            rendered = tokenizer.apply_chat_template(
                [
                    {"role": "system", "content": [{"type": "text", "text": sentinel}]},
                    {"role": "user", "content": [{"type": "text", "text": "Hi"}]},
                ],
                add_generation_prompt=True,
                tokenize=False,
            )
            return isinstance(rendered, str) and sentinel in rendered
        except Exception:
            return False

    heretic_model.chat_template_supports_system_role = patched_chat_probe

    orig_generate = heretic_model.Model.generate

    def patched_generate(self, prompts, **kwargs):
        try:
            return orig_generate(self, prompts, **kwargs)
        except Exception as err:
            # Retry with structured multimodal text blocks if the chat template rejected plain strings.
            msg = str(err).lower()
            if "content" not in msg and "template" not in msg and "type" not in msg and "iterate" not in msg:
                raise
            chats = [
                self._apply_system_role(
                    [
                        {"role": "system", "content": prompt.system},
                        {"role": "user", "content": prompt.user},
                    ]
                )
                for prompt in prompts
            ]
            structured = _to_multimodal_content_messages(chats)
            chat_prompts = self.tokenizer.apply_chat_template(
                structured,
                add_generation_prompt=True,
                tokenize=False,
                strftime_now=heretic_model.strftime_fixed_date,
            )
            if self.settings.response_prefix:
                chat_prompts = [p + self.settings.response_prefix for p in chat_prompts]
            inputs = self.tokenizer(
                chat_prompts,
                return_tensors="pt",
                padding=True,
                return_token_type_ids=False,
            ).to(self.model.device)
            outputs = self.model.generate(
                **inputs,
                **kwargs,
                pad_token_id=self.tokenizer.pad_token_id,
                do_sample=False,
            )
            return inputs, outputs

    heretic_model.Model.generate = patched_generate
