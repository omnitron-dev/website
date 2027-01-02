---
id: "de/frontend/prism/http"
slug: "/de/docs/frontend/prism/http"
title: "HTTP-Client"
description: "Typisierte REST-Anfragen, Abbruchsteuerung, Interceptoren und explizite Wiederholungsversuche."
locale: "de"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP-Client {#http-client}

`@omnitron-dev/prism/http` stellt `createHttpClient` und die gemeinsame `http`-Instanz für reguläre HTTP-APIs bereit. Es ist vom Netron-RPC-Client getrennt. Verwenden Sie es für REST-Endpunkte und Downloads; nutzen Sie für benannte RPC-Services die [Netron-Anbindungen von Prism](./index.md#netron-integration--omnitron-devprismnetron).

## Anfrage senden {#make-a-request}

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

Das Ergebnis ist `HttpResponse<T>` mit `data`, `status`, `statusText`, `headers` (normalisiert auf kleingeschriebene Schlüssel) und der ursprünglichen `config`. Der generische Typparameter beschreibt die erwartete Nutzlast; er validiert JSON nicht zur Laufzeit. Validieren Sie nicht vertrauenswürdige Nutzlasten an der Anwendungsgrenze.

Anfrage-`data` wird immer mit `JSON.stringify` serialisiert — `FormData`, `Blob`, `URLSearchParams` und rohe String-Bodys werden nicht unverändert durchgereicht (verwenden Sie natives `fetch` für Multipart-Uploads oder binäre Request-Bodys). Die automatische Prüfung auf `Content-Type: application/json` prüft kleingeschriebenes `headers['content-type']`. Wenn `responseType` auf `'json'` gesetzt ist, schlägt ein nicht lesbarer oder nicht JSON-konformer Response-Body nun mit einem `HttpError` fehl, der den HTTP-Status enthält (es wird niemals stillschweigend `data: null` zurückgegeben und niemals eine 2xx-Antwort erneut gesendet).

## Request-Schnittstelle {#request-surface}

| Methode | Argumente |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL und optionale Anfragekonfiguration |
| `post`, `put`, `patch` | URL, Body und optionale Anfragekonfiguration |
| `request` | Eine vollständige `HttpRequestConfig` |
| `extend` | Erstellt einen weiteren Client mit zusammengeführter Konfiguration |
| `getConfig` | Liest die aktuelle Client-Konfiguration aus |

`createHttpClient` akzeptiert `baseUrl`, `headers`, `timeout` (Standard `30_000` ms), `retry`, `withCredentials` (Standard `false`, entsprechend `credentials: 'same-origin'`) sowie initiale `requestInterceptors`, `responseInterceptors` und `errorInterceptors`. Die anfragebezogene Konfiguration (`HttpRequestConfig`) ergänzt `params` für Query-Parameter, `headers`, `responseType` (`json`, `text`, `blob` oder `arraybuffer`), `rawResponse` (überspringt das Parsen der Antwort) und `tags` (Metadaten des Aufrufers). Konfigurieren Sie die CORS- und CSRF-Richtlinie des Servers immer dann, wenn `withCredentials: true` eine Origin-Grenze überschreitet. `extend()` erstellt einen Snapshot der aktuellen Interceptoren des übergeordneten Clients und führt `headers` flach zusammen (verschachtelte `retry`-Optionen werden nicht tief zusammengeführt).

## Vorgänge bei Bereinigung abbrechen {#cancel-work-on-disposal}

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

`HttpError` ist ein TypeScript-Interface und keine Laufzeitklasse (grenzen Sie abgefangene Werte mit `err instanceof Error && err.name === 'HttpError'` ein) und stellt optionale Felder für `status`, `statusText`, `data`, `headers`, `cancelled` und `timeout` sowie die Anfrage-`config` bereit. `timeout` gilt pro Versuch (umfasst `fetch` sowie das Lesen des Response-Bodys und wird vor Backoff-Wartezeiten für Wiederholungen zurückgesetzt), während `signal` über das Lesen des Response-Bodys und die Backoff-Wartezeiten hinweg aktiv bleibt. Ein Netzwerkfehler hat möglicherweise keinen HTTP-Status. Grenzen Sie den abgefangenen Wert ein, bevor Sie auf diese Eigenschaften zugreifen.

## Interceptoren und Wiederholungen {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` und `addErrorInterceptor` geben Funktionen zum Entfernen zurück. Registrieren Sie langlebige Interceptoren einmalig; entfernen Sie temporäre Interceptoren, sobald ihr Eigentümer bereinigt wird. Request-Interceptoren werden bei jedem Wiederholungsversuch erneut ausgeführt; Error-Interceptoren laufen erst, wenn alle Wiederholungen ausgeschöpft sind, und werfen den Fehler immer erneut (sie können keine Ersatzantwort liefern).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Die Konfiguration für Wiederholungsversuche akzeptiert `maxRetries` (Standard `0`), `retryDelay` (standardmäßig exponentielles Backoff `Math.min(1000 * 2 ** attempt, 30_000)` ms) und `retryCondition(error, attempt)`. Wenn Wiederholungen aktiviert sind, wiederholt die standardmäßige `retryCondition` **nur sichere HTTP-Methoden (`GET`, `HEAD`, `OPTIONS`)** bei Netzwerkfehlern, `5xx` und `429` (abgebrochene oder in einen Timeout gelaufene Anfragen, Fehler beim Parsen eines 2xx-Bodys oder Fehler in Response-Interceptoren werden niemals wiederholt). Schreibende Methoden (`POST`, `PUT`, `PATCH`, `DELETE`) erfordern eine explizite `retryCondition` des Aufrufers sowie serverseitige Idempotenz-Unterstützung, bevor eine erneute Ausführung sicher ist. Das Standard-`timeout` für Anfragen beträgt `30_000` ms.

Der Client stellt Transportmechanik bereit, keinen React-Cache. Verwenden Sie [Netron-Query-Hooks](../netron/react.md) für den Netron-Serverzustand oder überlassen Sie das Caching und die Invalidierung für eine REST-API der konsumierenden Anwendung.
