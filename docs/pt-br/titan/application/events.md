---
sidebar_position: 5
id: "pt-br/titan/application/events"
slug: "/pt-br/docs/titan/application/events"
title: "Eventos da Aplicação"
description: "O barramento de eventos do framework — o que é disparado, no que se inscrever e o que ignorar."
locale: "pt-br"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Eventos da Aplicação {#application-events}

O kernel emite um conjunto tipado de eventos por meio do barramento de eventos
de `Application`. Inscreva-se quando precisar observar o comportamento do framework
ou instrumentar o runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` e `off` são tipados para valores do enum `ApplicationEvent` (enquanto
`emit` e `emitAsync` aceitam `ApplicationEvent | string`). Os handlers recebem
`(data, meta?)`, em que `meta` carrega metadados do evento. Os valores de retorno
dos handlers são ignorados.

## Eventos emitidos pelo framework {#framework-emitted-events}

| Enum                                    | Valor em string          | Payload (conforme emitido pelo kernel)                               |
| --------------------------------------- | ------------------------ | -------------------------------------------------------------------- |
| `ApplicationEvent.Starting`             | `'starting'`             | _(nenhum)_                                                           |
| `ApplicationEvent.Started`              | `'started'`              | _(nenhum)_                                                           |
| `ApplicationEvent.Stopping`             | `'stopping'`             | _(nenhum)_                                                           |
| `ApplicationEvent.Stopped`              | `'stopped'`              | _(nenhum)_                                                           |
| `ApplicationEvent.Error`                | `'error'`                | o `Error` bruto (ou `{ error }` vindo do barramento)                 |
| `ApplicationEvent.ModuleRegistered`     | `'module:registered'`    | `{ module }`                                                         |
| `ApplicationEvent.ModuleStarted`        | `'module:started'`       | `{ module }`                                                         |
| `ApplicationEvent.ModuleStopped`        | `'module:stopped'`       | `{ module }`                                                         |
| `ApplicationEvent.ConfigChanged`        | `'config:changed'`       | `{ config }` (reconfiguração completa) ou `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`          | `'health:check'`         | _(reservado; não é emitido pelo próprio kernel)_                     |
| `ApplicationEvent.Signal`               | `'signal'`               | `{ signal }`                                                         |
| `ApplicationEvent.UncaughtException`    | `'uncaughtException'`    | `{ error }` (ou `{ error, recovered: true }`)                       |
| `ApplicationEvent.UnhandledRejection`   | `'unhandledRejection'`   | `{ reason, promise }`                                                |
| `ApplicationEvent.StateSave`            | `'state:save'`           | _(nenhum)_                                                           |
| `ApplicationEvent.ShutdownStart`        | `'shutdown:start'`       | `{ reason, details }`                                                |
| `ApplicationEvent.ShutdownComplete`     | `'shutdown:complete'`    | `{ reason, success }`                                                |
| `ApplicationEvent.ShutdownError`        | `'shutdown:error'`       | `{ reason, error }`                                                  |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                                         |
| `ApplicationEvent.ShutdownTaskError`    | `'shutdown:task:error'`  | `{ task, error }`                                                    |
| `ApplicationEvent.LifecyclePhaseEvent`  | `'lifecycle:phase'`      | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)      |
| `ApplicationEvent.ProcessExit`          | `'process:exit'`         | `{ code }`                                                           |
| `ApplicationEvent.Custom`               | `'custom'`               | depende do emissor                                                   |

O enum completo é exportado como `ApplicationEvent` a partir de
`@omnitron-dev/titan/application` ou pelo barrel raiz.

## Handlers tipados {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

O tipo de dados é o que o kernel realmente emite para esse evento;
o formato exato dos campos pode mudar entre versões minor, portanto handlers
que leem campos aninhados devem ser defensivos (use optional chaining).

## Eventos personalizados {#custom-events}

Módulos podem emitir payloads personalizados em `ApplicationEvent.Custom` (ou converter
um nome de evento em string personalizado para `ApplicationEvent` ao se inscrever, já que
`on` / `once` / `off` restringem o tipo de parâmetro para `ApplicationEvent`, enquanto
`emit` / `emitAsync` aceitam `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Use com moderação. Para eventos de domínio entre serviços, prefira o módulo
[`titan-events`](../modules/events) — ele oferece validação de schema,
entrega agendada e composição estruturada de handlers.
O barramento de eventos da aplicação destina-se à sinalização *em nível de framework* e
a notificações leves pontuais, não a fluxos de trabalho de negócio.

## Inscrições comuns {#common-subscriptions}

### Tempo de inicialização {#boot-timing}

`Started` não carrega payload — leia `app.uptime` (ms desde o início) no
momento em que ele é disparado:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Sinais de falha {#crash-signals}

`Error` entrega o `Error` bruto (o barramento de eventos em processo pode envolvê-lo
como `{ error }` — seja defensivo):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Auditoria de alteração de configuração {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Registro de encerramento {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garantias de ordenação de eventos {#event-ordering-guarantees}

- Eventos do framework para a mesma fase são disparados em ordem de dependência
  (a mesma dos próprios hooks).
- Eventos emitidos de dentro de um handler são enfileirados; eles são executados após
  o retorno do handler atual.
- Chamadas a `emit` disparam o evento sem esperar pelos handlers — o método **não** espera pela conclusão deles. Caso precise de coordenação síncrona, utilize os hooks de ciclo de vida.

## Antipadrões {#anti-patterns}

- **Alterar o estado da aplicação a partir de handlers.** Handlers são
  observadores. Se você se pegar iniciando ou parando provedores
  a partir de um handler, provavelmente está procurando um hook de ciclo de vida.
- **Trabalho assíncrono de longa duração em handlers.** Handlers não são
  aguardados. Um handler `async` que realiza trabalho pesado será executado, mas
  o barramento de eventos não atrasará os eventos subsequentes por causa dele. Para trabalhos
  longos, use um job agendado e dispare-o a partir do handler.
- **Tratar eventos de usuário como um meio de transporte.** O barramento de eventos da
  aplicação é em processo e não tem garantias de entrega. Para
  eventos entre processos, use `titan-events` sobre redis ou o
  módulo de notificações.

[Definindo módulos](../modules-system/defining-modules.md) explica onde registrar os provedores que emitem e tratam eventos.
