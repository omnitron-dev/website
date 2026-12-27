---
sidebar_position: 1
id: "tr/frontend/netron/index"
slug: "/tr/docs/frontend/netron"
title: "Genel Bakış"
description: "Tarayıcı taraflı Netron RPC — netron-browser + netron-react."
locale: "tr"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Tarayıcıda Netron {#netron-in-the-browser}

> **Sunucu taraflı Netron hakkında not:** Sunucu, dört aktarım türünün
> tamamıyla (HTTP / WebSocket / TCP / Unix) birlikte doğrudan Titan
> içinde `@omnitron-dev/titan/netron` altında yer alır. Sunucu için ayrı
> bir paket kurmanız gerekmez. Bu bölüm yalnızca **tarayıcı taraflı**
> istemcileri kapsar.

Netron RPC'nin tarayıcı tarafını iki paket kapsar:

| Paket | Rol | Çatı |
| ----- | --- | ---- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Aktarım katmanı — HTTP, WebSocket, ara yazılım (middleware), kimlik doğrulama, çoklu arka uç | **Çatıdan bağımsız** — saf JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React'e özgü kancalar (hooks), sağlayıcılar, önbellek, devtools | **Yalnızca React** |

React uygulamaları için her ikisini de kurun. React olmayan uygulamalar için yalnızca `netron-browser` kurun:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## İlişkileri {#how-they-relate}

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

**`netron-browser` temeldir** ve her JavaScript ortamında çalışır. **`netron-react` isteğe bağlı bir katmandır** ve React entegrasyonunu ekler: önbellek, suspense, sağlayıcılar, devtools, çoklu arka uç kancaları. Vue / Svelte / Solid / Angular / Lit uygulamaları için `netron-browser` çağrılarını doğrudan kendi çatınızın reaktivite ilkeleriyle sarmalayın.

## Derinlemesine incelemeler {#deep-dives}

Konu odaklı referanslar:

- [Aktarımlar](./transports.md) — HTTP veya WebSocket uç noktası seçimi, React seçimi ve yeniden bağlanma davranışı
- [Ara yazılım](./middleware.md) — üç aşamalı ardışık düzen, yerleşik ara yazılımlar, özel ara yazılım
- [Önbellekleme](./caching.md) — LRU önbelleği, stale-while-revalidate, etiket geçersiz kılma
- [Kimlik doğrulama yöneticisi](./auth.md) — belirteç (token) rotasyonu, sekmeler arası senkronizasyon, hareketsizlik zaman aşımı
- [Çoklu arka uç](./multi-backend.md) — `MultiBackendProvider`, yönlendirme, arka uç başına kancalar
- [Hata yönetimi](./errors.md) — tiplenmiş hatalar, yeniden deneme sınıflandırması, devre kesici (circuit breaker)
- [Test etme](./testing.md) — TestNetronProvider, entegrasyon örüntüleri
- [SSR](./ssr.md) — dehidrasyon / hidrasyon

## Hızlı başlangıç — tekil arka uç {#quick-start--single-backend}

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

## Hızlı başlangıç — çoklu arka uç {#quick-start--multi-backend}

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

## Ayrıca bakınız {#see-also}

- [Prism / Netron entegrasyonu](../prism/index.md#netron-integration--omnitron-devprismnetron) — Prism üzerinden yeniden dışa aktarma yardımcıları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Mimari](../../titan/concepts/architecture.md) — tam yığınlar arası genel görünüm
