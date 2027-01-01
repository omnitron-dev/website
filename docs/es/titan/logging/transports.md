---
sidebar_position: 2
id: "es/titan/logging/transports"
slug: "/es/docs/titan/logging/transports"
title: "Transportes de logs"
description: "A dónde van los registros de log: stdout asíncrono, streams de destino adicionales y el sink asíncrono ITransport."
locale: "es"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transportes de logs {#log-transports}

El logger de Titan es Pino. Cada línea de log va a stdout (de forma asíncrona o a través de `multistream` cuando hay sinks adicionales). Además de eso, tienes **dos** formas de distribuir registros a otros lugares:

- **`destinations`** — streams sin procesar de Pino. Cada uno recibe la línea JSON serializada como un `Buffer`/chunk y se conecta directamente al `multistream` de Pino.
- **`transports`** (`ITransport`) — objetos cuyo método `write(log)` recibe cada **registro completamente serializado y parseado de vuelta a un objeto**, entregado **fuera** de la ruta crítica de Pino y **aislado** dentro de un bloque try/catch. `LoggerService.flush()` espera a que se complete `flush()`.

Ambos son funcionales. Esta página cubre la ruta de escritura, luego `destinations`, después `transports` y, por último, cuándo usar cada uno.

## La ruta de escritura real: streams asíncronos de Pino {#the-real-write-path-async-pino-streams}

Cuando el módulo se inicia (`LoggerModule.forRoot(...)`), `LoggerService` construye el logger raíz de Pino en una de estas configuraciones:

- **Sin `destinations`, sin `transports`, salida JSON** — Pino escribe en un **destino stdout asíncrono** (`pino.destination({ dest: 1, sync: false })`). Las llamadas de log no bloquean el event loop en la llamada al sistema `write()`. Esta es la configuración predeterminada para casi cualquier aplicación en producción.
- **Salida formateada (pretty), sin sinks adicionales** — Pino escribe a través de un stream `pino-pretty` directamente a stdout (consulta [Formato de salida](./overview.md)).
- **`destinations` y/o `transports` configurados** — Pino escribe mediante `multistream` sobre el stream de stdout **más** cada stream de `destinations` **más** (cuando hay algún transporte registrado) un único stream de distribución que alimenta a los sinks `ITransport`. Cada stream de `destinations` proporcionado por el usuario está envuelto en **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), que admite `delivery?: 'sync' | 'async'`, limita los datos pendientes en búfer a **1 MiB** (`MAX_PENDING_BYTES`), aplica un tiempo de espera de confirmación de escritura de **30 s** y aísla los errores del stream para que un sink lento o con fallos nunca deje el wrapper en estado de error de `Writable` ni bloquee a los streams hermanos.

Fuente: la bifurcación de selección de streams en `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) y `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Distribución a streams adicionales con `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` es la forma basada en streams directos de enviar las mismas líneas de log JSON a otro lugar además de stdout: un archivo, un socket o un segundo sink. Cada entrada es un `WritableStream` directo o `{ stream, level?, delivery?: 'sync' | 'async' }`, y recibe el JSON formateado por Pino como un chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Inspecciona el almacenamiento en búfer, los descartes y los errores por cada sink en tiempo de ejecución mediante `loggerService.getSinkHealth(): LogSinkHealth[]`.

El stream de stdout siempre se incluye como el primer stream; tus entradas se añaden junto a él. Usa `pino.destination()` o `fs.createWriteStream()` para destinos en archivo. La opción está tipada en `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` en `logger.types.ts`).

### Stdout asíncrono y apagado {#async-stdout-and-shutdown}

Cuando stdout es el destino asíncrono, las líneas en búfer pueden perderse si el proceso se termina de forma abrupta. Para recuperar todo lo posible en una salida limpia, `LoggerService` instala un hook de vaciado a nivel de proceso en `beforeExit`, `SIGTERM` y `SIGINT` que llama a `flushSync()` en cada destino asíncrono registrado (`LoggerService.installFlushOnExit`). `SIGKILL` sigue perdiendo los datos no vaciados; no existe recuperación en espacio de usuario para eso.

El hook de vaciado se instala **una sola vez por proceso** y realiza un seguimiento del destino de cada instancia de `LoggerService` en un `Set` compartido, de modo que las inicializaciones repetidas (pruebas, hot-reload) ni omiten el vaciado ni lo ejecutan dos veces.

## La interfaz `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Solo `name` y `write` son obligatorios; `flush` es opcional. No hay método `dispose()`, ni hook `filter`, ni opciones `bufferSize`/`flushEveryMs`. (Definición: la interfaz `ITransport` en `logger.types.ts`.)

### Cómo se ejecuta `write()` {#how-write-is-driven}

El método `write()` de un transporte registrado **se invoca para cada línea de log**, con estas garantías (`LoggerService.createTransportFanout`):

- **Recibe el registro completamente serializado, parseado de vuelta a un objeto.** El stream de distribución se sitúa en el `multistream` de Pino, por lo que recibe exactamente lo que Pino emite: JSON, que el servicio parsea con `JSON.parse` antes de llamar a `write(record)`. (Si por alguna razón una línea no es JSON válido, se pasa la cadena sin procesar en su lugar.)
- **Después de los procesadores y del filtro de nivel.** Los registros llegan después de que el [pipeline de procesadores](./processors.md) los haya transformado o descartado, y solo para los logs que superaron el filtro de nivel.
- **Fuera de la ruta crítica.** La entrega se difiere una macrotarea (`setImmediate`), de modo que un `transport.write` lento o síncrono nunca puede bloquear la ruta crítica de Pino (el `setImmediate` en `createTransportFanout`).
- **Acotado y con aislamiento de errores.** Cada transporte se ejecuta mediante `deliverTransport()` en su propio try/catch con un tiempo de espera de confirmación de **5 s** (descartando escrituras durante ventanas en curso o de backoff en lugar de hacer crecer colas sin límite); las promesas rechazadas se registran en el estado de salud del sink sin bloquear el logging ni afectar a los transportes hermanos.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` confirma todos los `destinations` protegidos y espera a `flush()` en cada transporte registrado que defina uno (`LoggerService.flush`). Si algún destino o transporte tiene bytes sin confirmar, bytes descartados o errores de entrega registrados, **`flush()` lanza un `AggregateError`** en lugar de finalizar en silencio. Inspecciona los contadores de los sinks en cualquier momento mediante `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Advertencia: configura los transportes en `forRoot` {#caveat-configure-transports-at-forroot}

El stream de distribución que alimenta a los transportes se crea **en la inicialización**, y solo cuando al menos un transporte estaba registrado en ese momento — es la bifurcación de multistream la que lo conecta (la bifurcación de multistream de `LoggerService.initialize`). Consecuencias:

- **Configura los transportes en `forRoot`** (o a través del constructor) para garantizar la entrega. La lista activa `this.transports` se lee en cada escritura, por lo que todos los transportes añadidos en la inicialización reciben registros.
- **`addTransport()` después de la inicialización** se respeta **solo si el logger se inicializó con al menos un transporte** (eso es lo que creó el stream de distribución; la lista activa que lee incluirá entonces el nuevo transporte). Si el logger comenzó con **cero** transportes, no existe ningún stream de distribución, por lo que una llamada posterior a `addTransport()` guardará el transporte (y su `flush()` seguirá ejecutándose), pero su `write()` no recibirá registros. En caso de duda, registra los transportes desde el principio.

## Transporte integrado {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

El único transporte de ejemplo incluido. Su constructor acepta un `ILogger` **opcional** (posicional — no hay objeto de opciones, ni opciones `pretty`/`stderr`/`filter`), y `write(log)` reenvía a `logger?.info({ log }, 'Console transport log')`. Sin un logger, no realiza ninguna operación. (Fuente: `ConsoleTransport` en `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Es más una implementación de referencia que un sink de producción — para la salida habitual no necesitas ningún transporte (stdout es el predeterminado, y `destinations` cubre los streams directos adicionales). **No existe `FileTransport`** ni rotación integrada: usa `destinations` con un stream de escritura con rotación, o (la opción habitual en producción) escribe JSON a stdout y deja que un agente de envío a nivel de sistema operativo gestione los archivos y la rotación.

## `destinations` frente a `transports`: cuál usar {#destinations-vs-transports-which-to-use}

Ambos distribuyen registros; difieren en lo que reciben y en cómo se ejecutan:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Recibe | chunk JSON serializado sin procesar (`Buffer`) | **objeto** de registro parseado |
| Conexión | una bifurcación `multistream` de Pino | un stream de distribución → `write(record)` |
| Planificación | `multistream` de Pino envuelto en `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, límite de 1 MiB, tiempo de espera de confirmación de 30 s) | Macrotarea diferida con tiempo de espera de confirmación de 5 s y descarte en curso/backoff |
| Manejo de errores | Aislado por `LogSinkGuard` (nunca entra en el estado de error de `Writable`; rastreado en `getSinkHealth()`) | Try/catch aislado por transporte (rastreado en `getSinkHealth()`) |
| Ciclo de vida | `flushSync()` al salir (stdout asíncrono) + confirmado por `LoggerService.flush()` (lanza `AggregateError` ante descartes/errores) | `flush()` esperado por `LoggerService.flush()` (lanza `AggregateError` ante descartes/errores) |
| Adición dinámica | n/a (se define en `forRoot`) | `addTransport()` funciona **si y solo si** hay ≥1 transporte al iniciar |
| Ideal para | sinks de bytes sin procesar de alto rendimiento (archivos, sockets) | sinks estructurados que necesitan el objeto parseado + aislamiento de errores |

Regla general: elige **`destinations`** cuando quieras los bytes JSON sin procesar en un stream (rotación de archivos, un socket, un agente de envío del SO); elige **`transports`** cuando quieras el objeto de registro parseado, quieras una entrega aislada de la ruta crítica y de los sinks hermanos, o necesites un hook de ciclo de vida `flush()`.

## Antipatrones {#anti-patterns}

- **Añadir el primer transporte después de la inicialización.** Con cero transportes en `forRoot`, no existe stream de distribución, por lo que un `addTransport()` posterior no entregará llamadas a `write()`. Registra al menos un transporte desde el principio.
- **Trabajo síncrono pesado en `write()`.** La entrega está fuera de la ruta crítica, pero un transporte que bloquea sigue ocupando el event loop en su macrotarea. Agrupa en lotes y envía de forma asíncrona (consulta `flush()`).
- **Escrituras síncronas a archivo en un stream de `destinations`.** Bloquean el event loop. Prefiere un stream asíncrono junto con un agente de envío de logs a nivel de sistema operativo.
- **Escribir registros estructurados como texto.** Un sink que hace `String(log)` anula el propósito del logging estructurado. Mantén intacto el JSON / objeto.
- **Depender de un `FileTransport` o rotación integrados.** No existe ninguno. Usa `destinations` con un stream rotativo, o envía los logs desde stdout.
