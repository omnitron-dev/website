---
sidebar_position: 8
id: "fr/frontend/netron/multi-backend"
slug: "/fr/docs/frontend/netron/multi-backend"
title: "Architecture multi-backend"
description: "Un seul frontend, plusieurs serveurs Netron — routage, hooks et composants."
locale: "fr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Architecture multi-backend {#multi-backend}

Lorsque l'application communique avec plusieurs backends Netron — un cas typique dans une architecture en éventail (*fan-out*) — créez un client pour l'ensemble d'entre eux et transmettez-le à `MultiBackendProvider`.

Deux caractéristiques découlent de la structure de ce client et méritent d'être connues avant d'aborder les exemples. Les backends résident derrière **une seule `baseUrl`, séparés par chemin** — une passerelle exposant `/auth`, `/media` et `/streams` en dessous, plutôt qu'un client par nom d'hôte. De plus, le fournisseur (*provider*) ne crée pas le client : il reçoit celui que vous avez créé, ce qui permet d'utiliser ce même client en dehors de React (un worker, une passe SSR, un test) sans configuration supplémentaire.

## Configuration {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Un motif sous forme de chaîne correspond par **préfixe**, et non comme un glob — voir [Motifs de routage](#routing-patterns). Un appel qui ne correspond à aucun motif est dirigé vers `defaultBackend` ; aucune exception n'est levée.

## Backend par défaut {#default-backend}

`defaultBackend` est la destination de tout appel non routé, et il est indispensable en pratique — sans lui, le premier backend de la configuration est utilisé, ce qui fait dépendre la solution de repli de l'ordre des clés.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Tout ce qui ne correspond à aucune règle est routé vers `defaultBackend`. Cela s'avère utile lorsque la majorité des services résident sur un seul backend et que quelques-uns en sont extraits.

## Hooks de service par backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` cible explicitement un backend ; la correspondance de motifs du routeur est contournée. Lorsque `autoConnect: true` est passé à `useBackend` ou `useBackendService`, la reconnexion automatique s'arrête si ce backend a déjà enregistré une erreur de refus de connexion (`backendState?.error`), ce qui évite des boucles de reconnexion infinies ; appelez explicitement `connect()` pour réessayer après un refus.

## `useService` routé {#routed-useservice}

Lorsque vous utilisez la forme routée, le routeur détermine le backend à partir du nom du service :

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

La forme basée sur le routeur est recommandée — les composants n'ont pas à savoir sur quel backend réside un service ; la configuration de routage fait office de contrat.

## Hooks par backend {#per-backend-hooks}

| Hook | Rôle |
| ---- | ---- |
| `useBackend(name)` | Obtenir le client typé du backend par son nom |
| `useBackendConnectionState(name)` | État de connexion d'un backend donné |
| `useBackendService(backend, service)` | Service typé issu d'un backend spécifique |
| `useBackendQuery(backend, query)` | Requête ciblant un backend spécifique |
| `useBackendMutation(backend, mutation)` | Mutation ciblant un backend spécifique |
| `useAllBackendsConnected()` | Vrai si et seulement si tous les backends sont connectés |
| `useAnyBackendConnected()` | Vrai si et seulement si au moins un backend est connecté |
| `useMultiBackendContext()` | Valeur complète du contexte (avancé) |
| `useMultiBackendConnectionState()` | États de connexion de tous les backends |

## Rendu conditionné par la connexion {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Utilisez `RequireAllBackends` ou `RequireAnyBackend` pour vérifier chaque backend du fournisseur. Pour un sous-ensemble nommé, passez `backends` et `requireAll` à `MultiBackendConnectionAware`. Ses enfants sont rendus dès que la condition sélectionnée est satisfaite lorsque vous fournissez un composant de repli pour l'état déconnecté.

## Authentification par backend {#per-backend-auth}

La propriété `auth` d'un backend accepte une instance d'`AuthenticationClient` que vous avez déjà créée, ou des `AuthOptions` permettant au client d'en créer une :

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Omettre `auth` est la façon de laisser un backend sans authentification ; il n'existe pas d'option `auth: false`.

Ne partagez un `AuthenticationClient` entre backends que lorsqu'ils acceptent les mêmes identifiants. Attribuez des clients distincts aux identités distinctes. L'exemple conserve le jeton en mémoire. Utilisez un adaptateur `LocalTokenStorage` explicite lorsque l'application nécessite une persistance dans le navigateur.

## Contrôles de santé {#health-checks}

`BackendPool` — la couche sous-jacente au client — peut sonder ses backends : `enableHealthChecks` (désactivé par défaut) et `healthCheckInterval` (30s). Ce mécanisme apporte de **l'observabilité, pas du basculement automatique**.

Rien dans la bibliothèque ne lit l'indicateur résultant : `invoke(backend, service, method)` reçoit le nom du backend de la part de l'appelant, il n'y a donc aucune décision de routage qu'un résultat de contrôle de santé puisse modifier. Les seuls consommateurs sont les méthodes publiques `getHealthyBackends()` / `getUnhealthyBackends()` — utiles pour un indicateur d'état, et l'endroit où implémenter vous-même une logique de basculement.

Il n'y a donc ni table de correspondance `failover`, ni politique `onUnhealthy`, ni file d'attente de requêtes. Un appel vers un backend indisponible échoue comme n'importe quel autre appel.

:::note{title="La même option a une signification différente côté serveur"}
Le module multi-backend de `@omnitron-dev/titan` effectue bien un routage selon l'état de santé — il ignore les backends marqués comme défaillants et dispose d'un disjoncteur (*circuit breaker*). Un même nom d'option, deux paquets dans le même monorepo, et celui côté navigateur ne prend aucune décision.
:::

## Cache partagé {#shared-cache}

Le moteur de requêtes du fournisseur possède un unique `QueryCache` partagé entre tous les backends, borné par `cacheOptions` (`MultiBackendQueryEngineConfig`, qui étend `QueryLimits` avec `maxConcurrent` à `16` par défaut et `maxQueued` à `256` par défaut). Les clés de cache distinguent les entrées — encodez le backend dans la clé (par ex. `['auth', 'users', 'getUser', 'u_42']`) lorsqu'un même nom de service existe sur plusieurs backends.

`MultiBackendProvider` s'abonne à `client.onQueryScopeChange` (qui surveille les instances `AuthenticationClient` configurées et les changements de configuration des backends) et accepte également une prop explicite `cacheScope?: string | number` pour les limites au niveau applicatif (telles qu'un locataire, une organisation ou une révision de permissions — ne passez jamais de jetons). Lorsque la portée d'authentification ou `cacheScope` change, le fournisseur crée un nouveau `MultiBackendQueryEngine` sans déconnecter ni rouvrir les connexions de transport (`pendingConnections` et la propriété du transport restent strictement liées à `client`).

Invalidation inter-backends — le client ponté invalide les entrées sur le cache partagé :

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pool de backends (sans React) {#backend-pool-no-react}

Pour du JavaScript standard / des web workers / du SSR :

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Pour atteindre un backend par son nom plutôt que par routage, `client.backend('media')` renvoie son `BackendClient`. Importer `createMultiBackendClient` / `MultiBackendClient` depuis `@omnitron-dev/netron-browser/client/multi-backend` (ou `BackendClient` depuis `@omnitron-dev/netron-browser/client/backend`) diffère le chargement du transport afin que seul le module client HTTP ou WebSocket configuré soit importé dynamiquement lors du premier `connect()` / `invoke()`, en partageant l'initialisation concurrente et en annulant les imports en attente (`DOMException('Backend disconnected', 'AbortError')`) si `disconnect()` ou `destroy()` est exécuté avant la fin. L'identité du constructeur est préservée entre la racine, `/client`, `/client/backend` et `/client/multi-backend`. `BackendPool` — la couche inférieure — n'est que le registre : `get(name)`, `connect(name)`, `connectAll()`, sans aucun routage propre.

`MultiBackendProvider` reçoit ce même client — le routage réside dans le client, tandis que le fournisseur ajoute la logique d'abonnement React. Cette séparation explique pourquoi le client ci-dessus fonctionne tel quel dans un worker ou lors d'une passe SSR.

## Motifs de routage {#routing-patterns}

Il ne s'agit pas de globs. Un motif sous forme de chaîne correspond par **préfixe** (ou exactement) ; tout besoin plus expressif passe par une `RegExp`. Les motifs sont testés dans l'ordre du tableau et la première correspondance l'emporte — la longueur n'entre pas en jeu.

| Motif | Correspond à | Ne correspond pas à |
| ----- | ------------ | ------------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ce nom exact, ainsi que tout ce qui commence par lui | — |

`'users.*'`, `'*.public'` et `'**'` sont ici de simples chaînes ordinaires : `*` n'a aucune signification particulière, de sorte que `'users.*'` ne correspond qu'à un service nommé littéralement `users.*…`. Pour « tout le reste », définissez `defaultBackend` — c'est le repli par défaut, et il s'applique chaque fois qu'aucun mappage explicite ni aucun motif n'a correspondu.

Ordre de résolution : `routing.services` (correspondance exacte, l'emporte d'emblée) → `routing.patterns` (dans l'ordre) → `defaultBackend`.

Il n'existe pas de forme sous forme de fonction : `routing` accepte `services` et `patterns`, et un motif `RegExp` constitue la porte de sortie pour tout ce qu'un préfixe ne peut pas exprimer.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Intégration avec Prism {#prism-integration}

`@omnitron-dev/prism/netron` réexporte `MultiBackendProvider` directement depuis `@omnitron-dev/netron-react` (ainsi que `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` et les hooks Netron) sous la forme d'une surface d'importation unique aux côtés des composants d'interface utilisateur et de garde d'authentification de Prism :

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Il s'agit d'une réexportation directe au comportement identique à `MultiBackendProvider` de `@omnitron-dev/netron-react` — montez `<PrismProvider>` séparément pour la gestion des thèmes et des paramètres de Prism.

## Bonnes pratiques {#best-practices}

- **Un seul `MultiBackendProvider` par application**, monté à la racine.
- **La configuration de routage est le contrat.** Les composants ne devraient pas savoir quel backend ils sollicitent.
- **Faites correspondre les frontières des backends à des périmètres logiques.** Ne découpez pas arbitrairement ; séparez lorsque la mise à l'échelle, la responsabilité ou le cycle de vie diffèrent réellement.
- **`AuthenticationClient` partagé** entre les backends dans les architectures en éventail (*fan-out*).
- **`RequireBackendConnection`** pour les routes qui nécessitent qu'un backend précis soit disponible — une expérience utilisateur qui échoue rapidement vaut mieux qu'un état de chargement mystérieux.
- **Gérez l'indisponibilité d'un backend là où vous pouvez agir.** Le client ne redirige pas les requêtes hors d'un backend défaillant ; un composant qui doit survivre à la perte d'un backend doit donc prévoir sa propre solution de repli.

## Anti-patrons {#anti-patterns}

- **Un `MultiBackendProvider` par route.** Fait perdre le partage des connexions et du cache ; provoque une reconnexion à chaque changement de route.
- **Un `AuthenticationClient` par backend** dans une architecture en éventail (*fan-out*). Multiplie les instances, désynchronise les jetons et empêche la propagation de la déconnexion.
- **Un motif attrape-tout.** Il n'y a pas de syntaxe glob pour en écrire un, et `defaultBackend` joue déjà le rôle de solution de repli.
- **Coder en dur les noms de backends dans les composants.** Utilisez `useService` (routé) afin que les composants restent indépendants du transport.

## Voir aussi {#see-also}

- [netron-react](./react.md) — équivalents pour un seul backend
- [Gestionnaire d'authentification](./auth.md) — authentification partagée entre backends
- [Mise en cache](./caching.md) — cache partagé entre backends
- [Transports](./transports.md) — transport par backend
