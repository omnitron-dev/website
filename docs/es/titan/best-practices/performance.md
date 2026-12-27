---
sidebar_position: 4
id: "es/titan/best-practices/performance"
slug: "/es/docs/titan/best-practices/performance"
title: "Rendimiento"
description: "Dónde ganan o pierden latencia y capacidad de procesamiento las aplicaciones de Titan."
locale: "es"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Rendimiento {#performance}

El coste del framework de Titan es pequeño. La mayoría de los problemas de rendimiento residen en tu código o en tus dependencias. Esta página cubre lo que aporta el framework y lo que depende de ti.

## Dónde consume tiempo el framework {#where-the-framework-spends-time}

Por cada llamada de Netron, el framework añade:

| Paso                                             | Coste típico |
| ------------------------------------------------ | ------------ |
| Recepción y decodificación de transporte         | 5–15 µs      |
| Búsqueda del descriptor del servicio             | <1 µs        |
| Validación (esquema típico)                      | 1–5 µs       |
| Despacho de método                               | <1 µs        |
| Codificación del resultado y envío de transporte | 5–15 µs      |

Sobrecarga total del framework por llamada: aproximadamente entre 15 y 40 µs.

En un método que realiza una única consulta a la base de datos, la base de datos es el cuello de botella; la sobrecarga del framework resulta invisible. En un método que no hace nada (un health check), la sobrecarga del framework domina. No optimices la capa equivocada.

## Qué depende de ti {#whats-on-you}

### Consultas a la base de datos {#database-queries}

El problema de rendimiento más habitual. Patrones:

- **N+1.** Cargar una lista y luego ejecutar una consulta por elemento. Usa joins o cargas por lotes.
- **Índices faltantes.** Consultas lentas en tablas grandes. Perfila y añade índices para las rutas críticas.
- **Sobreobtención (over-fetching).** Usar SELECT * en una tabla ancha cuando solo necesitas tres columnas. Proyecta explícitamente.

El framework no ayuda aquí. `titan-database` expone Kysely; escribe consultas eficientes.

### Sobrecarga de validación {#validation-overhead}

Los validadores precompilados son rápidos (1–5 µs), pero no gratuitos. Para rutas muy críticas:

- Mantén los esquemas pequeños.
- Evita refinamientos costosos (`z.string().refine(asyncCheck)`).
- Para llamadas internas de confianza, omite `@Validate` (TypeScript ya garantiza el tipo).

### Registro de logs {#logging}

Cada línea de log cuesta:

- ~1 µs para formatear (con pino).
- ~5–10 µs para escribir en un transporte.
- Más si se ejecuta un procesador.

En un bucle ajustado, 1000 líneas de log por segundo es aceptable; 1 millón no lo es. Pasa el registro dentro de bucles a nivel `trace` (desactivado en producción) o aplica muestreo.

### Caché {#cache}

La mejor ganancia individual para servicios intensivos en lectura. `titan-cache` con el nivel LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` recibe `ttl` en **segundos** (no milisegundos) y un `keyGenerator` para la clave de caché. Una tasa de aciertos de caché del 95 % reduce la carga de tu base de datos en 20×. Merece el esfuerzo.

## Medición {#measuring}

No puedes optimizar lo que no mides.

### Latencia por método {#per-method-latency}

`titan-metrics` emite por defecto un histograma `rpc_request_duration_seconds` por método (etiquetado por `method`). Observa p99 / p99.9: los promedios ocultan el comportamiento de cola.

### Perfilado por llamada {#per-call-profiling}

Para un método lento concreto, envuelve las suboperaciones en spans hijos para que el contexto de traza se propague a cada una:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` devuelve un `TraceContext` hijo; `withTrace` lo instala para el trabajo envuelto. La capa de trazado de Titan es solo de propagación: la medición de tiempos de los spans y la exportación provienen de una capa de telemetría (el módulo relay o un sink de OTel) superpuesta, que es la que muestra dónde se consume el tiempo.

### Perfilado a nivel de proceso {#process-level-profiling}

Node.js incluye perfilado de CPU integrado:

```bash
node --prof src/main.js
```

Úsalo para encontrar funciones críticas en toda la aplicación. Combínalo con `--prof-process` para obtener una salida legible por humanos.

Para un perfilado seguro en producción, usa `clinic.js` o `0x`.

## Escalado vertical frente a horizontal {#scaling-vertically-vs-horizontally}

Una sola aplicación de Titan puede gestionar cómodamente varios miles de llamadas por segundo en una máquina modesta. Cuando necesites más:

- **Verticalmente.** Máquina más grande, más workers mediante `titan-pm`.
- **Horizontalmente.** Más instancias detrás de un balanceador de carga.

Ambos enfoques son válidos. El framework es sin estado por defecto (los singletons mantienen la infraestructura, no el estado de las peticiones); el escalado horizontal es el camino sencillo.

## Antipatrones {#anti-patterns}

- **Optimización prematura.** No ajustes lo que no has medido.
- **Cachearlo todo.** Añade complejidad y errores de invalidación de caché. Cachea únicamente las rutas críticas.
- **Hilos dentro de Node.** Usa worker threads mediante `titan-pm` para trabajo verdaderamente intensivo en CPU. No uses `Worker` directamente en el código del servicio.
- **Un único estado Singleton gigante.** Una caché de 1 GB en un singleton supone un heap de 1 GB. Usa una caché externa (nivel Redis) o un LRU acotado.

## Lee también {#read-also}

- [titan-cache](../modules/cache) — estrategias de caché.
- [titan-pm](../modules/pm) — pools de workers para trabajo de CPU.
- [Resiliencia / Tiempo de espera](../resilience/timeout.md) — llamadas externas acotadas.

[Mejores prácticas](/es/docs/titan/best-practices) agrupa las guías sobre estructura de servicios, errores, observabilidad y rendimiento.
