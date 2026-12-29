package com.iskra.studio;

import android.content.Context;
import android.os.StatFs;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Persistent, resumable base-model downloader.
 * Model files live in app-private filesDir, outside the APK and survive APK updates.
 */
public final class ModelStore {
    public interface Listener {
        void onProgress(long downloaded, long total);
        void onComplete(boolean success, String message);
    }

    public static final String MODEL_ID = "zenx-base-qwen3-1.7b-q4km";
    public static final String FILE_NAME = "zenx-base-qwen3-1.7b-q4_k_m.gguf";
    public static final String DOWNLOAD_URL =
            "https://huggingface.co/tauqir02/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf";
    public static final String SHA256 =
            "b7a7dfc98e59b4ceb2abaa822c683ec9c2471ff4c54db7536eaa5008c38432af";
    public static final long EXPECTED_SIZE = 1282439552L;

    private final File baseDir;
    private final File modelFile;
    private final File partialFile;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile boolean downloading = false;
    private volatile long downloadedBytes = 0;
    private volatile long totalBytes = EXPECTED_SIZE;

    public ModelStore(Context context) {
        File root = new File(context.getFilesDir(), "models");
        baseDir = new File(root, "base");
        modelFile = new File(baseDir, FILE_NAME);
        partialFile = new File(baseDir, FILE_NAME + ".part");
        if (!baseDir.exists()) baseDir.mkdirs();
    }

    public synchronized String statusJson() {
        JSONObject json = new JSONObject();
        try {
            json.put("modelId", MODEL_ID);
            json.put("fileName", FILE_NAME);
            json.put("installed", isInstalled());
            json.put("downloading", downloading);
            json.put("downloadedBytes", downloadedBytes);
            json.put("totalBytes", totalBytes);
            json.put("progress", totalBytes > 0 ? Math.min(100, (int)(downloadedBytes * 100 / totalBytes)) : 0);
            json.put("sizeBytes", modelFile.exists() ? modelFile.length() : 0);
            json.put("storagePath", modelFile.getAbsolutePath());
        } catch (Exception ignored) { }
        return json.toString();
    }

    public String getModelPath() { return modelFile.getAbsolutePath(); }

    public String getAdapterPath() {
        File adapters = new File(baseDir.getParentFile(), "adapters");
        if (!adapters.exists()) adapters.mkdirs();
        return new File(adapters, "zenx-1-adapter.gguf").getAbsolutePath();
    }

    public boolean hasAdapter() {
        return new File(getAdapterPath()).isFile();
    }

    public boolean isInstalled() {
        return modelFile.isFile() && modelFile.length() == EXPECTED_SIZE;
    }

    public synchronized boolean startDownload(Listener listener) {
        if (downloading) return false;
        if (isInstalled()) {
            listener.onComplete(true, "Модель уже установлена.");
            return true;
        }
        StatFs stat = new StatFs(baseDir.getAbsolutePath());
        long available = stat.getAvailableBytes();
        if (available < EXPECTED_SIZE + (64L * 1024L * 1024L)) {
            listener.onComplete(false, "Недостаточно свободного места. Нужно не менее 1,35 ГБ.");
            return false;
        }
        cancelled.set(false);
        downloading = true;
        downloadedBytes = partialFile.exists() ? partialFile.length() : 0;
        totalBytes = EXPECTED_SIZE;
        executor.execute(() -> download(listener));
        return true;
    }

    public void cancelDownload() {
        cancelled.set(true);
    }

    private void download(Listener listener) {
        HttpURLConnection connection = null;
        boolean success = false;
        String completionMessage = "Неизвестная ошибка загрузки.";
        try {
            if (!DOWNLOAD_URL.startsWith("https://")) throw new IllegalArgumentException("Разрешены только HTTPS-ссылки.");
            long offset = partialFile.exists() ? partialFile.length() : 0;
            URL url = new URL(DOWNLOAD_URL);
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(30000);
            connection.setInstanceFollowRedirects(true);
            connection.setRequestProperty("User-Agent", "QUANTUM-AI-Android/1.0");
            if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-");
            int code = connection.getResponseCode();
            if (offset > 0 && code != HttpURLConnection.HTTP_PARTIAL) {
                connection.disconnect();
                connection = (HttpURLConnection) url.openConnection();
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(30000);
                connection.setInstanceFollowRedirects(true);
                connection.setRequestProperty("User-Agent", "QUANTUM-AI-Android/1.0");
                offset = 0;
                code = connection.getResponseCode();
            }
            if (code != HttpURLConnection.HTTP_OK && code != HttpURLConnection.HTTP_PARTIAL) {
                throw new IllegalStateException("Сервер вернул HTTP " + code);
            }
            long responseLength = connection.getContentLengthLong();
            totalBytes = code == HttpURLConnection.HTTP_PARTIAL && responseLength > 0
                    ? offset + responseLength : (responseLength > 0 ? responseLength : EXPECTED_SIZE);
            downloadedBytes = offset;

            try (InputStream in = new BufferedInputStream(connection.getInputStream());
                 RandomAccessFile out = new RandomAccessFile(partialFile, "rw")) {
                out.seek(offset);
                byte[] buffer = new byte[1024 * 1024];
                int read;
                long lastNotify = 0;
                while ((read = in.read(buffer)) != -1) {
                    if (cancelled.get()) throw new InterruptedException("Загрузка остановлена. Её можно продолжить позже.");
                    out.write(buffer, 0, read);
                    downloadedBytes += read;
                    long now = System.currentTimeMillis();
                    if (now - lastNotify >= 500) {
                        listener.onProgress(downloadedBytes, totalBytes);
                        lastNotify = now;
                    }
                }
            }
            listener.onProgress(downloadedBytes, totalBytes);
            if (partialFile.length() != EXPECTED_SIZE) {
                throw new IllegalStateException("Размер файла не совпадает с ожидаемым. Частичная загрузка сохранена.");
            }
            String actualHash = sha256(partialFile);
            if (!SHA256.equalsIgnoreCase(actualHash)) {
                partialFile.delete();
                throw new SecurityException("SHA-256 не совпал. Повреждённый файл удалён.");
            }
            if (modelFile.exists() && !modelFile.delete()) throw new IllegalStateException("Не удалось заменить старую модель.");
            if (!partialFile.renameTo(modelFile)) throw new IllegalStateException("Не удалось сохранить модель.");
            success = true;
            completionMessage = "Модель загружена и проверена.";
        } catch (InterruptedException e) {
            completionMessage = e.getMessage();
        } catch (Exception e) {
            completionMessage = e.getMessage() != null ? e.getMessage() : "Ошибка загрузки модели.";
        } finally {
            if (connection != null) connection.disconnect();
            downloading = false;
            listener.onComplete(success, completionMessage);
        }
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new BufferedInputStream(new FileInputStream(file))) {
            byte[] buffer = new byte[1024 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) digest.update(buffer, 0, read);
        }
        StringBuilder result = new StringBuilder();
        for (byte b : digest.digest()) result.append(String.format(Locale.US, "%02x", b));
        return result.toString();
    }
}
