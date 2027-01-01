---
sidebar_position: 3
id: "es/titan/application/shutdown"
slug: "/es/docs/titan/application/shutdown"
title: "Apagado controlado"
description: "Apagado por fases con garantías de salida forzada."
locale: "es"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Apagado controlado {#graceful-shutdown}

Los sistemas en producción deben apagarse de forma limpia bajo tres condiciones:

1. El orquestador envía `SIGTERM` (despliegue, reducción de escala, reinicio).
2. El operador presionó Ctrl-C (`SIGINT`).
3. El supervisor de procesos señala una recarga (`SIGHUP`).

Titan gestiona las tres condiciones mediante un coordinador de apagado por fases que garantiza una salida forzada dentro de `gracefulShutdownTimeout`, sin importar el trabajo en curso.

## Apagado basado en hooks {#hook-driven-shutdown}

Para la mayoría de los proveedores, no es necesario registrar tareas de apagado directamente: implementa `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) en los proveedores y `onStop(app)` en las clases `@Module` (o `app.onStop(...)`) para el trabajo de detención a nivel de módulo. (Nexus DI invoca `onDestroy()` / `dispose()` en los proveedores `@Injectable()` / `@Service()`, no `onStop()`, y si un proveedor define tanto `dispose()` como `onDestroy()`, solo se ejecuta `dispose()`).

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

El coordinador de apagado drena el trabajo entrante de Netron, ejecuta los hooks `app.onStop()` y las tareas de apagado personalizadas, libera las instancias de proveedores de DI (`onDestroy` / `dispose`) y ejecuta los hooks `onStop` / `onDestroy` de los módulos en orden inverso de dependencias, y luego aplica una garantía final de salida forzada.

## Activación del apagado {#triggering-shutdown}

| Origen                     | Efecto                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Detención estándar del orquestador; motivo = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarga; motivo = `SIGHUP`                                  |
| Excepción no capturada     | motivo = `UncaughtException`                                |
| Promesa rechazada no manejada | motivo = `UnhandledRejection`                            |

Motivos (del enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opciones de `app.stop()` {#appstop-options}

`IShutdownOptions` es `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` toma por defecto el valor de `TITAN_DRAIN_TIMEOUT_MS` cuando está definido):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Una llamada directa a `app.stop()` siempre informa `ShutdownReason.Manual` a los manejadores de tareas de apagado y al evento `ShutdownComplete`. Las variantes de motivo (`SIGTERM`, `Maintenance`, …) provienen de la ruta de señal o programática que invoca el punto de entrada interno `shutdown(reason)`, no de un campo `reason` en `stop()`.

Al llamar directamente a `app.stop({ timeout })` con un `timeout` positivo finito y `force` sin definir o en `false`, Titan calcula un único plazo límite monotónico (`performance.now() + timeout`) y comparte ese presupuesto restante entre todas las fases de detención ordenada: drenado entrante de Netron, hooks de detención en orden inverso (limitados a `Math.min(remaining, hook.timeout)`), tareas de apagado del usuario, desmontaje de instancias de DI, `onStop` y `onDestroy` de módulos, detención del transporte de Netron, manejadores de limpieza y el turno final de vaciado del logger. El bloqueo síncrono del bucle de eventos que agota el plazo se detecta tan pronto como retorna el control; los errores de plazo límite durante la liberación del contenedor, el desmontaje de módulos, la detención de Netron o la limpieza se propagan en lugar de ocultarse, y los manejadores de limpieza posteriores no se inician. Pasar `force: true` conserva tiempos de espera por paso basados en el mejor esfuerzo. El apagado activado por señales sigue usando `gracefulShutdownTimeout` (por defecto `30_000` ms).

## Drenado del trabajo de Netron {#draining-netron-work}

Antes del desmontaje de proveedores, la puerta de entrada rechaza nuevas llamadas, lecturas/escrituras de propiedades y tareas de Netron con `SHUTTING_DOWN`. El trabajo ya admitido sigue contabilizándose hasta que su resultado o error se haya escrito en el transporte. El drenado tiene un plazo límite; no puede garantizar la finalización de una operación que supere la duración del apagado.

Si una conexión desaparece primero, los llamadores pendientes reciben `TransportLostError` con el ID del paquete en lugar de esperar al tiempo límite de la solicitud. Una respuesta perdida no revela si una mutación llegó a confirmarse. Netron no la reproduce automáticamente. Concilia por ID de operación o por estado, y reintenta únicamente bajo un contrato de idempotencia definido por la aplicación.

Detener Netron también cancela los handshakes sin terminar y los temporizadores de reconexión. Los flujos de larga duración y las suscripciones a eventos pertenecen a su conexión original y deben reabrirse explícitamente; utiliza un diario duradero o un outbox cuando los mensajes deban sobrevivir a esa conexión.

## Tareas de apagado personalizadas {#custom-shutdown-tasks}

Para tareas que no pertenecen a ningún proveedor en particular, regístralas directamente en la aplicación:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` es un enum numérico (menor = se ejecuta primero):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Finalización y plazos límite {#completion-and-deadlines}

Un manejador de apagado que rechaza ha terminado. Si no es crítico, Titan registra su fallo y continúa con la limpieza. Un manejador cuyo plazo límite expira puede seguir escribiendo o usando dependencias. Ese resultado constituye un apagado incompleto, incluso cuando `critical` es `false`: las tareas y fases de liberación posteriores no comienzan, y el apagado rechaza con `LifecycleTimeoutError`. Un controlador independiente sale con un código distinto de cero. Las fases fallidas no emiten `phase-finish`.

Las tareas paralelas ya admitidas se esperan conjuntamente dentro del presupuesto de la fase. Las tareas secuenciales reciben directamente el presupuesto restante de la fase (limitado por cualquier tiempo de espera más corto de la tarea) usando temporización monotónica `performance.now()`; si el presupuesto de la fase expira antes de que comience una tarea secuencial, `LifecycleController` emite `phase-timeout` sin `taskName` y lanza `LifecycleTimeoutError`, y el bloqueo síncrono que supere el límite de una tarea se informa de la misma manera al resolverse. Los fallos críticos conservan sus causas; los fallos múltiples se agregan. `Application` utiliza el mismo resultado del controlador, sin un segundo temporizador ni inferencias a partir de eventos de telemetría. Los llamadores reciben el mismo contrato de finalización tanto si usan el controlador independiente como las tareas de apagado de `Application`.

Un plazo límite no puede terminar código JavaScript arbitrario ni revertir una escritura remota. Los anfitriones embebidos deben tratar un apagado incompleto como un fallo y evitar reutilizar o liberar recursos a los que el trabajo sin terminar aún pueda acceder. La política explícita de detención forzada es independiente de la finalización ordenada. No reintentes un efecto de negocio cuyo tiempo de espera haya expirado sin evidencia del receptor o un contrato de idempotencia.

## `LifecycleController` independiente (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Los scripts y procesos worker que no inician una `Application` completa de Titan pueden usar el mismo coordinador de apagado por fases directamente desde `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Usa `setExitOverride(fn)` en las pruebas para que `LifecycleController` informe su código de salida en lugar de terminar el proceso del ejecutor de pruebas.

### Control de trabajo preparado (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` también exporta `PreparedWork` y
`PreparedOperation` para condicionar el trabajo en segundo plano con efectos secundarios a la disponibilidad verificada de la generación en servicio (usado por el hook de proceso `activation: 'after-ready'` de Omnitron `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` proporciona un `AbortSignal` a `fn`, valida el objeto `PreparedOperation` devuelto (`operationId`, `claim`, `activate`, `drain`) y drena automáticamente en caso de fallo. Llama a `await work.claim()` antes de `await work.activate()` para que solo la generación en servicio confirmada active la operación (las llamadas RPC repetidas se unen al mismo resultado), y llama a `await work.drain()` antes de la liberación de proveedores para que el trabajo preparado o activo se estabilice limpiamente durante el apagado.

## La garantía de salida forzada {#the-hard-exit-guarantee}

El coordinador ejecuta un temporizador watchdog para todo el apagado:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si el temporizador se dispara antes de que finalice el apagado, el proceso sale con un código distinto de cero. Un manejador defectuoso no puede mantener el proceso vivo indefinidamente.

> **Por qué esto importa.** Un único `await db.disconnect()` que se quede colgado porque la conexión está semicerrada puede bloquear todo el proceso. En producción, esto significa que el bucle de reinicio del orquestador se atasca, el despliegue se queda colgado y el personal de guardia recibe alertas. La salida forzada es estrictamente mejor: una salida forzada es recuperable; un bloqueo indefinido no lo es.

## Desactivación del enlace automático {#disabling-auto-binding}

Si embebes Titan dentro de un proceso Node.js más grande (un entorno de pruebas, otro framework o un proceso de renderizado de Electron), establece `processHandlers: false` para que Titan no enlace `SIGTERM` / `SIGINT` / `SIGHUP` ni los manejadores de errores fatales (tú mismo llamas a `app.stop()`). `disableGracefulShutdown: true` es independiente: solo omite el registro de las tareas de apagado predeterminadas de Titan (`flushLogs` y `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilidad {#observability}

El coordinador de apagado emite estos eventos a través del bus de eventos de `Application`:

| Evento                               | Carga útil                                    |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

La temporización por fase fluye a través de `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` y campos de temporización), que es donde corresponden los histogramas de duración. Suscríbete en producción para registrar los resultados del apagado:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Antipatrones {#anti-patterns}

- **Trabajo de larga duración fuera de `onStop`/`onDestroy`.** Todo lo que necesite limpiarse durante el apagado debe conectarse mediante las interfaces del ciclo de vida, no iniciarse con `setTimeout`.
- **Capturar errores en tareas de apagado y continuar.** Una tarea fallida debe fallar (y permitir que el coordinador continúe o escale el fallo), no ocultarse en silencio. El coordinador ya aísla los fallos.
- **Lanzar nuevo trabajo asíncrono durante el apagado.** El framework no puede esperar promesas que no devuelvas. Si programas algo con `setTimeout` durante el apagado, será terminado en la salida forzada.
- **Código síncrono bloqueante de larga duración.** El coordinador solo puede aplicar tiempos de espera al trabajo asíncrono. Un bucle de CPU síncrono de 30 s no será interrumpido.
