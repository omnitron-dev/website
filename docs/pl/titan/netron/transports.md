---
sidebar_position: 2
id: "pl/titan/netron/transports"
slug: "/pl/docs/titan/netron/transports"
title: "Transporty"
description: "HTTP, WebSocket, TCP, Unix — jak wybierać i jak konfigurować."
locale: "pl"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Transporty {#transports}

Transport to protokół sieciowy, którym komunikuje się Netron. Cztery są wbudowane;
każdy z nich jest opcjonalny (opt-in). Ta sama klasa `@Service` jest dostępna przez
dowolny zbindowany transport, z tą samą konwencją wywołań i tym samym
stosem middleware.

## Cztery transporty {#the-four-transports}

| Transport  | Najlepszy do                                               | Opóźnienie | Przepustowość | Strumieniowanie |
| ---------- | ---------------------------------------------------------- | ---------- | ------------- | --------------- |
| HTTP       | Przeglądarki, integracje REST, środowiska z reverse proxy  | Średnie    | Niska–średnia | Nie             |
| WebSocket  | Subskrypcje w przeglądarce, trwałe sesje klientów          | Niskie     | Wysoka        | Tak             |
| TCP        | Komunikacja między usługami wewnątrz klastra               | Najniższe  | Najwyższa     | Tak             |
| Unix       | Sidecary, CLI ↔ demon, lokalne IPC o niskim narzucie       | Najniższe  | Najwyższa     | Tak             |

## Konfiguracja transportów {#configuring-transports}

Rejestruj transporty w instancji `Netron` aplikacji **przed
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

`registerTransportServer(name, { name, options })` przyjmuje klucz transportu,
etykietę serwera oraz obiekt opcji `options` (`{ host?, port?, path?, … }`).
Zbindowane zostaną tylko uruchomione transporty. Opublikowana usługa bez ograniczeń
jest dostępna przez każdy zbindowany transport. Jej zdalną powierzchnię można ograniczyć w
deklaracji usługi lub składowej:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Efektywna powierzchnia to część wspólna ograniczeń usługi i składowej.
Pominięcie `transports` nie dodaje żadnego ograniczenia; `[]` blokuje wszystkie transporty zdalne.
`ws` jest normalizowane do `websocket`. Niestandardowe transporty używają
`name` ze swojej implementacji, a nie etykiety nasłuchu. Nieprawidłowe deklaracje kończą się błędem podczas publikacji.
Ograniczenia nie uruchamiają nasłuchów ani nie zastępują uwierzytelniania i uprawnień.

O transporcie przychodzącym decyduje serwer. Nagłówek żądania ani argument RPC
nie mogą wybrać innej tożsamości transportu. Wywołania i paczki HTTP, trwałe
wywołania metod oraz operacje na właściwościach egzekwują tę samą granicę. Wykrywanie usług (discovery),
OpenAPI i zwracane interfejsy zagnieżdżonych usług odzwierciedlają odpowiednią powierzchnię;
wywołanie znanej nazwy usługi lub identyfikatora definicji nie obchodzi tego ograniczenia. Zaufane
wywołania w ramach tego samego procesu pozostają operacjami lokalnymi.

Jeśli wykrywanie interfejsu zostanie zablokowane przez ograniczenie transportu, klient otrzymuje
taką samą odpowiedź o nieznalezieniu usługi jak w przypadku nieznanej usługi. Serwer loguje
ostrzeżenie z żądaną usługą, identyfikatorem peera i rzeczywistym transportem przychodzącym, dzięki czemu
operatorzy mogą odróżnić zablokowaną trasę od brakującej publikacji bez
ujawniania prywatnej usługi wywołującemu.

Przekazywane definicje zawierają opcjonalne ograniczenia transportowe. Brama nie może
ich rozszerzyć; definicje ze starszych publikatorów bez tych pól pozostają
nieograniczone pod względem transportu. Zdalne przekazywanie wymaga również jawnej
[listy ACL bramy](./authentication.md#forwarding-through-a-gateway).

## Kiedy co wybrać {#when-to-choose-what}

### HTTP {#http}

Wybierz HTTP, gdy:

- Przeglądarki wywołują Twoją usługę bezpośrednio. (Użyj WebSocket tylko wtedy, gdy
  potrzebujesz strumieniowania lub długotrwałych sesji.)
- Między klientem a serwerem stoi reverse proxy (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 przechodzi przez nie bez specjalnej
  konfiguracji.
- Zależy Ci na endpointach łatwych do debugowania za pomocą curl.

Koszt: narzut ramkowania HTTP na każde wywołanie (~50–200 µs). Pomijalny przy
ruchu generowanym przez ludzi; istotny w gorących ścieżkach komunikacji między usługami.

### WebSocket {#websocket}

Wybierz WebSocket, gdy:

- Potrzebujesz mechanizmu server-push (subskrypcje, długotrwałe zdarzenia).
- Potrzebujesz trwałych sesji (uwierzytelnienie skonfigurowane raz na połączenie,
  wielokrotnie wykorzystywane w wielu wywołaniach).
- Chcesz niskiego narzutu na pojedyncze wywołanie z poziomu przeglądarki.

Koszt: stan połączenia po stronie serwera. WebSocket jest stanowy; obowiązuje
limit połączeń na poda.

### TCP {#tcp}

Wybierz TCP, gdy:

- Komunikacja odbywa się serwer-serwer wewnątrz klastra, w sieci prywatnej.
- Potrzebujesz możliwie najniższych opóźnień.
- Nie potrzebujesz reverse proxy (TCP nie przechodzi przez większość
  serwerów proxy obsługujących wyłącznie HTTP).

Koszt: jedno trwałe połączenie TCP na parę peerów. Wywołania RPC są multipleksowane na
tym połączeniu; dodatkowa pula połączeń nie jest wymagana.

### Gniazda Unix {#unix-sockets}

Wybierz gniazda Unix, gdy:

- Dwa procesy na tym samym hoście muszą się komunikować (wzorzec sidecar,
  CLI ↔ demon).
- Chcesz kontroli dostępu na poziomie systemu operacyjnego za pomocą uprawnień systemu plików.
- Chcesz zerowego narzutu TCP/TLS.

Ograniczenie: wyłącznie w obrębie tego samego hosta. CLI Omnitron używa gniazd Unix do
komunikacji z lokalnymi supervisorami.

## Opcje transportu — wspólne {#transport-options--common}

Wszystkie transporty rozszerzają wspólną bazę `TransportOptions`
(`netron/transport/types.ts`). Najczęściej używane pola:

| Opcja               | Domyślnie              | Działanie                                          |
| ------------------- | ---------------------- | -------------------------------------------------- |
| `port` / `path`     | —                      | Gdzie nasłuchiwać (ustawiane przez `options` serwera) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfejs do zbindowania               |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Twardy limit przychodzącego pakietu, sprawdzany przed dekodowaniem |
| `connectTimeout`    | `10_000`               | Limit czasu zestawienia transportu i powitania peera, po stronie klienta i serwera |
| `requestTimeout`    | `5_000`                | Limit czasu pojedynczego żądania                   |
| `streamTimeout`     | `30_000`               | Limit czasu bezczynnego strumienia                 |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Obiekt konfiguracji keepalive         |
| `compression`       | `false`                | Włącza kompresję komunikatów                       |

Na to nakładają się opcje specyficzne dla danego transportu:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (wyłącza algorytm Nagle'a), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (np. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Nie ma **żadnej** ujednoliconej opcji `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — te nazwy nie istnieją; używaj właściwych
nazw podanych powyżej.

## Współdzielenie budżetu żądań między HTTP i WebSocket {#share-a-request-budget-across-http-and-websocket}

Utwórz jeden limiter na proces i przekaż ten sam obiekt do nasłuchów obsługujących tych samych klientów. Klucz klienta ma jedno stałe okno czasowe współdzielone między oboma transportami. Limiter ma także jedno stałe okno dla wszystkich klientów. Każde okno rozpoczyna się przy pierwszym zaakceptowanym żądaniu i resetuje się po upływie `windowMs`.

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

HTTP rezerwuje jedną jednostkę przed odczytaniem treści żądania. Paczka N wywołań wymaga kolejnych N−1 jednostek przed uruchomieniem pierwszego handlera. Jeśli paczka przekracza pozostały limit, przychodzące żądanie nadal jest wliczane, a żaden handler nie zostaje uruchomiony. Otwarcie WebSocket oraz zainicjowanie wywołania lub zadania zużywają po jednej jednostce. Odpowiedzi na żądania będące już w toku mogą się zakończyć, gdy okno jest zapełnione.

Domyślnym kluczem jest zdalny adres gniazda. Włącz `trustProxy` wyłącznie na nasłuchu dostępnym tylko przez zaufane proxy, które nadpisuje nagłówki przekazywania zarówno przy zwykłych żądaniach, jak i przy żądaniach upgrade. Żądanie HTTP lub upgrade po wyczerpaniu limitu otrzymuje status `429` oraz nagłówek `Retry-After` w sekundach (który `HttpClient` parsuje na `retryAfterMs` bez wysyłania kolejnego żądania). Gdy jednocześnie wyczerpane są okno per klient i okno globalne, limiter zlicza odrzucenie jeden raz w `clientRefusals` bez zużywania żadnego z budżetów, zwraca `limit: maxRequests` i wylicza `resetAt = Math.max(client.resetAt, global.resetAt)`, dzięki czemu `retryAfter` obejmuje oba okna.

Wywołaj `requestLimiter.getStats()`, aby podejrzeć bieżące sumy przyjęć w polu `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (zliczające przyjęte/zwrócone jednostki kosztu oraz odrzucenia od utworzenia lub ostatniego wywołania `destroy()`, które zeruje wszystkie cztery liczniki do `0`). Na nawiązanym połączeniu WebSocket wywołujący otrzymuje błąd limitu żądań Netron. Strumień, który nie może dostarczyć kolejnej ramki, lub peer wysyłający dane mimo oczekującego odrzucenia, zamyka się kodem WebSocket 1013. Obsługuj takie zamknięcie z ograniczonym opóźnieniem ponownego łączenia (bounded reconnect backoff). Klucz obecny na opcjonalnej `whitelist` omija oba limity. Osobne procesy demonów utrzymują niezależne okna. Autoryzacja metod nadal obowiązuje po przyjęciu żądania przez transport.

## Limity połączeń i cykl życia {#connection-limits-and-lifecycle}

`Netron` egzekwuje `maxTotalConnections` (domyślnie **100**) oraz
`maxConnectionsPerPeer` (domyślnie **10**) za pośrednictwem jednego menedżera połączeń. Oczekujące
przychodzące powitania również zajmują pulę pojemności. Wychodzące uchwyty peerów HTTP też się wliczają;
przychodzące żądania HTTP korzystają z limitów swojego middleware transportowego. Skonfiguruj limity
na podstawie zmierzonej szczytowej współbieżności przed aktualizacją ze starszej wersji, w której
ustawienia te powodowały jedynie wypisanie ostrzeżenia.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` raportuje rzeczywistą liczbę połączeń, liczniki na peera
oraz sumaryczne liczby bajtów dla transportów. Sloty są zwalniane przy rozłączeniu, odrzuconym handshake'u
oraz zamknięciu, w tym dla klientów, którzy nigdy nie uruchamiają serwera nasłuchującego.

Identyfikator peera (peer ID) jest tożsamością routingu, **a nie uwierzytelnieniem**. Przychodzące powitania nie mogą
zastąpić już połączonej tożsamości. Użyj osobnej instancji `Netron` dla każdego
współbieżnie uwierzytelnionego podmiotu; rozłącz stare połączenie przed ponownym użyciem
jego tożsamości na tym samym serwerze. Identyfikatory są ograniczone do 256 znaków bez
białych znaków i znaków sterujących. Powitanie musi zmieścić się w 4096 bajtach i zakończyć w czasie
`connectTimeout`.

Netron zarządza ponownym łączeniem wraz z handshake'iem peera. Surowe ponowne łączenie na poziomie transportu
jest wyłączone dla gniazd będących pod jego kontrolą, co zapobiega powstawaniu konkurujących pętli odzyskiwania. Zatrzymanie
Netron anuluje oczekujące handshake'i i próby ponownego połączenia; spóźnione wyniki są zamykane.

Uruchomienie kończy się powodzeniem tylko wtedy, gdy każdy skonfigurowany transport serwerowy jest dostępny i został
uruchomiony. Jeśli którykolwiek nasłuch zawiedzie, Netron czeka na zakończenie pracy pozostałych fabryk,
a następnie zamyka wszystkie utworzone nasłuchy i połączenia tą samą ścieżką czyszczenia
co `stop()`. Spóźniona fabryka nie może pozostawić otwartego gniazda po nieudanym uruchomieniu.
Gotowość WebSocket czeka na natywny nasłuch, w tym na rozwiązanie nazwy hosta oraz
zewnętrzny serwer HTTP. Błędy bindowania odrzucają uruchomienie zamiast zwracać gotowy
adapter. Port `0`, podany w opcjach lub adresie `ws://host:0`, prosi system operacyjny o wolny
port; nigdy nie wybiera domyślnego portu protokołu.
Współbieżne wywołanie `stop()` dołącza do tego cyklu życia; nowe wywołanie `start()` lub `connect()` jest odrzucane
na czas trwania czyszczenia. Konfiguracja pozostaje dostępna do ponownej próby.

Błąd zamykania jest zgłaszany, a nie traktowany jako czyste zatrzymanie. Pozostałe zasoby
nadal są zwalniane; nasłuchy, których nie udało się zamknąć, pozostają zarejestrowane, aby `stop()` mogło ponowić próbę.
`start()` nie może zgłosić gotowości nad nasłuchem pozostawionym przez niekompletne czyszczenie.
Przed ponowną próbą sprawdź pierwotny błąd uruchomienia oraz ewentualne błędy czyszczenia.

Trwałe połączenia RPC pozostają dzierżawione aż do rozłączenia. Opcje rozmiaru puli, czyszczenia bezczynnych połączeń
i heartbeatów puli dotyczą nieprzydzielonych zapasowych połączeń zarządzanych bezpośrednio
przez `connectionManager`; nie tworzą one dodatkowych gniazd RPC ani nie usuwają
bezczynnego skądinąd trwałego peera. Za utrzymanie jego żywotności odpowiada keepalive transportu.

## TLS {#tls}

Transporty Netron nie udostępniają obecnie wbudowanej opcji TLS/`tls`.
Zakończ TLS na load balancerze, ingressie lub reverse proxy
przed procesem — HTTP i WebSocket przechodzą przez nie bez problemu.
W przypadku TCP między hostami uruchamiaj je w sieci prywatnej lub przez tunel.

Gniazda Unix nie potrzebują szyfrowania warstwy transportowej; ich kontrolę dostępu
zapewniają uprawnienia systemu plików.

## Ta sama usługa, wiele transportów — co się zmienia? {#same-service-multiple-transports--what-changes}

Nic w kodzie usługi. Ta sama logika dystrybucji wywołań, ten sam stos
middleware, to samo mapowanie błędów. Transport jest niewidoczny dla ciała
metody.

Kilka różnic po stronie klienta:

- **Przeglądarka** może korzystać wyłącznie z HTTP i WebSocket.
- **Metody strumieniujące** (zwracające `AsyncIterable<T>`) wymagają WS, TCP
  lub Unix — HTTP nie obsługuje strumieniowania.
- **Stan połączenia WS** utrzymuje się między wywołaniami. Początkowe poświadczenie jest
  ponownie weryfikowane przed każdym wywołaniem; cofnięcie uprawnień i zmiany ról nie są zamrożone
  w chwili nawiązania połączenia. HTTP uwierzytelnia każde żądanie osobno.

## Rejestr transportów {#the-transport-registry}

Transporty są rozszerzalne. **Każda instancja `Netron` posiada własny rejestr** (`new TransportRegistry()` w konstruktorze), który automatycznie rejestruje `tcp`, `ws`/`websocket` oraz `unix`. Dodaj własny transport, implementując interfejs transportu i rejestrując go **na instancji**:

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

`registerTransportServer` rzuca błąd `NotFound`, jeśli nazwa nie została wcześniej zarejestrowana, więc kolejność tych dwóch wywołań ma znaczenie.

Rejestruj niestandardowe transporty na każdej instancji Netron, która je obsługuje. To instancja jest właścicielem swojego rejestru transportów.

## Dostępność transportów w środowiskach uruchomieniowych {#cross-runtime-transport-availability}

| Środowisko   | HTTP | WebSocket | TCP | Unix |
| ------------ | ---- | --------- | --- | ---- |
| Node         | ✓    | ✓         | ✓   | ✓    |
| Bun          | ✓    | ✓         | ✓   | ✓    |
| Deno         | ✓    | ✓         | ✓   | ✓    |
| Przeglądarka | ✓    | ✓         | —   | —    |

Świeżo utworzona instancja `Netron` ma już zarejestrowane `tcp`, `ws`/`websocket` oraz `unix`. **Transport HTTP nigdy nie jest rejestrowany automatycznie** — zarejestruj go na instancji przed uruchomieniem serwera HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

W przypadku przeglądarek użyj [klienta przeglądarkowego Netron](../../frontend/netron/browser.md).

## Błędy HTTP i limity czasu {#http-failures-and-deadlines}

Titan oraz klient przeglądarkowy dekodują błędy HTTP za pomocą tego samego kontraktu `netron-protocol`. Kody numeryczne, ciągi dziesiętne i współdzielone kody symboliczne zachowują swoją kategorię na ścieżkach peerów, bezpośrednich połączeń oraz wskazówek per żądanie. Nieznane symbole aplikacyjne pozostają w `details.errorCode`, a jako kategorię przyjmują status błędu HTTP. Nagłówki żądania, korelacji i śledzenia są zachowywane podczas dekodowania. Odrzucenie z kodem 401/403 nie może zostać zamienione w błąd wewnętrzny ani w awarię kwalifikującą się do ponowienia.

Limit czasu żądania obejmuje zarówno nagłówki odpowiedzi, jak i odczyt jej treści. Każde współbieżne żądanie posiada własny kontroler anulowania; zamknięcie połączenia anuluje wszystkie oczekujące żądania. Poprawne żądanie wysłane przez `connection.send()` propaguje błędy transportu i zdalne odrzucenia do wywołującego. Przekroczenie limitu czasu oznacza brak otrzymania potwierdzenia, a nie cofnięcie zdalnej mutacji.

## Antywzorce {#anti-patterns}

- **Domyślne bindowanie wszystkich czterech transportów.** Każdy otwarty transport to port i powierzchnia ataku. Binduj tylko to, co jest potrzebne.
- **HTTP na gorących ścieżkach między usługami.** Dominuje koszt ramkowania pojedynczego wywołania. Wewnątrz klastra używaj TCP lub WS.
- **WebSocket dla krótkotrwałych klientów.** Krótkotrwały klient, który łączy się, wykonuje jedno wywołanie i rozłącza się, za każdym razem płaci koszt nawiązania połączenia. HTTP jest prostsze.
- **Pozostawianie limitu pakietu na domyślnej wartości 16 MiB.** Zmniejsz `maxPacketSize` (oraz `maxRequestSize` w HTTP) do rozmiaru, którego faktycznie wymaga Twój kontrakt — chroni to przed przypadkową amplifikacją zużycia pamięci na transportach z niezaufanymi peerami.
