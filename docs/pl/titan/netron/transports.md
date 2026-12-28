---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybrać i jak skonfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Transporty {#transports}

Transport to protokół sieciowy, którym komunikuje się Netron. Cztery są wbudowane; każdy wymaga jawnego włączenia (opt-in). Ta sama klasa `@Service` jest dostępna przez dowolny powiązany transport, z taką samą konwencją wywołań i takim samym stosem middleware.

## Cztery transporty {#the-four-transports}

| Transport  | Najlepszy do                                          | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | ----------------------------------------------------- | ---------- | ------------- | --------------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy | Średnie | Niska–średnia | Nie             |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów     | Niskie     | Wysoka        | Tak             |
| TCP        | Komunikacja między usługami wewnątrz klastra          | Najniższe  | Najwyższa     | Tak             |
| Unix       | Sidecary, CLI ↔ daemon, lokalne IPC o niskim narzucie | Najniższe  | Najwyższa     | Tak             |

## Konfiguracja transportów {#configuring-transports}

Rejestruj transporty w instancji `Netron` aplikacji **przed uruchomieniem**. `registerTransportServer` zapisuje konfigurację serwera; `app.start()` uruchamia zarejestrowane nasłuchy:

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

`registerTransportServer(name, { name, options })` przyjmuje klucz transportu, etykietę serwera oraz obiekt `options` (`{ host?, port?, path?, … }`). Powiązane zostają wyłącznie te transporty, które uruchomisz. Opublikowana usługa bez ograniczeń jest dostępna przez każdy powiązany transport. Jej zdalną powierzchnię możesz ograniczyć w deklaracji usługi lub składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia stanowi część wspólną ograniczeń usługi i składowej. Pominięcie `transports` nie dodaje żadnych ograniczeń; `[]` blokuje wszystkie transporty zdalne. `ws` jest normalizowane do `websocket`. Transporty niestandardowe używają właściwości `name` swojej implementacji, a nie etykiety listenera. Nieprawidłowe deklaracje kończą się błędem podczas publikacji. Ograniczenia nie uruchamiają listenerów ani nie zastępują uwierzytelniania i uprawnień.

Serwer określa transport wejściowy. Nagłówek żądania ani argument RPC nie mogą wybrać innej tożsamości transportu. Wywołania i wsady HTTP, trwałe wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Mechanizm discovery, OpenAPI oraz zwracane interfejsy zagnieżdżonych usług pokazują odpowiednią powierzchnię; wywołanie znanej nazwy usługi lub identyfikatora definicji nie pozwala jej obejść. Zaufane wywołania w obrębie tego samego procesu pozostają operacjami lokalnymi.

Jeśli wykrywanie interfejsu zostanie zablokowane przez ograniczenie transportu, klient otrzyma tę samą odpowiedź o nieznalezieniu usługi co w przypadku nieznanej usługi. Serwer zapisuje w logach ostrzeżenie z żądaną usługą, identyfikatorem peera i rzeczywistym transportem wejściowym, dzięki czemu operatorzy mogą odróżnić zablokowaną trasę od brakującej publikacji bez ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje zawierają opcjonalne ograniczenia transportowe. Bramka nie może ich rozszerzyć; definicje od starszych publikujących bez tych pól pozostają bez ograniczeń transportowych. Zdalne przekazywanie wymaga również jawnego [ACL bramki](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy potrzebujesz strumieniowania lub długotrwałych sesji.)
- Między klientem a serwerem znajduje się reverse proxy (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej konfiguracji.
- Zależy Ci na endpointach łatwych do debugowania za pomocą curl.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny przy ruchu generowanym przez ludzi; istotny w gorących ścieżkach komunikacji między usługami.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz komunikacji server-push (subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (jednorazowa konfiguracja uwierzytelniania na połączenie, współdzielona między wieloma wywołaniami).
- Zależy Ci na niskim narzucie na wywołanie z poziomu przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje limit połączeń na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja odbywa się między serwerami wewnątrz klastra, w sieci prywatnej.
- Potrzebujesz najniższego możliwego opóźnienia.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość proxy obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar, CLI ↔ daemon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego poprzez uprawnienia systemu plików.
- Zależy Ci na zerowym narzucie TCP/TLS.

Ograniczenie: wyłącznie w obrębie tego samego hosta. Narzędzie CLI Omnitron używa gniazd Unix do komunikacji z lokalnymi nadzorcami.

## Opcje transportu — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólną bazę `TransportOptions` (`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja               | Wartość domyślna       | Działanie                                       |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Miejsce nasłuchu (ustawiane przez `options` serwera) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do powiązania     |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Twardy limit pakietu przychodzącego, sprawdzany przed dekodowaniem |
| `connectTimeout`    | `10_000`               | Limit czasu na ustanowienie transportu i powitanie peera, po stronie klienta i serwera |
| `requestTimeout`    | `5_000`                | Limit czasu na pojedyncze żądanie               |
| `streamTimeout`     | `30_000`               | Limit czasu dla bezczynnego strumienia          |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive      |
| `compression`       | `false`                | Włącza kompresję wiadomości                     |

Opcje specyficzne dla transportu nakładają się na powyższą warstwę:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłączenie algorytmu Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Nie ma **żadnej** ujednoliconej opcji `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — te nazwy nie istnieją; używaj prawdziwych nazw wymienionych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do listenerów obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno współdzielone między oboma transportami. Limiter ma również stałe okno dla wszystkich klientów. Każde okno rozpoczyna się od pierwszego zaakceptowanego żądania i resetuje się po upływie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem treści żądania. Wsad złożony z N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli wsad przekracza pozostały limit, żądanie przychodzące nadal się wlicza, a żaden handler nie zostaje uruchomiony. Otwarcie WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania będące już w trakcie przetwarzania mogą zostać zakończone, gdy okno jest pełne.

Domyślnym kluczem jest zdalny adres gniazda. Włącz `trustProxy` tylko na listenerze dostępnym wyłącznie przez zaufane proxy, które nadpisuje nagłówki przekazywania przy zwykłych żądaniach i aktualizacjach połączenia. Wyczerpane żądanie HTTP lub upgrade otrzymuje kod `429` oraz nagłówek `Retry-After` w sekundach. Na nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer, który nadal wysyła dane mimo oczekującej odmowy, zamyka się z kodem WebSocket 1013. Obsłuż to zamknięcie przy użyciu ograniczonego backoffu ponownego łączenia. Klucz na opcjonalnej liście `whitelist` omija oba limity. Oddzielne procesy daemon utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po dopuszczeniu przez transport.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz `maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące przychodzące powitania zajmują dostępną pojemność. Wychodzące uchwyty peerów HTTP również się wliczają; przychodzące żądania HTTP korzystają z limitów swojego middleware transportowego. Skonfiguruj limity na podstawie zmierzonej szczytowej współbieżności przed aktualizacją ze starszej wersji, w której ustawienia te emitowały wyłącznie ostrzeżenie.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczniki na peera oraz sumy bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuconym handshake'u oraz zamknięciu, w tym dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

Identyfikator peera to tożsamość routingu, **a nie uwierzytelnianie**. Przychodzące powitania nie mogą zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego równocześnie uwierzytelnionego podmiotu; rozłącz stare połączenie przed ponownym użyciem jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie `connectTimeout`.

Netron zarządza ponownym łączeniem wraz z handshake'iem peera. Surowe ponowne łączenie na poziomie transportu jest wyłączone dla posiadanych przez niego gniazd, co zapobiega konkurującym pętlom odzyskiwania. Zatrzymanie Netron anuluje oczekujące handshake'i i ponowne połączenia; spóźnione wyniki są zamykane.

Uruchomienie kończy się sukcesem tylko wtedy, gdy każdy skonfigurowany transport serwerowy jest dostępny i został uruchomiony. Jeśli którykolwiek listener zawiedzie, Netron czeka na zakończenie pozostałych fabryk, a następnie zamyka wszystkie utworzone listenery i połączenia tą samą ścieżką czyszczenia co `stop()`. Spóźniona fabryka nie może pozostawić gniazda po nieudanym uruchomieniu. Gotowość WebSocket czeka na natywny listener, w tym na rozwiązanie nazwy hosta i zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy adapter. Port `0`, w opcjach lub w adresie `ws://host:0`, prosi system operacyjny o wolny port; nigdy nie wybiera domyślnego portu protokołu.
Równoległe wywołanie `stop()` dołącza do tego cyklu życia; nowe `start()` lub `connect()` zostaje odrzucone podczas trwania czyszczenia. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamknięcia jest zgłaszany, a nie traktowany jako czyste zatrzymanie. Pozostałe zasoby nadal są zwalniane; nieudane listenery pozostają zarejestrowane, aby `stop()` mógł ponowić próbę. `start()` nie może zgłosić gotowości dla listenera pozostawionego przez niepełne czyszczenie. Sprawdź pierwotny błąd uruchomienia oraz wszelkie błędy czyszczenia przed ponowną próbą.

Trwałe połączenia RPC pozostają wydzierżawione aż do rozłączenia. Opcje rozmiaru puli, czyszczenia bezczynnych połączeń i heartbeatów puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio przez `connectionManager`; nie tworzą dodatkowych gniazd RPC ani nie usuwają bezczynnego trwałego peera. Za jego żywotność odpowiada mechanizm keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`. Terminację TLS wykonaj na load balancerze, ingressie lub reverse proxy przed procesem — HTTP i WebSocket przechodzą przez nie bezproblemowo. W przypadku TCP między hostami uruchamiaj ruch w sieci prywatnej lub w tunelu.

Gniazda Unix nie wymagają szyfrowania transportu; ich kontrolę dostępu zapewniają uprawnienia systemu plików.

## Ta sama usługa, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

Nic w kodzie usługi. Ta sama logika dystrybucji, ten sam stos middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może używać wyłącznie HTTP i WebSocket.
- **Metody strumieniujące** (zwracające `AsyncIterable<T>`) wymagają WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się między wywołaniami. Początkowe poświadczenie jest ponownie weryfikowane przed każdym wywołaniem; cofnięcie dostępu i zmiany ról nie są zamrożone w momencie połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty mają architekturę wtyczkową. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Dodaj własny, implementując interfejs transportu i rejestrując go **w instancji**:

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

Nowa instancja `Netron` ma już zarejestrowane transporty `tcp`, `ws`/`websocket` oraz `unix`.
**HTTP nigdy nie jest rejestrowany automatycznie** — zarejestruj go na instancji przed
uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przeglądarkach użyj [klienta Netron dla przeglądarki](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP zgodnie z tym samym
kontraktem `netron-protocol`. Kody numeryczne, ciągi dziesiętne oraz współdzielone kody symboliczne
zachowują swoją kategorię w ścieżkach węzła (peer), połączenia bezpośredniego oraz wskazówek na poziomie żądania.
Nieznane symbole aplikacji pozostają w polu `details.errorCode`, a kategorię
stanowi status błędu HTTP. Nagłówki żądania, korelacji i śledzenia (trace) są zachowywane podczas dekodowania.
Odmowa 401/403 nie może zostać przekształcona w błąd wewnętrzny ani w awarię kwalifikującą się do ponowienia.

Limit czasu żądania obejmuje zarówno nagłówki odpowiedzi, jak i odczyt jej treści. Każde
równoległe żądanie ma własny kontroler anulowania; zamknięcie połączenia
anuluje wszystkie oczekujące żądania. Poprawne żądanie wysłane przez `connection.send()`
propaguje awarie transportu i zdalne odmowy do wywołującego. Przekroczenie limitu czasu oznacza,
że nie otrzymano potwierdzenia — nie zaś, że zdalna mutacja została cofnięta.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport
  to kolejny port i dodatkowa powierzchnia ataku. Binduj tylko to, co jest potrzebne.
- **Używanie HTTP na gorących ścieżkach komunikacji między usługami.** Dominuje koszt
  ramkowania dla każdego wywołania. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który
  łączy się, wykonuje jedno wywołanie i rozłącza, za każdym razem ponosi koszt
  zestawienia połączenia. HTTP jest prostsze.
- **Pozostawienie limitu pakietu na domyślnych 16 MiB.** Zmniejsz
  `maxPacketSize` (oraz `maxRequestSize` w HTTP) do wartości, której Twój
  kontrakt rzeczywiście wymaga — chroni to przed niezamierzoną amplifikacją
  zużycia pamięci w transportach obsługujących niezaufane węzły.
