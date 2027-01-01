---
sidebar_position: 5
id: "de/titan/di/multi-injection"
slug: "/de/docs/titan/di/multi-injection"
title: "Multi-Injektion"
description: "Ein Token, viele Provider — das kanonische Muster für Plugins, Validatoren und Middleware-Ketten."
locale: "de"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# Multi-Injektion {#multi-injection}

Multi-Injektion bedeutet: ein Token mit vielen Providern. Das Auflösen des Tokens
gibt ein Array aller registrierten Provider zurück. Dies bildet die Grundlage für jedes Plugin-
oder Registry-Muster in Titan.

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

(`useExisting` wird zur Runtime ebenfalls über `defineExisting` / `@Module` akzeptiert,
während `ProviderWithToken` die Alias-Eigenschaft als `useToken` typisiert.)

Ein Konsument injiziert das Array mit `@InjectAll` (oder `@InjectMany`) aus
`@omnitron-dev/titan/decorators` — **nicht** mit `@Inject`, da dies nur den
ersten Provider auflöst:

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

Das Array enthält jeden für `VALIDATORS` registrierten Provider
in der Reihenfolge seiner Registrierung. Nicht-transiente Multi-Provider-Registrierungen
erhalten private `Symbol`-Cache-Schlüssel, sodass mehrere Provider auf demselben Token
(oder über übergeordnete Container hinweg) niemals in `instances` oder
`scopedInstances` kollidieren; `resolveAll` und `resolveMany` übertragen Kind-Containern
die Eigentümerschaft für geerbte Scoped-/Request-Ressourcen, während Singletons im
registrierenden Container verbleiben. Neue Validatoren in neuen Modulen
lassen sich einbinden, ohne den Konsumenten zu ändern.

> **Verwenden Sie `@InjectAll` / `resolveAll` — nicht `@Inject` / `resolve`:**
> `@InjectAll(token)` und `@InjectMany(token)` werden aus
> `@omnitron-dev/titan/decorators` exportiert (nicht aus dem `@omnitron-dev/titan`-Root).
> Rufen Sie programmatisch `container.resolveAll(VALIDATORS)` auf — ein einfaches
> `container.resolve(VALIDATORS)` löst **nur den ersten** registrierten
> Provider auf. Übergeben Sie bei der programmatischen Registrierung auf einem Nicht-Multi-Token
> `{ multi: true }` als drittes Argument an `container.register(token, provider, { multi: true })`
> (oder erstellen Sie das Token mit `createMultiToken<T>(name)`).

## Warum das wichtig ist {#why-this-matters}

Die Alternative — eine vom Konsumenten verwaltete Registry — koppelt Konsument
und Beitragende eng aneinander. Das Hinzufügen eines neuen Validators erfordert eine Änderung am Konsumenten.
Bei der Multi-Injektion hängt der Konsument von einem Token ab; Beitragende
hängen ebenfalls vom Token ab. Die beiden treffen niemals direkt aufeinander.

Dies ist der Kern jeder Erweiterungsschnittstelle in Titan:

- **Health-Indikatoren** — Module steuern bei, der Aggregator
  konsumiert.
- **DI-Middleware** — Module steuern bei, der Container konsumiert.
- **Netron-RPC-Middleware** — Module steuern bei, Netron konsumiert.
- **Lifecycle-Phasen-Tasks** — Module steuern bei, der Koordinator
  konsumiert.
- **Benutzerdefinierte Event-Handler** — Module steuern bei, der Bus konsumiert.

Alle nutzen unter der Haube Multi-Injektion.

## Modulübergreifende Multi-Tokens {#cross-module-multi-tokens}

Multi-Tokens lassen sich modulübergreifend zusammensetzen. Wenn Modul A zwei
Provider registriert und Modul B einen, erhält ein Konsument, der beide importiert,
alle drei:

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

Die Akkumulation ergibt sich aus der Runtime-Komposition von `imports`. Entfernen Sie
`ExtraValidatorsModule` aus dem Root-Modul, und `SignupService` sieht nur noch
die Kern-Validatoren — ganz ohne weitere Codeänderungen.

## Reihenfolge {#order}

Provider werden in der Reihenfolge registriert, in der ihre Module entdeckt werden, was
dem `imports`-Graphen folgt. Innerhalb eines Moduls folgt die Registrierung der Reihenfolge in `providers`. Das Ergebnis ist deterministisch, aber an die
Import-Reihenfolge gebunden. Wenn die Reihenfolge wichtig ist (etwa bei Middleware-Ketten),
sollten Sie sie explizit festlegen:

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

Wenn kein Provider für `VALIDATORS` registriert ist, gibt `container.resolveAll(VALIDATORS)`
ein leeres Array `[]` zurück (während `container.resolve(VALIDATORS)` einen
`DependencyNotFoundError` auslöst). Verwenden Sie immer `resolveAll` / `@InjectAll`, damit der
Fall ohne beitragende Provider sauber funktioniert:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mischen von Multi- und Einzel-Registrierungen {#mixing-multi-and-single}

Die Registrierung eines Providers mit `multi: true` für ein Token, das bereits eine einzelne
Registrierung besitzt, wandelt die Registrierung dieses Tokens in eine Multi-Provider-Liste um,
die sowohl den ursprünglichen als auch den neuen Provider enthält (es wird kein Fehler ausgelöst).
Die Registrierung eines *zweiten* einzelnen Providers ohne `multi: true` (und ohne
`{ override: true }`) löst einen `DuplicateRegistrationError` aus. Halten Sie jedes Token
konsistent entweder einzeln oder als Multi-Token (`createMultiToken<T>`), um Mehrdeutigkeiten zu vermeiden.

## Ein Praxisbeispiel — Health-Indikatoren {#a-real-example--health-indicators}

Das Ökosystem-Modul `titan-health` nutzt Multi-Injektion, sodass jedes
Modul einen Indikator beisteuern kann, ohne den Konsumenten zu verändern:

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

Das Hinzufügen von `PaymentsModule` zum Root-Modul fügt den Indikator zum
Health-Aggregator hinzu. Das Entfernen des Moduls entfernt den Indikator.
Es sind keine weiteren Codeänderungen erforderlich.

Der genaue Token-Name und die genaue Struktur werden von `titan-health` vorgegeben; das
oben gezeigte Muster ist das allgemeine Rezept für Multi-Injektion.

## Anti-Patterns {#anti-patterns}

- **Vergessen von `multi: true`.** Ohne `multi: true` (oder `createMultiToken`
  mit explizitem `{ multi: true }` bei `container.register`) löst eine zweite
  Registrierung einen `DuplicateRegistrationError` aus, sofern nicht `{ override: true }`
  übergeben wird.
- **Verwendung von `@Inject` / `container.resolve` auf einem Multi-Token.** Beide geben nur
  den ersten Provider zurück (und `resolve` löst bei leerer Liste einen Fehler aus); verwenden Sie immer
  `@InjectAll` (aus `@omnitron-dev/titan/decorators`) und `container.resolveAll`.
- **Reihenfolgeabhängiges Verhalten ohne explizite Sortierung.** `resolveAll` gibt
  bei jedem Aufruf ein frisches Array zurück, sortiert nach Registrierungsreihenfolge. Wenn Ihr Konsument
  eine bestimmte Reihenfolge voraussetzt, kodieren Sie diese Reihenfolge in den Providern selbst (`priority`-Feld,
  Sortierschritt) — verlassen Sie sich nicht auf den Zufall der Import-Reihenfolge.
