---
sidebar_position: 4
id: "es/titan/recipes/observability-stack"
slug: "/es/docs/titan/recipes/observability-stack"
title: "Stack de observabilidad"
description: "Logs, métricas, trazas y estado de salud: recopilados y enviados a través del relay de telemetría."
locale: "es"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Stack de observabilidad {#observability-stack}

Compón las señales que necesita la aplicación: logs estructurados, métricas
explícitas, contexto de traza y comprobaciones de estado de salud basadas en pull.
El relay de telemetría opcional mueve los registros proporcionados por la aplicación
a un sumidero (sink) proporcionado por la aplicación. Ninguno de estos módulos
instala automáticamente un backend de observabilidad externo.

## Estructura {#shape}

| Componente | Lo que obtiene la aplicación | Lo que proporciona la aplicación |
| --- | --- | --- |
| Logger | Logs estructurados de Pino, procesadores y transportes | Destinos y cualquier procesador de contexto de traza |
| Metrics | Registro, muestras de proceso, cola de historial y adaptadores de almacenamiento | Instrumentación de negocio/RPC, etiquetas `app` personalizadas y conexión/esquema SQL |
| Tracing | Contexto de traza y propagación de ámbito asíncrono | Registro/exportación de spans si es necesario |
| Health | Resultados de indicadores y servicio Netron RPC opcional | Rutas de sonda HTTP y cualquier comprobación de dependencias personalizada |
| Relay | Búfer acotado, WAL opcional, manejo de reintentos/confirmaciones (ack) | Puentes desde señales, transporte autenticado y sumidero duradero |

## Arquitectura {#architecture}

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

Las flechas etiquetadas como configuradas o explícitas requieren código de la
aplicación. El contexto de traza por sí solo no es un span de duración exportado;
el historial de métricas no se rellena leyendo el registro.

## `AppModule` — lado del productor {#appmodule--producer-side}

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

Esto inicia la recopilación de procesos locales cuando se crea el proveedor de
métricas. El historial en memoria desaparece al reiniciar. Para obtener persistencia,
proporciona el adaptador SQL, la conexión y el esquema descritos en
[almacenamiento de métricas](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` y `collection.custom` no controlan la instrumentación en tiempo de ejecución.

## Conexión del relay de telemetría {#wiring-the-telemetry-relay}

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

Utiliza un ID de nodo estable y un directorio persistente. `record` inicialmente
admite los datos en memoria; las escrituras en el WAL ocurren al hacer flush. Los
fallos antes de ese límite, los descartes por búfer acotado y la expulsión de
segmentos del WAL pueden provocar pérdida de registros. Inspecciona `stats()` para
detectar estas condiciones. Un WAL está habilitado de forma predeterminada para los
roles producer/both; `wal: false` lo deshabilita. El relay no tiene un transporte
Netron integrado ni un puente para logger/métricas.

## Pod agregador {#aggregator-pod}

Implementa `TelemetryAggregator.ingest(nodeId, entries)` y `query(filter)`, luego
pasa el objeto a `relay.setAggregator(...)`. Un manejador receptor autenticado
llama a `relay.receive(nodeId, entries)`; el relay no abre ningún puerto.

Devuelve el recuento confirmado únicamente después de la escritura duradera
requerida. Los lotes reintentados pueden repetir registros, por lo que debes
desduplicar los IDs de entrada estables por cada productor autenticado. Una
confirmación parcial retiene todo el snapshot para su reintento. No hay
exportadores empaquetados para OTLP, Loki, Tempo o escritura remota de Prometheus;
el uso de esos protocolos requiere una implementación de sumidero independiente.

## Propagación de trazas en tu código {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` crea el contexto; `withTrace` lo delimita al trabajo asíncrono. Netron
transporta ese contexto a través de las llamadas RPC compatibles. Leer
`currentTrace()` en un procesador de logger puede adjuntar los IDs de manera
consistente. Esto no mide la duración de los spans ni envía una traza a un
recopilador externo.

## Un servicio instrumentado típico {#a-typical-instrumented-service}

Este wrapper puede ser invocado por un servicio alrededor de la operación que desea medir:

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

Mantén los valores de `method` acotados. `recordTyped` escribe tanto en el registro
como en la cola de historial; `await metrics.flush()` hace que las observaciones
aceptadas estén disponibles para las consultas de historial. Las observaciones de
contadores almacenadas aquí son incrementos, mientras que el registro expone su
suma acumulada. `@Metrics` es una ruta diferente: adjunta el servicio explícitamente
y espera una salida únicamente al registro.

## Notas de conexión entre módulos {#cross-module-wiring-notes}

| Aspecto | Límite |
| --- | --- |
| Medición de RPC | Instrumentación explícita; `collection.rpc` no instala ningún manejador automático |
| Sondas de salud | `isAlive()` devuelve true cuando se puede invocar; `isReady()` rechaza `unhealthy` y acepta `degraded`; el enrutamiento HTTP es código de la aplicación |
| Texto de métricas | `getPrometheusText()` es una exportación de registro opcional, independiente del historial SQL |
| Relay | La aplicación llama a los emisores o proporciona un puente; no hay suscripción automática a métricas/logs/spans |
| Entrega SQL frente a relay | La confirmación de métricas y la confirmación del relay son operaciones separadas; utiliza un outbox transaccional cuando su atomicidad sea importante |

## Lista de verificación para producción {#production-checklist}

- Verifica una observación personalizada a través de la ruta habitual de registro, flush y consulta.
- Comprueba las lecturas de pérdida/error en la cola y demuestra la recuperación tras reinicio para el almacén seleccionado.
- Verifica las rutas de sonda y la política de acceso desde un cliente real.
- Detén los productores antes de drenar el relay; deja tiempo para las escrituras pendientes.
- Prueba la confirmación del sumidero, los reintentos y el manejo de duplicados durante una interrupción simulada.
- Configura un scraper o un exportador externo solo cuando el despliegue lo necesite.

## Véase también {#see-also}

- [Logging / Descripción general](../logging/overview.md) y referencias por página
- [Trazado](../tracing.md) — referencia completa de primitivas de trazado
- [`titan-metrics`](../modules/metrics.mdx) — referencia completa de métricas
- [`titan-health`](../modules/health.mdx) — referencia completa de estado de salud
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — referencia del relay
- [Mejores prácticas / Observabilidad](../best-practices/observability.md)
