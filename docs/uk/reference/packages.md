---
sidebar_position: 1
id: "uk/reference/packages"
slug: "/uk/docs/reference/packages"
title: "Індекс пакетів"
description: "Усі пакети, що постачаються з монорепозиторію, згруповані за ролями."
locale: "uk"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Індекс пакетів {#package-index}

Ці пакети постачаються з [приватного реєстру Omnitron](../getting-started/package-registry.md). Налаштуйте свій проєкт і перевірте доступ на читання перед виконанням команд встановлення.

Обирайте пакет відповідно до частини системи, яку ви розробляєте. В [індексі API](./api-index.mdx) наведено публічні точки входу та оголошення символів на індексованому коміті. Для SDK із вихідним кодом або застосунку зі змішаними версіями ознайомтеся з [посібником із сумісності](./compatibility.md) та [межами композиції](../foundations/composition.md).

## Серверна частина / Бекенд {#server-side--backend}

### Основний фреймворк {#core-framework}

| Пакет | Призначення | Обов'язковий? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бекенд-фреймворк — DI, модулі, життєвий цикл, **серверний Netron з усіма 4 вбудованими транспортами (HTTP/WS/TCP/Unix)**, валідація, помилки | ✓ |

`@omnitron-dev/titan` є **самодостатнім**. Серверний
Netron — включно з усіма транспортами — постачається всередині нього у вигляді підшляхів
експорту (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Для сервера не потрібно жодного додаткового пакета.

### Бекенд-модулі (опціональні) {#backend-modules-opt-in}

Пакети з того самого релізу робочої області, які встановлюються окремо. Встановіть оголошені
peer-залежності та опціональні драйвери для обраного бекенду; не робіть висновків
про незалежну сумісність версій на основі меж пакета.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT-автентифікація (HS256 / RS256 / ES256, JWKS, кеш токенів) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU та опціональний L2-адаптер, наданий стороною виклику |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + міграції + плагін RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Виявлення сервісів на базі Redis + сигнали активності (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрішньопроцесна шина подій з історією |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Перевірки стану (health) і готовності (readiness) у форматі k8s |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Розподілені блокування Redis (Lua-скрипти, володіння за UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервіси документації на базі Titan, фільтрація доступу, живе редагування та адаптер MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервіс, шаблони та опціональний надійний SQL-воркер черги вихідних повідомлень (outbox) |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативні лічильники / вимірювачі (gauges) / гістограми та сховище часових рядів; опціональний текстовий експорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Багатоканальна доставка + DLQ + обмін повідомленнями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процесів / пули воркерів / автомасштабування |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Маркерне відро (token-bucket) / ковзне вікно (sliding-window) / фіксоване вікно (fixed-window) |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клієнт Redis (кластери, sentinel, іменовані екземпляри) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальні та S3-адаптери об'єктного сховища |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / інтервали / тайм-аути зі збереженням стану |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Телеметрія з буферизацією та подальшою передачею (на базі WAL) |

## Браузерна частина / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Потрібен, коли |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Незалежний від фреймворку** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Ви розробляєте браузерний клієнт, який викликає бекенд Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Лише для React** — опціональний шар поверх netron-browser | Ваш фронтенд використовує React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Лише для React** — дизайн-система MUI v9 | Ваш фронтенд використовує React і вам потрібні готові компоненти |

**Матриця використання:**

| Фронтенд-стек | Що встановити |
| -------------- | ------- |
| Vanilla JS / TypeScript | Лише `netron-browser` |
| Vue 3 | Лише `netron-browser` (обгорніть у `reactive`/`ref`) |
| Svelte | Лише `netron-browser` (обгорніть у stores) |
| Solid | Лише `netron-browser` (обгорніть у signals) |
| Angular | Лише `netron-browser` (обгорніть у сервіси / RxJS) |
| Lit | Лише `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опціонально `prism`) |
| Web Worker | Лише `netron-browser` |

## Документація та публікація (Lumen) {#documentation-and-publishing-lumen}

| Пакет | Роль |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Компілятор статичної документації, граф корпусу, етапи перевірки, пошук Pagefind та CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Парсер Markdown/PDX, типізований AST, перетворення HTML/Markdown/Typst, підсвічування, діаграми та контракт MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Макети документації, локалізований діалог пошуку та середовище вибіркової гідратації островів |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Міграція контенту з Docusaurus та порівняння контрактів маршрутів/якорів |

## Супервізор (опціональний) {#supervisor-opt-in}

| Пакет | Призначення |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервізор застосунку + CLI + вебконсоль + сервер MCP. Опціональний. Див. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Спільні утиліти (незалежні від фреймворку) {#shared-utilities-framework-agnostic}

Вузькоспеціалізовані пакети. Використовуються внутрішньо всіма наведеними
вище компонентами; придатні для повторного використання у проєктах поза Omnitron.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Ролі без зовнішніх залежностей, каталоги дозволів і скомпільовані перевірки |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Стійкі до колізій та безпечні для URL унікальні ідентифікатори |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронний емітер подій із паралельним/послідовним виконанням і згортанням (reduce) |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Розширюваний MessagePack із нативними типами JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк бази знань (забезпечує роботу `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Крос-рантаймові утиліти тестування (Node + Bun + Deno) |

### Спільні внутрішні пакети {#shared-internals}

Існують і публікуються ще два пакети, проте ви не встановлюєте
жодного з них: від них залежать і `titan`, і `netron-browser`, і
саме в цьому полягає їхня суть — кожен із них є єдиним визначенням того, що раніше
існувало у вигляді пари копій, які поступово розходилися по обидва боки мережевої взаємодії.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Мережеві пакети, визначення сервісів, ідентифікатори та спільна ієрархія помилок. Без зовнішніх залежностей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Незалежні від середовища HTTP-примітиви — менеджер кешу, менеджер повторних спроб, конструктор запитів, настроюваний проксі запитів |

Їхні версії оновлюються разом із пакетами, які їх використовують; фіксуйте
версії саме тих пакетів, а не цих.

Докладніше про ці пакети див. у розділі [Протокол і HTTP-примітиви](./protocol.md), а
про всі оголошені точки входу — в [індексі API](./api-index.mdx).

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

### Бекенд + фронтенд на React {#backend--react-frontend}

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

## Див. також {#see-also}

- [Встановлення](../getting-started/installation.md) — детальні шляхи встановлення та імпорти підшляхів
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — що працює без Omnitron
- [Архітектура](../foundations/architecture.md) — як поєднуються шари
- [Порівняння](../comparison.md) — порівняння з альтернативними стеками
