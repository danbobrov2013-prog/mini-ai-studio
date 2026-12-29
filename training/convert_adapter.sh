#!/usr/bin/env bash
set -euo pipefail

ADAPTER_DIR="${1:-training/output/zenx-1-lora}"
OUTFILE="${2:-training/output/zenx-1-adapter.gguf}"
LLAMA_CPP_DIR="${LLAMA_CPP_DIR:-.deps/llama.cpp}"
BASE_MODEL_ID="Qwen/Qwen3-1.7B"
BASE_REVISION="70d244cc86ccca08cf5af4e1e306ecf908b1ad5"
BASE_CONFIG_DIR="${BASE_CONFIG_DIR:-training/output/base-config}"

if [[ ! -f "${ADAPTER_DIR}/adapter_config.json" ]]; then
  echo "Adapter not found: ${ADAPTER_DIR}" >&2
  exit 1
fi
if [[ ! -f "${LLAMA_CPP_DIR}/convert_lora_to_gguf.py" ]]; then
  echo "llama.cpp conversion script not found: ${LLAMA_CPP_DIR}" >&2
  exit 1
fi

python - <<PY
from huggingface_hub import snapshot_download
snapshot_download(
    repo_id="${BASE_MODEL_ID}",
    revision="${BASE_REVISION}",
    allow_patterns=["config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json"],
    local_dir="${BASE_CONFIG_DIR}",
)
PY

mkdir -p "$(dirname "${OUTFILE}")"
python "${LLAMA_CPP_DIR}/convert_lora_to_gguf.py" \
  "${ADAPTER_DIR}" \
  --base "${BASE_CONFIG_DIR}" \
  --outfile "${OUTFILE}" \
  --outtype f16

echo "Adapter GGUF created: ${OUTFILE}"
