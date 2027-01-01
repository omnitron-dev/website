---
sidebar_position: 9
id: "fr/frontend/netron/errors"
slug: "/fr/docs/frontend/netron/errors"
title: "Gestion des erreurs"
description: "Erreurs typées sur le réseau, classification des tentatives et schémas de reprise."
locale: "fr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Gestion des erreurs {#error-handling}

Les formes d'erreurs distantes diffèrent entre le client navigateur par défaut `HttpClient` et les transports binaires ou pair-à-pair :

- **`HttpClient` par défaut** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, `MultiBackendClient` HTTP) lève une simple `Error` conforme à l'interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportée uniquement en tant que **type**, et non en tant que classe d'exécution) pour les rejets serveur, avec un champ `code` sous forme de chaîne (la chaîne de statut HTTP telle que `'404'` ou le code métier `details.errorCode`). Les expirations de délai et les échecs de récupération lèvent une simple `Error` avec `code: 'TIMEOUT'` ou `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` binaire** et les composants de plus bas niveau **`HttpRemotePeer` / `HttpConnection`** reconstruisent des instances `TitanError` (portant un `ErrorCode` numérique) et lèvent `NetworkError` / `TimeoutError`.

Branchez-vous sur le statut HTTP (`errorStatus(e)` depuis `@omnitron-dev/netron-browser/middleware`) ou vérifiez `code` plutôt que de supposer `instanceof TitanError` sur les clients HTTP.

## TitanError et `errorStatus` {#titanerror}

`TitanError` et `ErrorCode` proviennent du sous-chemin `/errors`, et non
de la racine du paquet. La racine exporte les erreurs de niveau transport
(`NetronError`, `ConnectionError`, `TimeoutError`, …) utilisées par
`WebSocketClient` et `HttpRemotePeer`, tandis que `/errors` contient
`TitanError`, `ErrorCode`, la fabrique `Errors` et `toTitanError`.

L'utilisation de `errorStatus(e)` fonctionne à l'identique aussi bien avec `HttpClient`
(`HttpRefusalError`) qu'avec `WebSocketClient` / `HttpRemotePeer` (`TitanError`) :

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

L'énumération complète `ErrorCode` reflète les codes d'état HTTP — consultez
[Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx)
pour obtenir la référence complète.

## Contrat d'erreur HTTP {#http-error-contract}

Les clients HTTP Node et navigateur partagent le décodeur de `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Les chemins des pairs,
des connexions et des indications par requête préservent les codes numériques, les chaînes de codes décimaux
et les codes symboliques partagés tels que `FORBIDDEN`. Les symboles propres à l'application restent
dans `details.errorCode` ; leur catégorie numérique provient du statut HTTP.
`TitanError.responseStatus` enregistre le statut réel du transport HTTP séparément
du `httpStatus` mappé (il est omis des enveloppes RPC sur le réseau afin qu'un
code de limitation de débit dans une charge utile HTTP 503 ne puisse pas se faire passer pour un refus 429
avant exécution). Sur les réponses HTTP `429` et `503`, `decodeHttpError` analyse
`Retry-After` via `parseRetryAfterMs` et fusionne la fenêtre la plus longue dans
`details.retryAfter` ; `retryDelayFloorMs(error)` calcule le plancher combiné en millisecondes
(renvoyant `Infinity` pour des valeurs malformées ou négatives afin que les appelants effectuant une nouvelle tentative
ne planifient jamais un minuteur immédiat), et `TitanError.getRetryStrategy()` refuse les délais
supérieurs à `2_147_483_647` ms. `HttpClient` exporte également l'interface TypeScript `HttpRefusalError` (depuis
`@omnitron-dev/netron-browser` et `/client`), représentant les rejets de type `Error` simple,
y compris les refus de passerelle HTTP `429`/`503` non corrélés
(`{ success: false, error }` sans `id`/`data`/`result`) avec un champ optionnel
`retryAfterMs`, tout en rejetant strictement les enveloppes RPC mixtes avec
`InvalidResponseError`.
Les codes malformés basculent vers une catégorie d'échec, jamais vers `NaN` ou un statut de succès.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` et `X-Span-Id` restent disponibles sur
l'erreur à des fins de diagnostic, y compris pour les échecs d'authentification et de limitation de débit.

Un refus d'autorisation reste un 403 ; une indisponibilité d'autorité reste un 503. Cette distinction
détermine à la fois le message affiché à un opérateur et la décision qu'un agent peut prendre.
Ne répétez pas une mutation refusée et n'interpretez pas une expiration de délai comme une preuve d'annulation.
L'échéance de la requête inclut la lecture du corps, et pas seulement la réception de ses en-têtes ;
une requête expirée n'annule pas une autre requête sur la même connexion.

## Erreurs au niveau du transport {#transport-level-errors}

Erreurs qui ne proviennent pas du système `TitanError` du serveur :

| Classe | Quand | Récupérable ? |
| ------ | ----- | :-----------: |
| `NetworkError` | Échec DNS, connexion refusée, navigateur hors ligne | ✓ (souvent) |
| `TimeoutError` | La requête a dépassé `timeout` | ⚠ (parfois) |
| `ConnectionError` | Échec de la mise à niveau WS ; certificat HTTP invalide | ✗ |
| `TransportError` | Échec générique de la couche transport | ⚠ |

Celles-ci sont exportées depuis la racine du paquet aux côtés des autres
classes d'erreur Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Il n'existe **aucune** classe `CircuitOpenError`. Lorsque le disjoncteur de l'interface
> HTTP fluide est ouvert, il lève une `TitanError`
> avec `code: ErrorCode.SERVICE_UNAVAILABLE` (message
> `"Circuit breaker is open"`) — vérifiez le code, et non une classe.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Erreurs dans `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Les erreurs arrivent sur `error` :

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Pour les mutations :

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Erreurs de validation côté serveur {#server-side-validation-errors}

Lorsqu'un service encapsulé dans `ValidationMiddleware` rejette avec `ValidationError`
(`422`), l'erreur transporte les détails par champ sous `details.errors` (notez que
la validation d'entrée intégrée `@Contract` de Netron sans `ValidationMiddleware`
renvoie `400 INVALID_ARGUMENT` avec un message minimal — voir
[Titan / Validation](../../titan/validation/overview.md)) :

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Associez-les aux champs du formulaire :

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

L'erreur apparaît sous le `<Field>` correspondant exactement comme les
erreurs côté client — aucun chemin d'interface utilisateur particulier.

## Classification des nouvelles tentatives {#retry-classification}

Le mécanisme de nouvelle tentative de l'interface HTTP fluide (`RetryOptions`, via
`.retry({ ... })`) fournit une fonction `shouldRetry` par défaut qui classe
les échecs selon que la requête n'a manifestement jamais atteint le
serveur ou qu'il s'agit d'un échec *ambigu* où elle a peut-être été
traitée. Les échecs ambigus ne sont réessayés **que lorsque vous marquez
l'appel `idempotent: true`**, afin qu'une mutation ne soit jamais
réexécutée silencieusement :

| Échec | Réessayé par défaut ? | Pourquoi |
| ----- | :-------------------: | -------- |
| Connexion refusée / DNS / injoignable | ✓ | La requête n'a manifestement jamais atteint le serveur |
| `429 TOO_MANY_REQUESTS` | uniquement si `idempotent` | Un gestionnaire ou un hook post-invocation peut renvoyer `429` après avoir validé une écriture ; respecte `Retry-After` (`retryDelayFloorMs`) |
| Réinitialisation de connexion / expiration de délai | uniquement si `idempotent` | Ambigu — a peut-être été traité |
| `5xx` (serveur) / `408` | uniquement si `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | uniquement si `idempotent` | Ambigu |
| Autre `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Erreur client déterministe — ne changera pas |
| `TypeError` / `ReferenceError` | ✗ | Bug de programmation |
| `401 UNAUTHORIZED` | spécial | Un middleware d'erreur d'authentification rafraîchit le jeton et réinvoque une fois (distinct de la nouvelle tentative) |

Le `responseStatus` du transport (lorsqu'il est présent) prévaut sur les codes d'erreur
décodés lors de la classification des nouvelles tentatives, et tout délai `Retry-After` dépassant `maxDelay`
ou `2_147_483_647` ms rejette immédiatement plutôt que d'attendre indéfiniment.

Une fonction `shouldRetry` personnalisée remplace entièrement ce mécanisme — vous maîtrisez la
décision (signature `(error, attempt) => boolean | Promise<boolean>`) :

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## Intégration du disjoncteur {#circuit-breaker-integration}

Le disjoncteur n'est **pas** un middleware — il réside sur un
`RetryManager` (l'interface HTTP fluide) configuré avec
`CircuitBreakerOptions` :

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

Le disjoncteur est vérifié **avant chaque tentative** : tant qu'il est ouvert,
les appels échouent rapidement — le `RetryManager` lève une `TitanError` avec
`code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker
is open"`) sans tenter la requête. Après `cooldownTime`,
une sonde s'exécute ; le succès ferme le disjoncteur. Il n'existe pas de
classe `CircuitOpenError` — faites la correspondance sur le code.

## Modèles d'interface utilisateur pour les erreurs {#error-ui-patterns}

### Erreurs de formulaire en ligne (mutations) {#inline-form-errors-mutations}

`FormAlert` prend le message en tant que **children** — il n'y a pas de
prop `error`. La distinction importe plus qu'il n'y paraît : le
composant s'affiche avec des enfants vides plutôt que d'être démonté (ainsi,
un emplacement conditionnel ne provoque aucun décalage de mise en page), et il s'annonce
avec `role="alert"`, `aria-live="assertive"` et
`aria-atomic="true"`. Passer l'objet d'erreur à une prop qui
n'existe pas produit donc une alerte qu'un lecteur d'écran
annonce comme vide — le silence là où l'échec devrait figurer.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Erreur au niveau de la page (échec de requête) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (échec en arrière-plan) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Des toasts pour les **événements d'arrière-plan** (échec d'enregistrement automatique, erreur de
webhook) ; des cartes au niveau de la page pour le contenu principal ; des alertes en ligne
pour les soumissions de formulaires.

## Limites d'erreurs {#error-boundaries}

Pour les erreurs de rendu synchrones (rares avec une récupération de données appropriée) :

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

La limite intercepte uniquement les erreurs **au moment du rendu** — les échecs asynchrones
passent par le flux standard `error` de `useQuery`.

## Gestion globale des erreurs {#global-error-handling}

`NetronClient` et `HttpClient` n'exposent pas d'écouteur `.on('error', ...)`
(et `WebSocketClient` / `NetronReactClient` émettent `'error'` uniquement pour les erreurs de
connexion socket sans contexte RPC). Pour observer globalement les échecs RPC sur
tous les appels, enregistrez un gestionnaire `MiddlewareStage.ERROR` (ou
`createAuthErrorMiddleware` pour la gestion des codes 401/403/429) :

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

À utiliser avec parcimonie — la plupart des erreurs doivent être gérées sur le site d'appel
où le contexte est plus riche.

## Signalement à Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Filtrez le bruit — ne signalez pas `NOT_FOUND` ou `UNAUTHORIZED`,
ce ne sont pas des bugs.

## Anti-modèles {#anti-patterns}

- **Intercepter `Error` de manière générique sans inspecter le statut/code.** Utilisez `errorStatus(e)` (ou vérifiez `e instanceof TitanError` sur les transports binaires/pair-à-pair et `(e as HttpRefusalError).status` sur `HttpClient`) afin que les codes 401/403/404/422/503 soient routés avec précision.
- **Associer chaque erreur à « Quelque chose s'est mal passé ».** Les utilisateurs n'obtiennent
  aucune information exploitable ; vérifiez `code` et routez en conséquence.
- **Réessayer sur les `4xx`.** Cela n'aidera pas ; cela fait perdre toute
  patience à l'utilisateur.
- **Journaliser les détails complets de `TitanError` côté client.** Les détails du
  serveur peuvent être sensibles ; journalisez `code` + `message`.
- **Lever des classes d'erreur personnalisées sans les enregistrer.**
  Le format réseau ne préserve que les classes connues du destinataire ;
  pour les erreurs propres à l'application, étendez `TitanError` et assurez-vous que les deux
  côtés importent la même définition.
- **Aucune interface d'erreur pour `useQuery`.** Les utilisateurs voient un indicateur de chargement infini
  en cas de défaillance du backend ; gérez toujours `isError`.

## Bonnes pratiques {#best-practices}

- **Branchez sur `code`, pas sur `message`.** Les messages sont
  lisibles par l'humain ; les codes sont stables.
- **Affichez les erreurs de champ à côté des champs** ; les erreurs de formulaire
  au-dessus du formulaire ; les erreurs transitoires/d'arrière-plan dans des toasts.
- **Câblez `sentryMiddleware` une seule fois** pour le signalement global ; laissez
  les sites d'appel gérer l'interface utilisateur.
- **Associez les nouvelles tentatives à un disjoncteur.** Configurez le
  `RetryManager` avec `circuitBreaker` afin que les nouvelles tentatives n'amplifient pas
  la charge d'échec sur un backend en difficulté.
- **Marquez les appels idempotents avec `idempotent: true`.** La nouvelle tentative fluide par
  défaut ne réessaie que les échecs ambigus (`429`, `5xx`, `408`,
  réinitialisation, expiration de délai) pour les appels idempotents — les mutations restent sûres.
- **Respectez `Retry-After`** sur `TOO_MANY_REQUESTS` — le `RetryManager` fluide
  le lit automatiquement ; faites-le manuellement si vous
  écrivez votre propre boucle de nouvelle tentative.

## Voir aussi {#see-also}

- [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) — référence complète des erreurs côté serveur
- [Client navigateur / Interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — nouvelle tentative fluide et disjoncteur
- [Middleware / Pas un middleware](./middleware.md#not-middleware) — pourquoi les nouvelles tentatives/le cache/le disjoncteur ne sont pas des middlewares
- [Auth / Gestion du 401](./auth.md#auto-refresh-flow)
