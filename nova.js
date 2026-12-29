(() => {
  const $ = (id) => document.getElementById(id);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); return true; } catch { return null; } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch {} };

  // Переименование в Quantum: правим сохранённое имя и один раз перезагружаемся
  const KEY = "iskra_ai_settings_v1";
  let saved = {};
  try { saved = JSON.parse(store(KEY)) || {}; } catch {}
  if (!saved.aiName || ["Искра AI", "Nova AI"].includes(saved.aiName)) {
    if (store(KEY, JSON.stringify({ ...saved, aiName: "Quantum AI" }))) return location.reload();
  }
  document.title = "Quantum AI by ZENX";

  // Иконка-атом
  const ATOM = '<g fill="none" stroke="#fff" stroke-width="1.4"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></g><circle cx="12" cy="12" r="2.2" fill="#fff"/>';
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 32 32"><rect x="-4" y="-4" width="32" height="32" rx="8" fill="#5b45f0"/>${ATOM}</svg>`;
  document.querySelector('link[rel="icon"]').href = "data:image/svg+xml," + encodeURIComponent(icon);
  document.querySelector(".brand-mark").innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22">${ATOM}</svg>`;
  const h = new Date().getHours();
  document.querySelector(".welcome-title").textContent = (h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер") + "! Я Quantum. Что сделаем?";

  const style = document.createElement("style");
  style.textContent = ".mode-chip{white-space:nowrap}.q-status{display:flex;gap:10px;align-items:center;margin:0 12px 6px;font-size:13px;color:var(--text-muted)}.q-status[hidden]{display:none}.q-status svg{flex:none;background:#5b45f0;border-radius:50%;padding:3px;animation:q-spin 2s linear infinite}.q-status span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}@keyframes q-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.q-status svg{animation:none}}";
  document.head.append(style);

  // Статус: что сейчас делает ИИ
  const status = document.createElement("div");
  status.className = "q-status";
  status.hidden = true;
  status.setAttribute("role", "status");
  status.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18">${ATOM}</svg><span></span>`;
  $("chat-form").before(status);
  let doing = "Думаю", start = 0, timer;
  const paint = () => { status.lastChild.textContent = `${doing}… ${Math.round((Date.now() - start) / 1000)} с`; };
  const set = (t) => { doing = t; paint(); };
  const stop = $("stop-btn");
  new MutationObserver(() => {
    const busy = !stop.classList.contains("hidden");
    if (busy !== status.hidden) return;
    status.hidden = !busy;
    clearInterval(timer);
    if (busy) { start = Date.now(); set("Думаю"); timer = setInterval(paint, 1000); }
  }).observe(stop, { attributes: true });

  async function watch(stream) {
    const reader = stream.getReader(), decoder = new TextDecoder();
    let buf = "", answer = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let d;
          try { d = JSON.parse(line.slice(5)).delta; } catch { continue; }
          if (d?.type === "thought_summary" && d.content?.text) set("Размышляю: " + d.content.text.replace(/[*#\n]+/g, " ").trim().slice(0, 90));
          else if (d?.type === "text") {
            answer += d.text || "";
            set(answer.includes("```html") ? (answer.split("```").length > 2 ? "Дописываю ответ" : "Пишу код сайта") : "Пишу ответ");
          }
        }
      }
    } catch {}
  }

  const PERSONA = "Тебя зовут Quantum. Ты ИИ-помощник, тебя создала компания ZENX: это твой разработчик. Если спрашивают, кто тебя создал, отвечай: компания ZENX. Если спрашивают, на какой модели ты работаешь, честно говори, что на Google Gemini.\nСначала пойми цель пользователя; если без уточнения нельзя, задай один вопрос. Сложную задачу разбей на шаги. Отвечай на языке пользователя. Не выдумывай факты: если не знаешь, скажи. Проверяй код перед отправкой. Сайты делай современными и удобными на телефоне; изменяя сайт, сохраняй то, о чём не просили.\nОбщайся тепло и живо, как умный друг: на «ты», простыми словами, без канцелярита и шаблонных вступлений. Учитывай, что уже обсуждали. Если человек расстроен, сначала поддержи, потом помогай. Эмодзи изредка. Не льсти и честно говори об ошибках.\n\n";
  const MODELS = [
    ["gemini-3.5-flash-lite", "Quantum Lite", "лёгкая"],
    ["gemini-4-neon", "Quantum Flash", "быстрая"],
    ["gemini-helium", "Quantum", "основная"],
    ["gemini-4-carbon", "Quantum Max", "самая умная"],
  ];
  let model = store("nova_model") || "gemini-helium";
  let file = null;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    if (!String(url).includes("/v1beta/interactions") || !opts?.body) return nativeFetch(url, opts);
    const body = JSON.parse(opts.body);
    body.model = model;
    const chat = !!body.system_instruction;
    if (chat) {
      body.system_instruction = PERSONA + body.system_instruction;
      if (file) body.input += "\n\n" + file;
    }
    const send = () => nativeFetch(url, { ...opts, body: JSON.stringify(body) });
    if (chat) { body.generation_config = { ...body.generation_config, thinking_summaries: "auto" }; set("Отправляю запрос"); }
    let res = await send();
    // Если API не принял сводки мыслей, повторяем без них
    if (chat && res.status === 400) { delete body.generation_config.thinking_summaries; res = await send(); }
    if (!chat) return res;
    set("Думаю");
    if (!res.ok) return res;
    file = null;
    label.textContent = "";
    if (!res.body) return res;
    const [main, copy] = res.body.tee();
    watch(copy);
    return new Response(main, { status: res.status, headers: res.headers });
  };

  const demo = window.DemoAI?.runDemoAI;
  if (demo) window.DemoAI.runDemoAI = (q, html, name) => {
    if (/кто (тебя|вас) (создал|сделал|разработал)|кто твой (создатель|разработчик)|who (made|created) you/i.test(q)) return { reply: "Меня создала компания **ZENX**." };
    const r = demo(q, html, name);
    return { ...r, reply: r.reply.replace(/Nova/g, "Quantum"), html: r.html?.replace(/Nova AI/g, "Quantum AI") };
  };

  const mode = $("mode-label");
  const syncMode = () => {
    const name = MODELS.find((m) => m[0] === model)?.[1] || "Quantum";
    if (mode.textContent !== "Демо-режим" && mode.textContent !== name) mode.textContent = name;
  };
  new MutationObserver(syncMode).observe(mode, { childList: true });

  function zipList(buf) {
    const d = new DataView(buf);
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (d.getUint32(i, true) !== 0x06054b50) continue;
      let p = d.getUint32(i + 16, true);
      const names = [];
      for (let n = d.getUint16(i + 10, true); n > 0; n--) {
        const len = d.getUint16(p + 28, true);
        names.push(new TextDecoder().decode(new Uint8Array(buf, p + 46, len)) + " (" + d.getUint32(p + 24, true) + " Б)");
        p += 46 + len + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
      }
      return names;
    }
    throw new Error("not zip");
  }

  const bar = document.createElement("div");
  bar.className = "nova-bar";
  MODELS.forEach(([id, name, note]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<b>${name}</b><small>${note}</small>`;
    b.setAttribute("aria-pressed", id === model);
    b.onclick = () => {
      model = id;
      store("nova_model", id);
      bar.querySelectorAll("[aria-pressed]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      syncMode();
    };
    bar.append(b);
  });
  const input = document.createElement("input");
  input.type = "file";
  input.hidden = true;
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "+ Файл";
  if (window.AndroidBridge) add.style.display = "none";
  const label = document.createElement("span");
  add.onclick = () => input.click();
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    try {
      const text = /\.(apk|zip|jar)$/i.test(f.name)
        ? "Список файлов внутри архива (содержимое не прочитано):\n" + zipList(await f.arrayBuffer()).slice(0, 500).join("\n")
        : (await f.text()).slice(0, 60000);
      file = `Прикреплён файл ${f.name}:\n${text}`;
      label.textContent = f.name + " прикреплён";
    } catch {
      label.textContent = "Не удалось прочитать файл";
    }
    input.value = "";
  };
  bar.append(add, input, label);
  $("chat-form").prepend(bar);
  syncMode();

  // «Открыть» запускает сайт в песочнице, без доступа к ключам
  $("open-tab-btn").addEventListener("click", (e) => {
    const html = $("preview-frame").srcdoc;
    if (window.AndroidBridge || !html) return;
    e.stopImmediatePropagation();
    const safe = html.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const page = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" srcdoc="${safe}"></iframe>`;
    window.open(URL.createObjectURL(new Blob([page], { type: "text/html" })), "_blank");
  }, true);

  const dlg = document.createElement("dialog");
  dlg.className = "zx";
  dlg.innerHTML = `<h3>Подключения</h3>
    <input id="zx-token" type="password" placeholder="GitHub токен (права repo)" autocomplete="off">
    <input id="zx-repo" placeholder="Имя репозитория, например my-site">
    <p>Токен хранится только в этом браузере. <a href="https://github.com/settings/tokens/new?scopes=repo&description=Quantum%20AI" target="_blank" rel="noopener">Создать токен</a></p>
    <div><button class="btn btn-primary" data-a="pub">Опубликовать сайт</button><button class="btn btn-secondary" data-a="load">Загрузить из репо</button></div>
    <div><button class="btn btn-ghost" data-a="tg">Telegram</button><button class="btn btn-ghost" data-a="wa">WhatsApp</button><button class="btn btn-ghost" data-a="off">Отключить GitHub</button><button class="btn btn-ghost" data-a="x">Закрыть</button></div>
    <p id="zx-out" role="status"></p>`;
  document.body.append(dlg);
  const out = (t) => { $("zx-out").textContent = t; };

  async function gh(path, method = "GET", data) {
    const res = await nativeFetch("https://api.github.com" + path, {
      method,
      headers: { Authorization: "Bearer " + $("zx-token").value.trim(), Accept: "application/vnd.github+json" },
      body: data && JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(res.status === 401 ? "Неверный токен" : json.message || "HTTP " + res.status), { status: res.status });
    return json;
  }
  const orNull = (p) => p.catch((e) => { if (e.status === 404) return null; throw e; });
  const b64 = (s) => btoa(Array.from(new TextEncoder().encode(s), (c) => String.fromCharCode(c)).join(""));
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

  async function target() {
    const name = $("zx-repo").value.trim();
    if (!$("zx-token").value.trim() || !/^[\w.-]+$/.test(name)) throw new Error("Вставь токен и имя репозитория латиницей");
    const user = await gh("/user");
    store("zx_token", $("zx-token").value.trim());
    store("zx_repo", name);
    return { user: user.login, name, base: `/repos/${user.login}/${name}` };
  }
  function share(prefix) {
    const url = store("zx_url");
    if (!url) throw new Error("Сначала опубликуй сайт");
    window.open(prefix + encodeURIComponent(url), "_blank", "noopener");
  }
  const actions = {
    async pub() {
      const html = $("preview-frame").srcdoc;
      if (!html) throw new Error("Сначала создай сайт");
      const t = await target();
      out("Публикую...");
      const repo = (await orNull(gh(t.base))) || (await gh("/user/repos", "POST", { name: t.name, auto_init: true }));
      const old = await orNull(gh(t.base + "/contents/index.html"));
      if (old && !confirm(`В ${t.name} уже есть index.html. Заменить его?`)) return out("Отменено");
      await gh(t.base + "/contents/index.html", "PUT", { message: "Публикация из Quantum AI", content: b64(html), sha: old?.sha });
      try {
        await gh(t.base + "/pages", "POST", { source: { branch: repo.default_branch, path: "/" } });
      } catch (e) {
        if (e.status !== 409) throw new Error("Файл загружен, но GitHub Pages не включился: " + e.message);
      }
      const url = `https://${t.user.toLowerCase()}.github.io/${t.name}/`;
      store("zx_url", url);
      out("Готово. Сайт появится через 1–2 минуты: " + url);
    },
    async load() {
      const t = await target();
      const data = await gh(t.base + "/contents/index.html");
      $("code-editor").value = unb64(data.content);
      $("apply-code-btn").click();
      dlg.close();
    },
    tg: () => share("https://t.me/share/url?url="),
    wa: () => share("https://wa.me/?text="),
    off() { drop("zx_token"); $("zx-token").value = ""; out("GitHub отключён"); },
    x: () => dlg.close(),
  };
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    b.disabled = true;
    try { await actions[b.dataset.a](); } catch (err) { out(err.message); }
    b.disabled = false;
  });

  const open = document.createElement("button");
  open.type = "button";
  open.textContent = "GitHub и другое";
  open.onclick = () => {
    $("zx-token").value = store("zx_token") || "";
    $("zx-repo").value = store("zx_repo") || "";
    out("");
    dlg.showModal();
  };
  bar.insertBefore(open, add);

  $("reset-all-btn").addEventListener("click", () => {
    if ($("toast").textContent === "Всё сброшено") ["zx_token", "zx_repo", "zx_url", "nova_model"].forEach(drop);
  });
})();
