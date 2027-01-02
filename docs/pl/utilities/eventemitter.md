---
sidebar_position: 4
id: "pl/utilities/eventemitter"
slug: "/pl/docs/utilities/eventemitter"
title: "Emiter zdarzeń"
description: "Asynchroniczny emiter zdarzeń ze wzorcami równoległym, sekwencyjnym i redukującym."
locale: "pl"
canonicalId: "utilities/eventemitter"
canonicalSha256: "5ff4f0de66354d58"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Asynchroniczny (async-first) emiter zdarzeń (własna implementacja — bez
zależności od `eventemitter3`), działający w środowiskach Node, Bun i
w przeglądarce. Rozszerza standardowy emiter synchroniczny o wzorce
emisji równoległej, sekwencyjnej i redukującej (`parallel`/`serial`/`reduce`),
a także udostępnia podklasę `EnhancedEventEmitter` z obsługą symboli
wieloznacznych (wildcard), historii, metryk i harmonogramowania.

Zweryfikowano względem `packages/eventemitter/src/`.

## Dlaczego nie zwykły emiter synchroniczny? {#why-not-just-a-plain-sync-emitter}

Wbudowany w Node `EventEmitter` wywołuje procedury obsługi **synchronicznie**
w kolejności rejestracji. Nie sprawdza się to w dwóch typowych przypadkach:

1. **Asynchroniczne procedury obsługi, które muszą działać równolegle** —
   synchroniczne wywołanie `emit` nie oczekuje na zakończenie (`await`);
   obietnice (`Promise`) przechodzą przez `.emit()` bez oczekiwania na
   ich rozstrzygnięcie.
2. **Asynchroniczne procedury obsługi, które wytwarzają wynik pochodny** —
   brak wbudowanego mechanizmu redukcji wyników.

Ten pakiet rozwiązuje oba problemy. Standardowy interfejs `on` / `once` /
`emit` / `off` zostaje zachowany, a asynchroniczne metody `emit*`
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

> Bazowa klasa `EventEmitter` **nie** jest parametryzowana typem mapy
> zdarzeń i używa luźnego typowania `(event, ...args)`. Aby korzystać
> z bezpiecznych typowo mapowanych zdarzeń (`emitTyped`), symboli
> wieloznacznych, historii i metryk, użyj klasy
> `EnhancedEventEmitter<TEventMap>` (opisanej poniżej).

## Cztery wzorce emisji {#four-emission-patterns}

| Metoda | Zachowanie | Przypadek użycia |
| ------ | ---------- | ---------------- |
| `emit(event, ...args)` | Synchroniczna, zwraca `boolean` | Zdarzenia typu „wyślij i zapomnij” (fire-and-forget), synchroniczne procedury obsługi |
| `emitParallel(event, ...args)` | Oczekuje współbieżnie na wszystkie procedury obsługi; zwraca obietnicę z tablicą wyników | Niezależne efekty uboczne (e-mail + logowanie + analityka) |
| `emitSerial(event, ...args)` | Oczekuje kolejno na każdą procedurę obsługi w kolejności rejestracji; zwraca obietnicę z tablicą wyników | Potoki wrażliwe na kolejność wykonania |
| `emitReduce(event, ...args)` | Łączy procedury obsługi w łańcuch; każda otrzymuje wartość zwróconą przez poprzednią | Budowanie wyniku w stylu middleware |
| `emitReduceRight(event, ...args)` | Jak `emitReduce`, ale w odwrotnej kolejności | Potoki łączone prawostronnie |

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

Wartością początkową (seed) jest argument (lub argumenty) przekazany po
nazwie zdarzenia; każda procedura obsługi otrzymuje jako argument
**wartość zwróconą** przez poprzednią. Działa to w stylu middleware.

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

Przydatne, aby zapobiec przeciążeniu ograniczonych zasobów przez
równoczesne procedury obsługi (połączenia z bazą danych, zewnętrzne API,
zadania intensywnie obciążające CPU).

## Zarządzanie subskrypcjami {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

Metoda `subscribe()` zwraca funkcję `() => void` — jest to wygodniejsze
i czystsze niż `.off()` w funkcji czyszczącej hooka `useEffect` w Reactcie.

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
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (podklasa `EventEmitter`) dodaje obsługę
symboli wieloznacznych i przestrzeni nazw, mapy typów (`onTyped`,
`emitTyped`), rozszerzone procedury obsługi (`onEnhanced`,
`subscribeEnhanced`), dostarczanie z potwierdzeniem (`emitAcknowledged`,
przyjmujące statyczny obiekt `DeliverySubscriptions` albo leniwego dostawcę
`() => DeliverySubscriptions` wywoływanego raz po zakończeniu
interceptorów `before`, oraz wiążące swój protokół dostarczania z klasą
właściciela za pomocą `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`),
przetwarzanie wsadowe (`subscribeBatch`), interceptory (`addInterceptor`),
`throttle`/`debounce`, `dispose()`, a także historię, metryki i
harmonogramowanie. Konstruktor klasy przyjmuje
`{ wildcard?, delimiter?, concurrency? }` — symbole wieloznaczne są
domyślnie włączone, chyba że podano `wildcard: false`. Użyj `**`, aby
dopasować wiele poziomów rozdzielonych separatorem.

> **Ważne:** Wywołanie zwykłego `.emit(event, ...args)` na
> `EnhancedEventEmitter` sprawdza jedynie `throttle`/`debounce` i deleguje
> wywołanie bezpośrednio do `super.emit()` — **nigdy** nie wywołuje
> nasłuchujących z symbolami wieloznacznymi, nie dołącza `metadata` ani nie
> zapisuje historii/metryk. Aby skorzystać z tych funkcji, użyj
> `emitEnhanced()`, `emitTyped()` lub `emitAcknowledged()`. Zwróć też
> uwagę, że `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)`
> ma inną sygnaturę argumentów niż bazowe `EventEmitter.emitReduce(event, ...args)`.

## Historia {#history}

Historia jest wbudowana w `EnhancedEventEmitter` — włącz ją, a następnie
przeszukuj lub odtwarzaj zdarzenia:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Domyślnie jest ona oparta na `MemoryEventStorage` (buforze o ograniczonym
rozmiarze); możesz też przekazać własny obiekt `storage` implementujący
interfejs `EventStorage`. Klasy `EventHistory` / `MemoryEventStorage` są
również eksportowane na wypadek, gdybyś chciał skonfigurować historię
ręcznie. Ustawienie `metadataOnly: true` w `enableHistory` jest
nieodwracalne po włączeniu i pomija ładunki zdarzeń w zapisanych wpisach
(wywołanie `replay()` rzuca wtedy błąd `'Cannot replay metadata-only history'`).
Zauważ też, że `EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuit` oraz
`ErrorHandlingOptions` są oznaczone w typach jako `NOT IMPLEMENTED`
w wersji `v0.4.48`.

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

Liczniki dla poszczególnych zdarzeń, liczba błędów oraz opóźnienia.
Podstawowa klasa zbierająca metryki jest eksportowana jako `MetricsCollector`.

## Zaplanowane emisje {#scheduled-emissions}

Harmonogramowanie jest wbudowane w `EnhancedEventEmitter` za pośrednictwem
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

`ScheduleOptions` obsługuje `{ delay?, at?, cron?, retry? }`. Wszystkie
zaplanowane emisje istnieją wyłącznie w pamięci i są tracone po
restarcie procesu (opcjonalne pole `persistent` występuje wyłącznie w
interfejsie TypeScript i **nie jest zaimplementowane**). Zwróć uwagę, że
parser `cron` w `EventScheduler` jest minimalną zaślepką rozpoznającą
jedynie cztery dosłowne wyrażenia (`'* * * * *'`, `'*/5 * * * *'`,
`'0 * * * *'`, `'0 0 * * *'`), a dla każdego innego ciągu znaków cron po
cichu przełącza się na interwał 1-godzinny — do produkcyjnych zadań cron
użyj [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx).
Eksportowana jest również samodzielna klasa `EventScheduler` —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()`.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

| Moduł | Zastosowanie |
| ----- | ------------ |
| `titan-events` | Podstawa dla `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Wewnętrzna szyna dla wpisów telemetrii (podklasa EventEmitter) |
| Demon Omnitron | Sygnalizacja między podsystemami |
| `titan-pm` | Zdarzenia cyklu życia procesów (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Zdarzenia rejestru węzłów |

## Kiedy użyć tego pakietu zamiast `titan-events` {#when-to-use-this-vs-titan-events}

| Jeśli… | Użyj |
| ------ | ---- |
| Potrzebujesz emitera w obrębie procesu w pojedynczej klasie lub module | Bezpośrednio tego pakietu |
| Potrzebujesz modułu zintegrowanego z Titanem z DI, walidacją schematów i trwałością | [`titan-events`](../titan/modules/events.mdx) |
| Potrzebujesz zdarzeń międzyprocesowych z gwarancją dostarczenia co najmniej raz (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ten pakiet to **prymityw**; `titan-events` to warstwa integracji z
frameworkiem zbudowana wokół niego.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Pojedyncze synchroniczne `emit()` | < 1 μs (wyszukiwanie nasłuchujących oparte na `Map`) |
| `emitParallel` z N asynchronicznymi procedurami obsługi | zdominowany przez najwolniejszą procedurę obsługi |
| `emitSerial` z N asynchronicznymi procedurami obsługi | suma czasów wszystkich procedur obsługi + narzut `Promise` |
| Dopasowanie symboli wieloznacznych | O(handlers) na emisję (przeszukiwanie liniowe) |
| Subskrypcja / anulowanie subskrypcji | O(1) |

## Zobacz także {#see-also}

- [titan-events](../titan/modules/events.mdx) — moduł Titan zbudowany na tym pakiecie
- [common](./common.md) — pokrewne narzędzie (`pLimit` odpowiada za mechanizm ograniczania współbieżności)
