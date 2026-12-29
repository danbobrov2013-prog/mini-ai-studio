#!/usr/bin/env bash
set -euo pipefail

ADAPTER_DIR="${1:-training/output/zenx-1-lora}"
OUTFILE="${2:-training/output/zenx-1-adapter.gguf}"
LLAMA_CPP_DIR="${LLAMA_CPP_DIR:-.deps/llama.cpp}"
BASE_MODEL_ID="Qwen/Qwen3-1.7B"

if [[ ! -f "${ADAPTER_DIR}/adapter_config.json" ]]; then
  echo "Adapter not found: ${ADAPTER_DIR}" >&2
  exit 1
fi
if [[ ! -f "${LLAMA_CPP_DIR}/convert_lora_to_gguf.py" ]]; then
  echo "llama.cpp conversion script not found: ${LLAMA_CPP_DIR}" >&2
  exit 1
fi

python "${LLAMA_CPP_DIR}/convert_lora_to_gguf.py" \
  "${ADAPTER_DIR}" \
  --base-model-id "${BASE_MODEL_ID}" \
  --outfile "${OUTFILE}" \
  --outtype f16

echo "Adapter GGUF created: ${OUTFILE}"
