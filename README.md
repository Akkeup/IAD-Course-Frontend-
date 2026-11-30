# Andromeda Stars — лабораторная работа №7

Адаптивный React-интерфейс каталога звёзд Андромеды. Карточка звезды выступает услугой, тематические поля — дистанция от центра галактики в килопарсеках и скорость на орбите в км/с.

## Реализовано

- адаптивность плитки, ленты и подробной страницы;
- PWA с manifest, service worker и иконками 192×192/512×512;
- GitHub Pages в гостевом режиме только с mock-данными;
- сохранение Redux-фильтра при переходе в «Подробнее» и обратно;
- локальный Node.js HTTPS reverse proxy для React, Rust API и MinIO;
- автоматическая сборка и публикация Pages через GitHub Actions.

## Адаптивность

Размеры заданы в `src/styles.css` через CSS-переменные:

| Ширина экрана | Колонки | Минимальная высота карточки | Отступ |
|---|---:|---:|---:|
| от 1100 px | 4 | 220 px | 18 px |
| 768–1099 px | 3 | 210 px | 16 px |
| 480–767 px | 2 | 196 px | 14 px |
| до 479 px | 1 | 230 px | 14 px |

Основная область ограничена шириной 1180 px. На телефоне перестраиваются фильтр, поля формы, содержимое ленты и нижняя навигация.

## Локальный запуск

```sh
npm ci
npm run dev
```

Открыть `http://localhost:5173`. Vite принимает подключения из локальной сети и проксирует:

- `/api` → `http://127.0.0.1:8080` (Rust web-сервис);
- `/s3` → `http://127.0.0.1:9000` (MinIO).

## GitHub Pages и PWA

Workflow `.github/workflows/deploy-pages.yml` при push ветки `lab7-gh-pages` запускает тесты, выполняет `npm run build:pages` и публикует `dist`. Эта сборка всегда получает данные только из `src/data/stars.ts`, поэтому недоступный из интернета backend не вызывается.

После первого push в репозитории GitHub нужно открыть **Settings → Pages → Source** и выбрать **GitHub Actions**. Адрес проекта:

`https://akkeup.github.io/IAD-Course-Frontend-/`

На телефоне открыть адрес в браузере и выбрать «Добавить на главный экран» / «Установить приложение».

## HTTPS и запуск на телефоне с backend

Узнать IP ноутбука в Wi-Fi:

```sh
ipconfig getifaddr en0
```

Создать локальный сертификат, заменив `192.168.1.10` своим IP:

```sh
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout certs/localhost-key.pem \
  -out certs/localhost.pem \
  -subj "/CN=192.168.1.10" \
  -addext "subjectAltName=IP:192.168.1.10,IP:127.0.0.1,DNS:localhost"
```

Затем запустить Rust backend и MinIO, после чего:

```sh
npm run build
npm run serve:https
```

На телефоне в той же сети открыть `https://192.168.1.10:8443`. Сертификат нужно передать на телефон и вручную добавить в доверенные; иначе браузер предупредит о недоверенном самоподписанном сертификате. Ключи и сертификаты исключены из Git.

Прокси обслуживает React из `dist`, отправляет `/api/*` в Rust на `127.0.0.1:8080`, а `/s3/*` — в MinIO на `127.0.0.1:9000`. Телефон обращается только к HTTPS-адресу ноутбука, без CORS и mixed content.

## Порядок показа (17 скриншотов)

1. GitHub Pages с mock на телефоне.
2. Установленная PWA на главном экране.
3. Плитка в PWA до фильтрации.
4. Плитка с применённым фильтром дистанции.
5. Подробная страница выбранной звезды.
6. Возврат в плитку: прежнее значение фильтра сохранено.
7. DevTools Device Toolbar при изменении ширины и количества колонок.
8. HTTPS-приложение на телефоне по IP ноутбука: вход.
9. Плитка с данными backend.
10. Лента с данными backend.
11. Подробная страница с данными backend.
12. Страница добавления авторизованного пользователя.
13. Файлы сертификата и команда запуска HTTPS-прокси.
14. HTTPS и сертификат во вкладке Security браузера.
15. CSS-переменные размеров карточек, колонок и отступов.
16. Media query для 3 и 2 колонок.
17. Media query телефона для 1 колонки и перестройки страниц.

## Deployment-диаграмма

```mermaid
flowchart LR
  Phone[Телефон / установленная PWA]
  Browser[Браузер ноутбука]
  Pages[GitHub Pages<br/>статика + mock]
  Proxy[Node.js HTTPS reverse proxy<br/>React dist]
  API[Rust web-сервис<br/>REST API]
  DB[(PostgreSQL)]
  S3[(MinIO / S3)]

  Phone -- HTTPS / Pages --> Pages
  Phone -- HTTPS :8443 --> Proxy
  Browser -- HTTPS :8443 --> Proxy
  Proxy -- HTTP /api --> API
  Proxy -- HTTP /s3 --> S3
  API -- SQL / TCP --> DB
  API -- S3 API / HTTP --> S3
```

GitHub Pages содержит только статические компоненты React, Redux и mock-коллекцию. Локальный вариант использует тот же frontend через HTTPS-прокси, REST API Rust и оба хранилища.

## Проверки

```sh
npm test
npm run build
npm run build:pages
```

API-клиент Axios генерируется из `openapi.yaml` командой `npm run api:generate`.
