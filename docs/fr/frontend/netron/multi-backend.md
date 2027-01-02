---
sidebar_position: 8
id: "fr/frontend/netron/multi-backend"
slug: "/fr/docs/frontend/netron/multi-backend"
title: "Architecture multi-backend"
description: "Un seul frontend, plusieurs serveurs Netron : routage, hooks et composants."
locale: "fr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Architecture multi-backend {#multi-backend}

Lorsque l'application communique avec plusieurs backends Netron — un cas typique dans une architecture en éventail (*fan-out*) — construisez un client pour l'ensemble d'entre eux et transmettez-le à `MultiBackendProvider`.

Deux conséquences découlent de la structure de ce client et méritent d'être connues avant d'aborder les exemples. Les backends résident derrière **une seule `baseUrl`, séparés par chemin** — une passerelle exposant `/auth`, `/media`, `/streams`, et non un client par nom d'hôte. De plus, le fournisseur (*provider*) ne construit pas le client : il reçoit celui que vous avez créé, ce qui permet d'utiliser le même client en dehors de React (un worker, une passe SSR, un test) sans nécessiter une seconde configuration.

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

Un motif sous forme de chaîne de caractères correspond par **préfixe**, et non comme un *glob* — voir [Motifs de routage](#routing-patterns). Un appel qui ne correspond à rien est dirigé vers `defaultBackend` ; il ne lève pas d'exception.

## Backend par défaut {#default-backend}

`defaultBackend` reçoit tout ce qui n'est pas routé, et il est indispensable en pratique : sans lui, le premier backend de la configuration est utilisé, ce qui fait dépendre la solution de repli de l'ordre des clés.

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

Tout ce qui ne correspond à aucune règle est routé vers `defaultBackend`. C'est utile lorsque la plupart des services résident sur un seul backend et que quelques-uns en sont extraits.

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

`useBackendService(backend, service)` s'adresse explicitement à un backend ; la correspondance de motifs du routeur est contournée. Lorsque `autoConnect: true` est passé à `useBackend` ou `useBackendService`, la connexion automatique s'arrête si ce backend a déjà enregistré une erreur de refus de connexion (`backendState?.error`), ce qui évite les boucles de reconnexion infinies ; appelez explicitement `connect()` pour réessayer après un refus.

## `useService` routé {#routed-useservice}

`useService` cible les contextes `<NetronProvider>` à backend unique — l'appeler dans `<MultiBackendProvider>` échoue car `MultiBackendQueryEngine` n'expose pas `invoke()`. Dans `<MultiBackendProvider>`, utilisez `useBackendService(backend, service)` (ou `useBackendQuery` / `useBackendMutation`) lorsque vous ciblez un backend spécifique, ou obtenez un proxy de service résolu par le routeur via `useMultiBackend().client.service<T>(name)` et transmettez son appel à `useQuery` / `useMutation` :

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Le routage via `client.service<T>()` maintient les composants découplés des noms de backends : la configuration de routage reste le contrat.

## Hooks par backend {#per-backend-hooks}

| Hook | Rôle |
| ---- | ---- |
| `useBackend(name)` | Récupérer le client typé du backend par son nom |
| `useBackendConnectionState(name)` | État de connexion d'un backend spécifique |
| `useBackendService(backend, service)` | Service typé provenant d'un backend spécifique |
| `useBackendQuery(backend, query)` | Requête (*query*) ciblant un backend spécifique |
| `useBackendMutation(backend, mutation)` | Mutation ciblant un backend spécifique |
| `useAllBackendsConnected()` | `true` si et seulement si tous les backends sont connectés |
| `useAnyBackendConnected()` | `true` si et seulement si au moins un backend est connecté |
| `useMultiBackendContext()` / `useMultiBackend()` | Valeur complète du contexte (avancé ; `useMultiBackend` est un alias ; les variantes sûres nullables `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` ainsi que les contextes bruts `MultiBackendContext` / `MultiBackendConnectionContext` sont également exportés) |
| `useMultiBackendConnectionState()` | États de connexion de tous les backends |

(`@omnitron-dev/netron-react/hooks` exporte également des alias de hooks pour le contexte par défaut : `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` et `useServiceDefault`.)

## Rendu dépendant de la connexion {#connection-aware-rendering}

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

Utilisez `RequireAllBackends` ou `RequireAnyBackend` pour vérifier chaque backend du fournisseur. Pour un sous-ensemble nommé, passez `backends` et `requireAll` à `MultiBackendConnectionAware`. Ses enfants sont rendus dès que la condition choisie est satisfaite lorsque vous fournissez un composant de repli pour l'état déconnecté.

## Authentification par backend {#per-backend-auth}

L'option `auth` d'un backend accepte une instance de `AuthenticationClient` déjà construite, ou des `AuthOptions` permettant au client d'en construire une :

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

Omettre `auth` permet de laisser un backend sans authentification ; il n'existe pas d'option `auth: false`.

Ne partagez un `AuthenticationClient` entre plusieurs backends que s'ils acceptent les mêmes identifiants. Attribuez des clients distincts à des identités distinctes. L'exemple conserve le jeton en mémoire. Utilisez explicitement un adaptateur `LocalTokenStorage` lorsque l'application nécessite une persistance dans le navigateur.

## Contrôles de santé {#health-checks}

`BackendPool` — la couche sous-jacente au client — peut sonder ses backends via `enableHealthChecks` (désactivé par défaut) et `healthCheckInterval` (30 s). Cela apporte de **l'observabilité, pas du basculement automatique**.

Rien dans la bibliothèque ne lit l'indicateur résultant : `invoke(backend, service, method)` reçoit le nom du backend de l'appelant, donc aucune décision de routage ne dépend d'un résultat de contrôle de santé. Les seuls consommateurs sont les méthodes publiques `getHealthyBackends()` et `getUnhealthyBackends()`, utiles pour un indicateur d'état ou pour implémenter vous-même une bascule.

Il n'y a donc ni table `failover`, ni politique `onUnhealthy`, ni file d'attente de requêtes. Un appel vers un backend hors service échoue comme n'importe quel autre appel.

### Drainage d'un backend nommé {#draining-a-named-backend}

Pour suspendre les nouveaux appels RPC vers un backend spécifique pendant une maintenance ou un retrait tout en laissant les appels en cours se terminer, démarrez-le avec `draining: true` ou appelez `client.setBackendDraining('core', true)` et consultez `client.getBackendStatus('core')` (`BackendAdmission` : `{ draining, inFlight }`) :

- Les nouveaux appels (y compris via des proxys de service obtenus précédemment) échouent immédiatement avec `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), les tentatives de reconnexion HTTP liées à l'authentification ou au réseau s'arrêtent, et le backend est exclu de `getHealthyBackends()` et de `ServiceRouter.isBackendAvailable()`.
- Les services nommés ne sont **jamais** reroutés vers un autre backend.
- `BackendPool.removeBackend` et `BackendPool.updateBackend` retirent immédiatement l'entrée précédente du pool avant d'attendre `destroy()` afin que les proxys conservés ne puissent pas rouvrir de connexion sur un backend de remplacement portant le même nom (`updateBackend` préserve `draining` sauf si `config.draining` est fourni).

### Abonnements WebSocket sous `MultiBackendProvider` {#multi-backend-subscriptions}

Lorsque vous utilisez [`useSubscription`](./react.md#usesubscription--live-data) à l'intérieur de `MultiBackendProvider`, passez `backend: '<ws-backend-name>'` en pointant vers un backend compatible WebSocket (obligatoire sous `MultiBackendProvider`, interdit sous `NetronProvider` à backend unique). Si ce backend s'initialise paresseusement (*lazy*), l'abonnement s'attache automatiquement lors de son premier `connect`.

:::note{title="La même option a un sens différent côté serveur"}
Le multi-backend de `@omnitron-dev/titan` effectue effectivement un routage selon l'état de santé : il ignore les backends marqués comme défaillants et dispose d'un disjoncteur (*circuit breaker*). Un même nom d'option, deux paquets dans le même monorepo, et la version navigateur est celle qui ne prend aucune décision.
:::

## Cache partagé {#shared-cache}

Le moteur de requêtes du fournisseur possède un unique `QueryCache` partagé entre tous les backends, borné par `cacheOptions` (`MultiBackendQueryEngineConfig`, qui étend `QueryLimits` avec `maxConcurrent` à `16` par défaut et `maxQueued` à `256` par défaut). Les clés de cache distinguent les entrées : encodez le backend dans la clé (par exemple `['auth', 'users', 'getUser', 'u_42']`) lorsqu'un même nom de service existe sur plusieurs backends.

`MultiBackendProvider` s'abonne à `client.onQueryScopeChange` (qui surveille les instances `AuthenticationClient` configurées et les changements de configuration des backends) et accepte également une prop explicite `cacheScope?: string | number` pour les frontières applicatives (telles qu'un locataire, une organisation ou une révision de permissions — ne passez jamais de jetons). Lorsque la portée d'authentification ou `cacheScope` change, le fournisseur construit un nouveau `MultiBackendQueryEngine` sans déconnecter ni rouvrir les connexions de transport (`pendingConnections` et la propriété des transports restent strictement liées à `client`).

Invalidation inter-backends — le client relié invalide sur le cache partagé :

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

Pour du JavaScript standard, des Web Workers ou du SSR :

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

Pour joindre un backend par son nom plutôt que par routage, `client.backend('media')` renvoie son `BackendClient`. L'import de `createMultiBackendClient` / `MultiBackendClient` depuis `@omnitron-dev/netron-browser/client/multi-backend` (ou de `BackendClient` depuis `@omnitron-dev/netron-browser/client/backend`) diffère le chargement du transport de sorte que seul le module client HTTP ou WebSocket configuré soit importé dynamiquement lors du premier `connect()` / `invoke()`, en partageant l'initialisation concurrente et en annulant les imports en attente (`DOMException('Backend disconnected', 'AbortError')`) si `disconnect()` ou `destroy()` est exécuté avant. L'identité du constructeur est préservée entre la racine, `/client`, `/client/backend` et `/client/multi-backend`. `BackendPool` — la couche sous-jacente — n'est que le registre : `get(name)`, `connect(name)`, `connectAll()`, sans aucun routage propre.

`MultiBackendProvider` prend ce même client : le routage réside dans le client, et le fournisseur ajoute la glue d'abonnement React. Cette séparation explique pourquoi le client ci-dessus fonctionne tel quel dans un worker ou lors d'une passe SSR.

## Motifs de routage {#routing-patterns}

Ce ne sont pas des *globs*. Un motif sous forme de chaîne correspond par **préfixe** (ou exactement) ; tout besoin plus expressif passe par une `RegExp`. Les motifs sont évalués dans l'ordre du tableau et le premier qui correspond l'emporte — la longueur n'intervient pas.

| Motif | Correspond à | Ne correspond pas à |
| ----- | ------------ | ------------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ce nom exactement, et tout ce qui commence par celui-ci | — |

`'users.*'`, `'*.public'` et `'**'` sont ici de simples chaînes ordinaires : `*` n'a aucune signification particulière, donc `'users.*'` ne correspond qu'à un service nommé littéralement `users.*…`. Pour « tout le reste », définissez `defaultBackend` : c'est la solution de repli, appliquée dès qu'aucun mappage explicite ni aucun motif n'a correspondu.

Ordre de résolution : `routing.services` (correspondance exacte, prioritaire) → `routing.patterns` (dans l'ordre) → `defaultBackend`.

Il n'existe pas de forme fonctionnelle : `routing` accepte `services` et `patterns`, et un motif `RegExp` sert d'échappatoire pour tout ce qu'un préfixe ne peut pas exprimer.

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

`@omnitron-dev/prism/netron` réexporte directement `MultiBackendProvider` depuis `@omnitron-dev/netron-react` (ainsi que `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` et les hooks Netron) en tant que surface d'importation unique aux côtés des composants d'interface et de garde d'authentification de Prism :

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

Il s'agit d'une réexportation directe au comportement identique au `MultiBackendProvider` de `@omnitron-dev/netron-react` — montez `<PrismProvider>` séparément pour les thèmes et les paramètres de Prism.

## Bonnes pratiques {#best-practices}

- **Un seul `MultiBackendProvider` par application**, monté à la racine.
- **La configuration de routage est le contrat.** Les composants ne devraient pas savoir quel backend ils sollicitent.
- **Alignez les frontières des backends sur des domaines logiques.** Ne découpez pas arbitrairement ; séparez lorsque la mise à l'échelle, la responsabilité ou le cycle de vie diffèrent réellement.
- **Un `AuthenticationClient` partagé** entre les backends dans les architectures en éventail (*fan-out*).
- **`RequireBackendConnection`** pour les routes qui nécessitent qu'un backend précis soit actif — une UX d'échec rapide vaut mieux qu'un état de chargement mystérieux.
- **Gérez l'indisponibilité d'un backend là où vous pouvez agir dessus.** Le client ne reroute pas en dehors d'un backend défaillant ; un composant qui doit survivre à sa disparition a besoin de sa propre solution de repli.

## Anti-patterns {#anti-patterns}

- **Un `MultiBackendProvider` par route.** Fait perdre le partage de connexion et le cache, et force une reconnexion à chaque changement de route.
- **Un `AuthenticationClient` par backend** dans une architecture en éventail. Multiplie les instances, désynchronise les jetons et empêche la propagation de la déconnexion.
- **Un motif fourre-tout (*catch-all*).** Il n'y a pas de *glob* pour en écrire un, et `defaultBackend` joue déjà le rôle de repli.
- **Appeler `useService` dans `MultiBackendProvider` ou coder en dur les noms de backends dans les composants.** `useService` est réservé à `<NetronProvider>` à backend unique ; dans `<MultiBackendProvider>`, passez par `useMultiBackend().client.service<T>(name)` ou centralisez les noms de backends dans des hooks métier encapsulant `useBackendService`.

## Voir aussi {#see-also}

- [netron-react](./react.md) — équivalents pour un backend unique
- [Gestionnaire d'authentification](./auth.md) — authentification partagée entre les backends
- [Mise en cache](./caching.md) — cache partagé entre les backends
- [Transports](./transports.md) — transport par backend
