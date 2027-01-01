---
sidebar_position: 5
id: "de/titan/di/multi-injection"
slug: "/de/docs/titan/di/multi-injection"
title: "Multi-Injektion"
description: "Ein Token, viele Provider – das kanonische Muster für Plugins, Validatoren und Middleware-Ketten."
locale: "de"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Multi-Injektion {#multi-injection}

Multi-Injektion bedeutet: ein Token mit vielen Providern. Das Auflösen des Tokens
liefert ein Array mit all diesen Providern. Sie bildet die Grundlage für jedes
Plugin- oder Registry-Muster in Titan.

## Das Grundmuster {#the-basic-pattern}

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

(`useExisting` wird zur Laufzeit auch über `defineExisting` / `@Module` akzeptiert,
während `ProviderWithToken` die Alias-Eigenschaft als `useToken` typisiert.)

Ein Consumer injiziert das Array mit `@InjectAll` (oder `@InjectMany`) aus
`@omnitron-dev/titan/decorators` – **nicht** mit `@Inject`, das nur den ersten
Provider auflöst:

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

Das Array enthält jeden für `VALIDATORS` registrierten Provider in der
Reihenfolge seiner Registrierung. Nicht-transiente Multi-Provider-Registrierungen
erhalten private `Symbol`-Cache-Schlüssel, sodass mehrere Provider für dasselbe
Token (oder über übergeordnete Container hinweg) niemals in `instances` oder
`scopedInstances` kollidieren; `resolveAll` und `resolveMany` geben Kind-Containern
die Eigentümerschaft über geerbte Scoped-/Request-Ressourcen, während Singletons
auf dem registrierenden Container verbleiben. Neue Validatoren in neuen Modulen
fügen sich nahtlos ein, ohne dass der Consumer geändert werden muss.

> **Verwenden Sie `@InjectAll` / `resolveAll` – nicht `@Inject` / `resolve`:**
> `@InjectAll(token)` und `@InjectMany(token)` werden aus
> `@omnitron-dev/titan/decorators` exportiert (nicht aus dem Root von `@omnitron-dev/titan`).
> Programmatisch rufen Sie `container.resolveAll(VALIDATORS)` auf – ein einfaches
> `container.resolve(VALIDATORS)` löst **nur den ersten** registrierten
> Provider auf. Wenn Sie programmatisch auf einem Nicht-Multi-Token registrieren,
> übergeben Sie `{ multi: true }` als drittes Argument an
> `container.register(token, provider, { multi: true })`
> (oder erstellen Sie das Token mit `createMultiToken<T>(name)`).

## Warum das wichtig ist {#why-this-matters}

Die Alternative – eine Registry, die der Consumer selbst pflegt – koppelt
Consumer und Contributor aneinander. Das Hinzufügen eines neuen Validators
bedeutet dann, den Consumer zu bearbeiten. Bei Multi-Injektion hängt der
Consumer von einem Token ab; Contributors hängen vom Token ab. Beide
begegnen einander nie direkt.

Dies ist der Kern jeder Erweiterbarkeitsschnittstelle in Titan:

- **Health-Indikatoren** – Module steuern bei, der Aggregator konsumiert.
- **DI-Middleware** – Module steuern bei, der Container konsumiert.
- **Netron-RPC-Middleware** – Module steuern bei, Netron konsumiert.
- **Lifecycle-Phasen-Tasks** – Module steuern bei, der Koordinator konsumiert.
- **Benutzerdefinierte Event-Handler** – Module steuern bei, der Bus konsumiert.

Sie alle nutzen unter der Haube Multi-Injektion.

## Modulübergreifende Multi-Tokens {#cross-module-multi-tokens}

Multi-Tokens lassen sich modulübergreifend zusammensetzen. Wenn Modul A zwei
Provider registriert und Modul B einen registriert, erhält ein Consumer, der
beide importiert, alle drei:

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

Die Akkumulation ergibt sich aus der Laufzeit-Komposition von `imports`. Entfernen
Sie `ExtraValidatorsModule` aus dem Root-Modul, sieht `SignupService` nur noch
die Core-Validatoren – keine weitere Codeänderung erforderlich.

## Reihenfolge {#order}

Provider werden in der Reihenfolge registriert, in der ihre Module entdeckt
werden, was dem `imports`-Graphen folgt. Innerhalb eines Moduls folgt die
Registrierung der Reihenfolge in `providers`. Das Ergebnis ist deterministisch,
aber an die Import-Reihenfolge gebunden; wenn es also auf die Reihenfolge
ankommt (etwa bei Middleware-Ketten), machen Sie diese explizit:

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

## Optionale leere Arrays {#optional-empty-arrays}

Wenn kein Provider für `VALIDATORS` registriert ist, liefert
`container.resolveAll(VALIDATORS)` ein leeres Array `[]` (während
`container.resolve(VALIDATORS)` einen `DependencyNotFoundError` wirft).
Verwenden Sie stets `resolveAll` / `@InjectAll`, damit der Fall ohne
Contributors sauber funktioniert:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mischen von Multi und Single {#mixing-multi-and-single}

Das Registrieren eines `multi: true`-Providers für ein Token, das bereits eine
Einzelregistrierung besitzt, wandelt die Registrierung dieses Tokens in eine
Multi-Provider-Liste um, die sowohl den ursprünglichen als auch den neuen
Provider enthält (es wird kein Fehler geworfen). Das Registrieren eines *zweiten*
Einzel-Providers ohne `multi: true` (und ohne `{ override: true }`) wirft einen
`DuplicateRegistrationError`. Halten Sie jedes Token konsequent entweder als
Single- oder als Multi-Token (`createMultiToken<T>`), um Mehrdeutigkeiten zu
vermeiden.

## Ein Praxisbeispiel – Health-Indikatoren {#a-real-example--health-indicators}

Das Ökosystem-Modul `titan-health` nutzt Multi-Injektion, sodass jedes Modul
einen Indikator beisteuern kann, ohne den Consumer zu ändern:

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

Das Hinzufügen von `PaymentsModule` zum Root-Modul fügt den Indikator zum
Health-Aggregator hinzu. Das Entfernen des Moduls entfernt auch den Indikator.
Keine weiteren Codeänderungen.

Der genaue Token-Name und die Struktur gehören zu `titan-health`; das oben
gezeigte Muster ist das allgemeine Rezept für Multi-Injektion.

## Anti-Patterns {#anti-patterns}

- **`multi: true` vergessen.** Ohne `multi: true` (oder `createMultiToken`
  mit explizitem `{ multi: true }` bei `container.register`) wirft eine zweite
  Registrierung einen `DuplicateRegistrationError`, sofern nicht
  `{ override: true }` übergeben wird.
- **`@Inject` / `container.resolve` auf einem Multi-Token verwenden.** Beide
  liefern nur den ersten Provider (und `resolve` wirft bei leerer Liste einen
  Fehler); verwenden Sie stets `@InjectAll` (aus `@omnitron-dev/titan/decorators`)
  und `container.resolveAll`.
- **Reihenfolgeabhängiges Verhalten ohne explizite Sortierung.** `resolveAll`
  liefert bei jedem Aufruf ein neues Array, geordnet nach Registrierung. Wenn
  Ihr Consumer eine bestimmte Reihenfolge voraussetzt, kodieren Sie diese
  Reihenfolge in den Providern selbst (`priority`-Feld, Sortierschritt) –
  verlassen Sie sich nicht auf den Zufall der Import-Reihenfolge.
