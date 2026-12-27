---
sidebar_position: 5
id: "de/titan/di/multi-injection"
slug: "/de/docs/titan/di/multi-injection"
title: "Mehrfach-Injektion"
description: "Ein Token, viele Provider – das kanonische Muster für Plugins, Validatoren und Middleware-Ketten."
locale: "de"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Mehrfach-Injektion {#multi-injection}

Bei der Mehrfach-Injektion ist ein einzelnes Token mit vielen Providern verknüpft. Beim Auflösen des Tokens wird ein Array mit allen Providern zurückgegeben. Dies bildet die Grundlage für jedes Plugin- oder Registry-Muster in Titan.

## Das Grundmuster {#the-basic-pattern}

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

Ein Consumer injiziert das Array:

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

Das Array enthält jeden Provider, der für `VALIDATORS` registriert wurde, in der Reihenfolge der Registrierung. Neue Validatoren in neuen Modulen fügen sich nahtlos ein, ohne dass der Consumer geändert werden muss.

> Titan stellt außerdem einen dedizierten `@InjectAll(token)`-Dekorator
> (`@omnitron-dev/titan`) bereit, der explizit *alle* an ein Token
> gebundenen Provider in ein Array auflöst – verwenden Sie ihn, wenn die
> Absicht an der Injektionsstelle eindeutig erkennbar sein soll.

## Warum das wichtig ist {#why-this-matters}

Die Alternative – eine Registry, die vom Consumer selbst gepflegt wird –
koppelt Consumer und Contributor aneinander. Das Hinzufügen eines neuen
Validators erfordert dann eine Änderung am Consumer. Bei der
Mehrfach-Injektion hängt der Consumer von einem Token ab, und die
Contributors hängen ebenfalls von diesem Token ab. Beide Seiten begegnen
sich nie direkt.

Dies ist der Kern jeder Erweiterungsschnittstelle in Titan:

- **Health-Indikatoren** – Module steuern bei, der Aggregator
  konsumiert.
- **DI-Middleware** – Module steuern bei, der Container konsumiert.
- **Netron-RPC-Middleware** – Module steuern bei, Netron konsumiert.
- **Lifecycle-Phasen-Tasks** – Module steuern bei, der Koordinator
  konsumiert.
- **Benutzerdefinierte Event-Handler** – Module steuern bei, der Bus
  konsumiert.

Alle diese Mechanismen nutzen im Kern die Mehrfach-Injektion.

## Modulübergreifende Multi-Tokens {#cross-module-multi-tokens}

Multi-Tokens lassen sich modulübergreifend zusammensetzen. Wenn Modul A
zwei Provider registriert und Modul B einen, erhält ein Consumer, der
beide Module importiert, alle drei:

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

Die Akkumulation ergibt sich aus der Runtime-Komposition von `imports`.
Entfernen Sie `ExtraValidatorsModule` aus dem Root-Modul, sieht
`SignupService` nur noch die Kern-Validatoren – es sind keine weiteren
Codeänderungen erforderlich.

## Reihenfolge {#order}

Provider werden in der Reihenfolge registriert, in der ihre Module
entdeckt werden; dies folgt dem `imports`-Graphen. Innerhalb eines Moduls
richtet sich die Registrierung nach der Reihenfolge in `providers`. Das
Ergebnis ist deterministisch, aber an die Import-Reihenfolge gekoppelt.
Wenn die Reihenfolge wichtig ist (etwa bei Middleware-Ketten), sollten
Sie diese explizit festlegen:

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

## Optionale leere Arrays {#optional-empty-arrays}

Wenn kein Provider registriert ist, gibt das Auflösen eines Multi-Tokens
ein leeres Array zurück – weder `undefined` noch eine Exception. Dadurch
können Consumer Code schreiben, der den Fall ohne Contributors ganz
natürlich abdeckt:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Mischen von Multi- und Einzel-Providern {#mixing-multi-and-single}

Ein Token ist entweder ein Multi-Token oder ein Einzel-Token. Sie können
nicht einen Provider ohne `multi: true` und einen weiteren mit
`multi: true` für dasselbe Token registrieren – das Framework wirft in
diesem Fall bereits bei der Registrierung einen Fehler.

Wenn Sie das Prinzip „First one wins“ benötigen, verwenden Sie ein
reguläres Einzel-Token zusammen mit `useExisting`, um einen Alias auf
die gewählte Implementierung zu setzen. Wenn Sie das Muster „Alle
zusammen“ benötigen, verwenden Sie Multi-Injektion.

## Ein Praxisbeispiel – Health-Indikatoren {#a-real-example--health-indicators}

Das Ökosystem-Modul `titan-health` nutzt Mehrfach-Injektion, sodass
jedes Modul einen Indikator beisteuern kann, ohne den Consumer
anzupassen:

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

Durch Hinzufügen von `PaymentsModule` zum Root-Modul wird der Indikator
zum Health-Aggregator hinzugefügt. Durch Entfernen des Moduls wird der
Indikator wieder entfernt. Weitere Codeänderungen sind nicht nötig.

Der genaue Token-Name und die Struktur gehören zu `titan-health`; das
oben gezeigte Muster ist das allgemeine Rezept für Mehrfach-Injektion.

## Anti-Patterns {#anti-patterns}

- **`multi: true` vergessen.** Ohne diese Option überschreibt die zweite
  Registrierung die erste. Symptom: Im Array erscheint nur ein einziger
  Provider.
- **Das aufgelöste Array mutieren.** Der Container erstellt keine
  defensive Kopie. Eine Mutation des Arrays verändert die gecachte
  Auflösung. Behandeln Sie aufgelöste Arrays als schreibgeschützt.
- **Reihenfolgeabhängiges Verhalten ohne explizite Sortierung.** Wenn
  Ihr Consumer eine bestimmte Reihenfolge voraussetzt, kodieren Sie diese
  Reihenfolge direkt in den Providern (`priority`-Feld, Sortierschritt) –
  verlassen Sie sich nicht auf die zufällige Import-Reihenfolge.
