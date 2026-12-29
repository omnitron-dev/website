---
id: "de/frontend/prism/http"
slug: "/de/docs/frontend/prism/http"
title: "HTTP-Client"
description: "Typisierte REST-Anfragen, Abbruchsteuerung, Interceptoren und explizite Wiederholungsversuche."
locale: "de"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP-Client {#http-client}

`@omnitron-dev/prism/http` stellt `createHttpClient` sowie die gemeinsam genutzte
Instanz `http` für reguläre HTTP-APIs bereit. Es ist vom Netron-RPC-Client
getrennt. Verwenden Sie es für REST-Endpunkte und Downloads; nutzen Sie für
benannte RPC-Dienste die
[Netron-Bindings von Prism](./index.md#netron-integration--omnitron-devprismnetron).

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
`headers` (normalisiert auf kleingeschriebene Schlüssel) und der ursprünglichen
`config`. Der generische Typ beschreibt die erwartete Nutzlast; er validiert
JSON nicht zur Runtime. Validieren Sie nicht vertrauenswürdige Nutzlasten an
der Anwendungsgrenze.

Anfrage-`data` wird immer mit `JSON.stringify` serialisiert — `FormData`,
`Blob`, `URLSearchParams` und rohe String-Bodies werden nicht unverändert
durchgereicht (verwenden Sie natives `fetch` für Multipart-Uploads oder binäre
Anfrage-Bodies). Die automatische Prüfung auf `Content-Type: application/json`
testet kleingeschriebenes `headers['content-type']`. Wenn `responseType` auf
`'json'` gesetzt ist, wird ein Antwort-Body ohne JSON stillschweigend mit
`data: null` aufgelöst, anstatt einen Fehler auszulösen.

## Anfrage-Schnittstelle {#request-surface}

| Methode | Argumente |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL und optionale Anfragekonfiguration |
| `post`, `put`, `patch` | URL, Body und optionale Anfragekonfiguration |
| `request` | Eine vollständige `HttpRequestConfig` |
| `extend` | Erstellt einen weiteren Client mit zusammengeführter Konfiguration |
| `getConfig` | Liest die aktuelle Client-Konfiguration aus |

`createHttpClient` akzeptiert `baseUrl`, `headers`, `timeout` (Standardwert
`30_000` ms), `retry`, `withCredentials` (Standardwert `false`, was
`credentials: 'same-origin'` entspricht) sowie initiale `requestInterceptors`,
`responseInterceptors` und `errorInterceptors`. Die Konfiguration pro Anfrage
(`HttpRequestConfig`) ergänzt `params` für Query-Parameter, `headers`,
`responseType` (`json`, `text`, `blob` oder `arraybuffer`), `rawResponse`
(überspringt das Parsen der Antwort) und `tags` (Metadaten des Aufrufers).
Konfigurieren Sie die CORS- und CSRF-Richtlinien des Servers immer dann, wenn
`withCredentials: true` eine Origin überschreitet. `extend()` erstellt einen
Schnappschuss der aktuellen Interceptoren des übergeordneten Clients und führt
`headers` flach zusammen (verschachtelte `retry`-Optionen werden nicht tief
zusammengeführt).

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

`HttpError` ist ein TypeScript-Interface und keine Runtime-Klasse (grenzen Sie
abgefangene Werte mit `err instanceof Error && err.name === 'HttpError'` ein) und
stellt optionale Felder für `status`, `statusText`, `data`, `headers`,
`cancelled` und `timeout` sowie die `config` der Anfrage bereit. Ein
Netzwerkfehler hat möglicherweise keinen HTTP-Status. Grenzen Sie den
abgefangenen Wert ein, bevor Sie auf diese Eigenschaften zugreifen.

## Interceptoren und Wiederholungsversuche {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` und `addErrorInterceptor`
geben Entfernungsfunktionen zurück. Installieren Sie langlebige Interceptoren
einmalig; entfernen Sie temporäre Interceptoren, wenn ihr Eigentümer bereinigt
wird. Anfrage-Interceptoren werden bei jedem Wiederholungsversuch erneut
ausgeführt; Fehler-Interceptoren laufen erst, wenn alle Wiederholungsversuche
ausgeschöpft sind, und werfen den Fehler immer erneut aus (sie können keine
Ersatzantwort zur Wiederherstellung liefern).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Die Wiederholungskonfiguration akzeptiert `maxRetries` (Standardwert `0`),
`retryDelay` (Standardwert: exponentielles Backoff
`Math.min(1000 * 2 ** attempt, 30_000)` ms) und
`retryCondition(error, attempt)` (standardmäßig werden Netzwerkfehler, `5xx`
und `429` wiederholt, während abgebrochene oder wegen Zeitüberschreitung
fehlgeschlagene Anfragen niemals wiederholt werden). Der Standard-`timeout` für
Anfragen beträgt `30_000` ms. Legen Sie die Wiederholungsrichtlinie explizit
für den jeweiligen Vorgang fest: Das erneute Ausführen einer Zahlungs- oder
Erstellungsanfrage kann einen Seiteneffekt duplizieren. Ein Idempotenzschlüssel
und serverseitige Unterstützung sind erforderlich, bevor eine solche Anfrage
sicher wiederholt werden kann.

Der Client stellt die Transportmechanik bereit, keinen React-Cache. Verwenden
Sie [Netron-Query-Hooks](../netron/react.md) für Netron-Serverzustand oder
überlassen Sie das Caching und die Invalidierung für eine REST-API der
konsumierenden Anwendung.
