---
sidebar_position: 3
id: "fr/titan/validation/error-handling"
slug: "/fr/docs/titan/validation/error-handling"
title: "Gestion des erreurs de validation"
description: "Ce que reçoivent les clients lorsque la validation échoue — et comment en personnaliser la forme."
locale: "fr"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Gestion des erreurs de validation {#validation-error-handling}

Lorsque la validation échoue, le framework lève une `ValidationError`. Le
client reçoit la même classe avec la même charge utile sur le réseau.
Cette page présente le contenu de l'erreur et la manière d'en personnaliser la
forme côté client.

## Forme par défaut de l'erreur {#default-error-shape}

La classe canonique `ValidationError` (issue de `@omnitron-dev/titan/errors`)
étend `TitanError`, elle embarque donc `code` / `httpStatus` / `details`
comme toute autre erreur. Les problèmes de validation se trouvent dans `details.errors`, et
l'emplacement de chaque problème est une **chaîne `path` séparée par des points** :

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

> La version légère `ValidationError` issue de
> `@omnitron-dev/titan/validation` (utilisée par `ValidationEngine`)
> diffère : dans ce cas, `code` vaut la chaîne `'VALIDATION_ERROR'` et
> `statusCode` vaut `422`, et sa méthode `toJSON()` émet `{ code, message,
> errors }`. Les deux exposent les problèmes dans un tableau `errors`, et non
> `fields`.

Le code d'état `422` suit la convention REST pour « syntaxiquement valide mais
sémantiquement incorrect ». Pour les requêtes qui échouent dès l'analyse (msgpack
mal formé, service inconnu), le framework utilise `400`.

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
partagée via `@omnitron-dev/netron-protocol`), de sorte que `code`, `httpStatus`
et `details` restent intacts.

## Erreurs de champ structurées {#structured-field-errors}

Chaque entrée dans `validationErrors` (répliquée dans `details.errors`) :

| Champ      | Type       | Signification                                    |
| ---------- | ---------- | ------------------------------------------------ |
| `path`     | `string`   | Chemin séparé par des points vers le champ erroné (`'address.zip'`) |
| `message`  | `string`   | Message lisible (issu de Zod ou surchargé)       |
| `code`     | `string`   | Code d'erreur Zod (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | Valeur attendue (le cas échéant)                 |
| `received` | `unknown?` | Valeur reçue (le cas échéant)                    |

`path` est construit en joignant les segments du chemin d'erreur Zod par `.` — ainsi les
champs imbriqués se présentent sous la forme `'address.zip'`. Les formulaires frontend peuvent l'utiliser directement :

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

## Traduction vers les formats clients {#translating-to-client-formats}

La classe canonique `ValidationError` dispose de méthodes utilitaires pour les formats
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

(`getSimpleFormat` / `getDetailedFormat` sont également les méthodes adaptées pour
alimenter le corps d'une réponse API.)

## Validation et erreurs métier {#validation-vs-domain-errors}

Deux catégories d'erreurs sont faciles à confondre :

- **`ValidationError`** — l'entrée ne correspond pas au schéma. Statut
  422. Le client doit corriger l'entrée.
- **Une erreur de conflit / métier** — l'entrée correspond au schéma mais
  ne peut pas être appliquée (e-mail déjà utilisé, commande déjà expédiée).
  Statut 409, levée via `Errors.conflict(...)` (une `TitanError` avec
  `ErrorCode.CONFLICT`) ou une `DomainError`. Le client doit réessayer avec
  une autre entrée ou afficher un message métier.

Utilisez la bonne catégorie. Lever `ValidationError` pour « e-mail déjà
utilisé » indique au client « votre e-mail est mal formé », ce qui est faux.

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

- **Intercepter `ValidationError` et la relancer en tant que `Error`.** Supprime
  les détails structurés ; le client reçoit une erreur 500 opaque.
- **Valider manuellement dans le corps de la méthode.** Annule le gain de
  performance du validateur précompilé et duplique le
  schéma. Utilisez `@Validate` ou `@Contract`.
- **Renvoyer des erreurs de validation comme valeurs de succès.** Une réponse 200
  contenant un tableau `errors` oblige le client à vérifier à la fois le statut HTTP
  et le corps. Levez l'erreur ; laissez le framework signaler l'échec.

→ Retour à la [Vue d'ensemble de la validation](./overview.md).

## Envois HTTP rejetés {#rejected-http-uploads}

Le transport HTTP natif de Node renvoie un `413` corrélé avant d'invoquer un
service lorsque la longueur déclarée ou le corps transmis en flux dépasse
`maxRequestSize`. Il ignore le reste des données entrantes sans conserver leurs fragments.
Fermer la socket immédiatement après l'envoi du refus peut réinitialiser un envoi
encore en cours, ce qui provoque une erreur `EPIPE` ou `ECONNRESET` côté client au lieu du
résultat HTTP. Le transport laisse donc les flux de réponse et de requête
se terminer avant d'effectuer la fermeture demandée.

Les envois rejetés restent bornés par `requestTimeout` ; si l'exécution ordinaire des requêtes
a explicitement désactivé ce délai d'expiration, la valeur par défaut normale de 30 secondes
continue de borner l'élimination d'un corps refusé. Un client qui ne termine jamais
l'envoi ne peut pas maintenir cette requête rejetée en vie indéfiniment. Les limites d'admission
et la validation de service restent indépendantes.
