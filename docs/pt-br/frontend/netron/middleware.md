---
sidebar_position: 5
id: "pt-br/frontend/netron/middleware"
slug: "/pt-br/docs/frontend/netron/middleware"
title: "Middlewares"
description: "Pipeline de middleware em três estágios, integrados e personalizados."
locale: "pt-br"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Middlewares {#middleware}

O pipeline de middleware é executado em torno de cada invocação RPC —
autenticação, registro de logs, medição de tempo, transformação de erros, CSRF e hooks personalizados.
São três estágios, priorizados dentro de cada um.

Os middlewares em `@omnitron-dev/netron-browser` são **funções
fábrica que retornam uma `MiddlewareFunction`** — não há
classes de middleware. Você os registra em um `HttpClient` ou
`WebSocketClient` (não no `NetronClient` — consulte
[Registrando middlewares](#registering-middleware)).

## Pipeline em três estágios {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Estágio | Constante | Execução | Usos típicos |
| ------- | --------- | -------- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes da chamada de transporte | Anexar cabeçalho de autenticação, anexar token CSRF, iniciar medição de tempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Após chamada de transporte bem-sucedida | Registrar/medir a resposta, ler cabeçalhos da resposta |
| `error` | `MiddlewareStage.ERROR` | Após o transporte lançar um erro | Atualizar token e tentar novamente (autenticação), transformar erros |

Dentro de um estágio, um valor menor de `priority` executa primeiro (padrão `100`). O
estágio de erro executa seus middlewares de erro; no transporte HTTP, um
middleware que sinaliza uma nova tentativa de autenticação dispara exatamente **um**
reenvio da requisição (consulte
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Novas tentativas, cache e circuit-breaking **não** são middlewares
> neste pacote — consulte [O que não é middleware](#not-middleware).

## Formato do middleware {#middleware-shape}

Um middleware é uma função simples: `(ctx, next) => …`. Chame
`await next()` para executar o restante da cadeia.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

O contexto (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

A configuração por middleware (`MiddlewareConfig`, tudo opcional exceto
`name`):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Registrando middlewares {#registering-middleware}

`client.use(middleware, config?, stage?)` registra um middleware
e retorna `this` (encadeável). Disponível em `HttpClient` e
`WebSocketClient`. O padrão de `stage` é
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Ou monte um pipeline antecipadamente e passe-o na criação. A opção `middleware`
é um **único** `IMiddlewareManager` (uma instância de `MiddlewarePipeline`)
— **não um array**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` não possui opção de middleware.** A
API de alto nível `createClient()` / `NetronClient` **não** expõe
opção de middleware. Para registrar middlewares, instancie um
`HttpClient` ou `WebSocketClient` diretamente e use `.use(...)` (ou
a opção de pipeline `middleware` acima).

## Middlewares integrados {#built-in-middleware}

A maioria das funções fábrica pode ser importada da raiz do pacote
(`@omnitron-dev/netron-browser`). Os dois auxiliares de **erro** de autenticação
residem apenas no subcaminho `/middleware` — eles estão indicados no texto.

### `createAuthMiddleware` {#createauthmiddleware}

Anexa o token de autenticação às requisições de saída no estágio
**pre-request**. `tokenProvider` é obrigatório; todo o restante é opcional.
Uma estratégia de `transport` (bearer / cookie / hybrid) pode ser fornecida
para o modo cookie T#176; se omitida, um transporte bearer é
sintetizado a partir das opções legadas `headerName` / `tokenPrefix`.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `tokenProvider` | — | **Obrigatório.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizado) | Estratégia `IClientTokenTransport`; cookie/hybrid definem `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legado apenas para bearer; ignorado quando `transport` é fornecido |
| `tokenPrefix` | `'Bearer '` | Legado apenas para bearer; ignorado quando `transport` é fornecido |
| `skipServices` | `[]` | Nomes de serviços a ignorar |
| `skipMethods` | `[]` | Pares `service.method` a ignorar |

Auxiliares de provedor de token:

- `SimpleTokenProvider(token | () => string | null)` — encapsula uma
  string estática ou função getter.
- `StorageTokenProvider(storage, key)` — lê de
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importe a partir do **subcaminho `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Esses dois auxiliares
> não são reexportados na raiz do pacote.

Um middleware do estágio **error** que trata falhas de autenticação: no 401
ele atualiza o token por meio do `AuthenticationClient` e sinaliza
uma nova tentativa (o transporte HTTP reenvia uma vez); 403 e 429 são expostos
por meio de callbacks. Registre-o no estágio `ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `authClient` | — | **Obrigatório.** `AuthenticationClient` usado para atualização |
| `onSessionExpired` | — | Chamado em 401 quando a atualização falha |
| `onAccessDenied` | — | Chamado em 403 com `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Chamado em 429 com `retryAfter` em segundos |
| `maxRetries` | `1` | Máximo de tentativas de atualização e reenvio |
| `retryStatusCodes` | `[401]` | Códigos que disparam atualização e nova tentativa |
| `emitEvents` | `true` | Emite eventos no cliente de autenticação |

Também há um atalho:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra logs de requisições, respostas e erros. Envolve todos os três estágios
ao redor de `next()`.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `logger` | `new ConsoleLogger()` | Qualquer `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclui `ctx.args` — evite em produção |
| `logResponsePayload` | `false` | Inclui `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusão |

Também são exportados: a interface `Logger`, a classe `ConsoleLogger` e
o tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mede a duração das chamadas por meio da API `performance`, registra em um
coletor e pode sinalizar chamadas lentas.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` fornecido |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` por chamada |
| `slowThreshold` | — | Limite em ms para o callback de chamada lenta |
| `onSlowRequest` | console.warn | Chamado quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusão |

Também são exportados: os tipos `MetricsCollector` / `PerformanceMetrics` e
`InMemoryMetricsCollector` (raiz do pacote). Para observar as entradas
`performance.measure` emitidas, há também `createPerformanceObserver(cb)`,
que é exportado apenas no subcaminho `/middleware`
(`@omnitron-dev/netron-browser/middleware`), e não na raiz do pacote.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Um middleware do estágio **error** que normaliza erros lançados em um
formato `NormalizedError` consistente e (opcionalmente) mapeia códigos para
mensagens voltadas ao usuário.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Chamado com o erro normalizado |
| `includeStack` | `true` | Inclui `error.stack` |
| `includeContext` | `true` | Inclui `service` / `method` |
| `errorMessages` | `{}` | Mapa de código de erro → mensagem |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusão |

Também são exportados: `defaultErrorTransformer`, `CommonErrorMessages`
e os guards `isRetryableError`, `isClientError` e
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de pré-requisição para autenticação em modo cookie (T#176). Lê o
cookie CSRF e o replica no cabeçalho `X-CSRF-Token`
(double-submit). Não faz nada fora do navegador ou antes de o cookie
ser definido.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF a ser lido |
| `headerName` | `'X-CSRF-Token'` | Cabeçalho onde replicá-lo |
| `skipMethods` | `[]` | Pares `service.method` isentos pelo servidor |

Registre-o junto com `createAuthMiddleware` ao usar o
transporte de token por cookie; o modo bearer não precisa dele.

## Middlewares personalizados {#custom-middleware}

Qualquer função `(ctx, next)` funciona. Leia/escreva `ctx.request.headers`
antes de `next()`; inspecione `ctx.response` / `ctx.error` depois.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Padrões úteis {#useful-patterns}

**Ignorar o transporte em um acerto de cache** (defina `skipRemaining` e
preencha `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Marcação de erros para o Sentry** (registre no estágio `ERROR`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Restringir a serviços/métodos específicos** via configuração:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Regras de ordenação {#ordering-rules}

Dentro de um estágio, um valor menor de `priority` executa primeiro (padrão `100`).
Middlewares com escopo de serviço e método são mesclados com os middlewares
globais e todo o conjunto é reordenado por prioridade. Uma ordenação
típica:

| Estágio | Prioridade | Middleware | Motivo |
| ------- | ---------- | ---------- | ------ |
| pre-request | 10 | Auth | Anexa o token antes do transporte |
| pre-request | 20 | CSRF | Anexa o cabeçalho CSRF (modo cookie) |
| pre-request | 30 | Timing (início) | Delimita a chamada |
| pre-request | 50 | Tenant / contexto | Outros atributos da requisição |
| post-response | 30 | Logging | Log final |
| post-response | 50 | Timing (registro) | Registra a latência |
| error | 10 | Tratador de erro de auth | Atualiza e tenta novamente no 401 |
| error | 100 | Transformação de erro | Normaliza o erro lançado |
| error | 200 | Sentry | Reporta e relança o erro |

## O que não é middleware {#not-middleware}

Alguns recursos que *parecem* middleware são configurados
em outro lugar neste pacote — não procure funções fábrica de middleware
para eles.

### Nova tentativa — uma opção de `HttpClient` {#retry--an-httpclient-option}

A nova tentativa de requisição **não** é middleware. É uma opção integrada do
`HttpClient`: defina `retry: true` e `maxRetries`. O backoff
é exponencial (`2^n × 1000ms`) e aplica-se **apenas ao transporte
HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Consulte [Cliente de navegador](./browser.md) para ver todas as opções do cliente.

### Circuit-breaking e cache — a interface HTTP fluente {#circuit-breaking--caching--the-fluent-http-interface}

O circuit-breaking e o cache de respostas ficam na **interface
HTTP fluente avançada** (`HttpRemotePeer` / `FluentInterface`,
a mesma superfície de `@omnitron-dev/netron-http-core`), e não no
pipeline de middleware:

- **Cache** — `HttpCacheManager`, `CacheOptions` (e o
  construtor fluente por chamada `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Nova tentativa fluente** — `RetryOptions` com um campo `attempts`
  (por exemplo, `.retry({ attempts: 3 })`). Observe que esse campo `attempts` é
  a opção de nova tentativa *fluente* — ela não tem relação com as
  opções `retry`/`maxRetries` de `HttpClient` acima, e não há
  middleware de nova tentativa.

Eles são exportados da raiz do pacote para uso avançado
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Eles são
documentados junto com a interface fluente, e não aqui.

## Boas práticas {#best-practices}

- **Sempre use `await next()`.** Disparar e esquecer quebra a ordenação e
  perde a resposta/erro.
- **Inicialize `ctx.request.headers` antes de escrever.** Ambos podem ser
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relance o erro em middlewares de erro**, a menos que você realmente se recupere dele —
  engolir o erro oculta falhas.
- **Nomeie seus middlewares.** `config.name` aparece nas
  métricas por middleware do pipeline (`getMetrics()`).
- **Não registre payloads em produção.** Mantenha `logRequestPayload`
  desativado ou use `skipServices` / `skipMethods` para chamadas sensíveis.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md) — opções de `HttpClient`, incluindo `retry` / `maxRetries`
- [Autenticação](./auth.md) — `AuthenticationClient`, transportes de token e modo cookie
- [Tratamento de erros](./errors.md) — tipos e códigos de erro
- [Transportes](./transports.md) — o que o middleware envolve
