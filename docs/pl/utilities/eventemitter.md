---
sidebar_position: 4
id: "pl/utilities/eventemitter"
slug: "/pl/docs/utilities/eventemitter"
title: "Emiter zdarzeń"
description: "Asynchroniczny emiter zdarzeń ze wzorcami równoległym, sekwencyjnym i redukcji."
locale: "pl"
canonicalId: "utilities/eventemitter"
canonicalSha256: "229fd88cc6dbcfda"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Emiter zdarzeń projektowany z myślą o asynchroniczności (własna implementacja — bez
zależności `eventemitter3`), działający w Node, Bun oraz w przeglądarce.
Rozszerza standardowy emiter synchroniczny o równoległe, sekwencyjne i redukujące
wzorce emisji, a także udostępnia podklasę `EnhancedEventEmitter` z obsługą
znaków wieloznacznych, historią, metrykami i harmonogramowaniem.

Zweryfikowano względem `packages/eventemitter/src/`.

## Dlaczego zwykły emiter synchroniczny nie wystarcza? {#why-not-just-a-plain-sync-emitter}

Wbudowany w Node `EventEmitter` wywołuje handlery **synchronicznie** w
kolejności rejestracji. W dwóch częstych scenariuszach takie zachowanie zawodzi:

1. **Asynchroniczne handlery wymagające równoległego wykonania** — synchroniczna
   emisja na nie nie czeka; obietnice (Promise) prześlizgują się przez `.emit()`.
2. **Asynchroniczne handlery zwracające wynik pochodny** — brakuje
   wbudowanego mechanizmu redukcji.

Ten pakiet rozwiązuje oba problemy. Standardowe API `on` / `once` / `emit` /
`off` zostało zachowane, a asynchroniczne metody `emit*` stanowią jego rozszerzenie.

## Szybki start {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Bazowy `EventEmitter` **nie** jest sparametryzowany typem mapy zdarzeń i
> korzysta z luźnego typowania `(event, ...args)`. Aby uzyskać bezpieczne
> typowanie mapowanych zdarzeń (`emitTyped`), znaki wieloznaczne, historię oraz
> metryki, użyj klasy `EnhancedEventEmitter<TEventMap>` (opisanej poniżej).

## Cztery wzorce emisji {#four-emission-patterns}

| Metoda | Zachowanie | Zastosowanie |
| ------ | ---------- | ------------ |
| `emit(event, ...args)` | Synchroniczna, zwraca `boolean` | Zdarzenia typu fire-and-forget, handlery synchroniczne |
| `emitParallel(event, ...args)` | Czeka na wszystkie handlery współbieżnie; zwraca tablicę wyników | Niezależne efekty uboczne (e-mail + log + analityka) |
| `emitSerial(event, ...args)` | Czeka na handlery po kolei w kolejności rejestracji; zwraca tablicę wyników | Potoki wrażliwe na kolejność wykonania |
| `emitReduce(event, ...args)` | Łączy handlery łańcuchowo; każdy otrzymuje wynik poprzedniego | Budowanie wyniku w stylu middleware |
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

Wartość początkowa to argument(y) przekazane po nazwie zdarzenia; każdy kolejny
handler otrzymuje jako swój argument **wartość zwróconą** przez poprzedni
handler — dokładnie tak jak w warstwie middleware.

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

Przydatne, aby zapobiec przeciążeniu ograniczonych zasobów przez równoczesne
wywołania handlerów (połączenia z bazą danych, zewnętrzne API, zadania obciążające CPU).

## Zarządzanie subskrypcjami {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

Metoda `subscribe()` zwraca funkcję `() => void` — jest to znacznie czystsze
niż `.off()` w funkcji czyszczącej hooka `useEffect` w Reactcie.

## Subskrypcje ze znakami wieloznacznymi {#wildcard-subscriptions}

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
znaków wieloznacznych i przestrzeni nazw, typowane mapy zdarzeń (`onTyped`,
`emitTyped`), rozszerzone handlery (`onEnhanced`, `subscribeEnhanced`),
dostarczanie z potwierdzeniem (`emitAcknowledged`, przyjmujące statyczne
`DeliverySubscriptions` albo leniwego dostawcę `() => DeliverySubscriptions`
wywoływanego jednorazowo po zakończeniu interceptorów `before` i wiążącego swój
protokół dostarczania z klasą właściciela za pomocą
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), przetwarzanie wsadowe
(`subscribeBatch`), interceptory (`addInterceptor`), `throttle`/`debounce`,
`dispose()`, a także historię, metryki i harmonogramowanie. Jego konstruktor
przyjmuje `{ wildcard?, delimiter?, concurrency? }` — znaki wieloznaczne są
włączone, chyba że podano `wildcard: false`. Użyj `**`, aby dopasować wzorzec
ponad poziomami separatora.

> **Ważne:** Wywołanie zwykłego `.emit(event, ...args)` na instancji
> `EnhancedEventEmitter` sprawdza wyłącznie `throttle`/`debounce` i przekazuje
> wywołanie bezpośrednio do `super.emit()` — **nigdy** nie uruchamia nasłuchów
> ze znakami wieloznacznymi, nie dołącza `metadata` ani nie zapisuje historii czy
> metryk. Aby korzystać z tych funkcji, użyj `emitEnhanced()`, `emitTyped()` lub
> `emitAcknowledged()`. Zwróć również uwagę, że
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` ma inną
> sygnaturę argumentów niż bazowa metoda `EventEmitter.emitReduce(event, ...args)`.

## Historia {#history}

Historia jest wbudowana w `EnhancedEventEmitter` — wystarczy ją włączyć,
a następnie przeszukiwać lub odtwarzać zdarzenia:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Domyślnie warstwą składowania jest `MemoryEventStorage` (ograniczony bufor);
możesz też przekazać własny obiekt `storage` implementujący interfejs
`EventStorage`. Klasy `EventHistory` / `MemoryEventStorage` są również
eksportowane, jeśli chcesz skonfigurować historię ręcznie. Ustawienie
`metadataOnly: true` w `enableHistory` pozostaje aktywne na stałe po włączeniu i
pomija ładunki zdarzeń (payload) w zapisywanych wpisach (wywołanie `replay()`
rzuca wtedy błąd `'Cannot replay metadata-only history'`). Warto również pamiętać,
że pola `EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuitBreaker` oraz
`ErrorHandlingOptions` są oznaczone w definicjach typów jako `NOT IMPLEMENTED` w
wersji `v0.4.46`.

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

Liczba zdarzeń dla poszczególnych nazw, liczba błędów oraz opóźnienia. Sama
klasa zbierająca metryki jest eksportowana jako `MetricsCollector`.

## Zaplanowane emisje {#scheduled-emissions}

Planowanie emisji jest wbudowane w `EnhancedEventEmitter` za pomocą metody
`schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` obsługuje opcje `{ delay?, at?, cron?, retry? }`. Wszystkie
zaplanowane emisje istnieją wyłącznie w pamięci i są tracone po restarcie
procesu (opcjonalne pole `persistent` istnieje tylko w interfejsie TypeScript i
**nie jest zaimplementowane**). Należy pamiętać, że parser `cron` w
`EventScheduler` jest minimalną zaślepką rozpoznającą tylko cztery dosłowne
wyrażenia (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) i po
cichu przechodzącą na interwał 1-godzinny dla każdego innego ciągu cron — do
produkcyjnych zadań cron użyj
[`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx). Eksportowana
jest również samodzielna klasa `EventScheduler` z metodami
`schedule(event, data, options, emitFn)`, `cancel(id)` i `cancelAll()`.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

| Moduł | Przeznaczenie |
| ----- | ------------- |
| `titan-events` | Podstawa dla `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Wewnętrzna szyna dla wpisów telemetrii (podklasa EventEmitter) |
| Demon Omnitron | Sygnalizacja między podsystemami |
| `titan-pm` | Zdarzenia cyklu życia procesów (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Zdarzenia rejestru węzłów |

## Kiedy używać tego pakietu, a kiedy `titan-events` {#when-to-use-this-vs-titan-events}

| Jeśli… | Użyj |
| ------ | ---- |
| Potrzebujesz emitera w obrębie jednego procesu w pojedynczej klasie / module | Bezpośrednio tego pakietu |
| Potrzebujesz modułu zintegrowanego z Titanem, z DI, walidacją schematów i trwałością | [`titan-events`](../titan/modules/events.mdx) |
| Potrzebujesz zdarzeń międzyprocesowych z gwarancją dostarczenia co najmniej raz (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Ten pakiet jest **podstawowym prymitywem**; `titan-events` to warstwa
integracji z frameworkiem zbudowana wokół niego.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Pojedyncze synchroniczne `emit()` | < 1 μs (wyszukiwanie nasłuchów w oparciu o Map) |
| `emitParallel` z N asynchronicznymi handlerami | Zdominowane przez najwolniejszy handler |
| `emitSerial` z N asynchronicznymi handlerami | Suma czasów wszystkich handlerów + narzut Promise |
| Dopasowanie znaku wieloznacznego | O(liczba handlerów) na emisję (przeszukiwanie liniowe) |
| Subskrypcja / anulowanie subskrypcji | O(1) |

## Zobacz też {#see-also}

- [titan-events](../titan/modules/events.mdx) — moduł Titan zbudowany na tym pakiecie
- [common](./common.md) — pokrewne narzędzie (`pLimit` napędza limiter współbieżności)
