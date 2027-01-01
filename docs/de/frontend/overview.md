---
sidebar_position: 1
id: "de/frontend/overview"
slug: "/de/docs/frontend/overview"
title: "Frontend-Übersicht"
description: "Drei Pakete, die alles Browserseitige in einer Titan-App abdecken."
locale: "de"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Frontend-Übersicht {#frontend-overview}

> Das **serverseitige** Netron befindet sich direkt in Titan
> (`@omnitron-dev/titan/netron`, einschließlich aller vier
> Transporte). Dieser Abschnitt behandelt die **Browserseite**.

Browserseitige Pakete:

| Paket | Rolle | Framework | Größe |
| ----- | ----- | --------- | ----- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-Transport (HTTP + WebSocket), Middleware, Auth, Multi-Backend-Pool | **Framework-agnostisch** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-Hooks, Query-/Mutation-Cache, Auth-Guards, Devtools | **Nur React** — optionale Schicht auf Basis von netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Designsystem: MUI-v9-Komponenten, Blöcke, Layouts, Formulare, Hooks | **Nur React** (MUI v9 basiert auf React) — optional | Hängt von den ausgewählten Komponenten und Peers ab; ungenutzte Module werden verworfen |

`netron-browser` funktioniert überall. Fügen Sie `netron-react` + `prism`
**nur** bei React-Apps hinzu. Für Vue / Svelte / Solid / Angular / Lit
verwenden Sie `netron-browser` direkt und kapseln Aufrufe in den
Reaktivitätsprimitiven Ihres Frameworks.

## Zusammenspiel der Pakete {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Ein typischer Bildschirm:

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

Drei Pakete, ein Bildschirm, keine Codegenerierung.

## End-to-End-Typen {#end-to-end-types}

Es gibt keine Schemadatei, keinen Codegen-Schritt und keine manuelle Synchronisierung. Der
TypeScript-Compiler ist die maßgebliche Quelle (Source of Truth):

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

Eine Änderung der Methodensignatur auf dem Server lässt den Build bei
jedem Aufrufer im selben `tsc`-Durchlauf fehlschlagen.

## Eine App von Grund auf verdrahten {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Der Router rendert die ausgewählte Seite innerhalb der Netzwerk-, Authentifizierungs- und Theme-Provider. `useService` ruft Services auf, die vom verbundenen Backend bereitgestellt werden. Die Auth-API besteht aus `login` / `logout`
(über `useAuth()`) mit den Route-Guards `<AuthGuard>` / `<GuestGuard>` /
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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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
| Schema-basierte Formulare | `@omnitron-dev/prism/forms` |
| Persistierter UI-Zustand (Sidebar geöffnet, Dark Mode) | `@omnitron-dev/prism/state` |
| Reine React-Hooks (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Typsicherer RPC-Aufruf innerhalb einer Komponente | `useService` aus `@omnitron-dev/netron-react` |
| Live-Daten über WebSocket | `useSubscription` aus `@omnitron-dev/netron-react` |
| Anmelde-Flow + Route-Guards | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Multi-Backend-Setup | `MultiBackendProvider` aus `@omnitron-dev/netron-react` |
| Roher RPC-Client (ohne React) | `createClient` aus `@omnitron-dev/netron-browser` |
| Tab-übergreifende Auth-Synchronisierung | `AuthenticationClient` aus `@omnitron-dev/netron-browser` |
| Cache, Retry, Circuit Breaker | `@omnitron-dev/netron-browser` (Fluent-HTTP-Schnittstelle) / `@omnitron-dev/netron-http-core` |

## Bundle-Strategie {#bundle-strategy}

| Phase | Bundle-Ziel |
| ----- | ----------- |
| First Paint (Auth-Bildschirm) | Laden des Auth-Bildschirms und seiner Provider |
| Authentifizierte Shell | Hinzufügen des Dashboard-Layouts und der gemeinsamen Navigation nach der Authentifizierung |
| Pro-Route-Seite | Lazy Loading mit `React.lazy()` und Messung der erzeugten Route-Chunks |
| Diagramme / Editor / Karten | Laden von Engines und Styles zusammen mit den Routen, die sie verwenden |

Benannte Importe aus dem Root-Einstiegspunkt und `@omnitron-dev/prism/components` verwerfen ungenutzte
Module. Öffentliche Subpaths wie `components/card`, `components/chart`,
`components/map`, `components/editor` und `components/emoji-picker` stehen ebenfalls
für explizite Komposition und Lazy Loading zur Verfügung. Nur deklarierte Exporte sind
öffentlich; es gibt kein Wildcard-Mapping aus jedem Quellverzeichnis.

Importieren Sie bei Bedarf den dokumentierten CSS-Einstiegspunkt der jeweiligen Komponente. CSS verbleibt in der
Produktionsausgabe. Die Paketarchiv-Prüfung stellt sicher, dass ein einfacher `Card`-
Consumer keine optionalen Engines beibehält und dass ausgewählte Kalender-, Karten- und
Stylesheet-Abhängigkeiten erhalten bleiben. Sie gibt kein anwendungsweites Größenversprechen:
Messen Sie initiale Anfragen, Route-Chunks und gemeinsame Peer-Abhängigkeiten im tatsächlichen
Produktions-Build.

## Produktionsreferenz {#production-reference}

Die Omnitron Console (`apps/omnitron/webapp/`) ist vollständig
auf diesen drei Paketen aufgebaut. ~20 Seiten, Multi-Backend, vollständiges RBAC,
Echtzeit-Subscriptions, Devtools — siehe
[Console](../omnitron/console.md) für die Routenübersicht.

## Weiterlesen {#read-on}

- [Prism](./prism/index.md) — Das Designsystem im Detail
- [netron-browser](./netron/browser.md) — Der Transport-Client
- [netron-react](./netron/react.md) — React-Hooks
