---
id: "pt-br/frontend/prism/http"
slug: "/pt-br/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Requisições REST tipadas, cancelamento, interceptadores e retentativas explícitas."
locale: "pt-br"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` fornece `createHttpClient` e a instância compartilhada `http`
para APIs HTTP comuns. Ele é separado do cliente RPC do Netron.
Use-o para endpoints REST e downloads; use
[os bindings Netron do Prism](./index.md#netron-integration--omnitron-devprismnetron)
para serviços RPC nomeados.

## Faça uma requisição {#make-a-request}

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
`headers` (normalizados para chaves em letras minúsculas) e a `config` original. O tipo genérico
descreve o payload esperado; ele não valida JSON em tempo de execução. Valide
payloads não confiáveis na fronteira da aplicação.

O `data` da requisição é sempre serializado com `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` e corpos em string bruta não são repassados literalmente (use o
`fetch` nativo para uploads multipart ou corpos de requisição binários). A verificação automática de
`Content-Type: application/json` testa `headers['content-type']` em minúsculas.
Quando `responseType` é `'json'`, um corpo de resposta que não seja JSON resolve silenciosamente com
`data: null` em vez de lançar uma exceção.

## Superfície de requisição {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configuração opcional da requisição |
| `post`, `put`, `patch` | URL, corpo e configuração opcional da requisição |
| `request` | Um `HttpRequestConfig` completo |
| `extend` | Cria outro cliente com a configuração mesclada |
| `getConfig` | Lê a configuração atual do cliente |

`createHttpClient` aceita `baseUrl`, `headers`, `timeout` (padrão de `30_000` ms),
`retry`, `withCredentials` (padrão `false`, mapeando para `credentials: 'same-origin'`),
além de `requestInterceptors`, `responseInterceptors` e `errorInterceptors` iniciais.
A configuração por requisição (`HttpRequestConfig`) adiciona `params` para parâmetros de consulta,
`headers`, `responseType` (`json`, `text`, `blob` ou `arraybuffer`),
`rawResponse` (pula o parsing da resposta) e `tags` (metadados do chamador). Configure
a política de CORS e CSRF do servidor sempre que `withCredentials: true` cruzar uma
origem. `extend()` captura um snapshot dos interceptadores atuais do pai e faz uma mesclagem rasa de
`headers` (ele não faz mesclagem profunda de opções `retry` aninhadas).

## Cancele tarefas ao descartar {#cancel-work-on-disposal}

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

`HttpError` é uma interface TypeScript em vez de uma classe em tempo de execução (restrinja valores capturados
com `err instanceof Error && err.name === 'HttpError'`), expondo os
campos opcionais `status`, `statusText`, `data`, `headers`, `cancelled` e `timeout`,
além da `config` da requisição. Uma falha de rede pode não ter um status HTTP.
Restrinja o tipo do valor capturado antes de ler essas propriedades.

## Interceptadores e retentativas {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
retornam funções de remoção. Instale interceptadores de longa duração uma única vez; remova
os temporários quando seu proprietário for descartado. Interceptadores de requisição executam novamente a cada
tentativa de repetição; interceptadores de erro executam apenas depois que as retentativas se esgotarem e
sempre relançam o erro (eles não podem substituí-lo por uma resposta de recuperação).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

A configuração de retentativa aceita `maxRetries` (padrão `0`), `retryDelay`
(backoff exponencial padrão de `Math.min(1000 * 2 ** attempt, 30_000)` ms) e
`retryCondition(error, attempt)` (por padrão, tenta novamente em erros de rede, `5xx` e
`429`, sem nunca repetir requisições canceladas ou com tempo limite esgotado). O
`timeout` padrão de requisição é de `30_000` ms. Defina a política de retentativa explicitamente para a
operação: reenviar uma requisição de pagamento ou criação pode duplicar um efeito
colateral. Uma chave de idempotência e suporte no servidor são necessários antes que uma
requisição desse tipo seja segura para retentativa.

O cliente fornece a mecânica de transporte, não um cache React. Use
[hooks de consulta do Netron](../netron/react.md) para o estado do servidor Netron, ou deixe
a aplicação consumidora gerenciar o cache e a invalidação para uma API REST.
