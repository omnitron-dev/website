---
sidebar_position: 3
id: "es/titan/application/shutdown"
slug: "/es/docs/titan/application/shutdown"
title: "Apagado ordenado"
description: "Apagado por fases con garantías de salida forzada."
locale: "es"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Apagado ordenado {#graceful-shutdown}

Los sistemas en producción deben apagarse de forma limpia bajo tres condiciones:

1. El orquestador envía `SIGTERM` (despliegue, reducción de escala, reinicio).
2. El operador presionó Ctrl-C (`SIGINT`).
3. El supervisor de procesos señala una recarga (`SIGHUP`).

Titan gestiona las tres mediante un coordinador de apagado por fases que
garantiza una salida forzada dentro de `gracefulShutdownTimeout`, sin importar
el trabajo en curso.

## Apagado basado en hooks {#hook-driven-shutdown}

Para la mayoría de los proveedores, no registras tareas de apagado directamente;
implementas `OnStop` y/o `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

El coordinador de apagado ejecuta `onStop` en orden inverso de dependencias,
luego `onDestroy` en el mismo orden y finalmente emite una garantía final de
salida forzada.

## Activación del apagado {#triggering-shutdown}

| Origen                     | Efecto                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programático; motivo = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Detención estándar del orquestador; motivo = `SIGTERM`      |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Recarga; motivo = `SIGHUP`                                  |
| Excepción no capturada     | motivo = `UncaughtException`                                |
| Rechazo no controlado      | motivo = `UnhandledRejection`                               |

Motivos (del enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opciones de `app.stop()` {#appstop-options}

`IShutdownOptions` es `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Una llamada directa a `app.stop()` siempre informa `ShutdownReason.Manual` a los
manejadores de tareas de apagado y al evento `ShutdownComplete`. Las variantes de
motivo (`SIGTERM`, `Maintenance`, …) provienen de la ruta de señal o programática
que llama a la entrada interna `shutdown(reason)`, no de un campo `reason` en
`stop()`.

## Drenado del trabajo de Netron {#draining-netron-work}

Antes de desmontar los proveedores, la compuerta de entrada rechaza nuevas llamadas, lecturas/escrituras de propiedades y tareas de Netron con `SHUTTING_DOWN`. El trabajo ya admitido permanece contabilizado hasta que su resultado o error se haya escrito en el transporte. El drenado tiene un plazo límite; no puede garantizar la finalización de una operación que supere la duración del apagado.

Si una conexión desaparece primero, los llamadores pendientes reciben `TransportLostError` con el ID del paquete en lugar de esperar al tiempo de espera de la solicitud. Una respuesta perdida no revela si una mutación se confirmó. Netron no la vuelve a reproducir automáticamente. Concilia por ID de operación o estado, y reintenta únicamente bajo un contrato de idempotencia definido por la aplicación.

Detener Netron también cancela los handshakes sin finalizar y los temporizadores de reconexión. Los streams de larga duración y las suscripciones a eventos pertenecen a su conexión original y deben reabrirse explícitamente; utiliza un diario durable o un outbox cuando los mensajes deban sobrevivir a esa conexión.

## Tareas de apagado personalizadas {#custom-shutdown-tasks}

Para tareas que no pertenecen a ningún proveedor en particular, regístralas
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

Un manejador de apagado que rechaza ya ha terminado. Si no es crítico, Titan registra
su fallo y continúa con la limpieza. Un manejador cuyo plazo límite expira puede seguir
escribiendo o usando dependencias. Ese resultado es un apagado incompleto, incluso cuando
`critical` es falso: las tareas y fases de eliminación posteriores no comienzan, y el
apagado rechaza con `LifecycleTimeoutError`. Un controlador independiente finaliza
con un código distinto de cero. Las fases fallidas no emiten `phase-finish`.

Las tareas paralelas ya admitidas se esperan dentro del presupuesto de la fase. Los fallos
críticos conservan sus causas; los múltiples fallos se agregan. Application
utiliza el mismo resultado del controlador, sin un segundo temporizador ni una inferencia a partir de
eventos de telemetría. Los llamadores reciben el mismo contrato de finalización tanto si utilizan
el controlador independiente como las tareas de apagado de Application.

Un plazo límite no puede terminar código JavaScript arbitrario ni retractar una escritura remota.
Los hosts embebidos deben tratar el apagado incompleto como un fallo y evitar reutilizar o
eliminar recursos a los que el trabajo sin terminar aún pueda acceder. La política explícita de
detención forzada es independiente de la finalización ordenada. No reintentes un efecto de negocio
con tiempo de espera agotado sin evidencia del receptor o un contrato de idempotencia.

## La garantía de salida forzada {#the-hard-exit-guarantee}

El coordinador ejecuta un temporizador watchdog para todo el apagado:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Si el temporizador se dispara antes de que se complete el apagado, el proceso finaliza
con un código distinto de cero. Un manejador con mal comportamiento no puede mantener el proceso
vivo indefinidamente.

> **Por qué esto importa.** Un único `await db.disconnect()` que se queda colgado
> porque la conexión está semicerrada puede bloquear todo el proceso.
> En producción, esto significa que el bucle de reinicio del orquestador
> se detiene; el despliegue se queda colgado; el equipo de guardia recibe una alerta. La salida forzada es
> estrictamente mejor: una salida forzada es recuperable, un bloqueo indefinido
> no lo es.

## Desactivación del enlace automático {#disabling-auto-binding}

Si embebes Titan dentro de un proceso de Node.js más grande (entorno de pruebas,
otro framework, un renderer de Electron), establece
`disableGracefulShutdown: true`. Titan no enlazará los manejadores de
señales; tú llamas a `app.stop()` por tu cuenta.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Observabilidad {#observability}

El coordinador de apagado emite estos eventos a través del bus de eventos de
Application:

| Evento                               | Carga útil                                    |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

La temporización por fase fluye a través de `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` y campos de temporización), que
es donde corresponden los histogramas de duración. Suscríbete en producción para registrar
los resultados del apagado:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antipatrones {#anti-patterns}

- **Trabajo de larga duración fuera de `onStop`/`onDestroy`.** Todo lo que
  necesite limpiarse durante el apagado debe conectarse mediante las interfaces
  del ciclo de vida, no iniciarse con `setTimeout`.
- **Capturar errores en tareas de apagado y continuar.** Una tarea fallida
  debe fallar (y dejar que el coordinador continúe o escale),
  no silenciar el error. El coordinador ya aísla los fallos.
- **Lanzar nuevo trabajo asíncrono durante el apagado.** El framework no puede esperar
  promesas que no devuelvas. Si ejecutas un `setTimeout` durante el
  apagado, se eliminará en la salida forzada.
- **Código síncrono bloqueante largo.** El coordinador solo puede aplicar tiempo de espera
  al trabajo asíncrono. Un bucle de CPU síncrono de 30 s no será interrumpido.
