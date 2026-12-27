---
sidebar_position: 3
id: "pt-br/titan/application/shutdown"
slug: "/pt-br/docs/titan/application/shutdown"
title: "Encerramento Gracioso"
description: "Encerramento em fases com garantias de saída forçada."
locale: "pt-br"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Encerramento Gracioso {#graceful-shutdown}

Sistemas em produção devem ser encerrados de forma limpa sob três condições:

1. O orquestrador envia `SIGTERM` (implantação, redução de escala, reinicialização).
2. O operador pressionou Ctrl-C (`SIGINT`).
3. O supervisor de processos sinaliza recarregamento (`SIGHUP`).

O Titan lida com todas as três condições por meio de um coordenador de
encerramento em fases que garante uma saída forçada dentro de
`gracefulShutdownTimeout`, independentemente do trabalho em andamento.

## Encerramento orientado por hooks {#hook-driven-shutdown}

Para a maioria dos provedores, você não registra tarefas de encerramento
diretamente — você implementa `OnStop` e/ou `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

O coordenador de encerramento executa `onStop` na ordem inversa de
dependências, depois `onDestroy` na mesma ordem e, por fim, aplica a
garantia final de saída forçada.

## Disparando o encerramento {#triggering-shutdown}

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

`IShutdownOptions` é `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Uma chamada direta a `app.stop()` sempre informa `ShutdownReason.Manual` aos
manipuladores de tarefas de encerramento e ao evento `ShutdownComplete`. As
variantes de motivo (`SIGTERM`, `Maintenance`, …) vêm do caminho por sinal ou
programático que chama a entrada interna `shutdown(reason)`, e não de um
campo `reason` em `stop()`.

Ao chamar `app.stop({ timeout })` diretamente com um `timeout` finito e
positivo e `force` indefinido ou `false`, o Titan calcula um único prazo
monotônico (`performance.now() + timeout`) e compartilha esse orçamento restante
entre todas as fases de parada graciosa: drenagem de entrada do Netron, hooks
de parada em ordem inversa (limitados a `Math.min(remaining, hook.timeout)`),
tarefas de encerramento do usuário, desmontagem de instâncias de DI, `onStop` e
`onDestroy` dos módulos, parada do transporte Netron, manipuladores de limpeza e
o ciclo final de descarga do logger. Bloqueios síncronos do event loop que
esgotam o prazo são detectados assim que o controle retorna; erros de prazo
durante o descarte do contêiner, desmontagem de módulos, parada do Netron ou
limpeza escapam em vez de serem engolidos, e manipuladores de limpeza
posteriores não são iniciados. Passar `force: true` mantém timeouts por etapa
no melhor esforço. O encerramento orientado por sinais continua usando
`gracefulShutdownTimeout` (padrão `30_000` ms).

## Drenando trabalho do Netron {#draining-netron-work}

Antes da desmontagem dos provedores, o portão de entrada recusa novas chamadas, leituras/gravações de propriedades e tarefas do Netron com `SHUTTING_DOWN`. O trabalho já admitido continua contabilizado até que seu resultado ou erro tenha sido gravado no transporte. A drenagem tem um prazo; ela não pode prometer a conclusão de uma operação que ultrapasse o encerramento.

Se uma conexão desaparecer primeiro, os chamadores pendentes recebem `TransportLostError` com o ID do pacote em vez de aguardar o timeout da requisição. Uma resposta perdida não revela se uma mutação foi confirmada. O Netron não a reproduz novamente de forma automática. Reconcilie por ID da operação ou estado, e tente novamente apenas sob um contrato de idempotência definido pela aplicação.

Parar o Netron também cancela handshakes inacabados e temporizadores de reconexão. Streams de longa duração e assinaturas de eventos pertencem à sua conexão original e devem ser reabertos explicitamente; use um journal durável ou outbox quando as mensagens precisarem sobreviver a essa conexão.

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
sua falha e continua a limpeza. Um manipulador cujo prazo expira pode ainda estar
gravando ou usando dependências. Esse resultado é um encerramento incompleto, mesmo quando
`critical` é `false`: tarefas subsequentes e fases de descarte não são iniciadas, e o
encerramento rejeita com `LifecycleTimeoutError`. Um controlador autônomo sai
com um código diferente de zero. Fases com falha não emitem `phase-finish`.

Tarefas paralelas já admitidas são aguardadas em conjunto dentro do orçamento da fase. Tarefas
sequenciais recebem o orçamento restante da fase diretamente (limitado por qualquer timeout de
tarefa mais curto) usando temporização monotônica `performance.now()`; se o orçamento da fase expirar
antes do início de uma tarefa sequencial, o `LifecycleController` emite `phase-timeout`
sem um `taskName` e lança `LifecycleTimeoutError`, e o bloqueio síncrono
além do limite de uma tarefa é reportado da mesma forma na resolução. Falhas críticas
preservam suas causas; múltiplas falhas são agregadas. A Application
usa o mesmo resultado do controlador, sem um segundo temporizador ou inferência a partir de
eventos de telemetria. Os chamadores recebem o mesmo contrato de conclusão quer utilizem
o controlador autônomo ou as tarefas de encerramento da Application.

Um prazo não pode encerrar código JavaScript arbitrário nem reverter uma gravação remota.
Hosts incorporados devem tratar o encerramento incompleto como uma falha e evitar reutilizar ou
descartar recursos que o trabalho inacabado ainda possa acessar. A política explícita de
parada forçada é separada da conclusão graciosa. Não tente novamente um efeito de negócio
que excedeu o tempo limite sem evidência do receptor ou um contrato de idempotência.

## A garantia de saída forçada {#the-hard-exit-guarantee}

O coordenador executa um temporizador watchdog para todo o encerramento:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se o temporizador disparar antes que o encerramento seja concluído, o processo
sai com um código diferente de zero. Um manipulador com comportamento inadequado
não consegue manter o processo vivo para sempre.

> **Por que isso importa.** Um único `await db.disconnect()` que trava
> porque a conexão está semiaberta pode causar um deadlock em todo o
> processo. Em produção, isso significa que o loop de reinicialização do
> orquestrador emperra; a implantação trava; o plantonista é acionado. A saída
> forçada é estritamente melhor: uma saída forçada é recuperável, um
> travamento indefinido não é.

## Desabilitando a vinculação automática {#disabling-auto-binding}

Se você incorporar o Titan dentro de um processo Node.js maior (suíte de testes,
outro framework, um renderer do Electron), defina
`disableGracefulShutdown: true`. O Titan não vinculará manipuladores de sinais;
você mesmo chama `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilidade {#observability}

O coordenador de encerramento emite estes eventos através do barramento de
eventos da Application:

| Evento                                  | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

A temporização por fase flui através de `ApplicationEvent.LifecyclePhaseEvent`
(um `LifecyclePhaseEvent` com `phase`, `kind` e campos de temporização), que
é onde os histogramas de duração pertencem. Inscreva-se em produção para registrar
os resultados de encerramento:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antipadrões {#anti-patterns}

- **Trabalho de longa duração fora de `onStop`/`onDestroy`.** Tudo o que
  precisar ser limpo no encerramento deve ser conectado por meio das interfaces
  de ciclo de vida, e não iniciado com `setTimeout`.
- **Capturar erros em tarefas de encerramento e continuar.** Uma tarefa que
  falhou deve falhar (e deixar o coordenador seguir em frente ou escalonar),
  e não engolir o erro silenciosamente. O coordenador já isola falhas.
- **Iniciar novo trabalho assíncrono no encerramento.** O framework não consegue
  aguardar promises que você não retorna. Se você usar `setTimeout` em algo
  durante o encerramento, isso será interrompido na saída forçada.
- **Código síncrono longo e bloqueante.** O coordenador só consegue aplicar
  timeout em trabalho assíncrono. Um loop síncrono de CPU de 30 s não será interrompido.
