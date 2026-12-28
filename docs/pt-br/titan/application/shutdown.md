---
sidebar_position: 3
id: "pt-br/titan/application/shutdown"
slug: "/pt-br/docs/titan/application/shutdown"
title: "Encerramento gracioso"
description: "Encerramento em fases com garantias de saída forçada."
locale: "pt-br"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Encerramento gracioso {#graceful-shutdown}

Sistemas em produção precisam ser encerrados de forma limpa sob três condições:

1. O orquestrador envia `SIGTERM` (implantação, redução de escala, reinicialização).
2. O operador pressionou Ctrl-C (`SIGINT`).
3. O supervisor de processos sinaliza recarga (`SIGHUP`).

O Titan lida com todas as três condições com um coordenador de encerramento em fases que garante uma saída forçada dentro de `gracefulShutdownTimeout`, independentemente do trabalho em andamento.

## Encerramento orientado a hooks {#hook-driven-shutdown}

Para a maioria dos provedores, você não registra tarefas de encerramento diretamente — você implementa `OnStop` e/ou `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

O coordenador de encerramento executa `onStop` na ordem inversa de dependência, depois `onDestroy` na mesma ordem e, por fim, emite uma garantia final de saída forçada.

## Acionando o encerramento {#triggering-shutdown}

| Origem                     | Efeito                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; reason = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Parada padrão do orquestrador; reason = `SIGTERM`           |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Recarga; reason = `SIGHUP`                                  |
| Exceção não capturada      | reason = `UncaughtException`                                |
| Rejeição não tratada       | reason = `UnhandledRejection`                               |

Motivos (do enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opções de `app.stop()` {#appstop-options}

`IShutdownOptions` é `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Uma chamada direta a `app.stop()` sempre informa `ShutdownReason.Manual` aos manipuladores de tarefas de encerramento e ao evento `ShutdownComplete`. As variantes de motivo (`SIGTERM`, `Maintenance`, …) vêm do caminho de sinal ou programático que chama a entrada interna `shutdown(reason)`, e não de um campo `reason` em `stop()`.

Ao chamar `app.stop({ timeout })` diretamente com um `timeout` positivo finito e `force` não definido ou `false`, o Titan calcula um único prazo monotônico (`performance.now() + timeout`) e compartilha esse orçamento restante entre todas as fases de parada graciosa: drenagem de entrada do Netron, hooks de parada em ordem inversa (limitados a `Math.min(remaining, hook.timeout)`), tarefas de encerramento do usuário, desmontagem de instâncias de DI, `onStop` e `onDestroy` de módulos, parada de transporte do Netron, manipuladores de limpeza e o turno final de descarga (flush) do logger. O bloqueio síncrono do event loop que esgota o prazo é detectado assim que o controle retorna; erros de prazo durante o descarte do contêiner, desmontagem de módulos, parada do Netron ou limpeza escapam em vez de serem suprimidos, e manipuladores de limpeza posteriores não são iniciados. Passar `force: true` mantém os tempos limite por etapa no modelo de melhor esforço. O encerramento orientado por sinal continua usando `gracefulShutdownTimeout` (padrão `30_000` ms).

## Drenagem de trabalho do Netron {#draining-netron-work}

Antes da desmontagem dos provedores, a porta de entrada recusa novas chamadas, leituras/escritas de propriedades e tarefas do Netron com `SHUTTING_DOWN`. O trabalho já admitido permanece contabilizado até que seu resultado ou erro tenha sido gravado no transporte. A drenagem tem um prazo; ela não pode prometer a conclusão de uma operação que ultrapasse o encerramento.

Se uma conexão desaparecer antes, os chamadores pendentes recebem `TransportLostError` com o ID do pacote em vez de aguardarem o tempo limite da requisição. Uma resposta perdida não revela se uma mutação foi confirmada. O Netron não a reproduz automaticamente. Faça a reconciliação pelo ID da operação ou pelo estado e só tente novamente sob um contrato de idempotência definido pela aplicação.

Parar o Netron também cancela handshakes inacabados e temporizadores de reconexão. Fluxos de longa duração e assinaturas de eventos pertencem à sua conexão original e precisam ser reabertos explicitamente; use um diário durável ou uma outbox quando as mensagens precisarem sobreviver àquela conexão.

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

`ShutdownPriority` é um enum numérico (menor = executa primeiro): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Conclusão e prazos {#completion-and-deadlines}

Um manipulador de encerramento que rejeita já terminou. Se ele não for crítico, o Titan registra sua falha e continua a limpeza. Um manipulador cujo prazo expira ainda pode estar gravando ou usando dependências. Esse resultado configura um encerramento incompleto, mesmo quando `critical` é `false`: tarefas subsequentes e fases de descarte não são iniciadas, e o encerramento é rejeitado com `LifecycleTimeoutError`. Um controlador autônomo encerra com um código diferente de zero. Fases com falha não emitem `phase-finish`.

Tarefas paralelas já admitidas são aguardadas (joined) dentro do orçamento da fase. Tarefas sequenciais recebem o orçamento restante da fase diretamente (limitado por qualquer tempo limite de tarefa menor) usando temporização monotônica com `performance.now()`; se o orçamento da fase expirar antes do início de uma tarefa sequencial, o `LifecycleController` emite `phase-timeout` sem um `taskName` e lança `LifecycleTimeoutError`, e o bloqueio síncrono além do limite de uma tarefa é relatado da mesma forma na conclusão. Falhas críticas preservam suas causas; múltiplas falhas são agregadas. A aplicação usa o mesmo resultado do controlador, sem um segundo temporizador nem inferência a partir de eventos de telemetria. Os chamadores recebem o mesmo contrato de conclusão quer usem o controlador autônomo ou as tarefas de encerramento de `Application`.

Um prazo não pode encerrar JavaScript arbitrário nem desfazer uma gravação remota. Hosts incorporados devem tratar o encerramento incompleto como uma falha e evitar reutilizar ou descartar recursos que trabalhos inacabados ainda possam acessar. A política explícita de parada forçada é separada da conclusão graciosa. Não tente novamente um efeito de negócio que expirou por tempo limite sem evidência do receptor ou um contrato de idempotência.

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

Use `setExitOverride(fn)` nos testes para que o `LifecycleController` informe seu código de saída em vez de encerrar o processo do executor de testes.

## A garantia de saída forçada {#the-hard-exit-guarantee}

O coordenador executa um temporizador watchdog para todo o encerramento:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se o temporizador disparar antes da conclusão do encerramento, o processo é encerrado com um código diferente de zero. Um manipulador com mau comportamento não consegue manter o processo vivo indefinidamente.

> **Por que isso importa.** Um único `await db.disconnect()` que trava porque a conexão está meio fechada pode causar um deadlock em todo o processo. Em produção, isso significa que o loop de reinicialização do orquestrador trava; a implantação fica presa; o plantonista é acionado. A saída forçada é estritamente melhor: uma saída forçada é recuperável, um travamento indefinido não é.

## Desabilitando a vinculação automática {#disabling-auto-binding}

Se você incorporar o Titan dentro de um processo Node.js maior (suíte de testes, outro framework, um renderizador do Electron), defina `disableGracefulShutdown: true`. O Titan não vinculará manipuladores de sinais; você mesmo chama `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilidade {#observability}

O coordenador de encerramento emite estes eventos por meio do barramento de eventos da `Application`:

| Evento                                  | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

A temporização por fase flui por meio de `ApplicationEvent.LifecyclePhaseEvent` (um `LifecyclePhaseEvent` com `phase`, `kind` e campos de temporização), que é onde os histogramas de duração pertencem. Inscreva-se em produção para registrar os resultados do encerramento:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antipadrões {#anti-patterns}

- **Trabalho de longa duração fora de `onStop`/`onDestroy`.** Tudo o que precisa ser limpo no encerramento deve ser conectado por meio das interfaces de ciclo de vida, e não iniciado com `setTimeout`.
- **Capturar erros em tarefas de encerramento e continuar.** Uma tarefa com falha deve falhar (e deixar o coordenador prosseguir ou escalar), e não suprimir o erro silenciosamente. O coordenador já isola falhas.
- **Iniciar novo trabalho assíncrono durante o encerramento.** O framework não pode aguardar promises que você não retorna. Se você agendar algo com `setTimeout` durante o encerramento, isso será encerrado na saída forçada.
- **Código síncrono bloqueante longo.** O coordenador só consegue impor tempo limite a trabalho assíncrono. Um loop de CPU síncrono de 30 s não será interrompido.
