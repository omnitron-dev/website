---
sidebar_position: 5
id: "pl/titan/di/multi-injection"
slug: "/pl/docs/titan/di/multi-injection"
title: "Wielokrotne wstrzykiwanie"
description: "Jeden token, wielu providerów — kanoniczny wzorzec dla wtyczek, walidatorów i łańcuchów middleware."
locale: "pl"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Wielokrotne wstrzykiwanie {#multi-injection}

Wielokrotne wstrzykiwanie (multi-injection) to jeden token z wieloma providerami. Rozwiązanie takiego tokenu zwraca tablicę wszystkich z nich. Stanowi to fundament każdego wzorca wtyczek lub rejestru w Titan.

## Podstawowy wzorzec {#the-basic-pattern}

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

Konsument wstrzykuje tablicę:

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

Tablica zawiera każdego providera zarejestrowanego pod tokenem `VALIDATORS`, w kolejności ich rejestracji. Nowe walidatory w nowych modułach wpinają się automatycznie, bez konieczności modyfikowania konsumenta.

> Titan udostępnia także dedykowany dekorator `@InjectAll(token)`
> (`@omnitron-dev/titan`), który jawnie rozwiązuje *wszystkich* providerów
> powiązanych z danym tokenem do tablicy — użyj go, gdy chcesz, aby intencja
> w miejscu wstrzyknięcia była całkowicie jednoznaczna.

## Dlaczego to ma znaczenie {#why-this-matters}

Alternatywa — rejestr utrzymywany przez konsumenta — silnie wiąże konsumenta
z podmiotami rejestrującymi. Dodanie nowego walidatora oznacza edycję konsumenta.
Przy wielokrotnym wstrzykiwaniu konsument zależy od tokenu, a kontrybutorzy
zależą od tokenu. Obie strony nigdy się ze sobą bezpośrednio nie stykają.

To rdzeń każdego punktu rozszerzalności w Titan:

- **Wskaźniki kondycji (health indicators)** — moduły je dostarczają, agregator
  je konsumuje.
- **Middleware DI** — moduły je dostarczają, kontener je konsumuje.
- **Middleware Netron RPC** — moduły je dostarczają, Netron je konsumuje.
- **Zadania faz cyklu życia (lifecycle phase tasks)** — moduły je dostarczają,
  koordynator je konsumuje.
- **Własne handlery zdarzeń** — moduły je dostarczają, szyna zdarzeń (bus) je konsumuje.

Wszystkie z nich wykorzystują pod spodem wielokrotne wstrzykiwanie.

## Multi-tokeny między modułami {#cross-module-multi-tokens}

Multi-tokeny komponują się między modułami. Jeśli moduł A rejestruje dwóch
providerów, a moduł B jednego, konsument importujący oba moduły otrzymuje
wszystkich trzech:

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

Akumulacja wynika z kompozycji `imports` w czasie wykonania. Usuń
`ExtraValidatorsModule` z modułu głównego, a `SignupService` zobaczy wyłącznie
podstawowe walidatory — bez żadnych innych zmian w kodzie.

## Kolejność {#order}

Providerzy są rejestrowani w kolejności odkrywania ich modułów, która wynika
z grafu `imports`. W obrębie modułu rejestracja przebiega zgodnie z kolejnością
w `providers`. Wynik jest deterministyczny, ale powiązany z kolejnością importów,
więc jeśli kolejność ma znaczenie (na przykład w łańcuchach middleware), określ ją jawnie:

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

## Opcjonalne puste tablice {#optional-empty-arrays}

Jeśli żaden provider nie jest zarejestrowany, rozwiązanie multi-tokenu zwraca
pustą tablicę — nie `undefined` i bez rzucania wyjątku. Oznacza to, że konsumenci
mogą pisać kod obsługujący przypadek braku kontrybutorów w naturalny sposób:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Łączenie trybu multi i single {#mixing-multi-and-single}

Token jest albo wielokrotny (multi), albo pojedynczy (single). Nie można
zarejestrować pod tym samym tokenem jednego providera bez `multi: true`,
a drugiego z `multi: true` — framework rzuci wyjątkiem na etapie rejestracji.

Jeśli potrzebujesz wzorca „pierwszy wygrywa”, użyj zwykłego pojedynczego tokenu
oraz `useExisting`, aby utworzyć alias do wybranej implementacji. Jeśli potrzebujesz
wzorca „wszystkie razem”, użyj trybu multi.

## Przykład z praktyki — wskaźniki kondycji {#a-real-example--health-indicators}

Moduł ekosystemowy `titan-health` wykorzystuje wielokrotne wstrzykiwanie, dzięki
czemu dowolny moduł może dodać własny wskaźnik bez modyfikowania konsumenta:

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

Dodanie `PaymentsModule` do modułu głównego dodaje wskaźnik do agregatora
kondycji. Usunięcie modułu usuwa wskaźnik. Żadne inne zmiany w kodzie nie są
potrzebne.

Dokładna nazwa i kształt tokenu należą do `titan-health`; pokazany wyżej wzorzec
to ogólny przepis na wielokrotne wstrzykiwanie.

## Antywzorce {#anti-patterns}

- **Pominięcie `multi: true`.** Bez tej flagi druga rejestracja nadpisuje
  pierwszą. Objaw: w tablicy pojawia się tylko jeden provider.
- **Mutowanie rozwiązanej tablicy.** Kontener nie wykonuje kopii defensywnej.
  Zmutowanie tablicy modyfikuje wynik zapisany w pamięci podręcznej. Traktuj
  rozwiązane tablice jako struktury tylko do odczytu.
- **Zachowanie zależne od kolejności bez jawnego porządkowania.** Jeśli Twój
  konsument zakłada określoną kolejność, zapisz ją bezpośrednio w samych
  providerach (pole `priority`, krok sortowania) — nie polegaj na przypadkowej
  kolejności importów.
