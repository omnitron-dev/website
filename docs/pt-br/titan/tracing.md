---
sidebar_position: 1
id: "pt-br/titan/tracing"
slug: "/pt-br/docs/titan/tracing"
title: "Rastreamento"
description: "Propagação de contexto de trace compatível com W3C, sem dependências."
locale: "pt-br"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Rastreamento {#tracing}

O Titan inclui uma camada mínima de rastreamento que transporta um contexto compatível com `traceparent` do W3C entre escopos assíncronos via `AsyncLocalStorage`. Nenhum SDK do OpenTelemetry é necessário.

Esta é a base. Para observabilidade completa (spans exportados para um coletor, exemplares, amostragem), adicione o [`titan-telemetry-relay`](./modules/telemetry-relay) ou sua própria integração OTel por cima.

## Superfície pública {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

O campo é `flags` (não `traceFlags`), e **não** há campo `traceState` — o tipo inclui apenas a parte identificadora do contexto de trace do W3C. Ele é imutável; produza filhos com `startSpan()` em vez de mutá-lo.

Constantes:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Lendo o contexto ativo {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Retorna `undefined` se nenhum trace estiver ativo no escopo assíncrono atual.

## Estabelecendo um contexto {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` instala `ctx` durante a execução de `fn` (síncrona ou assíncrona) via `AsyncLocalStorage` e, em seguida, restaura o contexto anterior. `makeTraceContext` é uma função auxiliar para construir um literal de contexto com `flags` padronizado como `SAMPLED`.

## Iniciando um span {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)` retorna um novo `TraceContext`: mesmo `traceId`, um novo `spanId` e `parentSpanId` definido como o span herdado. Se não existir um pai (nem um trace atual), ele cria um novo trace raiz. **Não** há ciclo de vida de span, atributos ou `end()` aqui — este módulo é apenas para propagação. Temporização, atributos e exportação de spans pertencem a uma camada de telemetria (o módulo relay ou um sink OTel) acima.

## Cabeçalho `traceparent` do W3C {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

O Netron usa esses helpers internamente para propagar o contexto de trace entre chamadas RPC.

## Propagação manual {#manual-propagation}

`AsyncLocalStorage` não propaga através de worker threads, fronteiras de fila ou algumas implementações de pool de Promises. Capture e restaure manualmente:

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## Antipadrões {#anti-patterns}

- **Ler o contexto de trace manualmente dentro da lógica de negócio.** Anula o propósito. Confie na propagação do framework; deixe o contexto de trace ser anexado automaticamente aos logs e às chamadas subsequentes.
- **IDs de trace em payloads de erro.** Erros carregam sua própria estrutura. A correlação de traces acontece no agregador de logs por `traceId`, e não passando o ID no erro.
- **Ignorar `withTrace` entre fronteiras assíncronas.** Um contexto de trace que não se propaga através de uma worker thread deixa o trabalho subsequente sem correlação. Capture e restaure.

→ Voltar para a [Visão geral do Titan](./overview.md).
