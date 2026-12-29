---
sidebar_position: 3
id: "pt-br/titan/application/shutdown"
slug: "/pt-br/docs/titan/application/shutdown"
title: "Encerramento Gracioso"
description: "Encerramento em fases com garantias de saída forçada."
locale: "pt-br"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Encerramento Gracioso {#graceful-shutdown}

Sistemas em produção devem encerrar de forma limpa sob três condições:

1. O orquestrador envia `SIGTERM` (deploy, redução de escala, reinício).
2. O operador pressionou Ctrl-C (`SIGINT`).
3. O supervisor de processos sinaliza recarregamento (`SIGHUP`).

O Titan trata todas as três com um coordenador de encerramento em fases que garante uma saída forçada dentro de `gracefulShutdownTimeout`, independentemente do trabalho em andamento.

## Encerramento orientado a hooks {#hook-driven-shutdown}

Para a maioria dos provedores, você não registra tarefas de encerramento diretamente — implemente `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) nos provedores e `onStop(app)` nas classes `@Module` (ou `app.onStop(...)`) para trabalho de parada no nível do módulo. (A DI do Nexus invoca `onDestroy()` / `dispose()` em provedores `@Injectable()` / `@Service()`, não `onStop()`, e se um provedor definir tanto `dispose()` quanto `onDestroy()`, apenas `dispose()` será executado.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

O coordenador de encerramento drena o trabalho de entrada do Netron, executa os hooks `app.onStop()` e tarefas de encerramento personalizadas, descarta as instâncias de provedores de DI (`onDestroy` / `dispose`) e executa os hooks `onStop` / `onDestroy` dos módulos na ordem inversa de dependência, impondo então uma garantia final de saída forçada.

## Acionamento do encerramento {#triggering-shutdown}

| Origem                     | Efeito                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Parada padrão do orquestrador; motivo = `SIGTERM`           |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarregamento; motivo = `SIGHUP`                           |
| Exceção não capturada      | motivo = `UncaughtException`                                |
| Rejeição não tratada       | motivo = `UnhandledRejection`                               |

Motivos (do enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opções de `app.stop()` {#appstop-options}

`IShutdownOptions` é `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` usa `TITAN_DRAIN_TIMEOUT_MS` como padrão quando definido):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Uma chamada direta a `app.stop()` sempre informa `ShutdownReason.Manual` aos manipuladores de tarefas de encerramento e ao evento `ShutdownComplete`. As variantes de motivo (`SIGTERM`, `Maintenance`, …) vêm do caminho de sinal/programático que chama a entrada interna `shutdown(reason)`, não de um campo `reason` em `stop()`.

Ao chamar `app.stop({ timeout })` diretamente com um `timeout` positivo finito e `force` não definido ou `false`, o Titan calcula um único prazo monotônico (`performance.now() + timeout`) e compartilha esse orçamento restante entre todas as fases de parada graciosa: drenagem de entrada do Netron, hooks de parada em ordem inversa (limitados a `Math.min(remaining, hook.timeout)`), tarefas de encerramento do usuário, desmontagem de instâncias de DI, `onStop` e `onDestroy` dos módulos, parada do transporte Netron, manipuladores de limpeza e o turno final de descarregamento do logger. Bloqueios síncronos do event loop que esgotam o prazo são detectados assim que o controle retorna; erros de prazo durante o descarte do container, desmontagem de módulo, parada do Netron ou limpeza escapam em vez de serem suprimidos, e manipuladores de limpeza posteriores não são iniciados. Passar `force: true` mantém os timeouts de melhor esforço por etapa. O encerramento orientado por sinal continua usando `gracefulShutdownTimeout` (padrão `30_000` ms).

## Drenando trabalho do Netron {#draining-netron-work}

Antes da desmontagem dos provedores, o portão de entrada recusa novas chamadas, leituras/escritas de propriedades e tarefas do Netron com `SHUTTING_DOWN`. O trabalho já admitido permanece contabilizado até que seu resultado ou erro seja gravado no transporte. A drenagem tem um prazo; ela não pode prometer a conclusão de uma operação que sobreviva ao encerramento.

Se uma conexão desaparecer antes, os chamadores pendentes recebem `TransportLostError` com o ID do pacote em vez de aguardar o timeout da requisição. Uma resposta perdida não revela se uma mutação foi confirmada. O Netron não a reproduz automaticamente. Reconcilie pelo ID da operação ou pelo estado e tente novamente apenas sob um contrato de idempotência definido pela aplicação.

Parar o Netron também cancela handshakes inacabados e temporizadores de reconexão. Streams de longa duração e assinaturas de eventos pertencem à sua conexão original e devem ser reabertos explicitamente; use um journal durável ou outbox quando as mensagens precisarem sobreviver a essa conexão.

## Tarefas de encerramento personalizadas {#custom-shutdown-tasks}

Para tarefas que não pertencem a nenhum provedor específico, registre-as diretamente na aplicação:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` é um enum numérico (menor = executa primeiro):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Conclusão e prazos {#completion-and-deadlines}

Um manipulador de encerramento que rejeita foi concluído. Se não for crítico, o Titan registra sua falha e continua a limpeza. Um manipulador cujo prazo expira ainda pode estar gravando ou usando dependências. Esse resultado é um encerramento incompleto, mesmo quando `critical` é `false`: tarefas subsequentes e fases de descarte não são iniciadas, e o encerramento rejeita com `LifecycleTimeoutError`. Um controlador autônomo sai com um código diferente de zero. Fases com falha não emitem `phase-finish`.

Tarefas paralelas já admitidas são aguardadas em conjunto dentro do orçamento da fase. Tarefas sequenciais recebem diretamente o orçamento restante da fase (limitado por qualquer timeout de tarefa mais curto) usando temporização monotônica `performance.now()`; se o orçamento da fase expirar antes do início de uma tarefa sequencial, o `LifecycleController` emite `phase-timeout` sem um `taskName` e lança `LifecycleTimeoutError`, e o bloqueio síncrono além do limite de uma tarefa é igualmente reportado na conclusão. Falhas críticas preservam suas causas; múltiplas falhas são agregadas. A aplicação usa o mesmo resultado do controlador, sem um segundo temporizador ou uma inferência a partir de eventos de telemetria. Os chamadores recebem o mesmo contrato de conclusão quer usem o controlador autônomo ou as tarefas de encerramento da aplicação.

Um prazo não pode encerrar JavaScript arbitrário nem retratar uma gravação remota. Hosts embarcados devem tratar o encerramento incompleto como uma falha e evitar reutilizar ou descartar recursos que trabalhos inacabados ainda possam acessar. A política explícita de parada forçada é separada da conclusão graciosa. Não tente novamente um efeito de negócio que excedeu o prazo sem evidência do receptor ou um contrato de idempotência.

## `LifecycleController` autônomo (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Scripts e processos worker que não inicializam uma `Application` completa do Titan podem usar o mesmo coordenador de encerramento em fases diretamente de `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Use `setExitOverride(fn)` em testes para que o `LifecycleController` informe seu código de saída em vez de encerrar o processo do executor de testes.

## A garantia de saída forçada {#the-hard-exit-guarantee}

O coordenador executa um temporizador watchdog para todo o encerramento:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se o temporizador disparar antes da conclusão do encerramento, o processo é encerrado com um código diferente de zero. Um manipulador com comportamento inadequado não pode manter o processo vivo para sempre.

> **Por que isso importa.** Um único `await db.disconnect()` que trava porque a conexão está meio fechada pode causar deadlock em todo o processo. Em produção, isso significa que o loop de reinício do orquestrador trava; o deploy fica preso; o plantonista é acionado. A saída forçada é estritamente melhor: uma saída forçada é recuperável, um travamento indefinido não é.

## Desabilitando o vínculo automático {#disabling-auto-binding}

Se você incorporar o Titan dentro de um processo Node.js maior (estrutura de testes, outro framework, um renderer do Electron), defina `processHandlers: false` para que o Titan não vincule `SIGTERM` / `SIGINT` / `SIGHUP` nem manipuladores de erro fatal (você mesmo chama `app.stop()`). `disableGracefulShutdown: true` é separado: ele apenas ignora a criação das tarefas de encerramento padrão do Titan (`flushLogs` e `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilidade {#observability}

O coordenador de encerramento emite estes eventos por meio do barramento de eventos da aplicação:

| Evento                                  | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

A temporização por fase flui por `ApplicationEvent.LifecyclePhaseEvent`
(um `LifecyclePhaseEvent` com `phase`, `kind` e campos de tempo), que é onde os histogramas de duração devem ficar. Inscreva-se em produção para registrar os resultados do encerramento:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Antipadrões {#anti-patterns}

- **Trabalho de longa duração fora de `onStop`/`onDestroy`.** Tudo o que precisar ser limpo no encerramento deve ser conectado por meio das interfaces de ciclo de vida, e não iniciado com `setTimeout`.
- **Capturar erros em tarefas de encerramento e continuar.** Uma tarefa que falhou deve falhar (e deixar o coordenador prosseguir ou escalar), não suprimir o erro silenciosamente. O coordenador já isola falhas.
- **Gerar novo trabalho assíncrono no encerramento.** O framework não pode aguardar promises que você não retorna. Se você usar `setTimeout` em algo durante o encerramento, isso será encerrado na saída forçada.
- **Código síncrono bloqueante longo.** O coordenador só consegue aplicar timeout em trabalho assíncrono. Um loop de CPU síncrono de 30 s não será interrompido.
