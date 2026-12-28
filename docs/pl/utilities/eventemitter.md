---
sidebar_position: 4
id: "pl/utilities/eventemitter"
slug: "/pl/docs/utilities/eventemitter"
title: "Emiter zdarzeń"
description: "Asynchroniczny emiter zdarzeń z wzorcami emisji równoległej, sekwencyjnej i redukującej."
locale: "pl"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Emiter zdarzeń zaprojektowany z myślą o asynchroniczności (własna implementacja — bez zależności od `eventemitter3`), działający w środowiskach Node, Bun i w przeglądarce. Dodaje wzorce emisji równoległej, sekwencyjnej i redukującej do standardowego emitera synchronicznego, a także podklasę `EnhancedEventEmitter` obsługującą symbole wieloznaczne, historię, metryki i harmonogramowanie.

Zweryfikowano względem `packages/eventemitter/src/`.

## Dlaczego nie zwykły synchroniczny emiter? {#why-not-just-a-plain-sync-emitter}

Wbudowany w Node `EventEmitter` wywołuje handlery **synchronicznie** w kolejności rejestracji. Nie sprawdza się to w dwóch typowych przypadkach:

1. **Asynchroniczne handlery, które muszą działać równolegle** — synchroniczne wywołanie `emit` nie oczekuje na zakończenie; promisy przechodzą przez `.emit()` bez kontroli.
2. **Asynchroniczne handlery zwracające wynik pochodny** — brakuje wbudowanego mechanizmu redukcji.

Ten pakiet rozwiązuje oba problemy. Standardowe API `on` / `once` / `emit` / `off` zostało zachowane, a asynchroniczne metody `emit*` są rozszerzeniem.

## Szybki start {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Bazowy `EventEmitter` **nie** jest parametryzowany mapą zdarzeń i używa luźnego typowania `(event, ...args)`. Aby uzyskać bezpieczne typowanie zdarzeń z mapy (`emitTyped`), symbole wieloznaczne, historię i metryki, użyj `EnhancedEventEmitter<TEventMap>` (poniżej).

## Cztery wzorce emisji {#four-emission-patterns}

| Metoda | Zachowanie | Przypadek użycia |
| ------ | ---------- | ---------------- |
| `emit(event, ...args)` | Synchroniczne, zwraca `boolean` | Wywołania typu fire-and-forget, synchroniczne handlery |
| `emitParallel(event, ...args)` | Oczekuje na wszystkie handlery współbieżnie; zwraca tablicę wyników | Niezależne efekty uboczne (e-mail + logi + analityka) |
| `emitSerial(event, ...args)` | Oczekuje na handlery jeden po drugim w kolejności rejestracji; zwraca tablicę wyników | Potoki wrażliwe na kolejność wykonania |
| `emitReduce(event, ...args)` | Łączy handlery w łańcuch; każdy otrzymuje wynik poprzedniego | Budowanie wyniku przez warstwy middleware |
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

Wartością początkową jest argument (lub argumenty) przekazany po nazwie zdarzenia; każdy handler otrzymuje jako argument **wartość zwróconą** przez poprzedni handler — w stylu middleware.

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

Przydatne, aby zapobiec przeciążeniu zasobów o ograniczonej przepustowości (połączenia z bazą danych, zewnętrzne API, zadania obciążające CPU) przez lawinowo uruchamiane handlery.

## Zarządzanie subskrypcjami {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` zwraca funkcję `() => void` — co jest wygodniejsze i czytelniejsze niż `.off()` podczas czyszczenia w React `useEffect`.

## Subskrypcje z symbolami wieloznacznymi {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (podklasa `EventEmitter`) dodaje obsługę symboli wieloznacznych i przestrzeni nazw, typowane mapy zdarzeń (`onTyped`, `emitTyped`), rozszerzone handlery (`onEnhanced`, `subscribeEnhanced`), dostarczanie z potwierdzeniem (`emitAcknowledged`), przetwarzanie wsadowe (`subscribeBatch`), interceptory (`addInterceptor`), `throttle`/`debounce`, `dispose()`, a także historię, metryki i harmonogramowanie. Jego konstruktor przyjmuje `{ wildcard?, delimiter?, concurrency? }` — symbole wieloznaczne są włączone, chyba że ustawiono `wildcard: false`. Użyj `**`, aby dopasować wzorzec na wielu poziomach separatora.

> **Ważne:** Wywołanie zwykłego `.emit(event, ...args)` na `EnhancedEventEmitter` sprawdza jedynie `throttle`/`debounce` i przekazuje wywołanie bezpośrednio do `super.emit()` — **nigdy** nie wywołuje listenerów z symbolami wieloznacznymi, nie dołącza `metadata` ani nie zapisuje historii czy metryk. Aby skorzystać z tych funkcji, użyj `emitEnhanced()`, `emitTyped()` lub `emitAcknowledged()`. Zwróć też uwagę, że `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` ma inną sygnaturę argumentów niż bazowe `EventEmitter.emitReduce(event, ...args)`.

## Historia {#history}

Historia jest wbudowana w `EnhancedEventEmitter` — włącz ją, a następnie odpytuj lub odtwarzaj zdarzenia:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Domyślnie wykorzystuje `MemoryEventStorage` (bufor o ograniczonym rozmiarze); możesz przekazać własny obiekt `storage` implementujący interfejs `EventStorage`. Klasy `EventHistory` i `MemoryEventStorage` są również eksportowane, jeśli chcesz skonfigurować historię ręcznie.

## Metryki {#metrics}

Metryki są również wbudowane w `EnhancedEventEmitter`:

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

Liczba zdarzeń dla każdego typu, liczba błędów oraz opóźnienia. Klasa kolektora działająca pod spodem jest eksportowana jako `MetricsCollector`.

## Zaplanowane emisje {#scheduled-emissions}

Harmonogramowanie jest wbudowane w `EnhancedEventEmitter` poprzez metodę `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` obsługuje `{ delay?, at?, cron?, retry? }`. Wszystkie zaplanowane emisje są przechowywane wyłącznie w pamięci i przepadają po restarcie procesu (opcjonalne pole `persistent` istnieje tylko w interfejsie TypeScript i **nie jest zaimplementowane**). Eksportowana jest także samodzielna klasa `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Zastosowanie w stosie {#where-its-used-in-the-stack}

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
| Potrzebujesz emitera w ramach jednego procesu w pojedynczej klasie / module | Bezpośrednio tego pakietu |
| Potrzebujesz modułu zintegrowanego z Titan, z DI, walidacją schematów i trwałością | [`titan-events`](../titan/modules/events.mdx) |
| Potrzebujesz zdarzeń międzyprocesowych z gwarancją dostarczenia co najmniej raz | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ten pakiet stanowi **prymityw**; `titan-events` to warstwa integracji frameworka zbudowana wokół niego.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Pojedyncze synchroniczne `emit()` | < 1 μs (wyszukiwanie listenerów oparte na Map) |
| `emitParallel` z N asynchronicznymi handlerami | zdominowane przez najwolniejszy handler |
| `emitSerial` z N asynchronicznymi handlerami | suma wszystkich handlerów + narzut Promise |
| Dopasowanie symboli wieloznacznych | O(handlery) na emisję (przeszukiwanie liniowe) |
| Subskrypcja / wypisanie | O(1) |

## Zobacz także {#see-also}

- [titan-events](../titan/modules/events.mdx) — moduł Titan zbudowany na tym pakiecie
- [common](./common.md) — pokrewne narzędzie (`pLimit` zasila limiter współbieżności)
