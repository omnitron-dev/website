---
sidebar_position: 9
id: "fr/frontend/netron/errors"
slug: "/fr/docs/frontend/netron/errors"
title: "Gestion des erreurs"
description: "Erreurs typées sur le réseau, classification des tentatives et modèles de reprise."
locale: "fr"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Gestion des erreurs {#error-handling}

Les échecs distants utilisent `TitanError` et un `code` numérique stable. Le RPC binaire peut restaurer un constructeur enregistré ; les clients HTTP ne garantissent pas la sous-classe d'origine côté serveur. Basez vos branchements sur `code`, et non sur un nom de constructeur ou un message.

## TitanError {#titanerror}

`TitanError` et `ErrorCode` proviennent du sous-chemin `/errors`, et non de la racine du paquet. La racine exporte les erreurs de niveau transport (`NetronError`, `ConnectionError`, `TimeoutError`, …) — celles levées par le client lui-même — tandis que `/errors` transporte ce que le serveur a envoyé, y compris `ErrorCode`, la fabrique `Errors` et `toTitanError`.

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

L'énumération complète `ErrorCode` reflète les codes d'état HTTP — consultez [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) pour la référence complète.

## Contrat d'erreur HTTP {#http-error-contract}

Les clients HTTP Node et navigateur partagent le décodeur dans `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Les chemins des pairs, des connexions et des indications par requête préservent les codes numériques, les chaînes de codes décimaux et les codes symboliques partagés tels que `FORBIDDEN`. Les symboles spécifiques à l'application restent dans `details.errorCode` ; leur catégorie numérique provient du statut HTTP. `TitanError.responseStatus` enregistre le statut de transport HTTP réel séparément du `httpStatus` mappé (il est omis des enveloppes réseau RPC afin qu'un code de limitation de débit dans une charge utile HTTP 503 ne puisse pas se faire passer pour un refus 429 avant exécution). Sur les réponses HTTP `429` et `503`, `decodeHttpError` analyse `Retry-After` via `parseRetryAfterMs` et fusionne la fenêtre la plus longue dans `details.retryAfter` ; `retryDelayFloorMs(error)` calcule le plancher combiné en millisecondes (renvoyant `Infinity` sur les valeurs malformées ou négatives afin que les appelants effectuant une nouvelle tentative ne planifient jamais de minuteur immédiat), et `TitanError.getRetryStrategy()` refuse les délais supérieurs à `2_147_483_647` ms.
Les codes malformés retombent dans une catégorie d'échec, jamais sur `NaN` ni sur un statut de succès. `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` et `X-Span-Id` restent disponibles sur l'erreur à des fins de diagnostic, y compris pour les échecs d'authentification et de limitation de débit.

Un refus d'autorisation reste un 403 ; une panne d'autorité reste un 503. Cette distinction régit à la fois le message affiché à un opérateur et la décision qu'un agent peut prendre. Ne répétez pas une mutation refusée et n'interprétez pas un dépassement de délai comme une preuve d'annulation. Le délai limite de la requête inclut la lecture du corps, et pas uniquement la réception de ses en-têtes ; une requête expirée n'annule pas une autre requête sur la même connexion.

## Erreurs de niveau transport {#transport-level-errors}

Erreurs qui ne proviennent pas du système `TitanError` du serveur :

| Classe | Quand | Récupérable ? |
| ------ | ----- | :-----------: |
| `NetworkError` | Échec DNS, connexion refusée, navigateur hors ligne | ✓ (souvent) |
| `TimeoutError` | La requête a dépassé `timeout` | ⚠ (parfois) |
| `ConnectionError` | Échec de la mise à niveau WS ; certificat HTTP invalide | ✗ |
| `TransportError` | Échec générique de la couche transport | ⚠ |

Celles-ci sont exportées depuis la racine du paquet aux côtés des autres classes d'erreur Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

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

Lorsque `@Validate({ input: schema })` côté serveur rejette la requête, l'erreur transporte des détails au niveau des champs :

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

L'erreur apparaît sous le `<Field>` correspondant exactement comme les erreurs côté client — aucun chemin d'interface particulier n'est nécessaire.

## Classification des tentatives {#retry-classification}

La gestion des tentatives de l'interface HTTP fluide (`RetryOptions`, via `.retry({ ... })`) fournit par défaut une fonction `shouldRetry` qui classe les échecs selon que la requête n'a de manière prouvable jamais atteint le serveur ou qu'il s'agit d'un échec *ambigu* où elle a peut-être été traitée. Les échecs ambigus ne sont réessayés **que lorsque vous marquez l'appel `idempotent: true`**, de sorte qu'une mutation ne soit jamais réexécutée silencieusement :

| Échec | Réessayé par défaut ? | Pourquoi |
| ----- | :-------------------: | -------- |
| Connexion refusée / DNS / inaccessible | ✓ | La requête n'a de manière prouvable jamais atteint le serveur |
| `429 TOO_MANY_REQUESTS` | uniquement si `idempotent` | Un gestionnaire ou un hook post-invocation peut renvoyer `429` après avoir validé une écriture ; respecte `Retry-After` (`retryDelayFloorMs`) |
| Réinitialisation de connexion / expiration du délai | uniquement si `idempotent` | Ambigu — a peut-être été traité |
| `5xx` (serveur) / `408` | uniquement si `idempotent` | Ambigu |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | uniquement si `idempotent` | Ambigu |
| Autres `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Erreur client déterministe — ne changera pas |
| `TypeError` / `ReferenceError` | ✗ | Bogue de programmation |
| `401 UNAUTHORIZED` | spécial | Un middleware d'erreur d'authentification rafraîchit le jeton et réinvoque une fois (distinct de la tentative) |

Le `responseStatus` du transport (lorsqu'il est présent) prime sur les codes d'erreur décodés lors de la classification des tentatives, et tout délai `Retry-After` dépassant `maxDelay` ou `2_147_483_647` ms rejette immédiatement plutôt que d'attendre indéfiniment.

Une fonction `shouldRetry` personnalisée remplace entièrement ce filtre — vous maîtrisez la décision (signature `(error, attempt) => boolean | Promise<boolean>`) :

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

Le disjoncteur est vérifié **avant chaque tentative** : tant qu'il est ouvert, les appels échouent rapidement — le `RetryManager` lève une `TitanError` avec `code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker is open"`) sans tenter la requête. Après `cooldownTime`, une sonde s'exécute ; le succès referme le disjoncteur. Il n'existe pas de classe `CircuitOpenError` — basez votre correspondance sur le code.

## Modèles d'interface pour les erreurs {#error-ui-patterns}

### Erreurs de formulaire en ligne (mutations) {#inline-form-errors-mutations}

`FormAlert` accepte le message en tant que **children** — il n'y a pas de prop `error`. Cette distinction compte plus qu'il n'y paraît : le composant s'affiche avec des enfants vides plutôt que de se démonter (de sorte qu'un emplacement conditionnel ne provoque aucun décalage de mise en page), et il s'annonce avec `role="alert"`, `aria-live="assertive"` et `aria-atomic="true"`. Passer l'objet d'erreur à une prop qui n'existe pas produit donc une alerte qu'un lecteur d'écran annonce comme vide — un silence là où l'échec devrait être signalé.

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

### Notification toast (échec en arrière-plan) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Utilisez des toasts pour les **événements en arrière-plan** (échec d'enregistrement automatique, erreur de webhook) ; des cartes au niveau de la page pour le contenu principal ; et des alertes en ligne pour les soumissions de formulaires.

## Périmètres d'erreur {#error-boundaries}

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

Le périmètre d'erreur intercepte uniquement les erreurs **au moment du rendu** — les échecs asynchrones suivent le flux standard `error` de `useQuery`.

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

À utiliser avec parcimonie — la plupart des erreurs doivent être gérées au site d'appel où le contexte est plus riche.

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

- **Intercepter `Error` de manière générique.** Fait perdre l'identité typée ; vérifiez toujours `instanceof TitanError`.
- **Tout traduire par « Quelque chose s'est mal passé ».** Les utilisateurs n'obtiennent aucune information exploitable ; vérifiez `code` et orientez en conséquence.
- **Réessayer sur les `4xx`.** Cela n'aidera pas et épuisera la patience de l'utilisateur.
- **Journaliser tous les détails de `TitanError` côté client.** Les détails du serveur peuvent être sensibles ; journalisez `code` + `message`.
- **Lever des classes d'erreur personnalisées sans les enregistrer.** Le format réseau ne préserve que les classes connues du récepteur ; pour les erreurs spécifiques à l'application, étendez `TitanError` et assurez-vous que les deux côtés importent la même définition.
- **Aucune interface d'erreur pour `useQuery`.** Les utilisateurs voient un indicateur de chargement infini en cas d'échec du backend ; gérez toujours `isError`.

## Bonnes pratiques {#best-practices}

- **Branchez sur `code`, pas sur `message`.** Les messages sont lisibles par l'humain ; les codes sont stables.
- **Affichez les erreurs de champ à côté des champs** ; les erreurs de formulaire au-dessus du formulaire ; les erreurs transitoires ou en arrière-plan dans des toasts.
- **Branchez `sentryMiddleware` une seule fois** pour le signalement global ; laissez les sites d'appel gérer l'interface utilisateur.
- **Associez les tentatives à un disjoncteur.** Configurez le `RetryManager` avec `circuitBreaker` afin que les nouvelles tentatives n'amplifient pas la charge d'échec sur un backend défaillant.
- **Marquez les appels idempotents `idempotent: true`.** La gestion par défaut des tentatives fluides ne réessaie les échecs ambigus (`429`, `5xx`, `408`, réinitialisation, dépassement de délai) que pour les appels idempotents — les mutations restent protégées.
- **Respectez `Retry-After`** sur `TOO_MANY_REQUESTS` — le `RetryManager` fluide le lit automatiquement ; faites-le manuellement si vous écrivez votre propre boucle de tentatives.

## Voir aussi {#see-also}

- [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) — référence complète des erreurs côté serveur
- [Client navigateur / Interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — tentatives et disjoncteur fluides
- [Middleware / Pas un middleware](./middleware.md#not-middleware) — pourquoi les tentatives, le cache et le disjoncteur ne sont pas des middlewares
- [Authentification / Gestion des 401](./auth.md#auto-refresh-flow)
