---
sidebar_position: 3
id: "pt-br/titan/best-practices/observability"
slug: "/pt-br/docs/titan/best-practices/observability"
title: "Observabilidade"
description: "Logs, métricas e traces — os três pilares e como usar cada um."
locale: "pt-br"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Observabilidade {#observability}

Três pilares, três propósitos:

| Pilar    | Responde a                                                      | Custo por evento |
| -------- | --------------------------------------------------------------- | ---------------- |
| Logs     | "O que aconteceu?" — contexto exato de um evento                | Mais alto        |
| Métricas | "Quanto, com que frequência?" — agregações sobre vários eventos | Mais baixo       |
| Traces   | "Como o trabalho fluiu?" — relação entre eventos                | Médio            |

Cada pilar responde a uma pergunta que os outros não conseguem. Você precisa dos três.

## Logs {#logs}

Para todo evento que você possa precisar investigar um dia. Estruturados,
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

- Registrar logs em loops intensos sem amostragem.
- Registrar segredos nos logs (use um `RedactionProcessor`).
- Registrar objetos sem limite de tamanho — eles acabam ficando com vários megabytes.

→ Veja [Logs](../logging/overview.md).

## Métricas {#metrics}

Para toda quantidade que você queira exibir em gráficos, usar em alertas ou
consultar de forma agregada.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Três tipos de métricas:

- **Counter** — cresce de forma monotônica. Contagem total de eventos.
- **Gauge** — valor em um instante específico. Tamanho atual, conexões atuais.
- **Histogram** — distribuição de valores. Latências, tamanhos.

A cardinalidade importa: cada combinação única de valores de rótulos cria uma
série temporal separada. `tier=basic|pro|enterprise` é aceitável (3 séries);
`userId=…` não é (milhões de séries).

→ Veja [titan-metrics](../modules/metrics).

## Traces {#traces}

Para descobrir qual chamada a qual serviço causou a lentidão ou a falha. Um
trace por requisição, spans para suboperações.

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

- Chamadas RPC de entrada (o Netron faz isso automaticamente).
- Chamadas HTTP / de banco de dados de saída (sua responsabilidade).
- Unidades longas de trabalho que podem falhar.

→ Veja [Tracing](../tracing.md).

## O que instrumentar {#what-to-instrument}

Um serviço canônico expõe:

| Sinal                                  | Tipo      | Motivo                               |
| -------------------------------------- | --------- | ------------------------------------ |
| `rpc_requests_total{method,status}`    | Counter   | Vazão, taxa de erro                  |
| `rpc_request_duration_seconds{method}` | Histogram | Distribuição de latência             |
| `db.query.duration_ms{table}`          | Histogram | Latência de cauda do banco de dados  |
| `outbound.duration_ms{provider}`       | Histogram | Desempenho de terceiros              |
| `cache.hit_rate{cache}`                | Gauge     | Eficácia do cache                    |
| `app.active_connections{transport}`    | Gauge     | Utilização de recursos               |
| `lifecycle.boot_ms`                    | Histogram | SLA de inicialização                 |

O par `rpc_requests_total` / `rpc_request_duration_seconds` é emitido
automaticamente pelo `titan-metrics` (observação: as durações são em
**segundos**, seguindo a convenção do Prometheus). Os demais são nomes
ilustrativos para sinais que você conecta por serviço. Métricas customizadas
servem para quantidades específicas do domínio.

## Política de alertas {#alerting-policy}

Crie alertas para:

- **Taxa de erro** — `rpc_requests_total{status=error}` dividido por
  `rpc_requests_total` excede o limite.
- **Latência** — p99 de `rpc_request_duration_seconds` > SLO.
- **Esgotamento de recursos** — pool de conexões cheio, profundidade de fila alta.
- **Saúde** — readiness alternando para `unhealthy`.

Não crie alertas para:

- Linhas de log individuais (use logs para investigação, não para alertas).
- Mudanças na taxa de counters que não sejam erros (mudanças em nível info
  não devem acionar ninguém).
- Desvios cosméticos (um aumento de 5% na latência é ruído normal).

## Correlação {#correlation}

Os três pilares se correlacionam por meio de identificadores compartilhados:

- **`traceId`** — o mesmo em cada linha de log e em cada span de um trace.
- **`service` / `method`** — rótulos em métricas, campos em logs.
- **`userId` / `requestId`** — campos em logs e atributos de spans.

Na prática: uma requisição lenta no seu dashboard (métrica) tem um `traceId`;
busque o trace (spans) para ver onde o tempo foi gasto; busque os logs pelo
`traceId` para ver o que aconteceu em cada span.

## Antipadrões {#anti-patterns}

- **Um único pilar.** Apenas logs: não dá para agregar. Apenas métricas:
  não dá para investigar. Apenas traces: não dá para quantificar. Use os três.
- **Logs como métricas.** Contar `grep error /var/log/app.log` é lento, frágil e
  sujeito a perdas. Emita um counter; crie alertas sobre o counter.
- **Métricas como logs.** Uma métrica com um rótulo `userId` é uma série
  temporal de alta cardinalidade que sobrecarrega o backend de métricas.
  Use logs para dados por usuário.
- **Tracing sem amostragem.** Todo span acaba indo para o coletor; o custo é
  real. Faça amostragem em escala (o relay cuida disso).
