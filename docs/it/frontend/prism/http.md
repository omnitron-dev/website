---
id: "it/frontend/prism/http"
slug: "/it/docs/frontend/prism/http"
title: "Client HTTP"
description: "Richieste REST tipizzate, annullamento, interceptor e nuovi tentativi espliciti."
locale: "it"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fornisce `createHttpClient` e l'istanza condivisa `http`
per le normali API HTTP. È separato dal client RPC Netron. Usalo per gli endpoint
REST e i download; usa i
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
`headers` (normalizzati con chiavi in minuscolo) e il `config` originale. Il
parametro generico descrive il payload atteso; non valida il JSON a runtime.
Valida i payload non attendibili al confine dell'applicazione.

Il campo `data` della richiesta viene sempre serializzato con `JSON.stringify` —
`FormData`, `Blob`, `URLSearchParams` e corpi stringa grezzi non vengono passati
invariati (usa `fetch` nativa per upload multipart o corpi di richiesta binari).
Il controllo automatico di `Content-Type: application/json` verifica
`headers['content-type']` in minuscolo. Quando `responseType` è `'json'`, un
corpo di risposta non JSON si risolve silenziosamente con `data: null` invece di
sollevare un'eccezione.

## Interfaccia delle richieste {#request-surface}

| Metodo | Argomenti |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configurazione opzionale della richiesta |
| `post`, `put`, `patch` | URL, corpo e configurazione opzionale della richiesta |
| `request` | Un oggetto `HttpRequestConfig` completo |
| `extend` | Crea un altro client con la configurazione unita |
| `getConfig` | Legge la configurazione attuale del client |

`createHttpClient` accetta `baseUrl`, `headers`, `timeout` (valore predefinito
`30_000` ms), `retry`, `withCredentials` (valore predefinito `false`,
corrispondente a `credentials: 'same-origin'`) e gli interceptor iniziali
`requestInterceptors`, `responseInterceptors` ed `errorInterceptors`. La
configurazione per singola richiesta (`HttpRequestConfig`) aggiunge `params` per
i parametri di query, `headers`, `responseType` (`json`, `text`, `blob` o
`arraybuffer`), `rawResponse` (salta il parsing della risposta) e `tags`
(metadati del chiamante). Configura i criteri CORS e CSRF del server ogni volta
che `withCredentials: true` attraversa un'origine diversa. `extend()` acquisisce
uno snapshot degli interceptor attuali del client padre ed esegue un merge
superficiale di `headers` (non esegue un merge profondo delle opzioni annidate di
`retry`).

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

`HttpError` è un'interfaccia TypeScript anziché una classe a runtime (restringi
il tipo dei valori catturati con `err instanceof Error && err.name === 'HttpError'`),
che espone i campi opzionali `status`, `statusText`, `data`, `headers`,
`cancelled` e `timeout`, oltre al `config` della richiesta. Un errore di rete
potrebbe non avere alcuno stato HTTP. Restringi il tipo del valore catturato
prima di leggere queste proprietà.

## Interceptor e nuovi tentativi {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
restituiscono funzioni di rimozione. Installa una sola volta gli interceptor
persistenti; rimuovi quelli temporanei al rilascio del relativo proprietario.
Gli interceptor di richiesta vengono rieseguiti a ogni nuovo tentativo; gli
interceptor di errore vengono eseguiti solo dopo l'esaurimento dei tentativi e
rilanciano sempre l'eccezione (non possono sostituirla con una risposta di
ripristino).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configurazione dei nuovi tentativi accetta `maxRetries` (valore predefinito
`0`), `retryDelay` (backoff esponenziale predefinito
`Math.min(1000 * 2 ** attempt, 30_000)` ms) e `retryCondition(error, attempt)`
(per impostazione predefinita riprova in caso di errori di rete, `5xx` e `429`,
senza mai riprovare richieste annullate o scadute per timeout). Il `timeout`
predefinito delle richieste è `30_000` ms. Imposta in modo esplicito i criteri
di ripetizione per ogni operazione: ripetere una richiesta di pagamento o
creazione può duplicare un effetto collaterale. Prima che una richiesta di
questo tipo possa essere ripetuta in sicurezza sono necessari una chiave di
idempotenza e il supporto lato server.

Il client fornisce la meccanica di trasporto, non una cache React. Usa gli
[hook di query Netron](../netron/react.md) per lo stato del server Netron, oppure
lascia che sia l'applicazione consumatrice a gestire caching e invalidazione
per un'API REST.
