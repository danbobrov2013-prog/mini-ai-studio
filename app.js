/* ============================================================
   app.js — логика AI-платформы QUANTUM AI
   - Хранение настроек, истории чата и последнего сайта в localStorage
   - Поддержка двух режимов: Демо-режим и Gemini API (Interactions API)
   - Потоковый вывод ответов (SSE streaming) с возможностью остановки
   - Безопасный предпросмотр сгенерированного HTML в iframe sandbox
   ============================================================ */

(function () {
  "use strict";

  // Ключи для хранения данных в браузере
  const STORAGE_KEYS = {
    settings: "iskra_ai_settings_v1",
    messages: "iskra_ai_messages_v1",
    html: "iskra_ai_current_html_v1",
    theme: "iskra_ai_theme_v1",
  };

  // Системная инструкция по умолчанию
  const DEFAULT_SYSTEM_PROMPT =
    "Ты — дружелюбный ИИ-помощник для начинающих. Общайся просто, коротко и по-русски. " +
    "Когда пользователь просит создать или изменить сайт, игру или страницу, верни полностью рабочий " +
    "автономный файл index.html (HTML + CSS + JS в одном файле) без внешних зависимостей, с аккуратным " +
    "адаптивным дизайном и понятным кодом.";

  // Дополнительное правило для Gemini API, чтобы код легко извлекался в превью
  const SITE_BUILDER_PROTOCOL =
    "\n\nЕсли ты создаёшь или редактируешь веб-страницу, обязательно оборачивай весь итоговый HTML-документ " +
    "в один блок кода ```html ... ``` (от <!DOCTYPE html> до </html>). Вне блока кода коротко объясни по-русски, " +
    "что было сделано или изменено. Если пользователь просто задаёт вопрос без просьбы сделать сайт, отвечай обычным текстом без HTML-блока.";

  const DEFAULT_SETTINGS = {
    aiName: "QUANTUM AI",
    mode: "demo", // "demo" | "gemini"
    apiKey: "",
    model: "gemini-helium",
    thinkingLevel: "high",
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
  };

  // Состояние приложения
  let settings = loadJson(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  let messages = loadJson(STORAGE_KEYS.messages, []);
  let currentHtml = localStorage.getItem(STORAGE_KEYS.html) || "";
  let lastInteractionId = null; // Для контекста диалога в Gemini Interactions API
  let activeAbortController = null;
  let isGenerating = false;

  // Элементы DOM
  const el = {
    brandTitle: document.getElementById("brand-title"),
    modeIndicator: document.getElementById("mode-indicator"),
    modeDot: document.getElementById("mode-dot"),
    modeLabel: document.getElementById("mode-label"),
    mainGrid: document.querySelector(".main-grid"),
    mobileTabs: document.querySelectorAll(".mobile-tab"),

    newChatBtn: document.getElementById("new-chat-btn"),
    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    settingsOpenBtn: document.getElementById("settings-open-btn"),

    chatMessages: document.getElementById("chat-messages"),
    welcomeBlock: document.getElementById("welcome-block"),
    starterPrompts: document.getElementById("starter-prompts"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    sendBtn: document.getElementById("send-btn"),
    stopBtn: document.getElementById("stop-btn"),

    tabPreview: document.getElementById("tab-preview"),
    tabCode: document.getElementById("tab-code"),
    previewControls: document.getElementById("preview-controls"),
    vpDesktopBtn: document.getElementById("vp-desktop-btn"),
    vpMobileBtn: document.getElementById("vp-mobile-btn"),
    reloadPreviewBtn: document.getElementById("reload-preview-btn"),
    applyCodeBtn: document.getElementById("apply-code-btn"),
    copyCodeBtn: document.getElementById("copy-code-btn"),
    openTabBtn: document.getElementById("open-tab-btn"),
    downloadHtmlBtn: document.getElementById("download-html-btn"),

    previewStage: document.getElementById("preview-stage"),
    previewEmpty: document.getElementById("preview-empty"),
    frameShell: document.getElementById("frame-shell"),
    previewFrame: document.getElementById("preview-frame"),

    codeStage: document.getElementById("code-stage"),
    codeEditor: document.getElementById("code-editor"),
    codeStats: document.getElementById("code-stats"),

    settingsModal: document.getElementById("settings-modal"),
    settingsCloseBtn: document.getElementById("settings-close-btn"),
    settingsCancelBtn: document.getElementById("settings-cancel-btn"),
    settingsForm: document.getElementById("settings-form"),
    aiNameInput: document.getElementById("ai-name-input"),
    geminiSettingsBox: document.getElementById("gemini-settings"),
    apiKeyInput: document.getElementById("api-key-input"),
    toggleKeyBtn: document.getElementById("toggle-key-btn"),
    modelSelect: document.getElementById("model-select"),
    thinkingSelect: document.getElementById("thinking-select"),
    testApiBtn: document.getElementById("test-api-btn"),
    testApiStatus: document.getElementById("test-api-status"),
    systemPromptInput: document.getElementById("system-prompt-input"),
    resetAllBtn: document.getElementById("reset-all-btn"),

    toast: document.getElementById("toast"),
  };

  /* ============================================================
     Утилиты
     ============================================================ */

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return Array.isArray(fallback) ? [...fallback] : { ...fallback };
      const parsed = JSON.parse(raw);
      return Array.isArray(fallback) ? parsed : { ...fallback, ...parsed };
    } catch {
      return Array.isArray(fallback) ? [...fallback] : { ...fallback };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-40)));
      if (currentHtml) {
        localStorage.setItem(STORAGE_KEYS.html, currentHtml);
      } else {
        localStorage.removeItem(STORAGE_KEYS.html);
      }
    } catch {
      // Игнорируем переполнение localStorage
    }
  }

  function showToast(text) {
    el.toast.textContent = text;
    el.toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2200);
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Безопасный рендер простого Markdown (жирный, инлайн-код, списки, абзацы)
  function renderSafeMarkdown(rawText) {
    // Прячем длинные html-блоки кода, чтобы чат оставался чистым
    const text = String(rawText || "")
      .replace(/```html[\s\S]*?```/gi, "")
      .replace(/```html[\s\S]*$/gi, "\n_(Генерирую код сайта — скоро появится справа...)_")
      .trim();

    if (!text) return "";

    const lines = text.split(/\r?\n/);
    const out = [];
    let inList = false;

    const formatInline = (line) =>
      escapeHtml(line)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (/^[-•]\s+/.test(line)) {
        if (!inList) {
          out.push("<ul>");
          inList = true;
        }
        out.push(`<li>${formatInline(line.replace(/^[-•]\s+/, ""))}</li>`);
      } else {
        if (inList) {
          out.push("</ul>");
          inList = false;
        }
        if (line) {
          out.push(`<p>${formatInline(line)}</p>`);
        }
      }
    }
    if (inList) out.push("</ul>");
    return out.join("");
  }

  // Извлекаем HTML-документ из ответа модели
  function extractHtmlFromText(text) {
    if (!text) return null;
    const fenced = text.match(/```html\s*([\s\S]*?)```/i);
    if (fenced && fenced[1].trim().length > 20) {
      return fenced[1].trim();
    }
    const rawDoc = text.match(/(<!DOCTYPE html[\s\S]*<\/html>)/i);
    if (rawDoc && rawDoc[1].trim().length > 20) {
      return rawDoc[1].trim();
    }
    return null;
  }

  // Извлекаем <title> из HTML для красивой карточки в чате
  function extractTitle(html) {
    const match = html && html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return match ? match[1].trim().slice(0, 48) : "index.html";
  }

  /* ============================================================
     Обновление интерфейса
     ============================================================ */

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {}
    if (window.AndroidBridge && typeof window.AndroidBridge.setTheme === "function") {
      window.AndroidBridge.setTheme(theme);
    }
  }

  function updateHeader() {
    el.brandTitle.textContent = settings.aiName || DEFAULT_SETTINGS.aiName;
    const isGeminiReady = settings.mode === "gemini" && settings.apiKey.trim().length > 0;
    let localLabel = "";
    try {
      if (window.AndroidBridge && typeof AndroidBridge.getModelStatus === "function") {
        const state = JSON.parse(AndroidBridge.getModelStatus());
        const nativeReady = typeof AndroidBridge.isLocalEngineAvailable === "function"
          && AndroidBridge.isLocalEngineAvailable();
        localLabel = !nativeReady ? "Ошибка движка" : (state.installed ? "Локальная модель" : "Нужна загрузка модели");
      }
    } catch (_) { localLabel = "Статус модели недоступен"; }
    el.modeDot.classList.toggle("live", isGeminiReady || localLabel === "Локальная модель");
    el.modeLabel.textContent = isGeminiReady ? settings.model : (localLabel || "Демо-режим");
  }

  function updateCodeStats() {
    const val = el.codeEditor.value || "";
    const lines = val ? val.split(/\r?\n/).length : 0;
    el.codeStats.textContent = `${lines} строк · ${val.length} символов`;
  }

  function setPreviewHtml(html, shouldSave = true) {
    currentHtml = html || "";
    if (!currentHtml) {
      el.previewEmpty.classList.remove("hidden");
      el.frameShell.classList.add("hidden");
      el.previewFrame.srcdoc = "";
      el.codeEditor.value = "";
      updateCodeStats();
      if (shouldSave) saveState();
      return;
    }

    el.previewEmpty.classList.add("hidden");
    el.frameShell.classList.remove("hidden");
    el.previewFrame.srcdoc = currentHtml;
    el.codeEditor.value = currentHtml;
    updateCodeStats();
    if (shouldSave) saveState();
  }

  function setWorkspaceTab(tab) {
    const isPreview = tab === "preview";
    el.tabPreview.classList.toggle("active", isPreview);
    el.tabPreview.setAttribute("aria-selected", String(isPreview));
    el.tabCode.classList.toggle("active", !isPreview);
    el.tabCode.setAttribute("aria-selected", String(!isPreview));

    el.previewStage.classList.toggle("hidden", !isPreview);
    el.previewControls.classList.toggle("hidden", !isPreview);
    el.codeStage.classList.toggle("hidden", isPreview);
    el.applyCodeBtn.classList.toggle("hidden", isPreview);
  }

  function setMobilePane(pane) {
    el.mainGrid.setAttribute("data-active-pane", pane);
    el.mobileTabs.forEach((btn) => {
      const active = btn.dataset.mobilePane === pane;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function scrollChatToBottom() {
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  }

  function createArtifactCard(html) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "artifact-card";
    const title = extractTitle(html);
    const lines = html.split(/\r?\n/).length;

    btn.innerHTML = `
      <span class="artifact-info">
        <span class="artifact-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 9h18" />
          </svg>
        </span>
        <span>
          <span class="artifact-title" style="display:block;"></span>
          <span class="artifact-meta" style="display:block;">Обновлено · ${lines} строк</span>
        </span>
      </span>
      <span class="artifact-action">Открыть →</span>
    `;
    btn.querySelector(".artifact-title").textContent = title;
    btn.addEventListener("click", () => {
      setPreviewHtml(html);
      setWorkspaceTab("preview");
      if (window.innerWidth <= 900) setMobilePane("workspace");
    });
    return btn;
  }

  function appendMessageElement(msg) {
    el.welcomeBlock.classList.add("hidden");

    const wrapper = document.createElement("div");
    wrapper.className = `msg msg-${msg.role}`;

    if (msg.role === "assistant") {
      const author = document.createElement("div");
      author.className = "msg-author";
      author.textContent = settings.aiName || DEFAULT_SETTINGS.aiName;
      wrapper.appendChild(author);
    }

    const bubble = document.createElement("div");
    bubble.className = msg.isError ? "msg-error" : "msg-bubble";

    if (msg.role === "user") {
      bubble.textContent = msg.text;
    } else if (msg.isError) {
      bubble.textContent = msg.text;
    } else {
      bubble.innerHTML = renderSafeMarkdown(msg.text);
    }

    wrapper.appendChild(bubble);

    if (msg.html) {
      wrapper.appendChild(createArtifactCard(msg.html));
    }

    el.chatMessages.appendChild(wrapper);
    scrollChatToBottom();
    return { wrapper, bubble };
  }

  function renderAllMessages() {
    el.chatMessages.querySelectorAll(".msg").forEach((n) => n.remove());
    if (!messages.length) {
      el.welcomeBlock.classList.remove("hidden");
      return;
    }
    el.welcomeBlock.classList.add("hidden");
    messages.forEach((m) => appendMessageElement(m));
  }

  function setGenerating(active) {
    isGenerating = active;
    el.sendBtn.classList.toggle("hidden", active);
    el.stopBtn.classList.toggle("hidden", !active);
    el.chatInput.disabled = active;
  }

  /* ============================================================
     Интеграция с Gemini Interactions API (v1beta/interactions)
     ============================================================ */

  async function callGeminiStream({ prompt, htmlContext, onText, signal }) {
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/interactions";
    const fullInput = htmlContext
      ? `Текущий код сайта (index.html):\n\`\`\`html\n${htmlContext}\n\`\`\`\n\nЗапрос пользователя: ${prompt}`
      : prompt;

    const body = {
      model: settings.model || "gemini-helium",
      input: fullInput,
      system_instruction: (settings.systemPrompt || DEFAULT_SYSTEM_PROMPT) + SITE_BUILDER_PROTOCOL,
      generation_config: {
        thinking_level: settings.thinkingLevel || "high",
      },
      stream: true,
    };

    if (lastInteractionId) {
      body.previous_interaction_id = lastInteractionId;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "x-goog-api-key": settings.apiKey.trim(),
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      let errText = `Ошибка API (${res.status})`;
      try {
        const errJson = await res.json();
        errText = errJson?.error?.message || errText;
      } catch {}
      throw new Error(errText);
    }

    const contentType = res.headers.get("content-type") || "";
    // Запасной вариант, если ответ пришёл не SSE, а обычным JSON
    if (contentType.includes("application/json")) {
      const data = await res.json();
      if (data.id) lastInteractionId = data.id;
      let text = "";
      for (const step of data.steps || []) {
        if (step.type === "model_output") {
          for (const item of step.content || []) {
            if (item.type === "text" && item.text) text += item.text;
          }
        }
      }
      onText(text);
      return text;
    }

    // Потоковый разбор Server-Sent Events (Interactions API steps-схема)
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split(/\r?\n\r?\n/);
      buffer = chunks.pop() || "";

      for (const chunk of chunks) {
        const lines = chunk.split(/\r?\n/);
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr || payloadStr === "[DONE]") continue;
          try {
            const payload = JSON.parse(payloadStr);
            if (payload.event_type === "interaction.created" && payload.interaction?.id) {
              lastInteractionId = payload.interaction.id;
            } else if (payload.event_type === "step.delta" && payload.delta?.type === "text") {
              fullText += payload.delta.text || "";
              onText(fullText);
            } else if (payload.event_type === "interaction.completed" && payload.interaction?.id) {
              lastInteractionId = payload.interaction.id;
            } else if (payload.event_type === "error" || payload.error) {
              throw new Error(payload.error?.message || "Ошибка во время генерации");
            }
          } catch (e) {
            if (e instanceof SyntaxError) continue;
            throw e;
          }
        }
      }
    }

    return fullText;
  }

  // Быстрая проверка API-ключа в настройках
  async function testGeminiKey() {
    const key = el.apiKeyInput.value.trim();
    if (!key) {
      el.testApiStatus.textContent = "Сначала вставь API-ключ";
      el.testApiStatus.className = "test-status err";
      return;
    }

    el.testApiBtn.disabled = true;
    el.testApiStatus.textContent = "Проверяю...";
    el.testApiStatus.className = "test-status";

    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          model: el.modelSelect.value || "gemini-helium",
          input: "Ответь одним словом: ОК",
          store: false,
          generation_config: { thinking_level: "low" },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }

      el.testApiStatus.textContent = "Ключ работает!";
      el.testApiStatus.className = "test-status ok";
    } catch (err) {
      el.testApiStatus.textContent = `Ошибка: ${err.message}`;
      el.testApiStatus.className = "test-status err";
    } finally {
      el.testApiBtn.disabled = false;
    }
  }

  // Native local inference bridge. Requests are completed asynchronously by Android.
  const localModelRequests = new Map();
  window.quantumLocalReply = function (requestId, text, error) {
    const pending = localModelRequests.get(requestId);
    if (!pending) return;
    localModelRequests.delete(requestId);
    clearTimeout(pending.timeout);
    if (error) pending.reject(new Error(error));
    else pending.resolve(text || "");
  };

  function callLocalModel(prompt) {
    return new Promise((resolve, reject) => {
      if (!window.AndroidBridge || typeof AndroidBridge.generateLocal !== "function") {
        reject(new Error("Нативный движок доступен только в Android APK."));
        return;
      }
      const requestId = "qai-" + Date.now() + "-" + Math.random().toString(36).slice(2);
      const timeout = setTimeout(() => {
        localModelRequests.delete(requestId);
        reject(new Error("Локальная генерация превысила лимит ожидания."));
      }, 300000);
      localModelRequests.set(requestId, { resolve, reject, timeout });
      const history = messages.slice(-9, -1)
        .map((item) => (item.role === "user" ? "Пользователь: " : "QUANTUM AI: ") + String(item.text || "").slice(0, 1600))
        .join("\n");
      const projectContext = currentHtml
        ? "\n\nТекущий код проекта (сокращённый контекст):\n\`\`\`html\n" + currentHtml.slice(0, 7000) + "\n\`\`\`"
        : "";
      const contextualPrompt = (history ? history + "\n\n" : "") + prompt + projectContext;
      const started = AndroidBridge.generateLocal(
        requestId,
        contextualPrompt,
        (settings.systemPrompt || DEFAULT_SYSTEM_PROMPT) + SITE_BUILDER_PROTOCOL + "\n\nОтвечай на русском, если пользователь не попросил другой язык. Не показывай служебные токены."
      );
      if (!started) {
        clearTimeout(timeout);
        localModelRequests.delete(requestId);
        reject(new Error("Модель не установлена или нативный движок недоступен."));
      }
    });
  }

  /* ============================================================
     Отправка сообщения
     ============================================================ */

  async function handleSend(rawPrompt) {
    const prompt = (rawPrompt || el.chatInput.value).trim();
    if (!prompt || isGenerating) return;

    el.chatInput.value = "";
    el.chatInput.style.height = "auto";

    const userMsg = { role: "user", text: prompt };
    messages.push(userMsg);
    appendMessageElement(userMsg);
    saveState();

    setGenerating(true);

    const pending = appendMessageElement({ role: "assistant", text: "" });
    pending.bubble.innerHTML =
      '<div class="typing-indicator"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>';

    // In the Android APK, never silently pretend the demo engine is the real model.
    // Tell the user exactly what is missing; use local inference only when both parts exist.
    const isAndroidApp = !!(window.AndroidBridge && typeof AndroidBridge.getModelStatus === "function");
    let modelState = null;
    let nativeEngineAvailable = false;
    if (isAndroidApp) {
      try {
        modelState = JSON.parse(AndroidBridge.getModelStatus());
        nativeEngineAvailable = typeof AndroidBridge.isLocalEngineAvailable === "function"
          && AndroidBridge.isLocalEngineAvailable();
      } catch (_) {
        modelState = null;
      }

      if (!nativeEngineAvailable) {
        const errorText = "В этой сборке QUANTUM AI не найден локальный движок. Установи последнюю версию APK.";
        messages.push({ role: "assistant", text: errorText, isError: true });
        pending.bubble.className = "msg-error";
        pending.bubble.textContent = errorText;
        saveState();
        setGenerating(false);
        scrollChatToBottom();
        return;
      }

      if (!modelState || !modelState.installed) {
        const errorText = "Локальная модель ещё не установлена. Открой Настройки → Локальная модель → «Скачать модель». Нужно около 1,2 ГБ свободного места и интернет для первой загрузки. После загрузки QUANTUM AI сможет отвечать офлайн.";
        messages.push({ role: "assistant", text: errorText, isError: true });
        pending.bubble.className = "msg-error";
        pending.bubble.textContent = errorText;
        saveState();
        setGenerating(false);
        scrollChatToBottom();
        return;
      }

      try {
        const fullText = await callLocalModel(prompt);
        const generatedHtml = extractHtmlFromText(fullText);
        const cleanSummary = fullText
          .replace(/```html[\s\S]*?```/gi, "")
          .replace(/(<!DOCTYPE html[\s\S]*<\/html>)/i, "")
          .trim();
        const finalText = cleanSummary || (generatedHtml
          ? "Готово! Обновил проект — посмотри результат справа."
          : "Модель вернула пустой ответ. Попробуй задать вопрос короче.");
        messages.push({ role: "assistant", text: finalText, html: generatedHtml || null });
        pending.bubble.innerHTML = renderSafeMarkdown(finalText);
        if (generatedHtml) {
          setPreviewHtml(generatedHtml, false);
          pending.wrapper.appendChild(createArtifactCard(generatedHtml));
          setWorkspaceTab("preview");
        }
        saveState();
      } catch (err) {
        const errorText = "QUANTUM AI: " + err.message;
        messages.push({ role: "assistant", text: errorText, isError: true });
        pending.bubble.className = "msg-error";
        pending.bubble.textContent = errorText;
        saveState();
      } finally {
        setGenerating(false);
        scrollChatToBottom();
      }
      return;
    }

    const useGemini = settings.mode === "gemini" && settings.apiKey.trim().length > 0;

    if (!useGemini) {
      // Имитируем короткую паузу в демо-режиме для плавности интерфейса
      await new Promise((r) => setTimeout(r, 420));
      const result = window.DemoAI.runDemoAI(prompt, currentHtml, settings.aiName || DEFAULT_SETTINGS.aiName);
      const replyMsg = { role: "assistant", text: result.reply, html: result.html || null };
      messages.push(replyMsg);

      pending.bubble.innerHTML = renderSafeMarkdown(result.reply);
      if (result.html) {
        setPreviewHtml(result.html, false);
        pending.wrapper.appendChild(createArtifactCard(result.html));
        setWorkspaceTab("preview");
      }
      saveState();
      scrollChatToBottom();
      setGenerating(false);
      return;
    }

    // Режим Gemini API
    activeAbortController = new AbortController();
    try {
      const fullText = await callGeminiStream({
        prompt,
        htmlContext: currentHtml,
        signal: activeAbortController.signal,
        onText: (partial) => {
          pending.bubble.innerHTML = renderSafeMarkdown(partial) || '<span class="typing-indicator">Пишу ответ...</span>';
          scrollChatToBottom();
        },
      });

      const generatedHtml = extractHtmlFromText(fullText);
      const cleanSummary = fullText
        .replace(/```html[\s\S]*?```/gi, "")
        .replace(/(<!DOCTYPE html[\s\S]*<\/html>)/i, "")
        .trim();

      const finalText =
        cleanSummary || (generatedHtml ? "Готово! Обновил твой сайт — посмотри результат справа." : "Готово!");

      const assistantMsg = { role: "assistant", text: finalText, html: generatedHtml || null };
      messages.push(assistantMsg);

      pending.bubble.innerHTML = renderSafeMarkdown(finalText);
      if (generatedHtml) {
        setPreviewHtml(generatedHtml, false);
        pending.wrapper.appendChild(createArtifactCard(generatedHtml));
        setWorkspaceTab("preview");
      }
      saveState();
    } catch (err) {
      if (err.name === "AbortError") {
        const stoppedText = "Генерация остановлена.";
        messages.push({ role: "assistant", text: stoppedText });
        pending.bubble.innerHTML = renderSafeMarkdown(stoppedText);
      } else {
        const errorText = `Не удалось получить ответ от Gemini API: ${err.message}. Проверь ключ и соединение в «Настройках».`;
        messages.push({ role: "assistant", text: errorText, isError: true });
        pending.bubble.className = "msg-error";
        pending.bubble.textContent = errorText;
      }
      saveState();
    } finally {
      activeAbortController = null;
      setGenerating(false);
      scrollChatToBottom();
    }
  }

  /* ============================================================
     Модальное окно настроек
     ============================================================ */

  function openSettings() {
    el.aiNameInput.value = settings.aiName || DEFAULT_SETTINGS.aiName;
    const modeRadio = el.settingsForm.querySelector(`input[name="ai-mode"][value="${settings.mode}"]`);
    if (modeRadio) modeRadio.checked = true;
    el.geminiSettingsBox.classList.toggle("hidden", settings.mode !== "gemini");
    el.apiKeyInput.value = settings.apiKey || "";
    el.modelSelect.value = settings.model || DEFAULT_SETTINGS.model;
    el.thinkingSelect.value = settings.thinkingLevel || DEFAULT_SETTINGS.thinkingLevel;
    el.systemPromptInput.value = settings.systemPrompt || DEFAULT_SYSTEM_PROMPT;
    el.testApiStatus.textContent = "";
    el.settingsModal.classList.remove("hidden");
  }

  function closeSettings() {
    el.settingsModal.classList.add("hidden");
  }

  /* ============================================================
     Обработчики событий
     ============================================================ */

  el.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSend();
  });

  el.chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  el.chatInput.addEventListener("input", () => {
    el.chatInput.style.height = "auto";
    el.chatInput.style.height = `${Math.min(el.chatInput.scrollHeight, 160)}px`;
  });

  el.stopBtn.addEventListener("click", () => {
    if (activeAbortController) activeAbortController.abort();
  });

  el.starterPrompts.addEventListener("click", (e) => {
    const card = e.target.closest(".prompt-card");
    if (!card) return;
    handleSend(card.dataset.prompt);
  });

  // Новый чат
  el.newChatBtn.addEventListener("click", () => {
    if (isGenerating && activeAbortController) activeAbortController.abort();
    messages = [];
    lastInteractionId = null;
    setPreviewHtml("");
    renderAllMessages();
    saveState();
    showToast("Начали новый чат");
  });

  // Тема
  el.themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(current === "light" ? "dark" : "light");
  });

  // Мобильные вкладки
  el.mobileTabs.forEach((btn) => {
    btn.addEventListener("click", () => setMobilePane(btn.dataset.mobilePane));
  });

  // Вкладки справа: Превью / Код
  el.tabPreview.addEventListener("click", () => setWorkspaceTab("preview"));
  el.tabCode.addEventListener("click", () => setWorkspaceTab("code"));

  // Переключение размера экрана в превью
  el.vpDesktopBtn.addEventListener("click", () => {
    el.vpDesktopBtn.classList.add("active");
    el.vpMobileBtn.classList.remove("active");
    el.frameShell.classList.remove("mobile-vp");
  });

  el.vpMobileBtn.addEventListener("click", () => {
    el.vpMobileBtn.classList.add("active");
    el.vpDesktopBtn.classList.remove("active");
    el.frameShell.classList.add("mobile-vp");
  });

  el.reloadPreviewBtn.addEventListener("click", () => {
    if (!currentHtml) return;
    el.previewFrame.srcdoc = "";
    setTimeout(() => {
      el.previewFrame.srcdoc = currentHtml;
    }, 30);
    showToast("Превью обновлено");
  });

  // Ручное редактирование кода
  el.codeEditor.addEventListener("input", updateCodeStats);
  el.applyCodeBtn.addEventListener("click", () => {
    setPreviewHtml(el.codeEditor.value);
    setWorkspaceTab("preview");
    showToast("Изменения применены");
  });

  // Копирование кода
  el.copyCodeBtn.addEventListener("click", async () => {
    if (!currentHtml) {
      showToast("Сначала создай сайт");
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.copyText === "function") {
      window.AndroidBridge.copyText(currentHtml);
      return;
    }
    try {
      await navigator.clipboard.writeText(currentHtml);
      showToast("HTML скопирован");
    } catch {
      showToast("Не удалось скопировать");
    }
  });

  // Открыть в новой вкладке (в APK — поделиться HTML-кодом)
  el.openTabBtn.addEventListener("click", () => {
    if (!currentHtml) {
      showToast("Сначала создай сайт");
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.shareHtml === "function") {
      window.AndroidBridge.shareHtml(currentHtml, "index.html");
      return;
    }
    const blob = new Blob([currentHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });

  // Скачать index.html (в APK — системный диалог сохранения файла)
  el.downloadHtmlBtn.addEventListener("click", () => {
    if (!currentHtml) {
      showToast("Сначала создай сайт");
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.saveHtml === "function") {
      window.AndroidBridge.saveHtml(currentHtml, "index.html");
      return;
    }
    const blob = new Blob([currentHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "index.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Файл index.html скачан");
  });

  // Настройки
  el.settingsOpenBtn.addEventListener("click", openSettings);
  el.modeIndicator.addEventListener("click", openSettings);
  el.settingsCloseBtn.addEventListener("click", closeSettings);
  el.settingsCancelBtn.addEventListener("click", closeSettings);
  el.settingsModal.addEventListener("click", (e) => {
    if (e.target === el.settingsModal) closeSettings();
  });

  el.settingsForm.querySelectorAll('input[name="ai-mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      el.geminiSettingsBox.classList.toggle("hidden", radio.value !== "gemini" || !radio.checked);
    });
  });

  el.toggleKeyBtn.addEventListener("click", () => {
    const isPassword = el.apiKeyInput.type === "password";
    el.apiKeyInput.type = isPassword ? "text" : "password";
    el.toggleKeyBtn.textContent = isPassword ? "Скрыть" : "Показать";
  });

  el.testApiBtn.addEventListener("click", testGeminiKey);

  el.settingsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const selectedMode = el.settingsForm.querySelector('input[name="ai-mode"]:checked')?.value || "demo";
    settings = {
      aiName: el.aiNameInput.value.trim() || DEFAULT_SETTINGS.aiName,
      mode: selectedMode,
      apiKey: el.apiKeyInput.value.trim(),
      model: el.modelSelect.value || DEFAULT_SETTINGS.model,
      thinkingLevel: el.thinkingSelect.value || DEFAULT_SETTINGS.thinkingLevel,
      systemPrompt: el.systemPromptInput.value.trim() || DEFAULT_SYSTEM_PROMPT,
    };
    saveState();
    updateHeader();
    closeSettings();
    showToast(settings.mode === "gemini" && settings.apiKey ? "Gemini API подключён" : "Настройки сохранены");
  });

  el.resetAllBtn.addEventListener("click", () => {
    if (!confirm("Сбросить настройки, API-ключ, историю чата и текущий сайт?")) return;
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    settings = { ...DEFAULT_SETTINGS };
    messages = [];
    lastInteractionId = null;
    setPreviewHtml("", false);
    renderAllMessages();
    updateHeader();
    applyTheme("light");
    closeSettings();
    showToast("Всё сброшено");
  });

  /* ============================================================
     Инициализация
     ============================================================ */

  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  if (savedTheme === "dark" || savedTheme === "light") {
    applyTheme(savedTheme);
  }
  updateHeader();
  renderAllMessages();
  if (currentHtml) {
    setPreviewHtml(currentHtml, false);
  }
})();
