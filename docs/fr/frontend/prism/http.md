---
id: "fr/frontend/prism/http"
slug: "/fr/docs/frontend/prism/http"
title: "Client HTTP"
description: "Requêtes REST typées, annulation, intercepteurs et nouvelles tentatives explicites."
locale: "fr"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fournit `createHttpClient` et l'instance partagée `http`
pour les API HTTP classiques. Il est distinct du client RPC Netron.
Utilisez-le pour les points de terminaison REST et les téléchargements ; utilisez les
[liaisons Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers` et le `config` d'origine. Le paramètre générique décrit la charge utile
attendue ; il ne valide pas le JSON à l'exécution. Validez les charges utiles non fiables
à la frontière de l'application.

## Surface des requêtes {#request-surface}

| Méthode | Arguments |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL et configuration de requête optionnelle |
| `post`, `put`, `patch` | URL, corps et configuration de requête optionnelle |
| `request` | Un `HttpRequestConfig` complet |
| `extend` | Crée un autre client avec la configuration fusionnée |
| `getConfig` | Lit la configuration actuelle du client |

Utilisez `params` pour les paramètres de requête, `headers` pour les en-têtes par requête et
`responseType` pour `json`, `text`, `blob` ou `arraybuffer`. `withCredentials`
contrôle l'envoi des cookies d'authentification ; configurez également les politiques CORS et CSRF du serveur
lorsque des identifiants traversent une origine.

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

`HttpError` expose les champs optionnels `status`, `data`, `headers`, `cancelled` et
`timeout`, ainsi que le `config` de la requête. Une défaillance réseau peut ne comporter aucun
statut HTTP. Affinez le type de la valeur interceptée avant de lire ces propriétés.

## Intercepteurs et nouvelles tentatives {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` et `addErrorInterceptor`
renvoient des fonctions de suppression. Installez les intercepteurs durables une seule fois ;
supprimez les intercepteurs temporaires lorsque leur propriétaire est libéré.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuration des nouvelles tentatives accepte `maxRetries` (`0` par défaut), `retryDelay`
(temporisation exponentielle par défaut `Math.min(1000 * 2 ** attempt, 30_000)` ms) et
`retryCondition(error, attempt)` (par défaut, réessaie sur les erreurs réseau, `5xx` et
`429`, sans jamais réessayer les requêtes annulées ou expirées). Le `timeout` par défaut
d'une requête est de `30_000` ms. Définissez explicitement la politique de nouvelle tentative en fonction de
l'opération : rejouer une requête de paiement ou de création peut dupliquer un effet
de bord. Une clé d'idempotence et une prise en charge côté serveur sont nécessaires avant qu'une telle
requête puisse être réessayée en toute sécurité.

Le client fournit les mécanismes de transport, et non un cache React. Utilisez les
[hooks de requête Netron](../netron/react.md) pour l'état serveur Netron, ou laissez
l'application consommatrice gérer la mise en cache et l'invalidation pour une API REST.
