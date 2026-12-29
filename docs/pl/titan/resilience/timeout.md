---
sidebar_position: 4
id: "pl/titan/resilience/timeout"
slug: "/pl/docs/titan/resilience/timeout"
title: "Limit czasu"
description: "Wywołania ograniczone czasowo — każda zewnętrzna zależność wymaga limitu czasu."
locale: "pl"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Limit czasu {#timeout}

Każde wywołanie zewnętrznej zależności powinno mieć określony limit czasu. Wywołanie bez niego może zawisnąć na zawsze, blokując slot żądania, połączenie lub wątek roboczy.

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

`TimeoutOptions` ma postać `{ timeout: number; errorMessage?: string }` (zobacz `utils/resilience.ts`; użyj `createTimeoutError(message)`, aby ręcznie utworzyć pasujący błąd przekroczenia czasu). Po przekroczeniu limitu czasu `withTimeout` odrzuca obietnicę z obiektem `Error`, którego `name` ma wartość `'TimeoutError'` (sprawdź za pomocą `e instanceof Error && isTimeoutError(e)`). Wewnętrzny timer limitu czasu jest czyszczony natychmiast, gdy wejściowa obietnica zostanie rozwiązana lub odrzucona, więc szybkie wywołania nie pozostawiają aktywnych timerów.

Operacja bazowa **nie** jest automatycznie anulowana — zobacz sekcję „Anulowanie” poniżej.

## `@Timeout` — dekorator {#timeout--the-decorator}

Pakiet `@omnitron-dev/titan/decorators` eksportuje interceptor metody `Timeout` (domyślnie `ms: 5_000`, rzucający po wygaśnięciu klasę `TimeoutError` z `@omnitron-dev/titan/decorators`):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Otacza ciało metody limitem czasu. Podobnie jak `withTimeout`, nie anuluje operacji bazowej.

## Anulowanie {#cancellation}

Limit czasu, który nie anuluje operacji bazowej, jedynie *ignoruje* jej wynik — operacja nadal działa i zajmuje zasoby. Aby umożliwić kooperacyjne anulowanie, przekaż `AbortSignal`:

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

W przypadku bibliotek bez obsługi przerywania operacja wykonuje się w tle do samego końca. Twoja metoda i tak zwraca błąd przekroczenia limitu czasu.

## Dobór limitu czasu {#choosing-a-timeout}

Limit czasu powinien być dłuższy niż najgorsze akceptowalne opóźnienie, jakiego oczekujesz, powiększone o margines:

| Operacja                                   | Rozsądny zakres   |
| ------------------------------------------ | ----------------- |
| Odczyt z pamięci podręcznej (cache)        | 100 ms            |
| RPC w ramach klastra                       | 1–5 s             |
| Zewnętrzne API HTTP                        | 5–30 s            |
| Długotrwałe żądanie do upstreamu           | 60 s+             |

Zbyt krótki → fałszywe przekroczenia czasu na prawidłowych, wolniejszych ścieżkach.
Zbyt długi → wyczerpanie zasobów, gdy zależność się zawiesi.

Najpierw zmierz; ustaw limit czasu na poziomie p99.9 × 2.

## Kaskadowe limity czasu {#cascading-timeouts}

Limit czasu w łańcuchu wywołań (Twój serwis → A → B → C) odpowiada *minimum* wzdłuż całego łańcucha. Jeśli wewnętrzny serwis C ma limit 30 s, a Twój serwis ma limit 10 s, użytkownik zobaczy błąd po 10 s, podczas gdy C nadal będzie działać w tle.

Wzorzec: przekazuj terminy wykonania w dół łańcucha. Ustawiaj wewnętrzne limity czasu krótsze niż zewnętrzne, z zachowaniem pewnego marginesu.

## Wykrywanie przekroczeń limitu czasu {#detecting-timeouts}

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

- **Brak limitu czasu na wywołaniach wychodzących.** Najczęstszy błąd produkcyjny w systemach rozproszonych.
- **Ten sam limit czasu wszędzie.** Limit 30 s dla odczytu z cache jest bezcelowy; limit 5 s dla długiego przesyłania plików jest błędny. Dopasuj limit do rodzaju operacji.
- **Limit czasu bez anulowania.** Framework zwraca odpowiedź, a operacja nadal działa. Zasoby się kumulują. Używaj sygnałów przerwania.
- **Przechwytywanie `TimeoutError` i kontynuowanie działania.** Operacja, która przekroczyła limit czasu, może nadal zakończyć się w tle. Przechwycenie błędu może prowadzić do zduplikowanych efektów ubocznych, gdy wykonają się obie ścieżki.

→ Powrót do [przeglądu odporności](./overview.md).
