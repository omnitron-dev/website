---
sidebar_position: 6
id: "fr/frontend/netron/caching"
slug: "/fr/docs/frontend/netron/caching"
title: "Mise en cache"
description: "Cache LRU, stale-while-revalidate, invalidation par tags."
locale: "fr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Mise en cache {#caching}

netron-browser met en cache les réponses HTTP via son **interface HTTP fluente** (`HttpCacheManager`) ; netron-react ajoute par-dessus un cache de requêtes doté d'abonnements adaptés à React.

## Deux couches de cache {#two-cache-layers}

| Couche | Quand l'utiliser |
| ----- | ----------- |
| **Cache fluent netron-browser** (`HttpCacheManager`) | JS natif / web workers / clients HTTP hors React |
| **QueryCache netron-react** | Applications React — utilisé par `useQuery` |

Les deux partagent la même sémantique de TTL, de stale-while-revalidate et d'invalidation par tags. Choisissez-en une seule — ne faites pas de double mise en cache.

> Le cache fluent est activé à la demande par appel (`.cache(...)`) sur un
> service obtenu via `peer.queryFluentInterface(...)`. Le
> chemin standard `createClient()` / `HttpClient` ne met **pas** en cache —
> ses options `http.caching` / `http.cacheTTL` sont actuellement
> inactives.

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

| Option | Défaut | Signification |
| ------ | ------- | ------- |
| `staleTime` | `0` | Les données restent fraîches pendant N ms ; tant qu'elles le sont, aucun rechargement à l'abonnement |
| `cacheTime` | `5 * 60_000` | Supprime du cache N ms après le démontage du dernier abonné |
| `refetchOnMount` | `true` | Recharge lorsqu'un composant s'abonnant à cette clé est monté |
| `refetchOnWindowFocus` | `false` | Recharge lorsque l'onglet reprend le focus |
| `refetchOnReconnect` | `true` | Recharge lors de la reconnexion WS / réseau |
| `refetchInterval` | `false` | Rechargement périodique en ms |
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
correspondent.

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

Les méthodes de filtrage de style TanStack résident sur le **client** ; les
méthodes de lecture/écriture bas niveau résident sur le **QueryCache**
(`client.getQueryCache()`) :

| Méthode | Emplacement | Effet |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | Lit les données en cache sans s'abonner |
| `getQueryCache().set(key, data)` | cache | Écrit directement dans le cache et remplace les lectures en cours pour cette clé |
| `getQueryCache().setError(key, error)` | cache | Enregistre un état d'erreur explicite sur l'entrée de requête |
| `invalidateQueries(filters)` | client | Marque les requêtes standard et infinies correspondantes comme périmées tout en gardant les valeurs en cache visibles ; les abonnés actifs rechargent (les requêtes infinies actualisent les pages conservées dans l'ordre et valident l'ensemble) |
| `removeQueries(filters)` | client | Supprime du cache |
| `cancelQueries(filters)` | client | Annule les requêtes en cours correspondant au filtre |
| `prefetchQuery(key, fetcher)` | client | Préchauffe le cache sans rendu |
| `clear()` | client | Vide entièrement le cache |

Les écritures directes (`set`) et l'invalidation supplantent les lectures en cours et signalent
l'annulation afin qu'une réponse tardive d'une requête antérieure ne puisse pas écraser un état
plus récent. Les requêtes standard et les requêtes infinies stockent des entrées de cache distinctes, tandis que
les méthodes de filtrage du client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
ciblent les deux selon les mêmes `QueryFilters`.

### Limites de compte et de permissions {#account-and-permission-boundaries}

La modification des identifiants d'authentification sur un transport existant ne partitionne pas
automatiquement `QueryCache`. Pour éviter que les lectures en cache d'un compte ou d'un rôle
n'apparaissent après un changement d'utilisateur ou une révocation d'accès :

- Incluez le compte actif ou le périmètre de permissions dans la clé de requête lorsque des vues
  en cache peuvent survivre à un changement d'identité.
- Désactivez `keepPreviousData` lors du franchissement de limites d'espace de travail ou d'autorisation.
- Appelez `client.clear()`, instanciez un nouveau `NetronReactClient`, ou remontez
  `NetronProvider` / `MultiBackendProvider` avec une nouvelle `key` React lors de la déconnexion
  ou du changement de compte.

Pour mettre à jour une valeur en cache de manière fonctionnelle, lisez puis écrivez :

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Modèles de filtrage {#filter-patterns}

Les méthodes de filtrage du client acceptent un objet `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` effectue une correspondance par préfixe par défaut ; ajoutez `exact: true` pour
une correspondance exacte.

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

`isStale` est exposé dans le résultat — les composants peuvent afficher un
discret indicateur « actualisation en cours » pendant l'exécution du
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
1. **Annuler** pour éviter toute situation de compétition avec les requêtes en cours.
2. **Prendre un instantané** en vue d'un retour en arrière.
3. **Écriture optimiste** pour un retour visuel immédiat dans l'interface.
4. **Retour en arrière en cas d'erreur** — restaurer l'instantané.
5. **Invalider à la résolution** — resynchroniser avec l'état réel du serveur.

## Invalidation par tags {#tag-based-invalidation}

Pour les clients HTTP hors React, attachez un `HttpCacheManager` au
pair et annotez les appels via l'interface fluente `.cache({ tags })` :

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

Les tags sont des chaînes arbitraires — exemples courants :

- `user:<id>` — invalide les requêtes d'un utilisateur donné
- `tenant:<id>` — invalide les requêtes d'un locataire donné
- `entity:<type>` — invalide une collection
- `feature:<flag>` — invalide lorsqu'un indicateur de fonctionnalité change d'état

Une même entrée de cache peut porter plusieurs tags ; l'invalidation d'un
seul d'entre eux supprime l'entrée. `cache.invalidate()` accepte également une `RegExp`
de clé ou une chaîne `'prefix*'` pour une invalidation par motif.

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

Lorsque l'utilisateur survole un lien, préchargez les données de la cible afin que la
destination s'affiche instantanément.

## Statistiques du cache {#cache-stats}

L'instance fluente `HttpCacheManager` expose des statistiques de succès et d'échecs de cache :

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Exposez-les dans les outils de développement ou dans un tableau de bord de métriques.

## Parité avec React Query {#react-query-parity}

L'API QueryCache de netron-react est volontairement compatible à haut niveau
avec TanStack Query — si vous avez déjà utilisé React Query, le modèle
mental reste le même. Voici les différences :

- La clé de cache suit la forme `[service, method, args]` et non un format libre.
- Le stockage repose sur netron-browser et non sur un appel fetch brut.
- L'abonnement passe par les hooks `useService` / `useQuery`, avec une signature identique.

## Bonnes pratiques {#best-practices}

- **`staleTime` ≥ 30 s** pour la plupart des requêtes en lecture — évite les
  rechargements inutiles.
- **`refetchOnWindowFocus: true`** pour les tableaux de bord et interfaces
  d'administration — maintient les données à jour lors du retour sur un onglet.
- **Mises à jour optimistes** pour les mutations nécessitant un retour rapide — mais
  invalidez toujours à la résolution pour converger vers l'état du serveur.
- **Invalidez avec la clé pertinente la plus large** après les mutations —
  invalider `['users']` après la création d'un utilisateur couvre les appelants
  de `list`, `count` et `getUser`.
- **Utilisez des tags pour les clients hors React** — plus simples à appréhender
  que les motifs de clés.
- **Ne mettez pas en cache les appels de mutation.** `delete` / `update` ne doivent
  jamais lire depuis le cache.

## Anti-modèles {#anti-patterns}

- **`staleTime: 0` partout.** Annule l'intérêt du cache ; chaque montage
  déclenche un rechargement.
- **`cacheTime: Infinity`.** Le cache croît sans limite ; le premier appel
  après un rechargement de page reste de toute façon à froid.
- **Écritures manuelles dans le cache depuis plusieurs composants.** Utilisez
  l'invalidation ; les écritures manuelles finissent par diverger.
- **Mettre en cache des listes paginées sans clés tenant compte de la page.**
  `[users, list, {page: 1}]` et `[users, list, {page: 2}]`
  doivent être des clés distinctes.
- **Invalider après chaque frappe clavier.** Appliquez un anti-rebond (debounce) ou déplacez
  l'opération vers `onBlur`.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluent / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache partagé entre plusieurs backends
