---
sidebar_position: 3
id: "fr/titan/validation/error-handling"
slug: "/fr/docs/titan/validation/error-handling"
title: "Gestion des erreurs de validation"
description: "Ce que reçoivent les clients lorsque la validation échoue — et comment personnaliser ce format."
locale: "fr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Gestion des erreurs de validation {#validation-error-handling}

Lorsque la validation échoue, le framework lève une `ValidationError`. Le
client reçoit la même classe avec la même charge utile sur le réseau.
Cette page explique ce que contient l'erreur et comment personnaliser sa
forme côté client.

## Forme d'erreur par défaut {#default-error-shape}

La classe canonique `ValidationError` (issue de `@omnitron-dev/titan/errors`)
étend `TitanError` ; elle transporte donc `code`, `httpStatus` et `details`
comme n'importe quelle autre erreur. Les anomalies de validation se trouvent dans
`details.errors`, et l'emplacement de chaque anomalie est un
**`path` sous forme de chaîne pointée** :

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

> La classe légère `ValidationError` de
> `@omnitron-dev/titan/validation` (utilisée par `ValidationEngine`)
> diffère : ici, `code` est la chaîne `'VALIDATION_ERROR'`,
> `statusCode` vaut `422` et son `toJSON()` émet `{ code, message,
> errors }`. Les deux exposent les anomalies dans un tableau `errors`, et non
> `fields`.

Le code de statut `422` suit la convention REST pour « syntaxiquement valide mais
sémantiquement incorrect ». Pour les requêtes qui échouent complètement à
l'analyse (msgpack malformé, service inconnu), le framework utilise `400`.

## Côté client {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

L'erreur est préservée sur le réseau — Netron sérialise la
`TitanError` et la réhydrate sous la même classe (la hiérarchie est
partagée via `@omnitron-dev/netron-protocol`), si bien que `code`, `httpStatus`
et `details` restent intacts.

:::caution{title="Piège de la double classe en interne"}
Lorsque vous interceptez des erreurs de validation **au sein du même processus**
(en dehors de la désérialisation réseau de Netron), `ValidationEngine`,
`@Validate` et `@Contract` lèvent la classe légère `ValidationError` issue de
`@omnitron-dev/titan/validation` — **et non** la sous-classe de `TitanError`
issue de `@omnitron-dev/titan/errors`. Tester `e instanceof ValidationError`
avec la classe de `/errors` renvoie `false` au sein du même processus ;
importez la classe `ValidationError` correspondante depuis
`@omnitron-dev/titan/validation` ou vérifiez
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Erreurs de champ structurées {#structured-field-errors}

Chaque entrée dans `validationErrors` (reflétée dans `details.errors`) :

| Champ      | Type       | Signification                                                 |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Chemin pointé vers le champ invalide (`'address.zip'`)        |
| `message`  | `string`   | Message lisible par l'utilisateur (issu de Zod ou personnalisé) |
| `code`     | `string`   | Code d'anomalie Zod (`invalid_format`, `too_small`)           |
| `expected` | `unknown?` | Ce qui était attendu (le cas échéant)                         |
| `received` | `unknown?` | Ce qui a été reçu (le cas échéant)                            |

`path` est construit en joignant le chemin de l'anomalie Zod avec `.` — ainsi,
les champs imbriqués s'écrivent par exemple `'address.zip'`. Les formulaires
frontend peuvent l'utiliser directement :

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personnaliser les messages {#customising-messages}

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

## Conversion vers des formats clients {#translating-to-client-formats}

La classe canonique `ValidationError` propose des méthodes utilitaires pour
les formats courants et les requêtes par champ :

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` et `getDetailedFormat` sont également les méthodes
adaptées à inclure dans le corps d'une réponse API.)

## Erreurs de validation vs erreurs métier {#validation-vs-domain-errors}

Deux catégories d'erreurs sont faciles à confondre :

- **`ValidationError`** — l'entrée ne correspond pas au schéma. Statut
  422. Le client doit corriger son entrée.
- **Une erreur de conflit ou erreur métier** — l'entrée correspond au schéma
  mais ne peut pas être appliquée (adresse e-mail déjà utilisée, commande déjà
  expédiée). Statut 409, levée via `Errors.conflict(...)` (une `TitanError`
  avec `ErrorCode.CONFLICT`) ou une `DomainError`. Le client doit réessayer
  avec une autre entrée ou afficher un message métier.

Utilisez la bonne erreur. Lever une `ValidationError` pour « adresse e-mail
déjà utilisée » indique au client « votre adresse e-mail est malformée », ce qui
est incorrect.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-modèles {#anti-patterns}

- **Intercepter `ValidationError` et la relancer en tant qu'`Error`.** Cela
  supprime les détails structurés ; le client reçoit une erreur 500 opaque.
- **Valider manuellement dans le corps de la méthode.** Cela annule le gain
  de performance du validateur précompilé et duplique le schéma. Utilisez
  `@Validate` ou `@Contract`.
- **Renvoyer les erreurs de validation comme des valeurs de succès.** Une
  réponse 200 contenant un tableau `errors` oblige le client à vérifier à la
  fois le statut HTTP et le corps de la réponse. Levez l'erreur ; laissez le
  framework signaler l'échec.

→ Retour à la [Vue d'ensemble de la validation](./overview.md).

## Téléversements HTTP rejetés {#rejected-http-uploads}

Le transport HTTP natif de Node renvoie un code `413` corrélé avant
d'invoquer un service lorsque la longueur déclarée ou le corps transmis en
flux dépasse `maxRequestSize`. Il ignore le reste des données entrantes sans
conserver leurs fragments. Fermer le socket immédiatement après l'envoi du
refus peut réinitialiser un téléversement toujours en cours, amenant le client
à recevoir `EPIPE` ou `ECONNRESET` au lieu du résultat HTTP. Le transport
laisse donc les flux de réponse et de requête se terminer avant d'effectuer la
fermeture demandée.

Les téléversements rejetés restent bornés par `requestTimeout` ; si
l'exécution normale des requêtes a explicitement désactivé ce délai
d'expiration, la valeur par défaut habituelle de 30 secondes continue de
borner l'élimination d'un corps refusé. Un client qui ne termine jamais le
téléversement ne peut pas maintenir indéfiniment cette requête rejetée en vie.
Les limites d'admission et la validation des services restent indépendantes.
