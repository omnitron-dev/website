---
sidebar_position: 1
id: "pt-br/titan/application/index"
slug: "/pt-br/docs/titan/application"
title: "Aplicação"
description: "O kernel da aplicação Titan — o que ele controla, o que expõe e como usá-lo."
locale: "pt-br"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Aplicação {#application}

O objeto `Application` é o kernel de execução. Ele gerencia o contêiner, o ciclo de vida, o registro de módulos e o barramento de eventos. Todo processo Titan possui exatamente um.

## Superfície pública {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Símbolo                 | Finalidade                                               |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | A classe orquestradora                                   |
| `Application.create()`  | Factory estática **assíncrona**; registra os módulos e os módulos principais e retorna uma aplicação configurada (ainda não iniciada) |
| `createApp`             | Chamada síncrona `new Application(options)` — envolve apenas o construtor; **não** registra módulos nem módulos principais (eles são executados de forma tardia em `start()`) |
| `createAndStartApp()`   | Inicialização em uma única chamada: `createApp` + `app.use(...)` por módulo + `app.start()` |
| `startApp`              | `createApp` síncrono + `await app.start()`               |
| `IApplication`          | Interface pública                                        |
| `IApplicationOptions`   | Opções do construtor                                     |
| `ApplicationToken`      | Token de DI para injetar a aplicação em um provedor      |

## A aplicação mínima {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Três coisas acontecem, em ordem:

1. `Application.create` constrói o contêiner, registra `AppModule`
   e resolve `CalculatorService` (escopo singleton, padrão).
2. `app.start()` executa as fases do ciclo de vida para cada provedor.
3. A aplicação está **em execução**. Chamadas para `CalculatorService.add` são
   despachadas por meio do contêiner.

> **A camada de rede não fica no kernel.** O núcleo do Titan não vincula
> transportes HTTP/WebSocket/TCP/Unix por conta própria. Os transportes do Netron são
> conectados por meio de módulos dedicados (ou pela sua própria configuração de provedores
> que instancia `Netron` e registra um transporte). Consulte
> [Netron RPC](../netron.md) para ver os padrões de vinculação de transporte.

## `Application.create` — duas sobrecargas {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` estende `IApplicationOptions` com a conexão de módulos:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Todos os campos são opcionais. O framework escolhe padrões sensatos — uma
chamada sem argumentos retorna uma aplicação utilizável (ainda que vazia).

## Módulos principais {#core-modules}

Quando `disableCoreModules` é `false` (o padrão), o framework
carrega automaticamente três serviços principais:

- `ConfigModule` — configuração tipada com fontes de arquivo/env/objeto/argv.
  Consulte [Configuração](../configuration/overview.md).
- `LoggerModule` — logging estruturado baseado em pino. Consulte
  [Logs](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — uma instância singleton de Netron RPC configurada a partir de
  `config.netron`. Consulte [Netron RPC](../netron.md).

Passe `disableCoreModules: true` se você fornecer suas próprias vinculações de
configuração, logger e Netron.

## A aplicação como participante da DI {#the-application-as-a-di-participant}

A aplicação se registra no contêiner sob
`ApplicationToken`. Injete-a onde você precisar de acesso à sua API
pública:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

A maioria dos serviços não deve depender de `IApplication` diretamente — dependa
do serviço específico de que você precisa (`LoggerService`, `ConfigService`).
Recorra a `ApplicationToken` apenas quando você precisar do próprio kernel
(controle do ciclo de vida, inscrição em eventos, métricas de execução).

## O que o kernel expõe {#what-the-kernel-exposes}

Leia a referência por página de cada capacidade:

| Capacidade              | Página                                                |
| ----------------------- | ----------------------------------------------------- |
| Inicialização           | [Bootstrap](./bootstrap.md)                           |
| Hooks de ciclo de vida  | [Ciclo de vida](./lifecycle.md)                       |
| Encerramento gracioso   | [Encerramento](./shutdown.md)                         |
| Saúde                   | [Saúde](./health.md)                                  |
| Eventos                 | [Eventos](./events.md)                                |

## Convenções {#conventions}

- **Uma Application por processo.** Uma segunda chamada a `Application.create()`
  no mesmo processo é suportada, mas raramente útil — o
  contêiner, o ciclo de vida e o registro do Netron têm escopo de processo.
- **`await` no nível superior.** `Application.create` e `start` são
  assíncronos. Sempre use `await` neles no nível superior.
- **Não capture todos os erros.** Uma falha em `start()` deve encerrar
  o processo com erro. Um supervisor (orquestrador Omnitron, systemd, K8s)
  o reinicia. Capturar o erro e continuar deixa um processo
  parcialmente inicializado em execução — exatamente o estado que o Titan foi projetado para evitar.

→ Referência: [Aplicação Omnitron](../../omnitron/overview.md)
