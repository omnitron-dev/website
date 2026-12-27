---
sidebar_position: 1
id: "id/frontend/netron/index"
slug: "/id/docs/frontend/netron"
title: "Ikhtisar"
description: "Netron RPC sisi browser — netron-browser + netron-react."
locale: "id"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron di browser {#netron-in-the-browser}

> **Catatan tentang Netron sisi server:** server berada di dalam
> Titan sendiri di `@omnitron-dev/titan/netron` — termasuk keempat
> transport (HTTP / WebSocket / TCP / Unix). Anda tidak perlu
> menginstal paket terpisah untuk server. Bagian ini hanya
> membahas klien **sisi browser**.

Dua paket mencakup sisi browser dari Netron RPC:

| Paket | Peran | Framework |
| ----- | ----- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Lapisan transport — HTTP, WebSocket, middleware, auth, multi-backend | **Agnotik framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hook, provider, cache, devtools khusus React | **Khusus React** |

Untuk aplikasi React, Anda menginstal keduanya. Untuk aplikasi non-React, instal
hanya `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Hubungan keduanya {#how-they-relate}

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

**`netron-browser` adalah fondasinya** dan bekerja di lingkungan
JavaScript apa pun. **`netron-react` adalah lapisan opsional**
yang menambahkan perekat React: cache, suspense, provider, devtools,
dan hook multi-backend. Untuk aplikasi Vue / Svelte / Solid / Angular / Lit,
bungkus pemanggilan `netron-browser` langsung di dalam primitif reaktivitas
framework Anda.

## Pembahasan mendalam {#deep-dives}

Referensi yang berfokus pada topik:

- [Transport](./transports.md) — memilih endpoint HTTP atau WebSocket, pemilihan React, dan perilaku penyambungan ulang
- [Middleware](./middleware.md) — pipeline tiga tahap, middleware bawaan, middleware kustom
- [Caching](./caching.md) — cache LRU, *stale-while-revalidate*, invalidasi tag
- [Manajer auth](./auth.md) — rotasi token, sinkronisasi lintas tab, batas waktu ketidakaktifan
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`, perutean, hook per-backend
- [Penanganan error](./errors.md) — error bertipe, klasifikasi percobaan ulang (*retry*), *circuit breaker*
- [Pengujian](./testing.md) — TestNetronProvider, pola integrasi
- [SSR](./ssr.md) — dehidrasi / hidrasi

## Mulai cepat — backend tunggal {#quick-start--single-backend}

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

## Mulai cepat — multi-backend {#quick-start--multi-backend}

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

## Lihat juga {#see-also}

- [Integrasi Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  ekspor ulang helper melalui Prism
- [Titan / Netron](../../titan/netron.md) — sisi server
- [Arsitektur](../../titan/concepts/architecture.md) — gambaran lengkap
  lintas stack
