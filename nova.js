(() => {
  // Основа Quantum (зафиксированная версия из этого репозитория) + меню, чаты и выбор модели
  const base = document.createElement("script");
  base.src = "https://cdn.jsdelivr.net/gh/danbobrov2013-prog/mini-ai-studio@61fa4293792d8fc99b2876ac2bb56f7d614ce34c/nova.js";
  base.onload = init;
  base.onerror = () => alert("Не удалось загрузить Quantum. Проверь интернет и обнови страницу.");
  document.head.append(base);

  function init() {
    const $ = (id) => document.getElementById(id);
    const MSG = "iskra_ai_messages_v1", HTML = "iskra_ai_current_html_v1";
    const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); return true; } catch { return false; } };
    const json = (k) => { try { return JSON.parse(get(k)) || []; } catch { return []; } };
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });
    const button = (text, cls, onclick) => Object.assign(el("button", cls, text), { type: "button", onclick });

    const style = el("style");
    style.textContent = "#new-chat-btn,#theme-toggle-btn,#settings-open-btn,.nova-bar button:not(.q-keep),#thinking-select,label[for=thinking-select]{display:none!important}.q-burger{border:0;background:none;color:inherit;font-size:24px;cursor:pointer;padding:4px 8px}.q-drawer{margin:0;height:100%;max-height:100%;width:min(300px,85vw);box-sizing:border-box;border:0;padding:16px;background:var(--bg-surface);color:var(--text-primary)}.q-sheet{margin:auto auto 0;width:min(460px,100%);max-height:80vh;box-sizing:border-box;border:0;border-radius:22px 22px 0 0;padding:18px;background:var(--bg-surface);color:var(--text-primary)}.q-drawer::backdrop,.q-sheet::backdrop{background:rgba(5,5,15,.55)}.q-item{display:block;width:100%;text-align:left;padding:11px 12px;margin:4px 0;border:1px solid transparent;border-radius:12px;background:none;color:inherit;font:inherit;cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.q-item.on{background:var(--accent-soft);border-color:var(--accent)}.q-row{display:flex;gap:4px;align-items:center}.q-row .q-item{flex:1;min-width:0}.q-del{border:0;background:none;color:var(--text-muted);font-size:18px;cursor:pointer}";
    document.head.append(style);

    function dialog(cls) {
      const d = el("dialog", cls);
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      document.body.append(d);
      return d;
    }

    // Чаты: текущий лежит там же, где раньше, остальные в q_chats
    let current = get("q_current") || String(Date.now());
    put("q_current", current);
    const busy = () => !$("stop-btn").classList.contains("hidden");
    function saveCurrent() {
      const messages = json(MSG);
      if (!messages.length) return true;
      const chats = json("q_chats");
      const title = (messages.find((m) => m.role === "user")?.text || "Чат").slice(0, 40);
      const chat = { id: current, title, messages, html: get(HTML) || "" };
      const i = chats.findIndex((c) => c.id === current);
      i < 0 ? chats.unshift(chat) : (chats[i] = chat);
      return put("q_chats", JSON.stringify(chats));
    }
    function openChat(chat) {
      if (busy()) return alert("Подожди, пока Quantum допишет ответ, или нажми «Стоп».");
      if (!saveCurrent()) return alert("Память браузера заполнена. Удали старый чат.");
      put(MSG, chat && JSON.stringify(chat.messages));
      put(HTML, chat?.html);
      put("q_current", chat?.id || String(Date.now()));
      location.reload();
    }
    $("new-chat-btn").addEventListener("click", (e) => { e.stopImmediatePropagation(); openChat(); }, true);

    const drawer = dialog("q-drawer");
    function renderDrawer() {
      saveCurrent();
      const go = (id) => () => { drawer.close(); $(id).click(); };
      drawer.replaceChildren(el("h3", "", "Quantum AI"), button("＋ Новый чат", "q-item on", () => openChat()));
      for (const chat of json("q_chats")) {
        const row = el("div", "q-row");
        const del = button("×", "q-del", () => {
          if (busy() || !confirm("Удалить этот чат?")) return;
          put("q_chats", JSON.stringify(json("q_chats").filter((c) => c.id !== chat.id)));
          if (chat.id !== current) return renderDrawer();
          put(MSG); put(HTML); put("q_current");
          location.reload();
        });
        del.setAttribute("aria-label", "Удалить чат");
        row.append(button(chat.title, "q-item" + (chat.id === current ? " on" : ""), () => (chat.id === current ? drawer.close() : openChat(chat))), del);
        drawer.append(row);
      }
      drawer.append(
        el("hr"),
        button("⚙️ Настройки", "q-item", go("settings-open-btn")),
        button("🔗 GitHub и другое", "q-item", () => { drawer.close(); [...document.querySelectorAll(".nova-bar button")].find((b) => b.textContent === "GitHub и другое")?.click(); }),
        button("🌓 Сменить тему", "q-item", go("theme-toggle-btn"))
      );
    }
    const burger = button("☰", "q-burger", () => { renderDrawer(); drawer.showModal(); });
    burger.setAttribute("aria-label", "Меню");
    document.querySelector(".topbar-left").prepend(burger);

    // Выбор модели и глубины рассуждений в одном окне
    const LEVELS = [["low", "Быстро"], ["medium", "Баланс"], ["high", "Глубоко"]];
    const models = [...document.querySelectorAll(".nova-bar button[aria-pressed]")];
    let level = get("q_think") || "high";
    const sheet = dialog("q-sheet");
    const picker = button("", "q-keep", () => { renderSheet(); sheet.showModal(); });
    const label = () => {
      const name = models.find((b) => b.getAttribute("aria-pressed") === "true")?.querySelector("b").textContent || "Quantum";
      picker.textContent = `⚛ ${name} · ${LEVELS.find((l) => l[0] === level)[1]} ▾`;
    };
    function renderSheet() {
      sheet.replaceChildren(el("h3", "", "Модель"));
      for (const m of models) {
        const text = m.querySelector("b").textContent + " — " + m.querySelector("small").textContent;
        sheet.append(button(text, "q-item" + (m.getAttribute("aria-pressed") === "true" ? " on" : ""), () => { m.click(); label(); renderSheet(); }));
      }
      sheet.append(el("h3", "", "Рассуждения"));
      const row = el("div", "q-row");
      for (const [id, name] of LEVELS) row.append(button(name, "q-item" + (id === level ? " on" : ""), () => { level = id; put("q_think", id); label(); renderSheet(); }));
      sheet.append(row, button("Готово", "q-item on", () => sheet.close()));
    }
    const file = [...document.querySelectorAll(".nova-bar button")].find((b) => b.textContent === "+ Файл");
    file?.classList.add("q-keep");
    document.querySelector(".nova-bar").prepend(picker);
    label();

    // Уровень рассуждений и память диалога после перезагрузки или смены чата
    const inner = window.fetch;
    window.fetch = (url, opts) => {
      if (String(url).includes("/v1beta/interactions") && opts?.body) {
        const body = JSON.parse(opts.body);
        if (body.system_instruction) {
          body.generation_config = { ...body.generation_config, thinking_level: level };
          const history = json(MSG).slice(-11, -1).filter((m) => !m.isError);
          if (!body.previous_interaction_id && history.length) {
            body.input = "Прошлые сообщения этого чата:\n" + history.map((m) => (m.role === "user" ? "Пользователь: " : "Quantum: ") + m.text.slice(0, 2000)).join("\n") + "\n\nНовое сообщение:\n" + body.input;
          }
          opts = { ...opts, body: JSON.stringify(body) };
        }
      }
      return inner(url, opts);
    };

    $("reset-all-btn").addEventListener("click", () => {
      if ($("toast").textContent === "Всё сброшено") ["q_chats", "q_current", "q_think"].forEach((k) => put(k));
    });
  }
})();
