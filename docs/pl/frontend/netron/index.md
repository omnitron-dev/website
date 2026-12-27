---
sidebar_position: 1
id: "pl/frontend/netron/index"
slug: "/pl/docs/frontend/netron"
title: "Przegląd"
description: "Netron RPC po stronie przeglądarki — netron-browser + netron-react."
locale: "pl"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron w przeglądarce {#netron-in-the-browser}

> **Uwaga dotycząca Netron po stronie serwera:** serwer znajduje się
> bezpośrednio w samym Titan pod ścieżką `@omnitron-dev/titan/netron` —
> wraz ze wszystkimi czterema transportami (HTTP / WebSocket / TCP / Unix).
> Nie instalujesz osobnego pakietu dla serwera. Ta sekcja opisuje
> wyłącznie klientów **po stronie przeglądarki**.

Obsługę Netron RPC po stronie przeglądarki zapewniają dwa pakiety:

| Pakiet | Rola | Framework |
| ------ | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Warstwa transportowa — HTTP, WebSocket, middleware, uwierzytelnianie, obsługa wielu backendów | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Dedykowane dla Reacta hooki, providery, pamięć podręczna, narzędzia deweloperskie | **Tylko React** |

W aplikacjach React instalujesz oba pakiety. W aplikacjach nieopartych
na Reacie zainstaluj tylko `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Jak są ze sobą powiązane {#how-they-relate}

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

**`netron-browser` stanowi fundament** i działa w dowolnym
środowisku JavaScript. **`netron-react` to opcjonalna warstwa**
dodająca integrację z Reactem: pamięć podręczną, Suspense, providery,
narzędzia deweloperskie oraz hooki dla wielu backendów. W aplikacjach
Vue / Svelte / Solid / Angular / Lit opakuj wywołania `netron-browser`
bezpośrednio w prymitywy reaktywności używanego frameworka.

## Szczegółowe zagadnienia {#deep-dives}

Dokumentacja tematyczna:

- [Transporty](./transports.md) — wybór punktu końcowego HTTP lub WebSocket, wybór po stronie Reacta i zachowanie przy ponownym łączeniu
- [Middleware](./middleware.md) — potok trójfazowy, wbudowane middleware, własne middleware
- [Buforowanie](./caching.md) — pamięć podręczna LRU, stale-while-revalidate, unieważnianie za pomocą tagów
- [Menedżer uwierzytelniania](./auth.md) — rotacja tokenów, synchronizacja między kartami, limit czasu bezczynności
- [Obsługa wielu backendów](./multi-backend.md) — `MultiBackendProvider`, routing, hooki dla poszczególnych backendów
- [Obsługa błędów](./errors.md) — typowane błędy, klasyfikacja ponownych prób, wyłącznik obwodu (circuit breaker)
- [Testowanie](./testing.md) — TestNetronProvider, wzorce testów integracyjnych
- [SSR](./ssr.md) — dehydratacja / hydratacja

## Szybki start — pojedynczy backend {#quick-start--single-backend}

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

## Szybki start — wiele backendów {#quick-start--multi-backend}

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

## Zobacz także {#see-also}

- [Integracja Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  helpery reeksportujące przez Prism
- [Titan / Netron](../../titan/netron.md) — strona serwera
- [Architektura](../../titan/concepts/architecture.md) — pełny obraz całego
  stosu technologicznego
