#!/usr/bin/env python3
"""QLoRA fine-tuning starter for the QUANTUM AI / ZENX-1 adapter.

Run on a CUDA GPU (for example, an available Google Colab GPU).
This trains a LoRA adapter on top of the exact Qwen3-1.7B base revision
used by the pinned GGUF model. It does not train a model from scratch.
"""
import json
import os
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    Trainer,
    TrainingArguments,
)

BASE_MODEL_ID = "Qwen/Qwen3-1.7B"
BASE_REVISION = "70d244cc86ccca08cf5af4e1e306ecf908b1ad5"
DATA_PATH = Path(os.environ.get("ZENX_DATASET", "training/dataset.jsonl"))
OUTPUT_DIR = Path(os.environ.get("ZENX_OUTPUT", "training/output/zenx-1-lora"))
MAX_LENGTH = int(os.environ.get("ZENX_MAX_LENGTH", "2048"))


def load_examples(path: Path):
    rows = []
    with path.open("r", encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            item = json.loads(line)
            instruction = str(item.get("instruction", "")).strip()
            response = str(item.get("response", "")).strip()
            if not instruction or not response:
                raise ValueError(f"Line {line_number}: instruction and response are required")
            rows.append((instruction, response))
    if not rows:
        raise ValueError("Dataset is empty")
    return rows


def main():
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required for this QLoRA starter. Try again when a free GPU is available.")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    tokenizer = AutoTokenizer.from_pretrained(
        BASE_MODEL_ID,
        revision=BASE_REVISION,
        use_fast=True,
    )
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    compute_dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    quant_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL_ID,
        revision=BASE_REVISION,
        quantization_config=quant_config,
        device_map="auto",
        torch_dtype=compute_dtype,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model)
    lora_config = LoraConfig(
        r=8,
        lora_alpha=16,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=[
            "q_proj", "k_proj", "v_proj", "o_proj",
            "gate_proj", "up_proj", "down_proj",
        ],
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    rows = load_examples(DATA_PATH)
    token_rows = []
    for instruction, response in rows:
        messages = [
            {"role": "system", "content": "Ты QUANTUM AI — помощник ZENX Technologies. Отвечай точно, понятно и по делу."},
            {"role": "user", "content": instruction},
        ]
        prompt_text = tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )
        full_text = tokenizer.apply_chat_template(
            messages + [{"role": "assistant", "content": response}],
            tokenize=False,
            add_generation_prompt=False,
        )
        prompt_ids = tokenizer(
            prompt_text, add_special_tokens=False, truncation=True, max_length=MAX_LENGTH
        )["input_ids"]
        full_ids = tokenizer(
            full_text, add_special_tokens=False, truncation=True, max_length=MAX_LENGTH
        )["input_ids"]
        if len(full_ids) <= len(prompt_ids):
            continue
        token_rows.append({
            "input_ids": full_ids,
            "prompt_length": min(len(prompt_ids), len(full_ids)),
        })

    if not token_rows:
        raise ValueError("No trainable examples remain after tokenization")
    dataset = Dataset.from_list(token_rows)

    class CompletionOnlyCollator:
        def __call__(self, features):
            batch = tokenizer.pad(
                [{"input_ids": item["input_ids"]} for item in features],
                padding=True,
                return_tensors="pt",
            )
            labels = batch["input_ids"].clone()
            for index, item in enumerate(features):
                labels[index, :item["prompt_length"]] = -100
            labels[batch["attention_mask"] == 0] = -100
            batch["labels"] = labels
            return batch

    training_args = TrainingArguments(
        output_dir=str(OUTPUT_DIR / "checkpoints"),
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,
        num_train_epochs=2,
        learning_rate=2e-4,
        warmup_ratio=0.05,
        lr_scheduler_type="cosine",
        logging_steps=5,
        save_strategy="epoch",
        save_total_limit=2,
        optim="paged_adamw_8bit",
        gradient_checkpointing=True,
        fp16=(compute_dtype == torch.float16),
        bf16=(compute_dtype == torch.bfloat16),
        report_to="none",
        remove_unused_columns=False,
        dataloader_pin_memory=False,
    )
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=dataset,
        data_collator=CompletionOnlyCollator(),
    )
    trainer.train()
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    metadata = {
        "name": "ZENX-1",
        "base_model": BASE_MODEL_ID,
        "base_revision": BASE_REVISION,
        "method": "QLoRA",
        "dataset_rows": len(rows),
        "adapter_format": "PEFT",
        "note": "This is a trained adapter, not a model trained from scratch.",
    }
    (OUTPUT_DIR / "zenx-model-info.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"ZENX-1 adapter saved to: {OUTPUT_DIR.resolve()}")


if __name__ == "__main__":
    main()
