<div align="center">

# Искра AI

**Личный ИИ-конструктор сайтов для браузера и Android**

Общайся с ИИ в чате — и сразу получай готовый адаптивный сайт с живым предпросмотром, редактором кода и экспортом в `index.html`.

[![Скачать APK](https://img.shields.io/badge/Android_APK-Скачать_v1.0.0-0F766E?style=for-the-badge&logo=android&logoColor=white)](https://github.com/danbobrov2013-prog/mini-ai-studio/releases/latest/download/iskra-ai.apk)
[![Открыть онлайн](https://img.shields.io/badge/Веб--версия-GitHub_Pages-18181B?style=for-the-badge&logo=githubpages&logoColor=white)](https://danbobrov2013-prog.github.io/mini-ai-studio/)

![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white)
![Размер APK](https://img.shields.io/badge/APK-~54_KB-0F766E?style=flat-square)
![Модель](https://img.shields.io/badge/Gemini-gemini--helium-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Стек](https://img.shields.io/badge/Стек-HTML%20%7C%20CSS%20%7C%20JS-E34F26?style=flat-square)

</div>

---

## Быстрый старт

| Способ | Как открыть |
| :--- | :--- |
| **Android (APK)** | Скачай [`iskra-ai.apk`](https://github.com/danbobrov2013-prog/mini-ai-studio/releases/latest/download/iskra-ai.apk) со страницы [Releases](https://github.com/danbobrov2013-prog/mini-ai-studio/releases/latest) и установи на телефон |
| **Онлайн в браузере** | Открой [danbobrov2013-prog.github.io/mini-ai-studio](https://danbobrov2013-prog.github.io/mini-ai-studio/) |
| **Локально на ПК** | Открой `index.html` в любом браузере (или запусти `python3 -m http.server 8080`) |

---

## Возможности

| Функция | Демо-режим (без ключа) | Gemini API (свой ключ) |
| :--- | :---: | :---: |
| Работает сразу без настройки и интернета | ✅ | — |
| 5 интерактивных шаблонов (кофейня, визитка, кликер, To-Do, лендинг) | ✅ | ✅ |
| Правки в чате (*«тёмная тема»*, *«цвет на зелёный»*, *«заголовок на ...»*) | ✅ | ✅ |
| Любые сайты, мини-игры, калькуляторы и свободный диалог | — | ✅ |
| Потоковый вывод ответов (`v1beta/interactions`) | — | ✅ |
| Живое превью (ПК / телефон) и ручное редактирование кода | ✅ | ✅ |
| Скачать `index.html`, скопировать или поделиться | ✅ | ✅ |
| Светлая и тёмная темы, своё имя ИИ и System Prompt | ✅ | ✅ |

---

## Установка APK на Android

1. Скачай файл **`iskra-ai.apk`** по кнопке выше или из раздела [Releases](https://github.com/danbobrov2013-prog/mini-ai-studio/releases/latest).
2. Нажми на скачанный файл в уведомлениях или папке **Загрузки**.
3. Если Android попросит, разреши установку приложений из этого источника (браузер / «Файлы»).
4. Нажми **Установить** и открой **Искра AI** — Демо-режим работает сразу, даже без интернета!

> В APK кнопка **«Скачать HTML»** открывает системный выбор папки на телефоне, **«Открыть»** вызывает меню «Поделиться», а строка состояния автоматически подстраивается под светлую или тёмную тему приложения.
>
> *Совет:* APK подписывается отладочным ключом при сборке в CI/скрипте — если Android предупредит об обновлении поверх старой версии, просто удали старую и поставь новую (либо укажи свой постоянный `KEYSTORE_PATH` в переменных окружения).

---

## Как подключить настоящий ИИ (Gemini API)

1. Создай API-ключ в [Google AI Studio](https://aistudio.google.com/apikey).
2. В **Искра AI** нажми **Настройки** (в правом верхнем углу).
3. Переключи режим на **Gemini API**.
4. Вставь ключ, выбери модель (рекомендуется **`gemini-helium`**) и нажми **Проверить ключ**.
5. Нажми **Сохранить**.

> **Безопасность:** ключ хранится **только локально** в `localStorage` твоего браузера или приложения. Никогда не добавляй его в код и не публикуй на GitHub.

---

## Сборка APK из исходников

Для локальной сборки не нужен даже Gradle — достаточно JDK 21 и Android SDK (`android-35` + `build-tools 35.0.0`):

```bash
chmod +x android/build-apk.sh
./android/build-apk.sh
```

Готовый подписанный файл появится по пути:

```text
android/build/iskra-ai.apk
```

---

## Структура проекта

```text
mini-ai-studio/
├── index.html                  # Разметка веб-студии и окна настроек
├── styles.css                  # Стили, светлая/тёмная темы и адаптив
├── templates.js                # Офлайн Демо-движок и 5 готовых шаблонов
├── app.js                      # Чат, превью, редактор, Gemini API и AndroidBridge
├── android/                    # Нативная Android WebView-оболочка (~54 KB APK)
│   ├── AndroidManifest.xml
│   ├── build-apk.sh            # Быстрая сборка через aapt2 + javac + d8 + apksigner
│   ├── res/                    # Адаптивная иконка, темы и ресурсы
│   └── src/com/iskra/studio/
│       └── MainActivity.java   # WebView, edge-to-edge, сохранение HTML, темы
├── .github/workflows/
│   ├── pages.yml               # Автодеплой веб-версии на GitHub Pages
│   └── build-apk.yml           # Автосборка и публикация Android APK
└── README.md
```

---

## Идеи для развития

- История версий сайта с откатом на предыдущий шаг.
- Экспорт сразу в несколько файлов (`index.html`, `style.css`, `script.js`).
- Свой сервер-прокси (например, Cloudflare Workers / Firebase Functions) для работы без ручного ввода ключа.
- Постоянный релизный keystore через GitHub Secrets для бесшовного обновления APK.
