---
sidebar_position: 1
id: "pt-br/titan/tracing"
slug: "/pt-br/docs/titan/tracing"
title: "Rastreamento"
description: "Propagação de contexto de rastreamento compatível com W3C, zero dependências."
locale: "pt-br"
canonicalId: "titan/tracing"
canonicalSha256: "e869e14c9f8a9f2f"
---

# Rastreamento {#tracing}

O Titan oferece uma camada mínima de rastreamento que transporta um contexto
compatível com `traceparent` da W3C através de escopos assíncronos via `AsyncLocalStorage`.
Nenhum SDK do OpenTelemetry é necessário.

Esta é a base. Para rastreamento distribuído completo (spans exportados para um
coletor, atributos de span, exemplares, amostragem), adicione um SDK e exportador
do OpenTelemetry por cima (observe que
[`titan-telemetry-relay`](./modules/telemetry-relay) retransmite logs, métricas,
eventos, integridade e alertas, em vez de spans de rastreamento).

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

O campo é `flags` (não `traceFlags`), e **não** há campo
`traceState` — o tipo traz apenas a parte identificadora do
contexto de rastreamento W3C. Ele é imutável; gere filhos com
`startSpan()` em vez de mutá-lo.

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

Retorna `undefined` se nenhum rastreamento estiver ativo no escopo
assíncrono atual.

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

`withTrace(ctx, fn)` instala `ctx` durante a execução de `fn` (síncrona ou
assíncrona) via `AsyncLocalStorage` e, em seguida, restaura o contexto anterior.
`makeTraceContext` é uma conveniência para construir um literal de contexto
com `flags` definido por padrão como `SAMPLED`.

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

`startSpan(parent?)` retorna um novo `TraceContext`: mesmo `traceId`,
um novo `spanId` e `parentSpanId` definido como o span herdado. Se não
existir nenhum pai (nem rastreamento atual), ele cria um novo rastreamento raiz.
**Não** há ciclo de vida de span, atributos ou `end()` aqui — este
módulo é apenas para propagação. Temporização de spans, atributos, amostragem e
exportação para coletor pertencem a um SDK/exportador do OpenTelemetry adicionado por cima
(`titan-telemetry-relay` lida com logs, métricas, eventos, integridade e alertas,
não com spans de rastreamento).

## Cabeçalho `traceparent` da W3C {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Na versão `v0.4.51`, `@omnitron-dev/titan/tracing` é uma primitiva de propagação
autônoma — o Netron **não** extrai nem injeta automaticamente cabeçalhos `traceparent`
entre chamadas RPC. Conecte `extractTraceparent(req.headers)` + `withTrace`
no seu middleware HTTP e anexe `formatTraceparent(currentTrace())` em
chamadas de saída ao propagar rastreamentos entre fronteiras de processo.

## Propagação manual {#manual-propagation}

`AsyncLocalStorage` não propaga entre worker threads,
fronteiras de fila ou algumas implementações de pool de Promises. Capture
e restaure manualmente:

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

- **Ler o contexto de rastreamento manualmente dentro da lógica de negócio.**
  Anula o propósito. Conecte `extractTraceparent` / `withTrace` uma única vez na
  fronteira de entrada e `formatTraceparent(currentTrace())` no seu wrapper de
  transporte de saída para que os métodos de negócio permaneçam agnósticos ao rastreamento.
- **IDs de rastreamento em payloads de erro.** Erros carregam sua própria
  estrutura. A correlação de rastreamento acontece no agregador de logs por
  `traceId`, e não passando o ID no erro.
- **Ignorar `withTrace` entre fronteiras assíncronas.** Um contexto de
  rastreamento que não se propaga por uma worker thread deixa
  o trabalho posterior sem correlação. Capture e restaure.

→ Voltar para a [Visão geral do Titan](./overview.md).
