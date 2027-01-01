---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybierać i jak konfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Transporty {#transports}

Transport to protokół sieciowy, którym komunikuje się Netron. Wbudowane są cztery;
każdy jest opcjonalny. Ta sama klasa `@Service` jest dostępna przez dowolny
powiązany transport, z tą samą konwencją wywołań i tym samym stosem
middleware.

## Cztery transporty {#the-four-transports}

| Transport  | Najlepsze zastosowanie                              | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | --------------------------------------------------- | ---------- | ------------- | --------------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy | Średnie | Niska–średnia | Nie         |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów   | Niskie     | Wysoka        | Tak             |
| TCP        | Komunikacja między usługami wewnątrz klastra        | Najniższe  | Najwyższa     | Tak             |
| Unix       | Sidecary, CLI ↔ daemon, lokalne IPC o niskim narzucie | Najniższe | Najwyższa    | Tak             |

## Konfiguracja transportów {#configuring-transports}

Zarejestruj transporty w instancji `Netron` aplikacji **przed
uruchomieniem**. `registerTransportServer` zapisuje konfigurację serwera;
`app.start()` uruchamia zarejestrowane nasłuchy:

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
Powiązane zostają wyłącznie uruchomione transporty. Opublikowana usługa bez ograniczeń
jest dostępna przez każdy powiązany transport. Jej zdalną powierzchnię API można
ograniczyć w deklaracji usługi lub jej składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia API jest częścią wspólną ograniczeń usługi i składowej.
Pominięcie `transports` nie dodaje żadnych ograniczeń; `[]` odrzuca wszystkie zdalne transporty.
`ws` jest normalizowane do `websocket`. Niestandardowe transporty używają wartości
`name` ze swojej implementacji, a nie etykiety nasłuchu. Nieprawidłowe deklaracje kończą się błędem podczas publikacji.
Ograniczenia nie uruchamiają nasłuchów ani nie zastępują uwierzytelniania i uprawnień.

To serwer określa transport przychodzący. Nagłówek żądania ani argument RPC
nie mogą wybrać innej tożsamości transportu. Wywołania i wsady (batche) HTTP, trwałe
wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Mechanizm
odkrywania (discovery), OpenAPI oraz zwracane zagnieżdżone interfejsy usług odzwierciedlają odpowiednią powierzchnię API;
wywołanie znanej nazwy usługi lub identyfikatora definicji nie pozwala jej obejść. Zaufane
wywołania w ramach tego samego procesu pozostają operacjami lokalnymi.

Jeśli odkrywanie interfejsu zostanie odrzucone przez ograniczenie transportu, klient otrzymuje
taką samą odpowiedź o nieznalezieniu usługi jak w przypadku nieznanej usługi. Serwer zapisuje
w logach ostrzeżenie zawierające żądaną usługę, ID peera oraz rzeczywisty transport przychodzący,
dzięki czemu operatorzy mogą odróżnić odrzuconą trasę od brakującej publikacji bez
ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje zawierają opcjonalne ograniczenia transportu. Brama nie może
ich rozszerzyć; definicje od starszych publikujących bez tych pól pozostają
nieograniczone pod względem transportu. Zdalne przekazywanie wymaga również jawnej konfiguracji
[ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy
  potrzebujesz strumieniowania lub długotrwałych sesji.)
- Między klientem a serwerem znajduje się reverse proxy (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej
  konfiguracji.
- Zależy Ci na endpointach, które można debugować za pomocą curl.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny przy
ruchu generowanym przez użytkowników; istotny na gorących ścieżkach komunikacji między usługami. W środowisku Node.js
`HttpNativeServer` wiąże `AbortController` z `res.once('close', ...)`
(rozliczając limiter żądań ze statusem `499`, jeśli klient rozłączy się podczas
odczytywania ciała żądania), ponownie wykorzystuje bezciałowe instancje `Request` bez klonowania oraz
zapisuje małe odpowiedzi HTTP `200` `application/json` z `/netron/invoke`
(`<= 4096` znaków, bez `content-encoding`) bezpośrednio do
`ServerResponse` z obsługą opróżniania bufora przy przeciwciśnieniu (backpressure) zamiast owijać je w obiekt Web
`ReadableStream`.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz mechanizmu server-push (subskrypcje, długotrwałe strumienie zdarzeń).
- Potrzebujesz trwałych sesji (uwierzytelnienie konfigurowane raz na połączenie
  i wykorzystywane ponownie w wielu wywołaniach).
- Zależy Ci na niskim narzucie na wywołanie z poziomu przeglądarki.

Koszt: utrzymywanie stanu połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje
limit połączeń przypadających na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja odbywa się między serwerami wewnątrz klastra, w sieci prywatnej.
- Potrzebujesz możliwie najniższych opóźnień.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość serwerów proxy
  obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane w ramach
tego połączenia; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz gniazda Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar,
  CLI ↔ daemon).
- Chcesz kontrolować dostęp na poziomie systemu operacyjnego za pomocą uprawnień systemu plików.
- Chcesz zerowego narzutu TCP/TLS.

Ograniczenie: wyłącznie w obrębie tego samego hosta. CLI Omnitron używa gniazd Unix do
komunikacji z lokalnymi supervisorami.

## Opcje transportów — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólny typ bazowy `TransportOptions`
(`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja               | Domyślnie              | Działanie                                       |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Gdzie nasłuchiwać (ustawiane przez `options` serwera) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do powiązania     |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Twardy limit rozmiaru pakietu przychodzącego, sprawdzany przed dekodowaniem |
| `connectTimeout`    | `10_000`               | Limit czasu na nawiązanie transportu i powitanie peera, po stronie klienta i serwera |
| `requestTimeout`    | `5_000` (baza); `30_000` w `HttpNativeServer` (`0` wyłącza) | Limit czasu na żądanie |
| `streamTimeout`     | `30_000`               | Limit czasu bezczynności strumienia             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive      |
| `compression`       | `false`                | Włącza kompresję wiadomości                     |

Na wierzch nakładane są opcje specyficzne dla danego transportu:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłączenie algorytmu Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Nie ma** ujednoliconej opcji `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — takie nazwy nie istnieją; używaj rzeczywistych
nazw podanych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do nasłuchów obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno czasowe współdzielone między oboma transportami. Limiter posiada również stałe okno globalne dla wszystkich klientów. Każde okno rozpoczyna się wraz z pierwszym zaakceptowanym żądaniem i resetuje się po upływie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem ciała żądania. Wsad (batch) złożony z N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli wsad przekroczy pozostały limit, żądanie przychodzące i tak zostaje zliczone, a żaden handler nie zostaje uruchomiony. Otwarcie połączenia WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania będące już w toku mogą zostać dokończone, gdy okno jest pełne.

Domyślnym kluczem jest adres zdalnego gniazda. Włączaj `trustProxy` wyłącznie na nasłuchu dostępnym jedynie przez zaufane proxy, które nadpisuje nagłówki przekierowania przy zwykłych żądaniach oraz żądaniach upgrade. Wyczerpane żądanie HTTP lub upgrade otrzymuje kod `429` oraz nagłówek `Retry-After` w sekundach (który `HttpClient` parsuje do `retryAfterMs` bez wysyłania drugiego żądania; domyślna polityka współdzielonego `RetryManager` wymaga `idempotent: true` przed automatycznym ponowieniem HTTP `429`, ponieważ handler może zwrócić `429` po zatwierdzeniu zapisu). Gdy zarówno okno per klient, jak i okno globalne wyczerpią się jednocześnie, limiter zlicza odrzucenie jednokrotnie w ramach `clientRefusals` bez zużywania żadnego z budżetów, zwraca `limit: maxRequests` i wylicza `resetAt = Math.max(client.resetAt, global.resetAt)`, tak aby `retryAfter` obejmowało oba okna.

Wywołaj `requestLimiter.getStats()`, aby sprawdzić bieżące sumy przyjęć w polu `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (zliczające przyjęte/zwrócone jednostki kosztu oraz odrzucenia od utworzenia obiektu lub ostatniego wywołania `destroy()`, które zeruje wszystkie cztery liczniki do `0`). W nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer wysyłający kolejne dane w trakcie oczekiwania na obsługę odrzucenia zamykają połączenie z kodem WebSocket 1013. Takie zamknięcie należy obsłużyć przy użyciu ograniczonego opóźnienia ponownego łączenia (backoff). Klucz znajdujący się na opcjonalnej liście `whitelist` omija oba limity. Osobne procesy daemona utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po przyjęciu żądania przez warstwę transportu.

## Limity i cykl życia połączeń {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz
`maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące
przychodzące powitania zajmują dostępną pulę. Wychodzące uchwyty peerów HTTP również są wliczane;
przychodzące żądania HTTP korzystają z limitów swojego middleware transportowego. Przed aktualizacją
ze starszej kompilacji, w której te ustawienia powodowały jedynie emisję ostrzeżenia, skonfiguruj limity
na podstawie zmierzonej szczytowej współbieżności.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczniki na peera
oraz sumy bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuconym uzgodnieniu połączenia (handshake)
oraz zamknięciu, w tym dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

ID peera jest tożsamością routingu, **a nie uwierzytelnieniem**. Przychodzące powitania nie mogą
zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego
równocześnie uwierzytelnionego podmiotu; rozłącz stare połączenie przed ponownym użyciem
jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez
białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w ramach
`connectTimeout`.

Netron zarządza ponownym łączeniem wraz z uzgadnianiem połączenia peera (handshake). Ponowne łączenie na poziomie surowego transportu
jest wyłączone dla gniazd należących do Netron, co zapobiega powstawaniu konkurujących pętli odzyskiwania połączenia. Zatrzymanie
Netron anuluje oczekujące handshake'i i próby ponownego połączenia; spóźnione wyniki są zamykane.

Uruchomienie kończy się powodzeniem tylko wtedy, gdy każdy skonfigurowany transport serwerowy jest dostępny i został
uruchomiony. Jeśli którykolwiek nasłuch zawiedzie, Netron czeka na zakończenie pracy pozostałych fabryk,
a następnie zamyka wszystkie utworzone nasłuchy i połączenia tą samą ścieżką czyszczenia
co `stop()`. Spóźniona fabryka nie może pozostawić otwartego gniazda po nieudanym uruchomieniu.
Gotowość WebSocket oczekuje na natywny nasłuch, w tym na rozwiązanie nazwy hosta i
zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy
adapter. Port `0`, w opcjach lub w adresie `ws://host:0`, prosi system operacyjny o przydzielenie wolnego
portu; nigdy nie wybiera domyślnego portu protokołu.
Równoległe wywołanie `stop()` dołącza do tego cyklu życia; nowe wywołanie `start()` lub `connect()` zostaje odrzucone,
dopóki trwa czyszczenie. Konfiguracja pozostaje dostępna na potrzeby ponownej próby.

Błąd zamknięcia jest raportowany, a nie traktowany jako czyste zatrzymanie. Pozostałe zasoby
nadal są zwalniane; wadliwe nasłuchy pozostają zarejestrowane, aby `stop()` mógł ponowić próbę.
`start()` nie może zgłosić gotowości przy nasłuchu pozostałym po niepełnym czyszczeniu.
Przed ponowną próbą sprawdź pierwotny błąd uruchomienia oraz ewentualne błędy czyszczenia.

Trwałe połączenia RPC pozostają wydzierżawione aż do rozłączenia. Opcje rozmiaru puli, czyszczenia bezczynnych połączeń
oraz heartbeat puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio
przez `connectionManager`; nie tworzą dodatkowych gniazd RPC ani nie usuwają
bezczynnego w danym momencie trwałego peera. `ConnectionManager` anuluje nieaktualne sondy
stanu podczas pobierania/pozyskiwania/błędu/zamknięcia, serializuje operacje zamykania transportów (czekając na
już zamykane połączenia w `stop()`), ponownie sprawdza kandydatów bezczynności po zdarzeniu
`connection:idle` oraz izoluje wyjątki listenerów. `BaseConnection` przekazuje
zdekodowany pakiet binarny bezpośrednio do jedynego listenera `BinaryTransportAdapter` → `RemotePeer`
bez ponownego kodowania, jednocześnie dostarczając uporządkowane zdarzenia `'packet'` /
`'message'`, gdy zarejestrowane są dodatkowe listenery. Za utrzymanie żywotności połączenia odpowiada keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`. Terminację TLS należy realizować na load balancerze, ingressie lub reverse proxy przed procesem — HTTP i WebSocket przechodzą przez nie bezproblemowo. W przypadku TCP między hostami ruch należy kierować przez sieć prywatną lub tunel.

Gniazda Unix nie wymagają szyfrowania transportu; kontrolę dostępu zapewniają tu uprawnienia systemu plików.

## Ten sam serwis, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

W kodzie serwisu — nic. Ta sama logika dystrybucji wywołań, ten sam stos middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może używać wyłącznie HTTP i WebSocket.
- **Metody strumieniowe** (zwracające `AsyncIterable<T>`) wymagają WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się pomiędzy wywołaniami. Początkowe poświadczenia są ponownie walidowane przed każdym wywołaniem; cofnięcie uprawnień i zmiany ról nie są zamrażane w momencie nawiązania połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty są rozszerzalne. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Własny transport można dodać, implementując interfejs transportu i rejestrując go **na instancji**:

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

`registerTransportServer` zgłasza błąd `NotFound`, jeśli nazwa nie została wcześniej zarejestrowana, więc kolejność obu wywołań ma znaczenie.

Niestandardowe transporty należy rejestrować na każdej instancji Netron, która je obsługuje. To instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów w poszczególnych środowiskach uruchomieniowych {#cross-runtime-transport-availability}

| Środowisko   | HTTP | WebSocket | TCP | Unix |
| ------------ | ---- | --------- | --- | ---- |
| Node         | ✓    | ✓         | ✓   | ✓    |
| Bun          | ✓    | ✓         | ✓   | ✓    |
| Deno         | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka | ✓    | ✓         | —   | —    |

Nowa instancja `Netron` ma już zarejestrowane `tcp`, `ws`/`websocket` oraz `unix`. **HTTP nigdy nie jest rejestrowane automatycznie** — należy je zarejestrować na instancji przed uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przypadku przeglądarek użyj [klienta Netron dla przeglądarki](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP za pomocą tego samego kontraktu `netron-protocol`. Kody numeryczne, ciągi dziesiętne oraz współdzielone kody symboliczne zachowują swoją kategorię na ścieżkach peera, bezpośredniego połączenia oraz wskazówek dla pojedynczego żądania. Nieznane symbole aplikacji pozostają w `details.errorCode`, a jako kategoria przyjmowany jest status błędu HTTP. Nagłówki żądania, korelacji i śledzenia zostają zachowane podczas dekodowania. Odmowa 401/403 nie może zostać zamieniona w błąd wewnętrzny ani w awarię kwalifikującą się do ponowienia.

Limit czasu żądania obejmuje zarówno nagłówki odpowiedzi, jak i odczyt ciała odpowiedzi. Po stronie serwera HTTP efektywny limit czasu wywołania stanowi krótsza z dodatnich wartości `requestTimeout` oraz `hints.timeout` przekazanej przez wywołującego (ograniczona do `2_147_483_647` ms; `requestTimeout: 0` wyłącza limit po stronie serwera, przy czym dodatnie wskazówki wywołującego nadal obowiązują). Kolejne elementy wsadu mierzą swój limit czasu od początku wsadu i zachowują kolejność podczas wycofywania poprzednika, który przekroczył limit czasu. Zarówno wywołania na szybkiej ścieżce, jak i przez middleware udostępniają `signal` (`AbortSignal`) oraz `deadline` (lokalny zegar `performance.now()`) w `getCurrentInvocationContext()` i `NetronMiddlewareContext`, sprawdzając anulowanie wokół middleware, handlerów oraz kolejnych operacji yield generatorów asynchronicznych; przerwane handlery pozostają śledzone w `finishing`, dzięki czemu `HttpServer.drain()` czeka na ich zakończenie (do limitu czasu opróżniania). Klienci HTTP Netron dla Node (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) automatycznie dziedziczą `signal`/`deadline` nadrzędnego wywołania, przesyłają przez sieć wyłącznie pozostały względny `hints.timeout` i wymuszają `redirect: 'error'` dla żądań POST na `/netron/invoke`. Każde współbieżne żądanie ma własny kontroler anulowania; zamknięcie połączenia anuluje wszystkie oczekujące żądania. Poprawne żądanie wysłane przez `connection.send()` propaguje błędy transportu i zdalne odmowy do wywołującego. Przekroczenie limitu czasu oznacza brak potwierdzenia, a nie cofnięcie zdalnej mutacji.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport to dodatkowy port i powierzchnia ataku. Binduj wyłącznie te, które są potrzebne.
- **HTTP na gorących ścieżkach komunikacji między serwisami.** Dominuje tu narzut ramkowania na każde wywołanie. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który łączy się, wykonuje jedno wywołanie i rozłącza, za każdym razem płaci kosztem nawiązania połączenia. HTTP jest prostsze.
- **Pozostawianie limitu rozmiaru pakietu na domyślnej wartości 16 MiB.** Dostosuj `maxPacketSize` (oraz `maxRequestSize` w HTTP) w dół do rzeczywistych wymagań swojego kontraktu — chroni to przed przypadkową amplifikacją pamięci na transportach z niezaufanymi peerami.
