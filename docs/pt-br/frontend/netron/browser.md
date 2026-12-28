---
sidebar_position: 3
id: "pt-br/frontend/netron/browser"
slug: "/pt-br/docs/frontend/netron/browser"
title: "Cliente para navegador netron-browser"
description: "Cliente RPC Netron otimizado para navegador — HTTP / WebSocket / multi-backend."
locale: "pt-br"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` é o **cliente RPC para navegador
agnóstico de framework** para serviços Titan. Transporte duplo
(HTTP + WebSocket), proxies de serviço com segurança de tipos, um pipeline de
middleware (autenticação / logging / medição de tempo / transformação de erros / CSRF), uma
interface HTTP fluente opcional para cache / novas tentativas / circuit
breaking, um `AuthenticationClient` com sincronização entre abas e um
pool multi-backend quando você se comunica com mais de um servidor Netron.

> **Funciona com qualquer frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderers do Electron —
> em qualquer lugar onde você possa usar `import` em um módulo ES. Não é vinculado ao React.
> Para hooks / providers / integração de cache específicos do React, consulte
> [netron-react](./react.md) — uma camada **opcional** sobre
> este pacote.
>
> O **lado do servidor** fica dentro do Titan em
> `@omnitron-dev/titan/netron` (com todos os quatro transportes). Pareie
> este cliente com esse servidor.

Verificado em `packages/netron-browser/src/`.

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

> Cache, novas tentativas mais avançadas e circuit breaking **não** ficam no
> pipeline de invocação — eles vivem na [interface HTTP
> fluente](#fluent-http-interface--caching-retry-circuit-breaking) opcional
> acessada via `peer.queryFluentInterface(...)`.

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

`createClient` seleciona HTTP por padrão. Escolha `'websocket'` para um listener
Netron binário. Forneça uma URL base absoluta em ambos os casos.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

O cliente HTTP direto só tenta novamente uma falha de rede quando o cliente habilita
novas tentativas e a chamada declara `idempotent: true`. Cancelamento e expiração de prazo
(deadline) encerram a invocação. Uma reconexão WebSocket abre uma nova conexão;
chamadas ainda pendentes no socket fechado são rejeitadas.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulte [Transportes](./transports.md) para o formato de transmissão (wire format), handshake, eventos
de reconexão e políticas de novas tentativas. Para cache por leitura e deduplicação, consulte a
[interface HTTP fluente](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxies de serviço — RPC tipado {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

O proxy é um `Proxy` que resolve qualquer acesso a propriedade em uma
chamada RPC contra o serviço nomeado. Nenhuma geração de código é necessária —
seu `.d.ts` compartilhado é suficiente.

Para evitar repetir nomes de serviço em string e genéricos entre servidor e cliente,
passe um `ServiceDescriptor.of<T>(name, version?)` compartilhado de
`@omnitron-dev/netron-protocol` diretamente para `client.service(desc)` ou
`client.invoke(desc, method, args)`:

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
// desc.methods, desc.subscriptions, desc.types, ...
```

Útil para construir UIs genéricas que inspecionam um serviço em
tempo de execução.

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

Cada middleware possui uma `priority` — valores menores executam primeiro dentro do seu
estágio.

### Middlewares integrados {#built-in-middleware}

Todos os middlewares integrados são **funções fábrica** (`create*`):

| Middleware | Estágio | Finalidade |
| ---------- | ------- | ---------- |
| `createAuthMiddleware` | pre | Anexar `Authorization: Bearer ...` a partir de um provedor de token |
| `createLoggingMiddleware` | pre + post + error | Logging estruturado de requisição/resposta |
| `createTimingMiddleware` | pre + post | Métricas de duração por chamada |
| `createErrorTransformMiddleware` | error | Normalizar erros de transporte em um formato consistente |
| `createCsrfMiddleware` | pre | Anexar o cabeçalho CSRF double-submit (modo cookie) |

> **Não** existe middleware de novas tentativas, cache ou circuit-breaker.
> Novas tentativas são uma opção do `HttpClient`; cache e circuit breaking
> vivem na [interface HTTP
> fluente](#fluent-http-interface--caching-retry-circuit-breaking).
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

Consulte [Middleware](./middleware.md) para o formato completo do contexto,
estágios e regras de registro.

## Interface HTTP fluente — cache, novas tentativas, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Para chamadas com transporte HTTP, você pode optar por uma **interface fluente**
que adiciona cache por chamada, novas tentativas, deduplicação, timeout e
mais — sem tocar no pipeline de middleware. Ela é acessada
através de `queryFluentInterface<T>(...)` do peer HTTP (apenas transporte
HTTP; não disponível via WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Cada método encadeável (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
retorna um proxy configurável; acesse o método através de `.api`
(ou chame-o diretamente no proxy) para executar. A configuração
se aplica a essa única chamada.

> As primitivas fluentes (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) são reexportadas da raiz do pacote
> e compartilhadas com `@omnitron-dev/netron-http-core`.

### Cache {#caching}

O cache é fornecido pelo `HttpCacheManager` da interface fluente,
e não por um middleware. Configure-o por chamada com `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Um `HttpCacheManager` compartilhado pode ser anexado ao peer para que toda
interface fluente que ele criar use o mesmo cache + estatísticas — e para que
você possa invalidar por **tag** (a forma em array de `invalidate()`
corresponde a tags, não a chaves):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Observação:** As opções `http.caching` / `http.cacheTTL` de `createClient`
> estão atualmente inativas — o `HttpClient` básico não faz
> cache. Use a interface fluente (ou o cache de queries do netron-react —
> consulte [Cache](./caching.md)) para cache de respostas.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) é um
utilitário de cache limitado de uso geral — não um middleware de cache
de requisições.

### Novas tentativas e circuit breaking {#retry--circuit-breaking}

O `.retry(...)` fluente recebe um `RetryOptions`:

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
  .api.findById('u_42');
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

Quando o circuit breaker está aberto, as chamadas falham rapidamente com um `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, mensagem
`"Circuit breaker is open"`) até que o cooldown expire; após
o cooldown, uma sonda (probe) é executada e o sucesso fecha o circuit breaker. Não existe
classe `CircuitOpenError` — verifique `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticação {#authentication}

A classe real é **`AuthenticationClient`** (de
`@omnitron-dev/netron-browser`) — não existe `AuthManager`.
Instancie uma, anexe-a ao cliente de transporte e controle-a
com `setAuth()` / `clearAuth()` / `logout()`:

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

- **Armazenamento de tokens** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (padrão) / `NoopTokenStorage` (modo
  cookie).
- **Renovação automática** — agenda uma renovação antes da expiração via
  `refreshConfig`; `refreshToken()` agrupa (coalesces) chamadas concorrentes.
- **Sincronização entre abas** — login / logout em uma aba se propaga
  para todas as abas abertas (via evento `storage`).
- **Timeout de inatividade** — executa `clearAuth()` automaticamente após N ms sem
  atividade (`inactivityConfig`).
- **Eventos** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Leia o token atual com `auth.getToken()` (síncrono,
`string | undefined`) e verifique o status com
`auth.isAuthenticated()`. Para a referência completa — backends de armazenamento,
transportes de token, modo cookie — consulte
[Autenticação](./auth.md).

## Cliente multi-backend {#multi-backend-client}

Quando a aplicação se comunica com múltiplos servidores Netron — por exemplo, um para
identidade, um para mídia e um para analytics — envolva cada um em um
`BackendClient` e agrupe-os em um pool:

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
cobre qualquer caso mais complexo. Uma chamada que não corresponda a nenhuma regra vai para
`defaultBackend` em vez de lançar um erro.

### Verificações de saúde {#health-checks}

`enableHealthChecks` (desativado por padrão) e `healthCheckInterval`
(30s) fazem o pool consultar periodicamente seus backends. Nada redireciona
automaticamente para longe de um backend não saudável — não há mapa de failover nem
política `onUnhealthy`; uma chamada para um backend fora do ar falha como
qualquer outra chamada.

→ [Multi-backend](./multi-backend.md) para roteamento, autenticação por backend
e o provider React.

## Erros {#errors}

Subclasses de `TitanError` do lado do servidor chegam como a mesma classe no
cliente — o formato de transmissão preserva o nome do construtor e o
`code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Consulte [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx)
para a referência completa de códigos.

## Subcaminhos {#subpaths}

| Subcaminho | Conteúdo |
| ---------- | -------- |
| `@omnitron-dev/netron-browser` | Tudo, incluindo `AuthenticationClient` e os auxiliares de armazenamento de token + transporte |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Apenas `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Apenas `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Todos os middlewares integrados |
| `@omnitron-dev/netron-browser/packet` | Auxiliares de formato de transmissão (raramente usados diretamente) |
| `@omnitron-dev/netron-browser/errors` | Espelho da hierarquia `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Análise de URL, normalização de cabeçalhos, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Todos os tipos públicos |

Não existem os subcaminhos `/core`, `/core-tasks`, `/transport` ou `/routing` — essas
linhas descreviam uma organização que o pacote não possui, e qualquer importação seguindo
algum deles falha na resolução. O que eles nomeavam está na raiz ou em `/client`.
Da mesma forma, `AuthenticationClient` está na raiz, não em um subcaminho `/auth`.

## Características de desempenho {#performance-characteristics}

| Operação | Custo |
| -------- | ----- |
| RPC HTTP em LAN | 0.5–2 ms |
| RPC WebSocket após conexão | 0.1–0.5 ms |
| Reconexão WS a frio | 100 ms – 1 s (depende do backoff) |
| Chamada em cache (acerto LRU) | ~0.01 ms (sem rede) |
| Sobrecarga de middleware por chamada | ~0.05 ms por middleware registrado |
| Acesso ao proxy | ~0.01 ms por leitura de propriedade |

Bundle: ~20–30 kB compactado com gzip para a importação da raiz. Importações de subcaminhos
podem enviar apenas o transporte que você usa (somente HTTP: ~12 kB).

## Exemplos {#examples}

O pacote fornece exemplos executáveis em
`packages/netron-browser/examples/` cobrindo:

- Uso básico de HTTP
- Assinaturas WebSocket
- Fluxo de autenticação
- Roteamento multi-backend
- Middleware personalizado

## Boas práticas {#best-practices}

- **Use proxies de serviço, não `invoke` bruto.** Os tipos fluem automaticamente;
  refatorações permanecem seguras.
- **Um cliente por backend.** Não recrie a cada renderização —
  trate o cliente como um singleton de longa duração.
- **Configure `AuthenticationClient` uma única vez.** A sincronização entre abas exige uma
  única instância para compartilhar estado via evento `storage`.
- **Faça cache de leituras idempotentes, não de escritas.** Mutações devem
  invalidar por tag, não armazenar em cache.
- **Circuit breaker antes de novas tentativas.** Um `RetryManager` configurado
  com `circuitBreaker` verifica o circuit breaker antes de cada tentativa,
  para que um disjuntor aberto impeça o loop de novas tentativas de sobrecarregar um
  backend fora do ar.
- **Defina `timeout`** explicitamente. Os padrões do fetch do navegador são
  praticamente sem timeout; exponha como `TimeoutError` para uma UX de cliente
  limpa.
- **Reconexão limitada.** `maxReconnectAttempts` evita que abas
  continuem tentando conectar para sempre após uma interrupção permanente.

## Antipadrões {#anti-patterns}

- **Armazenar tokens em cookies + localStorage.** Escolha um. Contextos
  cross-site funcionam melhor com cookies HttpOnly; aplicações same-site
  funcionam melhor com localStorage + `AuthenticationClient`.
- **Novo cliente por chamada.** Anula o cache, quebra a reconexão WS e
  desperdiça conexões.
- **Capturar `Error` genericamente.** Você perde o `code` tipado;
  sempre verifique `instanceof TitanError`.
- **Empilhar a opção `retry` do `HttpClient` com `.retry(...)`
  fluente.** Novas tentativas duplas amplificam a carga em falhas; escolha apenas uma
  camada.
- **`maxReconnectAttempts: Infinity`.** Um servidor realmente fora do ar
  manterá conexões abertas de todas as abas para sempre.

## Veja também {#see-also}

- [netron-react](./react.md) — hooks React construídos sobre este cliente
- [Titan / Netron](../../titan/netron.md) — lado do servidor
- [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx) — erros tipados
- [Prism](../prism/index.md) — componentes de UI que funcionam em conjunto com este cliente
