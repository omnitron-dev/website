---
sidebar_position: 4
id: "pl/utilities/eventemitter"
slug: "/pl/docs/utilities/eventemitter"
title: "Emiter zdarzeń"
description: "Asynchroniczny emiter zdarzeń ze wzorcami emisji równoległej, sekwencyjnej i redukcji."
locale: "pl"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Asynchroniczny emiter zdarzeń (własna implementacja — bez zależności
`eventemitter3`), działający w Node, Bun oraz w przeglądarce.
Rozszerza standardowy emiter synchroniczny o wzorce emisji równoległej,
sekwencyjnej i redukcji, a także dostarcza podklasę `EnhancedEventEmitter`
z obsługą symboli wieloznacznych, historią, metrykami i harmonogramowaniem.

Zweryfikowano względem `packages/eventemitter/src/`.

## Dlaczego nie zwykły emiter synchroniczny? {#why-not-just-a-plain-sync-emitter}

Wbudowany w Node `EventEmitter` wywołuje handlery **synchronicznie** w
kolejności rejestracji. Sprawdza się to źle w dwóch typowych przypadkach:

1. **Asynchroniczne handlery wymagające równoległego wykonania** —
   synchroniczna emisja nie używa `await`; promisy przemykają niezauważone
   przez `.emit()`.
2. **Asynchroniczne handlery zwracające wynik pochodny** — brakuje
   wbudowanego mechanizmu redukcji.

Ten pakiet rozwiązuje oba problemy. Standardowe API `on` / `once` /
`emit` / `off` zostaje zachowane, a asynchroniczne metody `emit*`
stanowią jego rozszerzenie.

## Szybki start {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Bazowy `EventEmitter` **nie** jest generyczny względem mapy zdarzeń i
> korzysta z luźnego typowania `(event, ...args)`. Aby uzyskać bezpieczne
> typowanie mapowanych zdarzeń (`emitTyped`), symbole wieloznaczne,
> historię i metryki, użyj klasy `EnhancedEventEmitter<TEventMap>`
> (opisanej poniżej).

## Cztery wzorce emisji {#four-emission-patterns}

| Metoda | Zachowanie | Przypadek użycia |
| ------ | ---------- | ---------------- |
| `emit(event, ...args)` | Synchroniczna, zwraca `boolean` | Wywołania typu „wyślij i zapomnij”, synchroniczne handlery |
| `emitParallel(event, ...args)` | Oczekuje na wszystkie handlery współbieżnie; zwraca tablicę wyników | Niezależne efekty uboczne (e-mail + log + analityka) |
| `emitSerial(event, ...args)` | Oczekuje na handlery kolejno, w porządku rejestracji; zwraca tablicę wyników | Potoki wrażliwe na kolejność |
| `emitReduce(event, ...args)` | Łączy handlery w łańcuch; każdy otrzymuje wartość zwróconą przez poprzedni | Budowanie wyniku krok po kroku przez middleware |
| `emitReduceRight(event, ...args)` | Jak `emitReduce`, ale w odwrotnej kolejności | Potoki prawostronnie łączne |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

Wartość początkowa (seed) to argument lub argumenty przekazane po nazwie
zdarzenia; każdy handler otrzymuje **wartość zwróconą** przez poprzedni
jako swój argument — w stylu middleware.

## Kontrola współbieżności {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Przydatne do ochrony przed przeciążeniem ograniczonych zasobów przez
lawinę równoległych handlerów (połączenia z bazą danych, zewnętrzne
API, zadania obciążające CPU).

## Zarządzanie subskrypcjami {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` zwraca funkcję `() => void` — co jest wygodniejsze i
czystsze niż `.off()` w funkcji czyszczącej hooka `useEffect` w Reactcie.

## Subskrypcje z symbolami wieloznacznymi {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (podklasa `EventEmitter`) dodaje obsługę
symboli wieloznacznych i przestrzeni nazw, a także historię, metryki
i harmonogramowanie. Jego konstruktor przyjmuje
`{ wildcard?, delimiter?, concurrency? }` — symbole wieloznaczne są
domyślnie włączone, chyba że ustawisz `wildcard: false`. Użyj `**`, aby
dopasowywać wzorce na wielu poziomach separatora.

## Historia {#history}

Historia jest wbudowana w `EnhancedEventEmitter` — włącz ją, a następnie
odpytuj lub odtwarzaj zdarzenia:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Domyślnie korzysta z `MemoryEventStorage` (ograniczonego bufora w
pamięci); możesz przekazać własny obiekt `storage` implementujący
interfejs `EventStorage`. Klasy `EventHistory` i `MemoryEventStorage`
są również eksportowane na wypadek, gdybyś chciał skonfigurować
historię ręcznie.

## Metryki {#metrics}

Metryki również są wbudowane w `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Liczba wywołań na zdarzenie, liczba błędów oraz opóźnienia (latency).
Bazowa klasa zbierająca metryki jest eksportowana jako `MetricsCollector`.

## Zaplanowane emisje {#scheduled-emissions}

Harmonogramowanie jest wbudowane w `EnhancedEventEmitter` za pomocą
metody `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` ma postać `{ delay?, at?, cron?, retry?, persistent? }`.
Eksportowana jest również samodzielna klasa `EventScheduler` z metodami
`schedule(event, data, options, emitFn)`, `cancel(id)` oraz `cancelAll()`.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

| Moduł | Zastosowanie |
| ----- | ------------ |
| `titan-events` | Podstawa dla `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Wewnętrzna szyna dla wpisów telemetrii (podklasa EventEmitter) |
| Demon Omnitron | Sygnalizacja między podsystemami |
| `titan-pm` | Zdarzenia cyklu życia procesów (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Zdarzenia rejestru węzłów |

## Kiedy używać tego pakietu zamiast `titan-events` {#when-to-use-this-vs-titan-events}

| Jeśli… | Użyj |
| ------ | ---- |
| Potrzebujesz emitera w ramach jednego procesu w pojedynczej klasie lub module | Bezpośrednio tego pakietu |
| Potrzebujesz modułu zintegrowanego z Titanem, z DI, walidacją schematów i trwałością | [`titan-events`](../titan/modules/events.mdx) |
| Potrzebujesz zdarzeń międzyprocesowych z gwarancją dostarczenia co najmniej raz | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ten pakiet jest **prymitywem**; `titan-events` to warstwa integracji
frameworkowej zbudowana wokół niego.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Pojedyncze synchroniczne `emit()` | < 1 μs (wyszukiwanie listenerów oparte na Map) |
| `emitParallel` z N asynchronicznymi handlerami | zdominowane przez najwolniejszy handler |
| `emitSerial` z N asynchronicznymi handlerami | suma wszystkich handlerów + narzut Promise |
| Dopasowanie symboli wieloznacznych | O(handlery) na emisję (przeszukiwanie liniowe) |
| Subskrypcja / anulowanie subskrypcji | O(1) |

## Zobacz też {#see-also}

- [titan-events](../titan/modules/events.mdx) — moduł Titana zbudowany na tym pakiecie
- [common](./common.md) — pokrewny pakiet narzędziowy (`pLimit` napędza mechanizm ograniczania współbieżności)
