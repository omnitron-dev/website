---
sidebar_position: 1
id: "it/frontend/overview"
slug: "/it/docs/frontend/overview"
title: "Panoramica frontend"
description: "Tre pacchetti che coprono tutto il lato browser in un'app Titan."
locale: "it"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Panoramica frontend {#frontend-overview}

> Il Netron **lato server** risiede all'interno di Titan stesso
> (`@omnitron-dev/titan/netron`, inclusi tutti e quattro i
> trasporti). Questa sezione copre il **lato browser**.

Pacchetti lato browser:

| Pacchetto | Ruolo | Framework | Dimensione |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Trasporto RPC (HTTP + WebSocket), middleware, autenticazione, pool multi-backend | **Indipendente dal framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hook React, cache per query/mutation, guardie di autenticazione, devtools | **Solo React** — livello opzionale sopra netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design system: componenti MUI v9, blocchi, layout, form, hook | **Solo React** (MUI v9 è per React) — opzionale | Dipende dai componenti selezionati e dalle peer dependency; i moduli inutilizzati vengono scartati |

`netron-browser` funziona ovunque. Aggiungi `netron-react` + `prism`
**solo** per le app React. Per Vue / Svelte / Solid / Angular / Lit,
usa direttamente `netron-browser` e incapsula le chiamate nelle primitive
di reattività del tuo framework.

## Come si compongono {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Una schermata tipica:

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

Tre pacchetti, una schermata, nessuna generazione di codice.

## Tipi end-to-end {#end-to-end-types}

Non ci sono file di schema, nessuno step di codegen, nessuna sincronizzazione manuale. Il
compilatore TypeScript è l'unica fonte di verità:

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

Una modifica alla firma di un metodo sul server fa fallire la build su
ogni chiamante nello stesso passaggio di `tsc`.

## Configurare un'app da zero {#wiring-an-app-from-scratch}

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

Il router renderizza la pagina selezionata all'interno dei provider di rete, autenticazione e tema. `useService` chiama i servizi pubblicati dal backend connesso. L'API di autenticazione è `login` / `logout`
(da `useAuth()`) con le guardie di rotta `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — vedi
[netron-react / Autenticazione](./netron/auth.md) per la superficie completa.

## Multi-backend pronto all'uso {#multi-backend-out-of-the-box}

Comunichi con più server Netron? Sostituisci `NetronProvider` con
`MultiBackendProvider`:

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

→ [netron-react / Multi-backend](./netron/react.md#multi-backend-support).

## Cosa si trova dove {#what-lives-where}

| Vuoi… | Usa |
| --------- | --------- |
| Tema, colori, tipografia | `@omnitron-dev/prism/theme` |
| Shell per dashboard / autenticazione / data-grid | `@omnitron-dev/prism/blocks` |
| Layout sidebar + topbar | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Campo di form | `@omnitron-dev/prism` o `@omnitron-dev/prism/components` |
| Form basati su schema | `@omnitron-dev/prism/forms` |
| Stato UI persistente (sidebar aperta, dark mode) | `@omnitron-dev/prism/state` |
| Hook React generici (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Chiamata RPC type-safe in un componente | `useService` da `@omnitron-dev/netron-react` |
| Dati in tempo reale su WebSocket | `useSubscription` da `@omnitron-dev/netron-react` |
| Flusso di accesso + guardie di rotta | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Configurazione multi-backend | `MultiBackendProvider` da `@omnitron-dev/netron-react` |
| Client RPC puro (senza React) | `createClient` da `@omnitron-dev/netron-browser` |
| Sincronizzazione autenticazione tra schede | `AuthenticationClient` da `@omnitron-dev/netron-browser` |
| Cache, retry, circuit breaker | `@omnitron-dev/netron-browser/middleware` |

## Strategia di bundle {#bundle-strategy}

| Fase | Obiettivo del bundle |
| ----- | ----------- |
| First paint (schermata di autenticazione) | Caricare la schermata di autenticazione e i relativi provider |
| Shell autenticata | Aggiungere il layout della dashboard e la navigazione condivisa dopo l'autenticazione |
| Pagina per rotta | Caricare in modo lazy con `React.lazy()` e misurare i chunk di rotta emessi |
| Grafici / editor / mappe | Caricare motori e stili insieme alle rotte che li utilizzano |

Gli import nominati dalla root e da `@omnitron-dev/prism/components` scartano i moduli
inutilizzati. Sottopercorsi pubblici come `components/card`, `components/chart`,
`components/map`, `components/editor` e `components/emoji-picker` sono inoltre
disponibili per la composizione esplicita e il lazy loading. Solo gli export dichiarati sono
pubblici; non esiste una mappatura wildcard da ogni directory sorgente.

Importa l'entry CSS documentato di ciascun componente quando richiesto. Il CSS rimane nell'output
di produzione. Il controllo sull'archivio del pacchetto verifica che un semplice consumer di `Card`
non mantenga motori opzionali e che le dipendenze selezionate per calendario, mappe e
fogli di stile rimangano. Non stabilisce una garanzia sulle dimensioni dell'intera applicazione:
misura le richieste iniziali, i chunk di rotta e le peer dependency condivise nella build
di produzione reale.

## Riferimento di produzione {#production-reference}

La Omnitron Console (`apps/omnitron/webapp/`) è costruita interamente
con questi tre pacchetti. ~20 pagine, multi-backend, RBAC completo,
sottoscrizioni in tempo reale, devtools — vedi
[Console](../omnitron/console.md) per la mappa delle rotte.

## Approfondimenti {#read-on}

- [Prism](./prism/index.md) — il design system nel dettaglio
- [netron-browser](./netron/browser.md) — il client di trasporto
- [netron-react](./netron/react.md) — gli hook React
