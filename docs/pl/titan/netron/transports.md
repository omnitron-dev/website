---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybrać i jak skonfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Transporty {#transports}

Transport to protokół komunikacyjny (wire protocol), którym posługuje się Netron. Wbudowane są cztery transporty; każdy z nich jest opcjonalny (opt-in). Ta sama klasa `@Service` jest osiągalna przez każdy powiązany transport, z tą samą konwencją wywołań i tym samym stosem middleware.

## Cztery transporty {#the-four-transports}

| Transport | Najlepsze zastosowanie | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP | Przeglądarki, integracje REST, środowiska z reverse proxy | Średnie | Niska–średnia | Nie |
| WebSocket | Subskrypcje w przeglądarce, trwałe sesje klientów | Niskie | Wysoka | Tak |
| TCP | Komunikacja service-to-service wewnątrz klastra | Najniższe | Najwyższa | Tak |
| Unix | Sidecary, CLI ↔ daemon, lokalne IPC o niskim narzucie | Najniższe | Najwyższa | Tak |

## Konfiguracja transportów {#configuring-transports}

Zarejestruj transporty w instancji `Netron` aplikacji **przed uruchomieniem**. `registerTransportServer` zapisuje konfigurację serwera; `app.start()` uruchamia zarejestrowane nasłuchiwacze:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` przyjmuje klucz transportu, etykietę serwera oraz obiekt opcji `options` (`{ host?, port?, path?, … }`). Powiązane zostają wyłącznie uruchomione transporty. Opublikowana usługa bez ograniczeń jest osiągalna przez każdy powiązany transport. Ogranicz jej zdalną powierzchnię w deklaracji usługi lub składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia to część wspólna ograniczeń usługi i składowej. Pominięcie `transports` nie dodaje żadnych ograniczeń; `[]` blokuje wszystkie zdalne transporty. `ws` ulega normalizacji do `websocket`. Własne transporty używają `name` ze swojej implementacji, a nie etykiety nasłuchiwacza. Nieprawidłowe deklaracje kończą się błędem podczas publikacji. Ograniczenia nie uruchamiają nasłuchiwaczy ani nie zastępują uwierzytelniania i uprawnień.

Serwer określa transport przychodzący (ingress). Nagłówek żądania ani argument RPC nie mogą wybrać innej tożsamości transportu. Wywołania i wsady HTTP, trwałe wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Odkrywanie usług, OpenAPI oraz zwracane zagnieżdżone interfejsy usług pokazują odpowiednią powierzchnię; wywołanie po znanej nazwie usługi lub identyfikatorze definicji nie obchodzi tego ograniczenia. Zaufane wywołania w obrębie tego samego procesu pozostają operacjami lokalnymi.

Jeśli odkrywanie interfejsu zostanie zablokowane przez ograniczenie transportu, klient otrzyma taką samą odpowiedź o nieznalezieniu usługi jak w przypadku nieznanej usługi. Serwer zapisuje w logu ostrzeżenie z żądaną usługą, identyfikatorem peera oraz rzeczywistym transportem przychodzącym, dzięki czemu operatorzy mogą odróżnić zablokowaną trasę od brakującej publikacji bez ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje przenoszą opcjonalne ograniczenia transportu. Brama nie może ich rozszerzyć; definicje ze starszych publikatorów bez tych pól pozostają bez ograniczeń transportu. Zdalne przekazywanie wymaga również jawnej [listy ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy potrzebujesz strumieniowania lub długotrwałych sesji.)
- Pomiędzy klientem a serwerem znajduje się reverse proxy (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej konfiguracji.
- Zależy Ci na endpointach łatwych do debugowania za pomocą curl.

Koszt: narzut ramkowania HTTP dla każdego wywołania (~50–200 µs). Pomijalny przy ruchu generowanym przez ludzi; istotny dla gorących ścieżek komunikacji między usługami.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz mechanizmu server-push (subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (jednorazowa konfiguracja uwierzytelniania na połączenie, używana ponownie w wielu wywołaniach).
- Zależy Ci na niskim narzucie dla pojedynczego wywołania z przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje limit połączeń na pod.

### TCP {#tcp}

Wybierz TCP, gdy:

- Potrzebujesz komunikacji serwer-serwer wewnątrz klastra, w sieci prywatnej.
- Wymagasz najniższego możliwego opóźnienia.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość proxy obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar, CLI ↔ daemon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego poprzez uprawnienia systemu plików.
- Chcesz zerowego narzutu TCP/TLS.

Ograniczenie: wyłącznie ten sam host. CLI Omnitron używa gniazd Unix do komunikacji z lokalnymi nadzorcami.

## Opcje transportów — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólną bazę `TransportOptions` (`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja | Domyślna wartość | Działanie |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | Gdzie nasłuchiwać (ustawiane przez `options` serwera) |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do powiązania |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | Twardy limit przychodzącego pakietu, sprawdzany przed dekodowaniem |
| `connectTimeout` | `10_000` | Limit czasu na nawiązanie transportu i powitanie peera, po stronie klienta i serwera |
| `requestTimeout` | `5_000` | Limit czasu na pojedyncze żądanie |
| `streamTimeout` | `30_000` | Limit czasu bezczynnego strumienia |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive |
| `compression` | `false` | Włączenie kompresji wiadomości |

Opcje specyficzne dla danego transportu nakładają się na powyższe:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłączenie algorytmu Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Nie ma** zunifikowanych opcji `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — takie nazwy nie istnieją; używaj prawdziwych nazw podanych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do nasłuchiwaczy obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno czasowe dla obu transportów. Limiter ma również stałe okno czasowe dla wszystkich klientów łącznie. Każde okno rozpoczyna się przy pierwszym zaakceptowanym żądaniu i resetuje po czasie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem ciała żądania. Wsad złożony z N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli wsad przekracza pozostały przydział, przychodzące żądanie nadal się liczy, a żaden handler nie zostaje uruchomiony. Otwarcie WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania będące już w trakcie realizacji mogą zostać ukończone, gdy okno jest pełne.

Domyślnym kluczem jest zdalny adres gniazda. Włącz `trustProxy` wyłącznie na nasłuchiwaczu osiągalnym jedynie przez zaufane proxy, które nadpisuje nagłówki przekazywania przy zwykłych żądaniach oraz operacjach upgrade. Wyczerpane żądanie HTTP lub upgrade otrzymuje kod `429` oraz nagłówek `Retry-After` w sekundach. Na nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu szybkości Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer kontynuujący wysyłanie, gdy jego odmowa jest nadal w toku, zamyka połączenie kodem WebSocket 1013. Obsłuż takie zamknięcie z ograniczonym wycofywaniem przy ponownym łączeniu. Klucz znajdujący się na opcjonalnej liście `whitelist` omija oba limity. Osobne procesy demonów utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po dopuszczeniu na poziomie transportu.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` wymusza `maxTotalConnections` (domyślnie **100**) oraz `maxConnectionsPerPeer` (domyślnie **10**) poprzez jednego menedżera połączeń. Oczekujące przychodzące powitania zajmują pojemność. Wychodzące uchwyty peerów HTTP również się wliczają; przychodzące żądania HTTP korzystają z limitów swojego middleware transportowego. Skonfiguruj limity na podstawie zmierzonego szczytowego współbieżnego obciążenia przed aktualizacją ze starszej wersji, w której te ustawienia powodowały jedynie ostrzeżenie.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczby na peera oraz sumy bajtów transportu. Sloty są zwalniane przy rozłączeniu, odrzuconym uzgadnianiu połączenia (handshake) oraz zamknięciu, w tym dla klientów, które nigdy nie uruchamiają serwera nasłuchującego.

Identyfikator peera to tożsamość routingowa, a **nie uwierzytelnianie**. Przychodzące powitania nie mogą zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego równocześnie uwierzytelnionego podmiotu; rozłącz stare połączenie przed ponownym użyciem jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie `connectTimeout`.

Netron zarządza ponownym łączeniem wraz z uzgadnianiem połączenia peera. Ponowne łączenie na poziomie surowego transportu jest wyłączone dla zarządzanych przez niego gniazd, co zapobiega konkurującym pętlom odzyskiwania połączenia. Zatrzymanie Netron anuluje oczekujące uzgodnienia oraz ponowne połączenia; spóźnione wyniki są zamykane.

Uruchomienie powiedzie się tylko wtedy, gdy każdy skonfigurowany transport serwera jest dostępny i został uruchomiony. Jeśli którykolwiek nasłuchiwacz zawiedzie, Netron czeka na zakończenie pracy pozostałych fabryk, a następnie zamyka wszystkie utworzone nasłuchiwacze i połączenia tą samą ścieżką czyszczenia co `stop()`. Spóźniona fabryka nie może pozostawić gniazda po nieudanym uruchomieniu. Gotowość WebSocket czeka na natywny nasłuchiwacz, w tym na rozwiązanie nazwy hosta i zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy adapter. Port `0`, w opcjach lub adresie `ws://host:0`, prosi system operacyjny o wolny port; nigdy nie wybiera domyślnego portu protokołu. Równoległe wywołanie `stop()` dołącza do tego cyklu życia; nowe `start()` lub `connect()` jest odrzucane w trakcie trwania czyszczenia. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamknięcia jest zgłaszany, zamiast być traktowanym jako czyste zatrzymanie. Pozostałe zasoby są nadal zwalniane; uszkodzone nasłuchiwacze pozostają zarejestrowane, aby `stop()` mogło ponowić próbę. `start()` nie może zgłosić gotowości dla nasłuchiwacza pozostawionego przez niekompletne czyszczenie. Przed ponowną próbą sprawdź pierwotny błąd uruchomienia oraz wszelkie błędy czyszczenia.

Trwałe połączenia RPC pozostają wydzierżawione aż do rozłączenia. Rozmiar puli, czyszczenie bezczynnych połączeń oraz opcje heartbeatu puli dotyczą niewydzierżawionych połączeń zapasowych zarządzanych bezpośrednio przez `connectionManager`; nie tworzą dodatkowych gniazd RPC ani nie usuwają bezczynnego w inny sposób trwałego peera. Za utrzymanie jego żywotności odpowiada keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`. Terminuj TLS na load balancerze, ingressie lub reverse proxy przed procesem — HTTP i WebSocket przechodzą przez nie bezproblemowo. Dla TCP między hostami uruchamiaj ruch w sieci prywatnej lub przez tunel.

Gniazda Unix nie wymagają szyfrowania transportu; kontrolę dostępu zapewniają dla nich uprawnienia systemu plików.

## Ta sama usługa, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

Nic w kodzie usługi. Ta sama logika dystrybucji wywołań, ten sam stos middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może używać wyłącznie HTTP i WebSocket.
- **Metody strumieniujące** (zwracające `AsyncIterable<T>`) wymagają WS, TCP lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się między wywołaniami. Początkowe poświadczenie jest ponownie weryfikowane przed każdym wywołaniem; cofnięcie uprawnień ani zmiany ról nie są zamrożone w momencie nawiązania połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty są rozszerzalne. **Każda instancja `Netron` jest właścicielem własnego rejestru** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Dodaj własny transport, implementując interfejs transportu i rejestrując go **w instancji**:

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

`registerTransportServer` rzuca `NotFound`, jeśli nazwa nie została wcześniej zarejestrowana, więc kolejność obu wywołań ma znaczenie.

Rejestruj własne transporty w każdej instancji Netron, która ma je obsługiwać. Instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów w środowiskach uruchomieniowych {#cross-runtime-transport-availability}

| Środowisko   | HTTP | WebSocket | TCP | Unix |
| ------------ | ---- | --------- | --- | ---- |
| Node         | ✓    | ✓         | ✓   | ✓    |
| Bun          | ✓    | ✓         | ✓   | ✓    |
| Deno         | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka | ✓    | ✓         | —   | —    |

Nowa instancja `Netron` ma już wbudowane transporty `tcp`, `ws`/`websocket` oraz `unix`.
**HTTP nigdy nie jest rejestrowane automatycznie** — zarejestruj je na instancji przed
uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przypadku przeglądarek użyj [klienta przeglądarkowego Netron](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP za pomocą tego samego
kontraktu `netron-protocol`. Kody numeryczne, ciągi dziesiętne oraz współdzielone kody
symboliczne zachowują swoją kategorię na ścieżkach peerów, połączeń bezpośrednich oraz
wskazówek na poziomie pojedynczego żądania. Nieznane symbole aplikacji pozostają w
`details.errorCode`, a status błędu HTTP pełni rolę kategorii. Nagłówki żądania,
korelacji oraz śledzenia są zachowywane podczas dekodowania. Odrzucenie 401/403 nie może
zostać przekształcone w błąd wewnętrzny ani w awarię kwalifikującą się do ponowienia.

Limit czasu żądania obejmuje zarówno nagłówki odpowiedzi, jak i odczyt jej treści. Każde
współbieżne żądanie ma własny kontroler anulowania; zamknięcie połączenia anuluje
wszystkie oczekujące żądania. Poprawne żądanie wysłane przez `connection.send()`
propaguje błędy transportu oraz zdalne odrzucenia do wywołującego. Przekroczenie limitu
czasu oznacza brak otrzymania potwierdzenia, a nie wycofanie zdalnej mutacji.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport
  to kolejny port i powierzchnia ataku. Binduj tylko to, co jest potrzebne.
- **HTTP na krytycznych ścieżkach komunikacji między usługami.** Dominuje koszt
  ramkowania każdego wywołania. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który
  łączy się, wykonuje jedno wywołanie i rozłącza, wielokrotnie płaci koszt
  nawiązania połączenia. HTTP jest prostsze.
- **Pozostawienie limitu pakietu na domyślnych 16 MiB.** Zmniejsz
  `maxPacketSize` (oraz `maxRequestSize` w HTTP) do wartości, której Twój
  kontrakt faktycznie potrzebuje — chroni to przed niezamierzoną amplifikacją
  pamięci w transportach z niezaufanymi peerami.
