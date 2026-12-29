---
sidebar_position: 5
id: "pl/titan/netron/streaming"
slug: "/pl/docs/titan/netron/streaming"
title: "Strumieniowanie"
description: "Metody AsyncIterable, wypychanie danych z serwera, backpressure."
locale: "pl"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Strumieniowanie {#streaming}

Netron obsługuje metody strumieniujące po stronie serwera (server-streaming). Na serwerze piszesz generator `async *` (albo zwracasz bezpośrednio `NetronReadableStream`). Gdy metoda zwraca generator asynchroniczny, a wywołujący jest zdalny, stub usługi opakowuje generator w `NetronWritableStream` i przekierowuje go (`stream.pipeFrom(generator)`), zwracając przez sieć `StreamReference` (gałąź `isAsyncGenerator` w `ServiceStub.call`). Druga strona odbierająca odtwarza drugą połowę jako `NetronReadableStream` (`TYPE_STREAM` w `RemotePeer.handlePacket`).

Prymitywy strumieniowe są zbudowane na **pakiecie `readable-stream`** (implementacji strumieni Node.js w przestrzeni użytkownika), a nie na WHATWG Web Streams API ani na natywnych obiektach async iterable: `NetronReadableStream extends Readable` oraz `NetronWritableStream extends Writable`, oba w trybie `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` eksportuje także strażnika typu `isNetronStream(value)`). Ponieważ odebrany strumień jest instancją `Readable`, możesz go konsumować zarówno za pomocą zdarzeń strumienia (`.on('data')` / `.on('end')`), jak i pętli `for await` — `Readable` jest async-iterable. Poniższe przykłady dla zwięzłości używają `for await`.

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

Strumieniowanie wymaga transportu WebSocket, TCP lub Unix. Transport HTTP nie otwiera kanału strumieniowego — zamiast tego **zbiera generator `async *` do tablicy** przed wysłaniem odpowiedzi (`collectAsyncGeneratorValues` w `netron/transport/http/server.ts`). Zbieranie jest ograniczone przez `maxAsyncGeneratorItems` (opcja serwera, domyślnie `10000`, stała `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Gdy generator przekroczy ten limit, serwer rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE` (z tej samej metody); pozostałe błędy iteracji (inne niż `TitanError`) zwracają zebrane dotąd częściowe wyniki zamiast kończyć niepowodzeniem całe żądanie. Przez HTTP otrzymujesz więc ograniczoną paczkę danych, a nie strumień na żywo — do prawdziwego strumieniowania użyj WS/TCP/Unix albo zastosuj paginację.

## Definiowanie metody strumieniującej {#defining-a-streaming-method}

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

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Pętla `for await` działa tak długo, jak długo serwer zwraca wartości przez `yield`. Gdy generator na serwerze zakończy działanie, pętla się kończy. Jeśli serwer rzuci wyjątek, pętla również rzuci wyjątek.

## Backpressure {#backpressure}

Backpressure działa tu naprawdę. Producent jest opakowany w `NetronWritableStream`, który korzysta ze standardowej pętli `write()` → `await once('drain')`; ponieważ `sendPacket` oczekuje na wywołanie zwrotne wysyłki gniazda również dla pakietów strumienia (poprawione w T#43), producent odczuwa rzeczywiste przeciążenie gniazda, a generator `async *` faktycznie wstrzymuje wykonanie na `yield`.

Istnieją jednak *ograniczone* bufory: strona odbierająca utrzymuje bufor zmiany kolejności (`MAX_BUFFER_SIZE`, 10 000 porcji) i **niszczy strumień** błędem backpressure, jeśli ulegnie on przepełnieniu, a dodatkowo obowiązują limity liczby strumieni na peer. Przepełnienie jest więc obsługiwanym trybem awarii, a nie sytuacją niemożliwą.

Oznacza to, że powolny klient może spowolnić szybkiego producenta. Jeśli potrzebujesz opróżniania bufora po stronie producenta (na przykład gdy producentem jest kolejka, która może się przepełnić), zaimplementuj jawną logikę odrzucania lub rozłączania:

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

Anulowanie działa w sieci **jednokierunkowo**, a kierunek ma znaczenie.

Kierunek **producent → konsument** jest podłączony. Gdy serwerowy `NetronWritableStream` kończy pracę (`end()`), wysyła końcową porcję końca strumienia (EOS); gdy zostanie zniszczony (`destroy()`), wysyła jawny pakiet `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), a obiekt `Readable` po stronie konsumenta reaguje wymuszonym zamknięciem (`TYPE_STREAM_CLOSE` w `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Te dwa mechanizmy wzajemnie się wykluczają — łagodne zakończenie używa porcji EOS, a zniszczenie używa pakietu zamknięcia (strażnik `finalizing` w `writable-stream.ts` zapobiega wysłaniu obu).

Kierunek **konsument → producent** *nie* jest podłączony. Odebrany strumień to `NetronReadableStream`, a jego metoda `destroy()` (`NetronReadableStream.destroy`) zwalnia zasoby wyłącznie lokalnie — nie wysyła **żadnego** pakietu z powrotem do producenta. Nie istnieje ścieżka w kodzie, w której uszkodzony/zniszczony strumień odczytu powiadamiałby strumień zapisu po stronie nadawcy. Zatem czyste wyjście klienta z pętli `for await` przez `break` **nie** sygnalizuje tego serwerowi: generator nadal jest odpytywany, dopóki kolejny zapis `sendStreamChunk` nie zawiedzie na zamkniętym gnieździe (lub połączenie zostanie przerwane), w którym to momencie `pipeFrom` przechwytuje błąd i niszczy strumień zapisu. Nie polegaj na natychmiastowym posprzątaniu po stronie serwera po wywołaniu `break` u klienta — traktuj zamknięcie jako docelowe (eventual), wymuszone przez nieudany zapis, a nie natychmiastowe.

Ponieważ generator *odwija się*, gdy strona zapisu zawiedzie (lub połączenie zostanie zerwane), zawsze zwalniaj zasoby w bloku `finally`:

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

WebSocket wznawia połączenie automatycznie (konfigurowalne przez klienta). Po ponownym połączeniu **strumienie nie są wznawiane** — klient musi zasubskrybować ponownie. Jest to zamierzone: serwer nie może wiedzieć, co klient pominął.

Aby uzyskać wznawialne strumienie, Twój kontrakt powinien przyjmować punkt kontrolny (checkpoint):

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

Klient przekazuje ostatnio widziane ID, aby wznowić:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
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

Nie ma lukru składniowego dla pojedynczej metody *duplex* — metoda nie zwraca jednego kanału dwukierunkowego. Istnieją jednak prymitywy dla pełnego dupleksu: `NetronWritableStream` strumieniuje **klient→serwer**, a strumień (odczytu lub zapisu) może zostać **przekazany jako argument metody** — Netron serializuje go jako referencję strumienia i odtwarza aktywny strumień po drugiej stronie.

Dlatego w protokołach full-duplex (wspólna edycja, gry wieloosobowe) składasz strumienie jednokierunkowe: zwracasz strumień serwer→klient i/lub przekazujesz strumień klient→serwer jako argument.

## Wydajność {#performance}

Każdy strumień ma:

- Trwałe połączenie (WS / TCP / Unix).
- Identyfikator korelacji wiadomości przypisany do strumienia.
- Iterator asynchroniczny po obu stronach.

Koszt pojedynczego `yield` jest taki sam jak w przypadku wywołania unarnego — kodowanie msgpack + zapis. Przepustowość jest ograniczona przez transport.

## Antywzorce {#anti-patterns}

- **Zwracanie strumienia trywialnych wartości.** Strumień łańcuchów znaków, po jednym na każde `yield`, jest marnotrawstwem — narzut na pojedynczą wiadomość przewyższa ładunek. Gdy to możliwe, grupuj dane w tablice.
- **Brak `finally` do zwalniania zasobów.** Każdy strumień musi posprzątać po anulowaniu. Zapomnienie o tym powoduje wycieki, które kumulują się przy kolejnych ponownych połączeniach.
- **Nieograniczone bufory.** Nie buforuj wartości bez kontroli backpressure. Zwracaj wartości przez `yield` bezpośrednio ze źródłowego iteratora i pozwól transportowi wywierać backpressure.
- **Strumieniowanie tam, gdzie wystarczyłby polling.** Strumień zwracający wartość co 30 sekund to po prostu polling z większą ilością stanu. Użyj metody unarnej wywoływanej przez timer.
