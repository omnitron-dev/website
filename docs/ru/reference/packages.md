---
sidebar_position: 1
id: "ru/reference/packages"
slug: "/ru/docs/reference/packages"
title: "Индекс пакетов"
description: "Все пакеты, поставляемые из монорепозитория, сгруппированные по назначению."
locale: "ru"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# Индекс пакетов {#package-index}

Эти пакеты поставляются из [приватного реестра Omnitron](../getting-started/package-registry.md). Настройте проект и проверьте права на чтение перед запуском команд установки.

Выбирайте пакет в зависимости от той части системы, которую вы разрабатываете. В [индексе API](./api-index.mdx) перечислены публичные точки входа и объявления символов на проиндексированном коммите. Для исходного SDK или приложения со смешанными версиями ознакомьтесь с [руководством по совместимости](./compatibility.md) и [границами композиции](../foundations/composition.md).

## Серверная часть / Бэкенд {#server-side--backend}

### Базовый фреймворк {#core-framework}

| Пакет | Назначение | Обязателен? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бэкенд-фреймворк — DI, модули, жизненный цикл, **встроенный серверный Netron со всеми 4 транспортами (HTTP/WS/TCP/Unix)**, валидация, ошибки | ✓ |

`@omnitron-dev/titan` **самодостаточен**. Серверный
Netron — включая все транспорты — поставляется внутри него в виде экспортов
подпутей (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Никаких дополнительных пакетов для сервера не требуется.

### Модули бэкенда (опциональные) {#backend-modules-opt-in}

Отдельно устанавливаемые пакеты из того же релиза рабочего пространства. Установите объявленные
peer-зависимости и опциональные драйверы для выбранного бэкенда; не делайте выводов о независимой
совместимости версий по границам пакетов.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS-аутентификация (HS256 / RS256 / ES256), пресеты shared-session и session-authority, транспорты cookie/bearer-токенов и восстановление владельца |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU и опциональный L2-адаптер, предоставляемый вызывающей стороной |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + миграции + плагин RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Обнаружение сервисов на базе Redis + heartbeat-сигналы |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрипроцессная шина событий с историей |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Проверки состояния и готовности (в формате k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Распределённые блокировки Redis (Lua-скрипты, владение по UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Размещённые в Titan сервисы документов, фильтрация доступа, редактирование в реальном времени и MCP-адаптер |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервис, шаблоны и опциональный надёжный воркер SQL outbox |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативные счётчики / измерители / гистограммы и хранилище временных рядов; опциональный текстовый экспорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Многоканальная доставка + DLQ + обмен сообщениями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процессов / пулы воркеров / автомасштабирование |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / скользящее окно / фиксированное окно |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клиент Redis (кластеры, sentinel, именованные экземпляры) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальные и S3-адаптеры объектного хранилища |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / интервалы / таймауты с персистентностью |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Телеметрия с промежуточным хранением и пересылкой (на базе WAL) |

## Браузерная часть / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Когда требуется |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Не зависит от фреймворка** — чистый JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Вы создаёте браузерный клиент, который обращается к бэкенду Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Только React** — опциональный слой поверх netron-browser | Ваш фронтенд использует React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Только React** — дизайн-система MUI v9 | Ваш фронтенд использует React, и вам нужны готовые компоненты |

**Матрица использования:**

| Стек фронтенда | Что установить |
| -------------- | ------- |
| Чистый JS / TypeScript | Только `netron-browser` |
| Vue 3 | Только `netron-browser` (оберните в `reactive`/`ref`) |
| Svelte | Только `netron-browser` (оберните в хранилища) |
| Solid | Только `netron-browser` (оберните в сигналы) |
| Angular | Только `netron-browser` (оберните в сервисы / RxJS) |
| Lit | Только `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опционально `prism`) |
| Web Worker | Только `netron-browser` |

## Документация и публикация (Lumen) {#documentation-and-publishing-lumen}

| Пакет | Роль |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Компилятор статической документации, граф корпуса, шлюзы верификации, поиск Pagefind и CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Парсер Markdown/PDX, типизированное AST, преобразования HTML/Markdown/Typst, подсветка синтаксиса, диаграммы и контракт MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Макеты документации, локализованный диалог поиска и среда выборочной гидратации островов |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Миграция контента Docusaurus и сравнение контрактов маршрутов и якорей |

## Супервизор (опциональный) {#supervisor-opt-in}

| Пакет | Назначение |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервизор приложений + CLI + веб-консоль + MCP-сервер. Опционально. См. [Titan и Omnitron](../foundations/titan-vs-omnitron.md). |

## Общие утилиты (независимые от фреймворка) {#shared-utilities-framework-agnostic}

Узкоспециализированные пакеты. Используются внутри всех перечисленных
выше компонентов; пригодны для повторного использования в проектах вне Omnitron.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Независимые роли, каталоги разрешений и скомпилированные проверки |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикаты типов, помощники для промисов, инструменты для объектов, структуры данных |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Устойчивые к коллизиям URL-безопасные уникальные идентификаторы |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронный эмиттер событий с режимами parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Расширяемый MessagePack с нативными типами JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк базы знаний (обеспечивает работу `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Кросс-рантаймовые утилиты тестирования (Node + Bun + Deno) |

### Общие внутренние пакеты {#shared-internals}

Существуют и публикуются ещё два пакета, но вам не нужно устанавливать ни один
из них: от них зависят и `titan`, и `netron-browser`, и в этом вся суть —
каждый представляет собой единое определение там, где раньше были две копии,
расходящиеся по обе стороны сетевого взаимодействия.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Сетевые пакеты, определения сервисов, идентификаторы и общая иерархия ошибок. Без зависимостей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Независимые от среды HTTP-примитивы — менеджер кэша, менеджер повторов, построитель запросов, настраиваемый прокси запросов |

Их версии меняются вместе с пакетами, которые их используют; фиксируйте
версии тех пакетов, а не этих.

Подробнее об этих пакетах см. в разделе [Протокол и HTTP-примитивы](./protocol.md),
а все объявленные точки входа приведены в [индексе API](./api-index.mdx).

## Лицензия {#license}

Лицензия MIT для каждого пакета.

## Матрицы установки {#install-matrices}

### Только бэкенд-сервис {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Бэкенд + браузерный клиент (любой фреймворк) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Бэкенд + фронтенд на React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Полная платформа под управлением Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## См. также {#see-also}

- [Установка](../getting-started/installation.md) — подробные пути установки + импорты подпутей
- [Titan и Omnitron](../foundations/titan-vs-omnitron.md) — что работает без Omnitron
- [Архитектура](../foundations/architecture.md) — как устроена композиция слоёв
- [Сравнение](../comparison.md) — сравнение с альтернативными стеками
