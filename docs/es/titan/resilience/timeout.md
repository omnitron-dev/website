---
sidebar_position: 4
id: "es/titan/resilience/timeout"
slug: "/es/docs/titan/resilience/timeout"
title: "Tiempo de espera"
description: "Llamadas acotadas: toda dependencia externa necesita un plazo límite."
locale: "es"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Tiempo de espera {#timeout}

Toda llamada a una dependencia externa debe tener un tiempo de espera (*timeout*). Una llamada sin él puede quedar bloqueada indefinidamente, reteniendo una ranura de solicitud, una conexión o un hilo de trabajo.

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

`TimeoutOptions` es `{ timeout: number; errorMessage?: string }` (consulta `utils/resilience.ts`; usa `createTimeoutError(message)` para construir manualmente un error de tiempo de espera equivalente). Cuando se agota el tiempo, `withTimeout` rechaza la promesa con un `Error` cuyo `name` es `'TimeoutError'` (comprueba `e instanceof Error && isTimeoutError(e)`). Su temporizador interno de plazo límite se limpia de inmediato en cuanto la promesa de entrada se resuelve o se rechaza, de modo que las llamadas rápidas no dejan temporizadores pendientes activos.

La operación subyacente **no** se cancela automáticamente; consulta «Cancelación» más abajo.

## `@Timeout` — el decorador {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta un interceptor de métodos `Timeout` (valor predeterminado `ms: 5_000`, que lanza la clase `TimeoutError` de `@omnitron-dev/titan/decorators` al expirar):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envuelve el cuerpo del método en un tiempo de espera. Al igual que `withTimeout`, no cancela la operación subyacente.

## Cancelación {#cancellation}

Un tiempo de espera que no cancela la operación subyacente simplemente *ignora* el resultado: la operación sigue ejecutándose y reteniendo recursos. Para una cancelación cooperativa, pasa un `AbortSignal`:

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

En el caso de bibliotecas sin soporte para cancelación (*abort*), la operación continúa ejecutándose en segundo plano hasta completarse. De todos modos, tu método devuelve el error de tiempo de espera.

## Elegir un tiempo de espera {#choosing-a-timeout}

Un tiempo de espera debe ser mayor que la peor latencia legítima que esperas, más un margen:

| Operación                                  | Rango razonable   |
| ------------------------------------------ | ----------------- |
| Consulta de caché                          | 100 ms            |
| RPC dentro del clúster                     | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Servicio upstream de larga duración        | 60 s+             |

Demasiado corto → tiempos de espera agotados espurios en rutas legítimamente lentas.
Demasiado largo → agotamiento de recursos cuando la dependencia se bloquea.

Mide primero; elige un tiempo de espera equivalente a p99.9 × 2.

## Tiempos de espera en cascada {#cascading-timeouts}

El tiempo de espera de una cadena (tu servicio → A → B → C) es el *mínimo* a lo largo de la cadena. Si el servicio interno C tiene un tiempo de espera de 30 s y tu servicio tiene un tiempo de espera de 10 s, el usuario verá 10 s y tú tendrás a C todavía ejecutándose en segundo plano.

Patrón: propaga los plazos límite hacia abajo. Haz que los tiempos de espera internos sean más cortos que los externos, con cierto margen.

## Detectar tiempos de espera agotados {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antipatrones {#anti-patterns}

- **Sin tiempo de espera en llamadas salientes.** El error de producción más común en sistemas distribuidos.
- **El mismo tiempo de espera en todas partes.** Un tiempo de espera de 30 s en una consulta de caché no tiene sentido; uno de 5 s en una carga larga fallará. Ajústalo a cada operación.
- **Tiempo de espera sin cancelación.** El framework retorna, pero la operación sigue ejecutándose. Los recursos se acumulan. Usa señales de cancelación (*abort signals*).
- **Capturar `TimeoutError` y continuar.** Una operación cuyo tiempo de espera se agotó puede seguir completándose en segundo plano. Capturar el error puede producir efectos secundarios duplicados cuando ambas rutas se ejecutan.

→ Volver a [Descripción general de resiliencia](./overview.md).
