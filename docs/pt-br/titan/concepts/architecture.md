---
sidebar_position: 2
id: "pt-br/titan/concepts/architecture"
slug: "/pt-br/docs/titan/concepts/architecture"
title: "Arquitetura"
description: "Subsistemas, fronteiras e responsabilidades em tempo de execução."
locale: "pt-br"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Arquitetura {#architecture}

O Titan é um orquestrador construído sobre nove subsistemas especializados. Cada subsistema tem uma única responsabilidade, um único ponto de entrada e um contrato tipado com os demais. Compreender essas fronteiras torna o framework significativamente mais fácil de raciocinar.

## Os nove subsistemas {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Cada bloco no diagrama representa um tipo real com uma interface pública documentada. Nenhum deles conhece os outros diretamente, exceto por meio dos contratos declarados em `src/types/`.

## Responsabilidades dos subsistemas {#subsystem-responsibilities}

### Inicialização (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

A camada de inicialização (bootstrap) é o ponto de entrada único. Ela faz apenas três coisas e nada mais:

1. Constrói o **Container** (veja DI abaixo).
2. Resolve e instancia o **Registro de Módulos** (veja Módulos abaixo).
3. Transfere o controle para a máquina de estados do **Ciclo de Vida**.

Após a conclusão da inicialização, o objeto `Application` atua como uma fachada — ele mantém referências aos outros subsistemas e expõe seus recursos por meio de uma superfície pública enxuta (`use`, `resolve`, `on`, `emit`, `config`).

→ Referência: [Inicialização da Aplicação](../application/bootstrap.md)

### Máquina de estados do ciclo de vida {#lifecycle-state-machine}

Conduz as transições entre estados (`created → starting → started → stopping → stopped`) e dispara hooks em **ordem de dependência** a cada transição. Gerencia timeouts, regras de paralelismo e a garantia de saída forçada (hard exit).

Estados. A propriedade pública `app.state` informa o enum **`ApplicationState`** — seis valores que formam o eixo principal pelo qual o kernel transita:

| `ApplicationState` | Significado                                                                |
| ------------------ | -------------------------------------------------------------------------- |
| `created`          | Container construído, nenhum hook disparado ainda                          |
| `starting`         | Sequência de inicialização em execução (hooks `onStart` + início de módulos) |
| `started`          | Inicialização concluída; superfícies de serviço estão ativas               |
| `stopping`         | Sequência de encerramento em execução (ordem reversa de dependência)       |
| `stopped`          | Encerramento concluído                                                     |
| `failed`           | Uma fase lançou erro; a aplicação está em estado corrompido                |

Um enum separado e mais granular, **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`), é exposto por meio de `getProcessMetrics().state` para fins de diagnóstico. Evite confundir os dois enums: `app.state` corresponde a `ApplicationState`.

→ Referência: [Ciclo de Vida](../application/lifecycle.md), [Encerramento](../application/shutdown.md)

### Barramento de eventos {#event-bus}

Transmite eventos do framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, etc.) para assinantes registrados via `app.on(event, handler)`. Os nomes dos eventos vêm do enum `ApplicationEvent`; consulte [Eventos da Aplicação](../application/events.md) para ver a lista completa e o payload que cada um carrega.

→ Referência: [Eventos da Aplicação](../application/events.md)

### Registro de módulos {#module-registry}

Conhece cada módulo carregado na aplicação. Calcula o grafo de dependências entre módulos. Detecta importações circulares. Conduz a inicialização ordenada.

Um módulo é um descritor estático ou dinâmico:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Referência: [Módulos](../modules-system/defining-modules.md), [Módulos Dinâmicos](../modules-system/dynamic-modules.md)

### Repositório de configuração {#config-store}

Uma fonte de configuração tipada, em camadas e com recarregamento dinâmico (hot-reload). Múltiplas fontes são mescladas com semântica de deep-merge; a última fonte prevalece para cada chave. Validadores são aplicados por fonte ou globalmente.

→ Referência: [Configuração](../configuration/overview.md)

### Agregador de integridade {#health-aggregator}

Agrega sondas de integridade (health probes) de indicadores registrados (banco de dados, redis, espaço em disco, personalizados). Expõe um único `IHealthStatus` (`healthy | degraded | unhealthy`) além de detalhes por indicador. Usado por `/healthz`, balanceadores de carga e pelo orquestrador do Omnitron.

→ Referência: [Integridade](../application/health.md)

### Coordenador de encerramento {#shutdown-coordinator}

Encerramento gracioso em fases. As tarefas declaram uma prioridade, um timeout e uma flag de criticidade; a prioridade é agrupada em uma de três fases (`pre-stop → stop-runtime → dispose`). O coordenador executa cada fase até a conclusão (ou timeout) e então avança para a próxima. Saída forçada após a última fase.

→ Referência: [Encerramento](../application/shutdown.md)

### Host de processo {#process-host}

Vincula sinais do sistema operacional (`SIGTERM`, `SIGINT`, `SIGHUP`), configura handlers para exceções não capturadas e rejeições não tratadas, e expõe métricas de tempo de execução (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Desative com `disableGracefulShutdown: true` se você incorporar o Titan em um processo maior.

### Expositor de serviços {#service-exposer}

A ponte entre o container de DI e o Netron. Quando um provedor marcado com `@Service` é resolvido, o Expositor de Serviços o registra no `LocalPeer` do Netron em execução para que seus métodos `@Public` possam ser chamados pela rede.

→ Referência: [Serviços Netron](../netron/services.md)

## As duas camadas de RPC {#the-two-rpc-layers}

O Netron possui duas camadas de middleware que são fáceis de confundir:

- **Middleware de DI** — envolve a **resolução no container**. Executa em tempo de construção. Usado para preocupações transversais do grafo de objetos (registro de instâncias em log, novas tentativas em falhas de construção, cache de instâncias resolvidas).
- **Middleware de RPC** — envolve **chamadas do Netron**. Executa por chamada. Usado para preocupações transversais de rede (autenticação, limitação de taxa, rastreamento, ajustes de serialização).

Elas são independentes. Uma aplicação típica usa nenhuma delas, apenas uma ou ambas, dependendo do que precisa.

→ Referência: [Middleware de DI](../di/middleware.md), [Middleware de RPC](../netron/middleware.md)

## Onde fica cada funcionalidade {#what-lives-where}

| Responsabilidade                      | Subcaminho                                     |
| ------------------------------------- | ---------------------------------------------- |
| Aplicação + ciclo de vida             | `@omnitron-dev/titan/application`              |
| Interfaces de ciclo de vida           | `@omnitron-dev/titan/lifecycle`                |
| Container de DI (Nexus)               | `@omnitron-dev/titan/nexus`                    |
| Decoradores                           | `@omnitron-dev/titan/decorators`               |
| Validação                             | `@omnitron-dev/titan/validation`               |
| Erros                                 | `@omnitron-dev/titan/errors`                   |
| Netron RPC                            | `@omnitron-dev/titan/netron`                   |
| Transportes (subcaminhos em netron)   | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autenticação (subcaminho em netron)   | `…/netron/auth`                                |
| Multi-backend                         | `…/netron/multi-backend`                       |
| Módulo de configuração                | `@omnitron-dev/titan/module/config`            |
| Módulo de logger                      | `@omnitron-dev/titan/module/logger`            |
| Rastreamento (tracing)                | `@omnitron-dev/titan/tracing`                  |
| Utilitários de resiliência            | `@omnitron-dev/titan/utils`                    |

Esses subcaminhos são estáveis. A raiz (sem subcaminho) reexporta uma superfície deliberadamente pequena — os decoradores de DI, `Application`, `startApp`/`createApp`, os tokens — e **não** o restante. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` e `@Cache` estão entre os dezoito decoradores disponíveis apenas em `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` vêm de `@omnitron-dev/titan/application`. Recorra primeiro ao subcaminho: é onde o símbolo realmente reside, e isso mantém o bundle mais enxuto.

## Fronteiras entre subsistemas {#boundaries-between-subsystems}

As fronteiras não são apenas diagramas arquiteturais — são regras concretas que o framework impõe:

- **O kernel da Aplicação nunca detém estado de negócio.** Ele detém metadados sobre módulos, provedores e ciclo de vida. O estado de negócio vive nos seus serviços, pertencentes ao container.
- **O container nunca conhece o Netron.** Serviços que por acaso são marcados com `@Service` também são registrados no Netron, mas o container os trata como provedores comuns.
- **O Netron nunca conhece sua lógica de negócio.** Ele despacha chamadas para métodos. Os métodos são escritos em TypeScript puro; eles não têm ciência de que estão sendo chamados pela rede.
- **Módulos nunca chamam uns aos outros diretamente.** Módulos importam e exportam *provedores*. Provedores são o que é injetado. Uma instância de módulo é um descritor passivo, não um objeto endereçável.

Essas fronteiras são o motivo pelo qual o Titan é fácil de testar: você pode substituir qualquer subsistema isoladamente. Você pode simular (mock) o container. Você pode inicializar sem o Netron. Você pode vincular um transporte simulado para testes ponta a ponta sem sockets.
