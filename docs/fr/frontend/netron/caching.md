---
sidebar_position: 6
id: "fr/frontend/netron/caching"
slug: "/fr/docs/frontend/netron/caching"
title: "Mise en cache"
description: "Cache LRU, stale-while-revalidate, invalidation par balises."
locale: "fr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Mise en cache {#caching}

netron-browser met en cache les réponses HTTP via son **interface HTTP
fluide** (`HttpCacheManager`) ; netron-react superpose un cache de
requêtes avec des abonnements adaptés à React.

## Deux couches de cache {#two-cache-layers}

| Couche | Quand l'utiliser |
| ------ | ---------------- |
| **Cache fluide netron-browser** (`HttpCacheManager`) | JS natif / Web Workers / clients HTTP non-React |
| **QueryCache netron-react** | Applications React — utilisé par `useQuery` |

Les deux couches partagent la même sémantique de TTL, de
stale-while-revalidate et d'invalidation par balises. Choisissez-en une
seule : ne mettez pas en cache deux fois.

> Le cache fluide est activé à la demande par appel (`.cache(...)`) sur
> un service obtenu via `peer.queryFluentInterface(...)`. Le chemin
> standard `createClient()` / `HttpClient` ne met **pas** en cache —
> ses options `http.caching` / `http.cacheTTL` sont actuellement
> inactives.

## QueryCache netron-react {#netron-react-querycache}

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
| `staleTime` | `0` | Les données restent fraîches pendant N ms ; tant qu'elles sont fraîches, aucun nouvel appel n'est déclenché à l'abonnement |
| `cacheTime` | `5 * 60_000` | Supprime l'entrée du cache N ms après le démontage du dernier abonné |
| `refetchOnMount` | `true` | Relance une requête lorsqu'un composant s'abonnant à cette clé est monté |
| `refetchOnWindowFocus` | `true` | Relance une requête lorsque l'onglet retrouve le focus |
| `refetchOnReconnect` | `true` | Relance une requête lors de la reconnexion WebSocket / réseau |
| `refetchInterval` | `false` | Réactualisation périodique en ms (ignore les clés déjà en cours d'exécution et les valeurs invalides ou `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Poursuit l'interrogation périodique lorsque l'onglet est masqué (`document.hidden`) |
| `enabled` | `true` | Ignore la requête lorsque la valeur est `false` |
| `placeholderData` | — | Valeur initiale avant le premier chargement |
| `select` | — | Transforme `data` pour chaque abonnement |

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
`batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`)
peuvent également être importés directement depuis
`@omnitron-dev/netron-react/cache`.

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

Les méthodes de filtrage de style TanStack résident sur le **client** ;
les méthodes de lecture/écriture bas niveau résident sur le **QueryCache**
(`client.getQueryCache()`) :

| Méthode | Emplacement | Effet |
| ------- | ----------- | ----- |
| `getQueryCache().get(key)` | cache | Lit les données en cache sans s'abonner |
| `getQueryCache().set(key, data)` | cache | Écrit directement dans le cache et remplace les lectures en cours pour cette clé |
| `getQueryCache().setError(key, error)` | cache | Enregistre un état d'erreur explicite sur l'entrée de requête |
| `getQueryCache().getReadStats()` | cache | Agrège les compteurs d'admission en lecture (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sans clés, utilisateurs ni charges utiles |
| `invalidateQueries(filters)` | client | Marque comme obsolètes les requêtes classiques et infinies correspondantes tout en conservant les valeurs en cache visibles ; les abonnés actifs relancent la requête (les requêtes infinies actualisent les pages conservées dans l'ordre et les valident ensemble) |
| `removeQueries(filters)` | client | Supprime les entrées du cache |
| `cancelQueries(filters)` | client | Annule les requêtes en cours correspondant au filtre |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Préchauffe le cache sans rendu ; rejoint une lecture déjà en attente même si la file est pleine, sinon ignore l'opération sans allouer d'état de cache en cas de saturation |
| `resetQueryScope()` | client | Incrémente la révision de portée des requêtes (`getQueryScopeRevision()`), vide les caches de requêtes et de mutations et notifie les fournisseurs |
| `clear()` | client | Vide l'intégralité du cache |

Les écritures directes (`set`) et l'invalidation supplantent les lectures en
cours et signalent leur annulation afin qu'une réponse tardive d'une requête
antérieure ne puisse pas écraser un état plus récent. Les requêtes classiques
et les requêtes infinies stockent des entrées de cache distinctes, tandis que
les méthodes de filtrage du client (`invalidateQueries`, `removeQueries`,
`cancelQueries`) les ciblent toutes les deux avec les mêmes `QueryFilters`.

### Limites de compte et de permissions {#account-and-permission-boundaries}

Une fois que le transport a terminé tout éventuel rafraîchissement de jeton,
une réponse finale `401` ou `403` efface les entrées classiques et infinies
pour cette clé de requête exacte (y compris les pages conservées et les
curseurs) et supprime toute copie affichée via `keepPreviousData`. Une panne
transitoire peut laisser la dernière réponse réussie visible, tandis qu'une
fois l'accès refusé, une panne ultérieure maintient le résultat vide.

Lorsque le serveur envoie un événement de révocation d'accès avant la lecture
suivante, marquez immédiatement la clé concernée :

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annule les lectures en attente pour cette clé afin qu'une réponse
tardive ne puisse pas la repeupler, et les observateurs ignorent `initialData`
et `placeholderData` tant que le refus est en cache, jusqu'à une lecture
ultérieure réussie ou une écriture explicite.

À partir d'Omnitron 0.4.42, `NetronReactClient` surveille automatiquement son
`AuthenticationClient` configuré via `watchAuthScope` (en utilisant un
`WeakRef` afin que le client ne soit pas retenu en mémoire) et réinitialise
les caches de requêtes et de mutations dès que la portée authentifiée change
(identifiant utilisateur, identifiant de session, rôles, permissions, portées,
type/émetteur/audience de jeton, jetons opaques ou métadonnées de contexte non
vides). Les rafraîchissements de jeton ordinaires qui conservent la même portée
vérifiée gardent le cache intact.

Lorsque votre application change de périmètre d'autorisation en dehors du
jeton d'authentification lui-même (par exemple un espace de travail actif, un
locataire ou une organisation), réinitialisez explicitement la portée du cache
sans fermer les connexions de transport :

- Appelez `client.resetQueryScope()` sur un `NetronReactClient` mono-backend
  (`<NetronProvider>` associe une clé à son sous-arbre de contexte via
  `getQueryScopeRevision()` afin que les observateurs se remontent proprement
  tout en gardant la propriété du transport en dehors de la frontière associée
  à la clé).
- Passez une prop opaque `cacheScope` (une révision de
  locataire/organisation/permission, jamais un jeton) à
  `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Incluez l'espace de travail ou le locataire actif dans la clé de requête et
  désactivez `keepPreviousData` lors du franchissement de limites
  d'autorisation.

### Lectures partagées bornées et annulation {#bounded-shared-reads-and-cancellation}

Chaque `QueryCache` applique un `QueryScheduler` par cache après la fusion des
clés de requête et avant l'envoi RPC. Configurez les limites via `QueryLimits`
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
dépassant la file FIFO sont rejetées avec `QueryCapacityError`
(`retryable === false`), tandis que les nouvelles tentatives conservent le même
créneau d'admission. `QueryCache` suit également les lecteurs actifs activés
séparément des écouteurs passifs : lorsque le dernier observateur activé est
démonté ou désactivé, une lecture en arrière-plan non retenue est interrompue
après une microtâche (préservant React StrictMode et le réabonnement des
composants frères). Les chargements explicites `refetch()`, `prefetchQuery()`
et `suspense: true` restent conservés après le démontage.

Pour mettre à jour une valeur en cache de manière fonctionnelle, lisez puis
écrivez :

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Modèles de filtres {#filter-patterns}

Les méthodes de filtrage du client prennent un objet `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` effectue par défaut une correspondance par préfixe ; ajoutez
`exact: true` pour une correspondance exacte.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forme fonctionnelle `predicate` vous permet d'invalider selon
l'ancienneté, l'état ou toute condition personnalisée.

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
indicateur discret « actualisation en cours » pendant l'exécution de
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
1. **Annuler** pour éviter toute condition de concurrence avec les requêtes en cours.
2. **Capturer un instantané** pour pouvoir revenir en arrière.
3. **Écriture optimiste** pour un retour visuel instantané dans l'interface.
4. **Annulation en cas d'erreur** — restaurer l'instantané.
5. **Invalidation à la fin** — resynchroniser avec la vérité serveur.

## Invalidation par balises {#tag-based-invalidation}

Pour les clients HTTP non-React, attachez un `HttpCacheManager` au pair et
balisez les appels via l'interface fluide `.cache({ tags })` :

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

Les balises sont des chaînes arbitraires — exemples courants :

- `user:<id>` — invalide les requêtes d'un utilisateur
- `tenant:<id>` — invalide les requêtes d'un locataire
- `entity:<type>` — invalide une collection
- `feature:<flag>` — invalide lorsqu'un indicateur de fonctionnalité change d'état

Une même entrée de cache peut porter plusieurs balises ; l'invalidation de
l'une d'entre elles supprime l'entrée. `cache.invalidate()` accepte également
une `RegExp` sur la clé ou une chaîne `'prefix*'` pour une invalidation par
motif.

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
`AbortSignal` ; `prefetchQuery` rejoint une lecture déjà en attente pour la
même clé même si la file de lecture est pleine, et sinon ignore l'opération
sans allouer d'état de cache (en incrémentant `getReadStats().rejected`) lorsque
la capacité est saturée.

## Statistiques du cache {#cache-stats}

L'interface fluide `HttpCacheManager` expose des statistiques de
succès/échecs (`hit`/`miss`) :

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Affichez-les dans les outils de développement ou un tableau de bord de métriques.

## Parité avec React Query {#react-query-parity}

L'API QueryCache de netron-react est volontairement compatible à haut niveau
avec TanStack Query — si vous avez déjà utilisé React Query, le modèle mental
reste identique. Les différences :

- La clé de cache est `[service, method, args]` et non un format libre.
- Reposant sur netron-browser, et non sur un simple `fetch`.
- Abonnement via les hooks `useService` / `useQuery` ; même forme d'API.

## Bonnes pratiques {#best-practices}

- **`staleTime` ≥ 30 s** pour la plupart des requêtes de lecture — évite des
  réactualisations inutiles.
- **`refetchOnWindowFocus: true`** pour les tableaux de bord et interfaces
  d'administration — garde les données fraîches au retour sur un onglet.
- **Mises à jour optimistes** pour les mutations à retour rapide — mais
  invalidez toujours à la fin pour converger vers la vérité serveur.
- **Invalidez selon la clé la plus large pertinente** après les mutations —
  invalider `['users']` après la création d'un utilisateur couvre les
  appelants de `list`, `count` et `getUser`.
- **Utilisez des balises pour les clients non-React** — plus faciles à
  raisonner que des motifs de clés.
- **Ne mettez pas en cache les appels de mutation.** `delete` / `update` ne
  doivent jamais lire depuis le cache.

## Anti-modèles {#anti-patterns}

- **`staleTime: 0` partout.** Annule l'intérêt du cache ; chaque montage
  relance la requête.
- **`cacheTime: Infinity`.** Le cache grossit sans limite ; le premier appel
  après un rechargement de page reste de toute façon à froid.
- **Écritures manuelles dans le cache depuis plusieurs composants.** Utilisez
  l'invalidation ; les écritures manuelles divergent.
- **Mise en cache de listes paginées sans clés tenant compte de la page.**
  `[users, list, {page: 1}]` et `[users, list, {page: 2}]` doivent être des
  clés distinctes.
- **Invalidation après chaque frappe clavier.** Appliquez un debounce ou
  déplacez-la vers `onBlur`.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluide / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache partagé entre backends
