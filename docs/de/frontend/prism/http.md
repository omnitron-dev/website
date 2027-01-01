---
id: "de/frontend/prism/http"
slug: "/de/docs/frontend/prism/http"
title: "HTTP-Client"
description: "Typisierte REST-Anfragen, Abbruch, Interceptors und explizite Wiederholungsversuche."
locale: "de"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP-Client {#http-client}

`@omnitron-dev/prism/http` stellt `createHttpClient` und die gemeinsame Instanz
`http` für gewöhnliche HTTP-APIs bereit. Es ist vom Netron-RPC-Client getrennt.
Verwenden Sie es für REST-Endpunkte und Downloads; nutzen Sie die
[Netron-Bindings von Prism](./index.md#netron-integration--omnitron-devprismnetron)
für benannte RPC-Services.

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

Das Ergebnis ist `HttpResponse<T>` mit `data`, `status`, `statusText`,
`headers` (auf Kleinschreibung normalisierte Schlüssel) und dem ursprünglichen
`config`. Der generische Typ beschreibt die erwartete Payload; er validiert JSON
nicht zur Runtime. Validieren Sie nicht vertrauenswürdige Payloads an der
Anwendungsgrenze.

Das `data`-Feld der Anfrage wird immer mit `JSON.stringify` serialisiert — `FormData`,
`Blob`, `URLSearchParams` und rohe String-Bodys werden nicht unverändert
durchgereicht (verwenden Sie natives `fetch` für Multipart-Uploads oder binäre
Anfrage-Bodys). Die automatische Prüfung auf `Content-Type: application/json`
prüft kleingeschriebenes `headers['content-type']`. Wenn `responseType` den
Wert `'json'` hat, wird ein nicht lesbarer oder nicht JSON-konformer Antwort-Body
mit einem `HttpError` zurückgewiesen, der den HTTP-Status enthält (es wird
niemals stillschweigend `data: null` zurückgegeben und eine 2xx-Antwort wird
niemals erneut gesendet).

## Anfrage-API {#request-surface}

| Methode | Argumente |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL und optionale Anfragekonfiguration |
| `post`, `put`, `patch` | URL, Body und optionale Anfragekonfiguration |
| `request` | Eine vollständige `HttpRequestConfig` |
| `extend` | Erstellt einen weiteren Client mit zusammengeführter Konfiguration |
| `getConfig` | Liest die aktuelle Client-Konfiguration |

`createHttpClient` akzeptiert `baseUrl`, `headers`, `timeout` (Standard `30_000` ms),
`retry`, `withCredentials` (Standard `false`, was `credentials: 'same-origin'`
entspricht) sowie initiale `requestInterceptors`, `responseInterceptors` und
`errorInterceptors`. Die Konfiguration pro Anfrage (`HttpRequestConfig`) ergänzt
`params` für Query-Parameter, `headers`, `responseType` (`json`, `text`, `blob`
oder `arraybuffer`), `rawResponse` (Antwort-Parsing überspringen) und `tags`
(Metadaten des Aufrufers). Konfigurieren Sie die CORS- und CSRF-Richtlinie des
Servers immer dann, wenn `withCredentials: true` eine Origin-Grenze überschreitet.
`extend()` erstellt einen Snapshot der aktuellen Interceptors des übergeordneten
Clients und führt ein Shallow-Merge für `headers` durch (verschachtelte
`retry`-Optionen werden nicht tief zusammengeführt).

## Vorgänge bei der Bereinigung abbrechen {#cancel-work-on-disposal}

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

`HttpError` ist ein TypeScript-Interface und keine Runtime-Klasse (grenzen Sie
abgefangene Werte mit `err instanceof Error && err.name === 'HttpError'` ein)
und stellt die optionalen Felder `status`, `statusText`, `data`, `headers`,
`cancelled` und `timeout` sowie das `config`-Objekt der Anfrage bereit. Sowohl
`signal` als auch `timeout` bleiben während des Lesens des Antwort-Bodys und
während der Backoff-Wartezeiten zwischen Wiederholungsversuchen aktiv. Ein
Netzwerkfehler hat möglicherweise keinen HTTP-Status. Grenzen Sie den
abgefangenen Wert ein, bevor Sie diese Eigenschaften lesen.

## Interceptors und Wiederholungsversuche {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` und `addErrorInterceptor`
geben Entfernungsfunktionen zurück. Registrieren Sie langlebige Interceptors
einmalig; entfernen Sie temporäre Interceptors, wenn deren Eigentümer
bereinigt wird. Request-Interceptors werden bei jedem Wiederholungsversuch
erneut ausgeführt; Error-Interceptors laufen erst, nachdem alle
Wiederholungsversuche ausgeschöpft sind, und werfen den Fehler immer erneut
(sie können keine Ersatzantwort zur Wiederherstellung liefern).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Die Retry-Konfiguration akzeptiert `maxRetries` (Standard `0`), `retryDelay`
(Standard ist exponentieller Backoff `Math.min(1000 * 2 ** attempt, 30_000)` ms)
und `retryCondition(error, attempt)`. Wenn Wiederholungsversuche aktiviert sind,
wiederholt die Standard-`retryCondition` **nur sichere HTTP-Methoden (`GET`,
`HEAD`, `OPTIONS`)** bei Netzwerkfehlern, `5xx` und `429` (abgebrochene oder
abgelaufene Anfragen, 2xx-Body-Parse-Fehler oder Response-Interceptor-Fehler
werden niemals wiederholt). Schreiboperationen (`POST`, `PUT`, `PATCH`, `DELETE`)
erfordern eine explizite `retryCondition` des Aufrufers sowie serverseitige
Idempotenz-Unterstützung, bevor eine Wiederholung sicher ist. Das
Standard-`timeout` für Anfragen beträgt `30_000` ms.

Der Client stellt die Transportmechanik bereit, keinen React-Cache. Verwenden
Sie [Netron-Query-Hooks](../netron/react.md) für den Netron-Serverzustand oder
überlassen Sie Caching und Invalidierung für eine REST-API der nutzenden
Anwendung.
