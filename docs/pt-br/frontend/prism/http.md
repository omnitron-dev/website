---
id: "pt-br/frontend/prism/http"
slug: "/pt-br/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Requisições REST tipadas, cancelamento, interceptadores e retentativas explícitas."
locale: "pt-br"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` fornece `createHttpClient` e a instância compartilhada
`http` para APIs HTTP comuns. Ele é separado do cliente RPC do Netron.
Use-o para endpoints REST e downloads; use
[os bindings do Netron no Prism](./index.md#netron-integration--omnitron-devprismnetron)
para serviços RPC nomeados.

## Fazer uma requisição {#make-a-request}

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

O resultado é `HttpResponse<T>` com `data`, `status`, `statusText`,
`headers` (normalizados para chaves em minúsculas) e a `config` original. O genérico
descreve o payload esperado; ele não valida JSON em tempo de execução. Valide
payloads não confiáveis na fronteira da aplicação.

Os dados (`data`) da requisição são sempre serializados com `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` e corpos em string bruta não são repassados literalmente (use
`fetch` nativo para uploads multipart ou corpos de requisição binários). A verificação automática
de `Content-Type: application/json` testa `headers['content-type']` em minúsculas.
Quando `responseType` for `'json'`, um corpo de resposta ilegível ou que não seja JSON agora
rejeita com um `HttpError` carregando o status HTTP (nunca retornando silenciosamente
`data: null` e nunca repetindo uma resposta 2xx).

## Superfície de requisições {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configuração opcional da requisição |
| `post`, `put`, `patch` | URL, corpo e configuração opcional da requisição |
| `request` | Uma `HttpRequestConfig` completa |
| `extend` | Cria outro cliente com configuração mesclada |
| `getConfig` | Lê a configuração atual do cliente |

`createHttpClient` aceita `baseUrl`, `headers`, `timeout` (padrão `30_000` ms),
`retry`, `withCredentials` (padrão `false`, mapeando para `credentials: 'same-origin'`),
e `requestInterceptors`, `responseInterceptors` e `errorInterceptors` iniciais.
A configuração por requisição (`HttpRequestConfig`) adiciona `params` para parâmetros de consulta,
`headers`, `responseType` (`json`, `text`, `blob` ou `arraybuffer`),
`rawResponse` (ignora a análise da resposta) e `tags` (metadados do chamador). Configure
a política de CORS e CSRF do servidor sempre que `withCredentials: true` cruzar uma
origem. `extend()` cria um snapshot dos interceptadores atuais do pai e faz uma mesclagem rasa de
`headers` (ele não faz mesclagem profunda de opções `retry` aninhadas).

## Cancelar trabalho no descarte {#cancel-work-on-disposal}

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

`HttpError` é uma interface TypeScript em vez de uma classe em tempo de execução (restrinja valores
capturados com `err instanceof Error && err.name === 'HttpError'`), expondo
os campos opcionais `status`, `statusText`, `data`, `headers`, `cancelled` e `timeout`,
além da `config` da requisição. Tanto `signal` quanto `timeout` permanecem ativos
durante a leitura do corpo da resposta e durante as esperas de backoff das retentativas. Uma falha de rede pode não ter um status HTTP.
Restrinja o tipo do valor capturado antes de ler essas propriedades.

## Interceptadores e retentativas {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
retornam funções de remoção. Instale interceptadores de longa duração uma única vez; remova
os temporários quando seu proprietário for descartado. Os interceptadores de requisição são executados novamente em cada
tentativa de retentativa; os interceptadores de erro são executados apenas após o esgotamento das retentativas e
sempre relançam o erro (eles não podem substituir por uma resposta de recuperação).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

A configuração de retentativas aceita `maxRetries` (padrão `0`), `retryDelay`
(backoff exponencial padrão `Math.min(1000 * 2 ** attempt, 30_000)` ms) e
`retryCondition(error, attempt)`. Quando as retentativas estão habilitadas, a `retryCondition`
padrão tenta novamente **apenas métodos HTTP seguros (`GET`, `HEAD`, `OPTIONS`)**
em erros de rede, `5xx` e `429` (nunca tentando novamente requisições canceladas ou com tempo esgotado,
falhas de análise do corpo 2xx ou falhas de interceptadores de resposta). Escritas
(`POST`, `PUT`, `PATCH`, `DELETE`) exigem uma `retryCondition` explícita do chamador
e suporte à idempotência no servidor antes que a repetição seja segura. O
`timeout` padrão da requisição é `30_000` ms.

O cliente fornece mecanismos de transporte, não um cache React. Use
[os hooks de consulta do Netron](../netron/react.md) para estado de servidor do Netron, ou deixe
a aplicação consumidora gerenciar o cache e a invalidação para uma API REST.
