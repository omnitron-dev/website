---
sidebar_position: 5
id: "de/titan/di/multi-injection"
slug: "/de/docs/titan/di/multi-injection"
title: "Mehrfach-Injection"
description: "Ein Token, viele Provider – das kanonische Muster für Plugins, Validatoren und Middleware-Ketten."
locale: "de"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Mehrfach-Injection {#multi-injection}

Bei der Mehrfach-Injection gehört ein einzelnes Token zu mehreren Providern. Das Auflösen des Tokens liefert ein Array aller registrierten Provider zurück. Sie bildet die Grundlage für jedes Plugin- oder Registry-Muster in Titan.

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

(`useExisting` wird zur Runtime über `defineExisting` / `@Module` ebenfalls akzeptiert, während `ProviderWithToken` die Alias-Eigenschaft als `useToken` typisiert.)

Ein Consumer injiziert das Array mit `@InjectAll` (oder `@InjectMany`) aus `@omnitron-dev/titan/decorators` – **nicht** mit `@Inject`, das nur den ersten Provider auflöst:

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

Das Array enthält jeden für `VALIDATORS` registrierten Provider in der Reihenfolge seiner Registrierung. Nicht-transiente Multi-Provider-Registrierungen erhalten private `Symbol`-Cache-Schlüssel, sodass mehrere Provider für dasselbe Token (oder über übergeordnete Container hinweg) niemals in `instances` oder `scopedInstances` kollidieren; `resolveAll` und `resolveMany` übergeben Kind-Containern die Eigentümerschaft über geerbte Scoped-/Request-Ressourcen, während Singletons auf dem registrierenden Container verbleiben. Neue Validatoren in neuen Modulen fügen sich nahtlos ein, ohne dass der Consumer geändert werden muss.

> **Verwenden Sie `@InjectAll` / `resolveAll` – nicht `@Inject` / `resolve`:**
> `@InjectAll(token)` und `@InjectMany(token)` werden aus
> `@omnitron-dev/titan/decorators` exportiert (nicht aus dem Root-Paket `@omnitron-dev/titan`).
> Rufen Sie programmatisch `container.resolveAll(VALIDATORS)` auf – ein einfaches
> `container.resolve(VALIDATORS)` löst **nur den ersten** registrierten
> Provider auf. Übergeben Sie bei der programmatischen Registrierung auf einem Nicht-Multi-Token
> `{ multi: true }` als drittes Argument an `container.register(token, provider, { multi: true })`
> (oder erstellen Sie das Token mit `createMultiToken<T>(name)`).

## Warum das wichtig ist {#why-this-matters}

Die Alternative – eine vom Consumer selbst gepflegte Registry – koppelt Consumer und Mitwirkende eng aneinander. Das Hinzufügen eines neuen Validators erfordert dann eine Änderung am Consumer. Bei der Mehrfach-Injection hängt der Consumer von einem Token ab; die beitragenden Module hängen ebenfalls vom Token ab. Beide Seiten begegnen sich nie direkt.

Dieses Muster eignet sich für anwendungseigene Erweiterungspunkte, bei denen mehrere Feature-Module Implementierungen beisteuern, ohne den nutzenden Service zu bearbeiten:

- **Eingabe-/Domänenvalidatoren** – Feature-Module registrieren Regeln, der Anwendungsservice führt alle aus.
- **Plugin-Hooks oder Audit-Sinks** – Module steuern Observer bei, ein Dispatcher verteilt Ereignisse an jeden registrierten Handler.
- **Berichts-/Export-Formatierer** – Module steuern nach Ausgabeformat geschlüsselte Formatierer bei, ein Exporter sammelt sie über `@InjectAll` ein.

(Integrierte Titan-Subsysteme wie `titan-health`, Netron-RPC-Middleware und Event-Handler verwenden explizite Moduloptionen oder Decorator-/Registry-APIs anstelle von DI-Multi-Tokens.)

## Modulübergreifende Multi-Tokens {#cross-module-multi-tokens}

Multi-Tokens lassen sich modulübergreifend zusammensetzen. Wenn Modul A zwei Provider registriert und Modul B einen, erhält ein Consumer, der beide importiert, alle drei:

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

Die Akkumulation entspricht der Runtime-Komposition von `imports`. Entfernen Sie `ExtraValidatorsModule` aus dem Root-Modul, sieht `SignupService` nur noch die Kernvalidatoren – ohne weitere Codeänderungen.

## Reihenfolge {#order}

Provider werden in der Reihenfolge registriert, in der ihre Module entdeckt werden, was dem `imports`-Graphen folgt. Innerhalb eines Moduls richtet sich die Registrierung nach der Reihenfolge in `providers`. Das Ergebnis ist deterministisch, aber an die Importreihenfolge gebunden. Wenn die Reihenfolge also eine Rolle spielt (beispielsweise bei Middleware-Ketten), sollten Sie sie explizit festlegen:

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

Wenn kein Provider für `VALIDATORS` registriert ist, gibt `container.resolveAll(VALIDATORS)` ein leeres Array `[]` zurück (während `container.resolve(VALIDATORS)` einen `DependencyNotFoundError` wirft). Verwenden Sie immer `resolveAll` / `@InjectAll`, damit auch der Fall ohne registrierte Provider sauber funktioniert:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mischen von Multi- und Einzelregistrierungen {#mixing-multi-and-single}

Das Registrieren eines Providers mit `multi: true` für ein Token, das bereits eine Einzelregistrierung besitzt, wandelt die Registrierung dieses Tokens in eine Multi-Provider-Liste um, die sowohl den ursprünglichen als auch den neuen Provider enthält (es wird kein Fehler geworfen). Das Registrieren eines *zweiten* einzelnen Providers ohne `multi: true` (und ohne `{ override: true }`) wirft hingegen `DuplicateRegistrationError`. Verwenden Sie jedes Token konsistent entweder als Einzel- oder als Multi-Token (`createMultiToken<T>`), um Mehrdeutigkeiten zu vermeiden.

## Ein Praxisbeispiel – Anwendungs-Plugin- / Audit-Registry {#a-real-example--health-indicators}

Angenommen, Ihre Anwendung ermöglicht es unabhängigen Domänenmodulen, Audit-Sink- oder Export-Plugins beizusteuern, ohne den zentralen Service zu ändern (Hinweis: `titan-health` registriert Indikatoren explizit über `HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])` oder `healthService.registerIndicator(...)` statt über ein DI-Multi-Token):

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

Durch das Hinzufügen von `BillingAuditModule` zum Root-Modul wird `BillingAuditSink` jedem Service bereitgestellt, der `@InjectAll(AUDIT_SINKS)` injiziert. Durch das Entfernen des Moduls verschwindet der Sink wieder, ohne dass Änderungen am Consumer nötig sind.

## Anti-Patterns {#anti-patterns}

- **Vergessen von `multi: true`.** Ohne `multi: true` (oder `createMultiToken` mit explizitem `{ multi: true }` bei `container.register`) wirft eine zweite Registrierung einen `DuplicateRegistrationError`, sofern nicht `{ override: true }` übergeben wird.
- **Verwendung von `@Inject` / `container.resolve` auf einem Multi-Token.** Beide liefern nur den ersten Provider zurück (und `resolve` wirft bei leerer Liste einen Fehler); verwenden Sie daher immer `@InjectAll` (aus `@omnitron-dev/titan/decorators`) und `container.resolveAll`.
- **Reihenfolgeabhängiges Verhalten ohne explizite Sortierung.** `resolveAll` gibt bei jedem Aufruf ein neues Array in Registrierungsreihenfolge zurück. Wenn Ihr Consumer eine bestimmte Reihenfolge voraussetzt, hinterlegen Sie diese direkt in den Providern selbst (`priority`-Feld, Sortierschritt) – verlassen Sie sich nicht auf zufällige Importreihenfolgen.
