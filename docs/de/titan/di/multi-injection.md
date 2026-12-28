---
sidebar_position: 5
id: "de/titan/di/multi-injection"
slug: "/de/docs/titan/di/multi-injection"
title: "Mehrfachinjektion"
description: "Ein Token, viele Provider – das kanonische Pattern für Plugins, Validatoren und Middleware-Ketten."
locale: "de"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Mehrfachinjektion {#multi-injection}

Bei der Mehrfachinjektion (Multi-Injection) werden einem einzelnen Token mehrere Provider zugeordnet. Das Auflösen des Tokens liefert ein Array mit allen registrierten Providern. Dies bildet die Grundlage für jedes Plugin- oder Registry-Pattern in Titan.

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

(`useExisting` wird zur Runtime ebenfalls über `defineExisting` / `@Module` akzeptiert, während `ProviderWithToken` die Alias-Eigenschaft als `useToken` typisiert.)

Ein Consumer injiziert das Array mit `@InjectAll` (oder `@InjectMany`) aus `@omnitron-dev/titan/decorators` – **nicht** mit `@Inject`, da dies nur den ersten Provider auflöst:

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

Das Array enthält jeden für `VALIDATORS` registrierten Provider in der Reihenfolge der Registrierung. Neue Validatoren in neuen Modulen fügen sich nahtlos ein, ohne dass der Consumer geändert werden muss.

> **Verwenden Sie `@InjectAll` / `resolveAll` – nicht `@Inject` / `resolve`:**
> `@InjectAll(token)` und `@InjectMany(token)` werden aus
> `@omnitron-dev/titan/decorators` exportiert (nicht aus dem Root-Paket `@omnitron-dev/titan`).
> Rufen Sie programmatisch `container.resolveAll(VALIDATORS)` auf – ein einfaches
> `container.resolve(VALIDATORS)` löst **nur den ersten** registrierten
> Provider auf. Übergeben Sie bei der programmatischen Registrierung für ein Nicht-Multi-Token
> `{ multi: true }` als drittes Argument an `container.register(token, provider, { multi: true })`
> (oder erstellen Sie das Token mit `createMultiToken<T>(name)`).

## Warum das wichtig ist {#why-this-matters}

Die Alternative – eine vom Consumer gepflegte Registry – koppelt Consumer und Contributor aneinander. Das Hinzufügen eines neuen Validators erfordert dann eine Änderung am Consumer. Bei der Mehrfachinjektion hängt der Consumer von einem Token ab und die Contributors hängen ebenfalls von diesem Token ab. Beide begegnen sich nie direkt.

Dies ist der Kern jedes Erweiterungspunkts in Titan:

- **Health-Indikatoren** – Module steuern bei, der Aggregator konsumiert.
- **DI-Middleware** – Module steuern bei, der Container konsumiert.
- **Netron-RPC-Middleware** – Module steuern bei, Netron konsumiert.
- **Lifecycle-Phase-Tasks** – Module steuern bei, der Koordinator konsumiert.
- **Benutzerdefinierte Event-Handler** – Module steuern bei, der Bus konsumiert.

Alle nutzen unter der Haube Mehrfachinjektion.

## Modulübergreifende Multi-Tokens {#cross-module-multi-tokens}

Multi-Tokens setzen sich modulübergreifend zusammen. Wenn Modul A zwei Provider und Modul B einen Provider registriert, erhält ein Consumer, der beide importiert, alle drei:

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

Diese Akkumulation entspricht der Runtime-Komposition über `imports`. Entfernen Sie `ExtraValidatorsModule` aus dem Root-Modul, sieht `SignupService` nur noch die Kern-Validatoren – es ist keine weitere Code-Änderung erforderlich.

## Reihenfolge {#order}

Provider werden in der Reihenfolge registriert, in der ihre Module entdeckt werden, was dem `imports`-Graphen folgt. Innerhalb eines Moduls richtet sich die Registrierung nach der Reihenfolge in `providers`. Das Ergebnis ist deterministisch, hängt jedoch von der Import-Reihenfolge ab. Wenn die Reihenfolge wichtig ist (etwa bei Middleware-Ketten), sollten Sie sie explizit festlegen:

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

Wenn kein Provider für `VALIDATORS` registriert ist, gibt `container.resolveAll(VALIDATORS)` ein leeres Array `[]` zurück (während `container.resolve(VALIDATORS)` einen `DependencyNotFoundError` wirft). Verwenden Sie daher immer `resolveAll` / `@InjectAll`, damit der Fall ohne Contributors sauber funktioniert:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mischung aus Multi- und Einzel-Registrierungen {#mixing-multi-and-single}

Wird ein Provider mit `multi: true` für ein Token registriert, für das bereits eine Einzelregistrierung existiert, wird die Registrierung dieses Tokens in eine Multi-Provider-Liste umgewandelt, die sowohl den ursprünglichen als auch den neuen Provider enthält (es wird kein Fehler geworfen). Die Registrierung eines *zweiten* einzelnen Providers ohne `multi: true` (und ohne `{ override: true }`) wirft hingegen einen `DuplicateRegistrationError`. Halten Sie jedes Token konsistent entweder als Einzel- oder als Multi-Token (`createMultiToken<T>`), um Unklarheiten zu vermeiden.

## Ein Praxisbeispiel – Health-Indikatoren {#a-real-example--health-indicators}

Das Ökosystem-Modul `titan-health` nutzt Mehrfachinjektion, damit jedes Modul einen Indikator beisteuern kann, ohne den Consumer anzupassen:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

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

Durch das Hinzufügen von `PaymentsModule` zum Root-Modul wird der Indikator dem Health-Aggregator hinzugefügt. Durch das Entfernen des Moduls wird der Indikator wieder entfernt. Es sind keine weiteren Code-Änderungen nötig.

Der genaue Token-Name und dessen Struktur werden von `titan-health` vorgegeben; das oben gezeigte Muster stellt das allgemeine Rezept für Mehrfachinjektion dar.

## Anti-Patterns {#anti-patterns}

- **Vergessen von `multi: true`.** Ohne `multi: true` (oder `createMultiToken` mit explizitem `{ multi: true }` bei `container.register`) wirft eine zweite Registrierung einen `DuplicateRegistrationError`, sofern nicht `{ override: true }` übergeben wird.
- **Verwendung von `@Inject` / `container.resolve` für ein Multi-Token.** Beide geben nur den ersten Provider zurück (und `resolve` wirft bei einem leeren Token einen Fehler); verwenden Sie immer `@InjectAll` (aus `@omnitron-dev/titan/decorators`) und `container.resolveAll`.
- **Reihenfolgeabhängiges Verhalten ohne explizite Sortierung.** `resolveAll` gibt bei jedem Aufruf ein neues Array in der Registrierungsreihenfolge zurück. Wenn Ihr Consumer eine bestimmte Reihenfolge voraussetzt, hinterlegen Sie diese direkt in den Providern (z. B. über ein `priority`-Feld und einen Sortierschritt) – verlassen Sie sich nicht auf die zufällige Import-Reihenfolge.
