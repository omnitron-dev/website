---
sidebar_position: 3
id: "fr/titan/validation/error-handling"
slug: "/fr/docs/titan/validation/error-handling"
title: "Gestion des erreurs de validation"
description: "Ce que les clients reçoivent lorsque la validation échoue — et comment le mettre en forme."
locale: "fr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Gestion des erreurs de validation {#validation-error-handling}

Les échecs de validation prennent l'une des deux formes d'erreur suivantes selon la couche exécutée :

- **La validation automatique des entrées `@Contract` de Netron RPC (`validateMethodInput`)**
  lève une `TitanError` avec `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'`, et `details.fields` renseigné **uniquement**
  lorsque `NODE_ENV === 'development'` (des détails minimaux en production évitent
  d'exposer le schéma).
- **`ValidationEngine` / `ValidationMiddleware` (encapsulant explicitement `@Validate`
  ou `@Contract`)** lève une `ValidationError` (statut `422`) contenant des erreurs
  structurées par champ.

Cette page présente ces deux formes d'erreur ainsi que la manière de personnaliser
les messages de validation destinés aux clients.

## Forme d'erreur par défaut {#default-error-shape}

### Échec automatique de `@Contract` Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Lorsque le répartiteur RPC intégré de Netron rejette un argument `input` `@Contract`
invalide, les clients reçoivent une `TitanError` (`400`) plutôt qu'une `ValidationError`
(`422`) :

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) depuis `@omnitron-dev/titan/errors` et `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

La `ValidationError` canonique (provenant de `@omnitron-dev/titan/errors`)
étend `TitanError` ; elle transporte donc `code` / `httpStatus` / `details`
comme toute autre erreur. Les problèmes de validation se trouvent dans
`details.errors`, et l'emplacement de chaque problème est un **`path` sous forme de chaîne séparée par des points** :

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

> La `ValidationError` légère de `@omnitron-dev/titan/validation`
> (utilisée par `ValidationEngine`) diffère : dans celle-ci, `code`
> est la chaîne `'VALIDATION_ERROR'`, `statusCode` vaut `422`, et son
> `toJSON()` émet `{ code, message, errors }`. Les deux exposent les
> problèmes dans un tableau `errors`, et non `fields`.

Le code de statut `422` suit la convention REST signifiant « syntaxiquement
valide mais sémantiquement incorrect ». Pour les requêtes impossibles à analyser
(msgpack malformé, service inconnu), le framework utilise `400`.

## Côté client {#on-the-client-side}

Vérifiez à la fois `ValidationError` (`422`, lorsque votre service lève une
`ValidationError` canonique ou utilise `ValidationMiddleware`) et
`ErrorCode.INVALID_ARGUMENT` (`400`, lorsque la vérification automatique
d'entrée `@Contract` de Netron rejette un appel) :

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

Lorsqu'un service lève la `ValidationError` canonique de
`@omnitron-dev/titan/errors` (ou une `TitanError` issue de la vérification
automatique `@Contract` de Netron), Netron sérialise la `TitanError` et la
réhydrate sur les pairs binaires (et la transpose en statut HTTP + corps JSON
sur HTTP), en préservant `code`, `httpStatus` et `details`.

:::caution{title="Piège de la double classe en processus"}
Lorsque vous interceptez des erreurs de validation **en processus** (*in-process*)
provenant de `ValidationEngine` ou `ValidationMiddleware` (encapsulant
`@Validate` / `@Contract`), l'objet levé est la `ValidationError` légère de
`@omnitron-dev/titan/validation` — et **non** la sous-classe de `TitanError` issue
de `@omnitron-dev/titan/errors`. Tester `e instanceof ValidationError` avec la
classe de `/errors` renvoie `false` en processus ; importez la `ValidationError`
correspondante depuis `@omnitron-dev/titan/validation` ou vérifiez
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Erreurs structurées par champ {#structured-field-errors}

Chaque entrée dans `validationErrors` (reflétée dans `details.errors`) :

| Champ      | Type       | Signification                                             |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Chemin pointé vers le champ invalide (`'address.zip'`)    |
| `message`  | `string`   | Message lisible par un humain (issu de Zod ou surchargé)  |
| `code`     | `string`   | Code de problème Zod (`invalid_format`, `too_small`)      |
| `expected` | `unknown?` | Ce qui était attendu (le cas échéant)                     |
| `received` | `unknown?` | Ce qui a été reçu (le cas échéant)                        |

`path` est construit en joignant les segments du chemin de problème Zod avec
`.` — ainsi, les champs imbriqués s'écrivent par exemple `'address.zip'`.
Les formulaires front-end peuvent l'utiliser directement :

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

Ou globalement via une table d'erreurs personnalisée (*error map*) :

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

## Conversion vers des formats clients {#translating-to-client-formats}

La `ValidationError` canonique dispose de méthodes utilitaires pour les formats
courants et les requêtes par champ :

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` sont également les formats adaptés
à inclure dans le corps d'une réponse API.)

## Erreurs de validation vs erreurs métier {#validation-vs-domain-errors}

Deux catégories d'erreurs sont faciles à confondre :

- **`ValidationError`** — l'entrée ne correspond pas au schéma. Statut 422.
  Le client doit corriger l'entrée.
- **Une erreur de conflit / métier** — l'entrée correspond au schéma mais ne
  peut pas être appliquée (adresse e-mail déjà utilisée, commande déjà expédiée).
  Statut 409, levée via `Errors.conflict(...)` (une `TitanError` avec
  `ErrorCode.CONFLICT`) ou une `DomainError`. Le client doit réessayer avec
  une autre entrée ou afficher un message métier.

Utilisez la bonne catégorie. Lever une `ValidationError` pour « adresse e-mail
déjà utilisée » indique au client « votre adresse e-mail est mal formée », ce
qui est faux.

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

- **Intercepter `ValidationError` et la relancer en tant qu'`Error`.** Cela
  supprime les détails structurés ; le client reçoit une erreur 500 opaque.
- **Valider manuellement dans le corps de la méthode.** Cela annule le gain de
  performance du validateur précompilé et duplique le schéma. Utilisez
  `@Validate` ou `@Contract`.
- **Renvoyer les erreurs de validation comme des valeurs de succès.** Une
  réponse 200 contenant un tableau `errors` oblige le client à vérifier à la
  fois le statut HTTP et le corps de la réponse. Levez l'erreur ; laissez le
  framework signaler l'échec.

→ Retour à la [Vue d'ensemble de la validation](./overview.md).

## Envois HTTP rejetés {#rejected-http-uploads}

Le transport HTTP natif de Node renvoie un statut `413` corrélé avant d'invoquer
un service lorsque la taille déclarée ou le corps diffusé en continu dépasse
`maxRequestSize`. Il ignore le reste des données entrantes sans en conserver
les fragments. Fermer le socket immédiatement après l'envoi du refus peut
réinitialiser un envoi encore en cours, ce qui provoque une erreur `EPIPE` ou
`ECONNRESET` côté client au lieu du résultat HTTP. Le transport laisse donc les
flux de réponse et de requête se terminer avant d'effectuer la fermeture demandée.

Les envois rejetés restent bornés par `requestTimeout` ; si l'exécution normale
des requêtes a explicitement désactivé ce délai d'expiration, la valeur par défaut
habituelle de 30 secondes continue de borner l'élimination d'un corps refusé. Un
client qui ne termine jamais son envoi ne peut pas maintenir cette requête rejetée
active indéfiniment. Les limites d'admission et la validation au niveau du service
restent indépendantes.
