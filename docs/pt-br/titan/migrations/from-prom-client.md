---
sidebar_position: 4
id: "pt-br/titan/migrations/from-prom-client"
slug: "/pt-br/docs/titan/migrations/from-prom-client"
title: "Migrando do prom-client"
description: "Substituindo o prom-client pelo titan-metrics."
locale: "pt-br"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# Migrando do prom-client {#from-prom-client}

Este guia é para aplicações que já utilizam o `prom-client` e desejam usar a instrumentação em processo e o armazenamento de séries temporais do Titan. O `titan-metrics` tem seu próprio registro; ele não é um wrapper sobre o `prom-client` nem uma implementação compatível com sua API. A exposição em texto é opcional. Verifique nomes de métricas, unidades, limites de buckets, rótulos e semântica de contadores antes de alterar um dashboard existente.

## Visão geral {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton fornecido via DI)  |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (conjunto diferente de métricas) |
| Registro personalizado por app            | `appName` no coletor; rótulos `app` explícitos em amostras personalizadas |
| (sem armazenamento integrado)             | Memória por padrão; adaptador SQL + conexão + esquema para persistência |
| (limpeza manual)                          | `retention: { maxAge: '7d' }` (automática)     |
| (rota de exposição manual)                | Rota HTTP da aplicação; Netron RPC é um protocolo diferente |

## Um exemplo concreto lado a lado {#a-side-by-side-concrete-example}

Suponha que atualmente você instrumenta um handler HTTP assim:

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

O exemplo do Titan registra um contador explícito. Para medir o tempo de execução de métodos, use
`recordTyped('histogram', ...)` ao redor da operação cuja duração você precisa medir:

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()` só registra depois que a instância é vinculada ao
`MetricsService` via `attachMetricsService(instance, service)` —
`forRoot()` não faz isso por você. O caminho imperativo `recordTyped`
(usando o serviço injetado) funciona sem nenhuma configuração adicional.
:::

Se você precisar do texto bruto do Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migração passo a passo {#step-by-step-migration}

### 1. Instale o módulo e mantenha o `prom-client` por enquanto {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Não desinstale o `prom-client` ainda — você vai removê-lo por último.

### 2. Inicialize o módulo {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` substitui `collectDefaultMetrics()` —
RSS, heap, CPU e uptime. (A latência do event loop não é integrada; registre
um gauge você mesmo se precisar dela.)

### 3. Migre uma métrica por vez {#3-migrate-one-metric-at-a-time}

Para cada contador / gauge / histograma existente, escreva o equivalente
no Titan:

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` é a API canônica — ela atualiza o registro do Prometheus
e a fila de histórico em uma única chamada. O histórico fica disponível para consulta após o flush;
rótulos `app` personalizados devem ser explícitos. O histórico de contadores contém as
observações fornecidas, e não o valor acumulado do registro.

### 4. Migre a rota de exposição {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. Remova o `prom-client` {#5-drop-prom-client}

Quando todos os `Counter` / `Gauge` / `Histogram` tiverem sido removidos:

```bash
pnpm remove prom-client
```

## Convenções de nomenclatura {#naming-conventions}

O `prom-client` usa `snake_case`. **O `titan-metrics` não
normaliza nomes de métricas** — `getPrometheusText()` emite o nome
exatamente como você o registrou. Nomes de métricas do Prometheus só podem
conter `[a-zA-Z0-9_:]`, portanto um nome com pontos como `users.created.total`
seria emitido literalmente e produziria uma exposição **inválida**.

Use `snake_case` no ponto da chamada:

| O que você registra      | Exposição no Prometheus     |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Os coletores integrados já seguem esse padrão (`rpc_requests_total`,
`heap_used_bytes`, …); siga-o para que suas métricas personalizadas sejam coletadas corretamente.

## Rótulos {#labels}

O mesmo conselho do `prom-client`: mantenha baixa a cardinalidade dos rótulos.

- **Bom:** `tier`, `region`, `status`, `route`, `version`.
- **Ruim:** `userId`, `requestId`, `email` — cada valor cria uma
  nova série temporal.

O `titan-metrics` aceitará tranquilamente rótulos de alta cardinalidade e
o seu backend de armazenamento vai encher. A disciplina precisa estar nos pontos
de chamada.

## Histogramas {#histograms}

O `prom-client` permite definir buckets por histograma. Em vez disso, o `titan-metrics`
aplica um único conjunto de buckets **para todo o registro**: `recordTyped('histogram',
…)` registra com base nos buckets configurados no registro (um conjunto padrão,
a menos que o registro seja construído com um array `buckets` personalizado) —
não há argumento de bucket por chamada.

De cinco a dez buckets geralmente é o ideal. Cada bucket é uma série
temporal separada, portanto exagerar na quantidade de buckets tem um custo real.

## Métricas padrão {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (o registro é gerenciado pelo módulo; não há nada para passar) |
| heap / RSS / CPU / uptime      | Incluídos via `collection.process`; amostragem em `collection.interval` (padrão de 5s). Latência do event loop / GC / FDs não são integrados. |

## Persistência — a parte que o `prom-client` não faz {#persistence--the-bit-prom-client-doesnt-do}

O `titan-metrics` envia as amostras para o backend de armazenamento em uma
cadência fixa de 5s. Isso possibilita consultas de dentro da sua aplicação:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Casos de uso:

- **Console do operador** sem Prometheus.
- **Lógica de autodegradação** que lê suas próprias métricas.
- **Histórico SQL compartilhado** fornecendo um `PostgresMetricsStorage` com uma
  conexão Kysely e um esquema pertencentes à aplicação. `storage.type` não é uma URL
  nem uma configuração automática de replicação de frota.

O backend `'memory'` é limitado e volátil. Ele ainda consome CPU e memória;
seu limite de anel não restringe a cardinalidade de rótulos do registro independente.

## O que muda {#whats-different}

- **Registro e histórico separados.** A DI fornece um serviço para o módulo;
  os chamadores também podem construir instâncias independentes de `MetricsRegistry`. `appName`
  não cria um namespace de registro nem rerrotula amostras personalizadas.
- **`recordTyped` em vez de builders tipados.** Menos verboso,
  menos objetos pré-declarados, mas você perde a garantia em tempo de compilação
  de que o conjunto de rótulos corresponde à declaração.
- **O decorador `@Metrics()`** instrumenta automaticamente um método Netron com
  o conjunto fixo `rpc_requests_total` / `rpc_request_duration_seconds` /
  `rpc_errors_total`. Ele recebe apenas uma string opcional de rótulo de método
  e requer `attachMetricsService`. Ele grava apenas métricas de registro,
  não de histórico. `collection.rpc: true` não instala esse decorador nem middleware.

## Veja também {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — referência completa
- [Boas práticas / Observabilidade](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —
  envio store-and-forward para implantações offline/edge
