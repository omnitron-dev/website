---
sidebar_position: 1
id: "ru/reference/packages"
slug: "/ru/docs/reference/packages"
title: "Индекс пакетов"
description: "Все пакеты, поставляемые из монорепозитория, сгруппированные по ролям."
locale: "ru"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Индекс пакетов {#package-index}

Эти пакеты поставляются из [приватного реестра Omnitron](../getting-started/package-registry.md). Настройте ваш проект и проверьте права на чтение перед выполнением команд установки.

Выбирайте пакет исходя из того, какую часть системы вы создаёте. В [индексе API](./api-index.mdx) перечислены публичные точки входа и объявления символов на момент индексируемого коммита. Для SDK из исходного кода или приложения со смешанными версиями изучите [руководство по совместимости](./compatibility.md) и [границы композиции](../foundations/composition.md).

## Серверная часть / Бэкенд {#server-side--backend}

### Базовый фреймворк {#core-framework}

| Пакет | Назначение | Обязателен? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бэкенд-фреймворк — DI, модули, жизненный цикл, **серверный Netron со всеми 4 встроенными транспортами (HTTP/WS/TCP/Unix)**, валидация, ошибки | ✓ |

`@omnitron-dev/titan` является **самодостаточным**. Серверный
Netron — включая все транспорты — поставляется внутри него в виде экспортов подпутей
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Для сервера не требуется никаких дополнительных пакетов.

### Модули бэкенда (опциональные) {#backend-modules-opt-in}

Отдельно устанавливаемые пакеты из того же релиза рабочего пространства. Установите объявленные
peer-зависимости и опциональные драйверы для выбранного бэкенда; не делайте выводов о независимой
совместимости версий на основе границ пакетов.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT-аутентификация (HS256 / RS256 / ES256, JWKS, кэш токенов) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU и опциональный L2-адаптер, предоставляемый вызывающей стороной |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + миграции + плагин RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Обнаружение сервисов на базе Redis + heartbeat-сигналы |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрипроцессная шина событий с историей |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Проверки состояния (health) и готовности (readiness) в стиле k8s |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Распределённые блокировки Redis (Lua-скрипты, владение по UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервисы документации на базе Titan, фильтрация доступа, редактирование в реальном времени и MCP-адаптер |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервис, шаблоны и опциональный надёжный воркер SQL outbox |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативные счётчики / датчики (gauges) / гистограммы и хранилище временных рядов; опциональный экспорт в текстовом формате |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Многоканальная доставка + DLQ + обмен сообщениями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процессов / пулы воркеров / автомасштабирование |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Ограничение частоты запросов: token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клиент Redis (кластеры, sentinel, именованные экземпляры) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Локальные и объектные S3-адаптеры |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / интервалы / таймауты с персистентностью |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Буферизованная передача телеметрии с промежуточным сохранением (на базе WAL) |

## Браузерная часть / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Когда необходим |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Не зависит от фреймворка** — ванильный JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Вы создаёте браузерного клиента, вызывающего бэкенд на Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Только для React** — опциональный слой поверх netron-browser | Ваш фронтенд использует React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Только для React** — дизайн-система на базе MUI v9 | Ваш фронтенд использует React, и вам нужны готовые компоненты |

**Матрица использования:**

| Стек фронтенда | Что устанавливать |
| -------------- | ------- |
| Ванильный JS / TypeScript | Только `netron-browser` |
| Vue 3 | Только `netron-browser` (оберните в `reactive`/`ref`) |
| Svelte | Только `netron-browser` (оберните в stores) |
| Solid | Только `netron-browser` (оберните в signals) |
| Angular | Только `netron-browser` (оберните в сервисы / RxJS) |
| Lit | Только `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опционально `prism`) |
| Web Worker | Только `netron-browser` |

## Документация и публикация (Lumen) {#documentation-and-publishing-lumen}

| Пакет | Роль |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Статический компилятор документации, граф корпуса, проверки верификации (verification gates), поиск Pagefind и CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Парсер Markdown/PDX, типизированный AST, преобразования HTML/Markdown/Typst, подсветка синтаксиса, диаграммы и контракт MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Макеты документации, локализованный диалог поиска и среда выполнения выборочной гидратации островов |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Миграция контента из Docusaurus и сравнение контрактов маршрутов и якорей |

## Супервизор (опциональный) {#supervisor-opt-in}

| Пакет | Назначение |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервизор приложений + CLI + веб-консоль + MCP-сервер. Опционален. См. [Titan и Omnitron](../foundations/titan-vs-omnitron.md). |

## Общие утилиты (независимые от фреймворка) {#shared-utilities-framework-agnostic}

Специализированные пакеты. Используются внутри всеми перечисленными выше
пакетами; подходят для повторного использования в проектах вне Omnitron.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Роли без внешних зависимостей, каталоги разрешений и скомпилированные проверки |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикаты типов, вспомогательные функции для промисов, инструменты для работы с объектами, структуры данных |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Устойчивые к коллизиям, безопасные для URL уникальные идентификаторы |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронный эмиттер событий с режимами parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Расширяемый MessagePack с поддержкой нативных типов JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк базы знаний (лежит в основе `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Кросс-рантайм утилиты для тестирования (Node + Bun + Deno) |

### Общие внутренние пакеты {#shared-internals}

Существуют и публикуются ещё два пакета, но вам не нужно устанавливать
ни один из них: от них обоих зависят `titan` и `netron-browser`, и
в этом вся суть — каждый из них представляет собой единое определение там, где раньше были две
копии, расходящиеся по разные стороны сетевого соединения.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Сетевые пакеты, определения сервисов, идентификаторы и общая иерархия ошибок. Без зависимостей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Независимые от среды HTTP-примитивы — менеджер кэша, менеджер повторных попыток, построитель запросов, настраиваемый прокси запросов |

Их версии обновляются вместе с использующими их пакетами; фиксируйте
версии именно тех пакетов, а не этих.

Подробнее об этих пакетах см. в разделе [Протокол и HTTP-примитивы](./protocol.md), а
все объявленные точки входа приведены в [индексе API](./api-index.mdx).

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

## Смотрите также {#see-also}

- [Установка](../getting-started/installation.md) — подробные варианты установки + импорты подпутей
- [Titan и Omnitron](../foundations/titan-vs-omnitron.md) — что работает без Omnitron
- [Архитектура](../foundations/architecture.md) — как устроена композиция слоёв
- [Сравнение](../comparison.md) — сравнение с альтернативными стеками
