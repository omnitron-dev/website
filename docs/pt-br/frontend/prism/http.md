---
id: "pt-br/frontend/prism/http"
slug: "/pt-br/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Requisições REST tipadas, cancelamento, interceptadores e retentativas explícitas."
locale: "pt-br"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` fornece `createHttpClient` e a instância compartilhada `http` para APIs HTTP comuns. Ele é separado do cliente RPC do Netron. Use-o para endpoints REST e downloads; use os [bindings do Netron no Prism](./index.md#netron-integration--omnitron-devprismnetron) para serviços RPC nomeados.

## Fazendo uma requisição {#make-a-request}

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

O resultado é `HttpResponse<T>` com `data`, `status`, `statusText`, `headers` e a `config` original. O tipo genérico descreve o payload esperado; ele não valida o JSON em tempo de execução. Valide payloads não confiáveis na fronteira da aplicação.

## Superfície de requisição {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configuração opcional da requisição |
| `post`, `put`, `patch` | URL, corpo e configuração opcional da requisição |
| `request` | Um `HttpRequestConfig` completo |
| `extend` | Cria outro cliente com configuração mesclada |
| `getConfig` | Lê a configuração atual do cliente |

Use `params` para parâmetros de query, `headers` para cabeçalhos por requisição e `responseType` para `json`, `text`, `blob` ou `arraybuffer`. `withCredentials` controla credenciais de cookies; configure também a política de CORS e CSRF do servidor quando credenciais cruzarem uma origem.

## Cancelando trabalho ao descartar {#cancel-work-on-disposal}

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

`HttpError` expõe os campos opcionais `status`, `data`, `headers`, `cancelled` e `timeout`, além da `config` da requisição. Uma falha de rede pode não ter status HTTP. Faça o narrowing do valor capturado antes de ler essas propriedades.

## Interceptadores e retentativas {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor` retornam funções de remoção. Instale interceptadores de longa duração uma única vez; remova os temporários quando seu proprietário for descartado.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

A configuração de retentativa aceita `maxRetries`, `retryDelay` e `retryCondition(error, attempt)`. Defina a política de retentativas explicitamente para a operação: reenviar uma requisição de pagamento ou criação pode duplicar um efeito colateral. Uma chave de idempotência e suporte no servidor são necessários antes que uma requisição desse tipo possa ser repetida com segurança.

O cliente fornece a mecânica de transporte, não um cache React. Use os [hooks de consulta do Netron](../netron/react.md) para estado de servidor do Netron, ou deixe que a aplicação consumidora gerencie o cache e a invalidação de uma API REST.
