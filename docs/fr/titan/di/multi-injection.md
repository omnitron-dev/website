---
sidebar_position: 5
id: "fr/titan/di/multi-injection"
slug: "/fr/docs/titan/di/multi-injection"
title: "Injection multiple"
description: "Un jeton, plusieurs fournisseurs — le modèle canonique pour les plugins, les validateurs et les chaînes de middlewares."
locale: "fr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Injection multiple {#multi-injection}

L'injection multiple associe un seul jeton à plusieurs fournisseurs. La
résolution du jeton renvoie un tableau contenant l'ensemble de ces
fournisseurs. C'est le fondement de tout modèle de plugin ou de registre
dans Titan.

## Le modèle de base {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` est également accepté à l'exécution via `defineExisting` / `@Module`,
tandis que `ProviderWithToken` type la propriété d'alias en tant que `useToken`.)

Un consommateur injecte le tableau avec `@InjectAll` (ou `@InjectMany`) depuis
`@omnitron-dev/titan/decorators` — et **non** `@Inject`, qui ne résout que le
premier fournisseur :

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Le tableau contient chaque fournisseur enregistré pour `VALIDATORS`,
dans l'ordre de son enregistrement. Les enregistrements multi-fournisseurs
non transitoires reçoivent des clés de cache `Symbol` privées afin que
plusieurs fournisseurs associés au même jeton (ou répartis sur des
conteneurs ancêtres) n'entrent jamais en collision dans `instances` ou
`scopedInstances` ; `resolveAll` et `resolveMany` confèrent aux conteneurs
enfants la propriété des ressources héritées de portée ou de requête tout en
conservant les singletons sur le conteneur d'enregistrement. De nouveaux
validateurs dans de nouveaux modules s'intègrent ainsi sans modifier le
consommateur.

> **Utilisez `@InjectAll` / `resolveAll` — et non `@Inject` / `resolve` :**
> `@InjectAll(token)` et `@InjectMany(token)` sont exportés depuis
> `@omnitron-dev/titan/decorators` (et non depuis la racine `@omnitron-dev/titan`).
> Par programmation, appelez `container.resolveAll(VALIDATORS)` — un simple
> `container.resolve(VALIDATORS)` ne résout que **le premier** fournisseur
> enregistré. Lors d'un enregistrement programmatique sur un jeton non multiple, passez
> `{ multi: true }` en troisième argument à `container.register(token, provider, { multi: true })`
> (ou créez le jeton avec `createMultiToken<T>(name)`).

## Pourquoi c'est important {#why-this-matters}

L'alternative — un registre maintenu par le consommateur — crée un couplage
entre le consommateur et le contributeur. Ajouter un nouveau validateur
implique alors de modifier le consommateur. Avec l'injection multiple, le
consommateur dépend d'un jeton et les contributeurs dépendent du même jeton.
Les deux ne se rencontrent jamais.

C'est le cœur de chaque point d'extensibilité dans Titan :

- **Indicateurs de santé** — les modules contribuent, l'agrégateur
  consomme.
- **Middlewares d'injection de dépendances** — les modules contribuent, le
  conteneur consomme.
- **Middlewares RPC Netron** — les modules contribuent, Netron consomme.
- **Tâches des phases du cycle de vie** — les modules contribuent, le
  coordinateur consomme.
- **Gestionnaires d'événements personnalisés** — les modules contribuent, le
  bus consomme.

Tous reposent sur l'injection multiple en interne.

## Jetons multiples inter-modules {#cross-module-multi-tokens}

Les jetons multiples se composent d'un module à l'autre. Si le module A
enregistre deux fournisseurs et le module B en enregistre un, un consommateur
qui importe les deux reçoit les trois :

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

L'accumulation résulte de la composition à l'exécution des `imports`.
Retirez `ExtraValidatorsModule` de la racine, et `SignupService` ne verra
plus que les validateurs de base — aucune autre modification de code n'est
nécessaire.

## Ordre {#order}

Les fournisseurs s'enregistrent dans l'ordre de découverte de leurs modules,
lequel suit le graphe des `imports`. Au sein d'un module, l'enregistrement
suit l'ordre dans `providers`. Le résultat est déterministe mais lié à
l'ordre d'importation ; par conséquent, si l'ordre importe (pour des chaînes
de middlewares, par exemple), rendez-le explicite :

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Tableaux vides optionnels {#optional-empty-arrays}

Lorsqu'aucun fournisseur n'est enregistré pour `VALIDATORS`,
`container.resolveAll(VALIDATORS)` renvoie un tableau vide `[]` (alors que
`container.resolve(VALIDATORS)` lève une erreur `DependencyNotFoundError`).
Utilisez toujours `resolveAll` / `@InjectAll` afin que le cas sans aucun
contributeur fonctionne proprement :

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mélanger enregistrement multiple et simple {#mixing-multi-and-single}

L'enregistrement d'un fournisseur avec `multi: true` sur un jeton qui
possède déjà un enregistrement simple convertit l'enregistrement de ce
jeton en une liste multi-fournisseurs contenant à la fois le fournisseur
d'origine et le nouveau (cela ne lève pas d'erreur). Enregistrer un *second*
fournisseur simple sans `multi: true` (et sans `{ override: true }`) lève
une erreur `DuplicateRegistrationError`. Gardez chaque jeton
systématiquement soit simple, soit multiple (`createMultiToken<T>`) pour
éviter toute ambiguïté.

## Un exemple concret — les indicateurs de santé {#a-real-example--health-indicators}

Le module de l'écosystème `titan-health` utilise l'injection multiple afin
que n'importe quel module puisse contribuer un indicateur sans modifier le
consommateur :

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Ajouter `PaymentsModule` au module racine ajoute l'indicateur à
l'agrégateur de santé. Retirer le module supprime l'indicateur.
Aucune autre modification de code n'est requise.

Le nom exact et la structure du jeton appartiennent à `titan-health` ; le
modèle illustré ci-dessus constitue la recette générale de l'injection
multiple.

## Anti-patrons {#anti-patterns}

- **Oublier `multi: true`.** Sans `multi: true` (ou `createMultiToken`
  avec `{ multi: true }` explicite sur `container.register`), un second
  enregistrement lève une erreur `DuplicateRegistrationError`, à moins que
  `{ override: true }` ne soit passé.
- **Utiliser `@Inject` / `container.resolve` sur un jeton multiple.** Les
  deux ne renvoient que le premier fournisseur (et `resolve` lève une erreur
  lorsque la liste est vide) ; utilisez toujours `@InjectAll` (depuis
  `@omnitron-dev/titan/decorators`) et `container.resolveAll`.
- **Comportement dépendant de l'ordre sans ordonnancement explicite.**
  `resolveAll` renvoie un nouveau tableau à chaque appel, ordonné selon
  l'enregistrement. Si votre consommateur suppose un ordre précis, encodez
  cet ordre dans les fournisseurs eux-mêmes (champ `priority`, étape de
  tri) — ne vous fiez pas au hasard de l'ordre d'importation.
