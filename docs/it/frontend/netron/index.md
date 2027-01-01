---
sidebar_position: 1
id: "it/frontend/netron/index"
slug: "/it/docs/frontend/netron"
title: "Panoramica"
description: "Netron RPC lato browser — netron-browser + netron-react."
locale: "it"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron nel browser {#netron-in-the-browser}

> **Nota su Netron lato server:** il server risiede all'interno di
> Titan stesso in `@omnitron-dev/titan/netron` — inclusi tutti e
> quattro i trasporti (HTTP / WebSocket / TCP / Unix). Non è necessario
> installare un pacchetto separato per il server. Questa sezione
> riguarda esclusivamente i client **lato browser**.

Due pacchetti coprono il lato browser di Netron RPC:

| Pacchetto | Ruolo | Framework |
| --------- | ----- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Livello di trasporto — HTTP, WebSocket, middleware, autenticazione, multi-backend | **Indipendente dal framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hook specifici per React, provider, cache, devtools | **Solo React** |

Per le app React si installano entrambi. Per le app non React si installa
solo `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Come si relazionano {#how-they-relate}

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

**`netron-browser` è la base** e funziona in qualsiasi ambiente
JavaScript. **`netron-react` è un livello opzionale**
che aggiunge il raccordo per React: cache, suspense, provider, devtools,
hook multi-backend. Per app Vue / Svelte / Solid / Angular / Lit,
avvolgi direttamente le chiamate di `netron-browser` nelle primitive
di reattività del tuo framework.

## Approfondimenti {#deep-dives}

Riferimenti dedicati ai singoli argomenti:

- [Trasporti](./transports.md) — scelta di un endpoint HTTP o WebSocket, selezione in React e comportamento di riconnessione
- [Middleware](./middleware.md) — pipeline a tre fasi, middleware integrati, middleware personalizzati
- [Caching](./caching.md) — cache LRU, stale-while-revalidate, invalidazione tramite tag
- [Gestore dell'autenticazione](./auth.md) — rotazione dei token, sincronizzazione tra schede, timeout di inattività
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`, routing, hook per singolo backend
- [Gestione degli errori](./errors.md) — errori tipizzati, classificazione dei retry, circuit breaker
- [Testing](./testing.md) — TestNetronProvider, pattern di integrazione
- [SSR](./ssr.md) — deidratazione / idratazione

## Avvio rapido — backend singolo {#quick-start--single-backend}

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

## Avvio rapido — multi-backend {#quick-start--multi-backend}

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

## Vedi anche {#see-also}

- [Integrazione Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  helper di riesportazione tramite Prism
- [Titan / Netron](../../titan/netron.md) — lato server
- [Architettura](../../titan/concepts/architecture.md) — quadro completo
  dell'intero stack
