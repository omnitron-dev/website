---
sidebar_position: 1
id: "ru/reference/packages"
slug: "/ru/docs/reference/packages"
title: "Индекс пакетов"
description: "Все пакеты, поставляемые из монорепозитория, сгруппированные по ролям."
locale: "ru"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Индекс пакетов {#package-index}

Эти пакеты поставляются из [приватного реестра Omnitron](../getting-started/package-registry.md). Настройте ваш проект и проверьте доступ на чтение перед запуском команд установки.

Выбирайте пакет в зависимости от того, какую часть системы вы создаёте. В [индексе API](./api-index.mdx) перечислены публичные точки входа и объявления символов на момент индексированного коммита. Для SDK на уровне исходного кода или приложения со смешанными версиями ознакомьтесь с [руководством по совместимости](./compatibility.md) и [границами композиции](../foundations/composition.md).

## Серверная часть / Бэкенд {#server-side--backend}

### Основной фреймворк {#core-framework}

| Пакет | Назначение | Обязателен? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Бэкенд-фреймворк — DI, модули, жизненный цикл, **серверный Netron со всеми 4 встроенными транспортами (HTTP/WS/TCP/Unix)**, валидация, ошибки | ✓ |

`@omnitron-dev/titan` **самодостаточен**. Серверный
Netron — включая все транспорты — поставляется внутри него в виде
экспортов подпутей (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Никакой дополнительный пакет для сервера не требуется.

### Модули бэкенда (опциональные) {#backend-modules-opt-in}

Устанавливаемые отдельно пакеты из того же релиза рабочего пространства. Устанавливайте
объявленные peer-зависимости и опциональные драйверы для выбранного бэкенда; не делайте
выводов о независимой совместимости версий на основании границ пакетов.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Аутентификация JWT (HS256 / RS256 / ES256, JWKS, кэш токенов) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU и опциональный адаптер L2, передаваемый вызывающей стороной |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + миграции + плагин RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Обнаружение сервисов на базе Redis + heartbeat-сигналы |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Внутрипроцессная шина событий с историей |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Проверки состояния и готовности (в формате k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Распределённые блокировки Redis (Lua-скрипты, владение по UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Документные сервисы на базе Titan, фильтрация доступа, редактирование в реальном времени и адаптер MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-сервис, шаблоны и опциональный надёжный обработчик исходящих сообщений (outbox) на базе SQL |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Нативные счётчики / измерители (gauges) / гистограммы и хранилище временных рядов; опциональный текстовый экспорт |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Мультиканальная доставка + DLQ + обмен сообщениями rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Менеджер процессов / пулы воркеров / автомасштабирование |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Ограничение скорости: token-bucket / скользящее окно / фиксированное окно |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Клиент Redis (кластеры, sentinel, именованные экземпляры) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Адаптеры локального и S3-совместимого объектного хранилища |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / интервалы / таймауты с сохранением состояния |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Телеметрия с буферизацией и последующей отправкой (на базе WAL) |

## Браузерная часть / Фронтенд {#browser-side--frontend}

| Пакет | Фреймворк | Когда требуется |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Не зависит от фреймворка** — ванильный JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Вы создаёте браузерный клиент, обращающийся к бэкенду Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Только для React** — опциональный слой поверх netron-browser | Ваш фронтенд использует React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Только для React** — дизайн-система на базе MUI v9 | Ваш фронтенд использует React и вам нужны готовые компоненты |

**Матрица использования:**

| Фронтенд-стек | Что устанавливать |
| -------------- | ------- |
| Ванильный JS / TypeScript | Только `netron-browser` |
| Vue 3 | Только `netron-browser` (оберните в `reactive`/`ref`) |
| Svelte | Только `netron-browser` (оберните в хранилища) |
| Solid | Только `netron-browser` (оберните в сигналы) |
| Angular | Только `netron-browser` (оберните в сервисы / RxJS) |
| Lit | Только `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ опционально `prism`) |
| Web Worker | Только `netron-browser` |

## Супервизор (опциональный) {#supervisor-opt-in}

| Пакет | Назначение |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Супервизор приложений + CLI + веб-консоль + MCP-сервер. Опционально. См. [Titan и Omnitron](../foundations/titan-vs-omnitron.md). |

## Общие утилиты (не зависят от фреймворка) {#shared-utilities-framework-agnostic}

Узкоспециализированные пакеты. Используются внутри всеми
вышеперечисленными пакетами; могут повторно использоваться в проектах вне Omnitron.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Роли, каталоги разрешений и скомпилированные проверки без внешних зависимостей |
| [`@omnitron-dev/common`](../utilities/common.md) | Предикаты типов, вспомогательные функции для промисов, инструменты работы с объектами, структуры данных |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Устойчивые к коллизиям URL-безопасные уникальные идентификаторы |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Асинхронный эмиттер событий с поддержкой parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Расширяемый MessagePack с поддержкой нативных типов JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Фреймворк базы знаний (лежит в основе `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Кросс-рантаймовые утилиты для тестирования (Node + Bun + Deno) |

### Общие внутренние пакеты {#shared-internals}

Существуют и публикуются ещё два пакета, но вам не нужно устанавливать
ни один из них: от них зависят одновременно `titan` и `netron-browser`, и в этом
и состоит их смысл — каждый представляет собой единое определение там, где раньше
существовала пара копий, постепенно расходящихся по разные стороны сетевого соединения.

| Пакет | Назначение |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Сетевые пакеты, определения сервисов, идентификаторы и общая иерархия ошибок. Без внешних зависимостей |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Независимые от среды HTTP-примитивы — менеджер кэша, менеджер повторных попыток, построитель запросов, настраиваемый прокси запросов |

Их версии обновляются вместе с пакетами, которые их используют; фиксируйте версии
именно тех пакетов, а не этих.

Подробнее об этих пакетах см. в разделе [Протокол и HTTP-примитивы](./protocol.md), а все
объявленные точки входа перечислены в [индексе API](./api-index.mdx).

## Лицензия {#license}

Лицензия MIT для всех пакетов.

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

- [Установка](../getting-started/installation.md) — подробные пути установки + импорты подпутей
- [Titan и Omnitron](../foundations/titan-vs-omnitron.md) — что работает без Omnitron
- [Архитектура](../foundations/architecture.md) — как устроена композиция слоёв
- [Сравнение](../comparison.md) — в сравнении с альтернативными стеками
