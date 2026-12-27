---
sidebar_position: 1
id: "uk/reference/packages"
slug: "/uk/docs/reference/packages"
title: "Індекс пакетів"
description: "Усі пакети, що постачаються з монорепозиторію, згруповані за роллю."
locale: "uk"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Індекс пакетів {#package-index}

Ці пакети постачаються з [приватного реєстру Omnitron](../getting-started/package-registry.md). Налаштуйте ваш проєкт і перевірте права на читання перед запуском команд установлення.

Обирайте пакет відповідно до тієї частини системи, яку ви будуєте. В [індексі API](./api-index.mdx) наведено публічні точки входу та оголошення символів на момент індексованого коміту. Для вихідного SDK або застосунку зі змішаними версіями ознайомтеся з [посібником із сумісності](./compatibility.md) та [межами композиції](../foundations/composition.md).

## Серверна частина / Бекенд {#server-side--backend}

### Основний фреймворк {#core-framework}

| Пакет | Призначення | Обов'язковий? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бекенд-фреймворк — DI, модулі, життєвий цикл, **серверний Netron з усіма 4 вбудованими транспортами (HTTP/WS/TCP/Unix)**, валідація, помилки | ✓ |

`@omnitron-dev/titan` є **самодостатнім**. Серверний Netron — включно з кожним транспортом — постачається в ньому як експорти підшляхів (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Для сервера не потрібен жоден додатковий пакет.

### Модулі бекенду (опційні) {#backend-modules-opt-in}

Окремо встановлювані пакети з того самого релізу робочого простору. Встановлюйте оголошені peer-залежності та опційні драйвери для обраного бекенду; не робіть висновків про незалежну сумісність версій на основі меж пакетів.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Автентифікація JWT (HS256 / RS256 / ES256, JWKS, кеш токенів) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU та опційний L2-адаптер, наданий стороною виклику |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + міграції + плагін RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Виявлення сервісів на базі Redis + сигнали активності (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрішньопроцесна шина подій з історією |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Перевірки справності та готовності (у форматі k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Розподілені блокування Redis (Lua-скрипти, володіння за UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Сервіси документів на базі Titan, фільтрація доступу, редагування в реальному часі та адаптер MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Сервіс SMTP, шаблони та опційний надійний воркер SQL-виходу (outbox) |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативні лічильники / вимірники (gauges) / гістограми та сховище часових рядів; опційний текстовий експорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Багатоканальна доставка + DLQ + обмін повідомленнями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процесів / пули воркерів / автомасштабування |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / ковзне вікно / фіксоване вікно |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клієнт Redis (кластери, sentinel, іменовані екземпляри) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальні та S3-адаптери об'єктного сховища |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / інтервал / тайм-аут із персистентністю |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Телеметрія з буферизацією та подальшим пересиланням (на базі WAL) |

## Браузерна частина / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Коли потрібен |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Незалежний від фреймворку** — чистий JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Ви створюєте браузерний клієнт, який викликає бекенд Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Лише для React** — опційний шар поверх netron-browser | Ваш фронтенд використовує React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Лише для React** — дизайн-система MUI v9 | Ваш фронтенд використовує React і вам потрібні готові компоненти |

**Матриця використання:**

| Стек фронтенду | Що встановлювати |
| -------------- | ------- |
| Vanilla JS / TypeScript | лише `netron-browser` |
| Vue 3 | лише `netron-browser` (обгорніть у `reactive`/`ref`) |
| Svelte | лише `netron-browser` (обгорніть у сховища) |
| Solid | лише `netron-browser` (обгорніть у сигнали) |
| Angular | лише `netron-browser` (обгорніть у сервіси / RxJS) |
| Lit | лише `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опційно `prism`) |
| Web Worker | лише `netron-browser` |

## Супервізор (опційний) {#supervisor-opt-in}

| Пакет | Призначення |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервізор застосунків + CLI + вебконсоль + MCP-сервер. Опційний. Див. [Titan і Omnitron](../foundations/titan-vs-omnitron.md). |

## Спільні утиліти (незалежні від фреймворку) {#shared-utilities-framework-agnostic}

Вузькоспеціалізовані пакети. Використовуються внутрішньо всім, що перелічено вище; придатні для повторного використання у проєктах без Omnitron.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Ролі без зовнішніх залежностей, каталоги дозволів і скомпільовані перевірки |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Стійкі до колізій URL-безпечні унікальні ідентифікатори |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронний емітер подій із підтримкою parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Розширюваний MessagePack із нативними типами JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк бази знань (забезпечує роботу `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Крос-рантайм утиліти тестування (Node + Bun + Deno) |

### Спільні внутрішні пакети {#shared-internals}

Існують та публікуються ще два пакети, але жоден із них вам не потрібно встановлювати: від них залежать і `titan`, і `netron-browser`, і саме в цьому їхня суть — кожен із них є єдиним визначенням того, що раніше було парою копій, які розходилися по обидва боки каналу зв'язку.

| Пакет | Призначення |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Мережеві пакети, визначення сервісів, ідентифікатори та спільна ієрархія помилок. Без залежностей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Незалежні від середовища HTTP-примітиви — менеджер кешу, менеджер повторних спроб, конструктор запитів, конфігурований проксі запитів |

Їхні версії змінюються разом із пакетами, які їх використовують; фіксуйте версії саме тих пакетів, а не цих.

Див. [Протокол і HTTP-примітиви](./protocol.md) для опису цих пакетів та [індекс API](./api-index.mdx) для всіх оголошених точок входу.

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

- [Установлення](../getting-started/installation.md) — докладні шляхи встановлення + імпорти підшляхів
- [Titan і Omnitron](../foundations/titan-vs-omnitron.md) — що працює без Omnitron
- [Архітектура](../foundations/architecture.md) — як поєднуються шари
- [Порівняння](../comparison.md) — порівняння з альтернативними стеками
