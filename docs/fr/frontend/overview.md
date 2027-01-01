---
sidebar_position: 1
id: "fr/frontend/overview"
slug: "/fr/docs/frontend/overview"
title: "Vue d’ensemble du frontend"
description: "Trois paquets qui couvrent tout le côté navigateur dans une application Titan."
locale: "fr"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Vue d’ensemble du frontend {#frontend-overview}

> Le Netron **côté serveur** réside directement dans Titan
> (`@omnitron-dev/titan/netron`, y compris les quatre
> transports). Cette section couvre le **côté navigateur**.

Paquets côté navigateur :

| Paquet | Rôle | Framework | Taille |
| ------ | ---- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, authentification, pool multi-backend | **Indépendant du framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 ko gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooks React, cache de requêtes/mutations, gardes d’authentification, outils de développement | **React uniquement** — couche optionnelle au-dessus de netron-browser | ~15 ko gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Système de design : composants MUI v9, blocs, mises en page, formulaires, hooks | **React uniquement** (MUI v9 est basé sur React) — optionnel | Dépend des composants et dépendances paires sélectionnés ; les modules inutilisés sont écartés |

`netron-browser` fonctionne partout. N’ajoutez `netron-react` + `prism`
**que** pour les applications React. Pour Vue / Svelte / Solid / Angular / Lit,
utilisez `netron-browser` directement et encapsulez les appels dans les primitives
de réactivité de votre framework.

## Comment ils s’assemblent {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Un écran typique :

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

Trois paquets, un écran, aucune génération de code.

## Typage de bout en bout {#end-to-end-types}

Il n’y a aucun fichier de schéma, aucune étape de génération de code, aucune synchronisation manuelle. Le
compilateur TypeScript est la source de vérité :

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

Une modification de signature de méthode côté serveur fait échouer la compilation pour
chaque appelant lors de la même passe `tsc`.

## Câbler une application de zéro {#wiring-an-app-from-scratch}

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

Le routeur affiche la page sélectionnée à l’intérieur des fournisseurs réseau, d’authentification et de thème. `useService` appelle les services publiés par le backend connecté. L’API d’authentification repose sur `login` / `logout`
(issus de `useAuth()`) avec les gardes de route `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — consultez
[netron-react / Authentification](./netron/auth.md) pour la surface complète.

## Multi-backend prêt à l’emploi {#multi-backend-out-of-the-box}

Vous communiquez avec plusieurs serveurs Netron ? Remplacez `NetronProvider` par
`MultiBackendProvider` :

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

→ [netron-react / Multi-backend](./netron/react.md#multi-backend-support).

## Où se trouve quoi {#what-lives-where}

| Vous voulez… | Utilisez |
| ------------ | -------- |
| Thème, couleurs, typographie | `@omnitron-dev/prism/theme` |
| Enveloppe tableau de bord / authentification / grille de données | `@omnitron-dev/prism/blocks` |
| Mise en page barre latérale + barre supérieure | `@omnitron-dev/prism/layouts` |
| Carte / Tableau / Tiroir / Champ de formulaire | `@omnitron-dev/prism` ou `@omnitron-dev/prism/components` |
| Formulaires basés sur des schémas | `@omnitron-dev/prism/forms` |
| État d’interface persistant (barre latérale ouverte, mode sombre) | `@omnitron-dev/prism/state` |
| Hooks React simples (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Appel RPC typé dans un composant | `useService` depuis `@omnitron-dev/netron-react` |
| Données en direct via WebSocket | `useSubscription` depuis `@omnitron-dev/netron-react` |
| Parcours de connexion + gardes de route | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Configuration multi-backend | `MultiBackendProvider` depuis `@omnitron-dev/netron-react` |
| Client RPC brut (sans React) | `createClient` depuis `@omnitron-dev/netron-browser` |
| Synchronisation d’authentification entre onglets | `AuthenticationClient` depuis `@omnitron-dev/netron-browser` |
| Cache, réessai, disjoncteur | `@omnitron-dev/netron-browser` (interface HTTP fluide) / `@omnitron-dev/netron-http-core` |

## Stratégie de bundle {#bundle-strategy}

| Étape | Objectif de bundle |
| ----- | ------------------ |
| Premier affichage (écran d’authentification) | Charger l’écran d’authentification et ses fournisseurs |
| Enveloppe authentifiée | Ajouter la mise en page du tableau de bord et la navigation partagée après authentification |
| Page par route | Charger paresseusement avec `React.lazy()` et mesurer les chunks de route générés |
| Graphiques / éditeur / cartes | Charger les moteurs et les styles avec les routes qui les utilisent |

Les imports nommés depuis la racine et `@omnitron-dev/prism/components` écartent les
modules inutilisés. Les sous-chemins publics tels que `components/card`, `components/chart`,
`components/map`, `components/editor` et `components/emoji-picker` sont également
disponibles pour une composition explicite et un chargement paresseux. Seuls les exports déclarés sont
publics ; il n’existe aucun mappage générique depuis chaque répertoire source.

Importez le point d’entrée CSS documenté de chaque composant lorsque cela est requis. Le CSS est conservé dans la
sortie de production. La vérification de l’archive du paquet s’assure qu’un simple consommateur de `Card`
ne retient pas de moteurs optionnels et que les dépendances sélectionnées de calendrier, de carte et de
feuille de style restent présentes. Elle ne fixe pas de promesse de taille à l’échelle de l’application :
mesurez les requêtes initiales, les chunks de route et les dépendances paires partagées dans le véritable
build de production.

## Référence en production {#production-reference}

La Console Omnitron (`apps/omnitron/webapp/`) est entièrement construite
à partir de ces trois paquets. Environ 20 pages, multi-backend, RBAC complet,
abonnements en temps réel, outils de développement — consultez
[Console](../omnitron/console.md) pour la carte des routes.

## Pour aller plus loin {#read-on}

- [Prism](./prism/index.md) — le système de design en détail
- [netron-browser](./netron/browser.md) — le client de transport
- [netron-react](./netron/react.md) — les hooks React
