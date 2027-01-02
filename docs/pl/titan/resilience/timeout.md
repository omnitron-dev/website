---
sidebar_position: 4
id: "pl/titan/resilience/timeout"
slug: "/pl/docs/titan/resilience/timeout"
title: "Limit czasu (Timeout)"
description: "Wywołania ograniczone czasowo — każda zależność zewnętrzna wymaga terminu wykonania."
locale: "pl"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Limit czasu (Timeout) {#timeout}

Każde wywołanie zależności zewnętrznej powinno mieć określony limit czasu. Wywołanie
bez limitu może zawiesić się bezterminowo, blokując slot żądania, połączenie
lub wątek roboczy.

## `withTimeout()` — funkcja {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` ma postać `{ timeout: number; errorMessage?: string }`
(zobacz `utils/resilience.ts`; użyj `createTimeoutError(operation, timeoutMs)`, aby
ręcznie utworzyć pasujący błąd przekroczenia czasu). Po przekroczeniu limitu `withTimeout` odrzuca obietnicę z
obiektem `Error`, którego `name` ma wartość `'TimeoutError'` (sprawdzaj przez `e instanceof Error && isTimeoutError(e)`).
Wewnętrzny timer terminu wykonania jest czyszczony natychmiast po spełnieniu lub
odrzuceniu wejściowej obietnicy, dzięki czemu szybkie wywołania nie pozostawiają aktywnych timerów.

Bazowa operacja **nie** jest automatycznie anulowana — zobacz
sekcję „Anulowanie” poniżej.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` eksportuje interceptor metod `Timeout`
(domyślnie `ms: 5_000`, rzucający po wygaśnięciu klasę `TimeoutError` z
`@omnitron-dev/titan/decorators`):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Opakowuje ciało metody limitem czasu. Podobnie jak `withTimeout`, nie
anuluje bazowej operacji.

## Anulowanie {#cancellation}

Limit czasu, który nie anuluje bazowej operacji, jedynie
*ignoruje* wynik — operacja nadal działa, zajmując
zasoby. Aby umożliwić kooperatywne anulowanie, przekaż `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

W przypadku bibliotek bez wsparcia dla przerywania operacja wykonuje się
w tle do końca. Mimo to metoda zwraca błąd przekroczenia czasu.

## Dobór limitu czasu {#choosing-a-timeout}

Limit czasu powinien być dłuższy niż największe oczekiwane prawidłowe opóźnienie
powiększone o zapas:

| Operacja                                   | Rozsądny zakres   |
| ------------------------------------------ | ----------------- |
| Odczyt z pamięci podręcznej (cache)        | 100 ms            |
| Wewnątrzklastrowe RPC                      | 1–5 s             |
| Zewnętrzne API HTTP                        | 5–30 s            |
| Długotrwała usługa nadrzędna (upstream)    | 60 s+             |

Zbyt krótki → fałszywe błędy przekroczenia czasu na prawidłowych, wolniejszych ścieżkach.
Zbyt długi → wyczerpanie zasobów, gdy zależność się zawiesi.

Najpierw zmierz; dobierz limit czasu na poziomie p99.9 × 2.

## Kaskadowe limity czasu {#cascading-timeouts}

Limit czasu w łańcuchu wywołań (Twoja usługa → A → B → C) to *minimum*
wzdłuż całego łańcucha. Jeśli wewnętrzna usługa C ma limit 30 s, a Twoja usługa
ma limit 10 s, użytkownik zobaczy timeout po 10 s, a C będzie nadal działać
w tle.

Wzorzec: przekazuj terminy wykonania w dół łańcucha. Ustawiaj wewnętrzne limity czasu jako krótsze od
zewnętrznych o określony margines.

## Wykrywanie przekroczeń czasu {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antywzorce {#anti-patterns}

- **Brak limitu czasu dla wywołań wychodzących.** Najczęstszy błąd produkcyjny
  w systemach rozproszonych.
- **Ten sam limit czasu wszędzie.** Limit 30 s dla odczytu z cache jest
  bezcelowy; limit 5 s dla długiego przesyłania plików jest błędny. Dopasuj limit do
  konkretnej operacji.
- **Limit czasu bez anulowania.** Framework zwraca sterowanie; operacja
  nadal trwa. Zasoby się kumulują. Używaj sygnałów przerwania (`AbortSignal`).
- **Przechwytywanie `TimeoutError` i kontynuowanie pracy.** Operacja po przekroczeniu czasu
  nadal może zakończyć się w tle. Przechwycenie błędu może prowadzić do
  zduplikowanych efektów ubocznych, gdy wykonają się obie ścieżki.

→ Powrót do [Przeglądu odporności](./overview.md).
