---
sidebar_position: 5
id: "fr/titan/di/multi-injection"
slug: "/fr/docs/titan/di/multi-injection"
title: "Injection multiple"
description: "Un seul jeton, plusieurs fournisseurs — le modèle canonique pour les plugins, les validateurs et les chaînes de middlewares."
locale: "fr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Injection multiple {#multi-injection}

L'injection multiple consiste à associer un seul jeton à plusieurs fournisseurs. La résolution du jeton renvoie un tableau contenant l'ensemble de ces fournisseurs. C'est le fondement de tout modèle de plugin ou de registre dans Titan.

## Le modèle de base {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Un consommateur injecte le tableau :

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Le tableau contient chaque fournisseur enregistré pour `VALIDATORS`, dans l'ordre où ils ont été enregistrés. De nouveaux validateurs dans de nouveaux modules s'intègrent sans modifier le consommateur.

> Titan fournit également un décorateur dédié `@InjectAll(token)` (`@omnitron-dev/titan`) qui résout explicitement *tous* les fournisseurs liés à un jeton dans un tableau — utilisez-le lorsque vous souhaitez que l'intention soit sans ambiguïté au point d'injection.

## Pourquoi c'est important {#why-this-matters}

L'alternative — un registre maintenu par le consommateur — couple le consommateur et le contributeur. Ajouter un nouveau validateur implique de modifier le consommateur. Avec l'injection multiple, le consommateur dépend d'un jeton ; les contributeurs dépendent du jeton. Les deux ne se rencontrent jamais.

C'est le cœur de chaque point d'extensibilité dans Titan :

- **Indicateurs de santé** — les modules contribuent, l'agrégateur consomme.
- **Middlewares DI** — les modules contribuent, le conteneur consomme.
- **Middlewares RPC Netron** — les modules contribuent, Netron consomme.
- **Tâches de phase du cycle de vie** — les modules contribuent, le coordinateur consomme.
- **Gestionnaires d'événements personnalisés** — les modules contribuent, le bus consomme.

Tous reposent sur l'injection multiple en interne.

## Jetons multiples inter-modules {#cross-module-multi-tokens}

Les jetons multiples se composent à travers les modules. Si le module A enregistre deux fournisseurs et le module B en enregistre un, un consommateur qui importe les deux reçoit les trois :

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

L'accumulation résulte de la composition à l'exécution des `imports`. Retirez `ExtraValidatorsModule` de la racine, et `SignupService` ne voit plus que les validateurs principaux — aucune autre modification de code n'est requise.

## Ordre {#order}

Les fournisseurs sont enregistrés dans l'ordre où leurs modules sont découverts, ce qui suit le graphe des `imports`. Au sein d'un module, l'enregistrement suit l'ordre dans `providers`. Le résultat est déterministe mais lié à l'ordre d'importation ; par conséquent, si l'ordre compte (pour des chaînes de middlewares, par exemple), rendez-le explicite :

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Tableaux vides optionnels {#optional-empty-arrays}

Si aucun fournisseur n'est enregistré, la résolution d'un jeton multiple renvoie un tableau vide — ni `undefined`, ni exception levée. Cela signifie que les consommateurs peuvent écrire du code qui gère naturellement le cas sans contributeur :

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Mélanger multiple et unique {#mixing-multi-and-single}

Un jeton est soit multiple, soit unique. Vous ne pouvez pas enregistrer un fournisseur sans `multi: true` et un autre avec `multi: true` sur le même jeton — le framework lèvera une erreur au moment de l'enregistrement.

Si vous avez besoin du modèle « le premier l'emporte », utilisez un jeton unique classique associé à `useExisting` pour créer un alias vers l'implémentation choisie. Si vous avez besoin du modèle « tous à la fois », utilisez le mode multiple.

## Un exemple concret — les indicateurs de santé {#a-real-example--health-indicators}

Le module de l'écosystème `titan-health` utilise l'injection multiple afin que n'importe quel module puisse contribuer un indicateur sans modifier le consommateur :

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

L'ajout de `PaymentsModule` au module racine ajoute l'indicateur à l'agrégateur de santé. La suppression du module retire l'indicateur. Aucune autre modification de code.

Le nom exact et la structure du jeton appartiennent à `titan-health` ; le modèle illustré ci-dessus constitue la recette générale de l'injection multiple.

## Anti-modèles {#anti-patterns}

- **Oublier `multi: true`.** Sans cela, le second enregistrement écrase le premier. Symptôme : un seul fournisseur apparaît dans le tableau.
- **Muter le tableau résolu.** Le conteneur n'effectue pas de copie défensive. Muter le tableau mute la résolution mise en cache. Traitez les tableaux résolus comme étant en lecture seule.
- **Comportement dépendant de l'ordre sans ordonnancement explicite.** Si votre consommateur suppose un ordre spécifique, encodez cet ordre dans les fournisseurs eux-mêmes (champ `priority`, étape de tri) — ne vous fiez pas à la coïncidence de l'ordre d'importation.
