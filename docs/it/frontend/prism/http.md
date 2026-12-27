---
id: "it/frontend/prism/http"
slug: "/it/docs/frontend/prism/http"
title: "Client HTTP"
description: "Richieste REST tipizzate, annullamento, interceptor e tentativi di ripetizione espliciti."
locale: "it"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fornisce `createHttpClient` e l'istanza condivisa
`http` per le comuni API HTTP. È separato dal client RPC di Netron. Usalo per
gli endpoint REST e i download; usa i
[binding Netron di Prism](./index.md#netron-integration--omnitron-devprismnetron)
per i servizi RPC con nome.

## Eseguire una richiesta {#make-a-request}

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

Il risultato è `HttpResponse<T>` con `data`, `status`, `statusText`, `headers` e
la `config` originale. Il parametro generico descrive il payload atteso; non
valida il JSON a runtime. Valida i payload non attendibili al confine
dell'applicazione.

## Superficie delle richieste {#request-surface}

| Metodo | Argomenti |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configurazione opzionale della richiesta |
| `post`, `put`, `patch` | URL, corpo e configurazione opzionale della richiesta |
| `request` | Un oggetto `HttpRequestConfig` completo |
| `extend` | Crea un altro client con la configurazione unita |
| `getConfig` | Legge la configurazione corrente del client |

Usa `params` per i parametri di query, `headers` per gli header per singola
richiesta e `responseType` per `json`, `text`, `blob` o `arraybuffer`.
`withCredentials` controlla le credenziali dei cookie; configura anche i
criteri CORS e CSRF del server quando le credenziali attraversano un'origine.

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

`HttpError` espone i campi opzionali `status`, `data`, `headers`, `cancelled` e
`timeout`, oltre alla `config` della richiesta. Un errore di rete potrebbe non
avere alcuno stato HTTP. Esegui il narrowing del valore catturato prima di
leggere queste proprietà.

## Interceptor e tentativi di ripetizione {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
restituiscono funzioni di rimozione. Installa gli interceptor a lunga durata
una sola volta; rimuovi quelli temporanei quando il rispettivo proprietario
viene dismesso.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configurazione dei tentativi accetta `maxRetries`, `retryDelay` e
`retryCondition(error, attempt)`. Imposta esplicitamente la politica di retry
per l'operazione: ripetere una richiesta di pagamento o di creazione può
duplicare un effetto collaterale. Prima che una richiesta del genere possa
essere ripetuta in sicurezza, sono necessari una chiave di idempotenza e il
supporto del server.

Il client fornisce i meccanismi di trasporto, non una cache React. Usa gli
[hook di query di Netron](../netron/react.md) per lo stato del server Netron,
oppure lascia che l'applicazione che lo consuma gestisca caching e invalidazione
per un'API REST.
