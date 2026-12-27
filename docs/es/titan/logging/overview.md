---
sidebar_position: 1
id: "es/titan/logging/overview"
slug: "/es/docs/titan/logging/overview"
title: "Registro de logs"
description: "Registro de logs estructurado basado en pino con loggers hijos, transportes y procesadores."
locale: "es"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Registro de logs {#logging}

`LoggerModule` es uno de los dos módulos principales que se cargan automáticamente en cada
aplicación de Titan (el otro es `ConfigModule`). Desactívalo con
`disableCoreModules: true` si necesitas proporcionar el tuyo propio.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## La interfaz `ILogger` {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **Seis niveles.** `ILogger` expone el conjunto completo de Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` es
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Firmas con el objeto primero.** Siguiendo a Pino v9, pasa los datos
> estructurados **primero** y luego el mensaje: `logger.info({ userId }, 'login')`.
> Una llamada con solo una cadena también funciona: `logger.info('login')`.

## Uso mínimo {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

Salida (JSON, con formato de pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Por qué usar un logger estructurado {#why-a-structured-logger}

Tres razones:

1. **Capacidades de búsqueda.** Una línea de log es un objeto JSON con campos
   nombrados. `level=error service=users method=findById userId=u_42`
   se puede consultar; una cadena de texto libre no.
2. **Propagación de contexto.** Un logger hijo hereda el contexto de su
   padre. Un logger con alcance de petición etiqueta automáticamente cada log
   con el ID de traza, el ID de usuario y el ID de llamada.
3. **Rendimiento.** Pino es asíncrono y evita la serialización JSON
   en la ruta crítica.

## Configuración del nivel {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Anulaciones de nivel por contexto mediante loggers hijos (`child` acepta
un objeto de opciones que incluye `level` en pino).

## Formato de salida (JSON o legible en desarrollo) {#output-format-json-or-pretty-in-dev}

Por defecto, el logger escribe **JSON estructurado**, un registro por línea —
lo que esperan los recolectores de logs (Loki, ELK, Datadog). Mantén esto en producción.

Para una salida local fácil de leer, configura `prettyPrint` (o el alias
`pretty`, o la clave `logger.prettyPrint` de ConfigService). El logger entonces
usa [`pino-pretty`](https://github.com/pinojs/pino-pretty) — una dependencia
declarada — como su destino en stdout, generando líneas coloreadas y
legibles para humanos. pino-pretty escribe directamente en fd 1:

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService` elige una salida legible cuando `prettyPrint === true`, cuando
el alias `pretty` es true, o cuando el entorno es `development` y
ninguno de los dos indicadores es explícitamente `false`; de lo contrario, permanece en
JSON estructurado (la rama `prettyPrint` de `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Déjalo desactivado (JSON) en producción para que los recolectores de logs puedan analizar cada línea.

Aún puedes redirigir la salida JSON a través de `pino-pretty` externamente si lo
prefieres (`node dist/main.js | npx pino-pretty`), ya que el JSON del logger
es compatible con `pino-pretty`.

## Decoradores {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## Integración con el trazado {#integration-with-tracing}

Si hay un contexto de traza activo, cada línea de log en el mismo alcance
asíncrono puede incluir `traceId` y `spanId`. Conéctalo mediante un
`ILogProcessor` que lea `currentTrace()`:

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

Correlaciona los logs entre servicios por `traceId` en tu agregador de logs.

## Utilidades {#helpers}

- `createNullLogger()` — devuelve un `ILogger` que descarta
  todo. Útil en pruebas.
- `isLogger(value)` — guardia de tipos.

## Tokens {#tokens}

| Token                          | Propósito                            |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | El `ILogger` por defecto             |
| `LOGGER_SERVICE_TOKEN`         | El envoltorio `LoggerService`        |
| `LOGGER_OPTIONS_TOKEN`         | Conjunto de opciones resueltas       |
| `LOGGER_TRANSPORTS_TOKEN`      | Transportes registrados              |
| `LOGGER_PROCESSORS_TOKEN`      | Procesadores registrados             |

## Seguir leyendo {#read-on}

- [Transportes](./transports.md) — destinos conectables.
- [Procesadores](./processors.md) — pipeline de transformación y filtrado.
- [Loggers hijos](./child-loggers.md) — contexto vinculado.
