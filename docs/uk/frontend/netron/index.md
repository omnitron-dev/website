---
sidebar_position: 1
id: "uk/frontend/netron/index"
slug: "/uk/docs/frontend/netron"
title: "Огляд"
description: "Браузерний Netron RPC — netron-browser + netron-react."
locale: "uk"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron у браузері {#netron-in-the-browser}

> **Примітка щодо серверного Netron:** сервер розміщений безпосередньо всередині
> самого Titan у `@omnitron-dev/titan/netron` — включно з усіма
> чотирма транспортами (HTTP / WebSocket / TCP / Unix). Вам не потрібно
> встановлювати окремий пакет для сервера. Цей розділ
> охоплює лише **браузерні** клієнти.

Браузерну частину Netron RPC забезпечують два пакети:

| Пакет | Роль | Фреймворк |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Транспортний шар — HTTP, WebSocket, проміжне ПЗ (middleware), автентифікація, підтримка кількох бекендів | **Не залежить від фреймворку** — чистий JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Специфічні для React хуки, провайдери, кеш, інструменти розробника | **Лише React** |

Для React-застосунків ви встановлюєте обидва пакети. Для застосунків без React встановіть
лише `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Як вони пов'язані {#how-they-relate}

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

**`netron-browser` є основою** і працює в будь-якому
середовищі JavaScript. **`netron-react` — це необов'язковий шар**,
який додає інтеграцію з React: кеш, Suspense, провайдери, інструменти розробника,
хуки для кількох бекендів. Для застосунків на Vue / Svelte / Solid / Angular / Lit
обгортайте виклики `netron-browser` безпосередньо в примітиви реактивності вашого фреймворку.

## Детальні огляди {#deep-dives}

Тематичні довідники:

- [Транспорти](./transports.md) — вибір кінцевої точки HTTP або WebSocket, вибір у React і поведінка повторного підключення
- [Проміжне ПЗ (middleware)](./middleware.md) — триетапний конвеєр, вбудоване проміжне ПЗ, власне проміжне ПЗ
- [Кешування](./caching.md) — LRU-кеш, stale-while-revalidate, інвалідація за тегами
- [Менеджер автентифікації](./auth.md) — ротація токенів, синхронізація між вкладками, тайм-аут неактивності
- [Кілька бекендів](./multi-backend.md) — `MultiBackendProvider`, маршрутизація, хуки для кожного бекенда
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

## Швидкий старт — кілька бекендів {#quick-start--multi-backend}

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

## Дивіться також {#see-also}

- [Інтеграція Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  допоміжні реекспорти через Prism
- [Titan / Netron](../../titan/netron.md) — серверна частина
- [Архітектура](../../titan/concepts/architecture.md) — повна
  картина всього стека
