---
sidebar_position: 3
id: "es/titan/application/shutdown"
slug: "/es/docs/titan/application/shutdown"
title: "Apagado ordenado"
description: "Apagado por fases con garantías de salida forzada."
locale: "es"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Apagado ordenado {#graceful-shutdown}

Los sistemas en producción deben apagarse limpiamente bajo tres condiciones:

1. El orquestador envía `SIGTERM` (despliegue, reducción de escala, reinicio).
2. El operador presiona Ctrl-C (`SIGINT`).
3. El supervisor de procesos señala una recarga (`SIGHUP`).

Titan gestiona las tres condiciones mediante un coordinador de apagado por fases que
garantiza una salida forzada dentro de `gracefulShutdownTimeout`, independientemente
del trabajo en curso.

## Apagado controlado por hooks {#hook-driven-shutdown}

Para la mayoría de los proveedores, no es necesario registrar tareas de apagado directamente:
implemente `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) en los
proveedores y `onStop(app)` en las clases `@Module` (o `app.onStop(...)`) para
las tareas de detención a nivel de módulo. (Nexus DI invoca `onDestroy()` / `dispose()` en
los proveedores `@Injectable()` / `@Service()`, no `onStop()`, y si un proveedor
define tanto `dispose()` como `onDestroy()`, solo se ejecuta `dispose()`).

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

El coordinador de apagado drena el trabajo entrante de Netron, ejecuta los hooks `app.onStop()`
y las tareas de apagado personalizadas, libera las instancias de proveedores de DI (`onDestroy` /
`dispose`) y ejecuta los hooks `onStop` / `onDestroy` de los módulos en orden inverso de
dependencias; por último, aplica una garantía final de salida forzada.

## Activación del apagado {#triggering-shutdown}

| Origen                     | Efecto                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Detención estándar del orquestador; motivo = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarga; motivo = `ShutdownReason.Reload` en `Application` (el `LifecycleController` independiente usa `'SIGHUP'`) |
| Excepción no capturada     | motivo = `UncaughtException`                                |
| Rechazo no manejado        | motivo = `UnhandledRejection`                               |

Motivos (del enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opciones de `app.stop()` {#appstop-options}

`IShutdownOptions` es `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` toma el valor de `TITAN_DRAIN_TIMEOUT_MS` de forma predeterminada cuando está definido):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Una llamada directa a `app.stop()` siempre informa `ShutdownReason.Manual` a los
manejadores de tareas de apagado y al evento `ShutdownComplete`. Las variantes de motivo
(`SIGTERM`, `Maintenance`, …) provienen de la ruta de señal o programática
que invoca el punto de entrada interno `shutdown(reason)`, no de un campo
`reason` en `stop()`.

Al invocar `app.stop({ timeout })` directamente con un `timeout` positivo finito
y `force` sin definir o en `false`, Titan calcula un único plazo límite monotónico
(`performance.now() + timeout`) y comparte ese presupuesto restante entre todas las
fases de detención ordenada: drenaje entrante de Netron, hooks de detención en orden inverso (limitados a
`Math.min(remaining, hook.timeout)`), tareas de apagado del usuario, desmontaje de instancias de DI,
`onStop` y `onDestroy` de módulos, detención del transporte de Netron, manejadores de limpieza y el
turno final de vaciado del registrador. El bloqueo síncrono del bucle de eventos que agota el
plazo límite se detecta en cuanto regresa el control; los errores de plazo límite durante la
liberación del contenedor, el desmontaje de módulos, la detención de Netron o la limpieza se propagan en lugar de
silenciarse, y los manejadores de limpieza posteriores no se inician. Pasar `force: true`
conserva los tiempos de espera por paso de mejor esfuerzo. El apagado activado por señales sigue utilizando
`gracefulShutdownTimeout` (valor predeterminado `30_000` ms).

## Drenaje del trabajo de Netron {#draining-netron-work}

Antes del desmontaje de proveedores, la compuerta de entrada rechaza nuevas llamadas, lecturas/escrituras de propiedades y tareas de Netron con `SHUTTING_DOWN`. El trabajo ya admitido permanece contabilizado hasta que su resultado o error se haya escrito en el transporte. El drenaje tiene un plazo límite; no puede garantizar la finalización de una operación que supere el tiempo del apagado.

Si una conexión desaparece antes, los llamadores pendientes reciben `TransportLostError` con el ID del paquete en lugar de esperar el tiempo de espera de la solicitud. Una respuesta perdida no revela si una mutación llegó a confirmarse. Netron no la vuelve a reproducir automáticamente. Reconcilie por ID de operación o por estado, y reintente únicamente bajo un contrato de idempotencia definido por la aplicación.

Detener Netron también cancela los handshakes inconclusos y los temporizadores de reconexión. Los flujos de larga duración y las suscripciones a eventos pertenecen a su conexión original y deben reabrirse explícitamente; utilice un diario duradero o un outbox cuando los mensajes deban sobrevivir a esa conexión.

## Tareas de apagado personalizadas {#custom-shutdown-tasks}

Para las tareas que no pertenecen a ningún proveedor en particular, regístrelas
directamente en la aplicación:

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

Un manejador de apagado que rechaza su promesa ya ha finalizado. Si no es crítico, Titan registra
su fallo y continúa la limpieza. Un manejador cuyo plazo límite expira puede seguir
escribiendo o utilizando dependencias. Ese resultado constituye un apagado incompleto, incluso cuando
`critical` es false: las tareas siguientes y las fases de liberación no se inician, y el
apagado se rechaza con `LifecycleTimeoutError`. Un controlador independiente finaliza
con un código distinto de cero. Las fases fallidas no emiten `phase-finish`.

Las tareas paralelas ya admitidas se esperan conjuntamente dentro del presupuesto de la fase. Las tareas secuenciales
reciben directamente el presupuesto restante de la fase (limitado por cualquier tiempo de espera de tarea
más corto) mediante una medición monotónica con `performance.now()`; si el presupuesto de la fase expira
antes de que comience una tarea secuencial, `LifecycleController` emite `phase-timeout`
sin un `taskName` y lanza `LifecycleTimeoutError`, y el bloqueo síncrono que
supere el límite de una tarea se informa de la misma manera al resolverse. Los fallos críticos
conservan sus causas; los fallos múltiples se agregan. Application
utiliza el mismo resultado del controlador, sin un segundo temporizador ni inferencias a partir de
eventos de telemetría. Los llamadores reciben el mismo contrato de finalización tanto si utilizan
el controlador independiente como si utilizan tareas de apagado de Application.

Un plazo límite no puede terminar código JavaScript arbitrario ni revertir una escritura remota.
Los hosts integrados deben tratar un apagado incompleto como un fallo y evitar reutilizar o
liberar recursos a los que el trabajo inconcluso aún pueda acceder. La política explícita de detención forzada
es independiente de la finalización ordenada. No reintente un efecto de negocio cuyo tiempo de espera haya expirado
sin evidencia del receptor o un contrato de idempotencia.

## `LifecycleController` independiente (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Los scripts y procesos worker que no arrancan una `Application` completa de Titan pueden usar
el mismo coordinador de apagado por fases directamente desde `@omnitron-dev/titan/lifecycle`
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

Pase `exitOverride: (code) => false` a `new LifecycleController({ exitOverride: (code) => false })`
en las pruebas para que `LifecycleController` informe su código de salida en lugar de terminar
el proceso del ejecutor de pruebas.

### Control de acceso de trabajo preparado (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` también exporta `PreparedWork` y
`PreparedOperation` para condicionar trabajo en segundo plano con efectos secundarios tras la disponibilidad verificada
de la generación en servicio (utilizado por el hook de proceso `activation: 'after-ready'` de Omnitron
`hooks.prepare(app, signal)`):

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

`PreparedWork.prepare(fn)` proporciona un `AbortSignal` a `fn`, valida el
`PreparedOperation` devuelto (`operationId`, `claim`, `activate`, `drain`) y
drena automáticamente en caso de fallo. Llame a `await work.claim()` antes de
`await work.activate()` para que solo la generación en servicio confirmada active la
operación (las llamadas RPC repetidas se unen al mismo resultado), y llame a
`await work.drain()` antes de la liberación de proveedores para que el trabajo preparado o activo
se resuelva limpiamente durante el apagado.

## La garantía de salida forzada {#the-hard-exit-guarantee}

El coordinador ejecuta un temporizador watchdog para todo el apagado:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si el temporizador se dispara antes de que finalice el apagado, el proceso sale
con un código distinto de cero. Un manejador con comportamiento defectuoso no puede mantener el proceso
vivo indefinidamente.

> **Por qué importa esto.** Un solo `await db.disconnect()` que quede colgado
> porque la conexión está semicerrada puede bloquear todo el
> proceso. En producción esto significa que el bucle de reinicio del orquestador
> se detiene; el despliegue queda colgado; el equipo de guardia recibe una alerta. La salida forzada es
> estrictamente mejor: una salida forzada es recuperable, mientras que un bloqueo indefinido
> no lo es.

## Desactivación del enlace automático {#disabling-auto-binding}

Si integra Titan dentro de un proceso Node.js más grande (entorno de pruebas,
otro framework, un renderer de Electron), establezca `processHandlers: false` para que Titan
no enlace `SIGTERM` / `SIGINT` / `SIGHUP` ni manejadores de errores fatales (usted mismo invoca
`app.stop()`). `disableGracefulShutdown: true` es independiente: únicamente omite la creación inicial de las tres
tareas de apagado predeterminadas de Titan (`flush-logs` en `ShutdownPriority.Last`,
`close-connections` en `ShutdownPriority.High` y `save-state` en
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Observabilidad {#observability}

El coordinador de apagado emite estos eventos a través del bus de eventos de
Application:

| Evento                                  | Carga útil                                    |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Los tiempos por fase fluyen a través de `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` y campos de tiempo), que
es donde corresponden los histogramas de duración. Suscríbase en producción para registrar
los resultados del apagado:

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

- **Trabajo de larga duración fuera de `onStop`/`onDestroy`.** Todo lo que
  deba limpiarse al apagar debe conectarse mediante las interfaces de ciclo de vida,
  no iniciarse con `setTimeout`.
- **Capturar errores en tareas de apagado y continuar.** Una tarea fallida
  debe fallar (y permitir que el coordinador avance o escale el problema),
  no silenciar el error. El coordinador ya aísla los fallos.
- **Iniciar nuevo trabajo asíncrono durante el apagado.** El framework no puede esperar
  promesas que no se devuelvan. Si programa algo con `setTimeout`
  durante el apagado, se terminará abruptamente en la salida forzada.
- **Código síncrono bloqueante prolongado.** El coordinador solo puede aplicar tiempos de espera
  al trabajo asíncrono. Un bucle síncrono de CPU de 30 s no será interrumpido.
