---
id: "de/frontend/prism/http"
slug: "/de/docs/frontend/prism/http"
title: "HTTP-Client"
description: "Typisierte REST-Anfragen, Abbruchsteuerung, Interceptoren und explizite Wiederholungsversuche."
locale: "de"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP-Client {#http-client}

`@omnitron-dev/prism/http` stellt `createHttpClient` und die gemeinsam genutzte `http`-Instanz für reguläre HTTP-APIs bereit. Er ist vom Netron-RPC-Client getrennt. Verwenden Sie ihn für REST-Endpunkte und Downloads; nutzen Sie [Prisms Netron-Bindings](./index.md#netron-integration--omnitron-devprismnetron) für benannte RPC-Services.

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

Das Ergebnis ist `HttpResponse<T>` mit `data`, `status`, `statusText`, `headers` und dem ursprünglichen `config`. Der generische Typ beschreibt die erwartete Payload; er validiert JSON nicht zur Laufzeit. Validieren Sie nicht vertrauenswürdige Payloads an der Anwendungsgrenze.

## Anfrageschnittstelle {#request-surface}

| Methode | Argumente |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL und optionale Anfragekonfiguration |
| `post`, `put`, `patch` | URL, Body und optionale Anfragekonfiguration |
| `request` | Ein vollständiges `HttpRequestConfig` |
| `extend` | Erstellt einen weiteren Client mit zusammengeführter Konfiguration |
| `getConfig` | Liest die aktuelle Client-Konfiguration aus |

Verwenden Sie `params` für Query-Parameter, `headers` für anfragespezifische Header und `responseType` für `json`, `text`, `blob` oder `arraybuffer`. `withCredentials` steuert Cookie-Anmeldedaten; konfigurieren Sie außerdem die CORS- und CSRF-Richtlinie des Servers, wenn Anmeldedaten eine Origin überschreiten.

## Laufende Anfragen beim Verwerfen abbrechen {#cancel-work-on-disposal}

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

`HttpError` stellt die optionalen Felder `status`, `data`, `headers`, `cancelled` und `timeout` sowie das `config`-Objekt der Anfrage bereit. Ein Netzwerkfehler hat möglicherweise keinen HTTP-Status. Grenzen Sie den abgefangenen Wert per Type-Narrowing ein, bevor Sie auf diese Eigenschaften zugreifen.

## Interceptoren und Wiederholungsversuche {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` und `addErrorInterceptor` geben Entfernungsfunktionen zurück. Registrieren Sie langlebige Interceptoren einmalig; entfernen Sie temporäre Interceptoren, wenn ihr Eigentümer verworfen wird.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Die Retry-Konfiguration akzeptiert `maxRetries`, `retryDelay` und `retryCondition(error, attempt)`. Legen Sie die Retry-Richtlinie explizit für die jeweilige Operation fest: Das erneute Senden einer Zahlungs- oder Erstellungsanfrage kann einen Seiteneffekt duplizieren. Ein Idempotency-Key und serverseitige Unterstützung sind erforderlich, bevor eine solche Anfrage sicher wiederholt werden kann.

Der Client liefert die Transportmechanik, keinen React-Cache. Verwenden Sie [Netron-Query-Hooks](../netron/react.md) für den Netron-Serverzustand oder lassen Sie die konsumierende Anwendung Caching und Invalidierung für eine REST-API selbst verwalten.
