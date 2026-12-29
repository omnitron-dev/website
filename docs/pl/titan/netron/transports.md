---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybrać i jak skonfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Transporty {#transports}

Transport to protokół sieciowy, którym komunikuje się Netron. Cztery są wbudowane;
każdy jest opcjonalny (wymaga jawnego włączenia). Ta sama klasa `@Service` jest osiągalna przez dowolny
powiązany transport, przy zachowaniu tej samej konwencji wywołań i tego samego
stosu middleware.

## Cztery transporty {#the-four-transports}

| Transport  | Najlepszy do                                             | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | -------------------------------------------------------- | ---------- | ------------- | --------------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy | Średnie   | Niska–średnia | Nie             |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów        | Niskie     | Wysoka        | Tak             |
| TCP        | Komunikacja między usługami wewnątrz klastra             | Najniższe  | Najwyższa     | Tak             |
| Unix       | Sidecary, CLI ↔ demon, lokalne IPC o niskim narzucie     | Najniższe  | Najwyższa     | Tak             |

## Konfigurowanie transportów {#configuring-transports}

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
Powiązane są wyłącznie te transporty, które uruchomisz. Nieograniczona opublikowana usługa
jest osiągalna przez każdy powiązany transport. Ogranicz jej zdalną powierzchnię w deklaracji
usługi lub składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia to część wspólna ograniczeń usługi i składowej.
Pominięcie `transports` nie dodaje żadnego ograniczenia; `[]` odrzuca wszystkie transporty zdalne.
`ws` jest normalizowane do `websocket`. Własne transporty używają wartości `name`
ze swojej implementacji, a nie etykiety nasłuchu. Nieprawidłowe deklaracje kończą się błędem podczas publikacji.
Ograniczenia nie uruchamiają nasłuchów ani nie zastępują uwierzytelniania i uprawnień.

Serwer określa transport wejściowy. Nagłówek żądania ani argument RPC
nie mogą wybrać innej tożsamości transportu. Wywołania i wsady HTTP, trwałe
wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Wykrywanie (discovery),
OpenAPI i zwracane interfejsy zagnieżdżonych usług pokazują odpowiednią powierzchnię;
wywołanie znanej nazwy usługi lub identyfikatora definicji nie pozwala jej obejść. Zaufane
wywołania w ramach procesu pozostają operacjami lokalnymi.

Jeśli wykrycie interfejsu zostanie odrzucone przez ograniczenie transportu, klient otrzymuje
taką samą odpowiedź o nieznalezieniu usługi jak w przypadku nieznanej usługi. Serwer loguje
ostrzeżenie z żądaną usługą, ID peera i rzeczywistym transportem wejściowym, dzięki czemu
operatorzy mogą odróżnić odrzuconą trasę od brakującej publikacji bez
ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje zawierają opcjonalne ograniczenia transportu. Brama nie może
ich rozszerzać; definicje od starszych wydawców bez tych pól pozostają
nieograniczone pod względem transportu. Zdalne przekazywanie wymaga również jawnej
[listy ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy
  potrzebujesz strumieniowania lub długotrwałych sesji.)
- Między klientem a serwerem znajduje się reverse proxy (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej
  konfiguracji.
- Chcesz mieć endpointy łatwe do debugowania za pomocą curl.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny dla
ruchu sterowanego przez ludzi; znaczący w gorących ścieżkach między usługami. W Node.js
`HttpNativeServer` zapisuje małe odpowiedzi HTTP `200` `application/json` dla `/netron/invoke`
(`<= 4096` znaków, bez `content-encoding`) bezpośrednio do
`ServerResponse` z opróżnianiem z obsługą backpressure, zamiast opakowywać je w webowy
`ReadableStream`.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz mechanizmu server-push (subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (uwierzytelnianie konfigurowane raz na połączenie,
  wielokrotnie używane w kolejnych wywołaniach).
- Chcesz niskiego narzutu na wywołanie z poziomu przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje
limit połączeń na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja serwer-serwer wewnątrz klastra, za siecią prywatną.
- Potrzebujesz najniższych możliwych opóźnień.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość proxy
  obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na
tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz gniazda Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar,
  CLI ↔ demon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego poprzez uprawnienia systemu plików.
- Chcesz zerowego narzutu TCP/TLS.

Ograniczenie: wyłącznie w ramach tego samego hosta. CLI Omnitron używa gniazd Unix do
komunikacji z lokalnymi nadzorcami (supervisors).

## Opcje transportu — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólną bazę `TransportOptions`
(`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja               | Domyślnie              | Działanie                                       |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Gdzie nasłuchiwać (ustawiane przez `options` serwera) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do powiązania         |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Twardy limit pakietu przychodzącego, sprawdzany przed dekodowaniem |
| `connectTimeout`    | `10_000`               | Limit czasu na ustanowienie transportu i powitanie peera, po stronie klienta i serwera |
| `requestTimeout`    | `5_000`                | Limit czasu na pojedyncze żądanie               |
| `streamTimeout`     | `30_000`               | Limit czasu bezczynności strumienia             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive      |
| `compression`       | `false`                | Włączenie kompresji wiadomości                  |

Opcje specyficzne dla transportu nakładają się na powyższe:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłączenie algorytmu Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Nie** ma ujednoliconych opcji `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — takie nazwy nie istnieją; używaj właściwych
nazw podanych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do nasłuchów obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno obejmujące oba transporty. Limiter ma również jedno stałe okno dla wszystkich klientów. Każde okno rozpoczyna się przy pierwszym zaakceptowanym żądaniu i resetuje po upływie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem ciała żądania. Wsad N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli wsad przekracza pozostały przydział, żądanie wejściowe nadal się wlicza i żaden handler nie zostaje uruchomiony. Otwarcie WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania już będące w trakcie realizacji mogą zostać ukończone, gdy okno jest pełne.

Domyślnym kluczem jest adres zdalnego gniazda. Włączaj `trustProxy` wyłącznie na nasłuchu osiągalnym tylko przez zaufane proxy, które nadpisuje nagłówki przekazywania przy zwykłych żądaniach i uaktualnieniach (upgrades). Wyczerpane żądanie HTTP lub uaktualnienie otrzymuje kod `429` i nagłówek `Retry-After` w sekundach (który `HttpClient` parsuje do `retryAfterMs` bez ponownego wysyłania; domyślna polityka współdzielonego `RetryManager` wymaga `idempotent: true` przed automatycznym ponowieniem HTTP `429`, ponieważ handler może zwrócić `429` po zatwierdzeniu zapisu). Gdy zarówno okno per klient, jak i okno globalne są wyczerpane jednocześnie, limiter zlicza odrzucenie raz w `clientRefusals` bez zużywania żadnego z budżetów, raportuje `limit: maxRequests` i wylicza `resetAt = Math.max(client.resetAt, global.resetAt)`, dzięki czemu `retryAfter` obejmuje oba okna.

Wywołaj `requestLimiter.getStats()`, aby sprawdzić bieżące sumy przyjęć w `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (zliczające przyjęte/zwrócone jednostki kosztu oraz odrzucenia od utworzenia lub ostatniego `destroy()`, które zeruje wszystkie cztery liczniki do `0`). Na nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości (rate-limit) Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer, który nadal wysyła, podczas gdy jego odrzucenie wciąż oczekuje, zamyka połączenie kodem WebSocket 1013. Obsłuż takie zamknięcie z ograniczonym wycofywaniem ponownych połączeń (bounded reconnect backoff). Klucz na opcjonalnej liście `whitelist` omija oba limity. Osobne procesy demonów utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po dopuszczeniu przez transport.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz
`maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące
przychodzące powitania zajmują pojemność. Wychodzące uchwyty peerów HTTP również się wliczają;
przychodzące żądania HTTP korzystają z limitów middleware swojego transportu. Skonfiguruj limity
na podstawie zmierzonej szczytowej współbieżności przed aktualizacją ze starszej wersji, w której te
ustawienia jedynie emitowały ostrzeżenie.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczniki per peer
oraz łączną liczbę bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuconym handshake'u
i zamknięciu (shutdown), w tym dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

ID peera to tożsamość trasowania, **a nie uwierzytelnianie**. Przychodzące powitania nie mogą
zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego
współbieżnego uwierzytelnionego podmiotu (principal); rozłącz stare połączenie przed ponownym użyciem
jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez
białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie
`connectTimeout`.

Netron zarządza ponownym łączeniem razem z handshake'iem peera. Surowe ponowne łączenie transportu
jest wyłączone dla posiadanych przez niego gniazd, co zapobiega konkurującym pętlom odzyskiwania. Zatrzymanie
Netron anuluje oczekujące handshake'i i ponowne połączenia; spóźnione wyniki są zamykane.

Uruchomienie powiedzie się tylko wtedy, gdy każdy skonfigurowany transport serwera jest dostępny i został
uruchomiony. Jeśli jakikolwiek nasłuch zawiedzie, Netron czeka na zakończenie pozostałych fabryk,
a następnie zamyka wszystkie utworzone nasłuchy i połączenia tą samą ścieżką czyszczenia,
co `stop()`. Spóźniona fabryka nie może pozostawić gniazda po nieudanym uruchomieniu.
Gotowość WebSocket czeka na natywny nasłuch, w tym rozwiązanie nazwy hosta oraz
zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy
adapter. Port `0`, w opcjach lub w adresie `ws://host:0`, prosi system operacyjny o wolny
port; nigdy nie wybiera domyślnego portu protokołu.
Współbieżne `stop()` dołącza do tego cyklu życia; nowe `start()` lub `connect()` jest odrzucane,
gdy trwa czyszczenie. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamknięcia jest raportowany zamiast być traktowanym jako czyste zatrzymanie. Pozostałe zasoby
są nadal zwalniane; uszkodzone nasłuchy pozostają zarejestrowane, aby `stop()` mogło spróbować ponownie.
`start()` nie może zgłosić gotowości dla nasłuchu pozostawionego przez niekompletne czyszczenie.
Przed ponowną próbą sprawdź oryginalny błąd uruchomienia oraz wszelkie błędy czyszczenia.

Trwałe połączenia RPC pozostają wydzierżawione aż do rozłączenia. Rozmiar puli, czyszczenie bezczynnych połączeń
oraz opcje heartbeat puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio
przez `connectionManager`; nie tworzą one dodatkowych gniazd RPC ani nie eksmitują
trwałego peera, który w przeciwnym razie jest bezczynny. Za jego żywotność odpowiada keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`.
Terminuj TLS na load balancerze, ingressie lub reverse proxy
przed procesem — HTTP i WebSocket przechodzą przez nie bez problemu.
W przypadku TCP między hostami uruchamiaj je w sieci prywatnej lub przez tunel.

Gniazda Unix nie wymagają szyfrowania transportu; ich kontrolę dostępu stanowią
uprawnienia systemu plików.

## Ta sama usługa, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

Nic w kodzie usługi. Ta sama logika dyspozycji, ten sam stos middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może korzystać wyłącznie z HTTP i WebSocket.
- **Metody strumieniujące** (zwracające `AsyncIterable<T>`) wymagają WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się między wywołaniami. Początkowe poświadczenia są ponownie weryfikowane przed każdym wywołaniem; unieważnienie oraz zmiany ról nie są zamrażane w chwili nawiązania połączenia. HTTP uwierzytelnia na poziomie pojedynczego żądania.

## Rejestr transportów {#the-transport-registry}

Transporty mają budowę wtyczkową. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Aby dodać własny transport, zaimplementuj interfejs transportu i zarejestruj go **w tej instancji**:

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

Rejestruj niestandardowe transporty w każdej instancji Netron, która je obsługuje. To instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów w różnych środowiskach uruchomieniowych {#cross-runtime-transport-availability}

| Środowisko   | HTTP | WebSocket | TCP | Unix |
| ------------ | ---- | --------- | --- | ---- |
| Node         | ✓    | ✓         | ✓   | ✓    |
| Bun          | ✓    | ✓         | ✓   | ✓    |
| Deno         | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka | ✓    | ✓         | —   | —    |

Nowo utworzona instancja `Netron` ma już zarejestrowane `tcp`, `ws`/`websocket` i `unix`. **HTTP nigdy nie jest rejestrowane automatycznie** — zarejestruj je w instancji przed uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przeglądarkach użyj [klienta Netron dla przeglądarek](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP zgodnie z tym samym kontraktem `netron-protocol`. Kody numeryczne, zapisane dziesiętnie jako ciągi znaków oraz współdzielone kody symboliczne zachowują swoją kategorię w ścieżkach peer, połączenia bezpośredniego oraz wskazówek na poziomie żądania. Nieznane symbole aplikacji pozostają w `details.errorCode`, a status błędu HTTP określa kategorię. Nagłówki żądania, korelacji i śledzenia są zachowywane podczas dekodowania. Odmowa 401/403 nie może zostać zamieniona w błąd wewnętrzny ani w awarię podlegającą ponowieniu.

Limit czasu żądania obejmuje zarówno odebranie nagłówków odpowiedzi, jak i odczyt jej treści. Każde współbieżne żądanie ma własny kontroler anulowania; zamknięcie połączenia anuluje wszystkie oczekujące żądania. Prawidłowe żądanie wysłane przez `connection.send()` propaguje błędy transportu i zdalne odmowy do wywołującego. Przekroczenie limitu czasu oznacza brak otrzymania potwierdzenia, a nie cofnięcie zdalnej mutacji.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport to kolejny port i powierzchnia ataku. Udostępniaj tylko to, co jest potrzebne.
- **HTTP na krytycznych ścieżkach między usługami.** Dominuje koszt ramkowania pojedynczego wywołania. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który łączy się, wykonuje jedno wywołanie i rozłącza się, za każdym razem ponosi koszt zestawienia połączenia. HTTP jest prostsze.
- **Pozostawienie domyślnego limitu rozmiaru pakietu 16 MiB.** Zmniejsz `maxPacketSize` (oraz `maxRequestSize` dla HTTP) do wartości, której rzeczywiście wymaga Twój kontrakt — chroni to przed przypadkowym nadmiernym zużyciem pamięci w transportach z niezaufanymi peerami.
