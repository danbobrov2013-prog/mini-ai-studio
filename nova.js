(() => {
  const MODELS = [
    ["gemini-3.5-flash-lite", "Nova Lite", "лёгкая"],
    ["gemini-4-neon", "Nova Flash", "быстрая"],
    ["gemini-helium", "Nova", "основная"],
    ["gemini-4-carbon", "Nova Max", "самая умная"],
  ];
  const PERSONA = "Тебя зовут Nova, ты ИИ-помощник этого приложения. Сначала разбирайся в задаче, затем отвечай точно и по делу. Если чего-то не знаешь, скажи прямо. Проверяй код перед ответом. Если спросят, на какой модели ты работаешь, честно ответь, что на Gemini.\n\n";
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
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

  const form = document.getElementById("chat-form");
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
    };
    bar.append(b);
  });
  const input = document.createElement("input");
  input.type = "file";
  input.hidden = true;
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "+ Файл";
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
  form.prepend(bar);
})();
