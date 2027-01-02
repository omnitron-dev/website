---
sidebar_position: 5
id: "pl/titan/netron/streaming"
slug: "/pl/docs/titan/netron/streaming"
title: "Strumieniowanie"
description: "Metody AsyncIterable, server-push i mechanizm backpressure."
locale: "pl"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Strumieniowanie {#streaming}

Netron obsługuje metody strumieniowania po stronie serwera. Na serwerze piszesz generator `async *` (lub bezpośrednio zwracasz `NetronReadableStream`). Gdy metoda zwraca asynchroniczny generator, a wywołujący jest zdalny, stub usługi opakowuje generator w `NetronWritableStream` i przekazuje do niego dane (`stream.pipeFrom(generator)`), przesyłając przez sieć obiekt `StreamReference` (gałąź `isAsyncGenerator` w `ServiceStub.call`). Odbierający węzeł odtwarza drugą połowę jako `NetronReadableStream` (`TYPE_STREAM` w `RemotePeer.handlePacket`).

Prymitywy strumieniowe są zbudowane w oparciu o **pakiet `readable-stream`** (implementację strumieni Node.js w przestrzeni użytkownika), a nie interfejs WHATWG Web Streams API czy natywne asynchroniczne iteratory: `NetronReadableStream extends Readable` oraz `NetronWritableStream extends Writable`, oba w trybie `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` eksportuje również strażnika typu `isNetronStream(value)`). Ponieważ odebrany strumień jest obiektem `Readable`, możesz go konsumować zarówno za pomocą zdarzeń strumienia (`.on('data')` / `.on('end')`), jak i pętli `for await` — `Readable` implementuje interfejs asynchronicznej iteracji. Poniższe przykłady dla zwięzłości korzystają z `for await`.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

Strumieniowanie wymaga transportu WebSocket, TCP lub Unix. Transport HTTP nie otwiera kanału strumieniowego — zamiast tego **zbiera wartości z generatora `async *` do tablicy** przed wysłaniem odpowiedzi (`collectAsyncGeneratorValues` w `netron/transport/http/server.ts`). Zbieranie jest ograniczone opcją `maxAsyncGeneratorItems` (opcja serwera, domyślnie `10000`, stała `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Gdy generator przekroczy ten limit, serwer rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE` (z tej samej metody); inne błędy iteracji (niebędące `TitanError`) zwracają zebrane dotąd częściowe wyniki, zamiast powodować błąd całego żądania. Zatem przez HTTP otrzymujesz ograniczoną paczkę danych, a nie strumień na żywo — do prawdziwego strumieniowania użyj WS/TCP/Unix albo zastosuj stronicowanie.

## Definiowanie metody strumieniowej {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

Metoda jest generatorem asynchronicznym (`async *`). Każde `yield` staje się wartością wysyłaną do klienta.

## Konsumowanie strumienia {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Pętla `for await` wykonuje się tak długo, jak długo serwer zwraca kolejne wartości przez `yield`. Gdy generator na serwerze zakończy działanie instrukcją `return`, pętla się kończy. Jeśli serwer rzuci wyjątek, pętla również go rzuci.

## Mechanizm backpressure {#backpressure}

Mechanizm backpressure jest rzeczywisty. Producent jest opakowany w `NetronWritableStream`, który wykorzystuje standardową pętlę `write()` → `await once('drain')`; ponieważ `sendPacket` oczekuje na wywołanie zwrotne wysyłki do gniazda również dla pakietów strumieniowych (naprawione w T#43), producent faktycznie odczuwa przeciążenie gniazda, a generator `async *` skutecznie zatrzymuje się na `yield`.

Istnieją jednak bufory o ograniczonym rozmiarze: kolejka zmiany kolejności i wstrzymanego czytelnika po stronie odczytu jest ograniczona **jednocześnie** do `10,000` pakietów (`MAX_BUFFER_SIZE`) oraz `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), co **niszczy strumień** błędem backpressure w przypadku przekroczenia któregokolwiek z limitów, i wznawia opróżnianie w `_read()`, gdy powróci zapotrzebowanie czytelnika. Zduplikowane lub retransmitowane pakiety są ignorowane bez resetowania terminów (deadlines), a nieprawidłowe indeksy, puste (null) ładunki niekońcowe lub niespójne zakończenie są odrzucane. `streamTimeout` jest egzekwowane przy brakujących ramkach (lukach) nawet dla strumieni `isLive: true` (ciągłe strumienie na żywo mogą nadal pozostawać bezczynne bezterminowo, a późniejsze pakiety nie mogą przedłużyć wcześniejszego terminu dla brakującej ramki). `closeStream()` opróżnia ciągłe zbuforowane pakiety i niszczy strumień błędem `streamClosed`, jeśli w luce brakuje ramek, podczas gdy `forceClose()` niszczy strumień z `streamClosed`, jeśli jakiekolwiek zbuforowane ramki pozostają niedostarczone; ponadto `StreamReference.to` ponownie wykorzystuje istniejącego chętnego odbiorcę (eager receiver), gdy fragmenty (chunks) dotrą przed wynikiem RPC. Istnieją również limity liczby strumieni na węzeł (per-peer), więc przepełnienie jest obsługiwanym trybem awarii, a nie niemożliwością.

Oznacza to, że wolny klient może spowolnić szybkiego producenta. Jeśli potrzebujesz opróżniania po stronie producenta (na przykład gdy producentem jest kolejka, która może się przepełnić), zaimplementuj jawną logikę odrzucania danych lub rozłączania:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## Anulowanie {#cancellation}

Anulowanie jest **jednokierunkowe w warstwie sieciowej**, a kierunek ma znaczenie.

Kierunek **producent → konsument** jest podpięty. Zarówno `NetronReadableStreamOptions`, jak i `NetronWritableStreamOptions` akceptują opcjonalny parametr `signal?: AbortSignal` (rzucając wyjątek, jeśli jest już przerwany). Gdy `NetronWritableStream` serwera kończy pracę (`end()`), wysyła końcowy fragment oznaczający koniec strumienia; gdy zostanie zniszczony przez `destroy()` lub przerwany, wysyła jawny pakiet `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), a `pipeFrom` natychmiast anuluje zablokowane oczekiwania `iterator.next()` oraz `'drain'` — wywołując `source.destroy()` lub `iterator.return()` bez blokowania zamykania na zablokowanym źródle — podczas gdy strumień do odczytu konsumenta wymusza zamknięcie (`TYPE_STREAM_CLOSE` w `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Te dwie ścieżki wzajemnie się wykluczają — łagodne zakończenie używa fragmentu EOS, a zniszczenie używa pakietu zamykającego (strażnik `finalizing` w `writable-stream.ts` zapobiega wysłaniu obu).

Kierunek **konsument → producent** *nie* jest podpięty. Odebrany strumień to `NetronReadableStream`, a jego metoda `destroy()` (`NetronReadableStream.destroy`) dokonuje rozbiórki wyłącznie lokalnie — **nie** wysyła żadnego pakietu z powrotem do producenta. Nie ma ścieżki w kodzie, w której uszkodzony/zniszczony strumień odczytu powiadamia strumień zapisu po stronie nadawcy. Zatem czyste wyjście klienta instrukcją `break` z pętli `for await` **nie** sygnalizuje tego serwerowi: generator nadal będzie odpytywany, dopóki kolejny zapis `sendStreamChunk` nie zakończy się niepowodzeniem na martwym gnieździe (lub połączenie nie zostanie zerwane), w którym to momencie `pipeFrom` przechwytuje błąd i niszczy strumień zapisu. Nie polegaj na natychmiastowym zamknięciu po stronie serwera po wykonaniu `break` przez klienta — traktuj zamknięcie jako ewentualne, wywołane nieudanym zapisem, a nie natychmiastowe.

Ponieważ generator *rzeczywiście* kończy działanie, gdy zapis zawiedzie (lub połączenie zostanie zerwane), zawsze zwalniaj zasoby w bloku `finally`:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

Aby uzyskać deterministyczne anulowanie, udostępnij klientowi w usłudze jawną metodę „unsubscribe”/„stop”, zamiast polegać na zamykaniu iteratora.

## Ponowne łączenie {#reconnection}

WebSocket łączy się ponownie automatycznie (konfigurowalne po stronie klienta). Po ponownym połączeniu **strumienie nie są wznawiane** — klient musi zasubskrybować je ponownie. Jest to zamierzone: serwer nie może wiedzieć, co klient pominął.

Dla wznawialnych strumieni Twój kontrakt powinien akceptować punkt kontrolny (checkpoint):

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

Klient przekazuje ostatnio widziane ID, aby wznowić strumień:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Strumieniowanie dwukierunkowe {#bidirectional-streaming}

Nie ma lukru składniowego dla pojedynczej metody *duplex* — metoda nie zwraca jednego dwukierunkowego kanału. Istnieją jednak prymitywy dla pełnego dupleksu: `NetronWritableStream` przesyła strumieniowo **klient→serwer**, a strumień (odczytu lub zapisu) może zostać **przekazany jako argument metody** — Netron serializuje go jako referencję strumienia i odtwarza aktywny strumień po drugiej stronie.

Aby więc budować protokoły full-duplex (współbieżna edycja, gry wieloosobowe), składasz strumienie jednokierunkowe: zwracasz strumień serwer→klient i/lub przekazujesz strumień klient→serwer jako argument.

## Wydajność {#performance}

Każdy strumień ma:

- Trwałe połączenie (WS / TCP / Unix).
- Identyfikator korelacji komunikatów dla strumienia.
- Asynchroniczny iterator po obu stronach.

Koszt pojedynczego `yield` jest taki sam jak wywołania unarnego — kodowanie msgpack + zapis. Przepustowość jest ograniczona przez warstwę transportową.

## Antywzorce {#anti-patterns}

- **Zwracanie strumienia trywialnych wartości.** Strumień napisów, po jednym na każde `yield`, jest marnotrawstwem — narzut na pojedynczą wiadomość przewyższa sam ładunek. Grupuj dane w tablice, gdziekolwiek to możliwe.
- **Brak bloku `finally` do zwalniania zasobów.** Każdy strumień musi posprzątać po sobie przy anulowaniu. Przeoczenie tego prowadzi do wycieków, które kumulują się przy kolejnych ponownych połączeniach.
- **Nieograniczone bufory.** Nie buforuj wartości bez mechanizmu backpressure. Zwracaj dane przez `yield` bezpośrednio z iteratora źródłowego i pozwól warstwie transportowej zastosować backpressure.
- **Strumieniowanie tam, gdzie wystarczyłby polling.** Strumień zwracający wartość co 30 sekund to po prostu polling z większym stanem do utrzymania. Użyj metody unarnej wywoływanej przez timer.
