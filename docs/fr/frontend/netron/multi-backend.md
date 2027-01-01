---
sidebar_position: 8
id: "fr/frontend/netron/multi-backend"
slug: "/fr/docs/frontend/netron/multi-backend"
title: "Architecture multi-backend"
description: "Un seul frontend, plusieurs serveurs Netron — routage, hooks et composants."
locale: "fr"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Architecture multi-backend {#multi-backend}

Lorsque l'application communique avec plusieurs backends Netron — cas typique d'une architecture en fan-out — construisez un client pour l'ensemble d'entre eux et transmettez-le à `MultiBackendProvider`.

Deux caractéristiques découlent de la structure de ce client et méritent d'être connues avant d'aborder les exemples. Les backends résident derrière **une seule `baseUrl`, séparés par chemin** — une passerelle exposant `/auth`, `/media`, `/streams` sous une même racine, plutôt qu'un client par nom d'hôte. De plus, le fournisseur ne construit pas le client : il reçoit celui que vous avez créé, ce qui permet d'utiliser ce même client hors de React (dans un worker, lors d'un rendu SSR ou dans un test) sans nécessiter une seconde configuration.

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

Un motif sous forme de chaîne effectue une correspondance par **préfixe**, et non comme un glob — consultez [Motifs de routage](#routing-patterns). Un appel qui ne correspond à aucun motif est dirigé vers `defaultBackend` ; il ne lève pas d'erreur.

## Backend par défaut {#default-backend}

`defaultBackend` reçoit tout appel non routé, et il est indispensable en pratique : sans lui, c'est le premier backend de la configuration qui est utilisé, ce qui rend la solution de repli dépendante de l'ordre des clés.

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

Tout ce qui ne correspond à aucune règle est routé vers `defaultBackend`. C'est particulièrement utile lorsque la majorité des services réside sur un backend principal et que seuls quelques-uns en ont été extraits.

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

`useBackendService(backend, service)` s'adresse explicitement à un backend donné ; la correspondance par motifs du routeur est court-circuitée. Lorsque `autoConnect: true` est passé à `useBackend` ou `useBackendService`, la connexion automatique s'arrête si ce backend a déjà enregistré une erreur de refus de connexion (`backendState?.error`), ce qui évite les boucles de reconnexion infinies ; appelez explicitement `connect()` pour réessayer après un refus.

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

L'approche basée sur le routeur est recommandée : les composants n'ont pas besoin de savoir sur quel backend réside un service ; la configuration de routage fait office de contrat.

## Hooks par backend {#per-backend-hooks}

| Hook | Rôle |
| ---- | ---- |
| `useBackend(name)` | Récupère le client de backend typé par son nom |
| `useBackendConnectionState(name)` | État de connexion d'un backend spécifique |
| `useBackendService(backend, service)` | Service typé issu d'un backend spécifique |
| `useBackendQuery(backend, query)` | Requête (`query`) ciblant un backend spécifique |
| `useBackendMutation(backend, mutation)` | Mutation ciblant un backend spécifique |
| `useAllBackendsConnected()` | Vrai si et seulement si tous les backends sont connectés |
| `useAnyBackendConnected()` | Vrai si et seulement si au moins un backend est connecté |
| `useMultiBackendContext()` / `useMultiBackend()` | Valeur complète du contexte (avancé ; `useMultiBackend` est un alias ; les variantes sûres acceptant `null` `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` et les contextes bruts `MultiBackendContext` / `MultiBackendConnectionContext` sont également exportés) |
| `useMultiBackendConnectionState()` | États de connexion de tous les backends |

(`@omnitron-dev/netron-react/hooks` exporte également des alias de hooks sur le contexte par défaut : `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` et `useServiceDefault`.)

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

Utilisez `RequireAllBackends` ou `RequireAnyBackend` pour vérifier l'ensemble des backends du fournisseur. Pour un sous-ensemble nommé, passez `backends` et `requireAll` à `MultiBackendConnectionAware`. Ses enfants sont rendus dès que la condition choisie est satisfaite lorsque vous fournissez un contenu de repli en cas de déconnexion.

## Authentification par backend {#per-backend-auth}

La propriété `auth` d'un backend accepte soit une instance `AuthenticationClient` que vous avez déjà construite, soit un objet `AuthOptions` permettant au client d'en instancier une :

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

L'omission de `auth` permet de configurer un backend sans authentification ; l'option `auth: false` n'existe pas.

Ne partagez un `AuthenticationClient` entre plusieurs backends que lorsqu'ils acceptent les mêmes identifiants. Attribuez des clients distincts à des identités distinctes. L'exemple conserve le jeton en mémoire. Utilisez un adaptateur `LocalTokenStorage` explicite lorsque l'application nécessite une persistance dans le navigateur.

## Contrôles de santé {#health-checks}

`BackendPool` — la couche sous-jacente au client — peut interroger périodiquement ses backends via `enableHealthChecks` (désactivé par défaut) et `healthCheckInterval` (30 s). Ce mécanisme apporte de **l'observabilité, et non du basculement automatique**.

Rien dans la bibliothèque ne lit l'indicateur résultant : `invoke(backend, service, method)` reçoit le nom du backend de la part de l'appelant, il n'y a donc aucune décision de routage qu'un état de santé puisse modifier. Les seuls consommateurs sont les méthodes publiques `getHealthyBackends()` / `getUnhealthyBackends()` — pratiques pour un indicateur d'état, et point de départ pour implémenter vous-même une bascule de secours.

Il n'existe donc ni table `failover`, ni politique `onUnhealthy`, ni file d'attente de requêtes. Un appel vers un backend indisponible échoue comme n'importe quel autre appel.

### Drainage d'un backend nommé {#draining-a-named-backend}

Pour suspendre les nouveaux appels RPC vers un backend donné lors d'une maintenance ou d'un retrait tout en laissant les appels en cours se terminer, démarrez-le avec `draining: true` ou appelez `client.setBackendDraining('core', true)`, puis consultez `client.getBackendStatus('core')` (`BackendAdmission` : `{ draining, inFlight }`) :

- Les nouveaux appels (y compris via des proxys de service obtenus précédemment) sont immédiatement rejetés avec `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), les nouvelles tentatives HTTP d'authentification ou réseau s'arrêtent, et le backend est exclu de `getHealthyBackends()` ainsi que de `ServiceRouter.isBackendAvailable()`.
- Les services nommés ne sont **jamais** reroutés vers un autre backend.
- `removeBackend` et `updateBackend` retirent immédiatement l'entrée précédente du pool avant d'attendre `destroy()`, afin que les proxys conservés ne puissent pas rouvrir une session sur un backend de remplacement portant le même nom (`updateBackend` préserve `draining`, sauf si `config.draining` est fourni).

### Abonnements WebSocket sous `MultiBackendProvider` {#multi-backend-subscriptions}

Lorsque vous utilisez [`useSubscription`](./react.md#usesubscription--live-data) au sein de `MultiBackendProvider`, passez `backend: '<ws-backend-name>'` en ciblant un backend compatible WebSocket (obligatoire sous `MultiBackendProvider`, interdit sous `NetronProvider` en mode mono-backend). Si ce backend s'initialise de manière paresseuse, l'abonnement s'attache automatiquement lors de son premier `connect`.

:::note{title="La même option a un sens différent côté serveur"}
Le module multi-backend de `@omnitron-dev/titan` effectue bel et bien un routage selon l'état de santé : il ignore les backends marqués comme défaillants et dispose d'un disjoncteur (*circuit breaker*). Un même nom d'option, deux paquets dans le même monorepo, et c'est côté navigateur qu'il ne prend aucune décision.
:::

## Cache partagé {#shared-cache}

Le moteur de requêtes du fournisseur possède un unique `QueryCache` partagé entre tous les backends, borné par `cacheOptions` (`MultiBackendQueryEngineConfig`, qui étend `QueryLimits` avec `maxConcurrent` à `16` par défaut et `maxQueued` à `256` par défaut). Les clés de cache distinguent les entrées — incluez le backend dans la clé (par exemple `['auth', 'users', 'getUser', 'u_42']`) lorsqu'un même nom de service existe sur plusieurs backends.

`MultiBackendProvider` s'abonne à `client.onQueryScopeChange` (en surveillant les instances `AuthenticationClient` configurées et les changements de configuration des backends) et accepte également une prop explicite `cacheScope?: string | number` pour les frontières applicatives (comme un locataire, une organisation ou une révision de permissions — ne passez jamais de jetons). Lorsque la portée d'authentification ou `cacheScope` change, le fournisseur crée un nouveau `MultiBackendQueryEngine` sans fermer ni rouvrir les connexions de transport (`pendingConnections` et la propriété du transport restent strictement liés à `client`).

Invalidation inter-backends — le client ponté effectue l'invalidation sur le cache partagé :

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

Pour du JS pur / des web workers / du SSR :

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

Pour joindre un backend par son nom plutôt que par le routage, `client.backend('media')` renvoie son `BackendClient`. Importer `createMultiBackendClient` / `MultiBackendClient` depuis `@omnitron-dev/netron-browser/client/multi-backend` (ou `BackendClient` depuis `@omnitron-dev/netron-browser/client/backend`) diffère le chargement du transport afin que seul le module client HTTP ou WebSocket configuré soit importé dynamiquement lors du premier `connect()` / `invoke()`, tout en mutualisant l'initialisation concurrente et en abandonnant les imports en attente (`DOMException('Backend disconnected', 'AbortError')`) si `disconnect()` ou `destroy()` s'exécute avant. L'identité du constructeur est préservée entre la racine, `/client`, `/client/backend` et `/client/multi-backend`. `BackendPool` — la couche sous-jacente — constitue uniquement le registre : `get(name)`, `connect(name)`, `connectAll()`, sans routage propre.

`MultiBackendProvider` utilise ce même client : le routage réside dans le client, tandis que le fournisseur ajoute le lien d'abonnement React. C'est cette séparation qui permet au client ci-dessus de fonctionner sans modification dans un worker ou lors d'un rendu SSR.

## Motifs de routage {#routing-patterns}

Il ne s'agit pas de globs. Un motif sous forme de chaîne correspond par **préfixe** (ou de façon exacte) ; tout besoin plus expressif passe par une `RegExp`. Les motifs sont évalués dans l'ordre du tableau et le premier qui correspond l'emporte — la longueur n'entre pas en jeu.

| Motif | Correspond à | Ne correspond pas à |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ce nom exact, et tout ce qui commence par lui | — |

`'users.*'`, `'*.public'` et `'**'` sont ici des chaînes ordinaires : `*` n'a aucune signification particulière, donc `'users.*'` ne correspond qu'à un service nommé littéralement `users.*…`. Pour « tout le reste », définissez `defaultBackend` : c'est la valeur de repli, appliquée dès qu'aucun mappage explicite ni aucun motif ne correspond.

Ordre de résolution : `routing.services` (correspondance exacte, prioritaire) → `routing.patterns` (dans l'ordre) → `defaultBackend`.

Il n'existe pas de forme fonctionnelle : `routing` accepte `services` et `patterns`, et un motif `RegExp` constitue la porte de sortie pour tout ce qu'un préfixe ne peut exprimer.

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

`@omnitron-dev/prism/netron` réexporte `MultiBackendProvider` directement depuis `@omnitron-dev/netron-react` (ainsi que `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` et les hooks Netron) sous une surface d'importation unique aux côtés des composants d'interface et de garde d'authentification de Prism :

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

Il s'agit d'une réexportation directe au comportement identique à celui de `MultiBackendProvider` dans `@omnitron-dev/netron-react` — montez `<PrismProvider>` séparément pour le thème et les paramètres de Prism.

## Bonnes pratiques {#best-practices}

- **Un seul `MultiBackendProvider` par application**, monté à la racine.
- **La configuration de routage fait office de contrat.** Les composants ne doivent pas savoir quel backend ils sollicitent.
- **Alignez les frontières des backends sur des domaines logiques.** Ne découpez pas arbitrairement ; séparez uniquement lorsque la mise à l'échelle, la responsabilité ou le cycle de vie diffèrent réellement.
- **Un `AuthenticationClient` partagé** entre les backends dans les architectures en fan-out.
- **`RequireBackendConnection`** pour les routes qui nécessitent qu'un backend précis soit disponible — une UX qui échoue rapidement vaut mieux qu'un état de chargement énigmatique.
- **Gérez l'indisponibilité d'un backend là où vous pouvez agir.** Le client ne reroute pas automatiquement hors d'un backend défaillant ; un composant qui doit survivre à sa perte doit donc prévoir sa propre solution de repli.

## Anti-patrons {#anti-patterns}

- **Un `MultiBackendProvider` par route.** Fait perdre le partage des connexions et du cache ; reconnecte à chaque changement de route.
- **Un `AuthenticationClient` par backend** dans une architecture en fan-out. Multiplie les instances, désynchronise les jetons et empêche la propagation de la déconnexion.
- **Un motif fourre-tout (*catch-all*).** Il n'y a pas de glob pour l'écrire, et `defaultBackend` joue déjà ce rôle de repli.
- **Coder en dur les noms de backends dans les composants.** Utilisez `useService` (routé) afin que les composants restent indépendants du transport.

## Voir aussi {#see-also}

- [netron-react](./react.md) — équivalents mono-backend
- [Gestionnaire d'authentification](./auth.md) — authentification partagée entre backends
- [Mise en cache](./caching.md) — cache partagé entre backends
- [Transports](./transports.md) — transport par backend
