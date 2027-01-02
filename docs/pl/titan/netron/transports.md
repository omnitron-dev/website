---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybierać i jak konfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Transporty {#transports}

Transport to protokół sieciowy (wire protocol), którym komunikuje się Netron. Wbudowane są cztery transporty;
każdy jest opcjonalny (opt-in). Ta sama klasa `@Service` jest osiągalna przez dowolny
powiązany transport, z tą samą konwencją wywołań, autoryzacją
wywołań oraz mapowaniem błędów (HTTP dodatkowo uruchamia
`MiddlewarePipeline`).

## Cztery transporty {#the-four-transports}

| Transport  | Najlepszy dla                                                | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | ------------------------------------------------------------ | ---------- | ------------- | --------------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy    | Średnie    | Niska–średnia | Nie             |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów            | Niskie     | Wysoka        | Tak             |
| TCP        | Komunikacja usługa-usługa wewnątrz klastra                   | Najniższe  | Najwyższa     | Tak             |
| Unix       | Sidecary, CLI ↔ demon, lokalne IPC o niskim narzucie         | Najniższe  | Najwyższa     | Tak             |

## Konfiguracja transportów {#configuring-transports}

Zarejestruj transporty w instancji `Netron` aplikacji **przed
uruchomieniem**. `registerTransportServer` zapisuje konfigurację serwera;
`app.start()` uruchamia zarejestrowane nasłuchiwacze (listeners):

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` przyjmuje klucz
transportu, etykietę serwera oraz obiekt `options` (`{ host?, port?, path?, … }`).
Powiązane zostaną wyłącznie te transporty, które uruchomisz. Opublikowana usługa bez ograniczeń
jest osiągalna przez każdy powiązany transport. Jej zdalną powierzchnię (remote surface) możesz ograniczyć na poziomie
deklaracji usługi lub jej składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia to część wspólna ograniczeń usługi i składowej.
Pominięcie `transports` nie dodaje żadnego ograniczenia; `[]` odrzuca wszystkie zdalne transporty.
`ws` normalizuje się do `websocket`. Własne transporty używają pola `name` swojej implementacji,
a nie etykiety nasłuchiwacza. Nieprawidłowe deklaracje powodują błąd podczas publikacji.
Ograniczenia nie uruchamiają nasłuchiwaczy ani nie zastępują uwierzytelniania i uprawnień.

To serwer określa transport przychodzący (ingress). Nagłówek żądania ani argument RPC
nie mogą wybrać innej tożsamości transportu. Wywołania i wsady (batches) HTTP, trwałe
wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Odkrywanie usług (discovery),
OpenAPI oraz zwracane zagnieżdżone interfejsy usług prezentują odpowiednią powierzchnię;
wywołanie znanej nazwy usługi lub identyfikatora definicji nie pozwala jej obejść. Zaufane
wywołania wewnątrzprocesowe pozostają operacjami lokalnymi.

Jeśli odkrywanie interfejsu zostanie odrzucone przez ograniczenie transportu, klient otrzymuje
taką samą odpowiedź o nieznalezieniu usługi jak dla nieznanej usługi. Serwer loguje
ostrzeżenie z żądaną usługą, identyfikatorem peera oraz rzeczywistym transportem przychodzącym, dzięki czemu
operatorzy mogą odróżnić odrzuconą trasę od brakującej publikacji bez
ujawniania wywołującemu prywatnej usługi.

Przekazywane definicje (forwarded definitions) przenoszą opcjonalne ograniczenia transportowe. Brama (gateway) nie może
ich rozszerzyć; definicje od starszych wydawców bez tych pól pozostają
nieograniczone pod względem transportu. Zdalne przekazywanie wymaga również jawnej
[listy ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy który wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy
  potrzebujesz strumieniowania lub długotrwałych sesji).
- Między klientem a serwerem stoi reverse proxy (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej
  konfiguracji.
- Zależy Ci na endpointach łatwych do debugowania za pomocą `curl`.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny dla
ruchu generowanego przez ludzi; istotny na gorących ścieżkach usługa-usługa. W Node.js
`HttpNativeServer` wiąże `AbortController` z `res.once('close', ...)`
(rozliczając limiter żądań ze statusem `499`, jeśli klient rozłączy się podczas
odczytu ciała żądania), ponownie wykorzystuje instancje `Request` bez ciała bez ich klonowania oraz
zapisuje małe odpowiedzi HTTP `200` `application/json` dla `/netron/invoke`
(`<= 4096` znaków, bez `content-encoding`) bezpośrednio do
`ServerResponse` z obsługą backpressure zamiast zawijać je w Web
`ReadableStream`.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz wypychania danych z serwera (server-push: subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (uwierzytelnienie wykonywane raz na połączenie,
  wielokrotnie używane w wielu wywołaniach).
- Zależy Ci na niskim narzucie na wywołanie z poziomu przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje
limit połączeń na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja odbywa się serwer-serwer wewnątrz klastra, w sieci prywatnej.
- Potrzebujesz najniższego możliwego opóźnienia.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość serwerów proxy obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na
tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar,
  CLI ↔ demon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego poprzez uprawnienia systemu plików.
- Chcesz zerowego narzutu TCP/TLS.

Ograniczenie: wyłącznie w obrębie tego samego hosta. CLI Omnitron używa gniazd Unix do
komunikacji z lokalnymi nadzorcami (supervisors).

## Opcje transportów — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólną bazę `TransportOptions`
(`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja               | Domyślnie              | Efekt                                           |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Miejsce nasłuchiwania (ustawiane przez `options` serwera) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do powiązania                         |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Twardy limit rozmiaru przychodzącego pakietu, sprawdzany przed dekodowaniem |
| `connectTimeout`    | `10_000`               | Limit czasu nawiązania transportu i powitania peerów, po stronie klienta i serwera |
| `requestTimeout`    | `5_000` (bazowy); `30_000` w `HttpNativeServer` (`0` wyłącza) | Limit czasu na pojedyncze żądanie |
| `streamTimeout`     | `60_000` (w `NetronOptions`) | Limit czasu bezczynnego strumienia (`NetronReadableStream` odczytuje `NetronOptions.streamTimeout`, a nie opcje konkretnego transportu `TransportOptions`) |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive                  |
| `compression`       | `false`                | Włącza kompresję komunikatów                    |

Opcje specyficzne dla transportu nakładają się na powyższe:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłącza algorytm Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Nie ma** ujednoliconej opcji `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — takie nazwy nie istnieją; używaj właściwych
nazw podanych wyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do nasłuchiwaczy obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno czasowe wspólne dla obu transportów. Limiter ma również jedno stałe okno globalne dla wszystkich klientów. Każde okno rozpoczyna się od pierwszego zaakceptowanego żądania i resetuje po upływie `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP rezerwuje jedną jednostkę przed odczytaniem ciała żądania. Wsad (batch) N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli wsad przekracza pozostały limit, samo żądanie przychodzące i tak się liczy, a żaden handler nie zostaje uruchomiony. Otwarcie WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania będące już w trakcie realizacji mogą zostać ukończone, gdy okno jest pełne.

Domyślnym kluczem jest zdalny adres gniazda. Włącz `trustProxy` tylko na nasłuchiwaczu osiągalnym wyłącznie przez zaufane proxy, które nadpisuje nagłówki przekazywania przy zwykłych żądaniach i uaktualnieniach (upgrades). Żądanie HTTP lub upgrade po wyczerpaniu limitu otrzymuje status `429` oraz nagłówek `Retry-After` w sekundach (który `HttpClient` parsuje do `retryAfterMs` bez ponownego wysyłania żądania; domyślna polityka współdzielonego `RetryManager` wymaga `idempotent: true`, zanim automatycznie ponowi żądanie po HTTP `429`, ponieważ handler może zwrócić `429` już po zatwierdzeniu zapisu). Gdy zarówno okno per klient, jak i okno globalne wyczerpią się jednocześnie, limiter zlicza odrzucenie raz w `clientRefusals` bez zużywania żadnego budżetu, raportuje `limit: maxRequests` i oblicza `resetAt = Math.max(client.resetAt, global.resetAt)`, tak aby `retryAfter` obejmował oba okna.

Wywołaj `requestLimiter.getStats()`, aby sprawdzić bieżące sumy przyjęć w polu `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (zliczające jednostki kosztu przyjęte/zwrócone oraz odrzucenia od momentu utworzenia lub ostatniego `destroy()`, które zeruje wszystkie cztery liczniki do `0`). Na nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości (rate-limit) Netron. Strumień, który nie może dostarczyć kolejnej ramki, albo peer, który kontynuuje wysyłanie mimo wciąż oczekującego odrzucenia, zamyka połączenie kodem WebSocket 1013. Obsłuż takie zamknięcie za pomocą ograniczonego backoffu przy ponownym łączeniu. Klucz znajdujący się na opcjonalnej liście `whitelist` omija oba limity. Oddzielne procesy demonów utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po przejściu kontroli transportu.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz `maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące powitania przychodzące również zajmują dostępne zasoby. Wychodzące uchwyty peerów HTTP także wliczają się do limitu; przychodzące żądania HTTP korzystają z limitów swojego middleware transportowego. Przed aktualizacją ze starszej wersji, w której ustawienia te jedynie emitowały ostrzeżenie, skonfiguruj limity na podstawie zmierzonej szczytowej współbieżności.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczby połączeń przypadające na peera oraz łączne sumy bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuceniu uzgadniania (handshake) oraz zamknięciu, w tym również dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

Identyfikator peera to tożsamość routingowa, **a nie uwierzytelnianie**. Przychodzące powitania nie mogą zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego współbieżnie uwierzytelnionego podmiotu; przed ponownym użyciem tej samej tożsamości na tym samym serwerze rozłącz stare połączenie. Identyfikatory są ograniczone do 256 znaków bez białych znaków ani znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie `connectTimeout`.

Netron zarządza ponownym łączeniem wraz z uzgadnianiem połączenia peera (handshake). Ponowne łączenie na poziomie surowego transportu jest wyłączone dla gniazd należących do Netron, co zapobiega powstawaniu konkurujących pętli odzyskiwania. Zatrzymanie Netron anuluje oczekujące uzgadniania oraz próby ponownego połączenia; spóźnione wyniki są zamykane.

Uruchomienie kończy się powodzeniem tylko wtedy, gdy każdy skonfigurowany transport serwerowy jest dostępny i został uruchomiony. Jeśli którykolwiek listener zawiedzie, Netron czeka na zakończenie pozostałych fabryk, a następnie zamyka wszystkie utworzone listenery i połączenia tą samą ścieżką czyszczenia co `stop()`. Spóźniona fabryka nie może pozostawić otwartego gniazda po nieudanym uruchomieniu. Gotowość WebSocket oczekuje na natywny listener, w tym na rozwiązanie nazwy hosta i zewnętrzny serwer HTTP. Błędy powiązania (bind) odrzucają uruchomienie zamiast zwracać gotowy adapter. Port `0`, w opcjach lub w adresie `ws://host:0`, prosi system operacyjny o przydzielenie wolnego portu; nigdy nie wybiera domyślnego portu protokołu.
Równoległe wywołanie `stop()` dołącza do tego cyklu życia; nowe `start()` lub `connect()` jest odrzucane podczas trwania czyszczenia. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamykania jest raportowany, a nie traktowany jako czyste zatrzymanie. Pozostałe zasoby nadal są zwalniane; listenery, których zamknięcie się nie powiodło, pozostają zarejestrowane, aby `stop()` mogło ponowić próbę. `start()` nie może zgłosić gotowości, jeśli pozostał listener po niekompletnym czyszczeniu. Przed ponowną próbą sprawdź pierwotny błąd uruchomienia oraz wszelkie błędy czyszczenia.

Trwałe połączenia RPC pozostają wydzierżawione aż do rozłączenia. Rozmiar puli, czyszczenie bezczynnych połączeń oraz opcje heartbeat puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio przez `connectionManager`; nie tworzą one dodatkowych gniazd RPC ani nie usuwają bezczynnego w inny sposób trwałego peera. `ConnectionManager` anuluje nieaktualne sondy kondycji przy pobraniu/pozyskaniu/błędzie/zamknięciu, serializuje zamykanie transportu (czekając w `stop()` na połączenia będące już w trakcie zamykania), ponownie weryfikuje kandydatów bezczynności po zdarzeniu `connection:idle` oraz izoluje wyjątki listenerów. `BaseConnection` przekazuje zdekodowany pakiet binarny bezpośrednio do jedynego listenera `BinaryTransportAdapter` → `RemotePeer` bez ponownego kodowania, jednocześnie dostarczając uporządkowane zdarzenia `'packet'` / `'message'`, gdy zarejestrowane są dodatkowe listenery. Za utrzymanie żywotności odpowiada keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`. Zakończ TLS na load balancerze, ingressie lub reverse proxy przed procesem — HTTP i WebSocket przechodzą przez nie bez problemu. W przypadku TCP między hostami uruchom ruch w sieci prywatnej lub przez tunel.

Gniazda Unix nie wymagają szyfrowania transportu; kontrolę dostępu zapewniają uprawnienia systemu plików.

## Ta sama usługa, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

Nic w kodzie usługi. Ta sama logika dyspozycji, ta sama autoryzacja wywołań i to samo mapowanie błędów (HTTP dodatkowo wykonuje `MiddlewarePipeline`). Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może używać wyłącznie HTTP i WebSocket.
- **Metody strumieniujące** (zwracające `AsyncIterable<T>`) wymagają WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się między wywołaniami. Początkowe poświadczenie jest ponownie weryfikowane przed każdym wywołaniem; unieważnienie oraz zmiany ról nie są zamrażane w momencie nawiązania połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty są rozszerzalne za pomocą wtyczek. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Możesz dodać własny, implementując interfejs transportu i rejestrując go **na instancji**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` rzuca `NotFound`, jeśli nazwa nie została wcześniej zarejestrowana, więc kolejność tych dwóch wywołań ma znaczenie.

Rejestruj niestandardowe transporty na każdej instancji Netron, która je obsługuje. Instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów w różnych środowiskach uruchomieniowych {#cross-runtime-transport-availability}

| Środowisko   | HTTP | WebSocket | TCP | Unix |
| ------------ | ---- | --------- | --- | ---- |
| Node         | ✓    | ✓         | ✓   | ✓    |
| Bun          | ✓    | ✓         | ✓   | ✓    |
| Deno         | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka | ✓    | ✓         | —   | —    |

Świeża instancja `Netron` ma już zarejestrowane `tcp`, `ws`/`websocket` oraz `unix`. **HTTP nigdy nie jest rejestrowane automatycznie** — zarejestruj je na instancji przed uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Dla przeglądarek użyj [klienta przeglądarkowego Netron](../../frontend/netron/browser.md).

## Błędy HTTP i terminy wykonania (deadlines) {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP zgodnie z tym samym kontraktem `netron-protocol`. Kody numeryczne, zapisane jako ciągi dziesiętne oraz współdzielone kody symboliczne zachowują swoją kategorię na ścieżkach peera, połączenia bezpośredniego oraz wskazówek per żądanie (per-request-hint). Nieznane symbole aplikacji pozostają w `details.errorCode`, przy czym kategorią staje się status błędu HTTP. Nagłówki żądania, korelacji i śledzenia (trace) zostają zachowane po dekodowaniu. Odmowa 401/403 nie może zostać zamieniona w błąd wewnętrzny ani w awarię podlegającą ponowieniu.

Termin wykonania żądania obejmuje zarówno nagłówki odpowiedzi, jak i odczyt jej treści. Na serwerze HTTP efektywny termin wywołania to mniejsza dodatnia wartość spośród `requestTimeout` oraz `hints.timeout` wywołującego (ograniczona do `2_147_483_647` ms; `requestTimeout: 0` wyłącza limit po stronie serwera, przy czym dodatnie wskazówki wywołującego nadal obowiązują). Elementy sekwencyjnego wsadu (batch) mierzą swój termin od początku wsadu i zachowują kolejność podczas wycofywania poprzednika, który przekroczył czas. Zarówno wywołania szybkiej ścieżki (fast-path), jak i middleware udostępniają `signal` (`AbortSignal`) oraz `deadline` (lokalny zegar `performance.now()`) w `getCurrentInvocationContext()` oraz `NetronMiddlewareContext`, sprawdzając anulowanie wokół middleware, handlerów oraz operacji `yield` generatorów asynchronicznych; przerwane handlery pozostają śledzone w `finishing`, dzięki czemu `HttpServer.drain()` czeka na ich zakończenie (aż do upływu limitu czasu opróżniania). Klienci HTTP Netron dla Node (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) automatycznie dziedziczą `signal`/`deadline` wywołania nadrzędnego, przesyłają w sieci jedynie pozostały względny czas `hints.timeout` oraz wymuszają `redirect: 'error'` dla żądań POST kierowanych na `/netron/invoke`. Każde współbieżne żądanie ma własny kontroler anulowania; zamknięcie połączenia anuluje wszystkie oczekujące żądania. Prawidłowe żądanie wysłane przez `connection.send()` propaguje błędy transportu i zdalne odmowy do wywołującego. Przekroczenie limitu czasu oznacza, że potwierdzenie nie zostało odebrane, a nie że zdalna mutacja została cofnięta.

## Antywzorce {#anti-patterns}

- **Domyślne wiązanie wszystkich czterech transportów.** Każdy otwarty transport to osobny port i powierzchnia ataku. Wiąż tylko to, co jest potrzebne.
- **HTTP dla gorących ścieżek komunikacji między usługami.** Dominuje tu narzut ramkowania na każde wywołanie. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który łączy się, wykonuje jedno wywołanie i rozłącza się, za każdym razem ponosi koszt nawiązania połączenia. HTTP jest prostsze.
- **Pozostawianie domyślnego limitu pakietu na poziomie 16 MiB.** Zmniejsz `maxPacketSize` (oraz `maxRequestSize` w HTTP) do rozmiaru, którego faktycznie wymaga Twój kontrakt — chroni to przed przypadkowym zwielokrotnieniem zużycia pamięci na transportach z niezaufanymi peerami.
