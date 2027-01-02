---
sidebar_position: 1
id: "pt-br/titan/tracing"
slug: "/pt-br/docs/titan/tracing"
title: "Rastreamento"
description: "Propagação de contexto de rastreamento compatível com W3C, sem dependências."
locale: "pt-br"
canonicalId: "titan/tracing"
canonicalSha256: "ac8177a7643971ff"
---

# Rastreamento {#tracing}

O Titan inclui uma camada mínima de rastreamento que transporta um contexto
compatível com `traceparent` do W3C entre escopos assíncronos por meio de `AsyncLocalStorage`.
Nenhum SDK do OpenTelemetry é necessário.

Esta é a base. Para observabilidade completa (spans exportados para um
coletor, exemplares, amostragem), adicione o
[`titan-telemetry-relay`](./modules/telemetry-relay) ou sua própria
integração com OTel por cima.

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
`traceState` — o tipo inclui apenas a parte de identificação do
contexto de rastreamento W3C. Ele é imutável; produza filhos com
`startSpan()` em vez de modificá-lo.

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
`makeTraceContext` é um utilitário de conveniência para construir um literal de contexto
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

`startSpan(parent?)` retorna um novo `TraceContext`: o mesmo `traceId`,
um novo `spanId` e `parentSpanId` definido para o span herdado. Se nenhum
pai (nem rastreamento atual) existir, ele cria um novo rastreamento raiz.
**Não** há ciclo de vida de span, atributos ou `end()` aqui — este
módulo é apenas para propagação. Temporização, atributos e exportação de spans pertencem a
uma camada de telemetria (o módulo de relay ou um sink OTel) por cima.

## Cabeçalho `traceparent` do W3C {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Na versão `v0.4.48`, `@omnitron-dev/titan/tracing` é uma primitiva de propagação
autônoma — o Netron **não** extrai nem injeta cabeçalhos `traceparent` automaticamente
em chamadas RPC. Conecte `extractTraceparent(req.headers)` + `withTrace`
no seu middleware HTTP e anexe `formatTraceparent(currentTrace())` nas
chamadas de saída ao propagar rastreamentos entre limites de processo.

## Propagação manual {#manual-propagation}

`AsyncLocalStorage` não se propaga entre worker threads,
limites de filas ou algumas implementações de pool de Promises. Capture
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

- **Ler o contexto de rastreamento manualmente dentro da lógica de negócios.**
  Anula o propósito. Conecte `extractTraceparent` / `withTrace` uma única vez na
  fronteira de entrada e `formatTraceparent(currentTrace())` no seu wrapper de
  transporte de saída para que os métodos de negócio permaneçam agnósticos ao rastreamento.
- **IDs de rastreamento em payloads de erro.** Os erros carregam sua própria
  estrutura. A correlação de rastreamento acontece no agregador de logs pelo
  `traceId`, não passando o ID no erro.
- **Ignorar `withTrace` entre limites assíncronos.** Um contexto de
  rastreamento que não se propaga por uma worker thread deixa
  o trabalho subsequente sem correlação. Capture e restaure.

→ Voltar para a [Visão geral do Titan](./overview.md).
