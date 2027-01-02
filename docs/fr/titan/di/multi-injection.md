---
sidebar_position: 5
id: "fr/titan/di/multi-injection"
slug: "/fr/docs/titan/di/multi-injection"
title: "Injection multiple"
description: "Un jeton, plusieurs fournisseurs — le modèle canonique pour les plugins, validateurs et chaînes de middlewares."
locale: "fr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Injection multiple {#multi-injection}

L'injection multiple consiste à associer un jeton unique à plusieurs fournisseurs. La résolution du jeton renvoie un tableau contenant l'ensemble de ces fournisseurs. C'est le fondement de tout modèle de plugin ou de registre dans Titan.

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
tandis que `ProviderWithToken` type la propriété d'alias comme `useToken`.)

Un consommateur injecte le tableau avec `@InjectAll` (ou `@InjectMany`) depuis
`@omnitron-dev/titan/decorators` — et **non** avec `@Inject`, qui ne résout que le
premier fournisseur :

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

Le tableau contient chaque fournisseur enregistré pour `VALIDATORS`,
dans l'ordre de leur enregistrement. Les enregistrements de fournisseurs multiples non transitoires
reçoivent des clés de cache `Symbol` privées afin que plusieurs fournisseurs sur le même jeton
(ou entre conteneurs ancêtres) n'entrent jamais en collision dans `instances` ou
`scopedInstances` ; `resolveAll` et `resolveMany` donnent aux conteneurs enfants
la propriété des ressources héritées de portée `scoped` ou `request`, tout en conservant les singletons sur le
conteneur d'enregistrement. De nouveaux validateurs dans de nouveaux modules
s'intègrent sans modifier le consommateur.

> **Utilisez `@InjectAll` / `resolveAll` — pas `@Inject` / `resolve` :**
> `@InjectAll(token)` et `@InjectMany(token)` sont exportés depuis
> `@omnitron-dev/titan/decorators` (et non depuis la racine `@omnitron-dev/titan`).
> Par programmation, appelez `container.resolveAll(VALIDATORS)` — un simple appel à
> `container.resolve(VALIDATORS)` ne résout **que le premier** fournisseur
> enregistré. Lors d'un enregistrement par programmation sur un jeton non multiple, passez
> `{ multi: true }` comme troisième argument à `container.register(token, provider, { multi: true })`
> (ou créez le jeton avec `createMultiToken<T>(name)`).

## Pourquoi c'est important {#why-this-matters}

L'alternative — un registre maintenu par le consommateur — couple le consommateur
et le contributeur. Ajouter un nouveau validateur implique de modifier le consommateur.
Avec l'injection multiple, le consommateur dépend d'un jeton ; les contributeurs
dépendent de ce jeton. Les deux ne se rencontrent jamais.

Ce modèle convient aux points d'extensibilité propres à l'application, où
plusieurs modules fonctionnels apportent des implémentations sans modifier
le service consommateur :

- **Validateurs d'entrée ou de domaine** — les modules fonctionnels enregistrent des règles, le
  service applicatif les exécute toutes.
- **Hooks de plugins ou collecteurs d'audit** — les modules apportent des observateurs,
  un répartiteur diffuse vers chaque gestionnaire enregistré.
- **Formateurs de rapports ou d'exports** — les modules apportent des formateurs
  indexés par format de sortie, un exportateur les collecte via `@InjectAll`.

(Les sous-systèmes intégrés de Titan tels que `titan-health`, les middlewares RPC
Netron et les gestionnaires d'événements utilisent des options de module explicites ou
des API de décorateurs/registres plutôt que des jetons d'injection multiple DI.)

## Jetons multiples inter-modules {#cross-module-multi-tokens}

Les jetons multiples se composent entre modules. Si le module A enregistre deux
fournisseurs et le module B en enregistre un, un consommateur qui importe les deux
obtient les trois :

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

L'accumulation résulte de la composition à l'exécution des `imports`. Retirez
`ExtraValidatorsModule` du module racine, et `SignupService` ne voit plus que
les validateurs principaux — sans aucune autre modification du code.

## Ordre {#order}

Les fournisseurs s'enregistrent dans l'ordre où leurs modules sont découverts, ce qui
suit le graphe des `imports`. Au sein d'un module, l'enregistrement suit
l'ordre dans `providers`. Le résultat est déterministe mais lié à
l'ordre d'importation ; donc si l'ordre importe (pour les chaînes de middlewares, par exemple),
rendez-le explicite :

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

Lorsqu'aucun fournisseur n'est enregistré pour `VALIDATORS`, `container.resolveAll(VALIDATORS)`
renvoie un tableau vide `[]` (tandis que `container.resolve(VALIDATORS)` lève
`DependencyNotFoundError`). Utilisez toujours `resolveAll` / `@InjectAll` afin que le
cas sans contributeur fonctionne proprement :

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mélanger unique et multiple {#mixing-multi-and-single}

L'enregistrement d'un fournisseur `multi: true` sur un jeton qui possède déjà un enregistrement
unique convertit l'enregistrement de ce jeton en une liste de fournisseurs multiples
contenant à la fois le fournisseur d'origine et le nouveau (cela ne lève pas d'erreur).
L'enregistrement d'un *second* fournisseur unique sans `multi: true` (et sans
`{ override: true }`) lève `DuplicateRegistrationError`. Conservez chaque jeton
de manière cohérente en mode unique ou multiple (`createMultiToken<T>`) pour éviter toute ambiguïté.

## Un exemple concret — registre de plugins d'application ou d'audit {#a-real-example--health-indicators}

Supposons que votre application permette à des modules métier indépendants d'apporter
des plugins de collecte d'audit ou d'exportation sans modifier le service central
(remarque : `titan-health` enregistre les indicateurs explicitement via
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`
ou `healthService.registerIndicator(...)` plutôt qu'avec un jeton multiple DI) :

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

L'ajout de `BillingAuditModule` au module racine fournit
`BillingAuditSink` à tout service injectant `@InjectAll(AUDIT_SINKS)`.
Le retrait du module supprime le collecteur sans aucune modification du consommateur.

## Anti-patterns {#anti-patterns}

- **Oublier `multi: true`.** Sans `multi: true` (ou `createMultiToken`
  avec `{ multi: true }` explicite sur `container.register`), un second
  enregistrement lève `DuplicateRegistrationError`, sauf si `{ override: true }`
  est passé.
- **Utiliser `@Inject` / `container.resolve` sur un jeton multiple.** Les deux ne renvoient
  que le premier fournisseur (et `resolve` lève une erreur lorsqu'il est vide) ; utilisez toujours
  `@InjectAll` (depuis `@omnitron-dev/titan/decorators`) et `container.resolveAll`.
- **Comportement dépendant de l'ordre sans ordonnancement explicite.** `resolveAll` renvoie
  un nouveau tableau à chaque appel, ordonné par ordre d'enregistrement. Si votre consommateur suppose
  un ordre précis, encodez cet ordre dans les fournisseurs eux-mêmes (champ `priority`,
  étape de tri) — ne vous fiez pas au hasard de l'ordre d'importation.
