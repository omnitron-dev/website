---
sidebar_position: 3
id: "pt-br/frontend/netron/browser"
slug: "/pt-br/docs/frontend/netron/browser"
title: "Cliente netron-browser"
description: "Cliente RPC Netron otimizado para navegador — HTTP / WebSocket / multi-backend."
locale: "pt-br"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` é o **cliente RPC para navegador
agnóstico a frameworks** para serviços Titan. Ele oferece transporte
duplo (HTTP + WebSocket), proxies de serviço com segurança de tipos,
um pipeline de middleware (autenticação / logging / medição de tempo /
transformação de erros / CSRF), uma interface HTTP fluente opcional para
cache / retry / circuit breaking, um `AuthenticationClient` com
sincronização entre abas e um pool multi-backend para quando você se
comunica com mais de um servidor Netron.

> **Funciona com qualquer frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderizadores Electron — em
> qualquer lugar onde você possa usar `import` em um módulo ES. Não é
> vinculado ao React. Para hooks, providers e integração de cache
> específicos para React, consulte [netron-react](./react.md) — uma
> camada **opcional** sobre este pacote.
>
> O **lado do servidor** fica dentro do Titan em
> `@omnitron-dev/titan/netron` (com todos os quatro transportes). Use
> este cliente em conjunto com esse servidor.

Verificado em relação a `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Arquitetura {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> Cache, retry avançado e circuit breaking **não** ficam no pipeline de
> invocação — eles vivem na [interface HTTP
> fluente](#fluent-http-interface--caching-retry-circuit-breaking)
> opcional, acessada via `peer.queryFluentInterface(...)`.

## Início rápido {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Opções do cliente {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transportes {#transports}

`createClient` seleciona HTTP por padrão. Escolha `'websocket'` para um
listener Netron binário. Forneça uma URL base absoluta em ambos os casos.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

O cliente HTTP direto tenta novamente após uma falha de rede apenas
quando o cliente habilita retentativas e a chamada declara
`idempotent: true`. O cancelamento e a expiração de prazo encerram a
invocação. Quando o servidor responde com HTTP `429` ou `503`, o
`HttpClient` aceita recusas não correlacionadas do gateway
(`{ success: false, error: { code, message, details? } }` sem
`id`/`data`/`result`), analisa cabeçalhos `Retry-After` numéricos ou em
formato de data UTC RFC e anexa `retryAfterMs?: number` ao
`HttpRefusalError` lançado (indefinido quando `Retry-After` estiver
ausente ou malformado); envelopes RPC mistos (por exemplo, `error: true`
plano do Titan combinado com `id`, `success`, `data` ou `result`) são
rejeitados com `InvalidResponseError`. Tanto o `HttpClient` quanto o
`WebSocketClient` capturam a revisão de sessão atual do
`AuthenticationClient` antes de `PRE_REQUEST` e abortam com
`DOMException('Session changed', 'AbortError')` se a sessão mudar antes
da transmissão. Uma reconexão WebSocket abre uma nova conexão; chamadas
ainda pendentes no socket fechado são rejeitadas.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulte [Transportes](./transports.md) para ver o formato de transmissão,
o handshake, os eventos de reconexão e as políticas de retry. Para cache e
desduplicação por leitura, consulte a [interface HTTP
fluente](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxies de serviço — RPC tipado {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

O proxy é um `Proxy` que resolve qualquer acesso a propriedade em uma
chamada RPC `invoke(...)` retornando uma `Promise` para o serviço
nomeado (ele não retorna um `AsyncIterable` — para assinaturas enviadas
pelo servidor via WebSocket, use `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` ou `useSubscription` de `@omnitron-dev/netron-react`). Não
é necessária nenhuma geração de código — seu `.d.ts` compartilhado já é
suficiente.

Para evitar repetir nomes de serviço em string e tipos genéricos entre
servidor e cliente, passe um `ServiceDescriptor.of<T>(name, version?)`
compartilhado de `@omnitron-dev/netron-protocol` diretamente para
`client.service(desc)` ou `client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Descritor de serviço {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Útil para construir UIs genéricas que inspecionam um serviço em tempo de
execução.

## Pipeline de middleware {#middleware-pipeline}

O middleware é executado em torno de cada invocação. Três estágios:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Cada middleware possui uma `priority` — valores menores são executados
primeiro dentro do seu estágio.

### Middlewares integrados {#built-in-middleware}

Todos os middlewares integrados são **funções fábrica** (`create*`):

| Middleware | Estágio | Finalidade |
| ---------- | ------- | ---------- |
| `createAuthMiddleware` | pre | Anexa `Authorization: Bearer ...` a partir de um provedor de tokens |
| `createLoggingMiddleware` | pre + post + error | Registro estruturado de requisições/respostas |
| `createTimingMiddleware` | pre + post | Métricas de duração por chamada |
| `createErrorTransformMiddleware` | error | Normaliza erros de transporte em um formato consistente |
| `createCsrfMiddleware` | pre | Anexa o cabeçalho CSRF de envio duplo (modo cookie) |

> **Não** existe middleware de retry, cache ou circuit-breaker. Retry é
> uma opção do `HttpClient`; cache e circuit breaking vivem na [interface
> HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulte [Middleware → O que não é middleware](./middleware.md#not-middleware).

> `createClient(...)` retorna `NetronClient`, que **não** expõe `.use()`.
> Registre middlewares diretamente no `HttpClient` ou no `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware personalizado {#custom-middleware}

Um middleware é uma função simples `(ctx, next) => Promise<void>`;
registre-o com `http.use(fn, config?, stage?)` (ou `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Consulte [Middleware](./middleware.md) para ver o formato completo do
contexto, os estágios e as regras de registro.

## Interface HTTP fluente — cache, retry e circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Para chamadas com transporte HTTP, você pode optar por uma **interface
fluente** que adiciona cache por chamada, retry, desduplicação, timeout
e muito mais — sem tocar no pipeline de middleware. Ela é acessada por
meio de `queryFluentInterface<T>(...)` do peer HTTP (apenas transporte
HTTP; não disponível sobre WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Cada método encadeável (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) retorna um
`ConfigurableProxy`; chame o método do serviço diretamente no proxy
retornado para executar (**não** adicione `.api` após encadear — `.api`
existe apenas em `FluentInterface` para chamadas sem configuração; em
TypeScript estrito, restrinja o tipo do proxy configurado ou use
`QueryBuilder`). A configuração se aplica apenas àquela chamada.

> As primitivas fluentes (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) são reexportadas da raiz do pacote e
> compartilhadas com `@omnitron-dev/netron-http-core`.

### Cache {#caching}

O cache é fornecido pelo `HttpCacheManager` da interface fluente, e não
por um middleware. Configure-o por chamada com `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Um `HttpCacheManager` compartilhado pode ser anexado ao peer para que
toda interface fluente criada por ele use o mesmo cache e as mesmas
estatísticas — e para que você possa invalidar por **tag** (a forma de
array de `invalidate()` corresponde a tags, não a chaves):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Observação:** `NetronClientOptions.http` (`createClient`) não possui
> opções integradas de cache (apenas `{ redirect?, retry?, maxRetries? }`);
> somente `HttpBackendOptions` de multi-backend mantém campos legados
> inertes `caching`/`cacheTTL`/`batching`. Use a interface fluente
> (`HttpCacheManager`) ou o cache de consultas do `netron-react`
> (consulte [Cache](./caching.md)) para fazer cache de respostas.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) é um utilitário de
cache limitado de uso geral — não um middleware de cache de requisições.

### Retry e circuit breaking {#retry--circuit-breaking}

O `.retry(...)` fluente recebe um `RetryOptions` (o `shouldRetry` padrão
exige `idempotent: true` para HTTP `429`, bem como `408`, `5xx`, resets
e timeouts; apenas falhas pré-conexão como `ECONNREFUSED`/`ENOTFOUND`
tentam novamente sem `idempotent: true`, e `TitanError.responseStatus`
tem precedência sobre códigos decodificados). O `RetryManager` respeita
as janelas de `retryAfterMs` / `details.retryAfter` do servidor
(falhando imediatamente se a espera necessária exceder `maxDelay` ou
`2_147_483_647` ms), usa uma janela deslizante de timestamps com uma
única sonda half-open para circuit breaking e isola exceções de
observadores para que erros em listeners nunca reexecutem uma chamada já
confirmada:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .findById('u_42');
```

O circuit breaking é configurado em um `RetryManager` via
`CircuitBreakerOptions` e anexado ao peer:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Quando o circuit breaker está aberto, as chamadas falham rapidamente com
um `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, mensagem
`"Circuit breaker is open"`) até que o cooldown termine; após o
cooldown, o circuit breaker entra em `half-open` e fecha após
`successThreshold` sucessos consecutivos de sonda (padrão `3`). Não
existe uma classe `CircuitOpenError` — verifique `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticação {#authentication}

A classe real é **`AuthenticationClient`** (de
`@omnitron-dev/netron-browser`) — não existe `AuthManager`. Construa uma
instância, anexe-a ao cliente de transporte e controle-a com `setAuth()`
/ `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Recursos do `AuthenticationClient`:

- **Armazenamento de tokens** — `LocalTokenStorage` /
  `SessionTokenStorage` / `MemoryTokenStorage` (padrão) /
  `NoopTokenStorage` (modo cookie).
- **Atualização automática e isolamento de sessão** — agenda uma
  atualização antes da expiração via `refreshConfig`; `refreshToken()`
  agrupa chamadas por refresh token e aborta atualizações substituídas
  quando a sessão muda (`getSessionRevision()`).
- **Observação de escopo** — `watchAuthScope(auth, onChange)` notifica
  os responsáveis pelo cache quando a identidade efetiva ou as
  permissões mudam, ignorando atualizações rotineiras do mesmo escopo.
- **Sincronização entre abas** — login / logout em uma aba se propaga
  para todas as abas abertas (por meio do evento `storage`).
- **Timeout por inatividade** — executa `clearAuth()` automaticamente
  após N ms sem atividade (`inactivityConfig`).
- **Eventos** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Leia o token atual com `auth.getToken()` (síncrono,
`string | undefined`) e verifique o status com `auth.isAuthenticated()`.
Para a referência completa — backends de armazenamento, transportes de
token, modo cookie — consulte [Autenticação](./auth.md).

## Cliente multi-backend {#multi-backend-client}

Quando a aplicação se comunica com múltiplos servidores Netron — por
exemplo, um para identidade, um para mídia e um para analytics —
envolva cada um em um `BackendClient` e agrupe-os em um pool:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Um padrão em string corresponde por prefixo, não como glob; uma `RegExp`
cobre qualquer caso além disso. Uma chamada que não corresponde a
nenhuma regra vai para `defaultBackend` em vez de lançar erro.
`MultiBackendClient` e `BackendPool` também expõem
`getQueryScopeRevision()` e `onQueryScopeChange(listener)` — eles
observam automaticamente instâncias configuradas de
`AuthenticationClient` por meio de `watchAuthScope` e incrementam a
revisão quando backends são atualizados ou removidos. Para pausar novas
chamadas a um backend nomeado enquanto permite que chamadas em andamento
terminem (nunca redirecionando para outro backend), defina
`draining: true` em sua configuração ou chame
`client.setBackendDraining(name, true)` e inspecione
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining,
inFlight }`): novas chamadas (incluindo proxies de serviço mantidos) são
rejeitadas imediatamente com `503` `SERVICE_UNAVAILABLE` (`details: {
draining: true }`) e interrompem retentativas HTTP de autenticação/rede.

### Verificações de integridade {#health-checks}

`enableHealthChecks` (desativado por padrão) e `healthCheckInterval`
(30s) fazem o pool consultar periodicamente seus backends. Nada
redireciona chamadas para longe de um backend não íntegro — não há mapa
de failover nem política `onUnhealthy`; uma chamada para um backend que
está fora do ar falha como qualquer outra chamada.

→ [Multi-backend](./multi-backend.md) para roteamento, autenticação por
backend e o provider React.

## Erros {#errors}

Os formatos de erro dependem da camada de transporte que você usa:

- **O `HttpClient` padrão** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` e `MultiBackendClient` HTTP) lança um `Error` simples tipado como a interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportada apenas como tipo — não é uma classe de runtime) para rejeições do servidor, e um `Error` simples com `code: 'TIMEOUT'` ou `code: 'NETWORK_ERROR'` para timeouts no cliente e falhas de rede. Em HTTP RPC, `code` é uma string de status HTTP (`'404'`, `'401'`) ou um `details.errorCode` de negócio.
- **O `WebSocketClient` binário** e os clientes fluentes de baixo nível **`HttpRemotePeer` / `HttpConnection`** reconstroem instâncias de `TitanError` (com `ErrorCode` numérico) e lançam `NetworkError` / `TimeoutError`.

Use `errorStatus(e)` de `@omnitron-dev/netron-browser/middleware` (ou verifique `(e as HttpRefusalError).status` junto com `e instanceof TitanError`) para que o código funcione nos transportes HTTP e WebSocket:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Veja [Tratamento de erros](./errors.md) e [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx)
para a referência completa de códigos.

## Subcaminhos {#subpaths}

| Subcaminho | Conteúdo |
| ---------- | -------- |
| `@omnitron-dev/netron-browser` | Tudo, incluindo `AuthenticationClient`, armazenamento de tokens + auxiliares de transporte, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` para gerenciamento de ciclo de vida/reconexão de WebSocket em pool), `LeaderStatus` e `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Apenas `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Apenas `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Apenas `BackendClient` (carrega dinamicamente apenas o transporte configurado no primeiro `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (carrega apenas os transportes necessários sob demanda) |
| `@omnitron-dev/netron-browser/middleware` | Todos os middlewares integrados |
| `@omnitron-dev/netron-browser/packet` | Auxiliares de formato de transmissão (raramente usados diretamente) |
| `@omnitron-dev/netron-browser/errors` | Espelho da hierarquia `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Análise de URLs, normalização de cabeçalhos, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Todos os tipos públicos (incluindo `BackendAdmission`) |

Não há subcaminho `/core`, `/core-tasks`, `/transport` ou `/routing` — essas
linhas descreviam uma organização que o pacote não possui, e qualquer importação que siga
algum deles falha ao resolver. O que eles nomeavam está na raiz ou em `/client`.
Da mesma forma, `AuthenticationClient` fica na raiz, e não em um subcaminho `/auth`.

## Características de desempenho {#performance-characteristics}

| Operação | Custo |
| -------- | ----- |
| HTTP RPC em LAN | 0.5–2 ms |
| WebSocket RPC após conexão | 0.1–0.5 ms |
| Reconexão WS a frio | 100 ms – 1 s (depende do backoff) |
| Chamada em cache (acerto LRU) | ~0.01 ms (sem rede) |
| Sobrecarga de middleware por chamada | ~0.05 ms por middleware registrado |
| Acesso ao proxy | ~0.01 ms por leitura de propriedade |

Bundle: ~20–30 kB com gzip para a importação da raiz. Importações de subcaminhos
podem enviar apenas o transporte que você usa (somente HTTP: ~12 kB).

## Exemplos {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` demonstra
o consumo binário de `ReadableStream` via WebSocket; veja [Transportes](./transports.md),
[Autenticação](./auth.md), [Multi-backend](./multi-backend.md) e
[Middleware](./middleware.md) para receitas de HTTP, autenticação e roteamento.

## Boas práticas {#best-practices}

- **Use proxies de serviço, não `invoke` bruto.** Os tipos fluem de ponta a ponta;
  refatorações continuam seguras.
- **Um cliente por backend.** Não recrie a cada renderização —
  trate o cliente como um singleton de longa duração.
- **Configure o `AuthenticationClient` uma única vez.** A sincronização entre abas requer
  uma única instância para compartilhar estado via evento `storage`.
- **Faça cache de leituras idempotentes, não de escritas.** Mutações devem
  invalidar por tag, não fazer cache.
- **Circuit breaker antes de retentativas.** Um `RetryManager` configurado
  com `circuitBreaker` verifica o disjuntor antes de cada tentativa,
  para que um disjuntor aberto impeça o loop de retentativas de sobrecarregar um
  backend inativo.
- **Defina `timeout` explicitamente.** O `HttpClient` usa `30_000` ms como padrão de
  `timeout` e rejeita com um `Error` simples
  (`code: 'TIMEOUT'`) ou `HttpRefusalError` em recusas de transporte
  (`WebSocketClient` e `HttpRemotePeer` reconstroem
  `TitanError` / `TimeoutError`); ajuste os timeouts por endpoint para ter
  uma UX previsível no cliente.
- **Reconexão limitada.** `maxReconnectAttempts` evita que abas
  continuem tentando se conectar para sempre após uma interrupção permanente.

## Antipadrões {#anti-patterns}

- **Armazenar tokens em cookies + localStorage.** Escolha um. Contextos cross-site
  funcionam melhor com cookies HttpOnly; aplicações same-site
  funcionam melhor com localStorage + `AuthenticationClient`.
- **Novo cliente por chamada.** Anula o cache, quebra a reconexão WS e
  desperdiça conexões.
- **Capturar `Error` de forma genérica.** Perder códigos tipados ou status HTTP
  oculta falhas acionáveis; verifique `instanceof TitanError`
  (e `errorStatus(e)` / `HttpRefusalError` ao chamar o
  `HttpClient` diretamente).
- **Empilhar a opção `retry` do `HttpClient` com o encadeamento fluente `.retry(...)`.**
  Retentativas duplicadas amplificam a carga de falhas; escolha uma única
  camada.
- **`maxReconnectAttempts: Infinity`.** Um servidor realmente inativo
  manterá conexões abertas de todas as abas para sempre.

## Veja também {#see-also}

- [netron-react](./react.md) — hooks React construídos sobre este cliente
- [Titan / Netron](../../titan/netron.md) — lado do servidor
- [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx) — erros tipados
- [Prism](../prism/index.md) — componentes de UI que combinam com este cliente
