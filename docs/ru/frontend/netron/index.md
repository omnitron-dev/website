---
sidebar_position: 1
id: "ru/frontend/netron/index"
slug: "/ru/docs/frontend/netron"
title: "Обзор"
description: "Браузерная часть Netron RPC — netron-browser + netron-react."
locale: "ru"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron в браузере {#netron-in-the-browser}

> **Примечание о серверной части Netron:** сервер встроен непосредственно
> в Titan по пути `@omnitron-dev/titan/netron` — включая все четыре
> транспорта (HTTP / WebSocket / TCP / Unix). Устанавливать отдельный
> пакет для сервера не нужно. В этом разделе рассматриваются только
> **браузерные** клиенты.

Браузерную часть Netron RPC обеспечивают два пакета:

| Пакет | Назначение | Фреймворк |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Транспортный уровень — HTTP, WebSocket, middleware, аутентификация, работа с несколькими бэкендами | **Не зависит от фреймворка** — ванильный JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React-хуки, провайдеры, кэш, devtools | **Только для React** |

Для React-приложений устанавливайте оба пакета. Для приложений без React
достаточно установить только `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Как они связаны {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` — это основа**, которая работает в любой среде
выполнения JavaScript. **`netron-react` — необязательный слой**,
добавляющий интеграцию с React: кэш, Suspense, провайдеры, devtools и
хуки для нескольких бэкендов. Для приложений на Vue / Svelte / Solid /
Angular / Lit оборачивайте вызовы `netron-browser` напрямую в примитивы
реактивности вашего фреймворка.

## Подробные руководства {#deep-dives}

Тематические справочники:

- [Транспорты](./transports.md) — выбор HTTP- или WebSocket-эндпоинта, выбор транспорта в React и поведение при переподключении
- [Middleware](./middleware.md) — трёхэтапный конвейер, встроенные middleware и собственные middleware
- [Кэширование](./caching.md) — LRU-кэш, стратегия stale-while-revalidate, инвалидация по тегам
- [Менеджер аутентификации](./auth.md) — ротация токенов, синхронизация между вкладками, таймаут неактивности
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`, маршрутизация, хуки для отдельных бэкендов
- [Обработка ошибок](./errors.md) — типизированные ошибки, классификация повторных попыток, автоматический предохранитель (circuit breaker)
- [Тестирование](./testing.md) — TestNetronProvider, паттерны интеграции
- [SSR](./ssr.md) — дегидратация и гидратация

## Быстрый старт — один бэкенд {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## Быстрый старт — несколько бэкендов {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'events.',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## Смотрите также {#see-also}

- [Интеграция Prism и Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  вспомогательные реэкспорты через Prism
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Архитектура](../../titan/concepts/architecture.md) — полная
  сквозная архитектура стека
