package com.iskra.studio;

/** JNI facade for the on-device llama.cpp runtime. */
public final class NativeEngine {
    private static final boolean AVAILABLE;
    static {
        boolean loaded;
        try {
            System.loadLibrary("quantum_llama");
            loaded = true;
        } catch (UnsatisfiedLinkError error) {
            loaded = false;
        }
        AVAILABLE = loaded;
    }

    private NativeEngine() { }

    public static boolean isAvailable() { return AVAILABLE; }
    public static boolean isLoaded() {
        if (!AVAILABLE) return false;
        try { return nativeIsLoaded(); } catch (Throwable ignored) { return false; }
    }
    public static String loadModel(String path) {
        if (!AVAILABLE) return "ERROR: native inference library is not packaged in this APK";
        return nativeLoadModel(path);
    }
    public static String loadAdapter(String path) {
        if (!AVAILABLE) return "ERROR: local inference engine is unavailable";
        return nativeLoadAdapter(path);
    }
    public static String generate(String systemPrompt, String prompt) {
        if (!AVAILABLE) return "ERROR: local inference engine is unavailable";
        return nativeGenerate(systemPrompt, prompt);
    }

    private static native String nativeLoadModel(String path);
    private static native String nativeLoadAdapter(String path);
    private static native String nativeGenerate(String systemPrompt, String prompt);
    private static native boolean nativeIsLoaded();
}
