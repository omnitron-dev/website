---
id: "pl/frontend/prism/http"
slug: "/pl/docs/frontend/prism/http"
title: "Klient HTTP"
description: "Typowane żądania REST, anulowanie, interceptory i jawne ponawianie prób."
locale: "pl"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Klient HTTP {#http-client}

`@omnitron-dev/prism/http` udostępnia funkcję `createHttpClient` oraz współdzieloną
instancję `http` do obsługi standardowych API HTTP. Jest to warstwa odrębna od klienta Netron RPC.
Używaj jej do punktów końcowych REST oraz pobierania plików; dla nazwanych usług RPC korzystaj z
[wiązań Prism dla Netron](./index.md#netron-integration--omnitron-devprismnetron).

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

Wynikiem jest obiekt `HttpResponse<T>` zawierający pola `data`, `status`, `statusText`,
`headers` (z kluczami znormalizowanymi do małych liter) oraz oryginalny obiekt `config`. Parametr generyczny
określa oczekiwany typ danych; nie przeprowadza jednak walidacji JSON w czasie wykonania. Waliduj
niezaufane dane na granicy aplikacji.

Pole `data` żądania jest zawsze serializowane za pomocą `JSON.stringify` — obiekty `FormData`, `Blob`,
`URLSearchParams` oraz surowe ciągi znaków nie są przekazywane bezpośrednio w niezmienionej postaci (do przesyłania danych wieloczęściowych lub binarnych ciał żądań użyj natywnego `fetch`). Automatyczne sprawdzanie nagłówka
`Content-Type: application/json` weryfikuje klucz `headers['content-type']` zapisany małymi literami.
Gdy `responseType` ma wartość `'json'`, ciało odpowiedzi niebędące formatem JSON kończy się pomyślnym rozwiązaniem obietnicy z `data: null` zamiast rzucenia wyjątku.

## Interfejs żądań {#request-surface}

| Metoda | Argumenty |
| --- | --- |
| `get`, `delete`, `head`, `options` | Adres URL i opcjonalna konfiguracja żądania |
| `post`, `put`, `patch` | Adres URL, ciało żądania i opcjonalna konfiguracja żądania |
| `request` | Pełny obiekt `HttpRequestConfig` |
| `extend` | Tworzy kolejnego klienta ze scaloną konfiguracją |
| `getConfig` | Odczytuje bieżącą konfigurację klienta |

Funkcja `createHttpClient` przyjmuje opcje `baseUrl`, `headers`, `timeout` (domyślnie `30_000` ms),
`retry`, `withCredentials` (domyślnie `false`, co odpowiada `credentials: 'same-origin'`),
a także początkowe tablice `requestInterceptors`, `responseInterceptors` i `errorInterceptors`.
Konfiguracja pojedynczego żądania (`HttpRequestConfig`) dodaje opcje `params` dla parametrów zapytania,
`headers`, `responseType` (`json`, `text`, `blob` lub `arraybuffer`),
`rawResponse` (pominięcie parsowania odpowiedzi) oraz `tags` (metadane wywołującego). Skonfiguruj
politykę CORS i CSRF po stronie serwera zawsze, gdy `withCredentials: true` dotyczy żądań między różnymi źródłami (cross-origin). Metoda `extend()` tworzy migawkę bieżących interceptorów klienta nadrzędnego i płytko scala
`headers` (nie wykonuje głębokiego scalania zagnieżdżonych opcji `retry`).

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

`HttpError` jest interfejsem TypeScript, a nie klasą czasu wykonania (zawężaj przechwycone
wartości za pomocą `err instanceof Error && err.name === 'HttpError'`), udostępniającym
opcjonalne pola `status`, `statusText`, `data`, `headers`, `cancelled` i `timeout`
oraz pole `config` żądania. Błąd sieciowy może nie mieć statusu HTTP.
Zawęź typ przechwyconej wartości przed odczytaniem tych właściwości.

## Interceptory i ponawianie prób {#interceptors-and-retries}

Metody `addRequestInterceptor`, `addResponseInterceptor` i `addErrorInterceptor`
zwracają funkcje usuwające. Długowieczne interceptory rejestruj raz; tymczasowe
usuwaj w momencie zwalniania ich właściciela. Interceptory żądań są uruchamiane ponownie przy każdej
kolejnej próbie; interceptory błędów wykonują się dopiero po wyczerpaniu ponownych prób i
zawsze ponownie rzucają błąd (nie mogą podstawić odpowiedzi zastępczej).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfiguracja ponawiania prób przyjmuje pola `maxRetries` (domyślnie `0`), `retryDelay`
(domyślnie wykładnicze opóźnienie `Math.min(1000 * 2 ** attempt, 30_000)` ms) oraz
`retryCondition(error, attempt)` (domyślnie ponawia błędy sieciowe, `5xx` i
`429`, nigdy nie ponawiając żądań anulowanych ani tych, które przekroczyły limit czasu). Domyślny
`timeout` żądania wynosi `30_000` ms. Określaj politykę ponawiania prób jawnie dla danej
operacji: powtórne wysłanie żądania płatności lub utworzenia zasobu może zduplikować efekt uboczny.
Zanim takie żądanie będzie można bezpiecznie ponowić, wymagany jest klucz idempotentności oraz obsługa po stronie serwera.

Klient dostarcza mechanikę warstwy transportowej, a nie pamięć podręczną React. Użyj
[hooków zapytań Netron](../netron/react.md) dla stanu serwera Netron lub pozwól
aplikacji klienckiej samodzielnie zarządzać buforowaniem i unieważnianiem pamięci podręcznej dla API REST.
