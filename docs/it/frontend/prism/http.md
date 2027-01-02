---
id: "it/frontend/prism/http"
slug: "/it/docs/frontend/prism/http"
title: "Client HTTP"
description: "Richieste REST tipizzate, annullamento, interceptor e retry espliciti."
locale: "it"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fornisce `createHttpClient` e l'istanza condivisa `http`
per le API HTTP ordinarie. È separato dal client RPC Netron.
Usalo per gli endpoint REST e i download; usa invece i
[binding Netron di Prism](./index.md#netron-integration--omnitron-devprismnetron)
per i servizi RPC nominali.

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
`headers` (normalizzati con chiavi in minuscolo) e il `config` originale. Il parametro generico
descrive il payload atteso; non convalida il JSON a runtime. Convalida i
payload non attendibili al confine dell'applicazione.

Il campo `data` della richiesta viene sempre serializzato con `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` e i corpi stringa grezzi non vengono passati così come sono (usa
`fetch` nativo per upload multipart o corpi binari delle richieste). Il controllo automatico di
`Content-Type: application/json` verifica `headers['content-type']` in minuscolo.
Quando `responseType` è `'json'`, un corpo di risposta illeggibile o non JSON ora
rifiuta con un `HttpError` che trasporta lo stato HTTP (senza mai restituire silenziosamente
`data: null` e senza mai ripetere una risposta 2xx).

## Superficie delle richieste {#request-surface}

| Metodo | Argomenti |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configurazione opzionale della richiesta |
| `post`, `put`, `patch` | URL, corpo e configurazione opzionale della richiesta |
| `request` | Un oggetto `HttpRequestConfig` completo |
| `extend` | Crea un altro client con configurazione unita |
| `getConfig` | Legge la configurazione corrente del client |

`createHttpClient` accetta `baseUrl`, `headers`, `timeout` (predefinito `30_000` ms),
`retry`, `withCredentials` (predefinito `false`, mappato su `credentials: 'same-origin'`),
oltre a `requestInterceptors`, `responseInterceptors` ed `errorInterceptors` iniziali.
La configurazione per singola richiesta (`HttpRequestConfig`) aggiunge `params` per i parametri di query,
`headers`, `responseType` (`json`, `text`, `blob` o `arraybuffer`),
`rawResponse` (salta il parsing della risposta) e `tags` (metadati del chiamante). Configura
le policy CORS e CSRF del server ogni volta che `withCredentials: true` attraversa un'altra
origin. `extend()` crea uno snapshot degli interceptor correnti del genitore ed esegue un merge superficiale di
`headers` (non esegue il deep-merge delle opzioni `retry` annidate).

## Annullare il lavoro alla dismissione {#cancel-work-on-disposal}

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

`HttpError` è un'interfaccia TypeScript anziché una classe a runtime (restringi i valori
catturati con `err instanceof Error && err.name === 'HttpError'`), ed espone i campi
opzionali `status`, `statusText`, `data`, `headers`, `cancelled` e `timeout`,
oltre al `config` della richiesta. `timeout` si applica a ogni tentativo (coprendo
`fetch` e la lettura del corpo della risposta, e viene azzerato prima delle attese di backoff tra i tentativi),
mentre `signal` rimane attivo durante la lettura del corpo della risposta e le attese di backoff
tra i tentativi. Un errore di rete potrebbe non avere alcuno stato HTTP.
Restringi il tipo del valore catturato prima di leggere queste proprietà.

## Interceptor e retry {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
restituiscono funzioni di rimozione. Installa gli interceptor persistenti una sola volta; rimuovi
quelli temporanei quando il relativo proprietario viene dismesso. Gli interceptor di richiesta vengono rieseguiti a ogni
tentativo di ripetizione; gli interceptor di errore vengono eseguiti solo dopo l'esaurimento dei tentativi e
rilanciano sempre l'errore (non possono sostituire una risposta di recupero).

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
`retryCondition(error, attempt)`. Quando i retry sono abilitati, la
`retryCondition` predefinita ripete **solo i metodi HTTP sicuri (`GET`, `HEAD`, `OPTIONS`)**
in caso di errori di rete, `5xx` e `429` (senza mai ripetere richieste annullate o scadute per timeout,
errori di parsing del corpo su risposte 2xx o errori negli interceptor di risposta). Le operazioni di scrittura
(`POST`, `PUT`, `PATCH`, `DELETE`) richiedono una `retryCondition` esplicita del chiamante
e il supporto all'idempotenza lato server prima che la ripetizione sia sicura. Il
`timeout` predefinito delle richieste è `30_000` ms.

Il client fornisce i meccanismi di trasporto, non una cache React. Usa gli
[hook di query Netron](../netron/react.md) per lo stato server di Netron, oppure lascia che
l'applicazione consumatrice gestisca caching e invalidazione per un'API REST.
