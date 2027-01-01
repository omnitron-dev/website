---
sidebar_position: 4
id: "es/titan/errors/classification"
slug: "/es/docs/titan/errors/classification"
title: "Clasificación de errores"
description: "Categoriza errores para tomar decisiones de telemetría, reintentos y alertas."
locale: "es"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Clasificación de errores {#error-classification}

Diferentes tipos de fallos merecen respuestas diferentes. Un 404 no es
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

Estas funciones auxiliares operan únicamente sobre el código, sin necesidad de contar con la instancia
completa del error (las exportaciones complementarias incluyen `toHttpStatus` y `ERROR_METADATA`).
Son útiles en middleware y telemetría donde solo dispones del código. Ten en cuenta que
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

El mapeo de `ErrorCode` a `ErrorCategory` es responsabilidad
de la implementación (`getErrorCategory(code)`); la enumeración
es el vocabulario.

## `isOperationalError(error)` — para decisiones de reintento {#isoperationalerrorerror--for-retry-decisions}

Los errores operacionales son aquellos provocados por sistemas externos (red,
disco, base de datos, API de terceros), a diferencia de los errores de programación.
Por lo general, son reintentables.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

El clasificador inspecciona `code` / `errno` (y recursivamente `cause`) frente a dos
conjuntos exportados:

- `OPERATIONAL_PG_SQLSTATES`: códigos `SQLSTATE` de Postgres para fallos de conexión y
  apagado del servidor (excepciones de conexión `08000`–`08007`,
  apagado por administrador/caída/imposibilidad de conexión `57P01`–`57P03` y demasiadas
  conexiones `53300`). Ten en cuenta que `40001` (fallo de serialización) y `57014`
  (`query_canceled` / tiempo de espera de sentencia agotado) **no** están en este conjunto;
  compáralos explícitamente si tu política de reintentos los contempla.
- `OPERATIONAL_NET_CODES`: códigos de error de red (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Para detectar tormentas sostenidas de errores operacionales, utiliza
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (de
`@omnitron-dev/titan/utils`), que devuelve un contador de ventana deslizante `() => boolean`
(por defecto, `25` errores cada `60_000` ms); rastrea la escalada de tormentas
en lugar de ampliar los conjuntos de códigos operacionales.

## Cómo integrarlo todo {#putting-it-together}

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

Para soluciones de resiliencia listas para usar, utiliza `retry()` y `CircuitBreaker` de
`@omnitron-dev/titan/utils` — consulta
[Resiliencia](../resilience/overview.md).

## Particionado de telemetría {#telemetry-partitioning}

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

Ahora tus paneles de control pueden mostrar los «errores de cliente» separados de los
«errores de servidor»: los primeros suelen ser errores del cliente; los segundos suelen
indicar algún problema de tu lado.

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

- **Reintentar basándose en `instanceof Error`.** Lo captura todo,
  incluidos los errores de programación (que volverán a fallar) y los errores
  de validación (que no cambiarán). Clasifica antes de reintentar.
- **Buscar coincidencias de texto en los mensajes de error.** Es frágil. Si el mensaje
  cambia (i18n, actualización de librería), la clasificación falla silenciosamente.
  Usa códigos.
- **Reintentar a ciegas `500 INTERNAL_ERROR`.** Dado que `isRetryableError(500)`
  devuelve `true` (el conjunto reintentable es `408, 429, 500, 502, 503, 504, 507, 511`),
  excluye explícitamente `ErrorCode.INTERNAL_ERROR` en tu predicado cuando reintentes
  llamadas no idempotentes o cuando los códigos 500 indiquen errores de la aplicación en lugar de
  fallos transitorios de infraestructura.

→ Volver a [Descripción general de errores](./overview.md).
