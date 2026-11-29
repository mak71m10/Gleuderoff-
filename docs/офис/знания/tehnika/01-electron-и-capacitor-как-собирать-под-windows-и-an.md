# Electron и Capacitor: как собирать под Windows и Android без сюрпризов

## Суть

1. Electron запускает React-интерфейс в своём Chromium, а системные операции выполняет через `main` и `preload`. Capacitor показывает веб-сборку в Android WebView. Общий интерфейс проверяй в обеих средах, особенно там, где он обращается к файлам и хранилищу.
2. На Windows `npm run dist` запускает `electron-vite build`, затем `electron-builder --win`. По `electron-builder.yml` код из `out/` упаковывается в ASAR, а мир кладётся рядом с архивом в `resources/default-world` установленного приложения. Установщик NSIS называется `release/Gleuderoff-Setup-<версия>.exe`. Перед распространением проверь его архитектуру и подпись.
3. На Android `npm run android` запускает `build:web`, затем `cap sync android` и `gradlew.bat assembleDebug`. Vite пишет в `out-web`, указанный как `webDir` в `capacitor.config.json`. Синхронизация переносит готовые файлы в Android-проект и обновляет нативные зависимости. После правки интерфейса пересобери веб-часть перед синхронизацией, иначе в APK попадёт старая версия.
4. Для повторяемой сборки устанавливай npm-зависимости через `npm ci` и сверяй версии инструментов. Android-скрипт берёт JDK 17, SDK и внешний Capacitor CLI из `ANDROID_TOOLS` (по умолчанию `E:\Android`). В репозитории заданы Gradle Wrapper 8.2.1, Android Gradle Plugin 8.2.1 и `compileSdk` 34. Для пути с кириллицей скрипт использует `subst` на этапе Gradle.
5. Текущий `release/Gleuderoff-<версия>.apk` подписан отладочным ключом и предназначен для прямой установки. Для публикации нового приложения в Google Play готовят релизный AAB с ключом загрузки. Для обновления поверх установленного APK проверь идентификатор пакета, совпадение подписи и рост `versionCode`.
6. После сборки установи оба артефакта. Проверь первый запуск без сети, затем обновление поверх предыдущей версии с тестовыми данными. Так можно поймать потерю ресурсов и данных, даже когда упаковщик отработал без ошибок.

## Референсы

- Параметры мастера установки и целевых архитектур. [electron-builder — NSIS](https://www.electron.build/docs/nsis/)
- Реальное приложение с целями NSIS и portable. [Joplin — конфигурация настольной сборки](https://github.com/laurent22/joplin/blob/dev/packages/app-desktop/package.json)
- Порядок веб-сборки, синхронизации и запуска на устройстве. [Capacitor v6 — Development Workflow](https://capacitorjs.com/docs/v6/basics/workflow)
- Выбор JDK для Gradle в терминале и Android Studio. [Android Developers — Java versions in Android builds](https://developer.android.com/build/jdks)
- Подпись APK и AAB, ключ загрузки и Play App Signing. [Android Developers — Sign your app](https://developer.android.com/studio/publish/app-signing)

## Как применить в Gleuderoff

1. Для Windows сверять `extraResources` в `electron-builder.yml` с `process.resourcesPath` в `src/main/index.ts`. После установки без сети открыть карту мира и один городской план.
2. В `scripts/build-android.mjs` после `sync` сверять содержимое `out-web/default-world/world.json` с копией в `android/app/src/main/assets/public/default-world/world.json`. На телефоне открыть крупный город и деревню, чтобы проверить обычный план и план из SVG-листа после обработки `scripts/prune-web.mjs`.
3. Перед выдачей APK сверять `versionName` и `versionCode` с версией из `package.json` по формуле из Android-скрипта и проверять обновление поверх предыдущего APK с той же подписью. После обновления открыть карту и проверить сохранённую пользовательскую правку.
