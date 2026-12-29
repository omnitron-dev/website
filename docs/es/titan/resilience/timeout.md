---
sidebar_position: 4
id: "es/titan/resilience/timeout"
slug: "/es/docs/titan/resilience/timeout"
title: "Tiempo de espera"
description: "Llamadas acotadas: toda dependencia externa necesita un límite de tiempo."
locale: "es"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Tiempo de espera {#timeout}

Toda llamada a una dependencia externa debe tener un tiempo de espera. Una llamada
sin él puede quedar colgada para siempre, reteniendo un espacio de solicitud, una conexión
o un hilo de ejecución.

## `withTimeout()` — la función {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` es `{ timeout: number; errorMessage?: string }`
(consulta `utils/resilience.ts`). Al agotarse el tiempo, `withTimeout` rechaza con
un `Error` cuyo `name` es `'TimeoutError'` (usa `isTimeoutError(e)`
para comprobarlo). Su temporizador límite interno se limpia de inmediato tan pronto como la
promesa de entrada se resuelve o rechaza, de modo que las llamadas rápidas no dejan temporizadores
pendientes activos.

La operación subyacente **no** se cancela automáticamente — consulta
«Cancelación» más abajo.

## `@Timeout` — el decorador {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta un interceptor de método `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envuelve el cuerpo del método en un tiempo de espera. Al igual que `withTimeout`, no
cancela la operación subyacente.

## Cancelación {#cancellation}

Un tiempo de espera que no cancela la operación subyacente simplemente
*ignora* el resultado — la operación sigue ejecutándose y reteniendo
recursos. Para una cancelación cooperativa, pasa un `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

En bibliotecas sin soporte de cancelación, la operación se ejecuta hasta
completarse en segundo plano. Tu método devuelve el error de tiempo de espera
de todas formas.

## Elección de un tiempo de espera {#choosing-a-timeout}

Un tiempo de espera debe ser mayor que la peor latencia legítima que
esperes, más un margen:

| Operación                                  | Rango razonable   |
| ------------------------------------------ | ----------------- |
| Búsqueda en caché                          | 100 ms            |
| RPC dentro del clúster                     | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Upstream de larga duración                 | 60 s+             |

Demasiado corto → tiempos de espera espurios en rutas lentas legítimas.
Demasiado largo → agotamiento de recursos cuando la dependencia se cuelga.

Mide primero; elige un tiempo de espera en p99.9 × 2.

## Tiempos de espera en cascada {#cascading-timeouts}

Un tiempo de espera en una cadena (tu servicio → A → B → C) es el *mínimo*
a lo largo de la cadena. Si el servicio interno C tiene un tiempo de espera de 30 s y tu servicio
tiene uno de 10 s, el usuario ve 10 s y tú ves que C sigue ejecutándose
en segundo plano.

Patrón: propaga los límites de tiempo hacia abajo. Haz que los tiempos de espera internos sean más cortos que
los externos, con cierto margen.

## Detección de tiempos de espera {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antipatrones {#anti-patterns}

- **Sin tiempo de espera en llamadas salientes.** El error de producción más común
  en sistemas distribuidos.
- **El mismo tiempo de espera en todas partes.** Un tiempo de espera de 30 s en una búsqueda de caché no tiene
  sentido; uno de 5 s en una carga larga se romperá. Ajústalo según
  la operación.
- **Tiempo de espera sin cancelación.** El framework retorna; la
  operación sigue ejecutándose. Los recursos se acumulan. Usa señales de
  cancelación.
- **Capturar `TimeoutError` y continuar.** Una operación cuyo tiempo expiró
  aún puede completarse en segundo plano. Capturarlo puede producir
  efectos secundarios duplicados cuando ambas rutas se ejecutan.

→ Volver a [Resumen de resiliencia](./overview.md).
