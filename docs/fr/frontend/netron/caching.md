---
sidebar_position: 6
id: "fr/frontend/netron/caching"
slug: "/fr/docs/frontend/netron/caching"
title: "Mise en cache"
description: "Cache LRU, stale-while-revalidate, invalidation par tags."
locale: "fr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Mise en cache {#caching}

netron-browser met en cache les réponses HTTP via son **interface HTTP fluide** (`HttpCacheManager`) ; netron-react ajoute par-dessus un cache de requêtes doté d'abonnements adaptés à React.

## Deux couches de cache {#two-cache-layers}

| Couche | Quand l'utiliser |
| ------ | ---------------- |
| **Cache fluide netron-browser** (`HttpCacheManager`) | Vanilla JS / Web Workers / clients HTTP non-React |
| **QueryCache netron-react** | Applications React — utilisé par `useQuery` |

Les deux partagent la même sémantique de TTL / stale-while-revalidate / invalidation par tags. Choisissez-en une seule — ne faites pas de double mise en cache.

> Le cache fluide s'active explicitement à chaque appel (`.cache(...)`) sur un service obtenu via `peer.queryFluentInterface(...)`. Le chemin de base `createClient()` / `HttpClient` ne met **pas** en cache — ses options `http.caching` / `http.cacheTTL` sont actuellement sans effet.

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
| `staleTime` | `0` | Les données restent fraîches pendant N ms ; tant qu'elles sont fraîches, aucun nouvel appel n'est déclenché à l'abonnement |
| `cacheTime` | `5 * 60_000` | Supprime l'entrée du cache N ms après le démontage du dernier abonné |
| `refetchOnMount` | `true` | Relance la requête lorsqu'un composant s'abonnant à cette clé est monté |
| `refetchOnWindowFocus` | `true` | Relance la requête lorsque l'onglet retrouve le focus |
| `refetchOnReconnect` | `true` | Relance la requête lors de la reconnexion WebSocket / réseau |
| `refetchInterval` | `false` | Relance périodique de la requête en ms |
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

Les arguments sont comparés par égalité profonde — `{a:1, b:2}` et `{b:2, a:1}` correspondent. Les utilitaires bas niveau de correspondance de clés et de regroupement par lots (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) peuvent également être importés directement depuis `@omnitron-dev/netron-react/cache`.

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

Les méthodes de filtrage de style TanStack résident sur le **client** ; les méthodes de lecture/écriture bas niveau résident sur le **QueryCache** (`client.getQueryCache()`) :

| Méthode | Emplacement | Effet |
| ------- | ----------- | ----- |
| `getQueryCache().get(key)` | cache | Lit les données en cache sans s'abonner |
| `getQueryCache().set(key, data)` | cache | Écrit directement dans le cache et remplace les lectures en cours pour cette clé |
| `getQueryCache().setError(key, error)` | cache | Enregistre un état d'erreur explicite sur l'entrée de requête |
| `invalidateQueries(filters)` | client | Marque les requêtes standard et infinies correspondantes comme périmées tout en conservant les valeurs en cache visibles ; les abonnés actifs relancent la requête (les requêtes infinies actualisent les pages conservées dans l'ordre et les valident ensemble) |
| `removeQueries(filters)` | client | Supprime du cache |
| `cancelQueries(filters)` | client | Interrompt les requêtes en cours correspondant au filtre |
| `prefetchQuery(key, fetcher)` | client | Préchauffe le cache sans rendu |
| `clear()` | client | Supprime tout |

Les écritures directes (`set`) et l'invalidation remplacent les lectures en cours et signalent l'annulation afin qu'une réponse tardive d'une requête précédente ne puisse pas écraser un état plus récent. Les requêtes standard et les requêtes infinies stockent des entrées de cache distinctes, tandis que les méthodes de filtrage du client (`invalidateQueries`, `removeQueries`, `cancelQueries`) ciblent les deux avec les mêmes `QueryFilters`.

### Limites de compte et de permissions {#account-and-permission-boundaries}

Une fois que le transport a terminé tout rafraîchissement de jeton, une réponse finale `401` ou `403` efface à la fois les entrées standard et infinies pour cette clé de requête exacte (y compris les pages conservées et les curseurs) et supprime toute copie affichée via `keepPreviousData`. Une panne transitoire peut laisser la dernière réponse réussie visible, tandis qu'une fois l'accès refusé, une panne ultérieure maintient le résultat vide.

Lorsque le serveur pousse un événement de révocation d'accès avant la lecture suivante, marquez immédiatement la clé concernée :

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` annule les lectures en attente pour cette clé afin qu'une réponse tardive ne puisse pas la repeupler, et les observateurs ignorent `initialData` et `placeholderData` tant que le refus est en cache, jusqu'à une lecture réussie ou une écriture explicite ultérieure.

La modification des identifiants d'authentification sur un transport existant ne partitionne toujours pas automatiquement le `QueryCache`. Pour éviter que les lectures mises en cache d'un compte ou d'un rôle n'apparaissent après un changement d'utilisateur ou une révocation d'accès :

- Incluez le compte actif ou la portée de permissions dans la clé de requête lorsque des vues en cache peuvent survivre à un changement d'identité.
- Désactivez `keepPreviousData` lors du franchissement des limites d'espace de travail ou d'autorisation.
- Appelez `client.clear()`, construisez un nouveau `NetronReactClient`, ou remontez `NetronProvider` / `MultiBackendProvider` avec une nouvelle `key` React lors de la déconnexion ou du changement de compte.

Pour modifier fonctionnellement une valeur en cache, effectuez une lecture suivie d'une écriture :

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Modèles de filtrage {#filter-patterns}

Les méthodes de filtrage du client prennent un objet `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` effectue par défaut une correspondance par préfixe ; ajoutez `exact: true` pour une correspondance exacte.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forme fonctionnelle `predicate` vous permet d'invalider selon l'ancienneté, l'état ou toute condition personnalisée.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Flux lors du montage du composant :

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` est exposé dans le résultat — les composants peuvent afficher un indicateur discret « actualisation en cours » pendant l'exécution de stale-while-revalidate.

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

Modèle :
1. **Annuler** pour éviter toute situation de compétition avec les requêtes en cours.
2. **Capturer l'état** pour permettre le retour arrière.
3. **Écriture optimiste** pour un retour visuel instantané.
4. **Retour arrière en cas d'erreur** — restaurer la capture.
5. **Invalider une fois terminé** — resynchroniser avec l'état réel du serveur.

## Invalidation par tags {#tag-based-invalidation}

Pour les clients HTTP non-React, attachez un `HttpCacheManager` au pair et étiquetez les appels via l'interface fluide `.cache({ tags })` :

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

Les tags sont des chaînes de caractères arbitraires — modèles courants :

- `user:<id>` — invalider les requêtes d'un utilisateur
- `tenant:<id>` — invalider les requêtes d'un locataire (tenant)
- `entity:<type>` — invalider une collection
- `feature:<flag>` — invalider lorsqu'un indicateur de fonctionnalité (feature flag) bascule

Une même entrée de cache peut porter plusieurs tags ; l'invalidation de l'un d'eux suffit à supprimer l'entrée. `cache.invalidate()` accepte également une `RegExp` de clé ou une chaîne `'prefix*'` pour une invalidation par motif.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Lorsque l'utilisateur survole un lien, préchargez les données de la cible afin que la page de destination s'affiche instantanément.

## Statistiques du cache {#cache-stats}

L'instance fluide `HttpCacheManager` expose des statistiques de succès et d'échecs de cache (hits/misses) :

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Affichez-les dans les outils de développement ou dans un tableau de bord de métriques.

## Parité avec React Query {#react-query-parity}

L'API QueryCache de netron-react est volontairement compatible avec TanStack Query à haut niveau — si vous avez déjà utilisé React Query, le modèle mental reste identique. Les différences :

- La clé de cache est `[service, method, args]` et non libre.
- Elle s'appuie sur netron-browser et non sur fetch brut.
- L'abonnement passe par les hooks `useService` / `useQuery` ; la structure reste la même.

## Bonnes pratiques {#best-practices}

- **`staleTime` ≥ 30 s** pour la plupart des requêtes de lecture — évite des rechargements inutiles.
- **`refetchOnWindowFocus: true`** pour les tableaux de bord et les interfaces d'administration — garde les données à jour au retour sur un onglet.
- **Mises à jour optimistes** pour des mutations à retour rapide — mais invalidez toujours une fois l'opération terminée pour converger avec l'état réel du serveur.
- **Invalidez avec la clé la plus large pertinente** après les mutations — invalider `['users']` après la création d'un utilisateur couvre les appels `list`, `count` et `getUser`.
- **Utilisez des tags pour les clients non-React** — plus simples à maîtriser que les motifs de clés.
- **Ne mettez pas en cache les appels de mutation.** `delete` / `update` ne doivent jamais lire depuis le cache.

## Anti-modèles {#anti-patterns}

- **`staleTime: 0` partout.** Annule l'intérêt du cache ; chaque montage relance la requête.
- **`cacheTime: Infinity`.** Le cache grossit sans limite ; le premier appel après un rechargement de page reste de toute façon à froid.
- **Écritures manuelles dans le cache depuis plusieurs composants.** Utilisez l'invalidation ; les écritures manuelles finissent par diverger.
- **Mise en cache de listes paginées sans clés tenant compte de la page.** `[users, list, {page: 1}]` et `[users, list, {page: 2}]` doivent être des clés distinctes.
- **Invalidation à chaque frappe clavier.** Appliquez un anti-rebond (debounce) ou déclenchez-la sur `onBlur`.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interface fluide `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache partagé entre backends
