---
sidebar_position: 4
id: "es/titan/errors/classification"
slug: "/es/docs/titan/errors/classification"
title: "Clasificación de errores"
description: "Categoriza errores para decisiones de telemetría, reintentos y alertas."
locale: "es"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Clasificación de errores {#error-classification}

Los distintos tipos de fallos merecen respuestas distintas. Un 404 no es
un 500. Un tiempo de espera agotado no es un fallo de autenticación. Titan proporciona
funciones auxiliares de clasificación en dos lugares.

## Clasificación basada en `ErrorCode` {#errorcode-driven-classification}

La clasificación más rápida utiliza el propio código de error. Para un
`ErrorCode` conocido:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Estas funciones auxiliares operan únicamente sobre el código; no hace falta la instancia
completa del error (entre las exportaciones complementarias se incluyen `toHttpStatus` y `ERROR_METADATA`).
Resultan útiles en middleware y telemetría donde solo dispones del código. Ten en cuenta que
`isRetryableError(code)` devuelve `true` para `408`, `429`, `500`, `502`, `503`,
`504`, `507` y `511`, incluido `500 INTERNAL_SERVER_ERROR`.

## Enumeración `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

El mapeo de `ErrorCode` a `ErrorCategory` es responsabilidad de la
implementación (`getErrorCategory(code)`); la enumeración
constituye el vocabulario.

## `isOperationalError(error)` — para decisiones de reintento {#isoperationalerrorerror--for-retry-decisions}

Los errores operacionales son aquellos provocados por sistemas externos (red,
disco, base de datos, API de terceros), a diferencia de los errores de programación.
Por lo general, admiten reintentos.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

El clasificador inspecciona `code` / `errno` (y recursivamente `cause`) comparándolos con dos
conjuntos exportados:

- `OPERATIONAL_PG_SQLSTATES` — códigos `SQLSTATE` de Postgres dentro del conjunto operacional
  (fallo de conexión, tiempo de espera agotado, serialización, etc.).
- `OPERATIONAL_NET_CODES` — códigos de error de red (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Para detectar tormentas sostenidas de errores operacionales, utiliza
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (de
`@omnitron-dev/titan/utils`), que devuelve un contador de ventana deslizante `() => boolean`
(por defecto `25` errores por cada `60_000` ms); rastrea la escalada de tormentas
en lugar de ampliar los conjuntos de códigos operacionales.

## Integración completa {#putting-it-together}

Un patrón típico de reintento y telemetría:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Para resiliencia lista para usar, utiliza `retry()` y `CircuitBreaker` de
`@omnitron-dev/titan/utils` — consulta
[Resiliencia](../resilience/overview.md).

## Particionamiento de telemetría {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Ahora tus paneles pueden mostrar los «errores de cliente» por separado de los «errores de
servidor»: los primeros suelen ser fallos del cliente; los segundos suelen
indicar que algo falla de tu lado.

## Política de alertas {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Antipatrones {#anti-patterns}

- **Reintentar basándose en `instanceof Error`.** Captura todo,
  incluidos errores de programación (que volverán a fallar) y errores de validación
  (que no cambiarán). Clasifica antes de reintentar.
- **Comparar mensajes de error por cadenas.** Es frágil. Si el mensaje
  cambia (i18n, actualización de librería), la clasificación falla silenciosamente.
  Usa códigos.
- **Reintentar ciegamente `500 INTERNAL_ERROR`.** Dado que `isRetryableError(500)`
  devuelve `true` (el conjunto reintentable es `408, 429, 500, 502, 503, 504, 507, 511`),
  excluye explícitamente `ErrorCode.INTERNAL_ERROR` en tu predicado al reintentar
  llamadas no idempotentes o cuando los 500 indiquen errores de la aplicación en lugar de
  fallos transitorios de infraestructura.

→ Volver a [Resumen de errores](./overview.md).
