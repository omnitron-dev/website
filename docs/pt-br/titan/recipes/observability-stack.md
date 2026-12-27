---
sidebar_position: 4
id: "pt-br/titan/recipes/observability-stack"
slug: "/pt-br/docs/titan/recipes/observability-stack"
title: "Stack de observabilidade"
description: "Logs, métricas, traces e saúde — coletados e enviados pelo relay de telemetria."
locale: "pt-br"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Stack de observabilidade {#observability-stack}

Componha os sinais que a aplicação precisa: logs estruturados, métricas explícitas,
contexto de trace e verificações de saúde baseadas em pull. O relay de telemetria opcional move
registros fornecidos pela aplicação para um destino (sink) fornecido pela aplicação. Nenhum desses
módulos instala automaticamente um backend de observabilidade externo.

## Estrutura {#shape}

| Componente | O que a aplicação recebe | O que a aplicação fornece |
| --- | --- | --- |
| Logger | Logs estruturados do Pino, processadores e transportes | Destinos e qualquer processador de contexto de trace |
| Metrics | Registro (registry), amostras de processo, fila de histórico e adaptadores de armazenamento | Instrumentação de negócio/RPC, rótulos `app` personalizados e conexão/esquema SQL |
| Tracing | Contexto de trace e propagação de escopo assíncrono | Gravação/exportação de spans, se necessário |
| Health | Resultados de indicadores e serviço RPC do Netron opcional | Rotas de probe HTTP e quaisquer verificações de dependência personalizadas |
| Relay | Buffer limitado, WAL opcional, tratamento de retentativas e confirmações (ack) | Pontes a partir dos sinais, transporte autenticado e destino durável (sink) |

## Arquitetura {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

As setas rotuladas como configuradas ou explícitas exigem código da aplicação. O contexto de trace
por si só não é um span de duração exportado; o histórico de métricas não é preenchido
pela leitura do registro.

## `AppModule` — lado produtor {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Isso inicia a coleta local do processo quando o provedor de métricas é criado. O
histórico em memória desaparece ao reiniciar. Para persistência, forneça o adaptador SQL,
a conexão e o esquema descritos em [armazenamento de métricas](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` e `collection.custom` não controlam a instrumentação em tempo de execução.

## Conectando o relay de telemetria {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Use um ID de nó estável e um diretório persistente. `record` inicialmente admite os dados
em memória; as gravações no WAL ocorrem durante o flush. Falhas antes desse limite, descartes por buffer
limitado e remoção de segmentos do WAL podem causar perda de registros. Inspecione `stats()` para verificar essas
condições. Um WAL vem habilitado por padrão para os papéis producer/both; `wal: false`
o desabilita. O relay não possui transporte Netron integrado nem ponte para logger ou métricas.

## Pod agregador {#aggregator-pod}

Implemente `TelemetryAggregator.ingest(nodeId, entries)` e `query(filter)` e, em seguida,
passe o objeto para `relay.setAggregator(...)`. Um handler de recebimento autenticado
chama `relay.receive(nodeId, entries)`; o relay não abre nenhuma porta.

Retorne a contagem confirmada somente após a gravação durável necessária. Lotes
reenviados podem repetir registros, portanto desduplique os IDs de entrada estáveis por produtor
autenticado. Uma confirmação parcial retém todo o snapshot para nova tentativa. Não
há exportadores empacotados para OTLP, Loki, Tempo ou Prometheus remote-write; usar
esses protocolos requer uma implementação de destino (sink) separada.

## Propagação de trace no seu código {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` cria o contexto; `withTrace` limita seu escopo ao trabalho assíncrono. O Netron
transporta esse contexto entre chamadas RPC suportadas. Ler `currentTrace()` em um
processador de logger permite anexar IDs de forma consistente. Isso não mede a duração do span
nem envia um trace para um coletor externo.

## Um serviço instrumentado típico {#a-typical-instrumented-service}

Este wrapper pode ser chamado por um serviço ao redor da operação que ele deseja medir:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Mantenha os valores de `method` limitados. `recordTyped` grava tanto no registro quanto na
fila de histórico; `await metrics.flush()` torna as observações aceitas disponíveis para
consultas de histórico. As observações de contador armazenadas aqui são incrementos, enquanto o
registro expõe sua soma cumulativa. `@Metrics` é um caminho diferente: anexe o
serviço explicitamente e espere saída apenas no registro.

## Notas sobre a conexão entre módulos {#cross-module-wiring-notes}

| Aspecto | Limite |
| --- | --- |
| Medição de RPC | Instrumentação explícita; nenhum handler automático é instalado por `collection.rpc` |
| Probes de saúde | `isAlive()` retorna verdadeiro quando invocável; `isReady()` rejeita `unhealthy` e aceita `degraded`; o roteamento HTTP fica no código da aplicação |
| Texto de métricas | `getPrometheusText()` é uma exportação opcional do registro, separada do histórico SQL |
| Relay | A aplicação chama os emissores ou fornece uma ponte; não há inscrição automática em métricas/logs/spans |
| Entrega via SQL vs. relay | O commit de métricas e a confirmação do relay são operações separadas; use um outbox transacional quando a atomicidade entre eles for importante |

## Checklist de produção {#production-checklist}

- Verifique uma observação personalizada percorrendo o fluxo normal de gravação, flush e consulta.
- Verifique as leituras de perda/erro da fila e valide a recuperação após reinicialização para o armazenamento selecionado.
- Verifique as rotas de probe e a política de acesso a partir de um cliente real.
- Pare os produtores antes de drenar o relay; reserve tempo para as gravações pendentes.
- Teste a confirmação do destino (sink), as retentativas e o tratamento de duplicatas durante uma indisponibilidade simulada.
- Configure um scraper ou um exportador externo apenas quando a implantação precisar.

## Veja também {#see-also}

- [Logging / Visão geral](../logging/overview.md) e referências por página
- [Tracing](../tracing.md) — referência completa das primitivas de tracing
- [`titan-metrics`](../modules/metrics.mdx) — referência completa de métricas
- [`titan-health`](../modules/health.mdx) — referência completa de saúde
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — referência do relay
- [Boas práticas / Observabilidade](../best-practices/observability.md)
