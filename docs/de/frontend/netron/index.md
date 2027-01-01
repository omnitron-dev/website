---
sidebar_position: 1
id: "de/frontend/netron/index"
slug: "/de/docs/frontend/netron"
title: "Übersicht"
description: "Browserseitiges Netron-RPC — netron-browser + netron-react."
locale: "de"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron im Browser {#netron-in-the-browser}

> **Hinweis zum serverseitigen Netron:** Der Server befindet sich in
> Titan selbst unter `@omnitron-dev/titan/netron` — einschließlich aller
> vier Transporte (HTTP / WebSocket / TCP / Unix). Sie müssen
> kein separates Paket für den Server installieren. Dieser Abschnitt
> behandelt ausschließlich die **browserseitigen** Clients.

Zwei Pakete decken die Browserseite von Netron RPC ab:

| Paket | Rolle | Framework |
| ----- | ----- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Transport-Layer — HTTP, WebSocket, Middleware, Auth, Multi-Backend | **Framework-agnostisch** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React-spezifische Hooks, Provider, Cache, Devtools | **Nur React** |

Für React-Apps installieren Sie beide Pakete. Für Nicht-React-Apps installieren Sie
nur `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Wie sie zusammenhängen {#how-they-relate}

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

**`netron-browser` bildet die Grundlage** und funktioniert in jeder
JavaScript-Umgebung. **`netron-react` ist eine optionale Schicht**,
die React-Integration hinzufügt: Cache, Suspense, Provider, Devtools sowie
Multi-Backend-Hooks. Bei Vue-, Svelte-, Solid-, Angular- oder Lit-Apps
kapseln Sie `netron-browser`-Aufrufe direkt in den Reaktivitätsprimitiven Ihres Frameworks.

## Vertiefungen {#deep-dives}

Themenspezifische Referenzen:

- [Transporte](./transports.md) — Auswahl eines HTTP- oder WebSocket-Endpunkts, React-Auswahl und Reconnect-Verhalten
- [Middleware](./middleware.md) — dreistufige Pipeline, integrierte Middleware, benutzerdefinierte Middleware
- [Caching](./caching.md) — LRU-Cache, Stale-While-Revalidate, Tag-Invalidierung
- [Auth-Manager](./auth.md) — Token-Rotation, Cross-Tab-Synchronisation, Inaktivitäts-Timeout
- [Multi-Backend](./multi-backend.md) — `MultiBackendProvider`, Routing, Backend-spezifische Hooks
- [Fehlerbehandlung](./errors.md) — typisierte Fehler, Retry-Klassifizierung, Circuit Breaker
- [Testing](./testing.md) — TestNetronProvider, Integrationsmuster
- [SSR](./ssr.md) — Dehydration / Hydration

## Schnellstart — einzelnes Backend {#quick-start--single-backend}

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

## Schnellstart — Multi-Backend {#quick-start--multi-backend}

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

## Siehe auch {#see-also}

- [Prism / Netron-Integration](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  Re-Export-Hilfsfunktionen über Prism
- [Titan / Netron](../../titan/netron.md) — Serverseite
- [Architektur](../../titan/concepts/architecture.md) — vollständiges
  Stack-übergreifendes Gesamtbild
