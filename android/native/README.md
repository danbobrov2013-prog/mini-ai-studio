# QUANTUM AI native runtime

This directory builds the Android ARM64 JNI inference library using upstream llama.cpp.

## Build inputs
- Android NDK 27.2.12479018
- CMake 3.22.1
- llama.cpp checkout supplied by CI in `.deps/llama.cpp`

## Output
`lib/arm64-v8a/libquantum_llama.so` is packaged into the APK at
`lib/arm64-v8a/libquantum_llama.so`.

The app stores the GGUF model in its private files directory, independently of
the APK. The JNI runtime loads that path and runs inference locally.

The upstream llama.cpp code is fetched at build time and remains subject to its
own MIT license. This folder contains only the ZENX JNI bridge and build config.
