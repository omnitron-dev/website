---
sidebar_position: 4
id: "pl/titan/resilience/timeout"
slug: "/pl/docs/titan/resilience/timeout"
title: "Limit czasu"
description: "Wywołania z ograniczeniem czasowym — każda zewnętrzna zależność wymaga terminu wykonania."
locale: "pl"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Limit czasu {#timeout}

Każde wywołanie zewnętrznej zależności powinno mieć określony limit czasu (timeout).
Wywołanie bez niego może zawiesić się na stałe, blokując slot żądania, połączenie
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
(zob. `utils/resilience.ts`). Po przekroczeniu limitu czasu `withTimeout` odrzuca obietnicę
z obiektem `Error`, którego `name` wynosi `'TimeoutError'` (użyj `isTimeoutError(e)`,
aby to sprawdzić).

Operacja bazowa **nie** jest automatycznie anulowana — zobacz
sekcję „Anulowanie” poniżej.

## `@Timeout` — dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` eksportuje interceptor metod `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Opakowuje ciało metody w limit czasu. Podobnie jak `withTimeout`, nie
anuluje operacji bazowej.

## Anulowanie {#cancellation}

Limit czasu, który nie anuluje operacji bazowej, jedynie
*ignoruje* wynik — operacja nadal działa w tle, zajmując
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

W przypadku bibliotek bez obsługi przerywania operacja wykonuje się
w tle aż do zakończenia. Twoja metoda i tak zwraca błąd przekroczenia limitu czasu.

## Dobór limitu czasu {#choosing-a-timeout}

Limit czasu powinien być dłuższy niż najgorsze oczekiwane prawidłowe opóźnienie
powiększone o margines:

| Operacja                                   | Rozsądny zakres   |
| ------------------------------------------ | ----------------- |
| Odczyt z pamięci podręcznej (cache)        | 100 ms            |
| RPC wewnątrz klastra                       | 1–5 s             |
| Zewnętrzne HTTP API                        | 5–30 s            |
| Długotrwałe zadanie upstream               | 60 s+             |

Zbyt krótki → fałszywe przekroczenia limitu czasu na prawidłowych, wolniejszych ścieżkach.
Zbyt długi → wyczerpanie zasobów, gdy zależność się zawiesi.

Najpierw zmierz; wybierz limit czasu na poziomie p99.9 × 2.

## Kaskadowe limity czasu {#cascading-timeouts}

Limit czasu dla łańcucha wywołań (Twoja usługa → A → B → C) to *minimum*
wzdłuż całego łańcucha. Jeśli wewnętrzna usługa C ma limit 30 s, a Twoja usługa
ma limit 10 s, użytkownik widzi błąd po 10 s, a C nadal działa
w tle.

Wzorzec: przekazuj terminy wykonania w dół łańcucha. Ustawiaj wewnętrzne limity czasu
krótsze niż zewnętrzne, zachowując pewien margines.

## Wykrywanie przekroczeń limitu czasu {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antywzorce {#anti-patterns}

- **Brak limitu czasu na wywołaniach wychodzących.** Najczęstszy błąd produkcyjny
  w systemach rozproszonych.
- **Ten sam limit czasu wszędzie.** Limit 30 s dla odczytu z cache jest
  bezcelowy; limit 5 s dla długiego przesyłania plików jest błędny. Dopasuj go
  do operacji.
- **Limit czasu bez anulowania.** Framework zwraca sterowanie, a operacja
  działa dalej. Zasoby się kumulują. Używaj sygnałów przerywania
  (abort signals).
- **Przechwytywanie `TimeoutError` i kontynuowanie pracy.** Operacja, której limit czasu minął,
  może nadal zakończyć się w tle. Przechwycenie błędu może powodować
  zduplikowane efekty uboczne, gdy wykonają się obie ścieżki.

→ Powrót do [Przegląd odporności](./overview.md).
