#include <jni.h>
#include <android/log.h>
#include <llama.h>

#include <algorithm>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#define QLOGE(...) __android_log_print(ANDROID_LOG_ERROR, "QUANTUM_AI", __VA_ARGS__)

static std::mutex g_mutex;
static llama_model * g_model = nullptr;
static llama_context * g_ctx = nullptr;
static const llama_vocab * g_vocab = nullptr;
static llama_adapter_lora * g_adapter = nullptr;
static std::string g_adapter_path;
static bool g_backend_ready = false;

static std::string from_jstring(JNIEnv * env, jstring value) {
    if (!value) return {};
    const char * chars = env->GetStringUTFChars(value, nullptr);
    if (!chars) return {};
    std::string result(chars);
    env->ReleaseStringUTFChars(value, chars);
    return result;
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_iskra_studio_NativeEngine_nativeLoadModel(JNIEnv * env, jclass, jstring pathValue) {
    std::lock_guard<std::mutex> lock(g_mutex);
    const std::string path = from_jstring(env, pathValue);
    if (path.empty()) return env->NewStringUTF("ERROR: model path is empty");
    if (g_model && g_ctx) return env->NewStringUTF("OK: model already loaded");

    if (!g_backend_ready) {
        llama_backend_init();
        g_backend_ready = true;
    }

    llama_model_params model_params = llama_model_default_params();
    model_params.n_gpu_layers = 0;
    g_model = llama_model_load_from_file(path.c_str(), model_params);
    if (!g_model) {
        QLOGE("Failed to load GGUF model: %s", path.c_str());
        return env->NewStringUTF("ERROR: не удалось загрузить GGUF. Проверь файл и свободную память.");
    }

    llama_context_params context_params = llama_context_default_params();
    context_params.n_ctx = 2048;
    context_params.n_batch = 128;
    context_params.n_threads = std::max(2, std::min(4, (int) std::thread::hardware_concurrency() - 1));
    context_params.n_threads_batch = context_params.n_threads;
    g_ctx = llama_init_from_model(g_model, context_params);
    if (!g_ctx) {
        llama_model_free(g_model);
        g_model = nullptr;
        return env->NewStringUTF("ERROR: не удалось создать контекст модели.");
    }
    g_vocab = llama_model_get_vocab(g_model);
    return env->NewStringUTF("OK: локальная модель загружена");
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_iskra_studio_NativeEngine_nativeGenerate(JNIEnv * env, jclass, jstring systemValue, jstring promptValue) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (!g_model || !g_ctx || !g_vocab) {
        return env->NewStringUTF("ERROR: модель ещё не загружена");
    }

    const std::string system = from_jstring(env, systemValue);
    const std::string user = from_jstring(env, promptValue);
    if (user.empty()) return env->NewStringUTF("");

    const std::string prompt =
        "<|im_start|>system\n" + (system.empty() ? "Ты QUANTUM AI — локальный AI-ассистент ZENX Technologies. Отвечай ясно и полезно." : system) +
        "<|im_end|>\n<|im_start|>user\n" + user +
        "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n";

    const int32_t needed = -llama_tokenize(g_vocab, prompt.c_str(), (int32_t) prompt.size(), nullptr, 0, true, true);
    if (needed <= 0 || needed > 1800) {
        return env->NewStringUTF("ERROR: запрос слишком длинный для текущего контекста.");
    }
    std::vector<llama_token> tokens((size_t) needed);
    const int32_t token_count = llama_tokenize(g_vocab, prompt.c_str(), (int32_t) prompt.size(), tokens.data(), needed, true, true);
    if (token_count <= 0) return env->NewStringUTF("ERROR: не удалось токенизировать запрос.");
    tokens.resize((size_t) token_count);

    llama_memory_clear(llama_get_memory(g_ctx), true);
    llama_batch batch = llama_batch_get_one(tokens.data(), (int32_t) tokens.size());
    if (llama_decode(g_ctx, batch) != 0) {
        return env->NewStringUTF("ERROR: ошибка обработки входного текста.");
    }

    llama_sampler * sampler = llama_sampler_chain_init(llama_sampler_chain_default_params());
    llama_sampler_chain_add(sampler, llama_sampler_init_top_k(20));
    llama_sampler_chain_add(sampler, llama_sampler_init_top_p(0.80f, 1));
    llama_sampler_chain_add(sampler, llama_sampler_init_temp(0.70f));
    llama_sampler_chain_add(sampler, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));

    std::string output;
    char piece[4096];
    const int max_tokens = 512;
    for (int i = 0; i < max_tokens; ++i) {
        llama_token token = llama_sampler_sample(sampler, g_ctx, -1);
        if (llama_vocab_is_eog(g_vocab, token)) break;

        const int32_t piece_size = llama_token_to_piece(g_vocab, token, piece, sizeof(piece), 0, false);
        if (piece_size > 0) output.append(piece, (size_t) piece_size);

        batch = llama_batch_get_one(&token, 1);
        if (llama_decode(g_ctx, batch) != 0) break;
    }
    llama_sampler_free(sampler);
    return env->NewStringUTF(output.c_str());
}


extern "C" JNIEXPORT jstring JNICALL
Java_com_iskra_studio_NativeEngine_nativeLoadAdapter(JNIEnv * env, jclass, jstring pathValue) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (!g_model || !g_ctx) return env->NewStringUTF("ERROR: load the base model first");
    const std::string path = from_jstring(env, pathValue);
    if (path.empty()) return env->NewStringUTF("ERROR: adapter path is empty");
    if (g_adapter && g_adapter_path == path) return env->NewStringUTF("OK: ZENX adapter already loaded");

    llama_adapter_lora * adapter = llama_adapter_lora_init(g_model, path.c_str());
    if (!adapter) return env->NewStringUTF("ERROR: failed to load LoRA GGUF adapter");
    llama_adapter_lora * adapters[] = { adapter };
    float scales[] = { 1.0f };
    if (llama_set_adapters_lora(g_ctx, adapters, 1, scales) != 0) {
        llama_adapter_lora_free(adapter);
        return env->NewStringUTF("ERROR: failed to apply LoRA adapter");
    }
    g_adapter = adapter;
    g_adapter_path = path;
    return env->NewStringUTF("OK: ZENX-1 adapter loaded");
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_iskra_studio_NativeEngine_nativeIsLoaded(JNIEnv *, jclass) {
    std::lock_guard<std::mutex> lock(g_mutex);
    return (g_model != nullptr && g_ctx != nullptr) ? JNI_TRUE : JNI_FALSE;
}
