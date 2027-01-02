---
id: "pt-br/frontend/prism/http"
slug: "/pt-br/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Requisições REST tipadas, cancelamento, interceptors e novas tentativas explícitas."
locale: "pt-br"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` fornece `createHttpClient` e a instância compartilhada `http`
para APIs HTTP comuns. Ele é separado do cliente RPC do Netron.
Use-o para endpoints REST e downloads; use
[os bindings do Netron no Prism](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers` (normalizados com chaves em minúsculas) e o `config` original. O tipo genérico
descreve o payload esperado; ele não valida o JSON em tempo de execução. Valide
payloads não confiáveis na fronteira da aplicação.

O `data` da requisição é sempre serializado com `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` e corpos em string bruta não são repassados literalmente (use o
`fetch` nativo para uploads multipart ou corpos de requisição binários). A verificação automática
de `Content-Type: application/json` testa `headers['content-type']` em minúsculas.
Quando `responseType` é `'json'`, um corpo de resposta ilegível ou que não seja JSON
agora rejeita com um `HttpError` carregando o status HTTP (nunca retornando `data: null`
silenciosamente e nunca repetindo uma resposta 2xx).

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
`rawResponse` (ignora o parsing da resposta) e `tags` (metadados do chamador). Configure
a política de CORS e CSRF do servidor sempre que `withCredentials: true` cruzar uma
origem. `extend()` cria um snapshot dos interceptors atuais do pai e faz uma mesclagem rasa de
`headers` (ele não faz mesclagem profunda de opções aninhadas de `retry`).

## Cancele o trabalho ao descartar {#cancel-work-on-disposal}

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

`HttpError` é uma interface TypeScript em vez de uma classe em tempo de execução (faça o narrowing dos valores
capturados com `err instanceof Error && err.name === 'HttpError'`), expondo os campos
opcionais `status`, `statusText`, `data`, `headers`, `cancelled` e `timeout`,
além do `config` da requisição. `timeout` se aplica por tentativa (cobrindo
o `fetch` e a leitura do corpo da resposta, sendo limpo antes das esperas de backoff entre novas tentativas),
enquanto `signal` permanece ativo durante a leitura do corpo da resposta e as esperas de backoff
entre novas tentativas. Uma falha de rede pode não ter um status HTTP.
Faça o narrowing do valor capturado antes de ler essas propriedades.

## Interceptors e novas tentativas {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
retornam funções de remoção. Instale interceptors de longa duração uma única vez; remova
os temporários quando o respectivo dono for descartado. Os interceptors de requisição executam novamente a cada
nova tentativa; os interceptors de erro executam apenas depois que as novas tentativas se esgotam e
sempre relançam o erro (eles não podem substituí-lo por uma resposta de recuperação).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

A configuração de novas tentativas aceita `maxRetries` (padrão `0`), `retryDelay`
(backoff exponencial padrão `Math.min(1000 * 2 ** attempt, 30_000)` ms) e
`retryCondition(error, attempt)`. Quando as novas tentativas estão habilitadas, a
`retryCondition` padrão tenta novamente **apenas métodos HTTP seguros (`GET`, `HEAD`, `OPTIONS`)**
em erros de rede, `5xx` e `429` (nunca tentando novamente requisições canceladas, com tempo limite
esgotado, falhas de parsing do corpo em respostas 2xx ou falhas em interceptors de resposta). Escritas
(`POST`, `PUT`, `PATCH`, `DELETE`) exigem uma `retryCondition` explícita do chamador
e suporte a idempotência no lado do servidor antes que o reenvio seja seguro. O `timeout` padrão
da requisição é de `30_000` ms.

O cliente fornece a mecânica de transporte, não um cache React. Use os
[hooks de consulta do Netron](../netron/react.md) para estado de servidor do Netron, ou deixe
que a aplicação consumidora seja responsável pelo cache e invalidação para uma API REST.
