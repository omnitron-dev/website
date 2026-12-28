---
sidebar_position: 3
id: "es/titan/application/shutdown"
slug: "/es/docs/titan/application/shutdown"
title: "Apagado ordenado"
description: "Apagado por fases con garantías de salida forzada."
locale: "es"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Apagado ordenado {#graceful-shutdown}

Los sistemas en producción deben apagarse de forma limpia bajo tres condiciones:

1. El orquestador envía `SIGTERM` (despliegue, reducción de escala, reinicio).
2. El operador presionó Ctrl-C (`SIGINT`).
3. El supervisor de procesos envía una señal de recarga (`SIGHUP`).

Titan gestiona las tres mediante un coordinador de apagado por fases que garantiza una salida forzada dentro de `gracefulShutdownTimeout`, sin importar el trabajo en curso.

## Apagado basado en hooks {#hook-driven-shutdown}

Para la mayoría de los proveedores, no registras tareas de apagado directamente; implementas `OnStop` o `OnDestroy` (o ambos):

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

El coordinador de apagado ejecuta `onStop` en orden inverso de dependencias, luego `onDestroy` en el mismo orden y finalmente emite una garantía definitiva de salida forzada.

## Cómo activar el apagado {#triggering-shutdown}

| Origen                     | Efecto                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Detención estándar del orquestador; motivo = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarga; motivo = `SIGHUP`                                  |
| Excepción no capturada     | motivo = `UncaughtException`                                |
| Rechazo no manejado        | motivo = `UnhandledRejection`                               |

Motivos (del enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opciones de `app.stop()` {#appstop-options}

`IShutdownOptions` es `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Una llamada directa a `app.stop()` siempre informa `ShutdownReason.Manual` a los manejadores de tareas de apagado y al evento `ShutdownComplete`. Las variantes de motivo (`SIGTERM`, `Maintenance`, …) provienen de la ruta de señal/programática que invoca el punto de entrada interno `shutdown(reason)`, no de un campo `reason` en `stop()`.

Al llamar directamente a `app.stop({ timeout })` con un `timeout` finito positivo y con `force` sin definir o en `false`, Titan calcula un único plazo límite monotónico (`performance.now() + timeout`) y comparte ese presupuesto restante entre todas las fases de detención ordenada: drenaje entrante de Netron, hooks de detención en orden inverso (limitados a `Math.min(remaining, hook.timeout)`), tareas de apagado del usuario, desmontaje de instancias de DI, `onStop` y `onDestroy` de módulos, detención del transporte de Netron, manejadores de limpieza y el turno final de vaciado del logger. El bloqueo síncrono del bucle de eventos que agote el plazo límite se detecta tan pronto como regresa el control; los errores de plazo límite durante la eliminación del contenedor, el desmontaje de módulos, la detención de Netron o la limpieza se propagan en lugar de silenciarse, y los manejadores de limpieza posteriores no se inician. Pasar `force: true` conserva los tiempos límite por paso de mejor esfuerzo. El apagado impulsado por señales sigue usando `gracefulShutdownTimeout` (valor predeterminado `30_000` ms).

## Drenaje del trabajo de Netron {#draining-netron-work}

Antes del desmontaje de proveedores, la puerta de entrada rechaza nuevas llamadas, lecturas/escrituras de propiedades y tareas de Netron con `SHUTTING_DOWN`. El trabajo ya admitido sigue contabilizándose hasta que su resultado o error se haya escrito en el transporte. El drenaje tiene un plazo límite; no puede prometer la finalización de una operación que sobreviva al apagado.

Si una conexión desaparece antes, los invocadores pendientes reciben `TransportLostError` con el ID del paquete en lugar de esperar al tiempo límite de la solicitud. Una respuesta perdida no revela si una mutación se confirmó. Netron no la reproduce automáticamente. Concilia por ID de operación o por estado, y reintenta únicamente bajo un contrato de idempotencia definido por la aplicación.

Detener Netron también cancela los handshakes inconclusos y los temporizadores de reconexión. Los flujos de larga duración y las suscripciones a eventos pertenecen a su conexión original y deben reabrirse explícitamente; utiliza un diario durable o un outbox cuando los mensajes deban sobrevivir a esa conexión.

## Tareas de apagado personalizadas {#custom-shutdown-tasks}

Para las tareas que no pertenecen a ningún proveedor en particular, regístralas directamente en la aplicación:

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

`ShutdownPriority` es un enum numérico (menor = se ejecuta primero): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Finalización y plazos {#completion-and-deadlines}

Un manejador de apagado que rechaza su promesa ya ha finalizado. Si no es crítico, Titan registra su fallo y continúa la limpieza. Un manejador cuyo plazo límite expira puede seguir escribiendo o utilizando dependencias. Ese resultado constituye un apagado incompleto, incluso cuando `critical` es false: las tareas y fases de eliminación posteriores no se inician, y el apagado se rechaza con `LifecycleTimeoutError`. Un controlador independiente finaliza con un código distinto de cero. Las fases fallidas no emiten `phase-finish`.

Las tareas paralelas ya admitidas se esperan conjuntamente dentro del presupuesto de la fase. Las tareas secuenciales reciben directamente el presupuesto restante de la fase (limitado por cualquier tiempo límite de tarea más corto) usando medición de tiempo monotónica con `performance.now()`; si el presupuesto de la fase expira antes de que comience una tarea secuencial, `LifecycleController` emite `phase-timeout` sin `taskName` y lanza `LifecycleTimeoutError`, y el bloqueo síncrono más allá del límite de una tarea se informa de manera análoga al resolverse. Los fallos críticos conservan sus causas; múltiples fallos se agregan. Application utiliza el mismo resultado del controlador, sin un segundo temporizador ni inferencias a partir de eventos de telemetría. Los invocadores reciben el mismo contrato de finalización tanto si usan el controlador independiente como si usan tareas de apagado de Application.

Un plazo límite no puede terminar código JavaScript arbitrario ni revertir una escritura remota. Los anfitriones embebidos deben tratar un apagado incompleto como un fallo y evitar reutilizar o eliminar recursos a los que el trabajo inconcluso aún pueda acceder. La política explícita de detención forzada es independiente de la finalización ordenada. No reintentes un efecto de negocio cuyo tiempo límite haya expirado sin evidencia del receptor o un contrato de idempotencia.

## `LifecycleController` independiente (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Los scripts y procesos worker que no arrancan una instancia completa de `Application` de Titan pueden usar el mismo coordinador de apagado por fases directamente desde `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

## Garantía de salida forzada {#the-hard-exit-guarantee}

El coordinador ejecuta un temporizador watchdog para todo el apagado:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si el temporizador se dispara antes de que finalice el apagado, el proceso termina con un código distinto de cero. Un manejador con comportamiento anómalo no puede mantener el proceso vivo indefinidamente.

> **Por qué esto importa.** Un único `await db.disconnect()` que quede colgado porque la conexión está semicerrada puede bloquear por completo todo el proceso. En producción esto significa que el bucle de reinicio del orquestador se estanca; el despliegue se queda colgado; el personal de guardia recibe una alerta. La salida forzada es estrictamente mejor: una salida forzada es recuperable, un bloqueo indefinido no.

## Deshabilitar el enlace automático {#disabling-auto-binding}

Si embebes Titan dentro de un proceso Node.js mayor (un entorno de pruebas, otro framework, un renderer de Electron), establece `disableGracefulShutdown: true`. Titan no enlazará manejadores de señales; tú mismo llamas a `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilidad {#observability}

El coordinador de apagado emite estos eventos a través del bus de eventos de Application:

| Evento                                  | Carga útil              |
| --------------------------------------- | ----------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`   |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`              |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`       |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`   |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`     |

La medición de tiempos por fase fluye a través de `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` con `phase`, `kind` y campos de temporización), que es donde corresponden los histogramas de duración. Suscríbete en producción para registrar los resultados del apagado:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antipatrones {#anti-patterns}

- **Trabajo de larga duración fuera de `onStop`/`onDestroy`.** Todo lo que necesite limpiarse durante el apagado debe conectarse mediante las interfaces de ciclo de vida, no iniciarse con `setTimeout`.
- **Capturar errores en tareas de apagado y continuar.** Una tarea fallida debe fallar (y permitir que el coordinador continúe o escale), no silenciar el error. El coordinador ya aísla los fallos.
- **Generar nuevo trabajo asíncrono durante el apagado.** El framework no puede esperar promesas que no devuelvas. Si ejecutas un `setTimeout` durante el apagado, se interrumpirá abruptamente en la salida forzada.
- **Código síncrono bloqueante prolongado.** El coordinador solo puede aplicar tiempos límite al trabajo asíncrono. Un bucle de CPU síncrono de 30 s no será interrumpido.
