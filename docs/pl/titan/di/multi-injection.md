---
sidebar_position: 5
id: "pl/titan/di/multi-injection"
slug: "/pl/docs/titan/di/multi-injection"
title: "Wielokrotne wstrzykiwanie"
description: "Jeden token, wielu dostawców — kanoniczny wzorzec dla wtyczek, walidatorów i łańcuchów middleware."
locale: "pl"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Wielokrotne wstrzykiwanie {#multi-injection}

Wielokrotne wstrzykiwanie (ang. *multi-injection*) polega na powiązaniu jednego tokenu z wieloma dostawcami. Rozwiązanie takiego tokenu zwraca tablicę zawierającą wszystkich zarejestrowanych dostawców. Jest to fundament każdego wzorca wtyczek i rejestrów w Titan.

## Podstawowy wzorzec {#the-basic-pattern}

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

(Właściwość `useExisting` jest również akceptowana w czasie wykonania przez `defineExisting` / `@Module`, natomiast typ `ProviderWithToken` definiuje właściwość aliasu jako `useToken`.)

Konsument wstrzykuje tablicę za pomocą `@InjectAll` (lub `@InjectMany`) z pakietu `@omnitron-dev/titan/decorators` — **nie** za pomocą `@Inject`, który rozwiązuje tylko pierwszego dostawcę:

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

Tablica zawiera każdego dostawcę zarejestrowanego dla tokenu `VALIDATORS`, w kolejności ich rejestracji. Nowe walidatory w nowych modułach są automatycznie dołączane bez konieczności modyfikowania konsumenta.

> **Używaj `@InjectAll` / `resolveAll` — nie `@Inject` / `resolve`:**
> Dekoratory `@InjectAll(token)` i `@InjectMany(token)` są eksportowane z
> `@omnitron-dev/titan/decorators` (nie z głównego punktu wejścia `@omnitron-dev/titan`).
> Programowo należy wywołać `container.resolveAll(VALIDATORS)` — zwykłe
> `container.resolve(VALIDATORS)` rozwiązuje **tylko pierwszego** zarejestrowanego
> dostawcę. Podczas programowej rejestracji dla tokenu niebędącego tokenem typu multi przekaż
> `{ multi: true }` jako trzeci argument wywołania `container.register(token, provider, { multi: true })`
> (lub utwórz token za pomocą `createMultiToken<T>(name)`).

## Dlaczego to ma znaczenie {#why-this-matters}

Alternatywa — rejestr utrzymywany przez konsumenta — silnie wiąże konsumenta z dostawcami rozszerzeń. Dodanie nowego walidatora wymaga wtedy edycji konsumenta. W przypadku wielokrotnego wstrzykiwania konsument zależy od tokenu, a współtwórcy również zależą od tego samego tokenu. Oba elementy nigdy nie łączą się bezpośrednio.

To podstawa każdego punktu rozszerzalności w Titan:

- **Wskaźniki kondycji (health indicators)** — moduły dostarczają implementacje, a agregator je konsumuje.
- **Middleware DI** — moduły dostarczają implementacje, a kontener je konsumuje.
- **Middleware Netron RPC** — moduły dostarczają implementacje, a Netron je konsumuje.
- **Zadania faz cyklu życia** — moduły dostarczają implementacje, a koordynator je konsumuje.
- **Niestandardowe procedury obsługi zdarzeń** — moduły dostarczają implementacje, a szyna zdarzeń je konsumuje.

Wszystkie z nich wykorzystują pod spodem wielokrotne wstrzykiwanie.

## Wielomodułowe tokeny typu multi {#cross-module-multi-tokens}

Tokeny typu multi komponują się między modułami. Jeśli moduł A rejestruje dwóch dostawców, a moduł B jednego, konsument importujący oba moduły otrzyma wszystkich trzech:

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

Agregacja wynika bezpośrednio z kompozycji `imports` w czasie wykonania. Wystarczy usunąć `ExtraValidatorsModule` z modułu głównego, a `SignupService` zobaczy wyłącznie podstawowe walidatory — bez żadnych innych zmian w kodzie.

## Kolejność {#order}

Dostawcy są rejestrowani w kolejności odkrywania ich modułów, zgodnie z grafem `imports`. Wewnątrz modułu rejestracja przebiega według kolejności w tablicy `providers`. Wynik jest deterministyczny, lecz powiązany z kolejnością importów, więc jeśli kolejność ma znaczenie (na przykład w łańcuchach middleware), określ ją jawnie:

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

## Opcjonalne puste tablice {#optional-empty-arrays}

Gdy dla tokenu `VALIDATORS` nie zarejestrowano żadnego dostawcy, `container.resolveAll(VALIDATORS)` zwraca pustą tablicę `[]` (podczas gdy `container.resolve(VALIDATORS)` rzuca `DependencyNotFoundError`). Zawsze używaj `resolveAll` / `@InjectAll`, aby przypadek braku zarejestrowanych dostawców działał bez błędów:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Łączenie rejestracji wielokrotnych i pojedynczych {#mixing-multi-and-single}

Zarejestrowanie dostawcy z opcją `multi: true` dla tokenu, który ma już pojedynczą rejestrację, przekształca rejestrację tego tokenu w listę wielu dostawców zawierającą zarówno pierwotnego, jak i nowego dostawcę (nie powoduje to błędu). Zarejestrowanie *drugiego* pojedynczego dostawcy bez `multi: true` (oraz bez `{ override: true }`) rzuca `DuplicateRegistrationError`. Aby uniknąć niejednoznaczności, konsekwentnie używaj każdego tokenu wyłącznie jako pojedynczego albo wyłącznie jako wielokrotnego (`createMultiToken<T>`).

## Praktyczny przykład — wskaźniki kondycji {#a-real-example--health-indicators}

Moduł ekosystemowy `titan-health` wykorzystuje wielokrotne wstrzykiwanie, dzięki czemu dowolny moduł może dostarczyć własny wskaźnik bez modyfikowania konsumenta:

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

Dodanie `PaymentsModule` do modułu głównego dołącza ten wskaźnik do agregatora kondycji. Usunięcie modułu usuwa wskaźnik. Żaden inny fragment kodu nie wymaga zmian.

Dokładna nazwa i struktura tokenu należą do `titan-health`; przedstawiony powyżej wzorzec jest ogólnym sposobem wykorzystania wielokrotnego wstrzykiwania.

## Antywzorce {#anti-patterns}

- **Pominięcie `multi: true`.** Bez `multi: true` (lub `createMultiToken` z jawnym `{ multi: true }` w `container.register`) druga rejestracja rzuca `DuplicateRegistrationError`, chyba że przekazano `{ override: true }`.
- **Używanie `@Inject` / `container.resolve` na tokenie typu multi.** Oba zwracają wyłącznie pierwszego dostawcę (a `resolve` rzuca błąd, gdy lista jest pusta); zawsze używaj `@InjectAll` (z `@omnitron-dev/titan/decorators`) oraz `container.resolveAll`.
- **Zachowanie zależne od kolejności bez jawnego sortowania.** `resolveAll` zwraca przy każdym wywołaniu nową tablicę uporządkowaną według kolejności rejestracji. Jeśli konsument zakłada określoną kolejność, zapisz ją bezpośrednio w samych dostawcach (np. pole `priority` i etap sortowania) — nie polegaj na przypadkowej kolejności importów.
