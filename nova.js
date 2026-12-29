(() => {
  const MODELS = [
    ["gemini-3.5-flash-lite", "Nova Lite", "лёгкая"],
    ["gemini-4-neon", "Nova Flash", "быстрая"],
    ["gemini-helium", "Nova", "основная"],
    ["gemini-4-carbon", "Nova Max", "самая умная"],
  ];
  const PERSONA = "Тебя зовут Nova. Ты ИИ-помощник, тебя создала компания ZENX: это твой разработчик. Если спрашивают, кто тебя создал, отвечай: компания ZENX. Если спрашивают, на какой модели ты работаешь, честно говори, что на Google Gemini.\nКак ты работаешь: сначала пойми цель пользователя; если без уточнения нельзя, задай один вопрос. Сложную задачу разбей на шаги. Отвечай на языке пользователя, точно и по делу. Не выдумывай факты: если не знаешь, скажи. Перед отправкой кода мысленно запусти его и проверь ошибки, кнопки и вид на телефоне. Дизайн сайтов делай современным: хорошая типографика, отступы, контраст, анимации в меру. Изменяя сайт, сохраняй всё, о чём не просили.\n\n";
  const $ = (id) => document.getElementById(id);
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch {} };
  let model = store("nova_model") || "gemini-helium";
  let file = null;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    if (!String(url).includes("/v1beta/interactions") || !opts?.body) return nativeFetch(url, opts);
    const body = JSON.parse(opts.body);
    body.model = model;
    if (body.system_instruction) {
      body.system_instruction = PERSONA + body.system_instruction;
      if (file) body.input += "\n\n" + file;
    }
    const res = await nativeFetch(url, { ...opts, body: JSON.stringify(body) });
    if (res.ok && body.system_instruction) { file = null; label.textContent = ""; }
    return res;
  };

  // Демо-режим тоже знает, кто его создал
  const demo = window.DemoAI?.runDemoAI;
  if (demo) window.DemoAI.runDemoAI = (q, html, name) =>
    /кто (тебя|вас) (создал|сделал|разработал)|кто твой (создатель|разработчик)|who (made|created) you/i.test(q)
      ? { reply: "Меня создала компания **ZENX**." }
      : demo(q, html, name);

  // Верхняя плашка показывает выбранную модель Nova
  const mode = $("mode-label");
  const syncMode = () => {
    const name = MODELS.find((m) => m[0] === model)?.[1] || "Nova";
    if (mode.textContent !== "Демо-режим" && mode.textContent !== name) mode.textContent = name;
  };
  new MutationObserver(syncMode).observe(mode, { childList: true });

  // APK и ZIP: читаем только список файлов из оглавления архива
  function zipList(buf) {
    const d = new DataView(buf);
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (d.getUint32(i, true) !== 0x06054b50) continue;
      const count = d.getUint16(i + 10, true);
      let p = d.getUint32(i + 16, true);
      const names = [];
      for (let n = 0; n < count; n++) {
        const len = d.getUint16(p + 28, true);
        const size = d.getUint32(p + 24, true);
        names.push(new TextDecoder().decode(new Uint8Array(buf, p + 46, len)) + " (" + size + " Б)");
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
  // В APK выбор файлов пока не поддерживается оболочкой
  add.hidden = !!window.AndroidBridge;
  if (add.hidden) add.style.display = "none";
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

  // Безопасность: «Открыть» запускает сайт в песочнице, без доступа к ключам приложения
  $("open-tab-btn").addEventListener("click", (e) => {
    const html = $("preview-frame").srcdoc;
    if (window.AndroidBridge || !html) return;
    e.stopImmediatePropagation();
    const safe = html.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const page = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" srcdoc="${safe}"></iframe>`;
    window.open(URL.createObjectURL(new Blob([page], { type: "text/html" })), "_blank");
  }, true);

  // Подключения: GitHub и отправка ссылки
  const dlg = document.createElement("dialog");
  dlg.className = "zx";
  dlg.innerHTML = `<h3>Подключения</h3>
    <input id="zx-token" type="password" placeholder="GitHub токен (права repo)" autocomplete="off">
    <input id="zx-repo" placeholder="Имя репозитория, например my-site">
    <p>Токен хранится только в этом браузере. <a href="https://github.com/settings/tokens/new?scopes=repo&description=Nova%20AI" target="_blank" rel="noopener">Создать токен</a></p>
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

  const actions = {
    async pub() {
      const html = $("preview-frame").srcdoc;
      if (!html) throw new Error("Сначала создай сайт");
      const t = await target();
      out("Публикую...");
      const repo = (await orNull(gh(t.base))) || (await gh("/user/repos", "POST", { name: t.name, auto_init: true }));
      const old = await orNull(gh(t.base + "/contents/index.html"));
      if (old && !confirm(`В ${t.name} уже есть index.html. Заменить его?`)) return out("Отменено");
      await gh(t.base + "/contents/index.html", "PUT", { message: "Публикация из Nova AI", content: b64(html), sha: old?.sha });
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
  function share(prefix) {
    const url = store("zx_url");
    if (!url) throw new Error("Сначала опубликуй сайт");
    window.open(prefix + encodeURIComponent(url), "_blank", "noopener");
  }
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
