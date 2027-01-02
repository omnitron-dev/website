---
id: "pl/frontend/prism/http"
slug: "/pl/docs/frontend/prism/http"
title: "Klient HTTP"
description: "Typowane żądania REST, anulowanie, interceptory i jawne ponawianie prób."
locale: "pl"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# Klient HTTP {#http-client}

`@omnitron-dev/prism/http` udostępnia funkcję `createHttpClient` oraz współdzieloną instancję `http` dla standardowych interfejsów HTTP API. Jest on niezależny od klienta Netron RPC. Używaj go do endpointów REST i pobierania plików; w przypadku nazwanych usług RPC korzystaj z [powiązań Netron w Prism](./index.md#netron-integration--omnitron-devprismnetron).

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

Wynikiem jest obiekt `HttpResponse<T>` zawierający pola `data`, `status`, `statusText`, `headers` (z kluczami znormalizowanymi do małych liter) oraz oryginalny obiekt `config`. Typ generyczny opisuje oczekiwany ładunek; nie waliduje on JSON-a w czasie wykonania. Niezaufane dane należy walidować na granicy aplikacji.

Dane żądania (`data`) są zawsze serializowane za pomocą `JSON.stringify` — obiekty `FormData`, `Blob`, `URLSearchParams` oraz surowe ciągi znaków nie są przekazywane bezpośrednio w niezmienionej postaci (do przesyłania danych wieloczęściowych lub binarnych użyj natywnego `fetch`). Automatyczne sprawdzanie `Content-Type: application/json` weryfikuje klucz `headers['content-type']` pisany małymi literami. Gdy `responseType` ma wartość `'json'`, nieczytelna treść odpowiedzi lub odpowiedź niebędąca poprawnym formatem JSON jest odrzucana błędem `HttpError` zawierającym status HTTP (nigdy nie zwraca po cichu `data: null` i nigdy nie ponawia odpowiedzi 2xx).

## Interfejs żądań {#request-surface}

| Metoda | Argumenty |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL i opcjonalna konfiguracja żądania |
| `post`, `put`, `patch` | URL, treść żądania i opcjonalna konfiguracja żądania |
| `request` | Pełna konfiguracja `HttpRequestConfig` |
| `extend` | Tworzy kolejnego klienta ze scaloną konfiguracją |
| `getConfig` | Odczytuje bieżącą konfigurację klienta |

`createHttpClient` przyjmuje opcje `baseUrl`, `headers`, `timeout` (domyślnie `30_000` ms), `retry`, `withCredentials` (domyślnie `false`, co odpowiada `credentials: 'same-origin'`), a także początkowe listy `requestInterceptors`, `responseInterceptors` oraz `errorInterceptors`. Konfiguracja pojedynczego żądania (`HttpRequestConfig`) dodaje `params` dla parametrów zapytania, `headers`, `responseType` (`json`, `text`, `blob` lub `arraybuffer`), `rawResponse` (pominięcie parsowania odpowiedzi) oraz `tags` (metadane wywołującego). Jeśli `withCredentials: true` przekracza granicę źródła (origin), skonfiguruj odpowiednio politykę CORS i CSRF na serwerze. Metoda `extend()` tworzy migawkę bieżących interceptorów klienta nadrzędnego i płytko scala `headers` (nie scala głęboko zagnieżdżonych opcji `retry`).

## Anulowanie pracy przy zwalnianiu zasobów {#cancel-work-on-disposal}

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

`HttpError` jest interfejsem TypeScript, a nie klasą czasu wykonania (przechwycone wartości należy zawężać za pomocą `err instanceof Error && err.name === 'HttpError'`), i udostępnia opcjonalne pola `status`, `statusText`, `data`, `headers`, `cancelled` i `timeout`, a także pole `config` żądania. `timeout` obowiązuje osobno dla każdej próby (obejmuje `fetch` i odczyt treści odpowiedzi, a przed oczekiwaniem w ramach backoffu ponowienia jest czyszczony), natomiast `signal` pozostaje aktywny zarówno podczas odczytu treści odpowiedzi, jak i w czasie oczekiwania przed ponowną próbą. Błąd sieciowy może nie zawierać statusu HTTP. Przed odczytem tych właściwości należy zawęzić typ przechwyconej wartości.

## Interceptory i ponawianie prób {#interceptors-and-retries}

Metody `addRequestInterceptor`, `addResponseInterceptor` i `addErrorInterceptor` zwracają funkcje usuwające. Długowieczne interceptory rejestruj raz; tymczasowe usuwaj przy zwalnianiu zasobów ich właściciela. Interceptory żądań wykonują się ponownie przy każdej próbie ponowienia; interceptory błędów uruchamiają się dopiero po wyczerpaniu ponowień i zawsze ponownie rzucają błąd (nie mogą podstawić odpowiedzi zastępczej).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfiguracja ponawiania przyjmuje `maxRetries` (domyślnie `0`), `retryDelay` (domyślnie wykładniczy backoff `Math.min(1000 * 2 ** attempt, 30_000)` ms) oraz `retryCondition(error, attempt)`. Gdy ponawianie jest włączone, domyślna funkcja `retryCondition` ponawia **wyłącznie bezpieczne metody HTTP (`GET`, `HEAD`, `OPTIONS`)** przy błędach sieciowych, kodach `5xx` oraz `429` (nigdy nie ponawia żądań anulowanych, przekroczonych czasowo, błędów parsowania odpowiedzi 2xx ani błędów interceptorów odpowiedzi). Operacje zapisu (`POST`, `PUT`, `PATCH`, `DELETE`) wymagają jawnej funkcji `retryCondition` po stronie wywołującego oraz wsparcia idempotentności po stronie serwera, aby ich powtórzenie było bezpieczne. Domyślny `timeout` żądania wynosi `30_000` ms.

Klient dostarcza warstwę transportową, a nie pamięć podręczną dla Reacta. Do obsługi stanu serwera Netron używaj [hooków zapytań Netron](../netron/react.md) lub pozwól aplikacji konsumującej zarządzać buforowaniem i unieważnianiem pamięci podręcznej dla API REST.
