---
sidebar_position: 4
id: "pl/utilities/eventemitter"
slug: "/pl/docs/utilities/eventemitter"
title: "Emiter zdarzeń"
description: "Asynchroniczny emiter zdarzeń ze wzorcami emisji równoległej, sekwencyjnej i redukującej."
locale: "pl"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Emiter zdarzeń zaprojektowany z myślą o asynchroniczności (własna implementacja — bez zależności `eventemitter3`), działający w Node, Bun oraz w przeglądarce. Dodaje wzorce emisji równoległej, sekwencyjnej i redukującej ponad standardowym synchronicznym emiterem, a także podklasę `EnhancedEventEmitter` z obsługą masek wieloznacznych, historii, metryk oraz harmonogramowania.

Zweryfikowano na podstawie `packages/eventemitter/src/`.

## Dlaczego nie zwykły synchroniczny emiter? {#why-not-just-a-plain-sync-emitter}

Wbudowany w Node `EventEmitter` wywołuje procedury obsługi (handlery) **synchronicznie** w kolejności ich rejestracji. Jest to niewystarczające w dwóch typowych przypadkach:

1. **Asynchroniczne handlery wymagające uruchomienia równoległego** — synchroniczna emisja nie czeka na zakończenie; promisy wymykają się z `.emit()`.
2. **Asynchroniczne handlery zwracające wynik pochodny** — brak wbudowanego mechanizmu redukcji.

Ten pakiet rozwiązuje oba te problemy. Standardowe API `on` / `once` / `emit` / `off` zostało zachowane, a asynchroniczne metody `emit*` stanowią jego rozszerzenie.

## Szybki start {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Bazowy `EventEmitter` **nie** jest typem generycznym sparametryzowanym mapą zdarzeń i używa luźnego typowania `(event, ...args)`. Aby korzystać z bezpiecznych typowo mapowanych zdarzeń (`emitTyped`), masek wieloznacznych, historii i metryk, użyj `EnhancedEventEmitter<TEventMap>` (poniżej).

## Cztery wzorce emisji {#four-emission-patterns}

| Metoda | Zachowanie | Zastosowanie |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Synchroniczna, zwraca `boolean` | Wywołania typu fire-and-forget, synchroniczne handlery |
| `emitParallel(event, ...args)` | Oczekuje na wszystkie handlery współbieżnie; rozwiązuje się do tablicy wyników | Niezależne efekty uboczne (e-mail + log + analityka) |
| `emitSerial(event, ...args)` | Oczekuje na handlery kolejno w porządku rejestracji; rozwiązuje się do tablicy wyników | Potoki przetwarzania wrażliwe na kolejność |
| `emitReduce(event, ...args)` | Łączy handlery w łańcuch; każdy otrzymuje wartość zwróconą przez poprzedni | Budowanie wyniku poprzez kolejne warstwy middleware |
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

Wartością początkową (seed) jest argument lub argumenty przekazane po nazwie zdarzenia; każdy handler otrzymuje jako swój argument **wartość zwróconą** przez poprzedni handler — w stylu middleware.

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

Przydaje się to do uniknięcia lawinowego uruchamiania handlerów obciążających ograniczone zasoby (połączenia z bazą danych, zewnętrzne API, zadania intensywnie wykorzystujące CPU).

## Zarządzanie subskrypcjami {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` zwraca funkcję `() => void` — rozwiązanie znacznie czystsze niż `.off()` w funkcji czyszczącej hooka `useEffect` w Reactcie.

## Subskrypcje z maskami wieloznacznymi {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (podklasa `EventEmitter`) dodaje obsługę masek wieloznacznych i przestrzeni nazw, mapy typowane (`onTyped`, `emitTyped`), rozszerzone handlery (`onEnhanced`, `subscribeEnhanced`), dostarczanie z potwierdzeniem (`emitAcknowledged`, akceptujące statyczne `DeliverySubscriptions` albo leniwego dostawcę `() => DeliverySubscriptions` wywoływanego raz po zakończeniu interceptorów `before` i wiążącego swój protokół dostarczania z klasą nadrzędną za pomocą `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), grupowanie (`subscribeBatch`), interceptory (`addInterceptor`), `throttle`/`debounce`, `dispose()`, a także historię, metryki i harmonogramowanie. Jego konstruktor przyjmuje `{ wildcard?, delimiter?, concurrency? }` — maski wieloznaczne są domyślnie włączone, chyba że podano `wildcard: false`. Użyj `**`, aby dopasowywać wzorce na wielu poziomach separatorów.

> **Ważne:** Wywołanie zwykłego `.emit(event, ...args)` na `EnhancedEventEmitter` sprawdza wyłącznie throttle/debounce i przekazuje wywołanie bezpośrednio do `super.emit()` — **nigdy** nie uruchamia nasłuchiwaczy z maskami wieloznacznymi, nie dołącza `metadata` ani nie rejestruje historii/metryk. Aby korzystać z tych funkcji, użyj `emitEnhanced()`, `emitTyped()` lub `emitAcknowledged()`. Zwróć też uwagę, że `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` ma inną sygnaturę argumentów niż bazowy `EventEmitter.emitReduce(event, ...args)`.

## Historia {#history}

Historia jest wbudowana w `EnhancedEventEmitter` — wystarczy ją włączyć, aby następnie odpytywać lub odtwarzać zdarzenia:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Domyślnie wykorzystuje `MemoryEventStorage` (bufor o ograniczonym rozmiarze); możesz też przekazać własny obiekt `storage` implementujący interfejs `EventStorage`. Klasy `EventHistory` i `MemoryEventStorage` są również eksportowane na wypadek potrzeby ręcznego podłączenia historii.

## Metryki {#metrics}

Metryki są w ten sam sposób wbudowane w `EnhancedEventEmitter`:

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

Liczniki zdarzeń, liczba błędów oraz opóźnienia dla poszczególnych zdarzeń. Bazowa klasa kolektora jest eksportowana jako `MetricsCollector`.

## Planowane emisje {#scheduled-emissions}

Planowanie emisji jest wbudowane w `EnhancedEventEmitter` poprzez metodę `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` obsługuje `{ delay?, at?, cron?, retry? }`. Wszystkie zaplanowane emisje istnieją wyłącznie w pamięci i są tracone przy restarcie procesu (opcjonalne pole `persistent` widnieje jedynie w interfejsie TypeScript i **nie jest zaimplementowane**). Eksportowana jest również samodzielna klasa `EventScheduler` z metodami `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

| Moduł | Zastosowanie |
| ------ | -------- |
| `titan-events` | Podstawa serwisów `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Wewnętrzna szyna dla wpisów telemetrycznych (podklasa EventEmitter) |
| Demon Omnitron | Sygnalizacja między podsystemami |
| `titan-pm` | Zdarzenia cyklu życia procesów (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Zdarzenia rejestru węzłów |

## Kiedy używać tego pakietu zamiast `titan-events` {#when-to-use-this-vs-titan-events}

| Jeśli… | Użyj |
| ------- | --- |
| Potrzebujesz emitera w obrębie jednego procesu (w pojedynczej klasie lub module) | Bezpośrednio tego pakietu |
| Potrzebujesz modułu zintegrowanego z Titanem, z DI, walidacją schematów i trwałością | [`titan-events`](../titan/modules/events.mdx) |
| Potrzebujesz zdarzeń międzyprocesowych z gwarancją dostarczania co najmniej raz (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ten pakiet jest **prymitywem**, natomiast `titan-events` stanowi wokół niego integrację z frameworkiem.

## Wydajność {#performance}

| Operacja | Czas |
| -- | ---- |
| Pojedyncze synchroniczne `emit()` | < 1 μs (wyszukiwanie nasłuchiwaczy oparte na Map) |
| `emitParallel` z N asynchronicznymi handlerami | zdominowane przez najwolniejszy handler |
| `emitSerial` z N asynchronicznymi handlerami | suma czasów wszystkich handlerów + narzut Promise |
| Dopasowanie maski wieloznacznej | O(handlery) na emisję (przeszukiwanie liniowe) |
| Subskrypcja / anulowanie subskrypcji | O(1) |

## Zobacz też {#see-also}

- [titan-events](../titan/modules/events.mdx) — moduł Titana zbudowany na podstawie tego pakietu
- [common](./common.md) — pokrewny pakiet narzędziowy (`pLimit` zasila ogranicznik współbieżności)
