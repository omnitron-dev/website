---
sidebar_position: 6
id: "pt-br/titan/netron/multi-backend"
slug: "/pt-br/docs/titan/netron/multi-backend"
title: "Múltiplos Backends"
description: "Um cliente, vários servidores — pools, failover e roteamento por método."
locale: "pt-br"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Múltiplos Backends {#multi-backend}

Um `MultiBackendClient` é um cliente Netron que distribui chamadas para vários
servidores. Ele expõe a mesma interface de um cliente de backend único; a
seleção do backend é interna. Ele é exportado por
`@omnitron-dev/titan/netron/multi-backend`, e o formato de suas opções é a
interface `MultiBackendClientOptions` em
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Use quando você tiver:

- **Réplicas de leitura.** Leituras em round-robin entre réplicas; gravações vão
  para o primário.
- **Backends fragmentados (sharded).** Roteamento por chave de requisição (ID de usuário, ID de tenant).
- **Alvos de failover.** Backends saudáveis atendem ao tráfego; os não saudáveis
  saem de rotação e retornam quando as verificações (probes) têm sucesso.

## O exemplo mínimo {#the-minimal-example}

Cada backend precisa de um `id` único e de uma `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Os métodos de ciclo de vida e topologia em `MultiBackendClient` incluem `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` e `getBackendStatuses()` (cada `BackendStatus` expõe `draining`
e `inFlight`). O cliente emite os eventos `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` e
`'failover'`.

Por padrão, toda chamada (incluindo chamadas por meio de `client.service<T>()`) faz
**uma tentativa** mesmo quando `failover` é `true`. O failover só ocorre quando
`failover: true` **e** a chamada individual habilita explicitamente com `hints: { idempotent: true }`
(sem `hints.noFailover: true`), até o limite de `maxFailoverAttempts` (padrão 2).

## Estratégias {#strategies}

A estratégia de balanceamento de carga é um `LoadBalancingStrategy` (`LoadBalancingStrategy` em `types.ts`),
definido em uma rota (`router.routes[].strategy`) ou como
`router.defaultStrategy` (padrão `round-robin`). O roteador faz o despacho
com base nela em `ServiceRouter.selectBackend`:

| Estratégia           | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Alterna entre os backends de maneira uniforme (padrão) |
| `random`             | Escolhe um backend aleatoriamente                      |
| `least-connections`  | Envia para o backend com menos conexões ativas         |
| `weighted`           | Seleção aleatória ponderada usando `BackendConfig.weight` (presente em `BackendStatus.weight`; quando não definido, assume `1`; valor explícito `<= 0` drena o tráfego com peso `0`, recorrendo a seleção aleatória uniforme apenas se o peso total for `<= 0`) |

Esses quatro são os únicos valores que o tipo e o despacho permitem. Não
há estratégia `sticky`, `least-busy` ou `primary`, nem gancho
`stickyKey`/`sessionAffinity`. A semântica de "primário/fallback" é
expressa por meio das listas `backends` versus `fallback` de uma rota
(o tratamento de `backends`/`fallback` da rota em `ServiceRouter`), e não por um nome de estratégia.

## Regras de roteamento em nível de serviço {#service-level-routing-rules}

O roteamento faz a correspondência pelo **nome do serviço** (com curingas `*`) — não pelo
método. Configure-o em `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Uma rota aponta para **ids** de backends. Os ids de `fallback` são tentados quando os
`backends` primários estão indisponíveis; esgotar as listas primária e de fallback
de uma rota explícita retorna `null`, em vez de recorrer a `defaultBackends`.
Defina `router.localityAware: true` com `router.clientRegion` e `BackendConfig.region`
por backend para dar preferência a backends locais antes de fazer fallback entre
regiões. Passar apenas `context.backendId` expressa uma **preferência** dentro da
lista de permissão da rota; combine `context.backendId` com `hints: { noFailover: true }`
para exigir estritamente esse backend (falhando antes do despacho se estiver indisponível). Para separar leituras e
gravações por método, exponha-os como serviços distintos (por exemplo, `orders` e
`orders-read`) e faça o roteamento por serviço.

## Monitoramento de saúde {#health-monitoring}

As opções de verificação de saúde são campos **planos** de nível superior (`MultiBackendClientOptions` em `types.ts`),
e não um objeto `health` aninhado:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Não há um campo `timeoutMs` por verificação. O roteador filtra qualquer
backend cujo `health` seja `'unhealthy'` antes da seleção
(em `ServiceRouter`, antes da seleção), de modo que backends não saudáveis saem da
rotação; o pool continua consultando-os e eles voltam a entrar assim que o
`healthyThreshold` de sucessos consecutivos é atingido.

## Failover {#failover}

`failover` é um **booleano** (padrão `true`), não um objeto de opções,
e `maxFailoverAttempts` (padrão 2) limita as novas tentativas extras:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**O failover é opcional (opt-in) por chamada e classificado por erro.** Toda invocação (incluindo
proxies de `client.service<T>()`) faz **uma tentativa por padrão**. O failover
ocorre apenas quando:

1. `failover: true` e `maxFailoverAttempts > 0` estão configurados no cliente.
2. A chamada passa `hints: { idempotent: true }` e **não** define `hints.noFailover: true`.
3. A falha é um `TitanError` passível de nova tentativa (`error.isRetryable()`) com `retryDelayFloorMs(error) === 0` — recusas de autenticação HTTP `401`/`403` e respostas com um atraso `Retry-After` diferente de zero nunca acionam failover, e erros `401`/`403` ou cancelamento pelo chamador (`hints.signal`) não disparam circuit breakers nem incrementam contadores de falha do backend.

Todo o roteamento, ouvintes de failover e tentativas compartilham um único prazo ponta a ponta
limitado por qualquer prazo da invocação pai e por `min(client.timeout, hints.timeout)`
(passe `hints.signal` para cancelamento pelo chamador). Requisições HTTP POST diretas para `/netron/invoke`
impõem `redirect: 'error'`.

### Drenagem e inspeção de falhas {#draining-and-failure-inspection}

Defina `draining: true` em um `BackendConfig` ou chame
`client.setBackendDraining(backendId, true)` para excluir um backend de novos
roteamentos (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` e
chamadas diretas a `BackendClient.invoke`), mantendo as verificações de saúde ativas e permitindo
que chamadas em andamento sejam concluídas (`BackendStatus.draining` e `BackendStatus.inFlight`).
`removeBackend(id)` drena o backend primeiro e limpa o estado do roteador/circuit breaker
de forma síncrona em `backendRemoved`.

Para inspecionar evidências locais de despacho em qualquer chamada com falha, passe o erro para
`getBackendCallFailure(error)` de `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Para *isolamento* de falhas, configure o **circuit breaker** (`circuitBreaker` em `types.ts`)
— esse é o mecanismo real para descartar um backend defeituoso. Ele rastreia
falhas por backend e faz a transição fechado → aberto → semiaberto
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Apenas falhas dentro de `window` contam para `threshold`; falhas mais antigas
expiram. Um sucesso enquanto está semiaberto fecha o circuito e limpa o
histórico. Assim, o disjuntor mede uma *taxa* de falhas — três falhas separadas
por um minuto com uma janela de 60s nunca coincidem, e o circuito permanece
fechado.

## Modelo de conexão {#connection-model}

Não há um pool de conexões com tamanho configurado. O `BackendPool` mantém um
`BackendClient` por id de backend (`BackendPool`), e cada
`BackendClient` mantém no máximo um transporte — um único
`HttpTransportClient` *ou* uma única `WebSocketConnection`
(`BackendClient`), escolhido pelo campo `transport` do backend.
`pool: { min, max, idleTimeoutMs }` por backend não é uma opção real.

## Observabilidade {#observability}

Acompanhe a latência por chamada e o backend escolhido (o formato exato da métrica
fica a critério da sua camada de métricas — ilustrativo):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Útil para identificar tráfego desbalanceado, backends lentos ou
eventos de failover que passaram despercebidos.

## Quando não usar MultiBackend {#when-not-to-use-multibackend}

- **Um único backend.** Conecte um único peer
  (`netron.connect(url)` → `queryInterface`) — é mais simples.
- **Roteamento entre regiões.** Um cliente em uma região roteando entre
  regiões adiciona latência de ida e volta que um balanceador de carga regional
  oculta melhor. Coloque a lógica multi-backend no LB.
- **Sessões com estado (stateful).** Conexões WebSocket carregam estado de sessão.
  Um cliente multi-backend pode redirecionar no meio da sessão, o que quebra
  o estado. Para sessões com estado, fixe em um backend específico.

## Antipadrões {#anti-patterns}

- **Rotear todo um serviço muito acessado para um único backend.** Uma rota que fixa um
  serviço de alto tráfego em um único id de backend abre mão da distribuição de carga. Dê
  a serviços movimentados múltiplos backends com `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` agressivo.** Marcar um backend como não saudável
  após uma única falha é frágil diante de ruído. Três (o padrão) é uma boa
  linha de base; aumente esse valor para redes muito instáveis.
- **Definir `hints.idempotent: true` em gravações com efeitos colaterais.** O failover
  só tenta novamente chamadas marcadas com `idempotent: true` e ignora respostas `401`/`403` e
  `Retry-After`; reserve `idempotent: true` estritamente para leituras ou
  gravações com chave de idempotência, e inspecione `getBackendCallFailure(error)` quando
  `outcome === 'unknown'` antes de tentar uma mutação novamente.
