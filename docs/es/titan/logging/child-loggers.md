---
sidebar_position: 4
id: "es/titan/logging/child-loggers"
slug: "/es/docs/titan/logging/child-loggers"
title: "Loggers hijos"
description: "Vincula contexto a una instancia de logger: servicio, petición y traza."
locale: "es"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Loggers hijos {#child-loggers}

Un logger hijo es un logger con contexto adicional vinculado a él. Cada línea de log
escrita a través del hijo incluye automáticamente los campos vinculados.

Esta es la forma adecuada de añadir campos por llamada o por petición sin
tener que repetirlos en cada punto de llamada.

## Crear un logger hijo {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

El hijo conserva los campos vinculados de forma permanente. Pásalo a funciones
auxiliares, a otros servicios o a manejadores de colas: cada línea de log
registrada a través de él tendrá el mismo contexto.

## Vinculación por servicio {#per-service-binding-automatic}

Inyecta `ILogger` mediante `LOGGER_TOKEN` (no `LoggerService`, que es la
fábrica `ILoggerModule` que expone `create`, `child`, `setLevel` y `logger`)
y vincula un hijo de servicio una sola vez en tu constructor; no existe vinculación automática
del nombre de la clase:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Vinculación por llamada mediante contexto de invocación y traza {#per-call-binding-via-context}

Dentro de cualquier manejador `@Public()` de Netron, lee el contexto de llamada activo desde
`getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) y el span activo
desde `currentTrace()` (`@omnitron-dev/titan/tracing`) para crear un logger hijo
por petición:

| Campo           | Origen                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## A través de fronteras asíncronas {#across-async-boundaries}

Los loggers hijos cruzan fronteras asíncronas en segundo plano *pasando la referencia*.
Si lanzas una tarea en segundo plano fuera del ciclo de vida de la petición, captura el
hijo vinculado y pásalo como argumento:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Para cadenas de llamadas de aspecto síncrono dentro de una misma petición, `currentTrace()` y
`getCurrentInvocationContext()` se propagan automáticamente mediante `AsyncLocalStorage`.

## No registres logs con el logger raíz sin vincular {#dont-pass-the-parent-logger}

Un error común es registrar logs directamente en el `ILogger` raíz sin vincular
campos de servicio o de petición: las entradas resultantes no incluyen `service`,
`requestId` ni `userId`, lo que ralentiza el triaje de incidentes. Vincula un hijo de servicio en
el constructor y deriva un hijo de petición mediante `getCurrentInvocationContext()`
y `currentTrace()` en el punto de entrada.

## Rendimiento {#performance}

Crear un hijo es económico (es una copia superficial de los campos vinculados
del padre). Registrar logs a través de un hijo tiene el mismo coste que hacerlo
a través del padre.

Un patrón habitual en bucles intensivos:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

El hijo se crea una sola vez; cada registro de log tiene el coste normal.

## Antipatrones {#anti-patterns}

- **Recrear el mismo hijo estático en cada llamada.** Vincula
  `this.log = logger.child({ service: 'X' })` una sola vez en el constructor en lugar
  de reconstruirlo en cada llamada a un método.
- **Mutar los campos vinculados después de la vinculación.** Los campos de los loggers hijos
  quedan congelados al crearse. Para cambiar el contexto, crea un nuevo hijo.
- **Registrar logs mediante `console.log`.** Omite el framework: sin
  contexto, sin nivel y sin enrutamiento de transporte. Usa siempre el
  logger inyectado.

→ Volver a [Descripción general de Logging](./overview.md).
