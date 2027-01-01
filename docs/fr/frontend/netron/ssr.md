---
sidebar_position: 11
id: "fr/frontend/netron/ssr"
slug: "/fr/docs/frontend/netron/ssr"
title: "Rendu côté serveur (SSR)"
description: "Rendu côté serveur — déshydratation / hydratation et sécurité d'hydratation."
locale: "fr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Rendu côté serveur (SSR) {#ssr}

netron-react prend en charge le rendu côté serveur en sérialisant le
QueryCache côté serveur puis en le réhydratant côté client.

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

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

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

La méthode `dehydrate()` côté serveur retourne un instantané du cache
sous forme d'objet simple (de manière synchrone, sans `await`). La méthode `hydrate()`
côté client alimente le cache du nouveau client à partir de cet instantané.

## Sémantique d'hydratation {#hydration-semantics}

Après l'hydratation :
- Les requêtes mises en cache depuis le serveur **ne sont pas** relancées au montage
  (tant qu'elles ne deviennent pas périmées selon `staleTime`). `DehydratedState` omet `QueryRead`
  et `hydrate()` initialise chaque entrée avec `lastReadRevision: 0` et
  `isReadConfirmed: false` — les instantanés SSR hydratés n'affirment jamais de
  confirmation de lecture côté client.
- Les abonnements ne sont pas transférés — ils se réabonnent côté
  client.
- L'état des mutations n'est pas déshydraté (il est local à chaque requête).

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
et non un booléen. Lorsque le rendu côté client doit **aiguiller** son comportement selon que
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
`window.matchMedia`, etc.) — retournez `null` tant que l'hydratation n'est pas terminée afin
d'éviter toute divergence entre le SSR et le client.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Pour le streaming, privilégiez les limites `<Suspense>` autour des sections
liées aux données ; passez `{ suspense: true }` à `useQuery` pour une
intégration fluide.

## Déshydratation par utilisateur {#per-user-dehydration}

Utilisez un cache limité à la portée de la requête pour les données authentifiées. Pour un service en amont
acceptant des jetons Bearer, placez le jeton sur le client HTTP qui effectue
l'appel. Conservez l'URL de base du service en amont dans une configuration serveur de confiance.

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

`dehydrate()` ne prend aucun argument — elle déshydrate automatiquement
uniquement les requêtes classiques **réussies**. Les requêtes en erreur ou en cours ainsi que toutes
les entrées [`useSensitiveQuery`](./react.md#usesensitivequery) (qui restent à l'état inactif
pendant le SSR et résident dans des espaces de noms de cache privés) sont automatiquement exclues,
et l'état des mutations est local à chaque requête. Pour exclure d'autres entrées de cache ordinaires
de l'instantané, supprimez-les avant la déshydratation :

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considérations sur la taille du bundle {#bundle-size-considerations}

Le navigateur et le SSR utilisent le même point d'entrée de package. Sélectionner
`transport: 'http'` emprunte la voie HTTP et évite d'ouvrir un socket sur le serveur.
La taille du bundle dépend des imports et de la sortie du bundler.

## Points d'attention {#caveats}

- **Les abonnements ne persistent pas.** Côté serveur, ils ne sont pas
  initialisés ; le client prend le relais.
- **Les mutations optimistes** en cours au moment de la déshydratation sont
  perdues — laissez-les d'abord se terminer.
- **Les données sensibles au temps** (horloges, « il y a X minutes ») nécessitent
  `suppressHydrationWarning` sur l'élément conteneur ou un rendu
  conditionné par `useHydration`.

## Bonnes pratiques {#best-practices}

- **Préchargez les données au-dessus de la ligne de flottaison.** Ne déshydratez pas toute
  l'application — sélectionnez les requêtes qui alimentent le rendu initial.
- **Un client par utilisateur.** Ne réutilisez pas un client côté serveur
  d'une requête à l'autre.
- **`staleTime > 0` pour les requêtes déshydratées.** Sinon, le
  client relance immédiatement les requêtes, annulant l'intérêt du SSR.
- **`useHydration` pour l'interface propre au navigateur.** Sélecteur de thème, géolocalisation,
  indicateurs de fonctionnalités — conditionnez-les.

## Anti-modèles {#anti-patterns}

- **Partager un cache déshydraté entre utilisateurs.** Cela provoque des fuites de données.
- **Diffuser en WebSocket sur le serveur.** WebSocket ne fonctionne pas
  avant l'hydratation ; le cache est réhydraté, mais les abonnements en temps réel
  démarrent côté client.
- **`client.hydrate()` sans préchargement serveur correspondant.** Le
  cache est vide ; vous avez ajouté de la complexité inutilement.

## Voir aussi {#see-also}

- [Mise en cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — sémantique SSR de `useQuery`
- [Transports](./transports.md) — HTTP pour les environnements d'exécution edge
