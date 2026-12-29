# ZENX-1 training

This folder contains the first reproducible QLoRA training path for QUANTUM AI.

## Important distinction

The Android app's first base model is an upstream Qwen3-1.7B GGUF file. It is **not** a ZENX-trained model. This training workflow creates a ZENX-1 LoRA adapter on top of the matching Hugging Face base revision. It does not train a foundation model from scratch.

## Train using a free GPU session when available

1. Open a Google Colab notebook with GPU runtime, or use another CUDA machine.
2. Clone this repository.
3. Install dependencies:

   ```bash
   pip install -r training/requirements.txt
   ```

4. Add more high-quality examples to `training/dataset.jsonl`. Each line must be JSON with `instruction` and `response`.
5. Run:

   ```bash
   python training/train_qlora.py
   ```

The script pins the base revision to `70d244cc86ccca08cf5af4e1e306ecf908b1ad5`, matching the published GGUF conversion metadata used by the app.

## Output

The adapter is saved in `training/output/zenx-1-lora/` as PEFT files. The next packaging step converts this adapter to GGUF with the same llama.cpp source revision used by the Android runtime, then adds it as a separate downloadable adapter. The base GGUF remains untouched.

## Limits

- Free GPU availability and session duration are not guaranteed.
- The starter dataset is only a smoke-test seed; it is far too small to create a capable assistant.
- Review every example for correctness and licensing.
- Evaluate on a held-out test set before publishing an adapter.
- A small LoRA adapter changes behavior in selected tasks; it does not magically give the model new broad knowledge.
