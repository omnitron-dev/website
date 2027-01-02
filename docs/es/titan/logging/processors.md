---
sidebar_position: 3
id: "es/titan/logging/processors"
slug: "/es/docs/titan/logging/processors"
title: "Procesadores de logs"
description: "El pipeline de ILogProcessor (transformación o descarte, heredado por loggers hijos) y su relación con la opción nativa redact de Pino."
locale: "es"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Procesadores de logs {#log-processors}

Lee esto primero: **los procesadores forman un pipeline funcional en la ruta crítica (hot path).**
Cada `ILogProcessor` registrado se ejecuta en cada línea de log — a través del hook `logMethod` de Pino, que es heredado por el logger raíz **y** por todos los loggers hijos. Cada procesador **transforma** el registro (devuelve el objeto modificado) o **descarta** el log por completo (devuelve `null`/`undefined`). La censura de datos cuenta con dos vías funcionales: la opción nativa `redact` de Pino (recomendada para la censura simple por rutas) y un `RedactionProcessor` (para lógica arbitraria de transformación o descarte).

## Cómo se ejecuta el pipeline {#how-the-pipeline-runs}

`LoggerService` instala el pipeline como el hook `logMethod` de Pino cuando construye el logger raíz (el hook `logMethod` en `LoggerService.initialize`, `packages/titan/src/modules/logger/logger.service.ts`). Debido a que el hook reside en el logger raíz, **cada logger hijo lo hereda**: los procesadores se aplican en todas partes, no solo en la raíz.

En cada llamada de registro, el servicio construye el registro que ven los procesadores, ejecuta cada procesador en orden y luego descarta el log o reenvía los campos (posiblemente transformados) de vuelta a Pino (`LoggerService.runProcessors`). La estructura del registro es:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Después del pipeline, `level`/`time`/`msg` se eliminan antes de la llamada porque están **gestionados por Pino**: Pino vuelve a emitir sus propios valores (en `runProcessors`). Un `Error` de nivel superior se conserva como el objeto original para que el serializador nativo de errores de Pino siga aplicándose (también en `runProcessors`).

**Ruta rápida.** Sin procesadores registrados, el hook consiste en una única comprobación de longitud y un paso directo (el retorno anticipado `processors.length === 0` en el hook), por lo que el caso común mantiene la sobrecarga nativa de Pino: cero coste adicional.

**Registro dinámico.** La lista de procesadores se lee **por referencia en cada log**, por lo que `LoggerService.addProcessor()` después de la inicialización surte efecto en la siguiente línea de log (`LoggerService.addProcessor`, con la lista consumida dentro de `runProcessors`). También puedes registrarlos al inicio mediante `LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## La interfaz `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Un procesador es un único método `process(log)` que devuelve un objeto de log transformado, o `null`/`undefined` para descartar el registro (la interfaz `ILogProcessor` en `logger.types.ts`). Los procesadores se ejecutan en orden de registro; el primero en devolver `null`/`undefined` cortocircuita al resto y no emite nada (`runProcessors`).

## Censura de datos {#redaction}

La censura de datos tiene dos vías funcionales — elige según tus necesidades:

- **Opción `redact` (recomendada para censura simple por rutas).** La censura propia de Pino, configurada en la opción del módulo, se ejecuta dentro de la serialización de Pino en la ruta crítica. Está optimizada para Pino y admite comodines `*` y notación de corchetes. Ver más abajo.
- **Un procesador (para lógica arbitraria de transformación o descarte).** Usa el pipeline de `ILogProcessor` cuando necesites censura condicional, lógica entre campos, valores calculados o descarte de logs. El `RedactionProcessor` incluido (más abajo) cubre el caso simple.

### `redact` (nativo de Pino) {#redact-pino-native}

Configura la opción `redact` del módulo. `LoggerService` la reenvía directamente a Pino cuando construye el logger raíz (`redact` en `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Esta es la censura propia de Pino, así que:

- Utiliza la **sintaxis de rutas de Pino**, incluidos los comodines `*` y la notación de corchetes (`headers["x-api-key"]`).
- Los valores coincidentes se reemplazan por `[Redacted]` de forma predeterminada. En `ILoggerModuleOptions`, `redact` está tipado como `string[]`; usa un `ILogProcessor` personalizado si necesitas una censura personalizada o eliminar claves (pasar el formato de objeto `{ paths, censor, remove }` de Pino requiere una conversión de tipo explícita).
- Se ejecuta dentro de la serialización de Pino, en la ruta crítica real, para cada línea de log — incluidos los loggers hijos.

También puedes proporcionar la lista a través de `ConfigService` bajo la clave `logger.redact`, que `LoggerService` lee al iniciar (en `LoggerService.getConfiguration`). **Configura la lista por aplicación**: Titan no censura nada de forma predeterminada (`redact: config.redact || []` en `LoggerService.initialize`), ya que lo que se considera confidencial depende de cada proyecto.

> **La censura es una defensa en profundidad, no un control principal.** Atrapa un campo que se haya colado; no es una licencia para registrar secretos. Para empezar, no incluyas credenciales en una llamada de log.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` se exporta e implementa `ILogProcessor`. Su constructor recibe un argumento **posicional** `string[]` de rutas separadas por puntos (no un objeto de opciones), y `process()` recorre cada ruta y reemplaza la hoja coincidente por la cadena literal `'[REDACTED]'`. Las rutas son únicamente segmentos literales separados por puntos — **no hay soporte para comodines `*`** en esta clase (fuente: `RedactionProcessor` en `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Registrado mediante `forRoot({ processors })`, **sí** censura tus logs: se ejecuta en la ruta crítica como cualquier procesador. Prefiere la opción `redact` de Pino para la censura simple por rutas (está optimizada para Pino y admite comodines y censura personalizada); recurre al procesador cuando necesites la potencia adicional del pipeline de procesadores (lógica condicional, descarte).

## Otros mecanismos de estructuración {#other-shaping-mechanisms}

- **Para enriquecer** cada línea con campos estáticos, también puedes usar `base` (`forRoot({ base: { region, version } })`) o `setContext(...)`, los cuales fluyen hacia los bindings de Pino — con menos ceremonia que un procesador cuando el campo es constante.
- **Para añadir contexto por petición** (ID de traza, ID de usuario), vincula un **logger hijo** — consulta [Loggers hijos](./child-loggers.md). Esta es la forma idiomática de adjuntar campos por ámbito.
- **Para filtrar por nivel**, establece el nivel (`forRoot({ level })` o `setLevel`); Pino descarta los registros por debajo del umbral antes de serializarlos — más económico que un procesador de descarte para un corte puro por nivel.

## Salida legible {#pretty-output}

La salida legible para desarrollo es responsabilidad de Pino, no de un procesador. Consulta [Descripción general del logging](./overview.md) para ver cómo el módulo gestiona el formato legible (mediante pino-pretty) y cómo se selecciona entre JSON y formato legible.

## Antipatrones {#anti-patterns}

- **Un procesador de descarte cuando bastaría un corte por nivel.** Para suprimir un nivel completo, configura `level`: Pino descarta los registros por debajo del umbral antes de serializarlos, lo cual es más económico que ejecutar un procesador que devuelve `null`.
- **Trabajo pesado en `process()`.** Se ejecuta en cada línea de log (después del filtro de nivel). Mantenlo ligero; delega el envío costoso a un [transporte](./transports.md), que se ejecuta fuera de la ruta crítica.
- **La censura como única medida de privacidad.** Es defensa en profundidad. Para empezar, no registres secretos en los logs.
- **Un procesador para un campo constante.** Un valor estático pertenece a `base` o `setContext`; un valor por ámbito pertenece a un logger hijo, no a una transformación global.
