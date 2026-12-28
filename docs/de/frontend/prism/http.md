---
id: "de/frontend/prism/http"
slug: "/de/docs/frontend/prism/http"
title: "HTTP-Client"
description: "Typisierte REST-Anfragen, Abbruchsteuerung, Interceptoren und explizite Wiederholungsversuche."
locale: "de"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP-Client {#http-client}

`@omnitron-dev/prism/http` stellt `createHttpClient` sowie die gemeinsame `http`-Instanz für reguläre HTTP-APIs bereit. Es ist vom Netron-RPC-Client getrennt. Verwenden Sie es für REST-Endpunkte und Downloads; nutzen Sie [Prisms Netron-Bindings](./index.md#netron-integration--omnitron-devprismnetron) für benannte RPC-Services.

## Eine Anfrage senden {#make-a-request}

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

Das Ergebnis ist `HttpResponse<T>` mit `data`, `status`, `statusText`, `headers` und der ursprünglichen `config`. Der generische Typ beschreibt die erwartete Payload; er validiert JSON nicht zur Laufzeit. Validieren Sie nicht vertrauenswürdige Payloads an der Anwendungsgrenze.

## Request-Schnittstelle {#request-surface}

| Methode | Argumente |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL und optionale Request-Konfiguration |
| `post`, `put`, `patch` | URL, Body und optionale Request-Konfiguration |
| `request` | Eine vollständige `HttpRequestConfig` |
| `extend` | Erstellt einen weiteren Client mit zusammengeführter Konfiguration |
| `getConfig` | Liest die aktuelle Client-Konfiguration |

Verwenden Sie `params` für Query-Parameter, `headers` für Header pro Request und `responseType` für `json`, `text`, `blob` oder `arraybuffer`. `withCredentials` steuert Cookie-Credentials; konfigurieren Sie bei origin-übergreifenden Credentials außerdem die CORS- und CSRF-Richtlinie des Servers.

## Laufende Anfragen beim Bereinigen abbrechen {#cancel-work-on-disposal}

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

`HttpError` stellt die optionalen Felder `status`, `data`, `headers`, `cancelled` und `timeout` sowie die Request-`config` bereit. Bei einem Netzwerkfehler liegt möglicherweise kein HTTP-Status vor. Grenzen Sie den abgefangenen Fehlerwert typmäßig ein, bevor Sie auf diese Eigenschaften zugreifen.

## Interceptoren und Wiederholungsversuche {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` und `addErrorInterceptor` geben Entfernungsfunktionen zurück. Registrieren Sie langlebige Interceptoren einmalig und entfernen Sie temporäre Interceptoren, sobald ihr Eigentümer freigegeben wird.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Die Retry-Konfiguration akzeptiert `maxRetries` (Standard `0`), `retryDelay` (standardmäßig exponentielles Backoff `Math.min(1000 * 2 ** attempt, 30_000)` ms) und `retryCondition(error, attempt)` (wiederholt standardmäßig Netzwerkfehler, `5xx` und `429`, jedoch niemals abgebrochene oder in ein Timeout gelaufene Requests). Das Standard-`timeout` für Anfragen beträgt `30_000` ms. Legen Sie die Retry-Richtlinie explizit passend zur jeweiligen Operation fest: Das Wiederholen einer Zahlungs- oder Erstellungsanfrage kann einen Seiteneffekt duplizieren. Bevor ein solcher Request sicher wiederholt werden kann, sind ein Idempotency-Key sowie entsprechende Server-Unterstützung erforderlich.

Der Client liefert die Transportmechanik, keinen React-Cache. Verwenden Sie [Netron-Query-Hooks](../netron/react.md) für den Netron-Serverzustand oder lassen Sie die konsumierende Anwendung Caching und Invalidierung für eine REST-API selbst verwalten.
