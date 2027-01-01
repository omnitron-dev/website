---
sidebar_position: 1
id: "uk/frontend/netron/index"
slug: "/uk/docs/frontend/netron"
title: "Огляд"
description: "Браузерна частина Netron RPC — netron-browser + netron-react."
locale: "uk"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron у браузері {#netron-in-the-browser}

> **Примітка щодо серверної частини Netron:** сервер розташований безпосередньо в
> Titan за шляхом `@omnitron-dev/titan/netron` — включно з усіма
> чотирма транспортами (HTTP / WebSocket / TCP / Unix). Встановлювати
> окремий пакет для сервера не потрібно. Цей розділ
> охоплює лише **браузерні** клієнти.

Браузерну частину Netron RPC забезпечують два пакети:

| Пакет | Призначення | Фреймворк |
| ----- | ----------- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Транспортний шар — HTTP, WebSocket, middleware, автентифікація, мультибекенд | **Незалежний від фреймворку** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Хуки, провайдери, кеш та інструменти розробника для React | **Лише React** |

Для React-застосунків встановіть обидва пакети. Для застосунків без React
встановіть лише `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Як вони пов’язані {#how-they-relate}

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

**`netron-browser` — це основа**, яка працює в будь-якому
середовищі JavaScript. **`netron-react` — це опційний шар**,
що додає інтеграцію з React: кеш, Suspense, провайдери, інструменти розробника,
мультибекенд-хуки. Для застосунків на Vue / Svelte / Solid / Angular / Lit
обгортайте виклики `netron-browser` безпосередньо в примітиви
реактивності вашого фреймворку.

## Детальні огляди {#deep-dives}

Тематичні довідники:

- [Транспорти](./transports.md) — вибір кінцевої точки HTTP або WebSocket, вибір у React та поведінка повторного підключення
- [Middleware](./middleware.md) — триетапний конвеєр, вбудовані та власні middleware
- [Кешування](./caching.md) — LRU-кеш, стратегія stale-while-revalidate, інвалідація за тегами
- [Менеджер автентифікації](./auth.md) — ротація токенів, синхронізація між вкладками, таймаут неактивності
- [Мультибекенд](./multi-backend.md) — `MultiBackendProvider`, маршрутизація, хуки для окремих бекендів
- [Обробка помилок](./errors.md) — типізовані помилки, класифікація повторних спроб, запобіжник (circuit breaker)
- [Тестування](./testing.md) — TestNetronProvider, патерни інтеграції
- [SSR](./ssr.md) — дегідратація / гідратація

## Швидкий старт — один бекенд {#quick-start--single-backend}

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

## Швидкий старт — мультибекенд {#quick-start--multi-backend}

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

## Див. також {#see-also}

- [Інтеграція Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  допоміжні реекспорти через Prism
- [Titan / Netron](../../titan/netron.md) — серверна частина
- [Архітектура](../../titan/concepts/architecture.md) — повна
  картина всього стеку
