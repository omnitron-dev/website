---
sidebar_position: 1
id: "ru/frontend/netron/index"
slug: "/ru/docs/frontend/netron"
title: "Обзор"
description: "Браузерный RPC-клиент Netron — netron-browser + netron-react."
locale: "ru"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron в браузере {#netron-in-the-browser}

> **Примечание о серверном Netron:** серверная часть находится внутри
> самого Titan в `@omnitron-dev/titan/netron` — включая все четыре
> транспорта (HTTP / WebSocket / TCP / Unix). Устанавливать отдельный
> пакет для сервера не требуется. В этом разделе рассматриваются только
> **браузерные** клиенты.

Браузерная часть Netron RPC представлена двумя пакетами:

| Пакет | Роль | Фреймворк |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Транспортный слой — HTTP, WebSocket, middleware, аутентификация, мультибэкенд | **Независим от фреймворка** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React-хуки, провайдеры, кэш, devtools | **Только для React** |

Для React-приложений устанавливаются оба пакета. Для приложений без React
установите только `netron-browser`:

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

**`netron-browser` — это основа**, работающая в любой среде JavaScript.
**`netron-react` — опциональный слой**, добавляющий интеграцию с React:
кэш, suspense, провайдеры, devtools и хуки для работы с несколькими
бэкендами. В приложениях на Vue, Svelte, Solid, Angular или Lit
оборачивайте вызовы `netron-browser` непосредственно в реактивные
примитивы вашего фреймворка.

## Подробные руководства {#deep-dives}

Тематические справочники:

- [Транспорты](./transports.md) — выбор HTTP- или WebSocket-эндпоинта, выбор транспорта в React и поведение при переподключении
- [Middleware](./middleware.md) — трёхэтапный конвейер, встроенные middleware, пользовательские middleware
- [Кэширование](./caching.md) — LRU-кэш, stale-while-revalidate, инвалидация по тегам
- [Менеджер аутентификации](./auth.md) — ротация токенов, синхронизация между вкладками, таймаут неактивности
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`, маршрутизация, хуки для отдельных бэкендов
- [Обработка ошибок](./errors.md) — типизированные ошибки, классификация повторных попыток, circuit breaker
- [Тестирование](./testing.md) — TestNetronProvider, паттерны интеграции
- [SSR](./ssr.md) — дегидратация / гидратация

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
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

- [Интеграция Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  реэкспорт хелперов через Prism
- [Titan / Netron](../../titan/netron.md) — серверная часть
- [Архитектура](../../titan/concepts/architecture.md) — полная картина
  по всему стеку
