#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Сборка Android APK «QUANTUM AI» без Gradle (быстро и надёжно)
# Требуются: Android SDK (android-35 + build-tools 35.0.0), JDK 17/21
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BUILD_DIR="${SCRIPT_DIR}/build"
ASSETS_DIR="${BUILD_DIR}/assets/www"
OUT_APK="${BUILD_DIR}/quantum-ai.apk"

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
BUILD_TOOLS_VERSION="${BUILD_TOOLS_VERSION:-35.0.0}"
PLATFORM_VERSION="${PLATFORM_VERSION:-android-35}"

BUILD_TOOLS="${SDK_ROOT}/build-tools/${BUILD_TOOLS_VERSION}"
ANDROID_JAR="${SDK_ROOT}/platforms/${PLATFORM_VERSION}/android.jar"

if [[ ! -f "${ANDROID_JAR}" ]]; then
  echo "Ошибка: не найден ${ANDROID_JAR}" >&2
  exit 1
fi
if [[ ! -x "${BUILD_TOOLS}/aapt2" ]]; then
  echo "Ошибка: не найден ${BUILD_TOOLS}/aapt2" >&2
  exit 1
fi

echo "[1/6] Подготовка рабочей папки и веб-файлов..."
rm -rf "${BUILD_DIR}"
mkdir -p "${ASSETS_DIR}" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex" "${BUILD_DIR}/compiled-res"

cp "${ROOT_DIR}/index.html" "${ROOT_DIR}/styles.css" "${ROOT_DIR}/templates.js" "${ROOT_DIR}/app.js" "${ASSETS_DIR}/"
cp "${ROOT_DIR}/nova.js" "${ROOT_DIR}/nova.css" "${ASSETS_DIR}/"
sed -i 's/QUANTUM AI/QUANTUM AI/g; s/QUANTUM/QUANTUM/g' "${ASSETS_DIR}/index.html" "${ASSETS_DIR}/app.js" "${ASSETS_DIR}/templates.js"
sed -i 's|</head>|<link rel="stylesheet" href="nova.css"></head>|; s|<script src="app.js"></script>|<script src="app.js"></script><script src="nova.js"></script>|' "${ASSETS_DIR}/index.html"

echo "[2/6] Компиляция ресурсов (aapt2 compile)..."
"${BUILD_TOOLS}/aapt2" compile --dir "${SCRIPT_DIR}/res" -o "${BUILD_DIR}/compiled-res.zip"

echo "[3/6] Линковка ресурсов и манифеста (aapt2 link)..."
"${BUILD_TOOLS}/aapt2" link \
  -o "${BUILD_DIR}/unsigned.apk" \
  -I "${ANDROID_JAR}" \
  --manifest "${SCRIPT_DIR}/AndroidManifest.xml" \
  --java "${BUILD_DIR}/gen" \
  --auto-add-overlay \
  -A "${BUILD_DIR}/assets" \
  "${BUILD_DIR}/compiled-res.zip"

echo "[4/6] Компиляция Java-кода (javac)..."
find "${SCRIPT_DIR}/src" "${BUILD_DIR}/gen" -name "*.java" > "${BUILD_DIR}/sources.txt"
javac --release 11 -encoding UTF-8 -cp "${ANDROID_JAR}" -d "${BUILD_DIR}/classes" @"${BUILD_DIR}/sources.txt"

echo "[5/6] Сборка DEX и упаковка (d8 + zip + zipalign)..."
find "${BUILD_DIR}/classes" -name "*.class" > "${BUILD_DIR}/classes.txt"
"${BUILD_TOOLS}/d8" --release --min-api 24 --lib "${ANDROID_JAR}" --output "${BUILD_DIR}/dex" $(cat "${BUILD_DIR}/classes.txt")

python3 - "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/dex/classes.dex" <<'PY'
import sys, zipfile
apk_path, dex_path = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(dex_path, "classes.dex")
PY

NATIVE_LIB="${SCRIPT_DIR}/native/lib/arm64-v8a/libquantum_llama.so"
if [[ -f "${NATIVE_LIB}" ]]; then
  python3 - "${BUILD_DIR}/unsigned.apk" "${NATIVE_LIB}" <<'PY'
import sys, zipfile
apk_path, native_lib = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(native_lib, "lib/arm64-v8a/libquantum_llama.so")
PY
  echo "Добавлен локальный AI runtime: arm64-v8a"
elif [[ "${REQUIRE_NATIVE_ENGINE:-0}" == "1" ]]; then
  echo "Ошибка: не собран libquantum_llama.so" >&2
  exit 1
else
  echo "Предупреждение: APK собран без локального inference runtime."
fi

"${BUILD_TOOLS}/zipalign" -f -p 4 "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/aligned.apk"

echo "[6/6] Подпись APK (apksigner)..."
KEYSTORE_PATH="${KEYSTORE_PATH:-${BUILD_DIR}/debug.keystore}"
KEYSTORE_PASS="${KEYSTORE_PASS:-android}"
KEY_ALIAS="${KEY_ALIAS:-androiddebugkey}"
KEY_PASS="${KEY_PASS:-android}"

if [[ ! -f "${KEYSTORE_PATH}" ]]; then
  keytool -genkeypair -v \
    -keystore "${KEYSTORE_PATH}" \
    -storepass "${KEYSTORE_PASS}" \
    -alias "${KEY_ALIAS}" \
    -keypass "${KEY_PASS}" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=QUANTUM AI,O=ZENX Technologies,C=UA" \
    >/dev/null 2>&1
fi

"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE_PATH}" \
  --ks-pass "pass:${KEYSTORE_PASS}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --key-pass "pass:${KEY_PASS}" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

"${BUILD_TOOLS}/apksigner" verify --verbose "${OUT_APK}" | head -n 8
ls -lh "${OUT_APK}"
echo "Готово! APK собран: ${OUT_APK}"
