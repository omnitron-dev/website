---
sidebar_position: 3
id: "pt-br/titan/best-practices/observability"
slug: "/pt-br/docs/titan/best-practices/observability"
title: "Observabilidade"
description: "Logs, métricas, traces — os três pilares e como usar cada um."
locale: "pt-br"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "4383fb4b669e4644"
---

# Observabilidade {#observability}

Três pilares, três propósitos:

| Pilar    | Responde                                                        | Custo por evento |
| -------- | --------------------------------------------------------------- | ---------------- |
| Logs     | "O que aconteceu?" — contexto exato de um evento                | Mais alto        |
| Métricas | "Quanto, com que frequência?" — agregações sobre muitos eventos | Mais baixo       |
| Traces   | "Como o trabalho fluiu?" — relação entre eventos                | Médio            |

Cada pilar responde a uma pergunta que os outros não conseguem. Você precisa dos três.

## Logs {#logs}

Para todo evento que você possa precisar investigar algum dia. Estruturados,
contextuais e com o nível adequado.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Não faça:

- Registrar logs em loops intensos sem amostragem (*sampling*).
- Registrar segredos (use um `RedactionProcessor`).
- Registrar objetos sem limite de tamanho — eles acabam ficando com megabytes.

→ Veja [Logs](../logging/overview.md).

## Métricas {#metrics}

Para toda quantidade que você queira exibir em gráficos, configurar alertas ou consultar de forma
agregada.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Três tipos de métricas:

- **Counter** — monotonicamente crescente. Contagem total de eventos.
- **Gauge** — valor pontual no tempo. Tamanho atual, conexões atuais.
- **Histogram** — distribuição de valores. Latências, tamanhos.

A cardinalidade importa: cada combinação única de valores de rótulos (*labels*)
cria uma série temporal separada. `tier=basic|pro|enterprise` não tem problema
(3 séries); `userId=…` tem (milhões de séries).

→ Veja [titan-metrics](../modules/metrics).

## Traces {#traces}

Para descobrir qual chamada para qual serviço causou a lentidão ou a
falha. Um trace por requisição, spans para suboperações.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Não crie spans para toda chamada de função. Crie spans para:

- Chamadas RPC / HTTP de entrada (conecte `extractTraceparent(req.headers)` +
  `withTrace` no seu middleware de entrada — o Netron não extrai automaticamente
  `traceparent` na `v0.4.48`).
- Chamadas HTTP / DB / RPC de saída (injete `formatTraceparent(currentTrace())`
  explicitamente).
- Unidades longas de trabalho que podem falhar.

→ Veja [Tracing](../tracing.md).

## O que instrumentar {#what-to-instrument}

Um serviço canônico expõe:

| Sinal                                          | Tipo      | Por quê                             |
| ---------------------------------------------- | --------- | ----------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Vazão (throughput), taxa de erros   |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribuição de latência            |
| `db.query.duration_ms{table}`                  | Histogram | Latência de cauda do banco de dados |
| `outbound.duration_ms{provider}`               | Histogram | Desempenho de terceiros             |
| `cache.hit_rate{cache}`                        | Gauge     | Efetividade do cache                |
| `app.active_connections{transport}`            | Gauge     | Utilização de recursos              |
| `lifecycle.boot_ms`                            | Histogram | SLA de inicialização (boot)         |

O par `rpc_requests_total` / `rpc_request_duration_seconds` é
emitido pelo `titan-metrics` para métodos decorados com `@TrackMetrics`
de `@omnitron-dev/titan-metrics` (não automaticamente para métodos RPC
sem o decorador; observe que as durações estão em **segundos**, seguindo a
convenção do Prometheus). Os demais são nomes ilustrativos para sinais que você
conecta por serviço. Métricas customizadas servem para quantidades específicas de domínio.

## Política de alertas {#alerting-policy}

Crie alertas para:

- **Taxa de erros** — `rpc_requests_total{status=error}` dividido por
  `rpc_requests_total` excede o limite.
- **Latência** — p99 de `rpc_request_duration_seconds` > SLO.
- **Esgotamento de recursos** — pool de conexões cheio, profundidade da fila alta.
- **Saúde** — prontidão (*readiness*) mudando para `unhealthy`.

Não crie alertas para:

- Linhas de log individuais (use logs para investigação, não para alertas).
- Mudanças na taxa de counters que não são erros (mudanças de nível info não
  acionam ninguém de plantão).
- Desvios cosméticos (um aumento de 5% na latência é ruído normal).

## Correlação {#correlation}

Os três pilares se correlacionam por meio de identificadores compartilhados:

- **`traceId`** — o mesmo em cada linha de log e em cada span de um mesmo
  trace.
- **`service` / `method`** — rótulos em métricas, campos em logs.
- **`userId` / `requestId`** — campos em logs e atributos de span.

Na prática: uma requisição lenta no seu painel (métrica) tem um
`traceId`; busque o trace (spans) para ver onde o tempo foi gasto; busque
os logs pelo `traceId` para ver o que aconteceu em cada span.

## Antipadrões {#anti-patterns}

- **Um único pilar.** Só logs: não dá para agregar. Só métricas:
  não dá para investigar. Só traces: não dá para quantificar. Use os três.
- **Logs como métricas.** Contar `grep error /var/log/app.log` é
  lento, frágil e sujeito a perdas. Emita um counter; alerte sobre o counter.
- **Métricas como logs.** Uma métrica com um rótulo `userId` é uma
  série temporal de alta cardinalidade que sobrecarrega o backend de métricas.
  Use logs para dados por usuário.
- **Tracing sem amostragem.** Todo span acaba indo para o
  coletor; o custo é real. Faça amostragem em escala (o relay cuida
  disso).
