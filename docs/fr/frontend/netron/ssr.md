---
sidebar_position: 11
id: "fr/frontend/netron/ssr"
slug: "/fr/docs/frontend/netron/ssr"
title: "Rendu côté serveur (SSR)"
description: "Rendu côté serveur — déshydratation / hydratation, sécurité de l'hydratation."
locale: "fr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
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
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

La méthode `dehydrate()` côté serveur retourne un instantané du cache sous forme
d'objet simple (de manière synchrone — sans `await`). L'appel à `client.hydrate(dehydratedState)`
remplit le cache avant le rendu initial, tandis que le passage de `dehydratedState` à
`<NetronProvider>` pilote `useHydration().isHydrating` et protège l'hydratation
contre les réinitialisations de portée de requête (sans cette prop, `useHydration().isHydrating`
reste à `false`).

## Sémantique d'hydratation {#hydration-semantics}

Après l'hydratation :
- Les requêtes mises en cache depuis le serveur **ne sont pas** réexécutées au montage
  (tant qu'elles ne deviennent pas périmées selon `staleTime`). `DehydratedState` omet `QueryRead`
  et `hydrate()` initialise chaque entrée avec `lastReadRevision: 0` et
  `isReadConfirmed: false` — les instantanés SSR hydratés n'affirment jamais de
  confirmation de lecture côté client.
- Les abonnements ne sont pas transférés — ils se réabonnent côté
  client.
- L'état des mutations n'est pas déshydraté (il est local à la requête).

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
et non un booléen. Lorsque le rendu côté client doit **brancher** son comportement selon que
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

Utile pour toute interface utilisateur qui dépend d'un état propre au navigateur (localStorage,
`window.matchMedia`, etc.) — rendez `null` jusqu'à la fin de l'hydratation pour
éviter toute divergence entre le SSR et le client.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Pour le streaming, privilégiez des frontières `<Suspense>` autour des sections
liées aux données ; passez `{ suspense: true }` à `useQuery` pour une
intégration fluide.

## Déshydratation par utilisateur {#per-user-dehydration}

Utilisez un cache limité à la requête pour les données authentifiées. Pour un service amont
qui accepte des identifiants Bearer, placez le jeton sur le client HTTP qui effectue
l'appel. Conservez l'URL de base du service amont dans une configuration serveur de confiance.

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

## Exclusion de requêtes de la déshydratation {#excluding-queries-from-dehydration}

`dehydrate()` ne prend aucun argument — il déshydrate automatiquement
uniquement les requêtes ordinaires **réussies**. Les requêtes en erreur ou en cours ainsi que toutes les
entrées [`useSensitiveQuery`](./react.md#usesensitivequery) (qui retournent l'état inactif
pendant le SSR et vivent dans des espaces de noms de cache privés) sont automatiquement exclues,
et l'état des mutations est local à la requête. Pour maintenir d'autres entrées ordinaires du cache
hors de l'instantané, supprimez-les avant la déshydratation :

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considérations sur la taille du bundle {#bundle-size-considerations}

Le navigateur et le SSR utilisent le même point d'entrée de package. La sélection de
`transport: 'http'` exécute le chemin HTTP et évite d'ouvrir un socket sur le serveur.
La taille du bundle dépend des imports et de la sortie du bundler.

## Mises en garde {#caveats}

- **Les abonnements ne persistent pas.** Côté serveur, ils ne sont pas
  initialisés ; le client prend le relais.
- **Les mutations optimistes** en cours au moment de la déshydratation sont
  perdues — laissez-les d'abord se terminer.
- **Les données sensibles au temps** (horloges, « il y a X minutes ») nécessitent
  `suppressHydrationWarning` sur l'élément englobant ou un
  rendu conditionné par `useHydration`.

## Bonnes pratiques {#best-practices}

- **Préchargez les données au-dessus de la ligne de flottaison.** Ne déshydratez pas toute
  l'application — sélectionnez les requêtes qui alimentent le rendu initial.
- **Des clients par utilisateur.** Ne réutilisez pas un client côté serveur
  entre plusieurs requêtes.
- **`staleTime > 0` pour les requêtes déshydratées.** Sinon, le
  client relance immédiatement une requête, ce qui annule l'intérêt du SSR.
- **`useHydration` pour l'interface réservée au navigateur.** Sélecteur de thème, géolocalisation,
  indicateurs de fonctionnalités — conditionnez leur affichage.

## Anti-modèles {#anti-patterns}

- **Partager un cache déshydraté entre utilisateurs.** Cela provoque des fuites de données.
- **Diffuser un WebSocket en streaming sur le serveur.** WS ne fonctionne pas
  avant l'hydratation ; le cache se réhydrate, mais les abonnements en temps réel
  démarrent côté client.
- **`client.hydrate()` sans préchargement serveur correspondant.** Le
  cache est vide ; vous avez ajouté de la complexité pour rien.

## Voir aussi {#see-also}

- [Mise en cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — sémantique SSR de `useQuery`
- [Transports](./transports.md) — HTTP pour les environnements d'exécution edge
