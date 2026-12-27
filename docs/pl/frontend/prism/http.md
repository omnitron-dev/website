---
id: "pl/frontend/prism/http"
slug: "/pl/docs/frontend/prism/http"
title: "Klient HTTP"
description: "Typowane żądania REST, anulowanie, interceptory i jawne ponowienia."
locale: "pl"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Klient HTTP {#http-client}

Moduł `@omnitron-dev/prism/http` udostępnia funkcję `createHttpClient` oraz współdzieloną instancję `http` do obsługi standardowych interfejsów HTTP API. Jest on oddzielony od klienta RPC Netron. Używaj go do endpointów REST i pobierania plików, a do nazwanych usług RPC korzystaj z [powiązań Netron w Prism](./index.md#netron-integration--omnitron-devprismnetron).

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

Wynikiem jest obiekt `HttpResponse<T>` zawierający pola `data`, `status`, `statusText`, `headers` oraz oryginalny obiekt `config`. Parametr generyczny opisuje oczekiwany typ ładunku (payload), ale nie waliduje danych JSON w czasie wykonania. Niezaufane dane należy walidować na granicy aplikacji.

## Interfejs żądań {#request-surface}

| Metoda | Argumenty |
| --- | --- |
| `get`, `delete`, `head`, `options` | Adres URL i opcjonalna konfiguracja żądania |
| `post`, `put`, `patch` | Adres URL, treść żądania i opcjonalna konfiguracja żądania |
| `request` | Pełna konfiguracja `HttpRequestConfig` |
| `extend` | Tworzy kolejnego klienta ze scaloną konfiguracją |
| `getConfig` | Odczytuje bieżącą konfigurację klienta |

Użyj `params` dla parametrów zapytania (query parameters), `headers` dla nagłówków pojedynczego żądania oraz `responseType` dla wartości `json`, `text`, `blob` lub `arraybuffer`. Opcja `withCredentials` steruje przesyłaniem poświadczeń w plikach cookie; jeśli poświadczenia przekraczają granice źródła (cross-origin), skonfiguruj również na serwerze odpowiednie polityki CORS i CSRF.

## Anulowanie żądań przy zwalnianiu zasobów {#cancel-work-on-disposal}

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

`HttpError` udostępnia opcjonalne pola `status`, `data`, `headers`, `cancelled` i `timeout`, a także konfigurację `config` żądania. Błąd sieciowy może nie zawierać kodu statusu HTTP. Przed odczytaniem tych właściwości zawęź typ przechwyconego wyjątku.

## Interceptory i ponawianie żądań {#interceptors-and-retries}

Funkcje `addRequestInterceptor`, `addResponseInterceptor` oraz `addErrorInterceptor` zwracają funkcje usuwające dany interceptor. Długo żyjące interceptory rejestruj jednokrotnie, a tymczasowe usuwaj wraz ze zwolnieniem ich właściciela.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Konfiguracja ponowień przyjmuje pola `maxRetries`, `retryDelay` oraz `retryCondition(error, attempt)`. Politykę ponowień określaj jawnie dla danej operacji: powtórzenie żądania płatności lub utworzenia zasobu może zduplikować efekt uboczny. Aby bezpiecznie ponawiać takie żądania, wymagany jest klucz idempotentności oraz obsługa po stronie serwera.

Klient dostarcza mechanikę warstwy transportowej, a nie pamięć podręczną dla Reacta. Do obsługi stanu serwera Netron użyj [hooków zapytań Netron](../netron/react.md), a w przypadku REST API pozwól aplikacji docelowej samodzielnie zarządzać buforowaniem i unieważnianiem danych.
