---
sidebar_position: 5
id: "pl/titan/di/multi-injection"
slug: "/pl/docs/titan/di/multi-injection"
title: "Wstrzykiwanie wielokrotne"
description: "Jeden token, wielu dostawców — kanoniczny wzorzec dla wtyczek, walidatorów i łańcuchów middleware."
locale: "pl"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# Wstrzykiwanie wielokrotne {#multi-injection}

Wstrzykiwanie wielokrotne polega na powiązaniu jednego tokena z wieloma dostawcami. Rozwiązanie takiego tokena zwraca tablicę zawierającą wszystkich z nich. Stanowi to fundament każdego wzorca wtyczek lub rejestru w Titan.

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

(`useExisting` jest również akceptowane w czasie wykonywania poprzez `defineExisting` / `@Module`, natomiast `ProviderWithToken` typuje właściwość aliasu jako `useToken`.)

Konsument wstrzykuje tablicę za pomocą `@InjectAll` (lub `@InjectMany`) z pakietu `@omnitron-dev/titan/decorators` — **nie** przez `@Inject`, który rozwiązuje wyłącznie pierwszego dostawcę:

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

Tablica zawiera każdego dostawcę zarejestrowanego pod tokenem `VALIDATORS`, w kolejności ich rejestracji. Rejestracje dostawców wielokrotnych o czasie życia innym niż transient otrzymują prywatne klucze pamięci podręcznej typu `Symbol`, dzięki czemu wielu dostawców pod tym samym tokenem (lub w kontenerach nadrzędnych) nigdy nie koliduje w `instances` ani w `scopedInstances`; metody `resolveAll` i `resolveMany` przekazują kontenerom podrzędnym własność dziedziczonych zasobów zakresowych/żądaniowych, pozostawiając singletony w kontenerze rejestrującym. Nowe walidatory w nowych modułach wpinają się bez konieczności modyfikowania konsumenta.

> **Używaj `@InjectAll` / `resolveAll` — nie `@Inject` / `resolve`:**
> `@InjectAll(token)` i `@InjectMany(token)` są eksportowane z
> `@omnitron-dev/titan/decorators` (a nie z głównego punktu wejścia `@omnitron-dev/titan`).
> Programowo wywołuj `container.resolveAll(VALIDATORS)` — zwykłe
> `container.resolve(VALIDATORS)` rozwiązuje **tylko pierwszego** zarejestrowanego
> dostawcę. Podczas programowej rejestracji pod tokenem, który nie jest wielokrotny, przekaż
> `{ multi: true }` jako trzeci argument do `container.register(token, provider, { multi: true })`
> (albo utwórz token za pomocą `createMultiToken<T>(name)`).

## Dlaczego to ma znaczenie {#why-this-matters}

Alternatywa — rejestr utrzymywany przez konsumenta — ściśle sprzęga konsumenta z dostawcami rozszerzeń. Dodanie nowego walidatora wymaga wtedy edycji konsumenta. Przy wstrzykiwaniu wielokrotnym konsument zależy od tokena i dostawcy również zależą od tokena. Obie strony nigdy nie wchodzą ze sobą w bezpośrednią zależność.

To stanowi rdzeń każdego punktu rozszerzalności w Titan:

- **Wskaźniki kondycji** — moduły dostarczają, agregator konsumuje.
- **Middleware DI** — moduły dostarczają, kontener konsumuje.
- **Middleware RPC Netron** — moduły dostarczają, Netron konsumuje.
- **Zadania faz cyklu życia** — moduły dostarczają, koordynator konsumuje.
- **Własne procedury obsługi zdarzeń** — moduły dostarczają, szyna zdarzeń konsumuje.

Wszystkie one wykorzystują pod spodem wstrzykiwanie wielokrotne.

## Tokeny wielokrotne między modułami {#cross-module-multi-tokens}

Tokeny wielokrotne komponują się między modułami. Jeśli moduł A rejestruje dwóch dostawców, a moduł B jednego, konsument importujący oba moduły otrzymuje wszystkich trzech:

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

Akumulacja wynika z kompozycji `imports` w czasie wykonywania. Usuń `ExtraValidatorsModule` z modułu głównego, a `SignupService` zobaczy wyłącznie podstawowe walidatory — bez żadnych innych zmian w kodzie.

## Kolejność {#order}

Dostawcy są rejestrowani w kolejności odnajdywania ich modułów, co wynika z grafu `imports`. W obrębie modułu rejestracja przebiega zgodnie z kolejnością w tablicy `providers`. Wynik jest deterministyczny, ale powiązany z kolejnością importów, więc jeśli kolejność ma znaczenie (na przykład w łańcuchach middleware), określ ją jawnie:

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

Gdy pod tokenem `VALIDATORS` nie zarejestrowano żadnego dostawcy, `container.resolveAll(VALIDATORS)` zwraca pustą tablicę `[]` (podczas gdy `container.resolve(VALIDATORS)` rzuca błąd `DependencyNotFoundError`). Zawsze używaj `resolveAll` / `@InjectAll`, aby przypadek braku dostawców działał bez zakłóceń:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Łączenie rejestracji wielokrotnych i pojedynczych {#mixing-multi-and-single}

Zarejestrowanie dostawcy z opcją `multi: true` pod tokenem, który ma już pojedynczą rejestrację, przekształca rejestrację tego tokena w listę wielu dostawców zawierającą zarówno pierwotnego dostawcę, jak i nowego (nie jest wtedy rzucany błąd). Zarejestrowanie *drugiego* pojedynczego dostawcy bez `multi: true` (i bez `{ override: true }`) rzuca błąd `DuplicateRegistrationError`. Konsekwentnie utrzymuj każdy token jako pojedynczy albo wielokrotny (`createMultiToken<T>`), aby uniknąć niejednoznaczności.

## Praktyczny przykład — wskaźniki kondycji {#a-real-example--health-indicators}

Moduł ekosystemu `titan-health` wykorzystuje wstrzykiwanie wielokrotne, dzięki czemu dowolny moduł może dostarczyć własny wskaźnik bez modyfikowania konsumenta:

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

Dodanie `PaymentsModule` do modułu głównego dołącza wskaźnik do agregatora kondycji. Usunięcie modułu usuwa ten wskaźnik. Żaden inny kod nie ulega zmianie.

Dokładna nazwa i struktura tokena należą do `titan-health`; przedstawiony powyżej wzorzec jest ogólną recepturą na wstrzykiwanie wielokrotne.

## Antywzorce {#anti-patterns}

- **Pominięcie `multi: true`.** Bez `multi: true` (lub `createMultiToken` z jawnym `{ multi: true }` w `container.register`) druga rejestracja rzuca błąd `DuplicateRegistrationError`, chyba że przekazano `{ override: true }`.
- **Używanie `@Inject` / `container.resolve` na tokenie wielokrotnym.** Oba zwracają tylko pierwszego dostawcę (a `resolve` rzuca błąd, gdy brak rejestracji); zawsze używaj `@InjectAll` (z `@omnitron-dev/titan/decorators`) oraz `container.resolveAll`.
- **Zachowanie zależne od kolejności bez jawnego sortowania.** `resolveAll` przy każdym wywołaniu zwraca nową tablicę uporządkowaną według kolejności rejestracji. Jeśli konsument zakłada określoną kolejność, zapisz ją w samych dostawcach (pole `priority`, etap sortowania) — nie polegaj na przypadkowej kolejności importów.
