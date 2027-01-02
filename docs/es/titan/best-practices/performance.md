---
sidebar_position: 4
id: "es/titan/best-practices/performance"
slug: "/es/docs/titan/best-practices/performance"
title: "Rendimiento"
description: "Dónde ganan o pierden latencia y capacidad de procesamiento las aplicaciones Titan."
locale: "es"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Rendimiento {#performance}

El coste del framework de Titan es pequeño. La mayoría de los problemas de rendimiento están en tu código o en tus dependencias. Esta página cubre lo que aporta el framework y lo que depende de ti.

## Dónde invierte tiempo el framework {#where-the-framework-spends-time}

Por cada llamada de Netron, el framework añade:

| Paso                                              | Coste típico |
| ------------------------------------------------- | ------------ |
| Recepción de transporte + decodificación          | 5–15 µs      |
| Búsqueda de descriptor de servicio                | <1 µs        |
| Validación (esquema típico)                       | 1–5 µs       |
| Despacho de método                                | <1 µs        |
| Codificación de resultado + envío de transporte   | 5–15 µs      |

Sobrecarga total del framework por llamada: aproximadamente 15–40 µs.

Para un método que realiza una única consulta a la base de datos, la base de datos es el cuello de botella; la sobrecarga del framework es invisible. Para un método que no hace nada (una comprobación de estado), la sobrecarga del framework domina. No optimices la capa equivocada.

## Lo que depende de ti {#whats-on-you}

### Consultas a la base de datos {#database-queries}

El problema de rendimiento más común con diferencia. Patrones:

- **N+1.** Cargar una lista y luego hacer una consulta por elemento. Usa *joins* o cargas por lotes.
- **Índices faltantes.** Consultas lentas en tablas grandes. Perfila y añade índices para las rutas críticas.
- **Sobreobtención (over-fetching).** SELECT * en una tabla ancha cuando necesitas tres columnas. Proyecta explícitamente.

El framework no ayuda aquí. `titan-database` expone Kysely; escribe consultas eficientes.

### Sobrecarga de validación {#validation-overhead}

Los validadores precompilados son rápidos (1–5 µs), pero no gratuitos. Para rutas muy críticas:

- Mantén los esquemas pequeños.
- Evita refinamientos costosos (`z.string().refine(asyncCheck)`).
- Para llamadas internas de confianza, omite `@Validate` (TypeScript ya hace cumplir el tipo).

### Registro (logging) {#logging}

Cada línea de registro cuesta:

- ~1 µs en formatear (con pino).
- ~5–10 µs en escribir en un transporte.
- Más si se ejecuta un procesador.

En un bucle ajustado, 1000 líneas de registro / segundo está bien; 1 millón no. Promueve el registro dentro de bucles a `trace` (desactivado en producción) o aplica muestreo.

### Caché {#cache}

La mejor ganancia individual para servicios con mucha lectura. `titan-cache` con el nivel LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` recibe `ttl` en **segundos** (no en milisegundos) y un `keyGenerator` para la clave de caché. Una tasa de aciertos de caché del 95 % reduce la carga de tu base de datos en 20×. Merece la pena el esfuerzo.

## Medición {#measuring}

No puedes optimizar lo que no mides.

### Latencia por método {#per-method-latency}

Cuando un método de servicio se anota con `@TrackMetrics` de `@omnitron-dev/titan-metrics`, `titan-metrics` emite un histograma `rpc_request_duration_seconds` (etiquetado por `method`) junto con `rpc_requests_total`. Observa p99 / p99.9: los promedios ocultan el comportamiento de cola.

### Perfilado por llamada {#per-call-profiling}

Para un método concreto lento, envuelve las suboperaciones en *spans* hijos para que el contexto de traza se propague a cada una:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` devuelve un `TraceContext` hijo; `withTrace` lo instala para el trabajo envuelto. La capa de trazado de Titan es solo de propagación: la medición de tiempos de *span* y la exportación provienen de una capa de telemetría (el módulo relay o un sumidero OTel) superpuesta encima, que es la que muestra adónde va el tiempo.

### Perfilado a nivel de proceso {#process-level-profiling}

Node.js incorpora perfilado de CPU integrado:

```bash
node --prof src/main.js
```

Úsalo para encontrar funciones calientes en toda la aplicación. Combínalo con `--prof-process` para obtener una salida legible por humanos.

Para un perfilado seguro en producción, usa `clinic.js` o `0x`.

## Escalar verticalmente frente a horizontalmente {#scaling-vertically-vs-horizontally}

Una sola aplicación Titan puede manejar cómodamente varios miles de llamadas/segundo en una máquina modesta. Cuando necesites más:

- **Verticalmente.** Máquina más grande, más trabajadores mediante `titan-pm`.
- **Horizontalmente.** Más instancias detrás de un balanceador de carga.

Ambos enfoques están bien. El framework es sin estado por defecto (los singletons mantienen infraestructura, no estado de petición); el escalado horizontal es el camino fácil.

## Antipatrones {#anti-patterns}

- **Optimización prematura.** No ajustes lo que no has medido.
- **Cachearlo todo.** Añade complejidad y errores de invalidación de caché. Cachea solo las rutas críticas.
- **Hilos dentro de Node.** Usa hilos de trabajo mediante `titan-pm` para verdadero trabajo limitado por CPU. No uses `Worker` directamente en el código de servicio.
- **Un único estado Singleton gigante.** Una caché de 1 GB en un singleton es un heap de 1 GB. Usa una caché externa (nivel Redis) o un LRU acotado.

## Lee también {#read-also}

- [titan-cache](../modules/cache) — estrategias de almacenamiento en caché.
- [titan-pm](../modules/pm) — grupos de trabajadores para trabajo de CPU.
- [Resiliencia / Tiempo de espera](../resilience/timeout.md) — llamadas externas acotadas.

[Buenas prácticas](/es/docs/titan/best-practices) agrupa las guías sobre estructura de servicios, errores, observabilidad y rendimiento.
