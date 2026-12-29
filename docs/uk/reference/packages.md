---
sidebar_position: 1
id: "uk/reference/packages"
slug: "/uk/docs/reference/packages"
title: "Індекс пакетів"
description: "Усі пакети, що постачаються з монорепозиторію, згруповані за призначенням."
locale: "uk"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# Індекс пакетів {#package-index}

Ці пакети походять із [приватного реєстру Omnitron](../getting-started/package-registry.md). Налаштуйте свій проєкт і перевірте доступ на читання перед запуском команд встановлення.

Оберіть пакет відповідно до частини системи, яку ви розробляєте. [Індекс API](./api-index.mdx) містить перелік публічних точок входу та оголошень символів на момент індексованого коміту. Для вихідного SDK або застосунку зі змішаними версіями ознайомтеся з [посібником із сумісності](./compatibility.md) та [межами композиції](../foundations/composition.md).

## Серверна частина / Бекенд {#server-side--backend}

### Основний фреймворк {#core-framework}

| Пакет | Призначення | Обов'язково? |
| ----- | ----------- | :----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бекенд-фреймворк — DI, модулі, життєвий цикл, **вбудований серверний Netron з усіма 4 транспортами (HTTP/WS/TCP/Unix)**, валідація, помилки | ✓ |

`@omnitron-dev/titan` є **самодостатнім**. Серверний
Netron — включно з кожним транспортом — постачається всередині нього у вигляді підшляхів
експорту (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Для сервера жоден додатковий пакет не потрібен.

### Модулі бекенду (опційні) {#backend-modules-opt-in}

Пакети, які можна встановлювати окремо з того самого релізу робочої області. Встановлюйте оголошені
peer-залежності та опційні драйвери для вибраного бекенду; не робіть висновків про незалежну
сумісність версій на основі меж пакета.

| Пакет | Призначення |
| ------- | ----------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Автентифікація JWT/JWKS (HS256 / RS256 / ES256), пресети спільних сесій і центру сесій, транспорти cookie/bearer-токенів та відновлення власника |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU та опційний L2-адаптер, наданий клієнтом |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + міграції + плагін RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Виявлення сервісів на базі Redis + перевірки активності (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрішньопроцесна шина подій з історією |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Перевірки справності та готовності (у стилі k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Розподілені блокування Redis (Lua-скрипти, володіння через UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервіси документації на базі Titan, фільтрація доступу, редагування в реальному часі та MCP-адаптер |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервіс, шаблони та опційний надійний воркер SQL outbox |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативні лічильники / вимірювачі / гістограми та сховище часових рядів; опційний текстовий експорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Багатоканальна доставка + DLQ + обмін повідомленнями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процесів / пули воркерів / автомасштабування |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Обмеження швидкості: token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клієнт Redis (кластери, sentinel, іменовані екземпляри) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальні та S3-адаптери об'єктів |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / інтервал / таймаут зі збереженням стану |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Буферизована телеметрія з пересиланням (на базі WAL) |

## Клієнтська частина / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Потрібен, коли |
| ------- | --------- | -------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Незалежний від фреймворку** — чистий JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Ви створюєте браузерний клієнт, який викликає бекенд Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Лише для React** — опційний шар поверх netron-browser | Ваш фронтенд використовує React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Лише для React** — дизайн-система MUI v9 | Ваш фронтенд використовує React і вам потрібні готові компоненти |

**Матриця використання:**

| Стек фронтенду | Встановити |
| -------------- | ---------- |
| Vanilla JS / TypeScript | лише `netron-browser` |
| Vue 3 | лише `netron-browser` (обгорніть у `reactive`/`ref`) |
| Svelte | лише `netron-browser` (обгорніть у стори) |
| Solid | лише `netron-browser` (обгорніть у сигнали) |
| Angular | лише `netron-browser` (обгорніть у сервіси / RxJS) |
| Lit | лише `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опційний `prism`) |
| Web Worker | лише `netron-browser` |

## Документація та публікація (Lumen) {#documentation-and-publishing-lumen}

| Пакет | Роль |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Компілятор статичної документації, граф корпусу, перевірки якості, пошук Pagefind та CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Парсер Markdown/PDX, типізоване AST, перетворення HTML/Markdown/Typst, підсвічування синтаксису, діаграми та MCP-контракт |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Макети документації, локалізоване діалогове вікно пошуку та середовище виконання для вибіркової гідратації островів |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Міграція контенту Docusaurus та порівняння контрактів маршрутів і якорів |

## Супервізор (опційний) {#supervisor-opt-in}

| Пакет | Призначення |
| ------- | ----------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервізор застосунків + CLI + вебконсоль + MCP-сервер. Опційний. Див. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Спільні утиліти (незалежні від фреймворку) {#shared-utilities-framework-agnostic}

Вузькоспеціалізовані пакети. Використовуються всередині всіма згаданими вище
компонентами; придатні для повторного використання у проєктах поза межами Omnitron.

| Пакет | Призначення |
| ------- | ----------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Ролі без зовнішніх залежностей, каталоги дозволів і скомпільовані перевірки |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Стійкі до колізій та безпечні для URL унікальні ідентифікатори |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронний емітер подій із паралельною, послідовною та reduce-обробкою |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Розширюваний MessagePack із підтримкою нативних типів JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк бази знань (забезпечує роботу `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Кросплатформні утиліти тестування (Node + Bun + Deno) |

### Спільні внутрішні пакети {#shared-internals}

Існують і публікуються ще два пакети, але жоден із них не потрібно
встановлювати вручну: від них залежать і `titan`, і `netron-browser`, і
в цьому вся суть — кожен із них є єдиним визначенням замість
пари копій, які раніше розходилися по обидва боки мережевої взаємодії.

| Пакет | Призначення |
| ------- | ----------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Мережеві пакети, визначення сервісів, ідентифікатори та спільна ієрархія помилок. Без залежностей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Незалежні від середовища HTTP-примітиви — менеджер кешу, менеджер повторних спроб, конструктор запитів, настроюваний проксі запитів |

Їхні версії оновлюються разом із пакетами, що їх використовують; фіксуйте версії
саме тих пакетів, а не цих.

Дивіться [Протокол і HTTP-примітиви](./protocol.md) для опису цих пакетів та
[Індекс API](./api-index.mdx) для переліку всіх оголошених точок входу.

## Ліцензія {#license}

MIT для кожного пакета.

## Матриці встановлення {#install-matrices}

### Лише бекенд-сервіс {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Бекенд + браузерний клієнт (будь-який фреймворк) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Бекенд + React-фронтенд {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Повна платформа під керуванням Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Дивіться також {#see-also}

- [Встановлення](../getting-started/installation.md) — детальні варіанти встановлення + імпорти підшляхів
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — що працює без Omnitron
- [Архітектура](../foundations/architecture.md) — як поєднуються шари
- [Порівняння](../comparison.md) — порівняння з альтернативними стеками
