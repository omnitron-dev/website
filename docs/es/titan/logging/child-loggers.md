---
sidebar_position: 4
id: "es/titan/logging/child-loggers"
slug: "/es/docs/titan/logging/child-loggers"
title: "Loggers hijos"
description: "Vincula contexto a una instancia de logger: servicio, solicitud y traza."
locale: "es"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Loggers hijos {#child-loggers}

Un logger hijo es un logger que tiene contexto adicional vinculado. Cada línea de registro escrita a través del hijo incluye automáticamente los campos vinculados.

Esta es la forma adecuada de añadir campos por llamada o por solicitud sin tener que repetirlos en cada punto de llamada.

## Creación de un logger hijo {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

El hijo conserva los campos vinculados de forma permanente. Pásalo a funciones auxiliares, a otros servicios o a manejadores de colas: cada línea de registro generada a través de él tendrá el mismo contexto.

## Vinculación por servicio (automática) {#per-service-binding-automatic}

Cada `LoggerService` inyectado en una clase `@Service` es automáticamente un hijo vinculado a `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

No necesitas configurarlo; el framework lo conecta automáticamente.

## Vinculación por llamada mediante contexto {#per-call-binding-via-context}

Para las llamadas de Netron, hay un logger con ámbito de solicitud disponible en `NetronContext`. Ya viene vinculado con:

| Campo           | Origen                                      |
| --------------- | ------------------------------------------- |
| `service`       | El identificador del servicio               |
| `method`        | El método que se está llamando              |
| `traceId`       | El contexto de traza                        |
| `spanId`        | El contexto de traza                        |
| `requestId`     | Generado por llamada                        |
| `userId`        | El contexto de autenticación (si está autenticado) |

Úsalo mediante `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Cada línea de registro de este método incluye el contexto de la solicitud sin necesidad de pasarlo manualmente.

## A través de límites asíncronos {#across-async-boundaries}

Los loggers hijos cruzan límites asíncronos *pasando la referencia*. No se propagan automáticamente mediante `AsyncLocalStorage` (a diferencia del contexto de traza). Si lanzas una tarea en segundo plano, pasa el logger:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Para la propagación a través de cadenas de llamadas profundas donde pasar el logger resulta incómodo, utiliza la integración de trazas: las líneas de registro incluyen automáticamente `traceId` y `spanId` del contexto de traza activo.

## No pases el logger padre {#dont-pass-the-parent-logger}

Un error común:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Inyecta `@Context()` y usa `ctx.logger` en su lugar. El logger padre `this.logger` no tiene contexto por llamada.

## Rendimiento {#performance}

Crear un hijo es económico (es una clonación superficial de los campos vinculados del padre). Registrar a través de un hijo tiene el mismo coste que hacerlo a través del padre.

Un patrón común en bucles intensivos:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

El hijo se crea una sola vez; cada registro tiene el coste normal.

## Antipatrones {#anti-patterns}

- **Volver a crear el mismo hijo en cada llamada.** Si te encuentras escribiendo `this.logger.child({ service: 'X' })` por todas partes, eso es precisamente lo que `@Context()` ya te proporciona.
- **Mutar los campos vinculados después de la vinculación.** Los campos de los loggers hijos se congelan al crearse. Para cambiar el contexto, crea un nuevo hijo.
- **Registrar mediante `console.log`.** Omite el framework: sin contexto, sin nivel y sin enrutamiento de transportes. Utiliza siempre el logger inyectado.

→ Volver a [Descripción general de logging](./overview.md).
