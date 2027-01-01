---
sidebar_position: 9
id: "fr/frontend/netron/errors"
slug: "/fr/docs/frontend/netron/errors"
title: "Gestion des erreurs"
description: "Erreurs typées sur le réseau, classification des tentatives et modèles de reprise."
locale: "fr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Gestion des erreurs {#error-handling}

Les défaillances distantes utilisent `TitanError` et un `code` numérique stable. Le RPC binaire peut restaurer un constructeur enregistré ; les clients HTTP ne garantissent pas la sous-classe d'origine côté serveur. Effectuez vos branchements sur `code`, et non sur un nom de constructeur ou un message.

## TitanError {#titanerror}

`TitanError` et `ErrorCode` proviennent du sous-chemin `/errors`, et non de la racine du paquet. La racine exporte les erreurs de niveau transport (`NetronError`, `ConnectionError`, `TimeoutError`, …) — celles levées par le client lui-même — tandis que `/errors` contient ce que le serveur a envoyé, notamment `ErrorCode`, la fabrique `Errors` et `toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

L'énumération complète `ErrorCode` reflète les codes de statut HTTP — consultez le [catalogue des erreurs Titan](../../titan/modules/errors-catalog.mdx) pour la référence complète.

## Contrat d'erreur HTTP {#http-error-contract}

Les clients HTTP Node et navigateur partagent le décodeur de `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Les chemins de pair, de connexion et d'indication par requête préservent les codes numériques, les chaînes de codes décimaux et les codes symboliques partagés tels que `FORBIDDEN`. Les symboles propres à l'application restent dans `details.errorCode` ; leur catégorie numérique provient du statut HTTP. `TitanError.responseStatus` enregistre le véritable statut HTTP de transport séparément du champ mappé `httpStatus` (il est omis des enveloppes RPC sur le réseau afin qu'un code de limitation de débit dans une charge utile HTTP 503 ne puisse pas se faire passer pour un refus 429 avant exécution). Sur les réponses HTTP `429` et `503`, `decodeHttpError` analyse `Retry-After` via `parseRetryAfterMs` et fusionne la fenêtre la plus longue dans `details.retryAfter` ; `retryDelayFloorMs(error)` calcule le plancher combiné en millisecondes (en renvoyant `Infinity` pour les valeurs mal formées ou négatives afin que les appelants de nouvelle tentative ne planifient jamais de minuteur immédiat), et `TitanError.getRetryStrategy()` refuse les délais supérieurs à `2_147_483_647` ms. `HttpClient` exporte également `HttpRefusalError` (depuis `@omnitron-dev/netron-browser` et `/client`), qui accepte les refus de passerelle HTTP `429`/`503` non corrélés (`{ success: false, error }` sans `id`/`data`/`result`) avec un champ optionnel `retryAfterMs`, tout en rejetant strictement les enveloppes RPC mixtes avec `InvalidResponseError`.
Les codes mal formés basculent sur une catégorie d'échec, jamais sur `NaN` ni sur un statut de succès.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` et `X-Span-Id` restent disponibles sur l'erreur à des fins de diagnostic, y compris lors des échecs d'authentification et de limitation de débit.

Un refus d'autorisation reste un 403 ; une panne d'autorité reste un 503. Cette distinction régit à la fois le message affiché à un opérateur et la décision qu'un agent peut prendre. Ne répétez pas une mutation refusée et n'interprétez pas un délai dépassé comme une preuve d'annulation. L'échéance de la requête inclut la lecture du corps, et pas uniquement la réception des en-têtes ; une requête expirée n'annule pas une autre requête sur la même connexion.

## Erreurs de niveau transport {#transport-level-errors}

Erreurs ne provenant pas du système `TitanError` du serveur :

| Classe | Quand | Récupérable ? |
| ------ | ----- | :-----------: |
| `NetworkError` | Échec DNS, connexion refusée, navigateur hors ligne | ✓ (souvent) |
| `TimeoutError` | La requête a dépassé `timeout` | ⚠ (parfois) |
| `ConnectionError` | Échec de la mise à niveau WS ; certificat HTTP invalide | ✗ |
| `TransportError` | Échec générique de la couche transport | ⚠ |

Elles sont exportées depuis la racine du paquet aux côtés des autres classes d'erreur Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> Il n'existe **aucune** classe `CircuitOpenError`. Lorsque le disjoncteur de l'interface HTTP fluide est ouvert, il lève une `TitanError` avec `code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker is open"`) — vérifiez le code, et non une classe.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Pour les mutations :

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Erreurs de validation côté serveur {#server-side-validation-errors}

Lorsque le décorateur `@Validate({ input: schema })` du serveur rejette la requête, l'erreur transporte des détails au niveau de chaque champ :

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

L'erreur apparaît sous le composant `<Field>` correspondant exactement comme les erreurs côté client — sans chemin d'interface particulier.

## Classification des nouvelles tentatives {#retry-classification}

La gestion des nouvelles tentatives de l'interface HTTP fluide (`RetryOptions`, via `.retry({ ... })`) fournit une fonction `shouldRetry` par défaut qui classe les défaillances selon que la requête n'a manifestement jamais atteint le serveur ou qu'il s'agit d'une défaillance *ambiguë* où elle a peut-être été traitée. Les défaillances ambiguës ne sont réessayées **que lorsque vous marquez l'appel avec `idempotent: true`**, afin qu'une mutation ne soit jamais réexécutée silencieusement :

| Défaillance | Réessayée par défaut ? | Pourquoi |
| ----------- | :--------------------: | -------- |
| Connexion refusée / DNS / inaccessible | ✓ | La requête n'a manifestement jamais atteint le serveur |
| `429 TOO_MANY_REQUESTS` | uniquement si `idempotent` | Un gestionnaire ou un hook post-invocation peut renvoyer `429` après avoir validé une écriture ; respecte `Retry-After` (`retryDelayFloorMs`) |
| Réinitialisation de connexion / délai dépassé | uniquement si `idempotent` | Ambigu — a peut-être été traitée |
| `5xx` (serveur) / `408` | uniquement si `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | uniquement si `idempotent` | Ambigu |
| Autres `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Erreur client déterministe — ne changera pas |
| `TypeError` / `ReferenceError` | ✗ | Bogue de programmation |
| `401 UNAUTHORIZED` | particulier | Un middleware d'erreur d'authentification rafraîchit le jeton et réinvoque une fois (distinct des nouvelles tentatives) |

Le statut de transport `responseStatus` (lorsqu'il est présent) prévaut sur les codes d'erreur décodés lors de la classification des nouvelles tentatives, et tout délai `Retry-After` dépassant `maxDelay` ou `2_147_483_647` ms échoue immédiatement au lieu d'attendre indéfiniment.

Une fonction `shouldRetry` personnalisée remplace entièrement ce filtre — la décision vous appartient (signature `(error, attempt) => boolean | Promise<boolean>`) :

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

Le disjoncteur n'est **pas** un middleware — il réside sur un `RetryManager` (l'interface HTTP fluide) configuré avec `CircuitBreakerOptions` :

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

Le disjoncteur est vérifié **avant chaque tentative** : tant qu'il est ouvert, les appels échouent rapidement — le `RetryManager` lève une `TitanError` avec `code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker is open"`) sans tenter la requête. Après `cooldownTime`, une sonde est exécutée ; le succès referme le disjoncteur. Il n'existe pas de classe `CircuitOpenError` — faites la correspondance sur le code.

## Modèles d'interface utilisateur pour les erreurs {#error-ui-patterns}

### Erreurs de formulaire en ligne (mutations) {#inline-form-errors-mutations}

`FormAlert` reçoit le message en tant que **children** — il n'existe pas de prop `error`. Cette distinction compte plus qu'il n'y paraît : le composant effectue son rendu avec des enfants vides plutôt que d'être démonté (ainsi, un emplacement conditionnel ne provoque aucun décalage de mise en page), et il s'annonce avec `role="alert"`, `aria-live="assertive"` et `aria-atomic="true"`. Passer l'objet d'erreur à une prop qui n'existe pas produit donc une alerte qu'un lecteur d'écran annonce comme vide — un silence là où l'échec devrait être signalé.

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Utilisez les toasts pour les **événements en arrière-plan** (échec d'enregistrement automatique, erreur de webhook), les cartes au niveau de la page pour le contenu principal et les alertes en ligne pour les soumissions de formulaire.

## Périmètres d'erreur (Error boundaries) {#error-boundaries}

Pour les erreurs synchrones de rendu (rares avec une récupération de données appropriée) :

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

Le périmètre d'erreur capture uniquement les erreurs **au moment du rendu** — les échecs asynchrones passent par le flux standard `error` de `useQuery`.

## Gestion globale des erreurs {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

À utiliser avec parcimonie — la plupart des erreurs doivent être traitées au point d'appel, là où le contexte est plus riche.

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

Filtrez le bruit — ne signalez pas `NOT_FOUND` ni `UNAUTHORIZED`, ce ne sont pas des bogues.

## Anti-modèles {#anti-patterns}

- **Intercepter `Error` de manière générique.** Cela fait perdre l'identité typée ; vérifiez toujours `instanceof TitanError`.
- **Associer chaque erreur à « Une erreur est survenue ».** Les utilisateurs n'obtiennent aucune information exploitable ; vérifiez `code` et orientez le traitement en conséquence.
- **Réessayer sur les codes `4xx`.** Cela n'aidera pas et finira par épuiser la patience de l'utilisateur.
- **Journaliser l'intégralité des détails de `TitanError` côté client.** Les détails du serveur peuvent être sensibles ; journalisez `code` + `message`.
- **Lever des classes d'erreur personnalisées sans les enregistrer.** Le format sur le réseau ne préserve que les classes connues du destinataire ; pour les erreurs propres à l'application, étendez `TitanError` et assurez-vous que les deux côtés importent la même définition.
- **Absence d'interface d'erreur pour `useQuery`.** Les utilisateurs voient un indicateur de chargement infini en cas de défaillance du backend ; gérez toujours `isError`.

## Bonnes pratiques {#best-practices}

- **Effectuez vos branchements sur `code`, pas sur `message`.** Les messages sont destinés à la lecture humaine ; les codes sont stables.
- **Affichez les erreurs de champ à côté des champs**, les erreurs de formulaire au-dessus du formulaire et les erreurs transitoires ou d'arrière-plan dans des toasts.
- **Branchez `sentryMiddleware` une seule fois** pour le signalement global ; laissez les points d'appel gérer l'interface utilisateur.
- **Associez les nouvelles tentatives à un disjoncteur.** Configurez le `RetryManager` avec `circuitBreaker` afin que les nouvelles tentatives n'amplifient pas la charge d'échec sur un backend défaillant.
- **Marquez les appels idempotents avec `idempotent: true`.** La gestion par défaut des nouvelles tentatives fluides ne réessaie les défaillances ambiguës (`429`, `5xx`, `408`, réinitialisation, délai dépassé) que pour les appels idempotents — les mutations restent sûres.
- **Respectez `Retry-After`** sur `TOO_MANY_REQUESTS` — le `RetryManager` fluide le lit automatiquement ; faites-le manuellement si vous écrivez votre propre boucle de nouvelle tentative.

## Voir aussi {#see-also}

- [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) — référence complète des erreurs côté serveur
- [Client navigateur / Interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — nouvelles tentatives fluides et disjoncteur
- [Middleware / Ce qui n'est pas un middleware](./middleware.md#not-middleware) — pourquoi les nouvelles tentatives, le cache et le disjoncteur ne sont pas des middlewares
- [Authentification / Gestion du code 401](./auth.md#auto-refresh-flow)
