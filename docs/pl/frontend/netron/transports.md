---
sidebar_position: 4
id: "pl/frontend/netron/transports"
slug: "/pl/docs/frontend/netron/transports"
title: "Transporty"
description: "Wybierz transport Netron, ogranicz czas życia wywołania i obserwuj odzyskiwanie połączenia."
locale: "pl"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Transporty {#transports}

Wybierz transport udostępniany przez usługę pod wywoływanym adresem URL. Bramka
może obsługiwać HTTP RPC pod jedną ścieżką, a aktualizację połączenia do WebSocket pod inną.

| Klient | Zastosowanie | Wybór transportu |
| --- | --- | --- |
| `createClient` / `NetronClient` | Niezależne od frameworka RPC do jednego backendu | Domyślnie `http` lub jawnie `websocket` |
| `HttpClient` | HTTP RPC z uwierzytelnianiem lub własnym middleware | HTTP |
| `WebSocketClient` | Binarne RPC, zadania inicjowane przez serwer i zdarzenia ponownego połączenia | WebSocket |
| `createMultiBackendClient` | Wiele backendów z osobnymi punktami końcowymi i politykami | Konfiguracja `http` lub `websocket` dla każdego backendu |
| `NetronReactClient` | Zapytania, mutacje i subskrypcje zdarzeń w React | `http`, `websocket` lub specyficzne dla React `auto` |

## HTTP {#http}

Podaj bezwzględny bazowy adres URL. Klient przeglądarkowy dopisuje `/netron/invoke` i
wysyła żądanie POST z danymi JSON. Wywołanie `connect()` w trybie HTTP inicjalizuje klienta lokalnie. Aby sprawdzić,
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

`signal` jest lokalnym stanem sterującym i nigdy nie stanowi części ładunku przesyłanego przez sieć. Anulowanie
powoduje odrzucenie wywołania z błędem `signal.reason`. Limit czasu obejmuje próby transportowe, oczekiwanie przed ponowieniem,
dekodowanie treści odpowiedzi oraz middleware odpowiedzi. Odpowiedź, której nagłówki dotrą
przed upływem limitu czasu, może nadal przekroczyć ten limit podczas odczytu jej treści.
Anulowanie ani upływ limitu czasu nie wyzwalają ponowienia sieciowego ani odświeżenia uwierzytelnienia.
Przerwanie po stronie wywołującego nie wycofuje operacji już przyjętej przez serwer.

Ponowienia sieciowe wymagają **zarówno** ustawienia `http.retry: true` na kliencie, jak i opcji
`idempotent: true` w wywołaniu. Druga opcja stanowi deklarację wywołującego dotyczącą operacji,
a nie klucz idempotentności czy gwarancję deduplikacji po stronie serwera. Nie ustawiaj jej dla
operacji modyfikującej wyłącznie dlatego, że zerwane połączenie nie zwróciło odpowiedzi. Jeśli
operację modyfikującą trzeba ponawiać, użyj domenowego identyfikatora operacji z serwerową semantyką ponownego wykonania.
Bezpośredni klient HTTP nie wnioskuje tej właściwości na podstawie nazwy metody.

W przypadku stałego punktu końcowego RPC użyj opcji `http.redirect` w `createClient` albo przekaż
`redirect: 'error'` bezpośrednio do `HttpClient`.
Fetch odrzuci wtedy przekierowanie przed ponownym wysłaniem żądania pod inny adres.
Chroni to treść publikacji oraz własne nagłówki poświadczeń. W konfiguracji z wieloma
backendami ustaw `http.redirect` na tym backendzie, który wymaga takiej polityki. Pominięcie
tej opcji zachowuje domyślne zachowanie Fetch dla przekierowań.

Hooki zapytań usługi przekazują dalej sygnał anulowania zapytania. Odmontowanie komponentu nie
anuluje automatycznie mutacji: jej rezultat po stronie serwera może być już zatwierdzony.

### Format przewodowy HTTP {#http-wire-format}

Bezpośredni transport przeglądarkowy wysyła JSON metodą POST na `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Pomyślna odpowiedź zawiera ten sam `id`, `success: true` oraz `data`.
Nieudane wywołanie zawiera `success: false` oraz ustrukturyzowany `error`. Titan może
też odrzucić żądanie przed dopuszczeniem do warstwy RPC za pomocą błędu transportu HTTP.
Klient odróżnia taką odmowę od poprawnej koperty RPC. Niezgodny
identyfikator, uszkodzona koperta lub błąd HTTP niosący odpowiedź RPC oznaczoną jako sukces zostaną odrzucone.
Ładunki aplikacji nadal wymagają własnych schematów weryfikacji w czasie wykonania; zwracany typ TypeScript
nie waliduje bajtów odebranych z sieci.

## WebSocket {#websocket}

Użyj adresu URL binarnego nasłuchiwacza WebSocket Netron. Przed wysłaniem wywołań poczekaj na `connect()`,
które oczekuje na uzgodnienie połączenia (handshake) Netron. Użyj bezpośredniego klienta do
obsługi zdarzeń połączenia, wykrywania usług lub obsługi zadań inicjowanych przez serwer.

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

Wykrywanie usług rozpoznaje identyfikator definicji przewodowej usługi na połączonym
serwerze. Funkcja ta wymaga jawnego włączenia. Włączaj ją wyłącznie dla zaufanych punktów końcowych. Alternatywnie
podaj znaną mapę `serviceDefinitions`. Gdy kontrakt usługi tego wymaga, zarejestruj nazwane zadanie inicjowane przez serwer
za pomocą `socket.onTask(name, handler)`.

### Zachowanie przy ponownym łączeniu {#reconnect-behaviour}

Automatyczne ponowne łączenie jest domyślnie włączone. Bazowy interwał ponowienia wynosi 1000 ms,
a domyślny limit prób to `Infinity`. Zwykłe ponowienia stosują wykładnicze
wydłużanie czasu oczekiwania z losowym rozrzutem (jitter), ograniczone przy domyślnej bazie do 30 sekund. Restart serwera
zasygnalizowany kodem zamknięcia 1012 otrzymuje początkowe opóźnienie z rozrzutem wynoszące 1–3 sekundy.
Zdarzenie `reconnecting` udostępnia rzeczywiste opóźnienie. Wyczerpanie skończonego limitu
ustawia stan na `failed` i emituje `reconnect-failed`. Jawne wywołanie `disconnect()`
kończy pętlę ponownego łączenia.

Zamknięcie gniazda odrzuca jego oczekujące wywołania. W przypadku przerwania operacji modyfikacji
zweryfikuj jej odnotowany rezultat przed ponownym wysłaniem. W przypadku zdarzeń menedżer
subskrypcji React ponownie rejestruje subskrybowane nazwy po odzyskaniu połączenia. Zdarzenia
pominięte podczas przerwy odzyskuj za pomocą kursora usługi lub świeżej migawki.

## Wybór transportu w React {#react-transport-selection}

Użyj `transport: 'http'` dla API działającego wyłącznie przez HTTP, w tym aplikacji React
za bramką HTTP. Użyj `'websocket'` dla usługi działającej wyłącznie przez WebSocket.

`NetronReactClient` domyślnie używa trybu `'auto'`. Bez obiektu `window` przeglądarki wybiera
HTTP. W przeglądarce najpierw otwiera połączenie WebSocket, czeka na uzgodnienie połączenia, a następnie
inicjalizuje HTTP tym samym skonfigurowanym adresem URL. Wywołania preferują połączony
WebSocket i mogą korzystać z zainicjalizowanego klienta HTTP, gdy gniazdo jest niedostępne.
Jeśli początkowe połączenie WebSocket się nie powiedzie, `connect()` odrzuca obietnicę przed inicjalizacją
HTTP. W tym trybie podaj bezwzględny bazowy adres HTTP(S), który obsługuje
zarówno aktualizację do WebSocket, jak i ścieżkę HTTP RPC. Dla osobnych punktów końcowych
skonfiguruj każdy backend jawnie.

## Stan połączenia i metryki {#connection-state-and-metrics}

Bezpośredni klienci przeglądarkowi udostępniają metody `getState()` oraz `getMetrics()`.
Stany połączenia to `disconnected`, `connecting`, `connected`,
`reconnecting` oraz `failed`. Komponent React wewnątrz `NetronProvider`
może odczytać `state`, `error` i `reconnect` z `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Liczniki te należą do tego konkretnego klienta. Pole `avgLatency` jest opcjonalne i mierzone
w milisekundach. Użyj pamięci podręcznej zapytań lub [płynnego interfejsu HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
gdy pojedyncze operacje odczytu wymagają buforowania lub deduplikacji.

## Zobacz też {#see-also}

- [Klienci HTTP i WebSocket](./browser.md)
- [Uwierzytelnianie i transport ciasteczek](./auth.md)
- [Subskrypcje w React](./react.md)
- [Routing między wieloma backendami](./multi-backend.md)
