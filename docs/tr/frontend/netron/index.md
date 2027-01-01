---
sidebar_position: 1
id: "tr/frontend/netron/index"
slug: "/tr/docs/frontend/netron"
title: "Genel Bakış"
description: "Tarayıcı tarafı Netron RPC — netron-browser + netron-react."
locale: "tr"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Tarayıcıda Netron {#netron-in-the-browser}

> **Sunucu tarafı Netron hakkında not:** sunucu, dört aktarımın tamamı
> (HTTP / WebSocket / TCP / Unix) dahil olmak üzere Titan'ın kendi içinde,
> `@omnitron-dev/titan/netron` konumunda yer alır. Sunucu için ayrı bir paket
> kurmazsınız. Bu bölüm yalnızca **tarayıcı tarafı** istemcileri kapsar.

Netron RPC'nin tarayıcı tarafını iki paket kapsar:

| Paket | Rol | Framework |
| ----- | --- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Aktarım katmanı — HTTP, WebSocket, middleware, kimlik doğrulama, çoklu arka uç | **Framework bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React'e özgü hook'lar, sağlayıcılar, önbellek, geliştirici araçları | **Yalnızca React** |

React uygulamaları için ikisini de kurarsınız. React dışındaki uygulamalar için
yalnızca `netron-browser` kurmanız yeterlidir:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Nasıl ilişkilidirler {#how-they-relate}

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

**`netron-browser` temel katmandır** ve her JavaScript ortamında çalışır.
**`netron-react` ise isteğe bağlı bir katmandır** ve React entegrasyonunu
ekler: önbellek, suspense, sağlayıcılar, geliştirici araçları ve çoklu arka uç
hook'ları. Vue / Svelte / Solid / Angular / Lit uygulamalarında `netron-browser`
çağrılarını doğrudan framework'ünüzün reaktivite ilkeleriyle sarmalayın.

## Derinlemesine incelemeler {#deep-dives}

Konu odaklı referanslar:

- [Aktarımlar](./transports.md) — HTTP veya WebSocket uç noktası seçimi, React seçimi ve yeniden bağlanma davranışı
- [Middleware](./middleware.md) — üç aşamalı veri hattı, yerleşik middleware'ler, özel middleware
- [Önbellekleme](./caching.md) — LRU önbellek, stale-while-revalidate, etiket geçersiz kılma
- [Kimlik doğrulama yöneticisi](./auth.md) — token rotasyonu, sekmeler arası senkronizasyon, hareketsizlik zaman aşımı
- [Çoklu arka uç](./multi-backend.md) — `MultiBackendProvider`, yönlendirme, arka uç başına hook'lar
- [Hata yönetimi](./errors.md) — tiplenmiş hatalar, yeniden deneme sınıflandırması, devre kesici (circuit breaker)
- [Test](./testing.md) — TestNetronProvider, entegrasyon örüntüleri
- [SSR](./ssr.md) — dehidrasyon / hidrasyon

## Hızlı başlangıç — tek arka uç {#quick-start--single-backend}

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

## Ayrıca bakınız {#see-also}

- [Prism / Netron entegrasyonu](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  Prism üzerinden yeniden dışa aktarma yardımcıları
- [Titan / Netron](../../titan/netron.md) — sunucu tarafı
- [Mimari](../../titan/concepts/architecture.md) — tüm yığının
  bütünsel görünümü
