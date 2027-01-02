---
sidebar_position: 5
id: "pl/titan/di/multi-injection"
slug: "/pl/docs/titan/di/multi-injection"
title: "Wstrzykiwanie wielokrotne"
description: "Jeden token, wielu dostawców — kanoniczny wzorzec dla wtyczek, walidatorów i łańcuchów middleware."
locale: "pl"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Wstrzykiwanie wielokrotne {#multi-injection}

Wstrzykiwanie wielokrotne (multi-injection) to jeden token powiązany z wieloma dostawcami. Rozwiązanie tokenu zwraca tablicę wszystkich z nich. Jest to fundament każdego wzorca wtyczek lub rejestru w Titan.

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

(Właściwość `useExisting` jest również akceptowana w czasie wykonywania poprzez `defineExisting` / `@Module`, natomiast typ `ProviderWithToken` określa właściwość aliasu jako `useToken`.)

Konsument wstrzykuje tablicę za pomocą dekoratora `@InjectAll` (lub `@InjectMany`) z `@omnitron-dev/titan/decorators` — **nie** `@Inject`, który rozwiązuje wyłącznie pierwszego dostawcę:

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

Tablica zawiera wszystkich dostawców zarejestrowanych dla tokenu `VALIDATORS` w kolejności ich rejestracji. Nietranzytywne rejestracje wielu dostawców otrzymują prywatne klucze pamięci podręcznej `Symbol`, dzięki czemu wielu dostawców przypisanych do tego samego tokenu (lub pochodzących z kontenerów nadrzędnych) nigdy nie koliduje w `instances` ani `scopedInstances`; metody `resolveAll` i `resolveMany` przekazują kontenerom potomnym własność dziedziczonych zasobów scoped/żądania, pozostawiając singletony w kontenerze rejestrującym. Nowe walidatory w nowych modułach dołączają bez konieczności wprowadzania zmian w konsumencie.

> **Używaj `@InjectAll` / `resolveAll` — nie `@Inject` / `resolve`:**
> Dekoratory `@InjectAll(token)` i `@InjectMany(token)` są eksportowane z
> `@omnitron-dev/titan/decorators` (nie z głównego punktu wejścia `@omnitron-dev/titan`).
> Programowo wywołuj `container.resolveAll(VALIDATORS)` — zwykłe
> `container.resolve(VALIDATORS)` rozwiązuje **tylko pierwszego** zarejestrowanego
> dostawcę. Podczas rejestracji programowej dla tokenu niebędącego tokenem wielokrotnym przekaż
> `{ multi: true }` jako trzeci argument do `container.register(token, provider, { multi: true })`
> (lub utwórz token za pomocą `createMultiToken<T>(name)`).

## Dlaczego to ma znaczenie {#why-this-matters}

Alternatywa — rejestr utrzymywany przez konsumenta — sprzęga konsumenta
z dostawcami rozszerzeń. Dodanie nowego walidatora oznacza edycję konsumenta.
Przy wstrzykiwaniu wielokrotnym konsument zależy od tokenu; dostawcy rozszerzeń
zależą od tokenu. Te dwie strony nigdy się ze sobą nie stykają.

Ten wzorzec pasuje do punktów rozszerzeń należących do aplikacji, w których
wiele modułów funkcjonalnych dostarcza implementacje bez edytowania
usługi konsumującej:

- **Walidatory danych wejściowych/domenowych** — moduły funkcjonalne rejestrują reguły,
  a usługa aplikacyjna uruchamia je wszystkie.
- **Hooki wtyczek lub ujścia audytu** — moduły dostarczają obserwatorów,
  a dyspozytor rozsyła zdarzenia wszystkim zgłoszonym procedurom obsługi.
- **Formatery raportów/eksportu** — moduły dostarczają formatery
  indeksowane formatem wyjściowym, a eksporter zbiera je za pomocą `@InjectAll`.

(Wbudowane podsystemy Titan, takie jak `titan-health`, middleware Netron RPC
oraz procedury obsługi zdarzeń, korzystają z jawnych opcji modułów lub
API dekoratorów/rejestru zamiast tokenów wielokrotnych DI.)

## Międzymodułowe tokeny wielokrotne {#cross-module-multi-tokens}

Tokeny wielokrotne łączą się między modułami. Jeśli moduł A rejestruje dwóch
dostawców, a moduł B rejestruje jednego, konsument importujący oba moduły
otrzyma wszystkich trzech:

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

Akumulacja jest wynikiem kompozycji `imports` w czasie wykonywania. Usuń
`ExtraValidatorsModule` z modułu głównego, a `SignupService` zobaczy tylko
podstawowe walidatory — bez żadnych innych zmian w kodzie.

## Kolejność {#order}

Dostawcy są rejestrowani w kolejności odkrywania ich modułów, która
wynika z grafu `imports`. W ramach jednego modułu rejestracja następuje
zgodnie z kolejnością w `providers`. Wynik jest deterministyczny, ale powiązany
z kolejnością importów, więc jeśli kolejność ma znaczenie (na przykład w łańcuchach middleware),
określ ją jawnie:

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

Gdy dla `VALIDATORS` nie jest zarejestrowany żaden dostawca, wywołanie `container.resolveAll(VALIDATORS)`
zwraca pustą tablicę `[]` (natomiast `container.resolve(VALIDATORS)` rzuca wyjątek
`DependencyNotFoundError`). Zawsze używaj `resolveAll` / `@InjectAll`, aby przypadek
braku zarejestrowanych implementacji działał czysto:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mieszanie trybu wielokrotnego i pojedynczego {#mixing-multi-and-single}

Zarejestrowanie dostawcy z opcją `multi: true` dla tokenu, który ma już pojedynczą
rejestrację, przekształca rejestrację tego tokenu w listę dostawców wielokrotnych
zawierającą zarówno pierwotnego dostawcę, jak i nowego (nie rzuca wyjątku).
Zarejestrowanie *drugiego* pojedynczego dostawcy bez `multi: true` (i bez
`{ override: true }`) rzuca wyjątek `DuplicateRegistrationError`. Utrzymuj każdy token
konsekwentnie jako pojedynczy albo wielokrotny (`createMultiToken<T>`), aby uniknąć niejednoznaczności.

## Praktyczny przykład — rejestr wtyczek aplikacyjnych / audytu {#a-real-example--health-indicators}

Załóżmy, że Twoja aplikacja pozwala niezależnym modułom domenowym dostarczać
wtyczki ujść audytu lub eksportu bez modyfikowania centralnej usługi
(uwaga: `titan-health` rejestruje wskaźniki jawnie poprzez
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`
lub `healthService.registerIndicator(...)`, a nie przez token wielokrotny DI):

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

Dodanie `BillingAuditModule` do modułu głównego dostarcza
`BillingAuditSink` do każdej usługi wstrzykującej `@InjectAll(AUDIT_SINKS)`.
Usunięcie modułu usuwa to ujście bez zmian w konsumencie.

## Antywzorce {#anti-patterns}

- **Pominięcie `multi: true`.** Bez `multi: true` (lub `createMultiToken`
  z jawnym `{ multi: true }` w `container.register`), druga
  rejestracja rzuca wyjątek `DuplicateRegistrationError`, chyba że przekazano `{ override: true }`.
- **Używanie `@Inject` / `container.resolve` dla tokenu wielokrotnego.** Oba rozwiązania zwracają tylko
  pierwszego dostawcę (a `resolve` rzuca wyjątek, gdy lista jest pusta); zawsze używaj
  `@InjectAll` (z `@omnitron-dev/titan/decorators`) oraz `container.resolveAll`.
- **Zachowanie zależne od kolejności bez jawnego określenia kolejności.** `resolveAll` zwraca
  za każdym razem nową tablicę, uporządkowaną według rejestracji. Jeśli Twój konsument zakłada
  określoną kolejność, zapisz tę kolejność w samych dostawcach (pole `priority`,
  krok sortowania) — nie polegaj na przypadkowej kolejności importów.
