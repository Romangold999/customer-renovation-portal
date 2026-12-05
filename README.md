# Ремонт рядом — портал ремонта

## Production

- Рабочий сайт: https://romangold999.github.io/customer-renovation-portal/
- Хостинг интерфейса: GitHub Pages.
- Исходный репозиторий: https://github.com/Romangold999/customer-renovation-portal
- Ветка исходников: `main`.
- Публикация: GitHub Actions workflow `.github/workflows/deploy-github-pages.yml`.
- Проверки: `.github/workflows/validate-github-pages-build.yml`.
- Сборка статического сайта: `bash scripts/build-pages.sh`.
- Каталог публикации: `dist/`.

Каждый push изменений frontend-файлов в `main` запускает сборку и публикацию GitHub Pages. Workflow публикует только статический frontend: HTML, CSS, JavaScript, manifest, service worker и assets. Android-проект, тесты, SQL и backend-код в Pages artifact не попадают.

## Архитектура

- **GitHub Pages** — раздаёт веб-интерфейс мастера и страницу заказчика.
- **Supabase** — остаётся backend: Auth, PostgreSQL, RLS, Storage и Edge Functions.
- **Android APK** — WebView-оболочка мастера, открывающая тот же GitHub Pages URL и использующая ту же облачную базу.
- **GitHub Actions** — проверяет код, собирает сайт и публикует его.

GitHub Pages не выполняет серверный код. Все защищённые операции, права доступа, подписи ссылок на файлы и работа с базой остаются на стороне Supabase.

## Frontend

Основные файлы:
- `index.html`, `app.js` — кабинет мастера.
- `cloud-auth-ui.js`, `portal-cloud.js` — облачная авторизация и операции с проектами.
- `customer.html`, `customer.js` — персональная страница заказчика.
- `styles.css` — интерфейс.
- `supabase-config.js`, `assets/supabase.js` — подключение Supabase.
- `manifest.webmanifest`, `sw.js` — PWA и кеширование.

Публичный frontend использует только Supabase publishable/anon key. Service-role key и другие серверные секреты нельзя помещать в frontend, Pages artifact или Git.

## Сборка и проверки

Локальная сборка:

    bash scripts/build-pages.sh

Проверка синтаксиса JavaScript:

    for file in app.js cloud-auth-ui.js portal-cloud.js supabase-config.js sw.js customer.js; do
      node --check "$file"
    done

Smoke-тесты:

    node tests/smoke.js

## Android

Исходники WebView-оболочки находятся в `android/`. APK открывает production URL:

    https://romangold999.github.io/customer-renovation-portal/?mode=master

Workflow `.github/workflows/build-android-master.yml` собирает debug APK и публикует artifact `renovation-master-debug` на 14 дней. APK предназначен для внутреннего тестирования и подписан debug-ключом.

## Supabase

Supabase project ref: `stfeuknazjvanhbhbopp`.

Миграции и Edge Functions хранятся в `supabase/` и `backend/`. Публикация frontend через GitHub Pages не меняет базу, пользователей, RLS, Storage или функции Supabase.

Перед реальным запуском отдельно проверяйте пользовательские сценарии мастера и заказчика, права RLS, создание и отзыв ссылок, загрузку файлов и финансовые операции.
