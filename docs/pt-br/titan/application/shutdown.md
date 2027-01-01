---
sidebar_position: 3
id: "pt-br/titan/application/shutdown"
slug: "/pt-br/docs/titan/application/shutdown"
title: "Encerramento Gracioso"
description: "Encerramento em fases com garantias de saída forçada."
locale: "pt-br"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Encerramento Gracioso {#graceful-shutdown}

Sistemas em produção devem encerrar de forma limpa sob três condições:

1. O orquestrador envia `SIGTERM` (implantação, redução de escala, reinicialização).
2. O operador pressionou Ctrl-C (`SIGINT`).
3. O supervisor de processos sinaliza recarregamento (`SIGHUP`).

O Titan lida com todas as três usando um coordenador de encerramento em fases que
garante uma saída forçada dentro de `gracefulShutdownTimeout`, independentemente
do trabalho em andamento.

## Encerramento orientado a hooks {#hook-driven-shutdown}

Para a maioria dos provedores, você não registra tarefas de encerramento diretamente —
implemente `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) nos
provedores e `onStop(app)` nas classes `@Module` (ou `app.onStop(...)`) para
o trabalho de parada no nível de módulo. (O Nexus DI invoca `onDestroy()` / `dispose()` em
provedores `@Injectable()` / `@Service()`, não `onStop()`, e, se um provedor
definir tanto `dispose()` quanto `onDestroy()`, apenas `dispose()` será executado.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

O coordenador de encerramento drena o trabalho de entrada do Netron, executa os hooks `app.onStop()`
e as tarefas de encerramento personalizadas, descarta as instâncias de provedores de DI (`onDestroy` /
`dispose`) e executa os hooks `onStop` / `onDestroy` dos módulos na ordem inversa de
dependência, aplicando por fim uma garantia de saída forçada.

## Acionamento do encerramento {#triggering-shutdown}

| Origem                     | Efeito                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Parada padrão do orquestrador; motivo = `SIGTERM`           |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarregamento; motivo = `ShutdownReason.Reload` em `Application` (`LifecycleController` autônomo usa `'SIGHUP'`) |
| Exceção não capturada      | motivo = `UncaughtException`                                |
| Rejeição não tratada       | motivo = `UnhandledRejection`                               |

Motivos (do enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opções de `app.stop()` {#appstop-options}

`IShutdownOptions` é `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` usa `TITAN_DRAIN_TIMEOUT_MS` por padrão quando definido):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Uma chamada direta a `app.stop()` sempre informa `ShutdownReason.Manual` aos
manipuladores de tarefas de encerramento e ao evento `ShutdownComplete`. As variantes
de motivo (`SIGTERM`, `Maintenance`, …) vêm do caminho de sinal ou programático
que chama a entrada interna `shutdown(reason)`, e não de um campo
`reason` em `stop()`.

Ao chamar `app.stop({ timeout })` diretamente com um `timeout` positivo finito
e `force` não definido ou `false`, o Titan calcula um único prazo monotônico
(`performance.now() + timeout`) e compartilha esse orçamento restante entre todas as
fases de parada graciosa: dreno de entrada do Netron, hooks de parada em ordem inversa (limitados a
`Math.min(remaining, hook.timeout)`), tarefas de encerramento do usuário, desmontagem de instâncias de DI,
`onStop` e `onDestroy` dos módulos, parada do transporte Netron, manipuladores de limpeza e o
ciclo final de descarga do logger. O bloqueio síncrono do event loop que esgota o
prazo é detectado assim que o controle retorna; erros de prazo durante o
descarte do contêiner, desmontagem de módulos, parada do Netron ou limpeza escapam em vez de
serem suprimidos, e os manipuladores de limpeza subsequentes não são iniciados. Passar `force: true`
mantém timeouts de melhor esforço por etapa. O encerramento acionado por sinal continua usando
`gracefulShutdownTimeout` (padrão `30_000` ms).

## Drenagem do trabalho do Netron {#draining-netron-work}

Antes da desmontagem dos provedores, o portão de entrada recusa novas chamadas, leituras/escritas de propriedades e tarefas do Netron com `SHUTTING_DOWN`. O trabalho já admitido permanece contabilizado até que seu resultado ou erro tenha sido gravado no transporte. A drenagem tem um prazo limite; ela não pode prometer a conclusão de uma operação que dure mais que o encerramento.

Se uma conexão desaparecer primeiro, os chamadores pendentes recebem `TransportLostError` com o ID do pacote em vez de aguardarem o timeout da requisição. Uma resposta perdida não revela se uma mutação foi confirmada. O Netron não a reproduz automaticamente. Reconcilie pelo ID ou estado da operação e tente novamente apenas sob um contrato de idempotência definido pela aplicação.

Parar o Netron também cancela handshakes inacabados e temporizadores de reconexão. Fluxos de longa duração e assinaturas de eventos pertencem à sua conexão original e devem ser reabertos explicitamente; use um journal durável ou uma caixa de saída (outbox) quando as mensagens precisarem sobreviver a essa conexão.

## Tarefas de encerramento personalizadas {#custom-shutdown-tasks}

Para tarefas que não pertencem a nenhum provedor específico, registre-as
diretamente na aplicação:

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

Um manipulador de encerramento que rejeita foi concluído. Se não for crítico, o Titan registra
sua falha e continua a limpeza. Um manipulador cujo prazo expira ainda pode estar
gravando ou usando dependências. Esse resultado configura um encerramento incompleto, mesmo quando
`critical` é `false`: as tarefas subsequentes e as fases de descarte não são iniciadas, e o
encerramento é rejeitado com `LifecycleTimeoutError`. Um controlador autônomo sai
com um código diferente de zero. Fases que falharam não emitem `phase-finish`.

Tarefas paralelas já admitidas são aguardadas em conjunto dentro do orçamento da fase. Tarefas sequenciais
recebem diretamente o orçamento restante da fase (limitado por qualquer timeout de tarefa
menor) usando temporização monotônica `performance.now()`; se o orçamento da fase expirar
antes do início de uma tarefa sequencial, `LifecycleController` emite `phase-timeout`
sem um `taskName` e lança `LifecycleTimeoutError`, e o bloqueio síncrono
além do limite de uma tarefa também é relatado na resolução. Falhas críticas
preservam suas causas; múltiplas falhas são agregadas. A `Application`
usa o mesmo resultado do controlador, sem um segundo temporizador nem inferência a partir de
eventos de telemetria. Os chamadores recebem o mesmo contrato de conclusão quer utilizem
o controlador autônomo ou as tarefas de encerramento da `Application`.

Um prazo não pode encerrar JavaScript arbitrário nem retrair uma gravação remota.
Hosts incorporados devem tratar o encerramento incompleto como uma falha e evitar reutilizar ou
descartar recursos que o trabalho inacabado ainda possa acessar. A política explícita de parada forçada
é separada da conclusão graciosa. Não tente novamente um efeito de negócio cujo tempo
expirou sem evidência do receptor ou um contrato de idempotência.

## `LifecycleController` autônomo (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Scripts e processos worker que não inicializam uma `Application` completa do Titan podem usar
o mesmo coordenador de encerramento em fases diretamente de `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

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

Passe `exitOverride: (code) => false` para `new LifecycleController({ exitOverride: (code) => false })`
em testes para que `LifecycleController` relate seu código de saída em vez de encerrar
o processo do executor de testes.

### Controle de ativação de trabalho preparado (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` também exporta `PreparedWork` e
`PreparedOperation` para condicionar trabalho em segundo plano com efeitos colaterais à prontidão
verificada da geração de serviço (usado pelo hook de processo `activation: 'after-ready'`
do Omnitron `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` fornece um `AbortSignal` para `fn`, valida o
`PreparedOperation` retornado (`operationId`, `claim`, `activate`, `drain`) e
drena automaticamente em caso de falha. Chame `await work.claim()` antes de
`await work.activate()` para que apenas a geração de serviço confirmada ative a
operação (chamadas RPC repetidas compartilham o mesmo resultado), e chame
`await work.drain()` antes do descarte dos provedores para que o trabalho preparado ou ativo
se estabilize de forma limpa durante o encerramento.

## A garantia de saída forçada {#the-hard-exit-guarantee}

O coordenador executa um temporizador watchdog para todo o encerramento:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se o temporizador disparar antes da conclusão do encerramento, o processo sai
com um código diferente de zero. Um manipulador com mau comportamento não consegue manter o processo
vivo para sempre.

> **Por que isso importa.** Um único `await db.disconnect()` que trava
> porque a conexão está meio fechada pode causar deadlock em todo o
> processo. Em produção, isso significa que o loop de reinicialização do orquestrador
> trava; o deploy fica pendente; a equipe de plantão é acionada. A saída forçada é
> estritamente melhor: uma saída forçada é recuperável, um travamento indefinido
> não é.

## Desabilitando a vinculação automática {#disabling-auto-binding}

Se você incorporar o Titan dentro de um processo Node.js maior (suíte de testes,
outro framework, um renderer do Electron), defina `processHandlers: false` para que o Titan
não vincule `SIGTERM` / `SIGINT` / `SIGHUP` nem manipuladores de erros fatais (você mesmo chama
`app.stop()`). `disableGracefulShutdown: true` é separado: ele apenas ignora a inclusão das três
tarefas padrão de encerramento do Titan (`flush-logs` em `ShutdownPriority.Last`,
`close-connections` em `ShutdownPriority.High` e `save-state` em
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilidade {#observability}

O coordenador de encerramento emite estes eventos através do barramento de eventos da
Application:

| Evento                               | Carga útil                                    |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

A temporização por fase flui através de `ApplicationEvent.LifecyclePhaseEvent`
(um `LifecyclePhaseEvent` com `phase`, `kind` e campos de temporização), que
é o local adequado para histogramas de duração. Inscreva-se em produção para registrar
os resultados de encerramento:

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

- **Trabalho de longa duração fora de `onStop`/`onDestroy`.** Tudo o que
  precisar ser limpo no encerramento deve ser conectado por meio das interfaces
  de ciclo de vida, e não iniciado com `setTimeout`.
- **Capturar erros em tarefas de encerramento e continuar.** Uma tarefa que
  falha deve falhar (e deixar o coordenador prosseguir ou escalar),
  não ser suprimida silenciosamente. O coordenador já isola as falhas.
- **Iniciar novo trabalho assíncrono no encerramento.** O framework não consegue esperar
  por promises que você não retorna. Se você agendar algo com `setTimeout`
  durante o encerramento, isso será interrompido na saída forçada.
- **Código síncrono bloqueante longo.** O coordenador só consegue aplicar timeout em
  trabalho assíncrono. Um loop de CPU síncrono de 30 s não será interrompido.
