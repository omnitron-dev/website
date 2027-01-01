---
sidebar_position: 3
id: "es/titan/best-practices/observability"
slug: "/es/docs/titan/best-practices/observability"
title: "Observabilidad"
description: "Logs, métricas y trazas: los tres pilares y cómo usar cada uno."
locale: "es"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# Observabilidad {#observability}

Tres pilares, tres propósitos:

| Pilar    | Responde a                                                   | Costo por evento |
| -------- | ------------------------------------------------------------ | ---------------- |
| Logs     | "¿Qué ocurrió?" — contexto exacto de un único evento         | El más alto      |
| Métricas | "¿Cuánto, con qué frecuencia?" — agregados de muchos eventos | El más bajo      |
| Trazas   | "¿Cómo fluyó el trabajo?" — relación entre eventos           | Medio            |

Cada pilar responde a una pregunta que los demás no pueden responder. Necesitas los tres.

## Logs {#logs}

Para cada evento que algún día podrías necesitar investigar. Estructurados, contextuales y con el nivel adecuado.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Evita:

- Registrar logs en bucles ajustados sin muestreo.
- Registrar secretos en los logs (usa un `RedactionProcessor`).
- Registrar objetos sin límite de tamaño: terminan ocupando megabytes.

→ Consulta [Registro de logs](../logging/overview.md).

## Métricas {#metrics}

Para cada magnitud que quieras graficar, usar en alertas o consultar de forma agregada.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tres tipos de métricas:

- **Counter** — monótonamente creciente. Conteo total de eventos.
- **Gauge** — valor en un instante dado. Tamaño actual, conexiones actuales.
- **Histogram** — distribución de valores. Latencias, tamaños.

La cardinalidad importa: cada combinación única de valores de etiquetas crea una serie temporal independiente. `tier=basic|pro|enterprise` está bien (3 series); `userId=…` no lo está (millones de series).

→ Consulta [titan-metrics](../modules/metrics).

## Trazas {#traces}

Para identificar qué llamada a qué servicio causó la lentitud o el fallo. Una traza por solicitud y spans para las suboperaciones.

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

- Llamadas RPC / HTTP entrantes (conecta `extractTraceparent(req.headers)` + `withTrace` en tu middleware de entrada; Netron no extrae automáticamente `traceparent` en `v0.4.46`).
- Llamadas HTTP / DB / RPC salientes (inyecta `formatTraceparent(currentTrace())` explícitamente).
- Unidades de trabajo prolongadas que puedan fallar.

→ Consulta [Trazabilidad](../tracing.md).

## Qué instrumentar {#what-to-instrument}

Un servicio canónico expone:

| Señal                                   | Tipo      | Motivo                                    |
| --------------------------------------- | --------- | ----------------------------------------- |
| `rpc_requests_total{method,status}`     | Counter   | Rendimiento (throughput), tasa de errores |
| `rpc_request_duration_seconds{method}`  | Histogram | Distribución de latencia                  |
| `db.query.duration_ms{table}`           | Histogram | Latencia de cola en base de datos         |
| `outbound.duration_ms{provider}`        | Histogram | Rendimiento de terceros                   |
| `cache.hit_rate{cache}`                 | Gauge     | Efectividad de la caché                   |
| `app.active_connections{transport}`     | Gauge     | Utilización de recursos                   |
| `lifecycle.boot_ms`                     | Histogram | SLA de arranque                           |

El par `rpc_requests_total` / `rpc_request_duration_seconds` es emitido automáticamente por `titan-metrics` (nota: las duraciones están en **segundos**, siguiendo la convención de Prometheus). El resto son nombres ilustrativos para señales que conectas por servicio. Las métricas personalizadas están destinadas a magnitudes específicas del dominio.

## Política de alertas {#alerting-policy}

Genera alertas sobre:

- **Tasa de errores** — `rpc_requests_total{status=error}` dividido por `rpc_requests_total` supera el umbral.
- **Latencia** — p99 de `rpc_request_duration_seconds` > SLO.
- **Agotamiento de recursos** — pool de conexiones lleno, profundidad de cola alta.
- **Salud** — preparación (`readiness`) cambiando a `unhealthy`.

No generes alertas sobre:

- Líneas de log individuales (usa los logs para investigar, no para alertar).
- Cambios en la tasa de contadores que no sean errores (los cambios de nivel informativo no deben despertar a nadie).
- Desviaciones cosméticas (un aumento del 5 % en la latencia es ruido normal).

## Correlación {#correlation}

Los tres pilares se correlacionan mediante identificadores compartidos:

- **`traceId`** — igual en cada línea de log y en cada span de una misma traza.
- **`service` / `method`** — etiquetas en métricas, campos en logs.
- **`userId` / `requestId`** — campos en logs y atributos en spans.

En la práctica: una solicitud lenta en tu panel (métrica) tiene un `traceId`; consulta la traza (spans) para ver dónde se consumió el tiempo; consulta los logs por `traceId` para ver qué ocurrió en cada span.

## Antipatrones {#anti-patterns}

- **Un solo pilar.** Solo logs: no puedes agregar. Solo métricas: no puedes investigar. Solo trazas: no puedes cuantificar. Usa los tres.
- **Logs como métricas.** Contar con `grep error /var/log/app.log` es lento, frágil y propenso a pérdidas. Emite un contador y genera alertas sobre él.
- **Métricas como logs.** Una métrica con la etiqueta `userId` es una serie temporal de alta cardinalidad que hace explotar el backend de métricas. Usa logs para datos por usuario.
- **Trazabilidad sin muestreo.** Cada span termina en el colector; el costo es real. Aplica muestreo a escala (el relay se encarga de esto).
