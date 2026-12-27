---
sidebar_position: 5
id: "pl/titan/netron/streaming"
slug: "/pl/docs/titan/netron/streaming"
title: "Strumieniowanie"
description: "Metody AsyncIterable, wypychanie z serwera, przeciwciśnienie (backpressure)."
locale: "pl"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Strumieniowanie {#streaming}

Netron obsługuje metody strumieniujące z serwera. Po stronie serwera piszesz
generator `async *` (albo zwracasz bezpośrednio `NetronReadableStream`). Gdy
metoda zwraca generator asynchroniczny, a wywołujący jest zdalny,
stub usługi opakowuje generator w `NetronWritableStream` i przekierowuje
go (`stream.pipeFrom(generator)`), zwracając przez sieć `StreamReference`
(gałąź `isAsyncGenerator` w `ServiceStub.call`). Odbierający peer odtwarza
drugą stronę jako `NetronReadableStream` (`TYPE_STREAM` w `RemotePeer.handlePacket`).

Prymitywy strumieni są zbudowane na **pakiecie `readable-stream`**
(implementacji strumieni Node.js w przestrzeni użytkownika), a nie na WHATWG Web
Streams API ani natywnych obiektach async iterable: `NetronReadableStream
extends Readable` oraz `NetronWritableStream extends Writable`, oba w
trybie `objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`). Ponieważ otrzymany strumień jest
obiektem `Readable`, możesz go konsumować zarówno za pomocą zdarzeń strumienia
(`.on('data')` / `.on('end')`), jak i pętli `for await` — `Readable` implementuje
iterację asynchroniczną. Poniższe przykłady używają `for await` dla zwięzłości.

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

Strumieniowanie wymaga transportu WebSocket, TCP lub Unix. Transport HTTP
nie otwiera kanału strumieniowego — zamiast tego **zbiera wyniki
generatora `async *` do tablicy** przed wysłaniem odpowiedzi
(`collectAsyncGeneratorValues` w `netron/transport/http/server.ts`).
Zbieranie jest ograniczone opcją serwera `maxAsyncGeneratorItems`
(domyślnie `10000`, stała `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Gdy generator przekroczy ten
limit, serwer rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE`
(z tej samej metody); inne błędy iteracji (inne niż `TitanError`) zwracają
zebrane dotąd częściowe wyniki, zamiast przerywać całe żądanie błędem.
Zatem przez HTTP otrzymujesz ograniczoną paczkę danych, a nie strumień na żywo —
do prawdziwego strumieniowania użyj WS/TCP/Unix albo zastosuj stronicowanie.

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

Metoda jest generatorem asynchronicznym (`async *`). Każdy `yield` staje się
wartością wysyłaną do klienta.

## Konsumowanie strumienia {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Pętla `for await` działa tak długo, jak długo serwer zwraca kolejne wartości. Gdy
generator na serwerze zakończy działanie, pętla się kończy. Jeśli serwer rzuci wyjątek,
pętla również go rzuci.

## Przeciwciśnienie (backpressure) {#backpressure}

Backpressure działa tu naprawdę. Producent jest opakowany w `NetronWritableStream`,
który wykorzystuje standardową pętlę `write()` → `await once('drain')`; ponieważ
`sendPacket` oczekuje na callback wysłania przez gniazdo również dla pakietów strumienia
(poprawione w T#43), producent odczuwa rzeczywiste przeciążenie gniazda, a
generator `async *` faktycznie wstrzymuje działanie na `yield`.

Istnieją jednak *ograniczone* bufory: strona odczytująca utrzymuje
bufor zmiany kolejności (`MAX_BUFFER_SIZE`, 10 000 porcji) i **niszczy
strumień** z błędem backpressure w przypadku przepełnienia, a ponadto obowiązują
limity liczby strumieni na peera. Przepełnienie jest więc obsługiwanym scenariuszem awarii, a nie
sytuacją niemożliwą.

Oznacza to, że wolny klient może spowolnić szybkiego producenta. Jeśli potrzebujesz
opróżniania po stronie producenta (na przykład gdy producentem jest kolejka, która
może się przepełnić), zaimplementuj jawną logikę odrzucania lub rozłączania:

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

Anulowanie jest **jednokierunkowe na poziomie protokołu sieciowego**, a kierunek
ma znaczenie.

Kierunek **producent → konsument** jest podłączony. Gdy `NetronWritableStream`
po stronie serwera kończy pracę (`end()`), wysyła końcową porcję końca strumienia (EOS);
gdy zostanie zniszczony przez `destroy()`, wysyła jawny pakiet
`TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`),
a strumień odczytujący konsumenta reaguje wymuszonym zamknięciem
(`TYPE_STREAM_CLOSE` w `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Oba
mechanizmy wzajemnie się wykluczają — łagodne zakończenie używa porcji EOS, a zniszczenie
używa pakietu zamknięcia (zabezpieczenie `finalizing` w `writable-stream.ts`
zapobiega wysłaniu obu).

Kierunek **konsument → producent** *nie* jest podłączony. Otrzymany
strumień to `NetronReadableStream`, a jego metoda `destroy()`
(`NetronReadableStream.destroy`) zamyka go wyłącznie lokalnie —
**nie** wysyła żadnego pakietu z powrotem do producenta. Nie istnieje ścieżka w kodzie,
w której przerwany/zniszczony strumień odczytujący powiadamia strumień zapisujący po drugiej stronie. Zatem czyste
wyjście klienta z pętli `for await` przez `break` **nie** sygnalizuje tego
serwerowi: z generatora nadal pobierane są kolejne elementy, aż następny
zapis `sendStreamChunk` nie powiedzie się na martwym gnieździe (lub
połączenie zostanie zerwane) — wtedy `pipeFrom` przechwytuje błąd i
niszczy `NetronWritableStream`. Nie polegaj na natychmiastowym sprzątaniu po stronie serwera po
użyciu `break` u klienta — traktuj zamknięcie jako docelowe, wymuszone nieudanym
zapisem, a nie natychmiastowe.

Ponieważ generator *faktycznie* kończy działanie, gdy strona zapisująca zawiedzie (lub
połączenie zostanie zerwane), zawsze zwalniaj zasoby w bloku `finally`:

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

Aby uzyskać deterministyczne anulowanie, udostępnij klientowi w usłudze jawną
metodę „unsubscribe”/„stop”, zamiast polegać na
zamykaniu iteratora.

## Ponowne łączenie {#reconnection}

WebSocket łączy się ponownie automatycznie (konfigurowalne po stronie klienta). Po
ponownym połączeniu **strumienie nie są wznawiane** — klient musi zasubskrybować je ponownie.
Jest to zamierzone: serwer nie może wiedzieć, co klient przegapił.

W przypadku wznawialnych strumieni kontrakt powinien przyjmować punkt kontrolny (checkpoint):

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

Nie ma lukru składniowego dla trybu *duplex* w ramach jednej metody — metoda nie zwraca pojedynczego
dwukierunkowego kanału. Istnieją jednak prymitywy do pełnej komunikacji dwukierunkowej:
`NetronWritableStream` strumieniuje w kierunku **klient→serwer**, a strumień
(odczytujący lub zapisujący) może zostać **przekazany jako argument metody** —
Netron serializuje go jako referencję do strumienia i odtwarza działający strumień
po drugiej stronie.

Zatem w przypadku protokołów full-duplex (wspólna edycja, gry
wieloosobowe) składasz ze sobą strumienie jednokierunkowe: zwracasz strumień serwer→klient
i/lub przekazujesz strumień klient→serwer jako argument.

## Wydajność {#performance}

Każdy strumień ma:

- Trwałe połączenie (WS / TCP / Unix).
- Identyfikator korelacji komunikatów dla danego strumienia.
- Iterator asynchroniczny po każdej ze stron.

Koszt pojedynczej operacji yield jest taki sam jak wywołania unarnego — kodowanie msgpack +
zapis. Przepustowość jest ograniczona przez warstwę transportu.

## Antywzorce {#anti-patterns}

- **Zwracanie strumienia trywialnych wartości.** Strumień pojedynczych łańcuchów znaków,
  po jednym na yield, jest marnotrawny — narzut na komunikat przekracza
  sam ładunek. Tam, gdzie to możliwe, grupuj dane w tablice.
- **Brak bloku `finally` do zwalniania zasobów.** Każdy strumień musi posprzątać po sobie
  przy anulowaniu. Pominięcie tego powoduje wycieki, które narastają przy
  kolejnych ponownych połączeniach.
- **Nieograniczone bufory.** Nie buforuj wartości bez kontroli przepływu (backpressure).
  Zwracaj dane przez `yield` bezpośrednio z iteratora źródłowego i pozwól transportowi
  wywierać backpressure.
- **Strumieniowanie tam, gdzie wystarczy odpytywanie (polling).** Strumień, który zwraca wartość
  co 30 sekund, to po prostu polling z większą ilością utrzymywanego stanu. Użyj metody
  unarnej wywoływanej cyklicznie przez timer.
