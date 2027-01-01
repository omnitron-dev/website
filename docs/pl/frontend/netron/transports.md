---
sidebar_position: 4
id: "pl/frontend/netron/transports"
slug: "/pl/docs/frontend/netron/transports"
title: "Transporty"
description: "Wybierz transport Netron, ogranicz czas trwania wywołania i obserwuj odzyskiwanie połączenia."
locale: "pl"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Transporty {#transports}

Wybierz transport udostępniany przez usługę pod wywoływanym adresem URL. Brama
może obsługiwać HTTP RPC pod jedną ścieżką, a aktualizację połączenia do WebSocket
pod inną.

| Klient | Zastosowanie | Wybór transportu |
| --- | --- | --- |
| `createClient` / `NetronClient` | Niezależne od frameworka RPC do jednego backendu | Domyślnie `http` lub jawnie `websocket` |
| `HttpClient` | HTTP RPC z uwierzytelnianiem lub własnym middleware | HTTP |
| `WebSocketClient` | Binarne RPC, zadania inicjowane przez serwer i zdarzenia ponownego łączenia | WebSocket |
| `createMultiBackendClient` | Wiele backendów z osobnymi punktami końcowymi i politykami | Konfiguracja `http` lub `websocket` dla każdego backendu |
| `NetronReactClient` | Zapytania, mutacje i subskrypcje zdarzeń w React | `http`, `websocket` lub specyficzny dla React tryb `auto` |

## HTTP {#http}

Podaj bezwzględny bazowy adres URL. Klient przeglądarkowy dopisuje ścieżkę `/netron/invoke`
i wysyła żądanie POST z ładunkiem JSON. Wywołanie `connect()` dla HTTP inicjalizuje
klienta lokalnie. Aby sprawdzić, czy usługa jest osiągalna, wywołaj dozwoloną
operację odczytu lub jej sondę gotowości.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Czas trwania wywołania i ponawianie {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` stanowi lokalny stan sterujący i nigdy nie jest częścią ładunku
przesyłanego przez sieć. Anulowanie odrzuca wywołanie z wartością `signal.reason`.
Limit czasu wywołania rozpoczyna się **przed middleware `PRE_REQUEST`** (middleware
może skrócić `ctx.request.timeout`, ale nie może zrestartować ani wydłużyć zegara)
i obejmuje `PRE_REQUEST`, wykrywanie usług przez WebSocket, próby transportu,
backoff, dekodowanie treści odpowiedzi oraz middleware `POST_RESPONSE`. Odpowiedź,
której nagłówki dotrą przed upływem limitu czasu, nadal może przekroczyć ten limit
podczas odczytu jej treści. Wywołanie `disconnect()` na `HttpClient` lub
zamknięcie/rozłączenie `WebSocketClient` przerywa wszystkie aktywne i oczekujące
w kolejce wywołania, dzięki czemu nigdy nie zostaną wznowione na zastępczym
połączeniu. Anulowanie oraz wygaśnięcie limitu czasu nie wywołują ponowienia
sieciowego ani odświeżenia uwierzytelniania. Przerwanie wywołania po stronie
wywołującego nie wycofuje operacji już zaakceptowanej przez serwer.

Ponowienia sieciowe wymagają ustawienia **zarówno** `http.retry: true` po stronie
klienta, jak i `idempotent: true` w wywołaniu. Druga opcja jest deklaracją
wywołującego dotyczącą charakteru operacji, a nie kluczem idempotencji czy
gwarancją deduplikacji po stronie serwera. Nie ustawiaj jej dla operacji zapisu
tylko dlatego, że zerwane połączenie nie zwróciło odpowiedzi. Jeśli operacja zapisu
musi być ponawiana, użyj domenowego identyfikatora operacji z obsługą ponawiania
(replay) po stronie serwera. Bezpośredni klient HTTP nie wnioskuje tej właściwości
z nazwy metody.

Dla stałego punktu końcowego RPC ustaw `http.redirect` w `createClient` lub
przekaż `redirect: 'error'` bezpośrednio do `HttpClient`. Fetch odrzuci wtedy
przekierowanie przed ponownym wysłaniem żądania pod inny adres. Chroni to treść
publikacji oraz niestandardowe nagłówki poświadczeń. Przy wielu backendach ustaw
`http.redirect` dla backendu, który wymaga takiej polityki. Pominięcie tej opcji
zachowuje domyślne zachowanie Fetch dotyczące przekierowań.

Hooki zapytań usług przekazują sygnał anulowania zapytania. Odmontowanie komponentu
nie anuluje automatycznie mutacji: jej wynik po stronie serwera mógł już zostać
zatwierdzony.

### Format przewodowy HTTP {#http-wire-format}

Bezpośredni transport przeglądarkowy wysyła JSON metodą POST pod adres `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Pomyślna odpowiedź zawiera to samo `id`, `success: true` oraz `data`.
Nieudane wywołanie zawiera `success: false` i ustrukturyzowany obiekt `error`.
Titan lub nadrzędna brama mogą również odrzucić żądanie przed przyjęciem do RPC
nieskorelowaną odmową HTTP `429`/`503` (`{ success: false, error: { code, message, details? } }`
bez `id`/`data`/`result` lub płaską odpowiedzią Titan `error: true` bez
`id`/`success`/`data`/`result`), zachowując wartość `Retry-After` jako
`HttpRefusalError.retryAfterMs`. Niezgodne ID, mieszana lub zniekształcona koperta
albo błąd HTTP przenoszący komunikat sukcesu RPC są odrzucane z błędem
`InvalidResponseError`. Ładunki aplikacji nadal wymagają własnych schematów
walidacji w czasie wykonania; typ zwracany w TypeScript nie zweryfikuje bajtów
odebranych z sieci.

## WebSocket {#websocket}

Użyj adresu URL binarnego nasłuchiwacza WebSocket w Netron. Poczekaj na zakończenie
`connect()` przed wysłaniem wywołań — metoda ta czeka na uzgodnienie (handshake)
Netron. Używaj klienta bezpośredniego do obsługi zdarzeń połączenia, wykrywania
usług lub procedur obsługi zadań inicjowanych przez serwer.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Wykrywanie usług rozwiązuje identyfikator definicji usługi w formacie przewodowym
na połączonym serwerze. Jest to funkcja opcjonalna — włączaj ją wyłącznie dla
zaufanych punktów końcowych. Alternatywnie podaj znaną mapę `serviceDefinitions`.
Zarejestruj nazwane zadanie inicjowane przez serwer za pomocą `socket.onTask(name, handler)`,
gdy wymaga tego kontrakt usługi. `discoverServices()` scala równoległe wyszukiwania
z automatycznym wykrywaniem podczas `invoke()`, natomiast `clearDiscoveredDefinitions()`
oraz ponowne połączenia wycofują oczekujące wyszukiwania (spóźnione odpowiedzi
odrzucają obietnicę z `ConnectionError`). Jeśli wywołanie napotka błąd nieaktualnej
definicji, `WebSocketClient` czyści buforowane `defId` i automatycznie ponownie
wykrywa definicję oraz ponawia wywołanie w tej samej operacji **wyłącznie wtedy,
gdy `options.idempotent === true`**; wywołania nieidempotentne unieważniają
buforowaną definicję i ponownie rzucają błąd.

`isConnected()` przyjmuje wartość `true`, a zdarzenie `'connect'` jest emitowane
dopiero po zakończeniu uzgodnienia Netron. Nasłuchiwacze gniazda są powiązane
ściśle z bieżącą instancją gniazda, dzięki czemu wywołania zwrotne lub odpowiedzi
na zadania pochodzące z wycofanego/zamkniętego gniazda są ignorowane.

W przypadku połączeń WebSocket peer-to-peer metoda `WebSocketPeer.connect()`
domyślnie włącza `netronHandshake: true` (obejmując tekstowe lub krótkie binarne
powitanie UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` w ramach `connectTimeout`;
surowy `WebSocketConnection` domyślnie ustawia `netronHandshake` na `false`, zamyka
każde gniazdo w stanie `CLOSING` przed ponownym połączeniem i dopasowuje odpowiedzi
keep-alive pong ściśle według `keepAlivePingId`). `WebSocketPeer` wysyła komunikaty
`set`, `get`, `call`, `query_interface` oraz `invalidate_cache` w pozycyjnym
formacie tablicowym Titan, deleguje operacje `subscribe`/`unsubscribe` oraz
przychodzące zadania `emit` do współdzielonego `RemoteSubscriptions`, a także usuwa
zarówno pamięć podręczną definicji, jak i wpisy/aliasy wykrytych usług przy
wywołaniu `invalidateDefinitionCache(pattern)` lub rozłączeniu.

### Zachowanie przy ponownym łączeniu {#reconnect-behaviour}

Automatyczne ponowne łączenie jest domyślnie włączone. Bazowy interwał ponawiania
wynosi 1000 ms, a domyślny limit prób to `Infinity`. Zwykłe próby używają
wykładniczego opóźnienia z losowym rozrzutem (jitter), ograniczonego do 30 sekund
przy domyślnej wartości bazowej. Restart serwera sygnalizowany kodem zamknięcia
1012 otrzymuje początkowe opóźnienie z rozrzutem wynoszące 1–3 sekundy. Zdarzenie
`reconnecting` udostępnia rzeczywisty czas opóźnienia. Wyczerpanie skończonego
limitu prób ustawia stan na `failed` i emituje `reconnect-failed`. Jawne wywołanie
`disconnect()` kończy pętlę ponownego łączenia.

Zamknięte gniazdo odrzuca oczekujące wywołania. W przypadku przerwanej operacji
zapisu sprawdź jej zarejestrowany wynik przed ponownym wysłaniem. W przypadku
zdarzeń menedżer subskrypcji React ponownie rejestruje subskrybowane nazwy po
przywróceniu połączenia. Zdarzenia utracone podczas przerwy odzyskuj za pomocą
kursora usługi lub świeżej migawki stanu.

Klasy bezpośrednich klientów można również importować osobno z
`@omnitron-dev/netron-browser/client/http` oraz
`@omnitron-dev/netron-browser/client/websocket`.

### Wybór lidera WebSocket między kartami {#multi-tab-leader-election}

Aby utrzymać jedno współdzielone połączenie WebSocket na profil przeglądarki
pomiędzy wieloma otwartymi kartami, użyj `createLeaderElection` z
`@omnitron-dev/netron-browser` (opartego na `createWebLocksAdapter` i
`createBroadcastChannelAdapter` albo wstrzykiwanych adapterach `ILeaderLock` /
`ILeaderChannel` w testach; rzuca `LeaderElectionUnavailableError`, gdy nie są
dostępne ani Web Locks, ani BroadcastChannel, chyba że włączysz `fallback: 'single-tab'`,
który działa w trybie `mode: 'single-tab'` z lokalnym dostarczaniem do samego
siebie przez mikrozadania):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Uchwyt udostępnia `mode` (`'coordinated' | 'single-tab'`) oraz `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), wykorzystując osobny kanał
kontrolny heartbeat, dzięki czemu sygnalizacja aktywności nigdy nie przejmuje
własności Web Lock. Przy zdarzeniu `pagehide` lub zamrożeniu dokumentu (`freeze`)
karta zwalnia swój Web Lock (przerywając wszelkie oczekujące w kolejce wywołania
`ILeaderLock.acquire(..., signal)`), wstrzymuje `broadcast`/dostarczanie w stanie
ukrycia lub zamrożenia i dołącza ponownie przy `pageshow`/`resume`. Gdy karta
lidera zostanie zamknięta lub wywoła `dispose()`, przeglądarka zwalnia Web Lock
i automatycznie awansuje kolejną oczekującą kartę.

## Wybór transportu w React {#react-transport-selection}

Użyj `transport: 'http'` dla API działającego wyłącznie po HTTP, w tym aplikacji
React za bramą HTTP. Użyj `'websocket'` dla usługi działającej wyłącznie po
WebSocket.

Klient `NetronReactClient` domyślnie przyjmuje tryb `'auto'`. Bez obiektu `window`
przeglądarki wybiera HTTP. W przeglądarce najpierw otwiera WebSocket, czeka na
uzgodnienie (handshake), a następnie inicjalizuje HTTP pod tym samym
skonfigurowanym adresem URL. Wywołania preferują połączony WebSocket i mogą
korzystać z zainicjalizowanego klienta HTTP, gdy gniazdo jest niedostępne. Jeśli
początkowe połączenie WebSocket zakończy się niepowodzeniem, `connect()` odrzuca
obietnicę przed inicjalizacją HTTP. W tym trybie podaj bezwzględny bazowy adres
HTTP(S), który obsługuje zarówno aktualizację do WebSocket, jak i ścieżkę HTTP
RPC. Dla osobnych punktów końcowych skonfiguruj każdy backend jawnie.

## Stan połączenia i metryki {#connection-state-and-metrics}

Bezpośrednie klienty przeglądarkowe udostępniają metody `getState()` oraz
`getMetrics()`. Stany połączenia to `disconnected`, `connecting`, `connected`,
`reconnecting` oraz `failed`. Komponent React wewnątrz `NetronProvider` może
odczytać `state`, `error` i `reconnect` z hooka `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Liczniki te należą do danego klienta. Pole `avgLatency` jest opcjonalne i mierzone
w milisekundach. Użyj pamięci podręcznej zapytań lub [płynnego interfejsu HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
gdy pojedyncze operacje odczytu wymagają buforowania lub deduplikacji.

## Zobacz także {#see-also}

- [Klienci HTTP i WebSocket](./browser.md)
- [Uwierzytelnianie i transport ciasteczek](./auth.md)
- [Subskrypcje w React](./react.md)
- [Routing między wieloma backendami](./multi-backend.md)
