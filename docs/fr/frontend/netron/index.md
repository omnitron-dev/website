---
sidebar_position: 1
id: "fr/frontend/netron/index"
slug: "/fr/docs/frontend/netron"
title: "Vue d'ensemble"
description: "Netron RPC côté navigateur — netron-browser + netron-react."
locale: "fr"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron dans le navigateur {#netron-in-the-browser}

> **Remarque concernant Netron côté serveur :** le serveur réside
> directement dans Titan à l'adresse `@omnitron-dev/titan/netron` — incluant les
> quatre transports (HTTP / WebSocket / TCP / Unix). Vous n'installez
> pas de paquet distinct pour le serveur. Cette section
> couvre uniquement les clients **côté navigateur**.

Deux paquets couvrent le côté navigateur de Netron RPC :

| Paquet | Rôle | Framework |
| ------ | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Couche de transport — HTTP, WebSocket, middleware, authentification, multi-backend | **Indépendant du framework** — JS natif, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hooks, fournisseurs, cache et outils de développement spécifiques à React | **React uniquement** |

Pour les applications React, installez les deux. Pour les applications non-React, installez uniquement `netron-browser` :

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Articulation entre les paquets {#how-they-relate}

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

**`netron-browser` constitue le socle** et fonctionne dans n'importe quel environnement JavaScript. **`netron-react` est une couche optionnelle** qui ajoute l'intégration React : cache, Suspense, fournisseurs, outils de développement et hooks multi-backend. Pour les applications Vue / Svelte / Solid / Angular / Lit, encapsulez directement les appels à `netron-browser` dans les primitives de réactivité de votre framework.

## Guides approfondis {#deep-dives}

Références thématiques :

- [Transports](./transports.md) — choisir un point de terminaison HTTP ou WebSocket, sélection React et comportement de reconnexion
- [Middleware](./middleware.md) — pipeline en trois étapes, middlewares intégrés, middlewares personnalisés
- [Mise en cache](./caching.md) — cache LRU, stale-while-revalidate, invalidation par étiquettes
- [Gestionnaire d'authentification](./auth.md) — rotation des jetons, synchronisation entre onglets, délai d'inactivité
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`, routage, hooks par backend
- [Gestion des erreurs](./errors.md) — erreurs typées, classification des nouvelles tentatives, coupe-circuit
- [Tests](./testing.md) — TestNetronProvider, modèles d'intégration
- [SSR](./ssr.md) — déshydratation / hydratation

## Démarrage rapide — backend unique {#quick-start--single-backend}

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

## Démarrage rapide — multi-backend {#quick-start--multi-backend}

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

## Voir aussi {#see-also}

- [Intégration Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) — aides de réexportation via Prism
- [Titan / Netron](../../titan/netron.md) — côté serveur
- [Architecture](../../titan/concepts/architecture.md) — vue d'ensemble sur toute la pile
