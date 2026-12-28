---
sidebar_position: 4
id: "pt-br/utilities/eventemitter"
slug: "/pt-br/docs/utilities/eventemitter"
title: "Emissor de eventos"
description: "Emissor de eventos assíncrono com padrões paralelo, serial e reduce."
locale: "pt-br"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Um emissor de eventos com foco em operações assíncronas (implementação personalizada — sem dependência do `eventemitter3`) que funciona no Node, no Bun e no navegador. Adiciona padrões de emissão paralela, serial e reduce sobre um emissor síncrono padrão, além de uma subclasse `EnhancedEventEmitter` com curingas, histórico, métricas e agendamento.

Verificado em `packages/eventemitter/src/`.

## Por que não usar apenas um emissor síncrono simples? {#why-not-just-a-plain-sync-emitter}

O `EventEmitter` nativo do Node chama os handlers **de forma síncrona** na ordem de registro. Isso é inadequado para dois casos comuns:

1. **Handlers assíncronos que precisam ser executados em paralelo** — a emissão síncrona não usa `await`; as promises passam direto pelo `.emit()`.
2. **Handlers assíncronos que produzem um resultado derivado** — não há uma forma nativa de fazer reduce.

Este pacote resolve ambos os problemas. A superfície padrão `on` / `once` / `emit` / `off` é preservada; os métodos assíncronos `emit*` são aditivos.

## Início rápido {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> O `EventEmitter` base **não** é genérico sobre um mapa de eventos e usa tipagem flexível `(event, ...args)`. Para eventos mapeados com segurança de tipos (`emitTyped`), curingas, histórico e métricas, use `EnhancedEventEmitter<TEventMap>` (abaixo).

## Quatro padrões de emissão {#four-emission-patterns}

| Método | Comportamento | Caso de uso |
| ------ | ------------- | ----------- |
| `emit(event, ...args)` | Síncrono, retorna `boolean` | Fire-and-forget, handlers síncronos |
| `emitParallel(event, ...args)` | Aguarda todos os handlers simultaneamente; resolve para um array de resultados | Efeitos colaterais independentes (e-mail + log + analytics) |
| `emitSerial(event, ...args)` | Executa cada handler em sequência, na ordem de registro; resolve para um array de resultados | Pipelines sensíveis à ordem |
| `emitReduce(event, ...args)` | Encadeia os handlers; cada um recebe o retorno do anterior | Construção de um resultado por meio de middleware |
| `emitReduceRight(event, ...args)` | Como `emitReduce`, mas em ordem reversa | Pipelines associativos à direita |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

O valor inicial (seed) é o(s) argumento(s) que você passa após o nome do evento; cada handler recebe o **valor de retorno** do anterior como argumento. No estilo middleware.

## Controle de concorrência {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Útil para evitar sobrecarga de handlers que acessam recursos limitados (conexões com banco de dados, APIs de terceiros, tarefas intensivas de CPU).

## Gerenciamento de inscrições {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` retorna um `() => void` — mais limpo do que `.off()` na limpeza do `useEffect` do React.

## Inscrições com curinga {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (uma subclasse de `EventEmitter`) adiciona suporte a curingas e namespaces, mapas tipados (`onTyped`, `emitTyped`), handlers aprimorados (`onEnhanced`, `subscribeEnhanced`), entrega confirmada (`emitAcknowledged`), processamento em lote (`subscribeBatch`), interceptadores (`addInterceptor`), `throttle`/`debounce`, `dispose()`, além de histórico, métricas e agendamento. Seu construtor aceita `{ wildcard?, delimiter?, concurrency? }` — os curingas ficam habilitados, a menos que `wildcard: false` seja especificado. Use `**` para corresponder entre níveis de delimitador.

> **Importante:** Chamar o `.emit(event, ...args)` simples em `EnhancedEventEmitter` apenas verifica throttle/debounce e delega diretamente para `super.emit()` — ele **nunca** dispara listeners com curinga, anexa `metadata` nem registra histórico ou métricas. Use `emitEnhanced()`, `emitTyped()` ou `emitAcknowledged()` para esses recursos. Observe também que `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` usa uma assinatura de argumentos diferente da de `EventEmitter.emitReduce(event, ...args)` na classe base.

## Histórico {#history}

O histórico é integrado ao `EnhancedEventEmitter` — habilite-o e, em seguida, consulte ou reproduza eventos:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Por padrão, é respaldado por `MemoryEventStorage` (um buffer limitado); passe um `storage` personalizado que implemente a interface `EventStorage`. As classes `EventHistory` e `MemoryEventStorage` também são exportadas caso você queira configurar o histórico manualmente.

## Métricas {#metrics}

As métricas também são integradas ao `EnhancedEventEmitter`:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Contagens por evento, contagens de erros e latência. A classe coletora subjacente é exportada como `MetricsCollector`.

## Emissões agendadas {#scheduled-emissions}

O agendamento é integrado ao `EnhancedEventEmitter` por meio de `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` suporta `{ delay?, at?, cron?, retry? }`. Todas as emissões agendadas vivem estritamente em memória e são perdidas ao reiniciar o processo (um campo opcional `persistent` existe apenas na interface TypeScript e **não está implementado**). A classe independente `EventScheduler` — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — também é exportada.

## Onde é usado na stack {#where-its-used-in-the-stack}

| Módulo | Finalidade |
| ------ | ---------- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Barramento interno para entradas de telemetria (subclasse de EventEmitter) |
| Daemon do Omnitron | Sinalização entre subsistemas |
| `titan-pm` | Eventos do ciclo de vida de processos (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventos do registro de nós |

## Quando usar este pacote vs `titan-events` {#when-to-use-this-vs-titan-events}

| Se você… | Use |
| -------- | --- |
| Precisa de um emissor em processo em uma única classe / módulo | Este pacote diretamente |
| Precisa de um módulo integrado ao Titan com DI, validação de schema e persistência | [`titan-events`](../titan/modules/events.mdx) |
| Precisa de eventos entre processos com entrega pelo menos uma vez (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Este pacote é a **primitiva**; `titan-events` é a integração de framework em torno dele.

## Desempenho {#performance}

| Operação | Tempo |
| -------- | ----- |
| `emit()` síncrono único | < 1 μs (busca de listeners baseada em Map) |
| `emitParallel` com N handlers assíncronos | dominado pelo handler mais lento |
| `emitSerial` com N handlers assíncronos | soma de todos os handlers + sobrecarga de Promise |
| Correspondência de curinga | O(handlers) por emissão (varredura linear) |
| Inscrição / cancelamento de inscrição | O(1) |

## Veja também {#see-also}

- [titan-events](../titan/modules/events.mdx) — módulo Titan construído sobre este pacote
- [common](./common.md) — utilitário irmão (`pLimit` alimenta o limitador de concorrência)
