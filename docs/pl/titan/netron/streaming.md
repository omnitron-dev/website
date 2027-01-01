---
sidebar_position: 5
id: "pl/titan/netron/streaming"
slug: "/pl/docs/titan/netron/streaming"
title: "Strumieniowanie"
description: "Metody AsyncIterable, wypychanie danych z serwera, mechanizm backpressure."
locale: "pl"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Strumieniowanie {#streaming}

Netron obsługuje metody strumieniujące z serwera. Po stronie serwera piszesz
generator `async *` (lub zwracasz bezpośrednio obiekt `NetronReadableStream`). Gdy
metoda zwraca generator asynchroniczny, a wywołujący jest zdalny,
stub usługi opakowuje generator w `NetronWritableStream` i przekierowuje do niego dane
(`stream.pipeFrom(generator)`), zwracając przez sieć obiekt `StreamReference`
(gałąź `isAsyncGenerator` w `ServiceStub.call`). Odbierający peer odtwarza
drugą stronę jako `NetronReadableStream` (`TYPE_STREAM` w `RemotePeer.handlePacket`).

Prymitywy strumieni są zbudowane na **pakiecie `readable-stream`**
(implementacji strumieni Node.js w przestrzeni użytkownika), a nie na WHATWG Web
Streams API ani na natywnych obiektach async iterable: `NetronReadableStream
extends Readable` oraz `NetronWritableStream extends Writable`, oba w trybie
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` eksportuje również
strażnika typu `isNetronStream(value)`). Ponieważ odebrany strumień jest
obiektem `Readable`, możesz go konsumować zarówno za pomocą zdarzeń strumienia
(`.on('data')` / `.on('end')`), jak i pętli `for await` — `Readable` jest
asynchronicznie iterowalny. Poniższe przykłady używają `for await` dla zwięzłości.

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
nie otwiera kanału strumieniowego — zamiast tego **zbiera elementy z
generatora `async *` do tablicy** przed wysłaniem odpowiedzi
(`collectAsyncGeneratorValues` w `netron/transport/http/server.ts`).
Zbieranie jest ograniczone przez `maxAsyncGeneratorItems` (opcja serwera,
domyślnie `10000`, stała `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Gdy generator przekroczy ten
limit, serwer rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE`
(z tej samej metody); pozostałe błędy iteracji (inne niż `TitanError`) zwracają
częściowe wyniki zebrane do tego momentu zamiast powodować błąd całego
żądania. Przez HTTP otrzymujesz więc ograniczoną partię danych, a nie strumień na żywo — do
prawdziwego strumieniowania użyj WS/TCP/Unix albo zastosuj paginację.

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

Metoda jest generatorem asynchronicznym (`async *`). Każde `yield` staje się
wartością wysyłaną do klienta.

## Konsumowanie strumienia {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Pętla `for await` działa tak długo, jak długo serwer zwraca kolejne wartości przez `yield`. Gdy
generator na serwerze zakończy działanie, pętla się kończy. Jeśli serwer rzuci wyjątek,
pętla również rzuci wyjątek.

## Mechanizm backpressure {#backpressure}

Mechanizm backpressure działa w pełni rzeczywiście. Producent jest opakowany w `NetronWritableStream`,
który wykorzystuje standardową pętlę `write()` → `await once('drain')`; ponieważ
`sendPacket` oczekuje na callback wysłania przez gniazdo również dla pakietów strumienia
(naprawione w T#43), producent faktycznie odczuwa przeciążenie gniazda, a
generator `async *` zatrzymuje się na instrukcji `yield`.

Istnieją jednak *ograniczone* bufory: kolejka zmiany kolejności oraz wstrzymanego czytelnika
po stronie odczytu jest ograniczona **zarówno** przez `10 000` pakietów (`MAX_BUFFER_SIZE`),
jak i `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), co **niszczy strumień** błędem
backpressure w przypadku przekroczenia któregokolwiek z limitów i wznawia opróżnianie w `_read()`,
gdy powróci zapotrzebowanie ze strony czytelnika. Zduplikowane lub retransmitowane pakiety są ignorowane
bez resetowania terminów, a nieprawidłowe indeksy, puste (null) ładunki niebędące końcowymi oraz
niespójne zakończenie są odrzucane. `streamTimeout` jest egzekwowane w przypadku
luk wynikających z brakujących ramek nawet dla strumieni `isLive: true` (ciągłe strumienie na żywo mogą
nadal pozostawać bezczynne w nieskończoność, a późniejsze pakiety nie mogą wydłużyć wcześniejszego terminu
dla brakującej ramki). Metody `close()` i `forceClose()` niszczą strumień z błędem `streamClosed`,
jeśli ramki nadal są brakujące lub niedostarczone, a `StreamReference.to` ponownie wykorzystuje
istniejący odbiornik utworzony z wyprzedzeniem, gdy fragmenty dotrą przed wynikiem RPC. Istnieją
również limity liczby strumieni na peera, więc przepełnienie jest obsługiwanym scenariuszem awarii, a nie
sytuacją niemożliwą.

Oznacza to, że wolny klient może spowolnić szybkiego producenta. Jeśli potrzebujesz
opróżniania po stronie producenta (na przykład gdy producentem jest kolejka, która
może się przepełnić), zaimplementuj jawną logikę odrzucania wiadomości lub rozłączania:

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

Anulowanie działa **jednokierunkowo w warstwie sieciowej**, a kierunek
ma tu kluczowe znaczenie.

Kierunek **producent → konsument** jest połączony. Zarówno `NetronReadableStreamOptions`,
jak i `NetronWritableStreamOptions` akceptują opcjonalny parametr `signal?: AbortSignal`
(rzucając wyjątek, jeśli sygnał został już przerwany). Gdy `NetronWritableStream` na serwerze kończy pracę
(`end()`), wysyła końcowy fragment końca strumienia (EOS); gdy zostanie zniszczony (`destroy()`) lub
przerwany, wysyła jawny pakiet `TYPE_STREAM_CLOSE`
(`NetronWritableStream.finalizing`), a `pipeFrom` natychmiast anuluje zablokowane
oczekiwania na `iterator.next()` oraz `'drain'` — wywołując `source.destroy()`
lub `iterator.return()` bez blokowania zamykania na zablokowanym źródle — podczas gdy
strumień odczytu konsumenta wymusza zamknięcie (`TYPE_STREAM_CLOSE` w
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Oba tryby wzajemnie się
wykluczają — łagodne zakończenie używa fragmentu EOS, a zniszczenie używa pakietu zamknięcia
(strażnik `finalizing` w `writable-stream.ts` zapobiega wysłaniu obu).

Kierunek **konsument → producent** *nie* jest połączony. Odebrany
strumień to `NetronReadableStream`, a jego metoda `destroy()`
(`NetronReadableStream.destroy`) zamyka zasoby wyłącznie lokalnie — nie
wysyła **żadnego** pakietu z powrotem do producenta. Nie istnieje ścieżka w kodzie, w której
zerwany lub zniszczony strumień odczytu powiadamia strumień zapisu po stronie nadawcy. Zatem czyste
wyjście klienta przez `break` z pętli `for await` **nie** sygnalizuje tego
serwerowi: z generatora nadal pobierane są kolejne elementy aż do momentu, gdy następny
zapis `sendStreamChunk` nie powiedzie się na martwym gnieździe (lub połączenie
zostanie zerwane), kiedy to `pipeFrom` przechwytuje błąd i
niszczy strumień zapisu. Nie polegaj na natychmiastowym zamknięciu po stronie serwera wskutek
`break` u klienta — traktuj zamknięcie jako docelowe, wymuszone przez nieudany
zapis, a nie natychmiastowe.

Ponieważ generator *faktycznie* kończy działanie, gdy strona zapisu zawiedzie (lub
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

Aby uzyskać deterministyczne anulowanie, udostępnij klientowi jawną
metodę „unsubscribe”/„stop” w usłudze zamiast polegać na
zamykaniu iteratora.

## Ponowne łączenie {#reconnection}

WebSocket łączy się ponownie automatycznie (konfigurowalne po stronie klienta). Po
ponownym połączeniu **strumienie nie są wznawiane** — klient musi zasubskrybować ponownie.
Jest to zamierzone: serwer nie może wiedzieć, co klient pominął.

Aby umożliwić wznawianie strumieni, Twój kontrakt powinien przyjmować punkt kontrolny (checkpoint):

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

Klient przekazuje ostatnio widziane ID, aby wznowić odbiór:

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

Nie ma składniowego cukru dla pojedynczej metody typu *duplex* — metoda nie zwraca jednego
dwukierunkowego kanału. Istnieją jednak prymitywy dla pełnego dupleksu:
`NetronWritableStream` strumieniuje w kierunku **klient→serwer**, a strumień
(odczytu lub zapisu) może zostać **przekazany jako argument metody** —
Netron serializuje go jako referencję strumienia i odtwarza aktywny strumień
po drugiej stronie.

W przypadku protokołów full-duplex (wspólna edycja, gry wieloosobowe)
komponujesz więc strumienie jednokierunkowe: zwracasz strumień serwer→klient
i/lub przekazujesz strumień klient→serwer jako argument.

## Wydajność {#performance}

Każdy strumień ma:

- Stałe połączenie (WS / TCP / Unix).
- Przypisane do strumienia ID korelacji komunikatów.
- Asynchroniczny iterator po każdej ze stron.

Koszt pojedynczego yield jest taki sam jak wywołania unarnego — kodowanie msgpack +
zapis. Przepustowość jest ograniczona przez warstwę transportu.

## Antywzorce {#anti-patterns}

- **Zwracanie strumienia trywialnych wartości.** Strumień łańcuchów znaków,
  po jednym na yield, jest marnotrawstwem — narzut na komunikat przewyższa
  sam ładunek. Tam, gdzie to możliwe, grupuj dane w tablice.
- **Brak `finally` do zwalniania zasobów.** Każdy strumień musi posprzątać
  po anulowaniu. Pominięcie tego powoduje wycieki, które narastają przy kolejnych
  ponownych połączeniach.
- **Nieograniczone bufory.** Nie buforuj wartości bez mechanizmu backpressure.
  Zwracaj dane bezpośrednio ze źródłowego iteratora i pozwól transportowi
  zastosować backpressure.
- **Strumieniowanie tam, gdzie wystarczyłby polling.** Strumień, który zwraca wartość
  co 30 sekund, to po prostu polling z większą ilością stanu. Użyj metody unarnej
  wywoływanej cyklicznie przez timer.
