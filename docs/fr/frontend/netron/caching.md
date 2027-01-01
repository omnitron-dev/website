---
sidebar_position: 6
id: "fr/frontend/netron/caching"
slug: "/fr/docs/frontend/netron/caching"
title: "Mise en cache"
description: "Cache LRU, stale-while-revalidate et invalidation par tags."
locale: "fr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Mise en cache {#caching}

netron-browser met en cache les réponses HTTP via son **interface HTTP
fluide** (`HttpCacheManager`) ; netron-react ajoute par-dessus un cache de
requêtes doté d'abonnements adaptés à React.

## Deux couches de cache {#two-cache-layers}

| Couche | Quand l'utiliser |
| ------ | ---------------- |
| **Cache fluide netron-browser** (`HttpCacheManager`) | JS natif / Web Workers / clients HTTP non-React |
| **QueryCache netron-react** | Applications React — utilisé par `useQuery` |

Les deux partagent la même sémantique de TTL, de stale-while-revalidate et
d'invalidation par tags. Choisissez l'une des deux — ne mettez pas en cache en
double.

> Le cache fluide est activé à la demande par appel (`.cache(...)`) sur un
> service obtenu via `peer.queryFluentInterface(...)`. Le chemin de base
> `createClient()` / `HttpClient` ne met **pas** en cache — ses options
> `http.caching` / `http.cacheTTL` sont actuellement sans effet.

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
| ------ | ----------------- | ------------- |
| `staleTime` | `0` | Les données restent fraîches pendant N ms ; tant qu'elles sont fraîches, aucun refetch à l'abonnement |
| `cacheTime` | `5 * 60_000` | Supprime l'entrée du cache N ms après le démontage du dernier abonné |
| `refetchOnMount` | `true` | Relance la requête lorsqu'un composant s'abonnant à cette clé est monté |
| `refetchOnWindowFocus` | `true` | Relance la requête lorsque l'onglet reprend le focus |
| `refetchOnReconnect` | `true` | Relance la requête lors d'une reconnexion WS / réseau |
| `refetchInterval` | `false` | Relance périodique en ms (partage un seul minuteur par `(cache, delay, queryKey)` entre les observateurs ; ignore les ticks en cours/en file/en backoff ainsi que les valeurs invalides ou `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Poursuit l'interrogation périodique lorsque l'onglet est masqué (`document.hidden`) |
| `enabled` | `true` | Ignore la requête lorsque la valeur est `false` |
| `placeholderData` | — | Valeur initiale avant la première récupération |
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

Les arguments sont comparés par égalité profonde — `{a:1, b:2}` et
`{b:2, a:1}` correspondent. Les utilitaires bas niveau de correspondance de
clés et de regroupement (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`,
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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Les méthodes de filtrage de style TanStack se trouvent sur le **client** ; les
méthodes bas niveau de lecture/écriture se trouvent sur le **QueryCache**
(`client.getQueryCache()`) :

| Méthode | Emplacement | Effet |
| ------- | ----------- | ----- |
| `getQueryCache().get(key)` | cache | Lit les données en cache sans s'abonner |
| `getQueryCache().set(key, data)` | cache | Écrit directement dans le cache et remplace les lectures en cours pour cette clé |
| `getQueryCache().setError(key, error)` | cache | Enregistre un état d'erreur explicite sur l'entrée de requête |
| `getQueryCache().getReadStats()` | cache | Agrège les compteurs d'admission en lecture (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sans clés, utilisateurs ni charges utiles |
| `invalidateQueries(filters)` | client | Marque les requêtes régulières et infinies correspondantes comme périmées tout en conservant les valeurs en cache visibles ; les abonnés actifs relancent la récupération (les requêtes infinies actualisent les pages conservées dans l'ordre et valident l'ensemble ensemble) |
| `removeQueries(filters)` | client | Supprime du cache |
| `cancelQueries(filters)` | client | Interrompt les requêtes en cours correspondant au filtre |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Préchauffe le cache sans rendu ; rejoint une lecture déjà en attente même lorsque la file est pleine, sinon ignore sans allouer d'état de cache en cas de saturation |
| `resetQueryScope()` | client | Incrémente la révision de portée des requêtes (`getQueryScopeRevision()`), vide les caches de requêtes et de mutations et notifie les fournisseurs |
| `clear()` | client | Supprime tout |

Les écritures directes (`set`) et l'invalidation remplacent les lectures en
cours et signalent l'annulation afin qu'une réponse tardive d'une requête
précédente ne puisse pas écraser un état plus récent. Chaque instantané de
requête suit `QueryRead` (`lastReadRevision: number` et
`isReadConfirmed: boolean`) : `lastReadRevision` progresse de manière monotone
une fois par lecture en cache acceptée à travers les observateurs, tandis que
les écritures locales (`set`/`update`), `invalidate`, `setError`, les délais de
nouvelle tentative (`onBackoff`) et l'hydratation SSR remettent
`isReadConfirmed` à `false` sans faire reculer `lastReadRevision`. Le remontage
avec des données conservées et une erreur enregistrée fait remonter le statut
`'error'` plutôt que de masquer l'échec de la lecture en arrière-plan. Les
requêtes régulières et les requêtes infinies stockent des entrées de cache
distinctes, tandis que les méthodes de filtrage du client
(`invalidateQueries`, `removeQueries`, `cancelQueries`) ciblent les deux selon
les mêmes `QueryFilters`.

### Limites de compte et de permissions {#account-and-permission-boundaries}

Une fois que le transport a terminé tout rafraîchissement de jeton, une erreur
finale `401` ou `403` efface à la fois les entrées régulières et infinies pour
cette clé de requête exacte (y compris les pages et curseurs conservés) et
supprime toute copie affichée via `keepPreviousData`. Une panne transitoire peut
laisser la dernière réponse réussie visible, tandis qu'une fois l'accès
refusé, une panne ultérieure maintient le résultat vide.

Lorsque le serveur pousse un événement de révocation d'accès avant la lecture
suivante, marquez immédiatement la clé concernée :

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annule les lectures en attente pour cette clé afin qu'une réponse
tardive ne puisse pas la repeupler, et les observateurs ignorent `initialData`
et `placeholderData` tant que le refus est en cache, jusqu'à une lecture
réussie ultérieure ou une écriture explicite.

À partir d'Omnitron 0.4.42, `NetronReactClient` surveille automatiquement son
`AuthenticationClient` configuré via `watchAuthScope` (à l'aide d'un `WeakRef`
afin que le client ne soit pas retenu en mémoire) et réinitialise les caches de
requêtes et de mutations dès que la portée authentifiée change (ID utilisateur,
ID de session, rôles, permissions, scopes, type/émetteur/audience du jeton,
jetons opaques ou métadonnées de contexte non vides). Les rafraîchissements de
jeton ordinaires qui préservent la même portée vérifiée conservent le cache
intact.

Lorsque votre application change de limite d'autorisation en dehors du jeton
d'authentification lui-même (par exemple un espace de travail actif, un tenant
ou une organisation), réinitialisez explicitement la portée du cache sans
fermer les connexions de transport :

- Appelez `client.resetQueryScope()` sur un `NetronReactClient` à backend
  unique (`<NetronProvider>` associe la clé de son sous-arbre de contexte à
  `getQueryScopeRevision()` afin que les observateurs soient remontés proprement
  tandis que la propriété du transport reste en dehors de la limite indexée).
- Passez une prop opaque `cacheScope` (une révision de
  tenant/organisation/permission, jamais un jeton) à
  `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Incluez l'espace de travail ou le tenant actif dans la clé de requête et
  désactivez `keepPreviousData` lors du franchissement de limites
  d'autorisation.
- Utilisez [`useSensitiveQuery`](./react.md#usesensitivequery) pour les vues qui
  doivent se retirer de manière synchrone lors d'un événement `pagehide`, d'un
  onglet masqué ou d'une perte de focus de fenêtre. Les variantes sensibles
  vivent dans des espaces de noms de cache privés isolés des entrées `useQuery`
  ordinaires (et exclus de `dehydrate()`), expirent immédiatement lorsque le
  dernier observateur est démonté, et restent révoquées par les appels publics
  `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` ainsi que par les
  refus d'accès 401/403.

### Lectures partagées bornées et annulation {#bounded-shared-reads-and-cancellation}

Chaque `QueryCache` applique un `QueryScheduler` par cache après la fusion par
clé de requête et avant l'envoi RPC. Configurez les limites via `QueryLimits`
sur `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) ou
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
au-delà de la file FIFO sont rejetées avec `QueryCapacityError`
(`retryable === false`), tandis que les nouvelles tentatives conservent le même
emplacement d'admission. `QueryCache` suit également les lecteurs actifs
activés séparément des écouteurs passifs : lorsque le dernier observateur activé
est démonté ou désactivé, une lecture en arrière-plan non conservée est
interrompue après une microtâche (préservant `StrictMode` de React et le
réabonnement de composants frères). Les récupérations explicites `refetch()`,
`prefetchQuery()` et `suspense: true` restent conservées après le démontage.

Pour modifier une valeur en cache de manière fonctionnelle, effectuez une
lecture puis une écriture :

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Modèles de filtrage {#filter-patterns}

Les méthodes de filtrage du client acceptent un objet `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` correspond par défaut à un préfixe ; ajoutez `exact: true` pour une
correspondance exacte.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forme fonctionnelle `predicate` vous permet d'invalider selon l'ancienneté,
l'état ou toute condition personnalisée.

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
indicateur discret d'« actualisation » pendant l'exécution du
stale-while-revalidate.

## Mises à jour optimistes {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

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

Schéma :
1. **Annuler** pour éviter une concurrence avec les récupérations en cours.
2. **Prendre un instantané** pour permettre un retour arrière.
3. **Écriture optimiste** pour un retour visuel instantané dans l'interface.
4. **Retour arrière en cas d'erreur** — restaurer l'instantané.
5. **Invalider à la résolution** — resynchroniser avec l'état réel du serveur.

## Invalidation par tags {#tag-based-invalidation}

Pour les clients HTTP non-React, attachez un `HttpCacheManager` au pair et
étiquetez les appels via la méthode fluide `.cache({ tags })` :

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
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Les tags sont des chaînes quelconques — modèles courants :

- `user:<id>` — invalide les requêtes d'un utilisateur donné
- `tenant:<id>` — invalide les requêtes d'un tenant donné
- `entity:<type>` — invalide une collection
- `feature:<flag>` — invalide lorsqu'un indicateur de fonctionnalité bascule

Une même entrée de cache peut porter plusieurs tags ; l'invalidation de
n'importe lequel d'entre eux supprime l'entrée et détache toute lecture en
attente en cours correspondante. `cache.invalidate()` accepte également une
`RegExp` de clé ou une chaîne `'prefix*'` pour l'invalidation par motif.

`HttpCacheManager` expose également un objet `scope` renouvelé lors d'un appel
à `clear()` (révoquant les remplissages en cours et réinitialisant la portée de
déduplication), `getShared(key, fetcher, options, onEntry?, signal?)` pour
fusionner les défauts de cache concurrents partageant une politique de cache et
des tags triés identiques, ainsi qu'une éviction combinée `maxEntries` +
`maxSizeBytes` dans l'ordre d'écriture (les entrées surdimensionnées contournent
le stockage et effacent toute valeur plus ancienne à cette clé sans évincer
d'entrées non liées). Dans `QueryBuilder`, `.dedupe(intentId)` restreint la
déduplication en cours à
`(transport, cacheManager.scope, service, method, intent, optimistic)` (une
écriture optimiste n'est dédupliquée qu'avec un `.dedupe(intentId)` explicite),
`.optimistic()` et `.background()` ne peuvent pas être combinés, et
`.invalidateOn(tags)` invalide les tags une fois en cas de succès dans la
portée `cacheManager.scope` d'origine.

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
que la destination s'affiche instantanément. Le `fetcher` reçoit un
`AbortSignal` ; `prefetchQuery` rejoint une lecture déjà en attente pour la
même clé même si la file de lecture est pleine, et ignore sinon sans allouer
d'état de cache (en incrémentant `getReadStats().rejected`) lorsque la capacité
est saturée.

## Statistiques du cache {#cache-stats}

L'interface fluide `HttpCacheManager` expose des statistiques de succès/échec :

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Affichez-les dans les outils de développement ou un tableau de bord de
métriques.

## Parité avec React Query {#react-query-parity}

L'API `QueryCache` de netron-react est volontairement compatible à haut niveau
avec TanStack Query — si vous avez déjà utilisé React Query, le modèle mental
se transpose directement. Les différences :

- La clé de cache est `[service, method, args]` et non libre.
- Reposant sur netron-browser, et non sur `fetch` brut.
- Abonnement via les hooks `useService` / `useQuery` ; même interface.

## Bonnes pratiques {#best-practices}

- **`staleTime` ≥ 30 s** pour la plupart des requêtes de lecture — évite les
  récupérations inutiles.
- **`refetchOnWindowFocus: true`** pour les tableaux de bord et interfaces
  d'administration — maintient les données à jour au retour sur un onglet.
- **Mises à jour optimistes** pour les mutations à retour rapide — mais
  invalidez toujours à la résolution pour converger avec la vérité du serveur.
- **Invalidez selon la clé la plus large pertinente** après les mutations —
  invalider `['users']` après la création d'un utilisateur couvre les appelants
  de `list`, `count` et `getUser`.
- **Utilisez des tags pour les clients non-React** — plus simples à maîtriser
  que des motifs de clés.
- **Ne mettez pas en cache les appels de mutation.** `delete` / `update` ne
  doivent jamais lire depuis le cache.

## Anti-modèles {#anti-patterns}

- **`staleTime: 0` partout.** Annule l'intérêt de la mise en cache ; chaque montage
  relance une requête.
- **`cacheTime: Infinity`.** Le cache croît sans limite ; le premier appel
  après un rechargement de page reste à froid de toute façon.
- **Écritures manuelles dans le cache depuis plusieurs composants.** Utilisez
  l'invalidation ; les écritures manuelles finissent par diverger.
- **Mise en cache de listes paginées sans clés tenant compte de la page.**
  `[users, list, {page: 1}]` et `[users, list, {page: 2}]`
  doivent être des clés distinctes.
- **Invalidation après chaque frappe au clavier.** Appliquez un debounce ou déplacez-la vers
  `onBlur`.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluide
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backends](./multi-backend.md) — cache partagé entre backends
