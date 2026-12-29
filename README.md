<div align="center">

# QUANTUM AI

**AI-платформа от ZENX Technologies**

Личное AI-пространство для общения с моделью, работы с кодом и создания проектов на Android и в браузере.

![Android](https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white)
![Brand](https://img.shields.io/badge/Brand-ZENX%20Technologies-8B5CF6?style=flat-square)
![Status](https://img.shields.io/badge/Status-Development-orange?style=flat-square)

**YOUR AI. YOUR WORKSPACE.**

</div>

---

## О проекте

QUANTUM AI — самостоятельный продукт ZENX Technologies. Репозиторий ранее назывался Mini AI Studio / Искра AI; текущая задача — превратить существующий Android-проект в полноценную AI-платформу с локальным inference.

## Текущий статус — важно

Текущая основа проекта содержит веб-интерфейс и Android WebView-оболочку. В исходной версии был режим демо и подключение Gemini API по пользовательскому ключу.

**В текущей итерации добавлены менеджер загрузки GGUF-модели, JNI-фасад и C++-интеграция llama.cpp.** CI собирает нативный runtime для `arm64-v8a` и упаковывает его в APK. Рабочая генерация должна считаться подтверждённой только после успешной сборки и проверки на реальном Android-устройстве. ZENX-1 также ещё предстоит обучить.

## Целевая архитектура

- Android APK: Kotlin/Java оболочка и интерфейс.
- Local inference: llama.cpp через Android NDK/JNI.
- Model format: GGUF.
- Base model: открытая модель с лицензией, разрешающей выбранное использование.
- ZENX-1: собственный LoRA/QLoRA адаптер, обученный на подготовленном датасете.
- Model storage: базовые веса хранятся отдельно от APK в приватной папке приложения `files/models/base/`; переживают обновление APK.
- Model updates: обновление приложения не удаляет загруженную модель; адаптеры и manifest обновляются независимо.
- Model downloader: реализованы HTTPS-загрузка, продолжение `.part`-файла через HTTP Range, проверка размера и SHA-256, атомарное сохранение.
- Chat history: локальное хранение на устройстве.

## План разработки

1. Ребрендинг существующего приложения в QUANTUM AI.
2. Подключение локального движка llama.cpp/JNI и проверка реальной генерации. (интеграция добавлена, требуется проверка CI и устройства)
3. Однократная загрузка GGUF-модели с проверкой SHA-256 и возобновлением загрузки. (реализовано)
4. Постоянное хранение модели вне каталога APK и миграция настроек/истории.
5. Подготовка собственного датасета и обучение ZENX-1 через LoRA/QLoRA.
6. Загрузка адаптеров отдельно от базовой модели.
7. Тестирование офлайн-режима и выпуск APK.

## Сборка Android APK

Для сборки используется:

```bash
chmod +x android/build-apk.sh
./android/build-apk.sh
```

Готовый файл: `android/build/quantum-ai.apk`.

## Структура текущего проекта

```text
mini-ai-studio/
├── index.html
├── styles.css
├── templates.js
├── app.js
├── nova.js
├── nova.css
├── android/
│   ├── AndroidManifest.xml
│   ├── build-apk.sh
│   ├── res/
│   └── src/com/iskra/studio/MainActivity.java
└── .github/workflows/
    ├── pages.yml
    └── build-apk.yml
```

## Принцип обновления модели

- APK и модель — отдельные компоненты.
- Повторная установка/обновление APK не должна повторно скачивать базовые веса.
- Каждая модель описывается manifest-файлом с версией, URL, размером, SHA-256 и совместимостью.
- Новые LoRA-адаптеры загружаются отдельно; базовая модель остаётся на устройстве.
- Новая базовая модель требует отдельной загрузки — изменение базовых весов нельзя получить без передачи новых данных.

## Бренд

**QUANTUM AI**  
ZENX Technologies  
Black / violet neon visual identity.

