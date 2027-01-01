---
id: "pl/frontend/prism/http"
slug: "/pl/docs/frontend/prism/http"
title: "Klient HTTP"
description: "Typowane żądania REST, anulowanie, interceptory i jawne ponawianie prób."
locale: "pl"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Klient HTTP {#http-client}

Pakiet `@omnitron-dev/prism/http` udostępnia funkcję `createHttpClient` oraz współdzieloną instancję `http`
dla standardowych interfejsów API HTTP. Jest on oddzielony od klienta Netron RPC.
Używaj go do endpointów REST i pobierania plików; w przypadku nazwanych usług RPC użyj
[wiązań Netron w Prism](./index.md#netron-integration--omnitron-devprismnetron).

## Wykonywanie żądania {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Wynikiem jest `HttpResponse<T>` zawierający pola `data`, `status`, `statusText`,
`headers` (znormalizowane do kluczy pisanych małymi literami) oraz oryginalną konfigurację `config`. Parametr generyczny
opisuje oczekiwany ładunek; nie waliduje jednak formatu JSON w czasie wykonywania. Niezaufane dane wejściowe należy walidować
na granicy aplikacji.

Pole `data` żądania jest zawsze serializowane za pomocą `JSON.stringify` — obiekty `FormData`, `Blob`,
`URLSearchParams` oraz surowe ciągi znaków w treści żądania nie są przekazywane bezpośrednio (do przesyłania plików multipart
lub binarnych treści żądań użyj natywnego `fetch`). Automatyczne sprawdzenie nagłówka
`Content-Type: application/json` testuje klucz `headers['content-type']` zapisany małymi literami.
Gdy `responseType` ma wartość `'json'`, nieczytelna lub niebędąca poprawnym JSON-em treść odpowiedzi
odrzuca obietnicę błędem `HttpError` zawierającym status HTTP (nigdy nie zwraca po cichu
`data: null` i nigdy nie ponawia odpowiedzi 2xx).

## Interfejs żądań {#request-surface}

| Metoda | Argumenty |
| --- | --- |
| `get`, `delete`, `head`, `options` | Adres URL i opcjonalna konfiguracja żądania |
| `post`, `put`, `patch` | Adres URL, treść i opcjonalna konfiguracja żądania |
| `request` | Kompletny obiekt `HttpRequestConfig` |
| `extend` | Tworzy kolejnego klienta z połączoną konfiguracją |
| `getConfig` | Odczytuje bieżącą konfigurację klienta |

Funkcja `createHttpClient` przyjmuje opcje `baseUrl`, `headers`, `timeout` (domyślnie `30_000` ms),
`retry`, `withCredentials` (domyślnie `false`, mapowane na `credentials: 'same-origin'`)
oraz początkowe `requestInterceptors`, `responseInterceptors` i `errorInterceptors`.
Konfiguracja pojedynczego żądania (`HttpRequestConfig`) dodaje `params` dla parametrów zapytania,
`headers`, `responseType` (`json`, `text`, `blob` lub `arraybuffer`),
`rawResponse` (pominięcie parsowania odpowiedzi) oraz `tags` (metadane wywołującego). Skonfiguruj
politykę CORS i CSRF serwera zawsze, gdy `withCredentials: true` wykracza poza jedno źródło (origin).
Metoda `extend()` tworzy migawkę bieżących interceptorów rodzica i płytko łączy
`headers` (nie wykonuje głębokiego scalania zagnieżdżonych opcji `retry`).

## Anulowanie żądań przy niszczeniu zasobów {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` jest interfejsem TypeScriptu, a nie klasą czasu wykonywania (zawężaj przechwycone
wartości za pomocą `err instanceof Error && err.name === 'HttpError'`), udostępniając
opcjonalne pola `status`, `statusText`, `data`, `headers`, `cancelled` i `timeout`
oraz konfigurację żądania `config`. Zarówno `signal`, jak i `timeout` pozostają aktywne
podczas odczytywania treści odpowiedzi oraz w trakcie oczekiwania przed ponowną próbą. Awaria sieci może nie mieć statusu HTTP.
Zawęź typ przechwyconej wartości przed odczytaniem tych właściwości.

## Interceptory i ponawianie prób {#interceptors-and-retries}

Metody `addRequestInterceptor`, `addResponseInterceptor` oraz `addErrorInterceptor`
zwracają funkcje usuwające. Długowieczne interceptory instaluj raz; tymczasowe
usuwaj, gdy ich właściciel jest niszczony. Interceptory żądań są uruchamiane ponownie przy każdej
ponownej próbie; interceptory błędów uruchamiają się dopiero po wyczerpaniu limitu prób i
zawsze rzucają błąd dalej (nie mogą podstawić odpowiedzi naprawczej).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfiguracja ponawiania prób przyjmuje `maxRetries` (domyślnie `0`), `retryDelay`
(domyślnie wykładnicze opóźnienie `Math.min(1000 * 2 ** attempt, 30_000)` ms) oraz
`retryCondition(error, attempt)`. Gdy ponawianie jest włączone, domyślna funkcja
`retryCondition` ponawia **wyłącznie bezpieczne metody HTTP (`GET`, `HEAD`, `OPTIONS`)**
przy błędach sieciowych, `5xx` oraz `429` (nigdy nie ponawia żądań anulowanych, tych, które przekroczyły limit czasu,
błędów parsowania treści odpowiedzi 2xx ani błędów interceptorów odpowiedzi). Operacje zapisu
(`POST`, `PUT`, `PATCH`, `DELETE`) wymagają jawnej funkcji `retryCondition` po stronie wywołującego
oraz obsługi idempotentności po stronie serwera, aby ponowne wykonanie było bezpieczne. Domyślny
`timeout` żądania wynosi `30_000` ms.

Klient dostarcza warstwę transportową, a nie pamięć podręczną dla Reacta. Użyj
[hooków zapytań Netron](../netron/react.md) dla stanu serwera Netron lub pozwól
aplikacji korzystającej samodzielnie zarządzać pamięcią podręczną i jej unieważnianiem dla interfejsu REST API.
