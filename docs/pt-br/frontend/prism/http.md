---
id: "pt-br/frontend/prism/http"
slug: "/pt-br/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Requisições REST tipadas, cancelamento, interceptadores e retentativas explícitas."
locale: "pt-br"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` fornece `createHttpClient` e a instância
compartilhada `http` para APIs HTTP comuns. Ele é separado do cliente RPC
Netron. Use-o para endpoints REST e downloads; use os
[bindings do Prism para o Netron](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers` e o `config` original. O parâmetro genérico descreve o payload
esperado; ele não valida JSON em tempo de execução. Valide payloads não
confiáveis na fronteira da aplicação.

## Superfície de requisição {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL e configuração de requisição opcional |
| `post`, `put`, `patch` | URL, corpo e configuração de requisição opcional |
| `request` | Um `HttpRequestConfig` completo |
| `extend` | Cria outro cliente com configuração mesclada |
| `getConfig` | Lê a configuração atual do cliente |

Use `params` para parâmetros de consulta, `headers` para cabeçalhos por
requisição e `responseType` para `json`, `text`, `blob` ou `arraybuffer`.
`withCredentials` controla credenciais de cookie; configure também a política
de CORS e CSRF do servidor quando credenciais cruzarem uma origem.

## Cancele trabalho no descarte {#cancel-work-on-disposal}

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

`HttpError` expõe os campos opcionais `status`, `data`, `headers`,
`cancelled` e `timeout`, além do `config` da requisição. Uma falha de rede
pode não ter status HTTP. Faça o narrowing do valor capturado antes de ler
essas propriedades.

## Interceptadores e retentativas {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` e `addErrorInterceptor`
retornam funções de remoção. Instale interceptadores de longa duração uma
única vez; remova os temporários quando seu proprietário for descartado.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

A configuração de retentativas aceita `maxRetries` (padrão `0`), `retryDelay`
(padrão de backoff exponencial `Math.min(1000 * 2 ** attempt, 30_000)` ms) e
`retryCondition(error, attempt)` (por padrão, tenta novamente erros de rede,
`5xx` e `429`, sem nunca tentar novamente requisições canceladas ou com tempo
esgotado). O `timeout` padrão da requisição é `30_000` ms. Defina a política
de retentativas explicitamente para a operação: reenviar uma requisição de
pagamento ou criação pode duplicar um efeito colateral. Uma chave de
idempotência e suporte do servidor são necessários antes que uma requisição
desse tipo seja segura para retentar.

O cliente fornece a mecânica de transporte, não um cache React. Use os
[hooks de consulta do Netron](../netron/react.md) para estado de servidor do
Netron, ou deixe a aplicação consumidora gerenciar o cache e a invalidação
para uma API REST.
