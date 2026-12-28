---
sidebar_position: 4
id: "pl/frontend/netron/transports"
slug: "/pl/docs/frontend/netron/transports"
title: "Transporty"
description: "Wybierz transport Netron, ogranicz czas życia wywołania i obserwuj odzyskiwanie połączenia."
locale: "pl"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Transporty {#transports}

Wybierz transport udostępniany przez usługę pod wywoływanym adresem URL. Brama sieciowa
może obsługiwać RPC przez HTTP pod jedną ścieżką, a aktualizację połączenia do WebSocket pod inną.

| Klient | Zastosowanie | Wybór transportu |
| --- | --- | --- |
| `createClient` / `NetronClient` | Niezależne od frameworka RPC do jednego backendu | Domyślnie `http` lub jawnie `websocket` |
| `HttpClient` | RPC przez HTTP z uwierzytelnianiem lub własnym middleware | HTTP |
| `WebSocketClient` | Binarne RPC, zadania inicjowane przez serwer i zdarzenia ponownego łączenia | WebSocket |
| `createMultiBackendClient` | Wiele backendów z osobnymi punktami końcowymi i politykami | Konfiguracja `http` lub `websocket` dla każdego backendu |
| `NetronReactClient` | Zapytania, mutacje i subskrypcje zdarzeń w React | `http`, `websocket` lub specyficzny dla React tryb `auto` |

## HTTP {#http}

Podaj bezwzględny bazowy adres URL. Klient przeglądarkowy dopisuje `/netron/invoke` i
wysyła żądanie POST z ładunkiem JSON. Wywołanie `connect()` dla HTTP inicjalizuje klienta lokalnie. Aby sprawdzić,
czy usługa jest osiągalna, wywołaj dozwoloną operację odczytu lub jej sondę gotowości.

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

### Czas życia wywołania i ponawianie {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` to lokalny stan sterujący, nigdy nie jest częścią ładunku przesyłanego po sieci. Anulowanie
odrzuca wywołanie z powodem `signal.reason`. Termin graniczny obejmuje próby transportowe, backoff,
dekodowanie treści odpowiedzi oraz middleware odpowiedzi. Odpowiedź, której nagłówki dotrą
przed upływem terminu granicznego, nadal może przekroczyć limit czasu podczas odczytywania jej treści.
Anulowanie i upływ terminu granicznego nie wyzwalają ponowienia sieciowego ani odświeżenia uwierzytelniania.
Przerwanie po stronie wywołującego nie wycofuje operacji już przyjętej przez serwer.

Ponowienia sieciowe wymagają **zarówno** ustawienia `http.retry: true` po stronie klienta, jak i
`idempotent: true` w wywołaniu. Druga opcja jest deklaracją wywołującego dotyczącą charakteru operacji,
a nie kluczem idempotentności czy gwarancją deduplikacji po stronie serwera. Nie ustawiaj jej dla
operacji zapisu wyłącznie dlatego, że zerwane połączenie nie zwróciło odpowiedzi. Gdy zapis musi zostać ponowiony,
użyj domenowego identyfikatora operacji z semantyką ponownego odtwarzania po stronie serwera.
Bezpośredni klient HTTP nie wnioskuje tej właściwości na podstawie nazwy metody.

Dla stałego punktu końcowego RPC użyj `http.redirect` w `createClient` lub przekaż
`redirect: 'error'` bezpośrednio do `HttpClient`.
Fetch odrzuci wówczas przekierowanie przed powtórzeniem żądania pod innym adresem.
Chroni to treści publikacji oraz niestandardowe nagłówki poświadczeń. Przy wielu
backendach ustaw `http.redirect` dla backendu, który wymaga takiej polityki. Pominięcie
tej opcji zachowuje domyślne zachowanie przekierowań interfejsu Fetch.

Hooki zapytań usług przekazują dalej sygnał anulowania zapytania. Odmontowanie komponentu nie
anuluje automatycznie mutacji: jej wynik po stronie serwera może być już zatwierdzony.

### Format przewodowy HTTP {#http-wire-format}

Bezpośredni transport przeglądarkowy wysyła żądanie POST z danymi JSON na adres `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Pomyślna odpowiedź zawiera ten sam identyfikator `id`, `success: true` oraz `data`.
Nieudane wywołanie zawiera `success: false` oraz ustrukturyzowany obiekt `error`. Titan może
również odrzucić żądanie przed przyjęciem do RPC za pomocą błędu transportowego HTTP. Klient
odróżnia taką odmowę od poprawnej koperty RPC. Niezgodne ID,
zniekształcona koperta lub błąd HTTP przenoszący sukces RPC są odrzucane.
Ładunki aplikacyjne nadal wymagają własnych schematów walidacji w czasie wykonywania; typ zwracany
w TypeScript nie jest w stanie zweryfikować bajtów odebranych z sieci.

## WebSocket {#websocket}

Użyj adresu URL binarnego nasłuchiwacza WebSocket Netron. Przed wysłaniem wywołań zaczekaj na
zakończenie `connect()`. Oczekuje ono na uzgodnienie połączenia Netron. Bezpośredniego klienta używaj do
obsługi zdarzeń połączenia, wykrywania usług lub procedur obsługi zadań inicjowanych przez serwer.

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

Wykrywanie usług rozwiązuje przewodowy identyfikator definicji usługi na połączonym
serwerze. Jest to mechanizm opcjonalny — włączaj go wyłącznie dla zaufanych punktów końcowych. Alternatywnie
przekaż znaną mapę `serviceDefinitions`. Zarejestruj nazwane zadanie inicjowane przez serwer
za pomocą `socket.onTask(name, handler)`, gdy wymaga tego kontrakt usługi.

### Zachowanie przy ponownym łączeniu {#reconnect-behaviour}

Automatyczne ponowne łączenie jest domyślnie włączone. Bazowy interwał ponawiania wynosi 1000 ms,
a domyślny limit prób to `Infinity`. Zwykłe ponowienia wykorzystują wykładnicze
wydłużanie czasu (backoff) z losowym odchyleniem (jitter), ograniczone do 30 sekund przy domyślnej wartości bazowej. Restart serwera
sygnalizowany kodem zamknięcia 1012 otrzymuje początkowe opóźnienie z losowym odchyleniem wynoszące 1–3 sekundy.
Zdarzenie `reconnecting` udostępnia rzeczywiste opóźnienie. Wyczerpanie skończonego limitu
ustawia stan na `failed` i emituje `reconnect-failed`. Jawne wywołanie `disconnect()`
kończy pętlę ponownego łączenia.

Zamknięte gniazdo odrzuca oczekujące wywołania. W przypadku przerwanej operacji zapisu
zweryfikuj jej utrwalony rezultat przed ponownym wysłaniem. W przypadku zdarzeń menedżer
subskrypcji React po ponownym połączeniu ponownie rejestruje subskrybowane nazwy. Odzyskaj
zdarzenia pominięte podczas przerwy za pomocą kursora usługi lub świeżej migawki.

Klasy bezpośrednich klientów można również importować osobno z
`@omnitron-dev/netron-browser/client/http` oraz
`@omnitron-dev/netron-browser/client/websocket`.

### Wybór lidera WebSocket między kartami {#multi-tab-leader-election}

Aby utrzymywać jedno współdzielone połączenie WebSocket na profil przeglądarki pomiędzy wieloma otwartymi kartami, użyj
`createLeaderElection` z `@omnitron-dev/netron-browser` (opartego na
`createWebLocksAdapter` i `createBroadcastChannelAdapter` lub wstrzykiwalnych
adapterach `ILeaderLock` / `ILeaderChannel` w testach; rzuca
`LeaderElectionUnavailableError`, gdy niedostępne są ani Web Locks, ani
BroadcastChannel):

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

Gdy karta będąca liderem zostanie zamknięta lub wywoła `dispose()`, przeglądarka zwalnia blokadę Web
Lock i automatycznie promuje kolejną oczekującą kartę.

## Wybór transportu w React {#react-transport-selection}

Użyj `transport: 'http'` dla API działającego wyłącznie po HTTP, w tym dla aplikacji React
za bramą HTTP. Użyj `'websocket'` dla usługi działającej wyłącznie po WebSocket.

Domyślnym trybem `NetronReactClient` jest `'auto'`. Bez przeglądarkowego obiektu `window` wybiera on
HTTP. W przeglądarce najpierw otwiera połączenie WebSocket, czeka na uzgodnienie połączenia, a następnie
inicjalizuje HTTP z tym samym skonfigurowanym adresem URL. Wywołania preferują połączony
WebSocket i mogą korzystać z zainicjalizowanego klienta HTTP, gdy gniazdo jest niedostępne.
Jeśli początkowe połączenie WebSocket się nie powiedzie, `connect()` odrzuca przed inicjalizacją
HTTP. W tym trybie podaj bezwzględny bazowy adres HTTP(S), który obsługuje
zarówno aktualizację do WebSocket, jak i ścieżkę RPC HTTP. Dla osobnych punktów końcowych
skonfiguruj każdy backend jawnie.

## Stan połączenia i metryki {#connection-state-and-metrics}

Bezpośredni klienci przeglądarkowi udostępniają metody `getState()` oraz `getMetrics()`.
Stany połączenia to `disconnected`, `connecting`, `connected`,
`reconnecting` oraz `failed`. Komponent React wewnątrz `NetronProvider`
może odczytywać `state`, `error` i `reconnect` za pomocą `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Liczniki te należą do tego klienta. `avgLatency` jest opcjonalne i mierzone
w milisekundach. Użyj pamięci podręcznej zapytań lub [płynnego interfejsu HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
gdy pojedyncze operacje odczytu wymagają buforowania lub deduplikacji.

## Zobacz też {#see-also}

- [Klienci HTTP i WebSocket](./browser.md)
- [Uwierzytelnianie i transport ciasteczek](./auth.md)
- [Subskrypcje React](./react.md)
- [Routing między wieloma backendami](./multi-backend.md)
