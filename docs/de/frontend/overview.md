---
sidebar_position: 1
id: "de/frontend/overview"
slug: "/de/docs/frontend/overview"
title: "Frontend-Übersicht"
description: "Drei Pakete, die alles Browser-seitige in einer Titan-Anwendung abdecken."
locale: "de"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# Frontend-Übersicht {#frontend-overview}

> Das **serverseitige** Netron läuft direkt in Titan selbst
> (`@omnitron-dev/titan/netron`, einschließlich aller vier
> Transporte). Dieser Abschnitt behandelt die **Browser-Seite**.

Browser-seitige Pakete:

| Paket | Rolle | Framework | Größe |
| ----- | ----- | --------- | ----- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-Transport (HTTP + WebSocket), Middleware, Auth, Multi-Backend-Pool | **Framework-agnostisch** – Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-Hooks, Query-/Mutation-Cache, Auth-Guards, Devtools | **Nur React** – optionale Schicht auf Basis von netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design-System: MUI-v9-Komponenten, Blocks, Layouts, Formulare, Hooks | **Nur React** (MUI v9 ist für React) – optional | Abhängig von den gewählten Komponenten und Peers; ungenutzte Module werden verworfen |

`netron-browser` funktioniert überall. Fügen Sie `netron-react` + `prism`
**nur** bei React-Anwendungen hinzu. Für Vue / Svelte / Solid / Angular / Lit
nutzen Sie `netron-browser` direkt und kapseln die Aufrufe in den
Reaktivitätsprimitiven Ihres Frameworks.

## Wie sie zusammenspielen {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Eine typische Ansicht:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Drei Pakete, eine Ansicht, kein Codegen.

## Durchgängige Typisierung {#end-to-end-types}

Es gibt keine Schema-Datei, keinen Codegen-Schritt und keine manuelle Synchronisierung. Der
TypeScript-Compiler ist die Single Source of Truth:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Eine Änderung einer Methodensignatur auf dem Server lässt den Build bei
jedem Aufrufer im selben `tsc`-Durchlauf fehlschlagen.

## Eine Anwendung von Grund auf verdrahten {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Der Router rendert die ausgewählte Seite innerhalb der Netzwerk-, Authentifizierungs- und Theme-Provider. `useService` ruft Services auf, die vom verbundenen Backend bereitgestellt werden. Die Auth-API besteht aus `login` / `logout`
(aus `useAuth()`) zusammen mit den Route-Guards `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — den vollständigen Funktionsumfang finden Sie unter
[netron-react / Auth](./netron/auth.md).

## Multi-Backend sofort einsatzbereit {#multi-backend-out-of-the-box}

Sie kommunizieren mit mehreren Netron-Servern? Tauschen Sie `NetronProvider` gegen
`MultiBackendProvider` aus:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Multi-Backend](./netron/react.md#multi-backend-support).

## Was sich wo befindet {#what-lives-where}

| Sie möchten… | Greifen Sie zu |
| ------------ | -------------- |
| Theme, Farben, Typografie | `@omnitron-dev/prism/theme` |
| Dashboard- / Auth- / Data-Grid-Shell | `@omnitron-dev/prism/blocks` |
| Sidebar- + Topbar-Layout | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Formularfeld | `@omnitron-dev/prism` oder `@omnitron-dev/prism/components` |
| Schema-bewusste Formulare | `@omnitron-dev/prism/forms` |
| Persistierter UI-Zustand (Sidebar geöffnet, Dark Mode) | `@omnitron-dev/prism/state` |
| Reine React-Hooks (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Typsicherer RPC-Aufruf innerhalb einer Komponente | `useService` aus `@omnitron-dev/netron-react` |
| Live-Daten über WebSocket | `useSubscription` aus `@omnitron-dev/netron-react` |
| Anmelde-Flow + Route-Guards | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Multi-Backend-Setup | `MultiBackendProvider` aus `@omnitron-dev/netron-react` |
| Reiner RPC-Client (ohne React) | `createClient` aus `@omnitron-dev/netron-browser` |
| Tab-übergreifende Auth-Synchronisierung | `AuthenticationClient` aus `@omnitron-dev/netron-browser` |
| Cache, Retry, Circuit Breaker | `@omnitron-dev/netron-browser` (Fluent-HTTP-Schnittstelle) / `@omnitron-dev/netron-http-core` |

## Bundle-Strategie {#bundle-strategy}

| Phase | Bundle-Ziel |
| ----- | ----------- |
| First Paint (Auth-Ansicht) | Die Auth-Ansicht und ihre Provider laden |
| Authentifizierte Shell | Nach der Authentifizierung das Dashboard-Layout und die gemeinsame Navigation hinzufügen |
| Seite pro Route | Mit `React.lazy()` nachladen und die erzeugten Route-Chunks messen |
| Diagramme / Editor / Karten | Engines und Styles mit den Routen laden, die sie verwenden |

Benannte Importe aus dem Root-Paket und `@omnitron-dev/prism/components` verwerfen ungenutzte
Module. Öffentliche Subpaths wie `components/card`, `components/chart`,
`components/map`, `components/editor` und `components/emoji-picker` stehen ebenfalls
für explizite Komposition und Lazy Loading zur Verfügung. Nur deklarierte Exporte sind
öffentlich; es gibt kein Wildcard-Mapping für jedes Quellverzeichnis.

Importieren Sie bei Bedarf den dokumentierten CSS-Einstiegspunkt jeder Komponente. CSS verbleibt im
Produktions-Output. Die Paketarchiv-Prüfung stellt sicher, dass ein einfacher `Card`-
Consumer keine optionalen Engines behält und dass ausgewählte Kalender-, Karten- und
Stylesheet-Abhängigkeiten erhalten bleiben. Sie gibt kein anwendungsweites Größenversprechen ab:
Messen Sie initiale Requests, Route-Chunks und gemeinsame Peer-Abhängigkeiten im tatsächlichen
Produktions-Build.

## Produktionsreferenz {#production-reference}

Die Omnitron Console (`apps/omnitron/webapp/`) ist vollständig
auf diesen drei Paketen aufgebaut. ~20 Seiten, Multi-Backend, vollständiges RBAC,
Echtzeit-Subscriptions, Devtools — siehe
[Console](../omnitron/console.md) für die Routenübersicht.

## Weiterlesen {#read-on}

- [Prism](./prism/index.md) — das Design-System im Detail
- [netron-browser](./netron/browser.md) — der Transport-Client
- [netron-react](./netron/react.md) — React-Hooks
