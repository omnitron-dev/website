---
id: "it/frontend/prism/http"
slug: "/it/docs/frontend/prism/http"
title: "Client HTTP"
description: "Richieste REST tipizzate, cancellazione, interceptor e retry espliciti."
locale: "it"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fornisce `createHttpClient` e l'istanza condivisa `http`
per le normali API HTTP. È separato dal client RPC Netron.
Usalo per endpoint REST e download; usa i
[binding Netron di Prism](./index.md#netron-integration--omnitron-devprismnetron)
per i servizi RPC con nome.

## Effettuare una richiesta {#make-a-request}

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

Il risultato è `HttpResponse<T>` con `data`, `status`, `statusText`,
`headers` (normalizzati con chiavi in minuscolo) e la `config` originale. Il parametro generico
descrive il payload atteso; non valida il JSON a runtime. Valida i
payload non attendibili al confine dell'applicazione.

Il campo `data` della richiesta viene sempre serializzato con `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` e i body in formato stringa raw non vengono passati così come sono (usa
`fetch` nativo per upload multipart o body binari). Il controllo automatico di
`Content-Type: application/json` verifica l'intestazione in minuscolo `headers['content-type']`.
Quando `responseType` è `'json'`, un body di risposta illeggibile o non JSON ora
viene rifiutato con un `HttpError` che riporta lo stato HTTP (senza mai restituire silenziosamente
`data: null` e senza mai ripetere una risposta 2xx).

## Superficie delle richieste {#request-surface}

| Metodo | Argomenti |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configurazione opzionale della richiesta |
| `post`, `put`, `patch` | URL, body e configurazione opzionale della richiesta |
| `request` | Un oggetto `HttpRequestConfig` completo |
| `extend` | Crea un altro client con la configurazione unita |
| `getConfig` | Legge la configurazione corrente del client |

`createHttpClient` accetta `baseUrl`, `headers`, `timeout` (predefinito `30_000` ms),
`retry`, `withCredentials` (predefinito `false`, mappato su `credentials: 'same-origin'`),
e gli interceptor iniziali `requestInterceptors`, `responseInterceptors` ed `errorInterceptors`.
La configurazione per singola richiesta (`HttpRequestConfig`) aggiunge `params` per i parametri di query,
`headers`, `responseType` (`json`, `text`, `blob` o `arraybuffer`),
`rawResponse` (salta il parsing della risposta) e `tags` (metadati del chiamante). Configura
le policy CORS e CSRF del server ogni volta che `withCredentials: true` attraversa un'origine
diversa. `extend()` acquisisce uno snapshot degli interceptor correnti del client genitore ed esegue uno shallow-merge di
`headers` (non esegue il deep-merge delle opzioni `retry` annidate).

## Annullare le operazioni al rilascio {#cancel-work-on-disposal}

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

`HttpError` è un'interfaccia TypeScript piuttosto che una classe a runtime (restringi il tipo dei
valori catturati con `err instanceof Error && err.name === 'HttpError'`), ed espone i campi
opzionali `status`, `statusText`, `data`, `headers`, `cancelled` e `timeout`,
oltre al campo `config` della richiesta. Sia `signal` sia `timeout` restano attivi
durante la lettura del body della risposta e durante le attese di backoff tra i retry. Un errore di rete potrebbe non avere uno stato HTTP.
Restringi il tipo del valore catturato prima di accedere a queste proprietà.

## Interceptor e retry {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
restituiscono funzioni di rimozione. Installa una sola volta gli interceptor persistenti; rimuovi
quelli temporanei quando il relativo proprietario viene rilasciato. Gli interceptor di richiesta vengono rieseguiti a ogni
tentativo di retry; gli interceptor di errore vengono eseguiti solo dopo l'esaurimento dei retry e
rilanciano sempre l'errore (non possono sostituirlo con una risposta di ripristino).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configurazione dei retry accetta `maxRetries` (predefinito `0`), `retryDelay`
(backoff esponenziale predefinito `Math.min(1000 * 2 ** attempt, 30_000)` ms) e
`retryCondition(error, attempt)`. Quando i retry sono abilitati, la funzione predefinita
`retryCondition` riprova **solo i metodi HTTP sicuri (`GET`, `HEAD`, `OPTIONS`)**
in caso di errori di rete, `5xx` e `429` (senza mai riprovare richieste annullate o scadute per timeout,
errori di parsing del body su risposte 2xx o errori degli interceptor di risposta). Le operazioni di scrittura
(`POST`, `PUT`, `PATCH`, `DELETE`) richiedono una `retryCondition` esplicita del chiamante
e il supporto all'idempotenza lato server affinché la ripetizione sia sicura. Il `timeout`
predefinito della richiesta è `30_000` ms.

Il client fornisce la meccanica di trasporto, non una cache React. Usa gli
[hook di query Netron](../netron/react.md) per lo stato server di Netron, oppure lascia
che sia l'applicazione utilizzatrice a gestire il caching e l'invalidazione per un'API REST.
