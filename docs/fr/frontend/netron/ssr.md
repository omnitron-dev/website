---
sidebar_position: 11
id: "fr/frontend/netron/ssr"
slug: "/fr/docs/frontend/netron/ssr"
title: "Rendu côté serveur (SSR)"
description: "Rendu côté serveur — déshydratation / réhydratation, sûreté de l'hydratation."
locale: "fr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Rendu côté serveur (SSR) {#ssr}

netron-react prend en charge le rendu côté serveur en sérialisant le
QueryCache sur le serveur et en le réhydratant côté client.

## Modèle — style Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Côté serveur, `dehydrate()` retourne un instantané du cache sous forme
d'objet simple (de manière synchrone — sans `await`). Côté client, la
méthode `hydrate()` alimente le nouveau cache du client à partir de cet
instantané.

## Sémantique de l'hydratation {#hydration-semantics}

Après l'hydratation :
- Les requêtes mises en cache par le serveur ne sont **pas** relancées au montage
  (tant qu'elles ne deviennent pas obsolètes selon `staleTime`). `DehydratedState` omet `QueryRead`
  et `hydrate()` initialise chaque entrée avec `lastReadRevision: 0` et
  `isReadConfirmed: false` — les instantanés SSR hydratés n'affirment jamais de
  confirmation de lecture côté client.
- Les abonnements ne sont pas conservés — ils sont réabonnés côté
  client.
- L'état des mutations n'est pas déshydraté (il reste local à la requête).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` retourne `{ isHydrating, markHydrated }` (`HydrationContextValue`),
et non un booléen. Lorsque le rendu côté client doit **aiguiller** selon que
l'hydratation est terminée ou non, déstructurez `isHydrating` :

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Utile pour toute interface dépendant d'un état propre au navigateur (localStorage,
`window.matchMedia`, etc.) — renvoyez `null` jusqu'à la fin de l'hydratation afin
d'éviter toute divergence entre SSR et client.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Pour le streaming, privilégiez des limites `<Suspense>` autour des sections
liées aux données ; passez `{ suspense: true }` à `useQuery` pour une
intégration fluide.

## Déshydratation par utilisateur {#per-user-dehydration}

Utilisez un cache limité à la requête pour les données authentifiées. Pour un service
amont acceptant des jetons Bearer, placez le jeton sur le client HTTP qui effectue
l'appel. Conservez l'URL de base amont dans une configuration serveur de confiance.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

N'incluez dans la page que les données que l'utilisateur à l'origine de la requête est autorisé à recevoir.

## Exclure des requêtes de la déshydratation {#excluding-queries-from-dehydration}

`dehydrate()` ne prend aucun argument — il ne déshydrate automatiquement
que les requêtes ordinaires **réussies**. Les requêtes en erreur ou en cours ainsi que toutes les
entrées [`useSensitiveQuery`](./react.md#usesensitivequery) (qui retournent l'état inactif
pendant le SSR et résident dans des espaces de noms de cache privés) sont automatiquement exclues,
et l'état des mutations est local à la requête. Pour exclure d'autres entrées de cache ordinaires
de l'instantané, supprimez-les avant la déshydratation :

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considérations sur la taille du bundle {#bundle-size-considerations}

Le navigateur et le SSR utilisent le même point d'entrée de paquet. Sélectionner
`transport: 'http'` exécute le chemin HTTP et évite d'ouvrir un socket sur le serveur.
La taille du bundle dépend des imports et de la sortie du bundler.

## Points d'attention {#caveats}

- **Les abonnements ne persistent pas.** Côté serveur, ils ne sont pas
  initialisés ; le client prend le relais.
- **Les mutations optimistes** en cours au moment de la déshydratation sont
  perdues — laissez-les se terminer d'abord.
- **Les données sensibles au temps** (horloges, « il y a X minutes ») nécessitent
  `suppressHydrationWarning` sur l'élément englobant ou un rendu conditionné par
  `useHydration`.

## Bonnes pratiques {#best-practices}

- **Préchargez les données visibles au chargement.** Ne déshydratez pas toute
  l'application — sélectionnez les requêtes qui alimentent le rendu initial.
- **Clients par utilisateur.** Ne réutilisez pas un client côté serveur
  d'une requête à l'autre.
- **`staleTime > 0` pour les requêtes déshydratées.** Sinon, le
  client relance immédiatement les requêtes, annulant l'intérêt du SSR.
- **`useHydration` pour l'interface réservée au navigateur.** Sélecteur de thème, géolocalisation,
  indicateurs de fonctionnalités — conditionnez-les.

## Anti-modèles {#anti-patterns}

- **Partager un cache déshydraté entre utilisateurs.** Cela provoque des fuites de données.
- **Streaming WebSocket sur le serveur.** WebSocket ne fonctionne pas
  avant l'hydratation ; le cache se réhydrate, mais les abonnements en temps réel
  démarrent côté client.
- **`client.hydrate()` sans préchargement serveur correspondant.** Le
  cache est vide ; vous avez ajouté de la complexité pour rien.

## Voir aussi {#see-also}

- [Mise en cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — sémantique SSR de `useQuery`
- [Transports](./transports.md) — HTTP pour les environnements edge
