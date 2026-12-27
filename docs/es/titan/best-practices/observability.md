---
sidebar_position: 3
id: "es/titan/best-practices/observability"
slug: "/es/docs/titan/best-practices/observability"
title: "Observabilidad"
description: "Registros, métricas y trazas: los tres pilares y cómo usar cada uno."
locale: "es"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Observabilidad {#observability}

Tres pilares, tres propósitos:

| Pilar     | Responde a                                                      | Costo por evento |
| --------- | --------------------------------------------------------------- | ---------------- |
| Registros | "¿Qué ocurrió?" — contexto exacto de un único evento            | El más alto      |
| Métricas  | "¿Cuánto, con qué frecuencia?" — agregados sobre muchos eventos | El más bajo      |
| Trazas    | "¿Cómo fluyó el trabajo?" — relación entre eventos              | Medio            |

Cada pilar responde una pregunta que los demás no pueden responder. Necesitas los tres.

## Registros {#logs}

Para cada evento que podrías necesitar investigar algún día. Estructurados,
contextuales y con el nivel adecuado.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Evita:

- Registrar en bucles ajustados sin muestreo.
- Registrar secretos (usa un `RedactionProcessor`).
- Registrar objetos sin un tamaño acotado: terminan ocupando megabytes.

→ Consulta [Registro (Logging)](../logging/overview.md).

## Métricas {#metrics}

Para cada magnitud que quieras graficar, usar en alertas o consultar de forma
agregada.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tres tipos de métricas:

- **Counter** (contador) — aumenta de forma monótona. Conteo total de eventos.
- **Gauge** (medidor) — valor en un punto en el tiempo. Tamaño actual, conexiones actuales.
- **Histogram** (histograma) — distribución de valores. Latencias, tamaños.

La cardinalidad importa: cada combinación única de valores de etiqueta
crea una serie temporal independiente. `tier=basic|pro|enterprise` está bien
(3 series); `userId=…` no (millones de series).

→ Consulta [titan-metrics](../modules/metrics).

## Trazas {#traces}

Para encontrar qué llamada a qué servicio causó la lentitud o el
fallo. Una traza por solicitud y spans para las suboperaciones.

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

- Llamadas RPC entrantes (Netron lo hace automáticamente).
- Llamadas HTTP / DB salientes (es tu responsabilidad).
- Unidades de trabajo largas que pueden fallar.

→ Consulta [Trazado](../tracing.md).

## Qué instrumentar {#what-to-instrument}

Un servicio canónico expone:

| Señal                                          | Tipo      | Por qué                                 |
| ---------------------------------------------- | --------- | --------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Rendimiento (throughput), tasa de error |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribución de latencia                |
| `db.query.duration_ms{table}`                  | Histogram | Latencia de cola de la base de datos    |
| `outbound.duration_ms{provider}`               | Histogram | Rendimiento de terceros                 |
| `cache.hit_rate{cache}`                        | Gauge     | Efectividad de la caché                 |
| `app.active_connections{transport}`            | Gauge     | Utilización de recursos                 |
| `lifecycle.boot_ms`                            | Histogram | SLA de arranque                         |

El par `rpc_requests_total` / `rpc_request_duration_seconds` se emite
automáticamente desde `titan-metrics` (nota: las duraciones están en **segundos**,
siguiendo la convención de Prometheus). El resto son nombres ilustrativos para
señales que conectas por servicio. Las métricas personalizadas son para
magnitudes específicas del dominio.

## Política de alertas {#alerting-policy}

Configura alertas para:

- **Tasa de error** — `rpc_requests_total{status=error}` dividido entre
  `rpc_requests_total` supera el umbral.
- **Latencia** — p99 de `rpc_request_duration_seconds` > SLO.
- **Agotamiento de recursos** — pool de conexiones lleno, profundidad de cola alta.
- **Salud** — la verificación de disponibilidad (*readiness*) cambia a `unhealthy`.

No configures alertas para:

- Líneas de registro individuales (usa los registros para investigar, no para alertar).
- Cambios en la tasa de contadores que no sean errores (los cambios de nivel informativo no
  deben despertar a nadie).
- Desviaciones cosméticas (un aumento del 5 % en la latencia es ruido normal).

## Correlación {#correlation}

Los tres pilares se correlacionan mediante identificadores compartidos:

- **`traceId`** — es el mismo en cada línea de registro y en cada span de una
  misma traza.
- **`service` / `method`** — etiquetas en las métricas, campos en los registros.
- **`userId` / `requestId`** — campos en los registros y atributos en los spans.

En la práctica: una solicitud lenta en tu panel (métrica) tiene un
`traceId`; consulta la traza (spans) para ver dónde se empleó el tiempo; consulta
los registros por `traceId` para ver qué ocurrió en cada span.

## Antipatrones {#anti-patterns}

- **Un solo pilar.** Solo registros: no puedes agregar. Solo métricas:
  no puedes investigar. Solo trazas: no puedes cuantificar. Usa los tres.
- **Registros como métricas.** Contar con `grep error /var/log/app.log` es
  lento, frágil y propenso a pérdidas. Emite un contador; alerta sobre el contador.
- **Métricas como registros.** Una métrica con una etiqueta `userId` es una
  serie temporal de alta cardinalidad que hace explotar el backend de métricas.
  Usa registros para los datos por usuario.
- **Trazado sin muestreo.** Cada span termina en el colector; el costo es real.
  Aplica muestreo a escala (el relay se encarga de esto).
