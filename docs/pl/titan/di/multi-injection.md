---
sidebar_position: 5
id: "pl/titan/di/multi-injection"
slug: "/pl/docs/titan/di/multi-injection"
title: "Wstrzykiwanie wielokrotne"
description: "Jeden token, wielu dostawców — kanoniczny wzorzec dla wtyczek, walidatorów i łańcuchów middleware."
locale: "pl"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Wstrzykiwanie wielokrotne {#multi-injection}

Wstrzykiwanie wielokrotne polega na powiązaniu jednego tokenu z wieloma dostawcami. Rozwiązanie takiego tokenu zwraca tablicę wszystkich zarejestrowanych instancji. Jest to fundament każdego wzorca wtyczek oraz rejestrów w Titan.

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

(`useExisting` jest również akceptowane w czasie wykonywania przez `defineExisting` / `@Module`, podczas gdy `ProviderWithToken` typuje właściwość aliasu jako `useToken`.)

Konsument wstrzykuje tablicę za pomocą `@InjectAll` (lub `@InjectMany`) z `@omnitron-dev/titan/decorators` — **nie** `@Inject`, który rozwiązuje wyłącznie pierwszego dostawcę:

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

Tablica zawiera każdego dostawcę zarejestrowanego dla `VALIDATORS` w kolejności rejestracji. Rejestracje wielokrotnych dostawców o cyklu życia innym niż transient otrzymują prywatne klucze pamięci podręcznej typu `Symbol`, dzięki czemu wielu dostawców pod tym samym tokenem (lub w kontenerach nadrzędnych) nigdy nie koliduje w `instances` ani `scopedInstances`; `resolveAll` oraz `resolveMany` przekazują kontenerom podrzędnym własność dziedziczonych zasobów scoped/request, utrzymując jednocześnie singletony na kontenerze rejestrującym. Nowe walidatory w nowych modułach wpinają się automatycznie, bez konieczności modyfikowania konsumenta.

> **Używaj `@InjectAll` / `resolveAll` — nie `@Inject` / `resolve`:**
> `@InjectAll(token)` i `@InjectMany(token)` są eksportowane z
> `@omnitron-dev/titan/decorators` (nie z głównego punktu wejścia `@omnitron-dev/titan`).
> Programowo wywołuj `container.resolveAll(VALIDATORS)` — zwykłe
> `container.resolve(VALIDATORS)` rozwiązuje **tylko pierwszego** zarejestrowanego
> dostawcę. Podczas programowej rejestracji dla tokenu, który nie jest wielokrotny, przekaż
> `{ multi: true }` jako trzeci argument do `container.register(token, provider, { multi: true })`
> (lub utwórz token za pomocą `createMultiToken<T>(name)`).

## Dlaczego to ma znaczenie {#why-this-matters}

Alternatywa — rejestr utrzymywany przez konsumenta — ściśle wiąże konsumenta z dostawcami rozszerzeń. Dodanie nowego walidatora wymaga wtedy edycji kodu konsumenta. Dzięki wstrzykiwaniu wielokrotnemu konsument zależy od tokenu i kontrybutorzy również zależą od tego tokenu. Obie strony nigdy nie muszą o sobie wiedzieć.

To stanowi podstawę każdego punktu rozszerzalności w Titan:

- **Wskaźniki kondycji** — moduły je dostarczają, a agregator je konsumuje.
- **Middleware DI** — moduły je dostarczają, a kontener je konsumuje.
- **Middleware Netron RPC** — moduły je dostarczają, a Netron je konsumuje.
- **Zadania faz cyklu życia** — moduły je dostarczają, a koordynator je konsumuje.
- **Niestandardowe procedury obsługi zdarzeń** — moduły je dostarczają, a szyna zdarzeń je konsumuje.

Wszystkie te mechanizmy pod spodem wykorzystują wstrzykiwanie wielokrotne.

## Tokeny wielokrotne między modułami {#cross-module-multi-tokens}

Tokeny wielokrotne składają się pomiędzy modułami. Jeśli moduł A rejestruje dwóch dostawców, a moduł B jednego, konsument importujący oba moduły otrzymuje całą trójkę:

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

Akumulacja jest wynikiem kompozycji tablicy `imports` w czasie wykonywania. Usuń `ExtraValidatorsModule` z modułu głównego, a `SignupService` zobaczy wyłącznie podstawowe walidatory — bez żadnych innych zmian w kodzie.

## Kolejność {#order}

Dostawcy są rejestrowani w kolejności odkrywania ich modułów, co wynika z grafu `imports`. W obrębie jednego modułu rejestracja przebiega zgodnie z kolejnością w `providers`. Wynik jest deterministyczny, ale powiązany z kolejnością importów, więc jeśli kolejność ma znaczenie (na przykład w łańcuchach middleware), określ ją jawnie:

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

Gdy dla `VALIDATORS` nie zarejestrowano żadnego dostawcy, `container.resolveAll(VALIDATORS)` zwraca pustą tablicę `[]` (podczas gdy `container.resolve(VALIDATORS)` rzuca `DependencyNotFoundError`). Zawsze używaj `resolveAll` / `@InjectAll`, aby przypadek braku dostawców działał bezproblemowo:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Łączenie rejestracji wielokrotnych i pojedynczych {#mixing-multi-and-single}

Zarejestrowanie dostawcy z opcją `multi: true` dla tokenu, który ma już pojedynczą rejestrację, przekształca rejestrację tego tokenu w listę wielu dostawców zawierającą zarówno oryginalnego, jak i nowego dostawcę (nie powoduje to błędu). Zarejestrowanie *drugiego* pojedynczego dostawcy bez `multi: true` (oraz bez `{ override: true }`) rzuca `DuplicateRegistrationError`. Aby uniknąć niejednoznaczności, utrzymuj każdy token konsekwentnie jako pojedynczy albo wielokrotny (`createMultiToken<T>`).

## Praktyczny przykład — wskaźniki kondycji {#a-real-example--health-indicators}

Moduł ekosystemu `titan-health` wykorzystuje wstrzykiwanie wielokrotne, dzięki czemu dowolny moduł może dostarczyć własny wskaźnik bez modyfikowania konsumenta:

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

Dodanie `PaymentsModule` do modułu głównego dodaje wskaźnik do agregatora kondycji. Usunięcie modułu usuwa ten wskaźnik. Żadne inne zmiany w kodzie nie są potrzebne.

Dokładna nazwa i struktura tokenu należą do `titan-health`; przedstawiony powyżej wzorzec to ogólny schemat wstrzykiwania wielokrotnego.

## Antywzorce {#anti-patterns}

- **Pominięcie `multi: true`.** Bez `multi: true` (lub `createMultiToken` z jawnym `{ multi: true }` w `container.register`), druga rejestracja rzuca `DuplicateRegistrationError`, chyba że przekazano `{ override: true }`.
- **Używanie `@Inject` / `container.resolve` dla tokenu wielokrotnego.** Oba zwracają tylko pierwszego dostawcę (a `resolve` rzuca wyjątek, gdy lista jest pusta); zawsze używaj `@InjectAll` (z `@omnitron-dev/titan/decorators`) oraz `container.resolveAll`.
- **Zachowanie zależne od kolejności bez jawnego sortowania.** `resolveAll` przy każdym wywołaniu zwraca nową tablicę w kolejności rejestracji. Jeśli konsument wymaga określonej kolejności, zapisz ją w samych dostawcach (pole `priority`, etap sortowania) — nie polegaj na przypadkowej kolejności importów.
