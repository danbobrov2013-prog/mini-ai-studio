/* ============================================================
   templates.js — офлайн Демо-движок «Искра AI»
   Работает сразу без API-ключа:
   1. Распознаёт тип сайта по запросу и генерирует готовый HTML.
   2. Умеет менять цвета, тему и заголовок уже созданного сайта.
   3. Отвечает на простые вопросы новичка в чате.
   ============================================================ */

(function () {
  "use strict";

  // Палитры, которые пользователь может попросить применить к сайту
  const COLOR_MAP = [
    { match: /син|голуб|небес|blue|ocean/i, accent: "#2563eb", hover: "#1d4ed8", soft: "rgba(37, 99, 235, 0.12)", name: "синий" },
    { match: /зел[её]н|изумруд|мята|green|emerald/i, accent: "#16a34a", hover: "#15803d", soft: "rgba(22, 163, 74, 0.12)", name: "зелёный" },
    { match: /красн|алый|рубин|red|coral/i, accent: "#dc2626", hover: "#b91c1c", soft: "rgba(220, 38, 38, 0.12)", name: "красный" },
    { match: /оранж|янтар|персик|orange|amber/i, accent: "#ea580c", hover: "#c2410c", soft: "rgba(234, 88, 12, 0.12)", name: "оранжевый" },
    { match: /розов|малин|pink|rose/i, accent: "#db2777", hover: "#be185d", soft: "rgba(219, 39, 119, 0.12)", name: "розовый" },
    { match: /бирюз|тиал|teal|aqua/i, accent: "#0d9488", hover: "#0f766e", soft: "rgba(13, 148, 136, 0.12)", name: "бирюзовый" },
    { match: /фиолет|лаван|сирен|purple|violet/i, accent: "#7c3aed", hover: "#6d28d9", soft: "rgba(124, 58, 237, 0.12)", name: "фиолетовый" },
    { match: /ж[её]лт|золот|yellow|gold/i, accent: "#ca8a04", hover: "#a16207", soft: "rgba(202, 138, 4, 0.14)", name: "золотистый" },
  ];

  // Безопасная подстановка пользовательского текста в HTML
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Шаблон 1: Лендинг кофейни
  function buildCoffeeShopHtml() {
    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Зерно — уютная кофейня</title>
  <style>
    :root {
      --bg: #f8f4ee;
      --surface: #ffffff;
      --text: #221c17;
      --muted: #6c5f53;
      --border: #e5ddd2;
      --accent: #9a5223;
      --accent-hover: #7d4019;
      --accent-soft: rgba(154, 82, 35, 0.12);
    }
    html:has(body.dark) { color-scheme: dark; }
    body.dark {
      color-scheme: dark;
      --bg: #171411;
      --surface: #221d18;
      --text: #f3ede6;
      --muted: #b0a396;
      --border: #332b24;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
      transition: background 0.25s, color 0.25s;
    }
    .container { max-width: 980px; margin: 0 auto; padding: 0 20px; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 0;
    }
    .logo { font-weight: 800; font-size: 20px; letter-spacing: -0.02em; }
    .cart-btn {
      background: var(--accent);
      color: #fff;
      border: none;
      padding: 9px 16px;
      border-radius: 999px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .cart-btn:hover { background: var(--accent-hover); }
    .hero {
      padding: 56px 0 42px;
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 32px;
      align-items: center;
    }
    .hero h1 {
      font-size: clamp(32px, 5vw, 50px);
      line-height: 1.08;
      letter-spacing: -0.03em;
      margin-bottom: 14px;
    }
    .hero p { color: var(--muted); font-size: 16px; margin-bottom: 24px; max-width: 480px; }
    .hero-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 26px;
      box-shadow: 0 12px 32px rgba(34, 28, 23, 0.08);
    }
    .hero-stat { font-size: 36px; font-weight: 800; color: var(--accent); }
    .hero-stat-label { color: var(--muted); font-size: 13px; margin-bottom: 16px; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 24px; }
    .filter-btn {
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-weight: 500;
      cursor: pointer;
    }
    .filter-btn.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    .menu-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 16px;
      padding-bottom: 56px;
    }
    .item {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }
    .item h3 { font-size: 16px; margin-bottom: 4px; }
    .item p { color: var(--muted); font-size: 13px; }
    .item-bottom { display: flex; justify-content: space-between; align-items: center; }
    .price { font-weight: 700; font-size: 15px; }
    .add-btn {
      background: var(--accent-soft);
      color: var(--accent);
      border: none;
      padding: 7px 13px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
    }
    .add-btn:hover { background: var(--accent); color: #fff; }
    .toast {
      position: fixed; bottom: 20px; right: 20px;
      background: var(--text); color: var(--bg);
      padding: 12px 18px; border-radius: 10px;
      font-size: 13px; font-weight: 500;
      opacity: 0; transform: translateY(10px);
      transition: all 0.2s; pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    footer {
      border-top: 1px solid var(--border);
      padding: 24px 0 40px;
      color: var(--muted);
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    @media (max-width: 720px) {
      .hero { grid-template-columns: 1fr; padding-top: 28px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="logo">Зерно.</div>
      <button class="cart-btn" id="cart-btn">Заказ: 0 (0 ₽)</button>
    </header>

    <section class="hero">
      <div>
        <h1>Свежая обжарка и тёплая атмосфера каждый день</h1>
        <p>Варим спешелти-кофе на фермерском молоке и печём круассаны прямо перед открытием. Заходи погреться или закажи с собой.</p>
        <button class="cart-btn" onclick="document.getElementById('menu').scrollIntoView({behavior:'smooth'})">Смотреть меню</button>
      </div>
      <div class="hero-card">
        <div class="hero-stat">08:00–22:00</div>
        <div class="hero-stat-label">Открыты ежедневно без выходных</div>
        <p style="font-size:14px; color:var(--muted);">ул. Центральная, 14 — пять минут пешком от парка. Есть тихие столики с розетками для работы.</p>
      </div>
    </section>

    <section id="menu">
      <h2 style="font-size:24px; letter-spacing:-0.02em;">Меню</h2>
      <div class="filters">
        <button class="filter-btn active" data-cat="all">Всё</button>
        <button class="filter-btn" data-cat="coffee">Кофе</button>
        <button class="filter-btn" data-cat="cold">Холодное</button>
        <button class="filter-btn" data-cat="bakery">Выпечка</button>
      </div>
      <div class="menu-grid" id="menu-grid"></div>
    </section>

    <footer>
      <span>© 2026 Кофейня «Зерно»</span>
      <span>Создано в Искра AI</span>
    </footer>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const MENU = [
      { id: 1, name: "Капучино", cat: "coffee", desc: "Двойной эспрессо и бархатная молочная пена", price: 260 },
      { id: 2, name: "Флэт уайт", cat: "coffee", desc: "Насыщенный кофейный вкус с тонким слоем молока", price: 290 },
      { id: 3, name: "Фильтр-кофе", cat: "coffee", desc: "Эфиопия с нотами бергамота и спелого персика", price: 220 },
      { id: 4, name: "Айс-латте", cat: "cold", desc: "Прохладный эспрессо со льдом и мягким молоком", price: 300 },
      { id: 5, name: "Эспрессо-тоник", cat: "cold", desc: "Бодрящий цитрусовый микс с розмарином", price: 320 },
      { id: 6, name: "Круассан", cat: "bakery", desc: "Слоёное тесто на сливочном масле, хрустящая корочка", price: 190 },
      { id: 7, name: "Морковный торт", cat: "bakery", desc: "Пряный бисквит, грецкий орех и крем-чиз", price: 340 },
      { id: 8, name: "Раф ванильный", cat: "coffee", desc: "Нежные сливки и натуральный стручок ванили", price: 330 },
    ];

    let cartCount = 0;
    let cartSum = 0;
    let activeCat = "all";

    const grid = document.getElementById("menu-grid");
    const cartBtn = document.getElementById("cart-btn");
    const toast = document.getElementById("toast");

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add("show");
      clearTimeout(window._t);
      window._t = setTimeout(() => toast.classList.remove("show"), 1800);
    }

    function renderMenu() {
      const items = activeCat === "all" ? MENU : MENU.filter(i => i.cat === activeCat);
      grid.innerHTML = items.map(item => \`
        <article class="item">
          <div>
            <h3>\${item.name}</h3>
            <p>\${item.desc}</p>
          </div>
          <div class="item-bottom">
            <span class="price">\${item.price} ₽</span>
            <button class="add-btn" onclick="addToCart(\${item.id})">Добавить</button>
          </div>
        </article>
      \`).join("");
    }

    window.addToCart = function(id) {
      const item = MENU.find(i => i.id === id);
      if (!item) return;
      cartCount++;
      cartSum += item.price;
      cartBtn.textContent = \`Заказ: \${cartCount} (\${cartSum} ₽)\`;
      showToast(\`Добавлено: \${item.name}\`);
    };

    document.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCat = btn.dataset.cat;
        renderMenu();
      });
    });

    cartBtn.addEventListener("click", () => {
      if (cartCount === 0) showToast("Корзина пока пуста");
      else {
        showToast(\`Заказ оформлен: \${cartCount} поз. на \${cartSum} ₽\`);
        cartCount = 0; cartSum = 0;
        cartBtn.textContent = "Заказ: 0 (0 ₽)";
      }
    });

    renderMenu();
  </script>
</body>
</html>`;
  }

  // Шаблон 2: Визитка / Портфолио разработчика
  function buildPortfolioHtml() {
    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Алекс Морозов — веб-разработчик</title>
  <style>
    :root {
      --bg: #f5f5f4;
      --surface: #ffffff;
      --text: #18181b;
      --muted: #52525b;
      --border: #e4e4e7;
      --accent: #0f766e;
      --accent-hover: #0d625b;
      --accent-soft: rgba(15, 118, 110, 0.12);
    }
    html:has(body.dark) { color-scheme: dark; }
    body.dark {
      color-scheme: dark;
      --bg: #121316;
      --surface: #1b1d22;
      --text: #f4f4f5;
      --muted: #a1a1aa;
      --border: #2a2d35;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      transition: background 0.25s, color 0.25s;
    }
    .wrap { max-width: 820px; margin: 0 auto; padding: 48px 20px 64px; }
    .hero { margin-bottom: 48px; }
    .tag {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 6px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 14px;
    }
    h1 {
      font-size: clamp(32px, 5vw, 48px);
      letter-spacing: -0.03em;
      line-height: 1.1;
      margin-bottom: 14px;
    }
    .lead { font-size: 17px; color: var(--muted); max-width: 600px; margin-bottom: 24px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .btn {
      padding: 10px 18px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-weight: 600;
      font-size: 14px;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    section { margin-bottom: 44px; }
    h2 { font-size: 20px; letter-spacing: -0.02em; margin-bottom: 16px; }
    .skills { display: flex; flex-wrap: wrap; gap: 8px; }
    .skill {
      padding: 6px 12px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
    }
    .projects {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      transition: transform 0.15s, border-color 0.15s;
    }
    .card:hover { transform: translateY(-2px); border-color: var(--accent); }
    .card h3 { font-size: 16px; margin-bottom: 6px; }
    .card p { font-size: 13.5px; color: var(--muted); margin-bottom: 12px; }
    .card small { font-size: 12px; color: var(--accent); font-weight: 600; }
    form {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      display: grid;
      gap: 12px;
    }
    input, textarea {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--bg);
      color: var(--text);
      font: inherit;
    }
    .form-msg { font-size: 13px; color: var(--accent); font-weight: 600; min-height: 18px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <span class="tag">Открыт к новым проектам</span>
      <h1>Привет, я Алекс — делаю быстрые сайты и мини-приложения</h1>
      <p class="lead">Помогаю стартапам и творческим проектам запускать понятные, адаптивные интерфейсы на HTML, CSS, JavaScript и React.</p>
      <div class="actions">
        <a class="btn btn-primary" href="#contact">Написать мне</a>
        <a class="btn" href="#projects">Мои проекты</a>
      </div>
    </div>

    <section>
      <h2>Навыки</h2>
      <div class="skills">
        <span class="skill">HTML5</span>
        <span class="skill">CSS3 / Grid</span>
        <span class="skill">JavaScript</span>
        <span class="skill">TypeScript</span>
        <span class="skill">Git &amp; GitHub</span>
        <span class="skill">UI/UX</span>
      </div>
    </section>

    <section id="projects">
      <h2>Избранные проекты</h2>
      <div class="projects">
        <article class="card">
          <h3>Таймер фокуса</h3>
          <p>Минималистичный Pomodoro-таймер с журналом сессий и звуковыми сигналами.</p>
          <small>HTML · CSS · JS</small>
        </article>
        <article class="card">
          <h3>Каталог книг</h3>
          <p>Личная полка с поиском, тегами и экспортом заметок в Markdown.</p>
          <small>TypeScript · LocalStorage</small>
        </article>
        <article class="card">
          <h3>Генератор палитр</h3>
          <p>Подбор гармоничных цветов для интерфейса с проверкой контраста.</p>
          <small>Canvas · JS</small>
        </article>
      </div>
    </section>

    <section id="contact">
      <h2>Связаться</h2>
      <form id="contact-form">
        <input type="text" placeholder="Твоё имя" required />
        <input type="email" placeholder="Email или Telegram" required />
        <textarea rows="3" placeholder="Расскажи в двух словах о задаче..." required></textarea>
        <button class="btn btn-primary" type="submit">Отправить сообщение</button>
        <div class="form-msg" id="form-msg"></div>
      </form>
    </section>
  </div>

  <script>
    document.getElementById("contact-form").addEventListener("submit", (e) => {
      e.preventDefault();
      document.getElementById("form-msg").textContent = "Спасибо! Сообщение отправлено (демо-форма).";
      e.target.reset();
    });
  </script>
</body>
</html>`;
  }

  // Шаблон 3: Мини-игра кликер
  function buildClickerGameHtml() {
    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Космо-кликер — мини-игра</title>
  <style>
    :root {
      --bg: #f4f3ef;
      --surface: #ffffff;
      --text: #18181b;
      --muted: #64748b;
      --border: #e2e0d8;
      --accent: #0f766e;
      --accent-hover: #0d625b;
      --accent-soft: rgba(15, 118, 110, 0.14);
    }
    html:has(body.dark) { color-scheme: dark; }
    body.dark {
      color-scheme: dark;
      --bg: #111317;
      --surface: #1a1d24;
      --text: #f4f4f5;
      --muted: #94a3b8;
      --border: #2a2f3a;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      user-select: none;
    }
    .game {
      width: 100%;
      max-width: 680px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 28px;
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 24px;
    }
    h1 { font-size: 22px; letter-spacing: -0.02em; }
    .sub { color: var(--muted); font-size: 13px; }
    .score-box { text-align: center; margin: 14px 0 24px; }
    .score { font-size: clamp(42px, 8vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .rate { color: var(--muted); font-size: 13px; margin-top: 6px; }
    .tap-btn {
      width: 170px;
      height: 170px;
      margin: 0 auto 28px;
      border-radius: 50%;
      border: none;
      background: var(--accent);
      color: #fff;
      font-size: 20px;
      font-weight: 800;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      cursor: pointer;
      box-shadow: 0 12px 24px var(--accent-soft);
      transition: transform 0.08s ease, background 0.15s ease;
    }
    .tap-btn:hover { background: var(--accent-hover); }
    .tap-btn:active { transform: scale(0.93); }
    .tap-btn small { font-size: 12px; font-weight: 500; opacity: 0.9; }
    .shop { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .upgrade {
      text-align: left;
      padding: 13px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      cursor: pointer;
      transition: border-color 0.15s;
    }
    .upgrade:hover:not(:disabled) { border-color: var(--accent); }
    .upgrade:disabled { opacity: 0.5; cursor: not-allowed; }
    .upgrade strong { display: block; font-size: 14px; }
    .upgrade span { display: block; font-size: 12px; color: var(--muted); margin: 2px 0 6px; }
    .upgrade b { font-size: 12.5px; color: var(--accent); }
    .reset-btn {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      padding: 6px 11px;
      border-radius: 8px;
      font-size: 12px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="game">
    <div class="top">
      <div>
        <h1>Энерго-кликер</h1>
        <div class="sub">Рекорд сохраняется автоматически: <strong id="best">0</strong></div>
      </div>
      <button class="reset-btn" id="reset-btn">Сбросить</button>
    </div>

    <div class="score-box">
      <div class="score" id="score">0</div>
      <div class="rate" id="rate">+1 за клик · 0 в сек</div>
    </div>

    <button class="tap-btn" id="tap-btn">
      <span>КЛИК!</span>
      <small id="tap-power">+1 энергии</small>
    </button>

    <div class="shop">
      <button class="upgrade" id="buy-click">
        <strong>Двойной импульс</strong>
        <span>+1 к силе каждого клика</span>
        <b id="cost-click">Цена: 15</b>
      </button>
      <button class="upgrade" id="buy-auto">
        <strong>Мини-генератор</strong>
        <span>+1 энергия каждую секунду</span>
        <b id="cost-auto">Цена: 35</b>
      </button>
      <button class="upgrade" id="buy-reactor">
        <strong>Солнечный блок</strong>
        <span>+5 энергии каждую секунду</span>
        <b id="cost-reactor">Цена: 120</b>
      </button>
    </div>
  </div>

  <script>
    const KEY = "iskra_clicker_save_v1";
    let state = { score: 0, best: 0, power: 1, auto: 0, costClick: 15, costAuto: 35, costReactor: 120 };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved) state = { ...state, ...saved };
    } catch {}

    const el = (id) => document.getElementById(id);

    function save() {
      if (state.score > state.best) state.best = state.score;
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    }

    function render() {
      el("score").textContent = Math.floor(state.score);
      el("best").textContent = Math.floor(state.best);
      el("rate").textContent = \`+\${state.power} за клик · \${state.auto} в сек\`;
      el("tap-power").textContent = \`+\${state.power} энергии\`;
      el("cost-click").textContent = \`Цена: \${state.costClick}\`;
      el("cost-auto").textContent = \`Цена: \${state.costAuto}\`;
      el("cost-reactor").textContent = \`Цена: \${state.costReactor}\`;
      el("buy-click").disabled = state.score < state.costClick;
      el("buy-auto").disabled = state.score < state.costAuto;
      el("buy-reactor").disabled = state.score < state.costReactor;
    }

    el("tap-btn").addEventListener("click", () => {
      state.score += state.power;
      save(); render();
    });

    el("buy-click").addEventListener("click", () => {
      if (state.score < state.costClick) return;
      state.score -= state.costClick;
      state.power += 1;
      state.costClick = Math.round(state.costClick * 1.65);
      save(); render();
    });

    el("buy-auto").addEventListener("click", () => {
      if (state.score < state.costAuto) return;
      state.score -= state.costAuto;
      state.auto += 1;
      state.costAuto = Math.round(state.costAuto * 1.6);
      save(); render();
    });

    el("buy-reactor").addEventListener("click", () => {
      if (state.score < state.costReactor) return;
      state.score -= state.costReactor;
      state.auto += 5;
      state.costReactor = Math.round(state.costReactor * 1.7);
      save(); render();
    });

    el("reset-btn").addEventListener("click", () => {
      state = { score: 0, best: state.best, power: 1, auto: 0, costClick: 15, costAuto: 35, costReactor: 120 };
      save(); render();
    });

    setInterval(() => {
      if (state.auto > 0) {
        state.score += state.auto;
        save(); render();
      }
    }, 1000);

    render();
  </script>
</body>
</html>`;
  }

  // Шаблон 4: Список задач (To-Do)
  function buildTodoHtml() {
    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Мои задачи — To-Do список</title>
  <style>
    :root {
      --bg: #f4f3ef;
      --surface: #ffffff;
      --text: #18181b;
      --muted: #64748b;
      --border: #e2e0d8;
      --accent: #0f766e;
      --accent-hover: #0d625b;
      --danger: #dc2626;
    }
    html:has(body.dark) { color-scheme: dark; }
    body.dark {
      color-scheme: dark;
      --bg: #121316;
      --surface: #1b1d22;
      --text: #f4f4f5;
      --muted: #94a3b8;
      --border: #2a2d35;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      padding: 40px 16px;
    }
    .card {
      max-width: 540px;
      margin: 0 auto;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 24px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.07);
    }
    h1 { font-size: 24px; letter-spacing: -0.02em; margin-bottom: 4px; }
    .sub { font-size: 13px; color: var(--muted); margin-bottom: 18px; }
    form { display: flex; gap: 8px; margin-bottom: 16px; }
    input[type="text"] {
      flex: 1;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--bg);
      color: var(--text);
      font: inherit;
    }
    .add-btn {
      padding: 10px 16px;
      border: none;
      border-radius: 10px;
      background: var(--accent);
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    .add-btn:hover { background: var(--accent-hover); }
    .filters { display: flex; gap: 6px; margin-bottom: 14px; }
    .f-btn {
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .f-btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    ul { list-style: none; display: grid; gap: 8px; }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--bg);
    }
    li input[type="checkbox"] { width: 17px; height: 17px; accent-color: var(--accent); cursor: pointer; }
    li span { flex: 1; font-size: 14px; }
    li.done span { text-decoration: line-through; color: var(--muted); }
    .del {
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 16px;
      cursor: pointer;
      padding: 0 4px;
    }
    .del:hover { color: var(--danger); }
    .empty { text-align: center; padding: 24px 0; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Мои задачи</h1>
    <div class="sub" id="counter">Осталось: 0</div>

    <form id="form">
      <input id="input" type="text" placeholder="Что нужно сделать?" required />
      <button class="add-btn" type="submit">Добавить</button>
    </form>

    <div class="filters">
      <button class="f-btn active" data-f="all">Все</button>
      <button class="f-btn" data-f="active">Активные</button>
      <button class="f-btn" data-f="done">Готовые</button>
    </div>

    <ul id="list"></ul>
  </div>

  <script>
    const KEY = "iskra_todo_v1";
    let filter = "all";
    let tasks = [
      { id: 1, text: "Создать первый сайт в Искра AI", done: true },
      { id: 2, text: "Попробовать поменять цвет в чате", done: false },
      { id: 3, text: "Скачать index.html и выложить на GitHub", done: false },
    ];
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (Array.isArray(saved)) tasks = saved;
    } catch {}

    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch {} };

    function render() {
      const list = document.getElementById("list");
      const activeCount = tasks.filter(t => !t.done).length;
      document.getElementById("counter").textContent = \`Осталось активных: \${activeCount}\`;

      const shown = tasks.filter(t => filter === "all" ? true : filter === "done" ? t.done : !t.done);
      if (!shown.length) {
        list.innerHTML = '<div class="empty">Список пока пуст</div>';
        return;
      }

      list.innerHTML = shown.map(t => \`
        <li class="\${t.done ? "done" : ""}">
          <input type="checkbox" \${t.done ? "checked" : ""} onchange="toggleTask(\${t.id})" />
          <span></span>
          <button class="del" onclick="deleteTask(\${t.id})" title="Удалить">×</button>
        </li>
      \`).join("");

      list.querySelectorAll("li span").forEach((span, idx) => {
        span.textContent = shown[idx].text;
      });
    }

    window.toggleTask = (id) => {
      tasks = tasks.map(t => t.id === id ? { ...t, done: !t.done } : t);
      save(); render();
    };
    window.deleteTask = (id) => {
      tasks = tasks.filter(t => t.id !== id);
      save(); render();
    };

    document.getElementById("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("input");
      const text = input.value.trim();
      if (!text) return;
      tasks.unshift({ id: Date.now(), text, done: false });
      input.value = "";
      save(); render();
    });

    document.querySelectorAll(".f-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".f-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        filter = btn.dataset.f;
        render();
      });
    });

    render();
  </script>
</body>
</html>`;
  }

  // Шаблон 5: Универсальный лендинг по теме из запроса
  function buildCustomLandingHtml(prompt) {
    const cleaned = prompt
      .replace(/сделай|создай|напиши|сгенерируй|сайт|лендинг|страницу|для|про|пожалуйста|мне|красивый|простой|лёгкий|легкий|уютный|современный/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const topic = cleaned.length > 2 ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Новый проект";
    const safeTopic = escapeHtml(topic);

    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTopic}</title>
  <style>
    :root {
      --bg: #f5f4f0;
      --surface: #ffffff;
      --text: #18181b;
      --muted: #52525b;
      --border: #e3e1da;
      --accent: #0f766e;
      --accent-hover: #0d625b;
      --accent-soft: rgba(15, 118, 110, 0.12);
    }
    html:has(body.dark) { color-scheme: dark; }
    body.dark {
      color-scheme: dark;
      --bg: #121316;
      --surface: #1b1d22;
      --text: #f4f4f5;
      --muted: #a1a1aa;
      --border: #2a2d35;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
    }
    .container { max-width: 960px; margin: 0 auto; padding: 0 20px; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 0;
    }
    .logo { font-weight: 800; font-size: 18px; letter-spacing: -0.02em; }
    nav a { color: var(--muted); text-decoration: none; margin-left: 18px; font-size: 14px; font-weight: 500; }
    nav a:hover { color: var(--text); }
    .hero { padding: 64px 0 48px; max-width: 680px; }
    h1 { font-size: clamp(34px, 5vw, 52px); line-height: 1.08; letter-spacing: -0.03em; margin-bottom: 16px; }
    .hero p { font-size: 17px; color: var(--muted); margin-bottom: 26px; }
    .btn {
      display: inline-block;
      padding: 12px 22px;
      border-radius: 10px;
      border: none;
      background: var(--accent);
      color: #fff;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    .btn:hover { background: var(--accent-hover); }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 16px;
      padding: 16px 0 56px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 22px;
    }
    .card h3 { font-size: 16px; margin-bottom: 6px; }
    .card p { font-size: 14px; color: var(--muted); }
    .cta {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 32px;
      margin-bottom: 56px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }
    .note { font-size: 13px; color: var(--accent); font-weight: 600; margin-top: 8px; min-height: 18px; }
    footer { padding: 24px 0 40px; border-top: 1px solid var(--border); color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="logo">${safeTopic}</div>
      <nav>
        <a href="#features">Возможности</a>
        <a href="#cta">Начать</a>
      </nav>
    </header>

    <section class="hero">
      <h1>${safeTopic} — просто, удобно и со вкусом</h1>
      <p>Готовый стартовый лендинг по твоему описанию. В демо-режиме можно попросить поменять цвет или включить тёмную тему, а с Gemini API — полностью переписать структуру и добавить любые функции.</p>
      <button class="btn" onclick="document.getElementById('cta').scrollIntoView({behavior:'smooth'})">Оставить заявку</button>
    </section>

    <section class="grid" id="features">
      <article class="card">
        <h3>Адаптивный дизайн</h3>
        <p>Страница аккуратно перестраивается на компьютерах, планшетах и смартфонах.</p>
      </article>
      <article class="card">
        <h3>Чистый код</h3>
        <p>Всё собрано в одном понятном файле index.html без лишних зависимостей.</p>
      </article>
      <article class="card">
        <h3>Готов к публикации</h3>
        <p>Скачай файл и выложи его на GitHub Pages за пару минут.</p>
      </article>
    </section>

    <section class="cta" id="cta">
      <div>
        <h2 style="font-size:22px; letter-spacing:-0.02em;">Хочешь попробовать?</h2>
        <p style="color:var(--muted); font-size:14px;">Нажми кнопку, чтобы проверить интерактивное действие.</p>
        <div class="note" id="note"></div>
      </div>
      <button class="btn" onclick="document.getElementById('note').textContent='Отлично! Кнопка работает — заявка зафиксирована.'">Попробовать</button>
    </section>

    <footer>© 2026 ${safeTopic} · Сделано в Искра AI</footer>
  </div>
</body>
</html>`;
  }

  // Правка уже существующего HTML в демо-режиме
  function tryEditExistingHtml(prompt, currentHtml) {
    if (!currentHtml) return null;

    const changes = [];
    let html = currentHtml;

    // 1. Тёмная / светлая тема
    if (/т[её]мн(ую|ая|ой|ые)\s*тем|dark\s*mode|сделай\s+т[её]мн/i.test(prompt)) {
      if (!/class="[^"]*dark/.test(html)) {
        html = html.replace(/<body([^>]*)>/i, (m, attrs) => {
          if (/class=/.test(attrs)) return m.replace(/class="([^"]*)"/, 'class="$1 dark"');
          return `<body${attrs} class="dark">`;
        });
      }
      changes.push("включил тёмную тему");
    } else if (/светл(ую|ая|ой)\s*тем|light\s*mode|сделай\s+светл/i.test(prompt)) {
      html = html.replace(/<body([^>]*)>/i, (m) =>
        m.replace(/\sclass="dark"/i, "").replace(/class="([^"]*)\bdark\b([^"]*)"/i, (_, a, b) => {
          const rest = `${a} ${b}`.trim().replace(/\s+/g, " ");
          return rest ? `class="${rest}"` : "";
        })
      );
      changes.push("вернул светлую тему");
    }

    // 2. Смена акцентного цвета
    const wantsColor = /цвет|покрас|перекрас|акцент|сделай\s+[а-яё]+|color/i.test(prompt);
    if (wantsColor) {
      const color = COLOR_MAP.find((c) => c.match.test(prompt));
      if (color) {
        html = html
          .replace(/--accent:\s*[^;]+;/g, `--accent: ${color.accent};`)
          .replace(/--accent-hover:\s*[^;]+;/g, `--accent-hover: ${color.hover};`)
          .replace(/--accent-soft:\s*[^;]+;/g, `--accent-soft: ${color.soft};`);
        changes.push(`сменил акцентный цвет на **${color.name}**`);
      }
    }

    // 3. Смена заголовка h1 («заголовок на ...»)
    const headingMatch = prompt.match(/заголов(?:ок|ке)\s+(?:на\s+)?["«]?([^"»\n]{3,80})["»]?/i);
    if (headingMatch) {
      const nextHeading = escapeHtml(headingMatch[1].trim());
      if (/<h1[^>]*>[\s\S]*?<\/h1>/i.test(html)) {
        html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${nextHeading}</h1>`);
        changes.push(`обновил заголовок на «${headingMatch[1].trim()}»`);
      }
    }

    if (!changes.length) return null;

    return {
      html,
      reply: `Готово! В демо-режиме я ${changes.join(" и ")}. Проверь результат справа — или подключи Gemini API в настройках для более глубоких правок.`,
    };
  }

  // Главная функция Демо-движка
  function runDemoAI(prompt, currentHtml, aiName) {
    const p = prompt.trim();

    // Сначала проверяем, не просит ли пользователь отредактировать текущий сайт
    const editResult = tryEditExistingHtml(p, currentHtml);
    if (editResult) return editResult;

    // Простой разговорный режим
    if (/^(привет|здравствуй|хай|hello|hi|добрый\s)/i.test(p) && p.length < 40) {
      return {
        html: null,
        reply: `Привет! Я **${aiName}**. Сейчас работаю в **Демо-режиме** без API-ключа.\n\nНапиши, какой сайт тебе нужен — например:\n- «Сделай лендинг для кофейни»\n- «Создай визитку программиста»\n- «Сделай мини-игру кликер»\n- «Сделай список задач»\n\nА потом можешь написать: «сделай тёмную тему» или «поменяй цвет на синий»!`,
      };
    }

    if (/что\s+ты\s+умеешь|помощь|help|возможности/i.test(p)) {
      return {
        html: null,
        reply: `В **Демо-режиме** я умею создавать 5 типов интерактивных сайтов (кофейня, визитка, игра-кликер, список задач и универсальный лендинг), а также менять их **тему**, **цвет** и **заголовок**.\n\nЕсли хочешь, чтобы я писал **любые сайты, игры и отвечал на любые вопросы**, открой **Настройки** (кнопка справа сверху), переключись на **Gemini API** и вставь свой ключ из Google AI Studio.`,
      };
    }

    if (/как\s+подключить|api\s*ключ|gemini/i.test(p)) {
      return {
        html: null,
        reply: `Подключить настоящий Gemini API просто:\n- Открой **Google AI Studio** и создай бесплатный API-ключ\n- Нажми **Настройки** в правом верхнем углу\n- Выбери **Gemini API**, вставь ключ и нажми **Проверить ключ**\n\nКлюч сохранится **только в твоём браузере** — в репозиторий на GitHub он не попадает.`,
      };
    }

    // Генерация сайта по ключевым словам
    if (/кофе|кафе|пекарн|ресторан|coffee|menu|меню/i.test(p)) {
      return {
        html: buildCoffeeShopHtml(),
        reply: "Собрал лендинг для кофейни с фильтром по категориям и рабочей корзиной! Попробуй покликать меню справа или напиши: «поменяй цвет на зелёный» / «сделай тёмную тему».",
      };
    }

    if (/визитк|портфолио|резюме|программист|portfolio/i.test(p)) {
      return {
        html: buildPortfolioHtml(),
        reply: "Готова минималистичная визитка разработчика с навыками, карточками проектов и демо-формой связи. Можешь поправить код вручную во вкладке **Код**.",
      };
    }

    if (/игр|кликер|clicker|game/i.test(p)) {
      return {
        html: buildClickerGameHtml(),
        reply: "Создал мини-игру «Энерго-кликер» с улучшениями, автодоходом и сохранением рекорда в браузере! Нажимай круглую кнопку справа.",
      };
    }

    if (/задач|todo|to-do|список|дела|трекер/i.test(p)) {
      return {
        html: buildTodoHtml(),
        reply: "Сделал список задач (To-Do) с фильтрами и автосохранением в браузере. Можно добавлять, отмечать и удалять задачи.",
      };
    }

    if (/сделай|создай|напиши|сайт|лендинг|страниц|магазин|блог|форму|калькулятор/i.test(p)) {
      return {
        html: buildCustomLandingHtml(p),
        reply: "Сгенерировал стартовый адаптивный лендинг по твоей идее. В демо-режиме я использую базовый шаблон, но ты уже можешь менять его цвет, тему и заголовок («заголовок на ...»). Для полной свободы подключи **Gemini API** в настройках!",
      };
    }

    return {
      html: null,
      reply: `Я сейчас в **Демо-режиме**, поэтому отвечаю по простым сценариям. Попробуй попросить меня сделать сайт, например: «сделай лендинг для кофейни» или «сделай мини-игру кликер» — либо подключи **Gemini API** в настройках, чтобы я отвечал на любые вопросы.`,
    };
  }

  window.DemoAI = { runDemoAI };
})();
