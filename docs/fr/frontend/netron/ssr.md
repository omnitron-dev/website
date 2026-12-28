---
sidebar_position: 11
id: "fr/frontend/netron/ssr"
slug: "/fr/docs/frontend/netron/ssr"
title: "Rendu côté serveur (SSR)"
description: "Rendu côté serveur — déshydratation / réhydratation et sécurité de l'hydratation."
locale: "fr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Rendu côté serveur (SSR) {#ssr}

netron-react prend en charge le rendu côté serveur en sérialisant le
QueryCache sur le serveur et en le réhydratant sur le client.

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

La méthode `dehydrate()` côté serveur renvoie un instantané du cache
sous forme d'objet simple (de manière synchrone, sans `await`). La méthode
`hydrate()` côté client remplit le nouveau cache du client à partir de cet instantané.

## Sémantique de l'hydratation {#hydration-semantics}

Après l'hydratation :
- Les requêtes déjà en cache provenant du serveur ne sont **pas** relancées au montage
  (tant qu'elles ne deviennent pas périmées selon `staleTime`).
- Les abonnements ne sont pas transférés : ils se réabonnent côté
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

`useHydration()` renvoie `{ isHydrating, markHydrated }` (`HydrationContextValue`),
et non un booléen. Lorsque le rendu côté client doit **brancher** selon que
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

Cela s'avère utile pour toute interface dépendant d'un état exclusif au navigateur (localStorage,
`window.matchMedia`, etc.) : renvoyez `null` jusqu'à la fin de l'hydratation afin
d'éviter toute divergence entre le rendu SSR et le client.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Pour le streaming, privilégiez des limites `<Suspense>` autour des sections
liées aux données ; passez `{ suspense: true }` à `useQuery` pour une intégration
propre.

## Déshydratation par utilisateur {#per-user-dehydration}

Utilisez un cache propre à chaque requête pour les données authentifiées. Pour un service en amont
qui accepte des identifiants Bearer, placez le jeton sur le client HTTP qui effectue
l'appel. Conservez l'URL de base en amont dans une configuration serveur de confiance.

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

`dehydrate()` ne prend aucun argument : elle ne déshydrate automatiquement
que les requêtes **réussies**. Les requêtes en erreur ou en cours d'exécution sont
ignorées afin que le client les réessaie à neuf, et l'état des mutations est
local à la requête. Pour exclure les entrées sensibles de l'instantané,
supprimez-les du cache avant la déshydratation :

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considérations sur la taille du bundle {#bundle-size-considerations}

Le navigateur et le SSR utilisent le même point d'entrée de paquet. Sélectionner
`transport: 'http'` exécute le chemin HTTP et évite d'ouvrir un socket sur le serveur.
La taille du bundle dépend des imports et du résultat produit par le bundler.

## Mises en garde {#caveats}

- **Les abonnements ne persistent pas.** Côté serveur, ils ne sont pas
  initiés ; le client prend le relais.
- **Les mutations optimistes** en cours au moment de la déshydratation sont
  perdues — laissez-les se terminer d'abord.
- **Les données sensibles au temps** (horloges, « il y a X minutes ») nécessitent
  `suppressHydrationWarning` sur l'élément conteneur ou un rendu
  conditionné par `useHydration`.

## Bonnes pratiques {#best-practices}

- **Préchargez les données au-dessus de la ligne de flottaison.** Ne déshydratez pas toute
  l'application — sélectionnez uniquement les requêtes qui alimentent le rendu initial.
- **Des clients par utilisateur.** Ne réutilisez pas un client côté serveur
  d'une requête à l'autre.
- **`staleTime > 0` pour les requêtes déshydratées.** Sinon, le
  client relance immédiatement la requête, ce qui annule l'intérêt du SSR.
- **`useHydration` pour l'interface réservée au navigateur.** Sélecteur de thème, géolocalisation,
  indicateurs de fonctionnalités — conditionnez leur affichage.

## Anti-modèles {#anti-patterns}

- **Partager un cache déshydraté entre utilisateurs.** Cela provoque des fuites de données.
- **WebSocket en streaming sur le serveur.** Le WebSocket ne fonctionne pas
  avant l'hydratation ; le cache est réhydraté, mais les abonnements en temps réel
  démarrent sur le client.
- **`client.hydrate()` sans préchargement serveur correspondant.** Le
  cache reste vide ; vous avez ajouté de la complexité pour rien.

## Voir aussi {#see-also}

- [Mise en cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — sémantique SSR de `useQuery`
- [Transports](./transports.md) — HTTP pour les runtimes edge
