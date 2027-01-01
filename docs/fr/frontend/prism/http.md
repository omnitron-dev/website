---
id: "fr/frontend/prism/http"
slug: "/fr/docs/frontend/prism/http"
title: "Client HTTP"
description: "Requêtes REST typées, annulation, intercepteurs et nouvelles tentatives explicites."
locale: "fr"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fournit `createHttpClient` et l'instance partagée `http`
pour les API HTTP courantes. Ce module est distinct du client RPC Netron.
Utilisez-le pour les points de terminaison REST et les téléchargements ; utilisez
[les liaisons Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron)
pour les services RPC nommés.

## Effectuer une requête {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Le résultat est de type `HttpResponse<T>` avec `data`, `status`, `statusText`,
`headers` (normalisés avec des clés en minuscules) et la propriété `config` d'origine.
Le paramètre générique décrit la charge utile attendue ; il ne valide pas le JSON
à l'exécution. Validez les charges utiles non fiables à la frontière de l'application.

Les données de requête (`data`) sont toujours sérialisées avec `JSON.stringify` — `FormData`,
`Blob`, `URLSearchParams` et les corps sous forme de chaînes brutes ne sont pas transmis
tels quels (utilisez `fetch` natif pour les téléversements multipart ou les corps de
requête binaires). La vérification automatique de `Content-Type: application/json`
teste `headers['content-type']` en minuscules. Lorsque `responseType` vaut `'json'`,
un corps de réponse illisible ou non JSON est désormais rejeté avec une `HttpError`
portant le statut HTTP (sans jamais renvoyer silencieusement `data: null` ni rejouer
une réponse 2xx).

## Surface de requête {#request-surface}

| Méthode | Arguments |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL et configuration de requête optionnelle |
| `post`, `put`, `patch` | URL, corps et configuration de requête optionnelle |
| `request` | Une configuration `HttpRequestConfig` complète |
| `extend` | Crée un autre client avec une configuration fusionnée |
| `getConfig` | Lit la configuration actuelle du client |

`createHttpClient` accepte `baseUrl`, `headers`, `timeout` (`30_000` ms par défaut),
`retry`, `withCredentials` (`false` par défaut, correspondant à `credentials: 'same-origin'`),
ainsi que des listes initiales `requestInterceptors`, `responseInterceptors` et `errorInterceptors`.
La configuration par requête (`HttpRequestConfig`) ajoute `params` pour les paramètres de requête,
`headers`, `responseType` (`json`, `text`, `blob` ou `arraybuffer`),
`rawResponse` (ignorer l'analyse de la réponse) et `tags` (métadonnées de l'appelant). Configurez
la politique CORS et CSRF du serveur dès que `withCredentials: true` franchit une
origine. `extend()` capture un instantané des intercepteurs actuels du parent et fusionne
superficiellement `headers` (il ne fusionne pas en profondeur les options `retry` imbriquées).

## Annuler les opérations lors de la libération {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` est une interface TypeScript plutôt qu'une classe d'exécution (affinez
les valeurs interceptées avec `err instanceof Error && err.name === 'HttpError'`),
exposant les champs optionnels `status`, `statusText`, `data`, `headers`, `cancelled`
et `timeout`, ainsi que la propriété `config` de la requête. `signal` et `timeout`
restent tous deux actifs pendant la lecture du corps de la réponse et pendant les
délais d'attente entre nouvelles tentatives. Une défaillance réseau peut ne pas
comporter de statut HTTP. Affinez le type de la valeur interceptée avant de lire
ces propriétés.

## Intercepteurs et nouvelles tentatives {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` et `addErrorInterceptor`
renvoient des fonctions de suppression. Installez les intercepteurs persistants une
seule fois ; supprimez les intercepteurs temporaires lorsque leur propriétaire est
libéré. Les intercepteurs de requête s'exécutent de nouveau à chaque nouvelle tentative ;
les intercepteurs d'erreur ne s'exécutent qu'après épuisement des tentatives et relèvent
toujours l'erreur (ils ne peuvent pas substituer une réponse de récupération).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuration des nouvelles tentatives accepte `maxRetries` (`0` par défaut),
`retryDelay` (temporisation exponentielle par défaut `Math.min(1000 * 2 ** attempt, 30_000)` ms)
et `retryCondition(error, attempt)`. Lorsque les nouvelles tentatives sont activées,
la fonction `retryCondition` par défaut réessaie **uniquement les méthodes HTTP sûres (`GET`, `HEAD`, `OPTIONS`)**
en cas d'erreurs réseau, `5xx` et `429` (sans jamais réessayer les requêtes annulées ou
expirées, ni les échecs d'analyse de corps 2xx ou d'intercepteurs de réponse). Les écritures
(`POST`, `PUT`, `PATCH`, `DELETE`) nécessitent une fonction `retryCondition` explicite
de l'appelant et une prise en charge de l'idempotence côté serveur avant que la relecture
soit sûre. Le `timeout` par défaut d'une requête est de `30_000` ms.

Le client fournit la mécanique de transport, pas un cache React. Utilisez
[les hooks de requête Netron](../netron/react.md) pour l'état serveur Netron, ou laissez
l'application consommatrice gérer la mise en cache et l'invalidation pour une API REST.
