---
sidebar_position: 3
id: "fr/titan/validation/error-handling"
slug: "/fr/docs/titan/validation/error-handling"
title: "Gestion des erreurs de validation"
description: "Ce que les clients reçoivent lorsque la validation échoue — et comment le structurer."
locale: "fr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Gestion des erreurs de validation {#validation-error-handling}

Les échecs de validation prennent l'une des deux formes d'erreur suivantes selon la couche exécutée :

- **La validation automatique des entrées `@Contract` de Netron RPC (`validateMethodInput`)** lève une `TitanError` avec `code: ErrorCode.INVALID_ARGUMENT` (`400`), `message: 'Input validation failed'`, et `details.fields` renseigné **uniquement** lorsque `NODE_ENV === 'development'` (des détails minimaux en production évitent toute divulgation du schéma).
- **`ValidationEngine` / `ValidationMiddleware` (enveloppant explicitement `@Validate` ou `@Contract`)** lève une `ValidationError` (statut `422`) contenant des erreurs structurées par champ.

Cette page présente ces deux formes d'erreur ainsi que la manière de personnaliser les messages de validation exposés aux clients.

## Forme d'erreur par défaut {#default-error-shape}

### Échec automatique de `@Contract` Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Lorsque le répartiteur RPC intégré de Netron rejette un argument `input` `@Contract` invalide, les clients reçoivent une `TitanError` (`400`) plutôt qu'une `ValidationError` (`422`) :

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) provenant de `@omnitron-dev/titan/errors` et de `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

La classe canonique `ValidationError` (de `@omnitron-dev/titan/errors`) étend `TitanError`, elle transporte donc `code` / `httpStatus` / `details` comme n'importe quelle autre erreur. Les anomalies de validation se trouvent dans `details.errors`, et l'emplacement de chaque anomalie est un **`path` sous forme de chaîne séparée par des points** :

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> La version légère `ValidationError` de `@omnitron-dev/titan/validation` (utilisée par `ValidationEngine`) diffère : dans ce cas, `code` vaut la chaîne `'VALIDATION_ERROR'`, `statusCode` vaut `422`, et sa méthode `toJSON()` produit `{ code, message, errors }`. Les deux exposent les anomalies dans un tableau `errors`, et non dans `fields`.

Le code de statut `422` suit la convention REST pour les requêtes « syntaxiquement valides mais sémantiquement incorrectes ». Pour les requêtes qui échouent dès l'analyse (msgpack malformé, service inconnu), le framework utilise `400`.

## Côté client {#on-the-client-side}

Vérifiez à la fois `ValidationError` (`422`, lorsque votre service lève une `ValidationError` canonique ou utilise `ValidationMiddleware`) et `ErrorCode.INVALID_ARGUMENT` (`400`, lorsque la vérification automatique des entrées `@Contract` de Netron rejette un appel) :

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Lorsqu'un service lève la classe canonique `ValidationError` depuis `@omnitron-dev/titan/errors` (ou une `TitanError` issue de la vérification automatique `@Contract` de Netron), Netron sérialise la `TitanError` et la réhydrate sur les pairs binaires (et la convertit en statut HTTP + corps JSON sur HTTP), en préservant `code`, `httpStatus` et `details`.

:::caution{title="Piège de la double classe en mémoire (in-process)"}
Lorsque vous interceptez des erreurs de validation **in-process** provenant de `ValidationEngine` ou de `ValidationMiddleware` (enveloppant `@Validate` / `@Contract`), l'objet levé est la classe légère `ValidationError` de `@omnitron-dev/titan/validation` — et **non** la sous-classe de `TitanError` provenant de `@omnitron-dev/titan/errors`. Tester `e instanceof ValidationError` par rapport à la classe de `/errors` renvoie `false` en mémoire ; importez la classe `ValidationError` correspondante depuis `@omnitron-dev/titan/validation` ou vérifiez `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Erreurs structurées par champ {#structured-field-errors}

Chaque entrée dans `validationErrors` (reflétée dans `details.errors`) :

| Champ      | Type       | Signification                                                    |
| ---------- | ---------- | ---------------------------------------------------------------- |
| `path`     | `string`   | Chemin séparé par des points vers le champ invalide (`'address.zip'`) |
| `message`  | `string`   | Message lisible par un humain (fourni par Zod ou surchargé)      |
| `code`     | `string`   | Code d'anomalie Zod (`invalid_format`, `too_small`)              |
| `expected` | `unknown?` | Valeur attendue (le cas échéant)                                 |
| `received` | `unknown?` | Valeur reçue (le cas échéant)                                    |

`path` est construit en joignant le chemin de l'anomalie Zod avec `.` — ainsi, les champs imbriqués s'écrivent par exemple `'address.zip'`. Les formulaires frontend peuvent l'utiliser directement :

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personnalisation des messages {#customising-messages}

Messages par champ via Zod :

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Ou globalement via une table d'erreurs personnalisée :

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Conversion vers des formats client {#translating-to-client-formats}

La classe canonique `ValidationError` dispose de méthodes utilitaires pour les formats courants et les requêtes par champ :

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` conviennent également parfaitement pour alimenter le corps d'une réponse d'API.)

## Erreurs de validation vs erreurs métier {#validation-vs-domain-errors}

Deux catégories d'erreurs sont faciles à confondre :

- **`ValidationError`** — l'entrée ne correspond pas au schéma. Statut 422. Le client doit corriger l'entrée.
- **Une erreur de conflit / métier** — l'entrée correspond au schéma mais ne peut pas être appliquée (e-mail déjà utilisé, commande déjà expédiée). Statut 409, levée via `Errors.conflict(...)` (une `TitanError` avec `ErrorCode.CONFLICT`) ou une `DomainError`. Le client doit réessayer avec une autre entrée ou afficher un message métier.

Utilisez celle qui convient. Lever une `ValidationError` pour « e-mail déjà utilisé » indique au client « votre e-mail est malformé », ce qui est inexact.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-patrons {#anti-patterns}

- **Intercepter `ValidationError` et la relancer en tant que `Error`.** Cela supprime les détails structurés ; le client reçoit une erreur 500 opaque.
- **Valider manuellement dans le corps de la méthode.** Cela annule le gain de performance du validateur précompilé et duplique le schéma. Utilisez `@Validate` ou `@Contract`.
- **Renvoyer les erreurs de validation comme des valeurs de succès.** Une réponse 200 contenant un tableau `errors` oblige le client à vérifier à la fois le statut HTTP et le corps de la réponse. Levez l'erreur et laissez le framework signaler l'échec.

→ Retour à la [Vue d'ensemble de la validation](./overview.md).

## Téléversements HTTP rejetés {#rejected-http-uploads}

Le transport HTTP natif de Node renvoie un code `413` corrélé avant d'invoquer un service lorsque la taille déclarée ou le corps diffusé en flux dépasse `maxRequestSize`. Il ignore le reste des données entrantes sans en conserver les morceaux. Fermer le socket immédiatement après l'envoi du refus peut réinitialiser un téléversement encore en cours, amenant le client à recevoir `EPIPE` ou `ECONNRESET` au lieu du résultat HTTP. Le transport laisse donc les flux de réponse et de requête se terminer avant d'effectuer la fermeture demandée.

Les téléversements rejetés restent bornés par `requestTimeout` ; si l'exécution normale des requêtes a explicitement désactivé ce délai d'expiration, la valeur par défaut habituelle de 30 secondes continue de limiter l'élimination d'un corps refusé. Un client qui ne termine jamais le téléversement ne peut pas maintenir cette requête rejetée active indéfiniment. Les limites d'admission et la validation au niveau du service restent indépendantes.
