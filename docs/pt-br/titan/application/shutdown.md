---
sidebar_position: 3
id: "pt-br/titan/application/shutdown"
slug: "/pt-br/docs/titan/application/shutdown"
title: "Encerramento Gracioso"
description: "Encerramento em fases com garantias de saída forçada."
locale: "pt-br"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Encerramento Gracioso {#graceful-shutdown}

Sistemas em produção devem encerrar de forma limpa sob três condições:

1. O orquestrador envia `SIGTERM` (implantação, redução de escala, reinicialização).
2. O operador pressionou Ctrl-C (`SIGINT`).
3. O supervisor de processos sinaliza recarregamento (`SIGHUP`).

O Titan lida com todas as três condições com um coordenador de encerramento em fases que garante uma saída forçada dentro de `gracefulShutdownTimeout`, independentemente do trabalho em andamento.

## Encerramento orientado por hooks {#hook-driven-shutdown}

Para a maioria dos provedores, você não registra tarefas de encerramento diretamente — você implementa `OnStop` e/ou `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

O coordenador de encerramento executa `onStop` na ordem inversa de dependências, depois `onDestroy` na mesma ordem e, em seguida, emite uma garantia final de saída forçada.

## Acionando o encerramento {#triggering-shutdown}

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

Uma chamada direta a `app.stop()` sempre reporta `ShutdownReason.Manual` para os handlers de tarefas de encerramento e para o evento `ShutdownComplete`. As variantes de motivo (`SIGTERM`, `Maintenance`, …) vêm do caminho de sinal/programático que chama o ponto de entrada interno `shutdown(reason)`, não de um campo `reason` em `stop()`.

## Drenando trabalho do Netron {#draining-netron-work}

Antes do encerramento dos provedores, a porta de entrada recusa novas chamadas, leituras/escritas de propriedades e tarefas do Netron com `SHUTTING_DOWN`. O trabalho já admitido permanece contabilizado até que seu resultado ou erro tenha sido gravado no transporte. A drenagem tem um prazo limite; ela não pode prometer a conclusão de uma operação que ultrapasse a duração do encerramento.

Se uma conexão desaparecer primeiro, os chamadores pendentes recebem `TransportLostError` com o ID do pacote em vez de aguardar o tempo limite da requisição. Uma resposta perdida não revela se uma mutação foi confirmada. O Netron não a reproduz novamente de forma automática. Reconcilie pelo ID da operação ou pelo estado, e tente novamente apenas sob um contrato de idempotência definido pela aplicação.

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

### Conclusão e prazos limite {#completion-and-deadlines}

Um handler de encerramento que rejeita foi concluído. Se não for crítico, o Titan registra sua falha e continua a limpeza. Um handler cujo prazo limite expira pode ainda estar gravando ou usando dependências. Esse resultado é um encerramento incompleto, mesmo quando `critical` é false: tarefas subsequentes e fases de descarte não são iniciadas, e o encerramento rejeita com `LifecycleTimeoutError`. Um controlador autônomo encerra com um código diferente de zero. Fases que falharam não emitem `phase-finish`.

Tarefas paralelas já admitidas são aguardadas em conjunto dentro do orçamento da fase. Falhas críticas preservam suas causas; múltiplas falhas são agregadas. O Application utiliza o mesmo resultado do controlador, sem um segundo temporizador ou uma inferência a partir de eventos de telemetria. Os chamadores recebem o mesmo contrato de conclusão, quer usem o controlador autônomo ou as tarefas de encerramento do Application.

Um prazo limite não pode interromper código JavaScript arbitrário nem desfazer uma gravação remota. Hosts incorporados devem tratar o encerramento incompleto como uma falha e evitar reutilizar ou descartar recursos que trabalhos inacabados ainda possam acessar. A política explícita de parada forçada é separada da conclusão graciosa. Não tente novamente um efeito de negócio que expirou sem evidência do receptor ou um contrato de idempotência.

## A garantia de saída forçada {#the-hard-exit-guarantee}

O coordenador executa um temporizador watchdog para todo o encerramento:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se o temporizador disparar antes da conclusão do encerramento, o processo é encerrado com um código diferente de zero. Um handler com comportamento inadequado não pode manter o processo ativo para sempre.

> **Por que isso importa.** Um único `await db.disconnect()` que trava
> porque a conexão está semiaberta pode causar um deadlock em todo o
> processo. Em produção, isso significa que o loop de reinicialização
> do orquestrador trava; a implantação fica presa; o plantão é acionado.
> A saída forçada é estritamente melhor: uma saída forçada é recuperável,
> um travamento indefinido não é.

## Desativando a vinculação automática {#disabling-auto-binding}

Se você incorporar o Titan dentro de um processo Node.js maior (estrutura de testes, outro framework, um renderer do Electron), defina `disableGracefulShutdown: true`. O Titan não vinculará handlers de sinal; você mesmo chama `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilidade {#observability}

O coordenador de encerramento emite estes eventos por meio do barramento de eventos do Application:

| Evento                                  | Payload                   |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

A temporização por fase flui por meio de `ApplicationEvent.LifecyclePhaseEvent`
(um `LifecyclePhaseEvent` com `phase`, `kind` e campos de temporização), que
é onde os histogramas de duração devem ficar. Inscreva-se em produção para
registrar os resultados do encerramento:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antipadrões {#anti-patterns}

- **Trabalho de longa duração fora de `onStop`/`onDestroy`.** Tudo o que
  precisa ser limpo no encerramento deve ser conectado por meio das
  interfaces de ciclo de vida, e não iniciado com `setTimeout`.
- **Capturar erros em tarefas de encerramento e continuar.** Uma tarefa
  com falha deve falhar (e deixar o coordenador prosseguir ou escalar),
  não engolir o erro silenciosamente. O coordenador já isola as falhas.
- **Iniciar novo trabalho assíncrono no encerramento.** O framework não
  pode aguardar por promises que você não retorna. Se você usar `setTimeout`
  para algo durante o encerramento, isso será interrompido na saída forçada.
- **Código síncrono bloqueante longo.** O coordenador só consegue aplicar
  timeout a trabalhos assíncronos. Um loop síncrono de CPU de 30 s não será
  interrompido.
