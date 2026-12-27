---
sidebar_position: 4
id: "es/titan/resilience/timeout"
slug: "/es/docs/titan/resilience/timeout"
title: "Tiempo límite"
description: "Llamadas acotadas — toda dependencia externa necesita un plazo límite."
locale: "es"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Tiempo límite {#timeout}

Toda llamada a una dependencia externa debe tener un tiempo límite. Una llamada
sin él puede quedar bloqueada indefinidamente, reteniendo un espacio de
solicitud, una conexión o un hilo de trabajo.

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
(véase `utils/resilience.ts`). Al agotarse el tiempo, `withTimeout` rechaza con
un `Error` cuyo `name` es `'TimeoutError'` (use `isTimeoutError(e)`
para comprobarlo).

La operación subyacente **no** se cancela automáticamente — consulte
"Cancelación" más abajo.

## `@Timeout` — el decorador {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta un interceptor de método
`Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envuelve el cuerpo del método en un tiempo límite. Al igual que `withTimeout`, no
cancela la operación subyacente.

## Cancelación {#cancellation}

Un tiempo límite que no cancela la operación subyacente simplemente
*ignora* el resultado — la operación sigue ejecutándose y reteniendo
recursos. Para una cancelación cooperativa, pase un `AbortSignal`:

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

En bibliotecas sin soporte de cancelación, la operación se ejecuta
hasta completarse en segundo plano. Su método devuelve el error de tiempo límite
de todos modos.

## Elegir un tiempo límite {#choosing-a-timeout}

Un tiempo límite debe ser mayor que la peor latencia legítima que
espere, más un margen:

| Operación                                  | Rango razonable   |
| ------------------------------------------ | ----------------- |
| Búsqueda en caché                          | 100 ms            |
| RPC dentro del clúster                     | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Servicio ascendente de larga duración      | 60 s+             |

Demasiado corto → tiempos límite espurios en rutas legítimamente lentas.
Demasiado largo → agotamiento de recursos cuando la dependencia se bloquea.

Mida primero; elija un tiempo límite en p99.9 × 2.

## Tiempos límite en cascada {#cascading-timeouts}

Un tiempo límite en una cadena (su servicio → A → B → C) es el *mínimo*
a lo largo de la cadena. Si el servicio interno C tiene un tiempo límite de 30 s y su servicio
tiene un tiempo límite de 10 s, el usuario ve 10 s y usted ve a C aún ejecutándose
en segundo plano.

Patrón: propague los plazos límite hacia abajo. Haga que los tiempos límite internos sean más cortos que
los externos, con cierto margen.

## Detectar tiempos límite {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antipatrones {#anti-patterns}

- **Sin tiempo límite en llamadas salientes.** El error de producción más común
  en sistemas distribuidos.
- **El mismo tiempo límite en todas partes.** Un tiempo límite de 30 s en una búsqueda en caché no tiene
  sentido; un tiempo límite de 5 s en una carga larga es incorrecto. Ajústelo a
  la operación.
- **Tiempo límite sin cancelación.** El framework retorna; la
  operación sigue ejecutándose. Los recursos se acumulan. Use señales
  de cancelación.
- **Capturar `TimeoutError` y continuar.** Una operación con tiempo límite agotado
  puede completarse igualmente en segundo plano. Capturarlo puede producir
  efectos secundarios duplicados cuando ambas rutas se ejecutan.

→ Volver a [Resumen de resiliencia](./overview.md).
