---
sidebar_position: 4
id: "pt-br/utilities/eventemitter"
slug: "/pt-br/docs/utilities/eventemitter"
title: "Emissor de eventos"
description: "Emissor de eventos assíncrono com padrões paralelo, serial e de redução."
locale: "pt-br"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Um emissor de eventos async-first (implementação customizada — sem
dependência de `eventemitter3`) que funciona no Node, Bun e no
navegador. Adiciona padrões de emissão paralelo, serial e de redução sobre um
emissor síncrono padrão, além de uma subclasse `EnhancedEventEmitter` com
wildcards, histórico, métricas e agendamento.

Verificado em `packages/eventemitter/src/`.

## Por que não usar apenas um emissor síncrono simples? {#why-not-just-a-plain-sync-emitter}

O `EventEmitter` nativo do Node chama os handlers **sincronamente** na
ordem de registro. Isso não funciona bem para dois casos comuns:

1. **Handlers assíncronos que precisam ser executados em paralelo** — a
   emissão síncrona não faz await; as promises passam direto por `.emit()`.
2. **Handlers assíncronos que produzem um resultado derivado** — não há
   uma forma nativa de fazer reduce.

Este pacote resolve ambos os casos. A interface padrão `on` / `once` / `emit` /
`off` é preservada; os métodos assíncronos `emit*` são aditivos.

## Início rápido {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> O `EventEmitter` base **não** é genérico sobre um mapa de eventos e
> usa tipagem flexível `(event, ...args)`. Para eventos mapeados com segurança de tipos
> (`emitTyped`), wildcards, histórico e métricas, use
> `EnhancedEventEmitter<TEventMap>` (abaixo).

## Quatro padrões de emissão {#four-emission-patterns}

| Método | Comportamento | Caso de uso |
| ------ | ------------- | ----------- |
| `emit(event, ...args)` | Síncrono, retorna `boolean` | Fire-and-forget, handlers síncronos |
| `emitParallel(event, ...args)` | Aguarda todos os handlers simultaneamente; resolve para um array de resultados | Efeitos colaterais independentes (e-mail + log + analytics) |
| `emitSerial(event, ...args)` | Aguarda cada handler em sequência na ordem de registro; resolve para um array de resultados | Pipelines sensíveis à ordem |
| `emitReduce(event, ...args)` | Encadeia handlers; cada um recebe o retorno do anterior | Construção incremental de um resultado por meio de middleware |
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

A semente é o(s) argumento(s) que você passa após o nome do evento; cada
handler recebe o **valor de retorno** do anterior como seu
argumento, no estilo middleware.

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

Útil para evitar sobrecarga de handlers que acessam recursos limitados
(conexões de banco de dados, APIs de terceiros, tarefas limitadas por CPU).

## Gerenciamento de inscrições {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` retorna uma função `() => void` — mais limpa do que `.off()` na
limpeza de `useEffect` do React.

## Inscrições com wildcard {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (uma subclasse de `EventEmitter`) adiciona tratamento de wildcard
e namespaces, mapas tipados (`onTyped`, `emitTyped`), handlers aprimorados
(`onEnhanced`, `subscribeEnhanced`), entrega confirmada
(`emitAcknowledged`, aceitando tanto `DeliverySubscriptions` estático quanto um fornecedor lazy
`() => DeliverySubscriptions` avaliado uma vez após os interceptadores `before`
serem concluídos, e vinculando seu protocolo de entrega à classe proprietária via
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')`), agrupamento em lote
(`subscribeBatch`), interceptadores
(`addInterceptor`), `throttle`/`debounce`, `dispose()`, além de histórico, métricas
e agendamento. Seu construtor recebe `{ wildcard?, delimiter?, concurrency? }`
— wildcards ficam habilitados, a menos que `wildcard: false`. Use `**` para corresponder entre
níveis de delimitadores.

> **Importante:** Chamar `.emit(event, ...args)` simples no
> `EnhancedEventEmitter` apenas verifica throttle/debounce e delega diretamente
> para `super.emit()` — ele **nunca** dispara listeners com wildcard, anexa
> `metadata` nem registra histórico/métricas. Use `emitEnhanced()`, `emitTyped()`
> ou `emitAcknowledged()` para esses recursos. Observe também que
> `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` recebe
> uma assinatura de argumentos diferente do `EventEmitter.emitReduce(event, ...args)` base.

## Histórico {#history}

O histórico é integrado ao `EnhancedEventEmitter` — habilite-o e depois
consulte ou reproduza:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Por padrão, usa `MemoryEventStorage` (um buffer limitado); passe
um `storage` customizado que implemente a interface `EventStorage`. As classes
`EventHistory` e `MemoryEventStorage` também são exportadas caso
você queira configurar o histórico manualmente.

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

Contagens por evento, contagens de erro e latência. A classe coletora
subjacente é exportada como `MetricsCollector`.

## Emissões agendadas {#scheduled-emissions}

O agendamento é integrado ao `EnhancedEventEmitter` via `schedule()`:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` oferece suporte a `{ delay?, at?, cron?, retry? }`. Todas as emissões
agendadas permanecem estritamente em memória e são perdidas ao reiniciar o processo (um campo opcional
`persistent` existe apenas na interface TypeScript e **não está
implementado**). A classe independente `EventScheduler` — `schedule(event, data,
options, emitFn)`, `cancel(id)`, `cancelAll()` — também é exportada.

## Onde é usado na stack {#where-its-used-in-the-stack}

| Módulo | Finalidade |
| ------ | ---------- |
| `titan-events` | Base de `EventsService` / `EventBusService` |
| `titan-telemetry-relay` | Barramento interno para entradas de telemetria (subclasse de EventEmitter) |
| Daemon do Omnitron | Sinalização entre subsistemas |
| `titan-pm` | Eventos de ciclo de vida de processo (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Eventos de registro de nós |

## Quando usar este pacote vs `titan-events` {#when-to-use-this-vs-titan-events}

| Se você… | Use |
| -------- | --- |
| Precisa de um emissor em processo em uma única classe / módulo | Este pacote diretamente |
| Precisa de um módulo integrado ao Titan com DI, validação de schema e persistência | [`titan-events`](../titan/modules/events.mdx) |
| Precisa de eventos entre processos com entrega pelo menos uma vez (at-least-once) | [`titan-notifications`](../titan/modules/notifications.mdx) |

Este pacote é a **primitiva**; `titan-events` é a
integração de framework construída ao redor dele.

## Desempenho {#performance}

| Operação | Tempo |
| -------- | ----- |
| `emit()` síncrono único | < 1 μs (busca de listeners baseada em Map) |
| `emitParallel` com N handlers assíncronos | dominado pelo handler mais lento |
| `emitSerial` com N handlers assíncronos | soma de todos os handlers + sobrecarga de Promise |
| Correspondência com wildcard | O(handlers) por emissão (varredura linear) |
| Inscrição / cancelamento de inscrição | O(1) |

## Veja também {#see-also}

- [titan-events](../titan/modules/events.mdx) — módulo do Titan construído sobre este pacote
- [common](./common.md) — utilitário irmão (`pLimit` alimenta o limitador de concorrência)
