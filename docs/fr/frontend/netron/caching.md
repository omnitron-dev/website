---
sidebar_position: 6
id: "fr/frontend/netron/caching"
slug: "/fr/docs/frontend/netron/caching"
title: "Mise en cache"
description: "Cache LRU, stratégie stale-while-revalidate et invalidation par étiquettes."
locale: "fr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Mise en cache {#caching}

netron-browser met en cache les réponses HTTP via son **interface HTTP
fluide** (`HttpCacheManager`) ; netron-react ajoute par-dessus un cache de
requêtes doté d'abonnements adaptés à React.

## Deux couches de cache {#two-cache-layers}

| Couche | Quand l'utiliser |
| ----- | ----------- |
| **Cache fluide netron-browser** (`HttpCacheManager`) | Vanilla JS / Web Workers / clients HTTP non-React |
| **QueryCache netron-react** | Applications React — utilisé par `useQuery` |

Les deux partagent la même sémantique de TTL, de stale-while-revalidate et
d'invalidation par étiquettes. Choisissez-en une seule — évitez le double cache.

> Le cache fluide s'active à la demande par appel (`.cache(...)`) sur un
> service obtenu via `peer.queryFluentInterface(...)`. Le chemin standard
> `createClient()` / `HttpClient` ne met **pas** en cache
> (`NetronClientOptions.http` ne comporte aucune option de mise en cache ; seul
> `HttpBackendOptions` multi-backend conserve les champs hérités inertes
> `caching`/`cacheTTL`/`batching`).

## QueryCache de netron-react {#netron-react-querycache}

Utilisé automatiquement par chaque `useQuery` / `useService(...).x.useQuery` :

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Option | Valeur par défaut | Signification |
| ------ | ------- | ------- |
| `staleTime` | `0` | Les données restent fraîches pendant N ms ; tant qu'elles sont fraîches, aucun rechargement au montage ou à l'abonnement |
| `cacheTime` | `5 * 60_000` | Supprime l'entrée du cache N ms après le démontage du dernier abonné |
| `refetchOnWindowFocus` | `true` | Recharge lorsque l'onglet retrouve le focus |
| `refetchOnReconnect` | `true` | Recharge lors de la reconnexion WebSocket / réseau |
| `refetchInterval` | `false` | Rechargement périodique en ms (partage un seul minuteur par `(cache, delay, queryKey)` entre les observateurs ; ignore les déclenchements en cours/en file/en backoff ainsi que les valeurs invalides ou `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Poursuit l'interrogation périodique lorsque l'onglet est masqué (`document.hidden`) |
| `enabled` | `true` | Ignore la requête lorsque la valeur est `false` |
| `placeholderData` | — | Valeur initiale avant le premier chargement |
| `select` | — | Transforme `data` par abonnement |

### Clé de cache {#cache-key}

Générée à partir de `[service, method, args]` :

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Les arguments sont comparés par égalité profonde — `{a:1, b:2}` et `{b:2, a:1}`
correspondent. Les utilitaires bas niveau de correspondance de clés et de
regroupement (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`,
`batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) peuvent
également être importés directement depuis `@omnitron-dev/netron-react/cache`.

### Accès programmatique au cache {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Les méthodes de filtrage de style TanStack résident sur le **client** ; les
méthodes de lecture/écriture bas niveau résident sur le **QueryCache**
(`client.getQueryCache()`) :

| Méthode | Emplacement | Effet |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Lit les données en cache sans s'abonner |
| `getQueryCache().set(key, data)` | cache | Écrit directement dans le cache et remplace les lectures en cours pour cette clé |
| `getQueryCache().setError(key, error)` | cache | Enregistre un état d'erreur explicite sur l'entrée de requête |
| `getQueryCache().getReadStats()` | cache | Agrège les compteurs d'admission en lecture (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sans clés, utilisateurs ni charges utiles |
| `invalidateQueries(filters)` | client | Marque les requêtes standard et infinies correspondantes comme périmées tout en conservant les valeurs en cache visibles ; les abonnés actifs rechargent les données (les requêtes infinies actualisent les pages conservées dans l'ordre et les valident ensemble) |
| `removeQueries(filters)` | client | Supprime du cache |
| `cancelQueries(filters)` | client | Interrompt les requêtes en cours correspondant au filtre |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Préchauffe le cache sans rendu ; rejoint une lecture déjà en attente même lorsque la file est pleine, sinon passe son tour sans allouer d'état de cache en cas de saturation |
| `resetQueryScope()` | client | Incrémente la révision de portée des requêtes (`getQueryScopeRevision()`), vide les caches de requêtes et de mutations et notifie les fournisseurs |
| `clear()` | client | Vide l'ensemble du cache |

Les écritures directes (`set`) et les invalidations remplacent les lectures en
cours et signalent leur annulation afin qu'une réponse tardive issue d'une
requête antérieure ne puisse pas écraser un état plus récent. Chaque instantané
de requête suit `QueryRead` (`lastReadRevision: number` et
`isReadConfirmed: boolean`) : `lastReadRevision` progresse de façon monotone une
fois par lecture de cache acceptée entre les observateurs, tandis que les
écritures locales (`set`/`update`), `invalidate`, `setError`, le délai de
réessai (`onBackoff`) et l'hydratation SSR réinitialisent `isReadConfirmed` à
`false` sans faire reculer `lastReadRevision`. Un remontage avec des données
conservées et une erreur enregistrée expose le statut `'error'` plutôt que de
masquer l'échec de la lecture en arrière-plan. Les requêtes standard et les
requêtes infinies stockent des entrées de cache distinctes, tandis que les
méthodes de filtrage du client (`invalidateQueries`, `removeQueries`,
`cancelQueries`) ciblent les deux selon les mêmes `QueryFilters`.

### Limites de compte et de permissions {#account-and-permission-boundaries}

Une fois que le transport a terminé tout éventuel rafraîchissement de jeton, un
code final `401` ou `403` efface à la fois les entrées standard et infinies pour
cette clé de requête exacte (y compris les pages et curseurs conservés) et
supprime toute copie affichée via `keepPreviousData`. Une panne transitoire peut
laisser la dernière réponse réussie visible, tandis qu'après un refus d'accès,
une panne ultérieure maintient le résultat vide.

Lorsque le serveur pousse un événement de révocation d'accès avant la lecture
suivante, marquez immédiatement la clé concernée :

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annule les lectures en attente pour cette clé afin qu'une réponse
tardive ne puisse pas la repeupler, et les observateurs ignorent `initialData`
et `placeholderData` tant que le refus est en cache, jusqu'à une lecture réussie
ultérieure ou une écriture explicite.

À partir d'Omnitron 0.4.42, `NetronReactClient` surveille automatiquement le
client `AuthenticationClient` configuré via `watchAuthScope` (en utilisant un
`WeakRef` afin de ne pas retenir le client en mémoire) et réinitialise les
caches de requêtes et de mutations dès que la portée authentifiée change
(identifiant utilisateur, identifiant de session, rôles, permissions, portées,
type/émetteur/audience de jeton, jetons opaques ou métadonnées de contexte non
vides). Les rafraîchissements de jeton ordinaires qui conservent la même portée
vérifiée laissent le cache intact.

Lorsque votre application change de périmètre d'autorisation en dehors du jeton
d'authentification lui-même (par exemple un espace de travail, un locataire ou
une organisation active), réinitialisez explicitement la portée du cache sans
fermer les connexions de transport :

- Appelez `client.resetQueryScope()` sur un `NetronReactClient` mono-backend
  (`<NetronProvider>` indexe son sous-arbre de contexte par
  `getQueryScopeRevision()` afin que les observateurs se remontent proprement
  tout en conservant la possession du transport en dehors de la frontière
  indexée).
- Passez une prop opaque `cacheScope` (une révision de
  locataire/organisation/permission, jamais un jeton) à
  `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Incluez l'espace de travail ou le locataire actif dans la clé de requête et
  désactivez `keepPreviousData` lors du franchissement de frontières
  d'autorisation.
- Utilisez [`useSensitiveQuery`](./react.md#usesensitivequery) pour les vues qui
  doivent se retirer de manière synchrone lors de `pagehide`, du masquage de
  l'onglet ou de la perte de focus de la fenêtre. Les variantes sensibles
  résident dans des espaces de noms de cache privés, isolés des entrées
  `useQuery` ordinaires (et exclus de `dehydrate()`), expirent immédiatement au
  démontage du dernier observateur et restent révoquées par les appels publics
  `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` ainsi que par les
  refus d'accès 401/403.

### Lectures partagées bornées et annulation {#bounded-shared-reads-and-cancellation}

Chaque `QueryCache` applique un ordonnanceur `QueryScheduler` par cache après la
coalescence des clés de requête et avant l'envoi RPC. Configurez les limites via
`QueryLimits` sur `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) ou
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` :

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Des limites invalides lèvent une erreur `RangeError`. Les lectures distinctes
dépassant la file FIFO sont rejetées avec `QueryCapacityError`
(`retryable === false`), tandis que les réessais conservent le même créneau
d'admission. `QueryCache` suit également les lecteurs actifs activés séparément
des écouteurs passifs : lorsque le dernier observateur activé se démonte ou se
désactive, une lecture en arrière-plan non conservée est annulée après une
microtâche (ce qui préserve React StrictMode et le réabonnement des composants
frères). Les chargements explicites `refetch()`, `prefetchQuery()` et
`suspense: true` restent conservés après le démontage.

Pour lire ou corriger fonctionnellement une valeur en cache directement, utilisez
`client.getQueryData(queryKey)` et `client.setQueryData(queryKey, updater)` (ce
qui émet `'queryUpdated'` vers les observateurs actifs) :

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Motifs de filtrage {#filter-patterns}

Les méthodes de filtrage du client prennent un objet `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` effectue une correspondance par préfixe par défaut ; ajoutez
`exact: true` pour une correspondance exacte.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forme fonctionnelle `predicate` vous permet d'invalider selon l'âge,
l'état ou toute autre condition personnalisée.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Déroulement lors du montage du composant :

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` est exposé dans le résultat — les composants peuvent afficher un
indicateur discret de rafraîchissement pendant l'exécution de
stale-while-revalidate.

## Mises à jour optimistes {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Schéma type :
1. **Annuler** pour éviter toute concurrence avec les chargements en cours.
2. **Prendre un instantané** pour permettre un retour arrière.
3. **Écriture optimiste** pour un retour visuel immédiat dans l'interface.
4. **Retour arrière en cas d'erreur** — restaurer l'instantané.
5. **Invalider à la fin de la requête** — resynchroniser avec l'état réel du serveur.

## Invalidation par étiquettes {#tag-based-invalidation}

Pour les clients HTTP non-React, attachez un `HttpCacheManager` au pair et
étiquetez les appels via l'interface fluide `.cache({ tags })` :

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Les étiquettes sont des chaînes arbitraires — schémas courants :

- `user:<id>` — invalider les requêtes d'un utilisateur
- `tenant:<id>` — invalider les requêtes d'un locataire
- `entity:<type>` — invalider une collection
- `feature:<flag>` — invalider lorsqu'un indicateur de fonctionnalité bascule

Une même entrée de cache peut porter plusieurs étiquettes ; l'invalidation de
l'une d'elles supprime l'entrée et détache toutes les lectures en cours en
attente correspondantes. `cache.invalidate()` accepte également une `RegExp` de
clé ou une chaîne `'prefix*'` pour l'invalidation par motif.

`HttpCacheManager` expose également un objet `scope` renouvelé lors de `clear()`
(révoquant les remplissages en cours et réinitialisant la portée de
déduplication), la méthode
`getShared(key, fetcher, options, onEntry?, signal?)` pour coalescer les défauts
de cache concurrents partageant la même politique de cache et les mêmes
étiquettes triées, ainsi qu'une éviction combinée par ordre d'écriture
`maxEntries` + `maxSizeBytes` (les entrées trop volumineuses contournent le
stockage et effacent toute valeur plus ancienne à cette clé sans évincer
d'autres entrées non liées). Dans `QueryBuilder`, `.dedupe(intentId)` restreint
la déduplication en cours à
`(transport, cacheManager.scope, service, method, intent, optimistic)` (une
écriture optimiste ne se déduplique qu'avec un `.dedupe(intentId)` explicite),
`.optimistic()` et `.background()` ne peuvent pas être combinés, et
`.invalidateOn(tags)` invalide les étiquettes une seule fois en cas de succès au
sein du `cacheManager.scope` d'origine.

## Préchargement {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Lorsque l'utilisateur survole un lien, préchargez les données de la cible afin
que la page de destination s'affiche instantanément. Le `fetcher` reçoit un
`AbortSignal` ; `prefetchQuery` rejoint une lecture déjà en attente pour la même
clé même si la file de lecture est pleine, et sinon passe son tour sans allouer
d'état de cache (en incrémentant `getReadStats().rejected`) lorsque la capacité
est saturée.

## Statistiques du cache {#cache-stats}

L'interface fluide `HttpCacheManager` expose des statistiques de succès/défauts de cache :

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Affichez-les dans vos outils de développement ou un tableau de bord de métriques.

## Parité avec React Query {#react-query-parity}

L'API QueryCache de netron-react est délibérément compatible à haut niveau avec
TanStack Query — si vous avez déjà utilisé React Query, le modèle mental reste
identique. Voici les différences :

- La clé de cache suit la forme `[service, method, args]` et non un format libre.
- Elle repose sur netron-browser, et non sur un appel fetch brut.
- Les abonnements passent par les hooks `useService` / `useQuery`, avec la même structure.

## Bonnes pratiques {#best-practices}

- **`staleTime` ≥ 30 s** pour la plupart des requêtes de lecture — évite les
  rechargements inutiles.
- **`refetchOnWindowFocus: true`** pour les tableaux de bord et interfaces
  d'administration — garde les données fraîches lors du retour sur un onglet.
- **Mises à jour optimistes** pour des mutations réactives — mais invalidez
  toujours à la fin pour converger avec l'état réel du serveur.
- **Invalidez avec la clé la plus large pertinente** après une mutation —
  invalider `['users']` après la création d'un utilisateur couvre les appelants
  de `list`, `count` et `getUser`.
- **Utilisez des étiquettes pour les clients non-React** — plus faciles à
  maîtriser que les motifs de clés.
- **Ne mettez pas en cache les appels de mutation.** `delete` / `update` ne
  doivent jamais lire depuis le cache.

## Anti-patterns {#anti-patterns}

- **`staleTime: 0` partout.** Annule l'intérêt du cache ; chaque montage
  relance une requête.
- **`cacheTime: Infinity`.** Le cache grossit sans limite ; le premier appel
  après un rechargement de page reste à froid de toute façon.
- **Écritures manuelles dans le cache depuis plusieurs composants.** Utilisez
  l'invalidation ; les écritures manuelles finissent par diverger.
- **Mettre en cache des listes paginées sans clés tenant compte de la page.**
  `[users, list, {page: 1}]` et `[users, list, {page: 2}]`
  doivent être des clés distinctes.
- **Invalider après chaque frappe.** Utilisez un debounce ou passez à
  `onBlur`.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interface fluide `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache partagé entre plusieurs backends
