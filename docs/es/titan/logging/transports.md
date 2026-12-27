---
sidebar_position: 2
id: "es/titan/logging/transports"
slug: "/es/docs/titan/logging/transports"
title: "Transportes de logs"
description: "Hacia dónde van los registros de log: stdout asíncrono, flujos de destino adicionales y el sumidero asíncrono ITransport."
locale: "es"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transportes de logs {#log-transports}

El registrador de Titan es Pino. Cada línea de log se envía a stdout (de forma asíncrona, o a través de `multistream` cuando hay sumideros adicionales). Además de eso, tienes **dos** formas de distribuir los registros hacia otros destinos:

- **`destinations`** — flujos (*streams*) sin procesar de Pino. Cada uno recibe la línea JSON serializada como un `Buffer`/fragmento y se conecta directamente al `multistream` de Pino.
- **`transports`** (`ITransport`) — objetos cuyo método `write(log)` recibe cada **registro completamente serializado y analizado de nuevo a un objeto**, entregado **fuera** de la ruta crítica de Pino y **aislado** dentro de un bloque try/catch. `LoggerService.flush()` espera la ejecución de `flush()`.

Ambos son funcionales. Esta página cubre la ruta de escritura, luego `destinations`, después `transports` y, por último, cuándo usar cada uno.

## La ruta de escritura real: flujos asíncronos de Pino {#the-real-write-path-async-pino-streams}

Cuando el módulo se inicia (`LoggerModule.forRoot(...)`), `LoggerService` construye el registrador raíz de Pino con una de estas formas:

- **Sin `destinations`, sin `transports`, salida JSON** — Pino escribe en un **destino stdout asíncrono** (`pino.destination({ dest: 1, sync: false })`). Las llamadas de log no bloquean el bucle de eventos en la llamada al sistema `write()`. Este es el comportamiento predeterminado para casi todas las aplicaciones en producción.
- **Salida formateada (*pretty*), sin sumideros adicionales** — Pino escribe a través de un flujo `pino-pretty` directamente a stdout (consulta [Formato de salida](./overview.md)).
- **`destinations` y/o `transports` configurados** — Pino escribe mediante `multistream` sobre el flujo stdout **más** cada flujo de `destinations` **más** (cuando hay algún transporte registrado) un único flujo de distribución (*fan-out*) que alimenta los sumideros `ITransport`. Cada flujo de `destinations` proporcionado por el usuario se envuelve en un reenviador asíncrono para que un consumidor lento o totalmente síncrono no pueda bloquear la ruta crítica de Pino ni sus flujos hermanos.

Fuente: la rama de selección de flujos en `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) y el reenviador `wrapAsyncStream` en el mismo archivo.

### Distribución hacia flujos adicionales con `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` es la forma basada en flujos sin procesar para enviar las mismas líneas de log JSON a otro lugar además de stdout: un archivo, un socket o un segundo sumidero. Cada entrada es un `WritableStream` sin procesar o `{ stream, level }`, y recibe el JSON formateado por Pino como un fragmento:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

El flujo stdout se incluye siempre como el primer flujo; tus entradas se añaden junto a él. Usa `pino.destination()` o `fs.createWriteStream()` para destinos de archivo. La opción está tipada en `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` en `logger.types.ts`).

### stdout asíncrono y apagado {#async-stdout-and-shutdown}

Cuando stdout es el destino asíncrono, las líneas en búfer pueden perderse si el proceso se termina de forma abrupta. Para recuperar todo lo posible en una salida limpia, `LoggerService` instala un hook de vaciado (*flush*) a nivel de proceso en `beforeExit`, `SIGTERM` y `SIGINT` que llama a `flushSync()` en cada destino asíncrono registrado (`LoggerService.installFlushOnExit`). `SIGKILL` sigue perdiendo los datos sin vaciar; no existe recuperación en espacio de usuario para eso.

El hook de vaciado se instala **una vez por proceso** y realiza el seguimiento del destino de cada instancia de `LoggerService` en un `Set` compartido, de modo que las inicializaciones repetidas (pruebas, recarga en caliente) ni omiten el vaciado ni lo ejecutan dos veces.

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

El método `write()` de un transporte registrado **se llama para cada línea de log**, con estas garantías (`LoggerService.createTransportFanout`):

- **Recibe el registro completamente serializado, analizado de nuevo a un objeto.** El flujo de distribución está conectado al `multistream` de Pino, por lo que recibe exactamente lo que Pino emite: JSON, que el servicio procesa con `JSON.parse` antes de llamar a `write(record)`. (Si por alguna razón una línea no es un JSON válido, se pasa la cadena sin procesar en su lugar.)
- **Posterior a los procesadores y al filtro de nivel.** Los registros llegan después de que la [canalización de procesadores](./processors.md) los haya transformado o descartado, y solo para los logs que superaron el filtro de nivel.
- **Fuera de la ruta crítica.** La entrega se difiere una macrotarea (`setImmediate`), de modo que un `transport.write` lento o síncrono nunca pueda bloquear la ruta crítica de Pino (el `setImmediate` en `createTransportFanout`).
- **Aislado frente a errores.** Cada transporte se ejecuta en su propio try/catch y las promesas rechazadas se capturan silenciosamente: un transporte que lance una excepción o rechace una promesa nunca podrá interrumpir el registro ni afectar a los transportes hermanos (el try/catch por transporte en `createTransportFanout`).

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

`LoggerService.flush()` espera a que finalice `flush()` en cada transporte registrado que defina este método (`LoggerService.flush`). Llámalo al apagar para vaciar cualquier dato que un transporte tenga en búfer.

### Advertencia: configura los transportes en `forRoot` {#caveat-configure-transports-at-forroot}

El flujo de distribución que alimenta los transportes se crea **al iniciar**, y solo cuando al menos un transporte fue registrado en ese momento; es la rama `multistream` la que lo conecta (la rama `multistream` de `LoggerService.initialize`). Consecuencias:

- **Configura los transportes en `forRoot`** (o mediante el constructor) para garantizar la entrega. La lista activa `this.transports` se lee en cada escritura, por lo que todos los transportes añadidos al inicio reciben registros.
- **`addTransport()` después del inicio** solo surte efecto **si el registrador se inicializó con al menos un transporte** (eso es lo que creó el flujo de distribución; la lista activa que lee incluirá entonces al nuevo transporte). Si el registrador arrancó con **cero** transportes, no existe ningún flujo de distribución, por lo que una llamada posterior a `addTransport()` almacenará el transporte (y su `flush()` seguirá ejecutándose), pero su `write()` no recibirá registros. En caso de duda, registra los transportes desde el principio.

## Transporte integrado {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

El único transporte de ejemplo incluido. Su constructor acepta un `ILogger` **opcional** (posicional — no existe objeto de opciones ni opciones `pretty`/`stderr`/`filter`), y `write(log)` reenvía a `logger?.info({ log }, 'Console transport log')`. Sin un registrador, no realiza ninguna operación (*no-op*). (Fuente: `ConsoleTransport` en `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Es más una implementación de referencia que un sumidero de producción: para la salida habitual no necesitas ningún transporte (stdout es el predeterminado y `destinations` cubre flujos adicionales sin procesar). **No existe `FileTransport`** ni rotación integrada: usa `destinations` con un flujo de escritura rotativo o (la opción habitual en producción) escribe JSON a stdout y deja que un recopilador a nivel del sistema operativo gestione los archivos y la rotación.

## `destinations` frente a `transports`: cuál usar {#destinations-vs-transports-which-to-use}

Ambos distribuyen registros; se diferencian en lo que reciben y en cómo se ejecutan:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Recibe | fragmento JSON serializado sin procesar (`Buffer`) | **objeto** de registro analizado |
| Conexión | una rama `multistream` de Pino | un flujo de distribución → `write(record)` |
| Planificación | `multistream` de Pino (flujos de usuario envueltos de forma asíncrona) | siempre diferido una macrotarea |
| Manejo de errores | un `_write` que lanza una excepción aparece como error de flujo | try/catch aislado por transporte |
| Ciclo de vida | `flushSync()` al salir (solo stdout asíncrono) | `LoggerService.flush()` espera a `flush()` |
| Adición dinámica | n/d (se configura en `forRoot`) | `addTransport()` funciona **si y solo si** ≥1 transporte al inicio |
| Ideal para | sumideros de bytes sin procesar de alto rendimiento (archivos, sockets) | sumideros estructurados que necesitan el objeto analizado + aislamiento de errores |

Regla práctica: elige **`destinations`** cuando quieras los bytes JSON sin procesar en un flujo (rotación de archivos, un socket, un recopilador del sistema operativo); elige **`transports`** cuando quieras el objeto de registro analizado, necesites una entrega aislada de la ruta crítica y de los sumideros hermanos, o requieras un hook de ciclo de vida `flush()`.

## Antipatrones {#anti-patterns}

- **Añadir el primer transporte después del inicio.** Con cero transportes en `forRoot`, no existe ningún flujo de distribución, por lo que un `addTransport()` posterior no entregará llamadas a `write()`. Registra al menos un transporte desde el principio.
- **Trabajo síncrono pesado en `write()`.** La entrega está fuera de la ruta crítica, pero un transporte que bloquee seguirá ocupando el bucle de eventos durante su macrotarea. Agrupa en lotes y envía de forma asíncrona (consulta `flush()`).
- **Escrituras de archivo síncronas en un flujo `destinations`.** Bloquean el bucle de eventos. Prefiere un flujo asíncrono junto con un recopilador de logs a nivel del sistema operativo.
- **Escribir registros estructurados como texto.** Un sumidero que hace `String(log)` anula el propósito del registro estructurado. Mantén intacto el JSON / objeto.
- **Depender de un `FileTransport` o rotación integrados.** No existen. Usa `destinations` con un flujo rotativo, o envía stdout mediante un recopilador.
