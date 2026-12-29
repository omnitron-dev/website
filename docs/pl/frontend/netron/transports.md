---
sidebar_position: 4
id: "pl/frontend/netron/transports"
slug: "/pl/docs/frontend/netron/transports"
title: "Transporty"
description: "Wybierz transport Netron, ogranicz czas życia wywołania i obserwuj odzyskiwanie połączenia."
locale: "pl"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Transporty {#transports}

Wybierz transport udostępniany przez usługę pod adresem URL, który wywołujesz. Brama (gateway) może obsługiwać HTTP RPC pod jedną ścieżką, a uaktualnienie do WebSocket pod inną.

| Klient | Zastosowanie | Wybór transportu |
| --- | --- | --- |
| `createClient` / `NetronClient` | Niezależne od frameworka RPC do jednego backendu | domyślnie `http` lub jawnie `websocket` |
| `HttpClient` | HTTP RPC z uwierzytelnianiem lub własnym middleware | HTTP |
| `WebSocketClient` | Binarne RPC, zadania inicjowane przez serwer i zdarzenia ponownego połączenia | WebSocket |
| `createMultiBackendClient` | Wiele backendów z osobnymi punktami końcowymi i politykami | Konfiguracja `http` lub `websocket` dla każdego backendu |
| `NetronReactClient` | Zapytania, mutacje i subskrypcje zdarzeń w React | `http`, `websocket` lub specyficzne dla React `auto` |

## HTTP {#http}

Podaj bezwzględny bazowy adres URL. Klient przeglądarkowy dopisuje `/netron/invoke` i wysyła żądanie JSON POST. Wywołanie `connect()` dla HTTP inicjalizuje klienta lokalnie. Aby sprawdzić, czy usługa jest osiągalna, wywołaj dozwolony odczyt lub jej sondę gotowości (readiness probe).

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

`signal` to lokalny stan sterowania, nigdy nie jest częścią ładunku przesyłanego po sieci. Anulowanie odrzuca wywołanie z `signal.reason`. Limit czasu wywołania (deadline) zaczyna się **przed middleware `PRE_REQUEST`** (middleware może zaostrzyć `ctx.request.timeout`, ale nie może zresetować ani wydłużyć zegara) i obejmuje `PRE_REQUEST`, wykrywanie WebSocket, próby transportu, backoff, dekodowanie treści odpowiedzi oraz middleware `POST_RESPONSE`. Odpowiedź, której nagłówki dotrą przed upływem limitu czasu, może nadal przekroczyć limit podczas odczytywania jej treści. Wywołanie `disconnect()` na `HttpClient` lub zamknięcie/rozłączenie `WebSocketClient` przerywa wszystkie aktywne i kolejkowane wywołania, dzięki czemu nigdy nie zostaną wznowione na nowym połączeniu. Anulowanie oraz upływ limitu czasu nie wyzwalają ponowienia sieciowego ani odświeżania uwierzytelniania. Przerwanie po stronie wywołującego nie wycofuje operacji już zaakceptowanej przez serwer.

Ponowienia sieciowe wymagają **zarówno** `http.retry: true` w kliencie, jak i `idempotent: true` w wywołaniu. Ta druga opcja to deklaracja wywołującego dotycząca operacji, a nie klucz idempotentności ani gwarancja deduplikacji po stronie serwera. Nie ustawiaj jej dla zapisu tylko dlatego, że zerwane połączenie nie zwróciło odpowiedzi. Gdy operacja zapisu musi zostać ponowiona, użyj domenowego identyfikatora operacji z serwerową semantyką ponownego odtwarzania (replay). Bezpośredni klient HTTP nie wnioskuje tej właściwości z nazwy metody.

Dla stałego punktu końcowego RPC użyj `http.redirect` w `createClient` lub przekaż `redirect: 'error'` bezpośrednio do `HttpClient`. Fetch odrzuci wtedy przekierowanie przed ponownym wysłaniem żądania pod inny adres. Chroni to treść publikacji i niestandardowe nagłówki poświadczeń. W przypadku wielu backendów ustaw `http.redirect` na backendzie, który wymaga tej polityki. Pominięcie tej opcji zachowuje domyślne zachowanie przekierowań w Fetch.

Hooki zapytań usług przekazują sygnał anulowania zapytania. Odmontowanie komponentu nie anuluje automatycznie mutacji: jej wynik po stronie serwera mógł już zostać zatwierdzony.

### Format przesyłu HTTP {#http-wire-format}

Bezpośredni transport przeglądarkowy wysyła JSON metodą POST na `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Pomyślna odpowiedź zawiera ten sam `id`, `success: true` oraz `data`. Nieudane wywołanie zawiera `success: false` oraz ustrukturyzowany obiekt `error`. Titan może również odrzucić żądanie przed przyjęciem do RPC za pomocą błędu transportu HTTP. Klient odróżnia taką odmowę od poprawnej koperty RPC. Niezgodny identyfikator, zniekształcona koperta lub błąd HTTP zawierający sukces RPC zostają odrzucone. Ładunki aplikacji nadal wymagają własnych schematów czasu wykonania; zwracany typ TypeScript nie potrafi zwalidować bajtów otrzymanych z sieci.

## WebSocket {#websocket}

Użyj adresu URL binarnego nasłuchu WebSocket w Netron. Zaczekaj na `connect()` przed wysyłaniem wywołań — metoda czeka na uzgodnienie połączenia (handshake) Netron. Używaj bezpośredniego klienta do obsługi zdarzeń połączenia, wykrywania usług lub procedur obsługi zadań inicjowanych przez serwer.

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

Wykrywanie usług (service discovery) rozwiązuje sieciowy identyfikator definicji usługi na połączonym serwerze. Jest to funkcja opcjonalna (opt-in) — włączaj ją wyłącznie dla zaufanego punktu końcowego. Alternatywnie dostarcz znaną mapę `serviceDefinitions`. Zarejestruj nazwane zadanie inicjowane przez serwer za pomocą `socket.onTask(name, handler)`, gdy wymaga tego kontrakt usługi. `discoverServices()` łączy współbieżne zapytania z automatycznym wykrywaniem w `invoke()`, natomiast `clearDiscoveredDefinitions()` oraz ponowne połączenia wycofują oczekujące zapytania (spóźnione odpowiedzi odrzucane są z błędem `ConnectionError`). Jeśli wywołanie trafi na błąd nieaktualnej definicji, `WebSocketClient` czyści buforowane `defId` i automatycznie ponownie wykrywa oraz ponawia wywołanie w ramach tej samej operacji **tylko wtedy, gdy `options.idempotent === true`**; wywołania nieidempotentne unieważniają buforowaną definicję i przekazują błąd dalej.

`isConnected()` przyjmuje wartość `true`, a zdarzenie `'connect'` jest emitowane dopiero po zakończeniu uzgadniania połączenia Netron. Nasłuchy gniazda są powiązane ściśle z bieżącą instancją gniazda, dzięki czemu wywołania zwrotne lub odpowiedzi na zadania ze starego/zamkniętego gniazda są ignorowane.

### Zachowanie przy ponownym łączeniu {#reconnect-behaviour}

Automatyczne ponowne łączenie jest domyślnie włączone. Bazowy interwał ponowień wynosi 1000 ms, a domyślny limit prób to `Infinity`. Zwykłe ponowienia stosują wykładnicze wydłużanie czasu oczekiwania (exponential backoff) z losowym rozrzutem (jitter), ograniczone do 30 sekund przy domyślnej bazie. Restart serwera zasygnalizowany kodem zamknięcia 1012 otrzymuje początkowe losowe opóźnienie 1–3 sekund. Zdarzenie `reconnecting` udostępnia rzeczywiste opóźnienie. Wyczerpanie skończonego limitu ustawia stan na `failed` i emituje `reconnect-failed`. Jawne wywołanie `disconnect()` kończy pętlę ponownego łączenia.

Zamknięte gniazdo odrzuca oczekujące wywołania. W przypadku przerwanej operacji zapisu sprawdź jej zapisany wynik przed ponownym przesłaniem. W przypadku zdarzeń menedżer subskrypcji React ponownie rejestruje subskrybowane nazwy po przywróceniu połączenia. Odzyskaj zdarzenia pominięte w czasie przerwy, korzystając z kursora usługi lub świeżej migawki (snapshot).

Klasy klientów bezpośrednich można również importować osobno z `@omnitron-dev/netron-browser/client/http` oraz `@omnitron-dev/netron-browser/client/websocket`.

### Wybór lidera WebSocket między kartami {#multi-tab-leader-election}

Aby utrzymać jedno współdzielone połączenie WebSocket na profil przeglądarki pomiędzy wieloma otwartymi kartami, użyj `createLeaderElection` z `@omnitron-dev/netron-browser` (opartego na `createWebLocksAdapter` i `createBroadcastChannelAdapter` lub wstrzykiwalnych adapterach `ILeaderLock` / `ILeaderChannel` w testach; rzuca `LeaderElectionUnavailableError`, gdy niedostępne są ani Web Locks, ani BroadcastChannel):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Gdy karta lidera zostanie zamknięta lub wywoła `dispose()`, przeglądarka zwalnia blokadę Web Lock i automatycznie promuje kolejną oczekującą kartę.

## Wybór transportu w React {#react-transport-selection}

Użyj `transport: 'http'` dla API działającego wyłącznie przez HTTP, w tym aplikacji React za bramą HTTP. Użyj `'websocket'` dla usługi działającej wyłącznie przez WebSocket.

`NetronReactClient` domyślnie używa `'auto'`. Bez przeglądarkowego obiektu `window` wybiera HTTP. W przeglądarce najpierw otwiera WebSocket, czeka na handshake, a następnie inicjalizuje HTTP z tym samym skonfigurowanym adresem URL. Wywołania preferują połączony WebSocket i mogą korzystać z zainicjalizowanego klienta HTTP, gdy gniazdo jest niedostępne. Jeśli początkowe połączenie WebSocket zakończy się niepowodzeniem, `connect()` odrzuca przed inicjalizacją HTTP. W tym trybie podaj bezwzględny bazowy adres HTTP(S), który obsługuje zarówno uaktualnienie WebSocket, jak i ścieżkę HTTP RPC. W przypadku osobnych punktów końcowych skonfiguruj każdy backend jawnie.

## Stan połączenia i metryki {#connection-state-and-metrics}

Bezpośredni klienci przeglądarkowi udostępniają `getState()` i `getMetrics()`. Stany połączenia to `disconnected`, `connecting`, `connected`, `reconnecting` i `failed`. Komponent React wewnątrz `NetronProvider` może odczytać `state`, `error` oraz `reconnect` z `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Liczniki te należą do tego konkretnego klienta. Pole `avgLatency` jest opcjonalne i mierzone w milisekundach. Użyj pamięci podręcznej zapytań lub [płynnego interfejsu HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), gdy pojedyncze odczyty wymagają buforowania lub deduplikacji.

## Zobacz też {#see-also}

- [Klienci HTTP i WebSocket](./browser.md)
- [Uwierzytelnianie i transport oparty na ciasteczkach](./auth.md)
- [Subskrypcje React](./react.md)
- [Routing do wielu backendów](./multi-backend.md)
