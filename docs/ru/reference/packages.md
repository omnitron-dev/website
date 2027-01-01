---
sidebar_position: 1
id: "ru/reference/packages"
slug: "/ru/docs/reference/packages"
title: "Индекс пакетов"
description: "Все пакеты, публикуемые из монорепозитория, сгруппированные по назначению."
locale: "ru"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Индекс пакетов {#package-index}

Эти пакеты поставляются из [приватного реестра Omnitron](../getting-started/package-registry.md). Настройте ваш проект и проверьте права на чтение перед запуском команд установки.

Выбирайте пакет в зависимости от той части системы, которую вы создаёте. В [индексе API](./api-index.mdx) перечислены публичные точки входа и объявления символов на уровне проиндексированного коммита. Для исходного SDK или приложения со смешанными версиями сверьтесь с [руководством по совместимости](./compatibility.md) и [границами композиции](../foundations/composition.md).

## Серверная часть / Backend {#server-side--backend}

### Базовый фреймворк {#core-framework}

| Пакет | Что включает | Обязателен? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бэкенд-фреймворк — DI, модули, жизненный цикл, **серверный Netron со всеми 4 встроенными транспортами (HTTP/WS/TCP/Unix)**, валидация, ошибки | ✓ |

`@omnitron-dev/titan` является **самодостаточным**. Серверный
Netron — включая все транспорты — поставляется внутри него в виде экспортов подпутей
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Дополнительные пакеты для сервера не требуются.

### Серверные модули (подключаемые) {#backend-modules-opt-in}

Отдельно устанавливаемые пакеты из того же релиза рабочего пространства. Установите объявленные
peer-зависимости и опциональные драйверы для выбранного бэкенда; не делайте выводов о независимой
совместимости версий на основании границ пакетов.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Аутентификация JWT/JWKS (HS256 / RS256 / ES256), пресеты shared-session, session-authority и `service-token`, транспорты cookie/bearer-токенов и восстановление владельца |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU и опциональный L2-адаптер, передаваемый вызывающей стороной |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + миграции + плагин RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Обнаружение сервисов на базе Redis + heartbeat-сигналы |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрипроцессная шина событий с историей |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Проверки работоспособности и готовности (в стиле k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Распределённые блокировки Redis (Lua-скрипты, владение по UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Документационные сервисы на базе Titan, фильтрация доступа, редактирование в реальном времени и MCP-адаптер |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервис, шаблоны и опциональный надёжный воркер SQL-очереди исходящих сообщений |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативные счётчики / измерители / гистограммы и хранилище временных рядов; опциональный текстовый экспорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Многоканальная доставка + DLQ + обмен сообщениями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процессов / пулы воркеров / автомасштабирование |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / скользящее окно / фиксированное окно |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis-клиент (кластеры, sentinel, именованные экземпляры) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальные и S3-адаптеры объектного хранилища |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / интервалы / таймауты с персистентностью |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Телеметрия с промежуточным хранением и пересылкой (на базе WAL) |

## Клиентская часть / Frontend {#browser-side--frontend}

| Пакет | Фреймворк | Когда требуется |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Не зависит от фреймворка** — чистый JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Вы создаёте браузерный клиент, обращающийся к бэкенду Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Только React** — опциональный слой поверх netron-browser | Ваш фронтенд использует React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Только React** — дизайн-система на базе MUI v9 | Ваш фронтенд использует React, и вам нужны готовые компоненты |

**Матрица использования:**

| Фронтенд-стек | Что установить |
| -------------- | ------- |
| Vanilla JS / TypeScript | Только `netron-browser` |
| Vue 3 | Только `netron-browser` (обернуть в `reactive`/`ref`) |
| Svelte | Только `netron-browser` (обернуть в stores) |
| Solid | Только `netron-browser` (обернуть в signals) |
| Angular | Только `netron-browser` (обернуть в сервисы / RxJS) |
| Lit | Только `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опционально `prism`) |
| Web Worker | Только `netron-browser` |

## Документация и публикация (Lumen) {#documentation-and-publishing-lumen}

| Пакет | Роль |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Статический компилятор документации, граф корпуса, проверки корректности, поиск Pagefind и CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Парсер Markdown/PDX, типизированный AST, преобразования HTML/Markdown/Typst, подсветка синтаксиса, диаграммы и MCP-контракт |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Макеты документации, локализованный диалог поиска и среда выполнения избирательной гидратации островов |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Миграция контента из Docusaurus и сравнение контрактов маршрутов и якорей |

## Супервизор (подключаемый) {#supervisor-opt-in}

| Пакет | Что включает |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервизор приложений + CLI + веб-консоль + MCP-сервер. Опционально. См. [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Общие утилиты (не зависят от фреймворка) {#shared-utilities-framework-agnostic}

Узкоспециализированные пакеты. Используются внутри всех перечисленных выше пакетов;
пригодны для повторного использования в проектах вне Omnitron.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Роли, каталоги разрешений и скомпилированные проверки без внешних зависимостей |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикаты типов, вспомогательные функции для промисов, инструменты для работы с объектами, структуры данных |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Устойчивые к коллизиям URL-безопасные уникальные идентификаторы |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронный эмиттер событий с режимами parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Расширяемый MessagePack с поддержкой нативных типов JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк базы знаний (лежит в основе `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Кросс-рантаймовые утилиты тестирования (Node + Bun + Deno) |

### Общие внутренние пакеты {#shared-internals}

Существуют и публикуются ещё два пакета, но вам не нужно устанавливать
ни один из них: от них зависят и `titan`, и `netron-browser`, и именно
в этом их смысл — каждый из них содержит единое определение там, где
раньше были две копии, расходящиеся по разные стороны сетевого взаимодействия.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Сетевые пакеты, определения сервисов, идентификаторы и общая иерархия ошибок. Без внешних зависимостей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Не зависящие от среды HTTP-примитивы — менеджер кэша, менеджер повторов, конструктор запросов, настраиваемый прокси запросов |

Их версии обновляются вместе с пакетами, которые их используют; фиксируйте
версии тех пакетов, а не этих.

Подробнее об этих пакетах см. в разделе [Протокол и HTTP-примитивы](./protocol.md), а все объявленные точки входа —
в [индексе API](./api-index.mdx).

## Лицензия {#license}

MIT для каждого пакета.

## Матрицы установки {#install-matrices}

### Только серверный сервис {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Сервер + браузерный клиент (любой фреймворк) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Сервер + React-фронтенд {#backend--react-frontend}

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

## Смотрите также {#see-also}

- [Установка](../getting-started/installation.md) — подробные способы установки и импорты подпутей
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — что работает без Omnitron
- [Архитектура](../foundations/architecture.md) — как устроена композиция слоёв
- [Сравнение](../comparison.md) — сопоставление с альтернативными стеками
