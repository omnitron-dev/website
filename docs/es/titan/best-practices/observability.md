---
sidebar_position: 3
id: "es/titan/best-practices/observability"
slug: "/es/docs/titan/best-practices/observability"
title: "Observabilidad"
description: "Logs, métricas y trazas: los tres pilares y cómo usar cada uno."
locale: "es"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "5af01d4b42502ae1"
---

# Observabilidad {#observability}

Tres pilares, tres propósitos:

| Pilar    | Responde a                                                      | Costo por evento |
| -------- | --------------------------------------------------------------- | ---------------- |
| Logs     | "¿Qué ocurrió?" — contexto exacto de un único evento            | El más alto      |
| Métricas | "¿Cuánto, con qué frecuencia?" — agregados sobre muchos eventos | El más bajo      |
| Trazas   | "¿Cómo fluyó el trabajo?" — relación entre eventos              | Medio            |

Cada pilar responde a una pregunta que los demás no pueden responder. Necesitas los tres.

## Registros (logs) {#logs}

Para cada evento que algún día necesites investigar. Estructurados, contextuales y con el nivel adecuado.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

No hagas lo siguiente:

- Registrar logs en bucles intensivos sin muestreo.
- Registrar secretos (usa un `RedactionProcessor`).
- Registrar objetos sin un tamaño acotado; terminan ocupando megabytes.

→ Consulta [Registro de logs](../logging/overview.md).

## Métricas {#metrics}

Para cada magnitud que quieras graficar, usar en alertas o consultar de forma agregada.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Tres tipos de métricas:

- **Counter** (contador): crece de forma monótona. Conteo total de eventos.
- **Gauge** (medidor): valor en un instante determinado. Tamaño actual, conexiones activas.
- **Histogram** (histograma): distribución de valores. Latencias, tamaños.

La cardinalidad importa: cada combinación única de valores de etiquetas crea una serie temporal independiente. `tier=basic|pro|enterprise` es adecuado (3 series); `userId=…` no lo es (millones de series).

→ Consulta [titan-metrics](../modules/metrics).

## Trazas {#traces}

Para descubrir qué llamada a qué servicio provocó la lentitud o el fallo. Una traza por solicitud y spans para las suboperaciones.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

No crees un span para cada llamada a función. Crea spans para:

- Llamadas RPC / HTTP entrantes (conecta `extractTraceparent(req.headers)` + `withTrace` en tu middleware de entrada; Netron no extrae automáticamente `traceparent` en `v0.4.51`).
- Llamadas HTTP / BD / RPC salientes (inyecta `formatTraceparent(currentTrace())` de forma explícita).
- Unidades de trabajo prolongadas que puedan fallar.

→ Consulta [Trazas](../tracing.md).

## Qué instrumentar {#what-to-instrument}

Un servicio canónico expone:

| Señal                                  | Tipo      | Motivo                                    |
| -------------------------------------- | --------- | ----------------------------------------- |
| `rpc_requests_total{method,status}`    | Counter   | Rendimiento (throughput), tasa de errores |
| `rpc_request_duration_seconds{method}` | Histogram | Distribución de latencia                  |
| `db.query.duration_ms{table}`          | Histogram | Latencia de cola de la base de datos      |
| `outbound.duration_ms{provider}`       | Histogram | Rendimiento de terceros                   |
| `cache.hit_rate{cache}`                | Gauge     | Eficacia de la caché                      |
| `app.active_connections{transport}`    | Gauge     | Utilización de recursos                   |
| `lifecycle.boot_ms`                    | Histogram | SLA de arranque                           |

El par `rpc_requests_total` / `rpc_request_duration_seconds` es emitido por `titan-metrics` para los métodos decorados con `@TrackMetrics` de `@omnitron-dev/titan-metrics` (no de forma automática para métodos RPC sin decorar; ten en cuenta que las duraciones se expresan en **segundos**, siguiendo la convención de Prometheus). El resto son nombres ilustrativos de señales que conectas por servicio. Las métricas personalizadas se utilizan para magnitudes específicas del dominio.

## Política de alertas {#alerting-policy}

Genera alertas sobre:

- **Tasa de errores**: `rpc_requests_total{status=error}` dividido entre `rpc_requests_total` supera el umbral.
- **Latencia**: p99 de `rpc_request_duration_seconds` > SLO.
- **Agotamiento de recursos**: pool de conexiones lleno, profundidad de cola elevada.
- **Salud**: estado de disponibilidad (readiness) pasando a `unhealthy`.

No generes alertas sobre:

- Líneas de log individuales (usa los logs para investigar, no para alertar).
- Cambios en la tasa de contadores que no sean errores (los cambios de nivel informativo no deben despertar a nadie de guardia).
- Desviaciones cosméticas (un aumento del 5 % en la latencia es ruido normal).

## Correlación {#correlation}

Los tres pilares se correlacionan mediante identificadores compartidos:

- **`traceId`**: es el mismo en cada línea de log y en cada span de una misma traza.
- **`service` / `method`**: etiquetas en las métricas y campos en los logs.
- **`userId` / `requestId`**: campos en los logs y atributos de los spans.

En la práctica: una solicitud lenta en tu panel (métrica) tiene un `traceId`; consulta la traza (spans) para ver dónde se consumió el tiempo; consulta los logs por `traceId` para ver qué ocurrió en cada span.

## Antipatrones {#anti-patterns}

- **Un solo pilar.** Solo logs: no puedes agregar. Solo métricas: no puedes investigar. Solo trazas: no puedes cuantificar. Usa los tres.
- **Logs como métricas.** Contar con `grep error /var/log/app.log` es lento, frágil y propenso a pérdidas. Emite un contador y genera alertas sobre el contador.
- **Métricas como logs.** Una métrica con una etiqueta `userId` es una serie temporal de alta cardinalidad que desborda el backend de métricas. Usa logs para los datos por usuario.
- **Trazado sin muestreo.** Cada span termina en el colector; el costo es real. Aplica muestreo a escala (el relay se encarga de esto).
