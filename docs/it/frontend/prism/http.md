---
id: "it/frontend/prism/http"
slug: "/it/docs/frontend/prism/http"
title: "Client HTTP"
description: "Richieste REST tipizzate, cancellazione, interceptor e retry espliciti."
locale: "it"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Client HTTP {#http-client}

`@omnitron-dev/prism/http` fornisce `createHttpClient` e l'istanza condivisa `http` per le normali API HTTP. È separato dal client RPC di Netron. Usalo per endpoint REST e download; usa [i binding Netron di Prism](./index.md#netron-integration--omnitron-devprismnetron) per i servizi RPC con nome.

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

Il risultato è `HttpResponse<T>` con `data`, `status`, `statusText`, `headers` e il `config` originale. Il parametro generico descrive il payload atteso; non valida il JSON a runtime. Valida i payload non attendibili al confine dell'applicazione.

## Superficie delle richieste {#request-surface}

| Metodo | Argomenti |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configurazione opzionale della richiesta |
| `post`, `put`, `patch` | URL, body e configurazione opzionale della richiesta |
| `request` | Una configurazione `HttpRequestConfig` completa |
| `extend` | Crea un altro client con configurazione unita |
| `getConfig` | Legge la configurazione corrente del client |

Usa `params` per i parametri di query, `headers` per gli header per singola richiesta e `responseType` per `json`, `text`, `blob` o `arraybuffer`. `withCredentials` controlla le credenziali dei cookie; configura anche le policy CORS e CSRF del server quando le credenziali attraversano un'origine.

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

`HttpError` espone i campi opzionali `status`, `data`, `headers`, `cancelled` e `timeout`, oltre al `config` della richiesta. Un errore di rete potrebbe non avere alcuno stato HTTP. Esegui il type narrowing del valore catturato prima di leggere tali proprietà.

## Interceptor e retry {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor` restituiscono funzioni di rimozione. Installa gli interceptor a lunga durata una sola volta; rimuovi quelli temporanei quando il loro proprietario viene rilasciato.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configurazione dei retry accetta `maxRetries` (predefinito `0`), `retryDelay` (backoff esponenziale predefinito `Math.min(1000 * 2 ** attempt, 30_000)` ms) e `retryCondition(error, attempt)` (per impostazione predefinita ritenta errori di rete, `5xx` e `429`, senza mai ritentare richieste annullate o scadute per timeout). Il `timeout` predefinito della richiesta è `30_000` ms. Imposta esplicitamente la policy di retry per l'operazione: ripetere una richiesta di pagamento o di creazione può duplicare un effetto collaterale. Prima che una richiesta di questo tipo possa essere ritentata in sicurezza sono necessari una chiave di idempotenza e il relativo supporto lato server.

Il client fornisce i meccanismi di trasporto, non una cache React. Usa [gli hook di query Netron](../netron/react.md) per lo stato server di Netron, oppure lascia che sia l'applicazione consumatrice a gestire caching e invalidazione per un'API REST.
