---
sidebar_position: 4
id: "pl/titan/resilience/timeout"
slug: "/pl/docs/titan/resilience/timeout"
title: "Limit czasu"
description: "Ograniczone czasowo wywołania — każda zewnętrzna zależność wymaga limitu czasu."
locale: "pl"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Limit czasu {#timeout}

Każde wywołanie zewnętrznej zależności powinno mieć określony limit czasu.
Wywołanie bez niego może zawisnąć na zawsze, blokując slot żądania,
połączenie lub wątek roboczy.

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
(zobacz `utils/resilience.ts`). Po przekroczeniu limitu czasu `withTimeout`
odrzuca obietnicę z obiektem `Error`, którego `name` ma wartość `'TimeoutError'`
(do sprawdzenia użyj `isTimeoutError(e)`). Wewnętrzny timer jest czyszczony
natychmiast po rozwiązaniu lub odrzuceniu wejściowej obietnicy, dzięki czemu
szybkie wywołania nie pozostawiają aktywnych timerów.

Właściwa operacja **nie** jest automatycznie anulowana — zobacz
sekcję „Anulowanie” poniżej.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` eksportuje interceptor metody `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Opakowuje ciało metody w limit czasu. Podobnie jak `withTimeout`, nie
anuluje samej operacji.

## Anulowanie {#cancellation}

Limit czasu, który nie anuluje wykonywanej operacji, jedynie *ignoruje*
jej wynik — operacja nadal działa i zajmuje zasoby. Aby umożliwić
kooperatywne anulowanie, przekaż `AbortSignal`:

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

W przypadku bibliotek bez obsługi przerywania operacja wykonuje się w tle
aż do zakończenia. Twoja metoda i tak zwraca błąd przekroczenia czasu.

## Dobór limitu czasu {#choosing-a-timeout}

Limit czasu powinien być dłuższy niż najgorsze akceptowalne opóźnienie,
jakiego się spodziewasz, powiększone o zapas:

| Operacja                       | Rozsądny zakres   |
| ------------------------------ | ----------------- |
| Odczyt z pamięci podręcznej    | 100 ms            |
| RPC wewnątrz klastra           | 1–5 s             |
| Zewnętrzne HTTP API            | 5–30 s            |
| Długotrwałe wywołanie upstream | 60 s+             |

Zbyt krótki → fałszywe błędy przekroczenia czasu na poprawnych, wolniejszych ścieżkach.
Zbyt długi → wyczerpanie zasobów, gdy zależność się zawiesi.

Najpierw zmierz; ustaw limit czasu na poziomie p99.9 × 2.

## Kaskadowe limity czasu {#cascading-timeouts}

Limit czasu w łańcuchu wywołań (Twoja usługa → A → B → C) to *minimum*
wzdłuż całego łańcucha. Jeśli wewnętrzna usługa C ma limit 30 s, a Twoja
usługa ma limit 10 s, użytkownik zobaczy błąd po 10 s, podczas gdy C
nadal będzie działać w tle.

Wzorzec: przekazuj terminy wykonania w dół łańcucha. Ustawiaj wewnętrzne
limity czasu jako krótsze niż zewnętrzne, zachowując pewien margines.

## Wykrywanie przekroczeń czasu {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antywzorce {#anti-patterns}

- **Brak limitu czasu dla wywołań wychodzących.** Najczęstszy błąd
  produkcyjny w systemach rozproszonych.
- **Ten sam limit czasu wszędzie.** Limit 30 s przy odczycie z pamięci
  podręcznej nie ma sensu; limit 5 s przy długim przesyłaniu danych jest
  błędny. Dopasuj limit do operacji.
- **Limit czasu bez anulowania.** Framework zwraca błąd, a operacja nadal
  działa. Zasoby się kumulują. Używaj sygnałów abort.
- **Przechwytywanie `TimeoutError` i kontynuowanie pracy.** Operacja,
  która przekroczyła czas, nadal może zakończyć się w tle. Przechwycenie
  błędu może doprowadzić do zduplikowanych efektów ubocznych, gdy zadziałają
  obie ścieżki.

→ Powrót do [Przeglądu odporności](./overview.md).
