---
sidebar_position: 2
id: "pt-br/titan/concepts/architecture"
slug: "/pt-br/docs/titan/concepts/architecture"
title: "Arquitetura"
description: "Subsistemas, limites e o que é responsável por quê em tempo de execução."
locale: "pt-br"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Arquitetura {#architecture}

O Titan é um orquestrador sobre nove subsistemas focados. Cada subsistema
tem uma responsabilidade, um ponto de entrada e um contrato tipado com os
demais. Compreender esses limites torna o framework significativamente
mais fácil de entender e raciocinar a respeito.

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

Cada bloco no diagrama é um tipo real com uma interface pública
documentada. Nenhum deles conhece os outros, exceto por meio dos
contratos declarados em `src/types/`.

## Responsabilidades dos subsistemas {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

A camada de bootstrap é o ponto de entrada único. Ela faz três coisas e
nada mais:

1. Constrói o **Container** (veja DI abaixo).
2. Resolve e instancia o **Module Registry** (veja Módulos abaixo).
3. Entrega o controle para a máquina de estados do **Lifecycle**.

Após a conclusão do bootstrap, o objeto `Application` atua como uma fachada — ele
mantém referências aos outros subsistemas e expõe suas capacidades
por meio de uma pequena superfície pública (`use`, `resolve`, `on`, `emit`,
`config`).

→ Referência: [Bootstrap da Aplicação](../application/bootstrap.md)

### Máquina de estados do ciclo de vida {#lifecycle-state-machine}

Conduz as transições entre estados (`created → starting → started →
stopping → stopped`) e dispara hooks em **ordem de dependência** a cada
transição. Gerencia timeouts, regras de paralelismo e a garantia de
encerramento forçado (*hard-exit*).

Estados. A propriedade pública `app.state` informa o enum **`ApplicationState`** —
seis valores que representam o eixo principal pelo qual o kernel transita:

| `ApplicationState` | Significado                                              |
| ------------------ | -------------------------------------------------------- |
| `created`          | Container construído, nenhum hook disparado ainda        |
| `starting`         | Sequência de inicialização em execução (hooks `onStart` + inicialização dos módulos) |
| `started`          | Inicialização concluída; superfícies de serviço estão ativas |
| `stopping`         | Sequência de parada em execução (ordem inversa de dependência) |
| `stopped`          | Parada concluída                                         |
| `failed`           | Uma fase lançou erro; a aplicação está em estado inválido (*poisoned*) |

Um enum separado e mais granular, **`LifecycleState`** (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`), é exposto por meio de
`getProcessMetrics().state` para fins de inspeção e depuração. Evite
misturar os dois conceitos: `app.state` corresponde a `ApplicationState`.

→ Referência: [Ciclo de Vida](../application/lifecycle.md), [Encerramento](../application/shutdown.md)

### Barramento de Eventos {#event-bus}

Transmite eventos do framework (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete`, etc.) para assinantes registrados
via `app.on(event, handler)`. Os nomes dos eventos vêm do enum
`ApplicationEvent`; veja [Eventos da Aplicação](../application/events.md)
para a lista completa e o payload que cada um carrega.

→ Referência: [Eventos da Aplicação](../application/events.md)

### Registro de Módulos {#module-registry}

Conhece todos os módulos carregados na aplicação. Calcula o
grafo de dependências entre módulos. Detecta importações circulares. Conduz
a inicialização ordenada.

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

### Repositório de Configuração {#config-store}

Uma fonte de configuração tipada, em camadas e com recarregamento dinâmico (*hot-reload*). Múltiplas fontes
são mescladas com semântica de *deep-merge*; a última fonte vence por chave.
Validadores são aplicados por fonte ou globalmente.

→ Referência: [Configuração](../configuration/overview.md)

### Agregador de Saúde {#health-aggregator}

Agrega sondas de integridade (*health probes*) de indicadores registrados (banco de dados, redis,
espaço em disco, personalizados). Expõe um único `IHealthStatus` (`healthy |
degraded | unhealthy`) além de detalhes por indicador. Usado por `/healthz`,
balanceadores de carga e pelo orquestrador Omnitron.

→ Referência: [Saúde](../application/health.md)

### Coordenador de Encerramento {#shutdown-coordinator}

Encerramento gracioso em fases. Tarefas declaram uma prioridade, um timeout e uma
flag crítica; a prioridade é agrupada em uma de três fases
(`pre-stop → stop-runtime → dispose`). Se o prazo de qualquer fase ou tarefa expirar,
`LifecycleController` aborta o encerramento imediatamente com `LifecycleTimeoutError`
em vez de prosseguir para as fases seguintes, enquanto o watchdog global garante
um encerramento forçado (*hard exit*).

→ Referência: [Encerramento](../application/shutdown.md)

### Host de Processo {#process-host}

Vincula sinais do sistema operacional (`SIGTERM`, `SIGINT`, `SIGHUP`), configura tratadores de
exceções não capturadas e rejeições não tratadas, e expõe métricas de tempo de execução
(`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Desabilite a vinculação de sinais do SO e de erros fatais
com `processHandlers: false` se você incorporar o Titan em um processo maior ou
ambiente de testes (`disableGracefulShutdown: true` é independente e apenas pula o registro
das tarefas padrão de encerramento).

### Expositor de Serviços {#service-exposer}

A ponte entre o container de DI e o Netron. Quando um provedor marcado com
`@Service` é resolvido, o Expositor de Serviços o registra no
`LocalPeer` do Netron em execução para que seus métodos `@Public` se tornem invocáveis pela
rede.

→ Referência: [Serviços Netron](../netron/services.md)

## As duas camadas de RPC {#the-two-rpc-layers}

O Netron possui duas camadas de middleware que são fáceis de confundir:

- **Middleware de DI** — envolve a **resolução do container**. Executa em
  tempo de construção. Usado para preocupações transversais do grafo de objetos
  (registro de instanciação em log, retentativa em falha de construção, cache
  de instâncias resolvidas).
- **Middleware de RPC** — envolve **chamadas Netron**. Executa por chamada. Usado
  para preocupações transversais de rede (autenticação, limitação de taxa, rastreamento,
  ajustes de serialização).

Elas são independentes. Uma aplicação típica não usa nenhuma, usa uma ou ambas,
dependendo do que precisa.

→ Referência: [Middleware de DI](../di/middleware.md), [Middleware de RPC](../netron/middleware.md)

## Onde cada coisa vive {#what-lives-where}

| Responsabilidade                    | Subpath                                   |
| ----------------------------------- | ----------------------------------------- |
| Aplicação + hooks de ciclo de vida (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Encerramento em fases e controle de trabalho preparado (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Interfaces centrais compartilhadas (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| Container de DI (Nexus)             | `@omnitron-dev/titan/nexus`               |
| Decoradores                         | `@omnitron-dev/titan/decorators`          |
| Validação                           | `@omnitron-dev/titan/validation`          |
| Erros                               | `@omnitron-dev/titan/errors`              |
| Netron RPC                          | `@omnitron-dev/titan/netron`              |
| Transportes (subpaths sob netron)   | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autenticação (subpath sob netron)   | `…/netron/auth`                           |
| Multi-backend                       | `…/netron/multi-backend`                  |
| Módulo Config                       | `@omnitron-dev/titan/module/config`       |
| Módulo Logger                       | `@omnitron-dev/titan/module/logger`       |
| Módulo RLS e guards                 | `@omnitron-dev/titan/module/rls`          |
| Diagnósticos                        | `@omnitron-dev/titan/diagnostics`         |
| Rastreamento (*Tracing*)            | `@omnitron-dev/titan/tracing`             |
| Utilitários de resiliência e runtime | `@omnitron-dev/titan/utils`               |

Esses subpaths são estáveis. A raiz (sem subpath) reexporta uma
superfície deliberadamente pequena — os decoradores de DI, `Application`,
`startApp`/`createApp`, os tokens — e **não** o restante. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` e `@Cache` estão entre os
dezoito decoradores disponíveis apenas em `@omnitron-dev/titan/decorators`;
`OnStart`/`OnStop` vêm de `@omnitron-dev/titan/application`. Prefira
importar pelo subpath primeiro: é onde o símbolo realmente reside, e isso
mantém o bundle mais enxuto.

## Limites entre subsistemas {#boundaries-between-subsystems}

Os limites não são apenas diagramas arquiteturais — são regras concretas
que o framework impõe:

- **O kernel `Application` nunca possui estado de negócio.** Ele possui
  metadados sobre módulos, provedores e ciclo de vida. O estado de negócio
  vive nos seus serviços, gerenciados pelo container.
- **O container nunca conhece o Netron.** Serviços que por acaso são
  marcados com `@Service` também são registrados no Netron, mas o
  container os trata como provedores comuns.
- **O Netron nunca conhece sua lógica de negócio.** Ele despacha chamadas
  para métodos. Os métodos são escritos em TypeScript puro; eles não têm
  ciência de que estão sendo chamados pela rede.
- **Módulos nunca se chamam diretamente.** Módulos importam e
  exportam *provedores*. Provedores são o que é injetado. Uma instância
  de módulo é um descritor passivo, não um objeto endereçável.

Esses limites são o motivo pelo qual o Titan é facilmente testável: você pode substituir qualquer
subsistema isoladamente. Você pode simular o container com mocks. Você pode inicializar
sem o Netron. Você pode vincular um transporte falso para testes ponta a ponta
sem sockets.
