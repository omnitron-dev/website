---
sidebar_position: 4
id: "pl/frontend/netron/transports"
slug: "/pl/docs/frontend/netron/transports"
title: "Transporty"
description: "Wybierz transport Netron, ogranicz czas życia wywołania i obserwuj odzyskiwanie połączenia."
locale: "pl"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Transporty {#transports}

Wybierz transport udostępniany przez usługę pod wywoływanym adresem URL. Brama
może obsługiwać HTTP RPC pod jedną ścieżką, a upgrade do WebSocket pod inną.

| Klient | Zastosowanie | Wybór transportu |
| --- | --- | --- |
| `createClient` / `NetronClient` | Niezależne od frameworka RPC do jednego backendu | Domyślnie `http` lub jawnie `websocket` |
| `HttpClient` | HTTP RPC z uwierzytelnianiem lub własnym middleware | HTTP |
| `WebSocketClient` | Binarne RPC, zadania inicjowane przez serwer i zdarzenia ponownego łączenia | WebSocket |
| `createMultiBackendClient` | Wiele backendów z osobnymi punktami końcowymi i politykami | Konfiguracja `http` lub `websocket` dla każdego backendu |
| `NetronReactClient` | Zapytania, mutacje i subskrypcje zdarzeń w React | `http`, `websocket` lub specyficzne dla Reacta `auto` |

## HTTP {#http}

Podaj bezwzględny bazowy URL. Klient przeglądarkowy dopisuje `/netron/invoke` i
wysyła żądanie POST z ładunkiem JSON. Wywołanie `connect()` dla HTTP inicjalizuje
klienta lokalnie. Aby sprawdzić, czy usługa jest osiągalna, wywołaj dozwolony
odczyt lub jej sondę gotowości.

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

### Czas życia wywołania i ponowne odtwarzanie {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` jest lokalnym stanem sterującym i nigdy nie stanowi części ładunku
przesyłanego siecią. Anulowanie odrzuca obietnicę z powodem `signal.reason`.
Termin wykonania wywołania zaczyna biec **przed middleware `PRE_REQUEST`**
(middleware może zawęzić `ctx.request.timeout`, ale nie może zresetować ani
wydłużyć zegara) i obejmuje `PRE_REQUEST`, wykrywanie WebSocket, próby
transportowe, backoff, dekodowanie treści odpowiedzi oraz middleware
`POST_RESPONSE`. Odpowiedź, której nagłówki dotrą przed upływem terminu, może
nadal przekroczyć limit czasu podczas odczytu jej treści. Wywołanie
`disconnect()` na `HttpClient` albo zamknięcie/rozłączenie `WebSocketClient`
przerywa wszystkie aktywne i kolejkowane wywołania, dzięki czemu nigdy nie
zostaną wznowione na połączeniu zastępczym. Anulowanie i upływ terminu nie
wyzwalają ponowienia sieciowego ani odświeżenia uwierzytelniania. Przerwanie po
stronie wywołującego nie wycofuje operacji już zaakceptowanej przez serwer.

Ponowienia sieciowe wymagają **zarówno** ustawienia `http.retry: true` na
kliencie, jak i `idempotent: true` na wywołaniu. Druga opcja jest deklaracją
wywołującego dotyczącą charakteru operacji, a nie kluczem idempotentności czy
gwarancją deduplikacji po stronie serwera. Nie ustawiaj jej dla operacji zapisu
wyłącznie dlatego, że zerwane połączenie nie zwróciło odpowiedzi. Gdy operacja
zapisu musi zostać ponowiona, użyj domenowego identyfikatora operacji z semantyką
ponownego odtwarzania po stronie serwera. Bezpośredni klient HTTP nie wnioskuje
tej właściwości z nazwy metody.

Dla stałego punktu końcowego RPC użyj `http.redirect` w `createClient` lub
przekaż `redirect: 'error'` bezpośrednio do `HttpClient`. Fetch odrzuci wtedy
przekierowanie przed ponownym wysłaniem żądania pod inny adres. Chroni to treści
publikacji i niestandardowe nagłówki poświadczeń. Przy wielu backendach ustaw
`http.redirect` na tym backendzie, który wymaga takiej polityki. Pominięcie tej
opcji zachowuje domyślne zachowanie przekierowań Fetch.

Hooki zapytań usług przekazują dalej sygnał anulowania zapytania. Odmontowanie
komponentu nie anuluje automatycznie mutacji: jej wynik po stronie serwera mógł
już zostać zatwierdzony.

### Format sieciowy HTTP {#http-wire-format}

Bezpośredni transport przeglądarkowy wysyła JSON metodą POST na ścieżkę
`/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Pomyślna odpowiedź zawiera to samo `id`, `success: true` oraz `data`. Nieudane
wywołanie zawiera `success: false` i ustrukturyzowany obiekt `error`. Titan lub
brama nadrzędna może również odrzucić żądanie przed przyjęciem do RPC
nieskorelowaną odmową HTTP `429`/`503` (`{ success: false, error: { code, message, details? } }`
bez `id`/`data`/`result`, albo płaskim `error: true` z Titana bez
`id`/`success`/`data`/`result`), zachowując wartość `Retry-After` jako
`HttpRefusalError.retryAfterMs`. Niezgodne ID, mieszana/niepoprawna koperta albo
błąd HTTP niosący sukces RPC są odrzucane z wyjątkiem `InvalidResponseError`.
Ładunki aplikacji nadal wymagają własnych schematów walidacji w czasie
wykonania; typ zwracany w TypeScript nie zweryfikuje bajtów odebranych z sieci.

## WebSocket {#websocket}

Użyj adresu URL binarnego nasłuchu WebSocket Netron. Przed wysłaniem wywołań
poczekaj na `connect()` — metoda ta oczekuje na uzgodnienie połączenia Netron.
Bezpośredniego klienta używaj do obsługi zdarzeń połączenia, wykrywania usług
lub handlerów zadań inicjowanych przez serwer.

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

Wykrywanie usług rozwiązuje identyfikator definicji sieciowej usługi na
połączonym serwerze. Jest ono opcjonalne — włączaj je wyłącznie dla zaufanego
punktu końcowego. Alternatywnie możesz przekazać znaną mapę
`serviceDefinitions`. Zarejestruj nazwane zadanie inicjowane przez serwer za
pomocą `socket.onTask(name, handler)`, gdy wymaga tego kontrakt usługi.
`discoverServices()` scala współbieżne zapytania z automatycznym wykrywaniem w
`invoke()`, natomiast `clearDiscoveryCache()` oraz ponowne połączenia
unieważniają oczekujące zapytania (spóźnione odpowiedzi odrzucają obietnicę z
`ConnectionError`). Jeśli wywołanie trafi na błąd nieaktualnej definicji,
`WebSocketClient` czyści buforowane `defId` oraz automatycznie ponownie wykrywa
i ponawia w tym samym wywołaniu **tylko wtedy, gdy `options.idempotent === true`**;
wywołania nieidempotentne unieważniają buforowaną definicję i ponownie rzucają
błąd.

`isConnected()` przyjmuje wartość `true`, a zdarzenie `'connect'` jest emitowane
dopiero po zakończeniu uzgadniania połączenia Netron. Listenery gniazda są
przypisane ściśle do bieżącej instancji gniazda, dzięki czemu wywołania zwrotne
lub odpowiedzi na zadania z wycofanego/zamkniętego gniazda są ignorowane.

Dla połączeń WebSocket peer-to-peer `WebSocketPeer.connect()` domyślnie włącza
`netronHandshake: true` (obejmując powitanie tekstowe lub małe binarne UTF-8
`{ type: 'id' }` / `{ type: 'client-id' }` w ramach `connectTimeout`; surowe
`WebSocketConnection` domyślnie ustawia `netronHandshake` na `false`, zamyka
każde gniazdo w stanie `CLOSING` przed ponownym połączeniem i dopasowuje
odpowiedzi pong mechanizmu keep-alive ściśle po `keepAlivePingId`).
`WebSocketPeer` wysyła `set`, `get`, `call`, `query_interface` oraz
`invalidate_cache` w pozycyjnym tablicowym formacie sieciowym Titana, deleguje
`subscribe`/`unsubscribe`/przychodzące zadania `emit` do współdzielonego
`RemoteSubscriptions`, a także usuwa zarówno bufory definicji, jak i
wpisy/aliasy wykrytych usług przy `invalidateDefinitionCache(pattern)` lub
rozłączeniu.

### Zachowanie przy ponownym łączeniu {#reconnect-behaviour}

Automatyczne ponowne łączenie jest domyślnie włączone. Bazowy interwał
ponowienia wynosi 1 000 ms, a domyślny limit prób to `Infinity`. Zwykłe
ponowienia stosują wykładnicze wydłużanie przerw z losowym rozrzutem,
ograniczone domyślnie do 30 sekund przy bazowym interwale. Restart serwera
zasygnalizowany kodem zamknięcia 1012 otrzymuje początkowe opóźnienie z
rozrzutem wynoszące 1–3 sekundy. Zdarzenie `reconnecting` udostępnia rzeczywiste
opóźnienie. Wyczerpanie skończonego limitu ustawia stan na `failed` i emituje
`reconnect-failed`. Jawne wywołanie `disconnect()` kończy pętlę ponownego
łączenia.

Zamknięte gniazdo odrzuca swoje oczekujące wywołania. W przypadku przerwanej
operacji zapisu sprawdź jej zarejestrowany wynik przed ponownym wysłaniem. W
przypadku zdarzeń menedżer subskrypcji React ponownie rejestruje subskrybowane
nazwy po odzyskaniu połączenia. Zdarzenia pominięte podczas awarii odzyskuj za
pomocą kursora usługi lub świeżej migawki stanu.

Bezpośrednie klasy klientów można też importować osobno z
`@omnitron-dev/netron-browser/client/http` oraz
`@omnitron-dev/netron-browser/client/websocket`.

### Wybór lidera WebSocket między kartami {#multi-tab-leader-election}

Aby utrzymać jedno współdzielone połączenie WebSocket na profil przeglądarki
pomiędzy wieloma otwartymi kartami, użyj `createLeaderElection` z
`@omnitron-dev/netron-browser` (opartego na `createWebLocksAdapter` i
`createBroadcastChannelAdapter`, lub wstrzykiwalnych adapterach `ILeaderLock` /
`ILeaderChannel` w testach; rzuca `LeaderElectionUnavailableError`, gdy nie ma
ani Web Locks, ani BroadcastChannel, chyba że włączysz `fallback: 'single-tab'`,
który działa w trybie `mode: 'single-tab'` z lokalnym dostarczaniem przez
mikrozadanie):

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
sterujący heartbeat, dzięki czemu sprawdzanie żywotności nigdy nie przejmuje
własności Web Lock. Przy zdarzeniu `pagehide` lub `freeze` dokumentu karta
zwalnia swój Web Lock (przerywając wszelkie oczekujące
`ILeaderLock.acquire(..., signal)`), wstrzymuje `broadcast`/dostarczanie w stanie
ukrytym lub zamrożonym i ponownie dołącza przy `pageshow`/`resume`. Gdy karta
lidera zostaje zamknięta lub wywoła `dispose()`, przeglądarka zwalnia Web Lock i
automatycznie awansuje kolejną oczekującą kartę.

## Wybór transportu w React {#react-transport-selection}

Użyj `transport: 'http'` dla API działającego wyłącznie po HTTP, w tym dla
aplikacji React za bramą HTTP. Użyj `'websocket'` dla usługi działającej
wyłącznie po WebSocket.

`NetronReactClient` domyślnie przyjmuje wartość `'auto'`. Bez obiektu `window`
przeglądarki wybiera HTTP. W przeglądarce najpierw otwiera WebSocket, czeka na
uzgodnienie połączenia, a następnie inicjalizuje HTTP tym samym skonfigurowanym
adresem URL. Wywołania preferują połączony WebSocket i mogą korzystać z
zainicjalizowanego klienta HTTP, gdy gniazdo nie działa. Jeśli początkowe
połączenie WebSocket zawiedzie, `connect()` odrzuca obietnicę przed inicjalizacją
HTTP. W tym trybie podaj bezwzględny bazowy adres HTTP(S), który obsługuje
zarówno upgrade do WebSocket, jak i ścieżkę HTTP RPC. Dla oddzielnych punktów
końcowych skonfiguruj każdy backend jawnie.

## Stan połączenia i metryki {#connection-state-and-metrics}

Bezpośrednie klienty przeglądarkowe udostępniają `getState()` i `getMetrics()`.
Stany połączenia to `disconnected`, `connecting`, `connected`, `reconnecting`
oraz `failed`. Komponent React wewnątrz `NetronProvider` może odczytać `state`,
`error` i `reconnect` z `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Liczniki te należą do danego klienta. `avgLatency` jest opcjonalne i mierzone w
milisekundach. Użyj pamięci podręcznej zapytań lub [płynnego interfejsu HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
gdy pojedyncze odczyty wymagają buforowania lub deduplikacji.

## Zobacz także {#see-also}

- [Klienci HTTP i WebSocket](./browser.md)
- [Uwierzytelnianie i transport ciasteczek](./auth.md)
- [Subskrypcje w React](./react.md)
- [Routing między wieloma backendami](./multi-backend.md)
