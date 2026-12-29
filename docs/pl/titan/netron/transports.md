---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybrać i jak skonfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Transporty {#transports}

Transport to protokół sieciowy (wire protocol), którym komunikuje się Netron. Wbudowane są cztery transporty; każdy z nich jest opcjonalny (opt-in). Ta sama klasa `@Service` jest dostępna przez dowolny powiązany transport, z tą samą konwencją wywołań i tym samym stosem middleware.

## Cztery transporty {#the-four-transports}

| Transport  | Najlepszy do                                              | Opóźnienie | Przepustowość | Streaming |
| ---------- | --------------------------------------------------------- | ---------- | ------------- | --------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy | Średnie    | Niska–średnia | Nie       |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów         | Niskie     | Wysoka        | Tak       |
| TCP        | Komunikacja service-to-service wewnątrz klastra           | Najniższe  | Najwyższa     | Tak       |
| Unix       | Sidecary, CLI ↔ daemon, lokalne IPC o niskim narzucie     | Najniższe  | Najwyższa     | Tak       |

## Konfiguracja transportów {#configuring-transports}

Zarejestruj transporty w instancji `Netron` aplikacji **przed uruchomieniem**. `registerTransportServer` zapisuje konfigurację serwera; `app.start()` uruchamia zarejestrowane listenery:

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

`registerTransportServer(name, { name, options })` przyjmuje klucz transportu, etykietę serwera oraz obiekt `options` (`{ host?, port?, path?, … }`). Powiązane zostają wyłącznie transporty, które uruchomisz. Opublikowana usługa bez ograniczeń jest dostępna przez każdy powiązany transport. Ogranicz jej zdalną powierzchnię (surface) w deklaracji usługi lub jej składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia to część wspólna ograniczeń usługi i jej składowej. Pominięcie `transports` nie dodaje żadnych ograniczeń; `[]` blokuje wszystkie zdalne transporty. `ws` jest normalizowane do `websocket`. Niestandardowe transporty używają `name` ze swojej implementacji, a nie etykiety listenera. Nieprawidłowe deklaracje kończą się błędem podczas publikacji. Ograniczenia nie uruchamiają listenerów ani nie zastępują uwierzytelniania i uprawnień.

O tym, jaki jest transport wejściowy (ingress), decyduje serwer. Nagłówek żądania ani argument RPC nie mogą wybrać innej tożsamości transportu. Wywołania i batche HTTP, trwałe wywołania metod oraz operacje na właściwościach egzekwują dokładnie tę samą granicę. Odkrywanie usług (discovery), OpenAPI i zwracane zagnieżdżone interfejsy usług pokazują odpowiadającą im powierzchnię; wywołanie znanej nazwy usługi lub ID definicji tego nie omija. Zaufane wywołania w obrębie procesu pozostają operacjami lokalnymi.

Jeśli odkrywanie interfejsu zostanie odrzucone przez ograniczenie transportu, klient otrzymuje taką samą odpowiedź o nieznalezieniu usługi jak w przypadku nieznanej usługi. Serwer zapisuje w logach ostrzeżenie zawierające żądaną usługę, identyfikator peera oraz faktyczny transport wejściowy, dzięki czemu operatorzy mogą odróżnić zablokowaną trasę od brakującej publikacji bez ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje przenoszą opcjonalne ograniczenia transportowe. Brama (gateway) nie może ich rozszerzyć; definicje od starszych publikujących bez tych pól pozostają nieograniczone pod względem transportu. Zdalne przekazywanie wymaga również jawnej [listy ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy potrzebujesz streamingu lub długotrwałych sesji.)
- Między klientem a serwerem znajduje się reverse proxy (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej konfiguracji.
- Zależy Ci na endpointach łatwych do debugowania za pomocą curl.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny dla ruchu sterowanego przez człowieka; istotny dla gorących ścieżek service-to-service. W Node.js `HttpNativeServer` zapisuje małe odpowiedzi HTTP `200` `application/json` dla `/netron/invoke` (`<= 4096` znaków, bez `content-encoding`) bezpośrednio do `ServerResponse` z obsługą backpressure draining zamiast opakowywać je w Web `ReadableStream`.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz mechanizmu server-push (subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (uwierzytelnianie konfigurowane raz na połączenie, współużywane przez wiele wywołań).
- Zależy Ci na niskim narzucie na wywołanie z poziomu przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje limit połączeń na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja odbywa się między serwerami wewnątrz klastra, w sieci prywatnej.
- Potrzebujesz możliwie najniższego opóźnienia.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość proxy obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar, CLI ↔ daemon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego poprzez uprawnienia systemu plików.
- Zależy Ci na zerowym narzucie TCP/TLS.

Ograniczenie: wyłącznie w obrębie jednego hosta. CLI Omnitron używa gniazd Unix do komunikacji z lokalnymi supervisorami.

## Opcje transportu — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólny interfejs bazowy `TransportOptions` (`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja            | Domyślnie                                                    | Działanie                                                                              |
| ---------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `port` / `path`  | —                                                            | Gdzie nasłuchiwać (ustawiane w `options` serwera)                                      |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                   | Interfejs do powiązania (bind)                                                         |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                                  | Twardy limit przychodzącego pakietu, sprawdzany przed dekodowaniem                     |
| `connectTimeout` | `10_000`                                                     | Limit czasu na zestawienie transportu i powitanie peera, po stronie klienta i serwera  |
| `requestTimeout` | `5_000` (bazowy); `30_000` w `HttpNativeServer` (`0` wyłącza) | Limit czasu na pojedyncze żądanie                                                      |
| `streamTimeout`  | `30_000`                                                     | Limit czasu bezczynnego strumienia                                                     |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                          | Obiekt konfiguracyjny keepalive                                                        |
| `compression`    | `false`                                                      | Włączenie kompresji komunikatów                                                        |

Opcje specyficzne dla transportu nakładają się na powyższą bazę:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłączenie algorytmu Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Nie** istnieją ujednolicone opcje `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — takie nazwy nie istnieją; używaj właściwych nazw podanych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do listenerów obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno współdzielone między oboma transportami. Limiter ma także jedno stałe okno dla wszystkich klientów. Każde okno rozpoczyna się od pierwszego zaakceptowanego żądania i resetuje po upływie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem ciała żądania. Batch składający się z N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli batch przekracza pozostały limit, żądanie wejściowe nadal się wlicza, a żaden handler nie zostaje uruchomiony. Otwarcie połączenia WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania już będące w trakcie realizacji mogą się zakończyć, gdy okno jest pełne.

Domyślnym kluczem jest zdalny adres gniazda. Włącz `trustProxy` wyłącznie na listenerze dostępnym jedynie przez zaufane proxy, które nadpisuje nagłówki przekazywania (forwarding headers) przy zwykłych żądaniach i aktualizacjach połączenia (upgrade). Wyczerpane żądanie HTTP lub upgrade otrzymuje status `429` oraz nagłówek `Retry-After` w sekundach (który `HttpClient` parsuje do `retryAfterMs` bez ponownego wysyłania; domyślna polityka współdzielonego `RetryManager` wymaga `idempotent: true` przed automatycznym ponowieniem HTTP `429`, ponieważ handler może zwrócić `429` po zatwierdzeniu zapisu). Gdy zarówno okno dla klienta, jak i okno globalne wyczerpią się jednocześnie, limiter zlicza odrzucenie raz w `clientRefusals` bez zużywania żadnego z budżetów, zgłasza `limit: maxRequests` i wylicza `resetAt = Math.max(client.resetAt, global.resetAt)`, dzięki czemu `retryAfter` obejmuje oba okna.

Wywołaj `requestLimiter.getStats()`, aby sprawdzić bieżące sumy przyjęć w polu `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (zliczające jednostki kosztu przyjęte/zwrócone oraz odrzucenia od utworzenia lub ostatniego `destroy()`, które resetuje wszystkie cztery liczniki do `0`). W nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer kontynuujący wysyłanie, gdy jego odrzucenie wciąż oczekuje, zamyka się z kodem WebSocket 1013. Obsłuż to zamknięcie przy użyciu ograniczonego backoffu ponownego łączenia (bounded reconnect backoff). Klucz znajdujący się na opcjonalnej liście `whitelist` omija oba limity. Osobne procesy daemonów utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po dopuszczeniu na poziomie transportu.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz `maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące przychodzące powitania zajmują pojemność. Wychodzące uchwyty peerów HTTP również się wliczają; przychodzące żądania HTTP korzystają z limitów middleware swojego transportu. Skonfiguruj limity na podstawie zmierzonej szczytowej współbieżności przed aktualizacją ze starszej wersji, w której te ustawienia powodowały jedynie ostrzeżenie.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` zwraca rzeczywiste połączenia, liczby na peera oraz sumy bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuconym uścisku dłoni (handshake) oraz zamykaniu, w tym dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

Identyfikator peera to tożsamość routingu, **a nie uwierzytelnianie**. Przychodzące powitania nie mogą zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego współbieżnie uwierzytelnionego podmiotu (principal); rozłącz stare połączenie przed ponownym użyciem jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie `connectTimeout`.

Netron zarządza ponownym łączeniem wraz z uściskiem dłoni peera. Surowe ponowne łączenie transportu jest wyłączone dla gniazd, których jest właścicielem, co zapobiega konkurującym pętlom odzyskiwania. Zatrzymanie Netron anuluje oczekujące uściski dłoni i ponowne połączenia; spóźnione wyniki są zamykane.

Uruchomienie kończy się sukcesem tylko wtedy, gdy każdy skonfigurowany transport serwerowy jest dostępny i został uruchomiony. Jeśli którykolwiek listener zawiedzie, Netron czeka na zakończenie pracy pozostałych fabryk, a następnie zamyka wszystkie utworzone listenery i połączenia tą samą ścieżką czyszczenia co `stop()`. Spóźniona fabryka nie może pozostawić otwartego gniazda po nieudanym uruchomieniu. Gotowość WebSocket czeka na natywny listener, w tym na rozwiązanie nazwy hosta i zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy adapter. Port `0`, w opcjach lub w adresie `ws://host:0`, prosi system operacyjny o wolny port; nigdy nie wybiera domyślnego portu protokołu. Współbieżne `stop()` dołącza do tego cyklu życia; nowe `start()` lub `connect()` jest odrzucane w trakcie czyszczenia. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamknięcia jest zgłaszany, a nie traktowany jako czyste zatrzymanie. Pozostałe zasoby nadal są zwalniane; listenery, które zawiodły, pozostają zarejestrowane, aby `stop()` mogło ponowić próbę. `start()` nie może zgłosić gotowości nad listenerem pozostawionym przez niepełne czyszczenie. Przed ponowną próbą sprawdź pierwotny błąd uruchomienia oraz ewentualne błędy czyszczenia.

Trwałe połączenia RPC pozostają wydzierżawione do momentu rozłączenia. Rozmiar puli, czyszczenie bezczynnych połączeń i opcje heartbeat puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio przez `connectionManager`; nie tworzą one dodatkowych gniazd RPC ani nie usuwają bezczynnego z innych względów trwałego peera. Za jego żywotność odpowiada mechanizm keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`. Zakończ TLS na load balancerze, ingressie lub reverse proxy przed procesem — HTTP i WebSocket przechodzą przez nie bez problemu. W przypadku TCP między hostami uruchom je w sieci prywatnej lub tunelu.

Gniazda Unix nie wymagają szyfrowania transportu; ich kontrola dostępu opiera się na uprawnieniach systemu plików.

## Ten sam serwis, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

W kodzie serwisu nie zmienia się nic. Ta sama logika dystrybucji wywołań, ten sam stos middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może korzystać wyłącznie z HTTP oraz WebSocket.
- **Metody strumieniowe** (zwracające `AsyncIterable<T>`) wymagają transportu WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się pomiędzy wywołaniami. Początkowe poświadczenie jest ponownie walidowane przed każdym wywołaniem; cofnięcie uprawnień oraz zmiany ról nie są zamrożone na czas nawiązania połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty są rozszerzalne w modelu wtyczkowym. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Aby dodać własny transport, zaimplementuj interfejs transportu i zarejestruj go **w tej instancji**:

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

`registerTransportServer` rzuca błąd `NotFound`, jeśli dana nazwa nie została wcześniej zarejestrowana, więc kolejność obu wywołań ma znaczenie.

Rejestruj niestandardowe transporty na każdej instancji Netron, która je udostępnia. To instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów między środowiskami uruchomieniowymi {#cross-runtime-transport-availability}

| Środowisko uruchomieniowe | HTTP | WebSocket | TCP | Unix |
| ------------------------- | ---- | --------- | --- | ---- |
| Node                      | ✓    | ✓         | ✓   | ✓    |
| Bun                       | ✓    | ✓         | ✓   | ✓    |
| Deno                      | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka              | ✓    | ✓         | —   | —    |

Nowa instancja `Netron` ma już zarejestrowane `tcp`, `ws`/`websocket` oraz `unix`. **HTTP nigdy nie jest rejestrowane automatycznie** — zarejestruj je w instancji przed uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przeglądarkach użyj [klienta przeglądarkowego Netron](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu (deadlines) {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP zgodnie z tym samym kontraktem `netron-protocol`. Kody numeryczne, zapisane jako dziesiętne łańcuchy znaków oraz współdzielone kody symboliczne zachowują swoją kategorię na ścieżkach peera, połączenia bezpośredniego oraz wskazówek per żądanie. Nieznane symbole aplikacyjne pozostają w `details.errorCode`, przy czym status błędu HTTP wyznacza kategorię. Nagłówki żądania, korelacji oraz śledzenia (trace) zostają zachowane podczas dekodowania. Odmowa 401/403 nie może zostać zamieniona w błąd wewnętrzny ani w awarię kwalifikującą się do ponowienia.

Limit czasu żądania obejmuje zarówno otrzymanie nagłówków odpowiedzi, jak i odczyt jej ciała. Każde współbieżne żądanie ma własny kontroler anulowania; zamknięcie połączenia anuluje wszystkie oczekujące żądania. Poprawne żądanie wysłane przez `connection.send()` propaguje błędy transportu oraz zdalne odmowy do wywołującego. Przekroczenie limitu czasu oznacza brak potwierdzenia, a nie cofnięcie zdalnej mutacji.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport to dodatkowy port i powierzchnia ataku. Binduj tylko to, co jest potrzebne.
- **HTTP na gorących ścieżkach komunikacji między serwisami.** Dominuje tu koszt ramkowania pojedynczego wywołania. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który łączy się, wykonuje jedno wywołanie i rozłącza, za każdym razem płaci koszt nawiązania połączenia. W takich przypadkach HTTP jest prostsze.
- **Pozostawianie limitu rozmiaru pakietu na domyślnych 16 MiB.** Dopasuj `maxPacketSize` (oraz `maxRequestSize` w HTTP) w dół do rzeczywistych potrzeb kontraktu — chroni to przed przypadkową amplifikacją zużycia pamięci na transportach z niezaufanymi peerami.
