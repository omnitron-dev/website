---
id: "fr/frontend/prism/http"
slug: "/fr/docs/frontend/prism/http"
title: "Client HTTP"
description: "Requêtes REST typées, annulation, intercepteurs et nouvelles tentatives explicites."
locale: "fr"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fournit `createHttpClient` et l'instance partagée `http`
pour les API HTTP classiques. Il est distinct du client RPC Netron.
Utilisez-le pour les points de terminaison REST et les téléchargements ; utilisez
les [liaisons Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron)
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

Le résultat est un objet `HttpResponse<T>` contenant `data`, `status`, `statusText`,
`headers` (normalisés avec des clés en minuscules) et l'objet `config` d'origine. Le paramètre générique
décrit la charge utile attendue ; il ne valide pas le JSON à l'exécution. Validez
les charges utiles non fiables à la frontière de l'application.

Les données de requête (`data`) sont toujours sérialisées avec `JSON.stringify` — les objets `FormData`, `Blob`,
`URLSearchParams` et les corps sous forme de chaînes brutes ne sont pas transmis tels quels (utilisez
l'API native `fetch` pour les téléversements multipart ou les corps de requête binaires). La vérification automatique
`Content-Type: application/json` teste la clé en minuscules `headers['content-type']`.
Lorsque `responseType` vaut `'json'`, un corps de réponse qui n'est pas au format JSON se résout silencieusement avec
`data: null` au lieu de lever une erreur.

## Surface des requêtes {#request-surface}

| Méthode | Arguments |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL et configuration de requête facultative |
| `post`, `put`, `patch` | URL, corps et configuration de requête facultative |
| `request` | Une configuration `HttpRequestConfig` complète |
| `extend` | Crée un autre client avec une configuration fusionnée |
| `getConfig` | Lit la configuration actuelle du client |

`createHttpClient` accepte `baseUrl`, `headers`, `timeout` (par défaut `30_000` ms),
`retry`, `withCredentials` (par défaut `false`, correspondant à `credentials: 'same-origin'`),
ainsi que les options initiales `requestInterceptors`, `responseInterceptors` et `errorInterceptors`.
La configuration par requête (`HttpRequestConfig`) ajoute `params` pour les paramètres de requête,
`headers`, `responseType` (`json`, `text`, `blob` ou `arraybuffer`),
`rawResponse` (ignore l'analyse de la réponse) et `tags` (métadonnées de l'appelant). Configurez
la politique CORS et CSRF du serveur dès que `withCredentials: true` traverse une
origine. `extend()` capture un instantané des intercepteurs actuels du parent et fusionne superficiellement
`headers` (il ne fusionne pas en profondeur les options `retry` imbriquées).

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

`HttpError` est une interface TypeScript plutôt qu'une classe d'exécution (affinez les valeurs
interceptées avec `err instanceof Error && err.name === 'HttpError'`), exposant
les champs facultatifs `status`, `statusText`, `data`, `headers`, `cancelled` et `timeout`,
ainsi que la configuration `config` de la requête. Une défaillance réseau peut ne pas comporter de statut HTTP.
Affinez le type de la valeur interceptée avant de lire ces propriétés.

## Intercepteurs et nouvelles tentatives {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` et `addErrorInterceptor`
renvoient des fonctions de suppression. Installez les intercepteurs durables une seule fois ; supprimez
les intercepteurs temporaires lorsque leur propriétaire est libéré. Les intercepteurs de requête s'exécutent à nouveau lors de chaque
nouvelle tentative ; les intercepteurs d'erreur ne s'exécutent qu'une fois les tentatives épuisées et
relancent toujours l'erreur (ils ne peuvent pas substituer une réponse de récupération).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuration des nouvelles tentatives accepte `maxRetries` (par défaut `0`), `retryDelay`
(par défaut un backoff exponentiel `Math.min(1000 * 2 ** attempt, 30_000)` ms) et
`retryCondition(error, attempt)` (par défaut relance sur les erreurs réseau, `5xx` et
`429`, sans jamais relancer les requêtes annulées ou expirées). Le délai maximal
par défaut d'une requête (`timeout`) est de `30_000` ms. Définissez explicitement la politique de nouvelle tentative pour
l'opération : rejouer une requête de paiement ou de création peut dupliquer un effet de
bord. Une clé d'idempotence et une prise en charge côté serveur sont nécessaires avant qu'une telle
requête puisse être relancée en toute sécurité.

Le client fournit des mécanismes de transport, et non un cache React. Utilisez
les [hooks de requête Netron](../netron/react.md) pour l'état serveur Netron, ou laissez
l'application consommatrice gérer la mise en cache et l'invalidation pour une API REST.
