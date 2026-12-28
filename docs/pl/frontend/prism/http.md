---
id: "pl/frontend/prism/http"
slug: "/pl/docs/frontend/prism/http"
title: "Klient HTTP"
description: "Typowane żądania REST, anulowanie, interceptory i jawne ponawianie prób."
locale: "pl"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Klient HTTP {#http-client}

`@omnitron-dev/prism/http` udostępnia `createHttpClient` oraz współdzieloną
instancję `http` do obsługi standardowych interfejsów HTTP API. Jest to moduł
oddzielny od klienta Netron RPC. Używaj go do endpointów REST oraz pobierania
plików; do nazwanych usług RPC korzystaj z
[powiązań Netron w Prism](./index.md#netron-integration--omnitron-devprismnetron).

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
`headers` oraz oryginalne `config`. Typ generyczny opisuje oczekiwany ładunek
(payload); nie waliduje on JSON-a w czasie wykonywania. Niezaufane dane należy
walidować na granicy aplikacji.

## Interfejs żądań {#request-surface}

| Metoda | Argumenty |
| --- | --- |
| `get`, `delete`, `head`, `options` | Adres URL i opcjonalna konfiguracja żądania |
| `post`, `put`, `patch` | Adres URL, ciało żądania (body) i opcjonalna konfiguracja żądania |
| `request` | Pełny obiekt `HttpRequestConfig` |
| `extend` | Tworzy kolejnego klienta z połączoną konfiguracją |
| `getConfig` | Odczytuje bieżącą konfigurację klienta |

Użyj `params` dla parametrów zapytania (query parameters), `headers` dla
nagłówków pojedynczego żądania oraz `responseType` dla `json`, `text`, `blob`
lub `arraybuffer`. Opcja `withCredentials` steruje wysyłaniem poświadczeń w
plikach cookie; gdy poświadczenia przekraczają granice źródła (cross-origin),
skonfiguruj również polityki CORS i CSRF po stronie serwera.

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

`HttpError` udostępnia opcjonalne pola `status`, `data`, `headers`, `cancelled`
oraz `timeout`, a także konfigurację żądania `config`. Błąd sieciowy może nie
mieć statusu HTTP. Przed odczytaniem tych właściwości zawęź typ przechwyconej
wartości.

## Interceptory i ponowne próby {#interceptors-and-retries}

Funkcje `addRequestInterceptor`, `addResponseInterceptor` oraz
`addErrorInterceptor` zwracają funkcje usuwające. Długowieczne interceptory
instaluj raz; tymczasowe usuwaj przy zwalnianiu ich właściciela.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfiguracja ponawiania prób przyjmuje `maxRetries` (domyślnie `0`),
`retryDelay` (domyślnie wykładnicze opóźnienie `Math.min(1000 * 2 ** attempt, 30_000)` ms)
oraz `retryCondition(error, attempt)` (domyślnie ponawia błędy sieciowe, `5xx`
i `429`, nigdy natomiast nie ponawia żądań anulowanych ani tych, które przekroczyły
limit czasu). Domyślny `timeout` żądania wynosi `30_000` ms. Politykę ponawiania
ustawiaj jawnie dla danej operacji: powtórzenie żądania płatności lub utworzenia
zasobu może zduplikować efekt uboczny. Aby takie żądanie można było bezpiecznie
ponowić, potrzebne są klucz idempotentności oraz wsparcie po stronie serwera.

Klient dostarcza mechanikę warstwy transportowej, a nie pamięć podręczną Reacta.
Do obsługi stanu serwera Netron używaj
[hooków zapytań Netron](../netron/react.md) albo pozwól aplikacji klienckiej
zarządzać buforowaniem i unieważnianiem pamięci podręcznej dla interfejsu REST API.
