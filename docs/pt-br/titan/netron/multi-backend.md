---
sidebar_position: 6
id: "pt-br/titan/netron/multi-backend"
slug: "/pt-br/docs/titan/netron/multi-backend"
title: "Múltiplos Backends"
description: "Um cliente, vários servidores — pools, failover e roteamento em nível de método."
locale: "pt-br"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Múltiplos Backends {#multi-backend}

Um `MultiBackendClient` é um cliente Netron que distribui chamadas para vários servidores. Ele expõe a mesma interface que um cliente de backend único; a seleção do backend é interna. Ele é exportado de `@omnitron-dev/titan/netron/multi-backend`, e o formato de suas opções é a interface `MultiBackendClientOptions` em `packages/titan/src/netron/multi-backend/types.ts`.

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
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Use quando você tiver:

- **Réplicas de leitura.** Leituras em round-robin entre réplicas; gravações vão para o primário.
- **Backends fragmentados (sharded).** Roteamento por chave de requisição (ID do usuário, ID do tenant).
- **Destinos de failover.** Backends saudáveis atendem ao tráfego; os não saudáveis saem de rotação e retornam quando as verificações (probes) têm sucesso.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Se a chamada falhar e `failover` estiver ativado (o padrão), o cliente tenta novamente em outro backend (até `maxFailoverAttempts`, padrão 2).

## Estratégias {#strategies}

A estratégia de balanceamento de carga é um `LoadBalancingStrategy` (`LoadBalancingStrategy` em `types.ts`), definido em uma rota (`router.routes[].strategy`) ou como `router.defaultStrategy` (padrão `round-robin`). O roteador faz o despacho com base nela em `ServiceRouter.selectBackend`:

| Estratégia           | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Alterna uniformemente entre os backends (padrão)       |
| `random`             | Escolhe um backend aleatoriamente                      |
| `least-connections`  | Envia para o backend com menos conexões ativas         |
| `weighted`           | Projetada para ponderar por `BackendConfig.weight`, mas **atualmente faz fallback para random** — `selectWeighted` delega para `selectRandom` (`selectWeighted`) porque `weight` não é transportado no status por backend a partir do qual ela seleciona |

Esses quatro são os únicos valores que o tipo e o despacho permitem. Não há estratégia `sticky`, `least-busy` ou `primary`, nem hook `stickyKey`/`sessionAffinity`. A semântica de "primário/fallback" é expressa por meio das listas `backends` versus `fallback` de uma rota (o tratamento de `backends`/`fallback` da rota em `ServiceRouter`), e não por um nome de estratégia.

## Regras de roteamento em nível de serviço {#service-level-routing-rules}

O roteamento faz a correspondência pelo **nome do serviço** (com curingas `*`) — não pelo método. Configure-o em `router.routes`:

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

Uma rota aponta para **ids** de backends. Os ids de `fallback` são tentados quando os `backends` primários estão indisponíveis. Para separar leituras e gravações por método, exponha-os como serviços separados (por exemplo, `orders` e `orders-read`) e faça o roteamento por serviço.

## Monitoramento de saúde {#health-monitoring}

As opções de verificação de saúde (health check) são campos **planos** de nível superior (`MultiBackendClientOptions` em `types.ts`), e não um objeto `health` aninhado:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Não há campo `timeoutMs` por verificação. O roteador filtra qualquer backend cujo `health` seja `'unhealthy'` antes da seleção (em `ServiceRouter`, antes da seleção), de modo que backends não saudáveis saem da rotação; o pool continua verificando-os e eles voltam a entrar assim que `healthyThreshold` sucessos consecutivos forem atingidos.

## Failover {#failover}

`failover` é um **booleano** (padrão `true`), não um objeto de opções, e `maxFailoverAttempts` (padrão 2) limita as novas tentativas:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

O loop de failover (o catch no loop de failover do `MultiBackendClient`) tenta novamente em **qualquer** erro lançado — não há hook classificador `retriableErrors`, portanto o bloco catch não inspeciona o erro antes de tentar novamente. No entanto, ele pulará um candidato cujo circuit breaker esteja aberto (`isCircuitClosed`). Uma única chamada pode desativar completamente o failover por meio de `hints.noFailover` por requisição (`hints.noFailover`).

Para *isolamento* de falhas, configure o **circuit breaker** (`circuitBreaker` em `types.ts`) — esse é o mecanismo real para descartar um backend problemático. Ele rastreia falhas por backend e faz a transição fechado → aberto → semiaberto (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Apenas falhas dentro de `window` contam para `threshold`; falhas mais antigas expiram. Um sucesso no estado semiaberto fecha o circuito e limpa o histórico. Portanto, o disjuntor mede uma *taxa* de falhas — três falhas com um minuto de intervalo em uma janela de 60s nunca coincidem, e o circuito permanece fechado.

## Modelo de conexão {#connection-model}

Não há um pool de conexões com tamanho configurável. O `BackendPool` mantém um `BackendClient` por id de backend (`BackendPool`), e cada `BackendClient` mantém no máximo um transporte — um único `HttpTransportClient` *ou* uma única `WebSocketConnection` (`BackendClient`), escolhido pelo campo `transport` do backend. `pool: { min, max, idleTimeoutMs }` por backend não é uma opção real.

## Observabilidade {#observability}

Acompanhe a latência por chamada e o backend escolhido (o formato exato da métrica fica a critério da sua camada de métricas — exemplo ilustrativo):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Útil para identificar tráfego desbalanceado, backends lentos ou eventos de failover que passaram despercebidos.

## Quando não usar MultiBackend {#when-not-to-use-multibackend}

- **Um único backend.** Conecte um único peer (`netron.connect(url)` → `queryInterface`) — é mais simples.
- **Roteamento entre regiões.** Um cliente em uma região roteando entre regiões adiciona latência de ida e volta (round-trip) que um balanceador de carga regional oculta melhor. Coloque a lógica de múltiplos backends no LB.
- **Sessões com estado (stateful).** Conexões WebSocket mantêm estado de sessão. Um cliente multi-backend pode redirecionar no meio da sessão, o que quebra o estado. Para sessões com estado, fixe a conexão em um backend.

## Antipadrões {#anti-patterns}

- **Rotear todo um serviço muito acessado para um único backend.** Uma rota que fixa um serviço de alto tráfego em um único id de backend abre mão da distribuição de carga. Dê aos serviços movimentados vários backends com `round-robin` / `least-connections`.
- **`unhealthyThreshold` agressivo.** Marcar um backend como não saudável após uma única falha é frágil diante de ruído. Três (o padrão) é uma boa linha de base; aumente para redes muito instáveis.
- **Confiar no failover para mascarar erros de aplicação.** O failover atualmente tenta novamente em qualquer erro, portanto um erro determinístico de aplicação será repetido em todos os backends e ainda assim falhará. Prefira o circuit breaker para falhas de infraestrutura e não conte com o failover para encobrir erros da classe 4xx.
