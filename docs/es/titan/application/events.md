---
sidebar_position: 5
id: "es/titan/application/events"
slug: "/es/docs/titan/application/events"
title: "Eventos de la aplicación"
description: "El bus de eventos del framework: qué eventos se emiten, a cuáles suscribirse y cuáles ignorar."
locale: "es"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Eventos de la aplicación {#application-events}

El kernel emite un conjunto tipado de eventos a través del bus de eventos de `Application`. Suscríbete cuando necesites observar el comportamiento del framework o instrumentar el entorno de ejecución.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` acepta un valor tipado del enum `ApplicationEvent` (o una cadena de texto para
eventos personalizados). Los manejadores reciben `(data, meta?)`, donde `meta`
contiene los metadatos del evento. Los valores de retorno de los manejadores se ignoran.

## Eventos emitidos por el framework {#framework-emitted-events}

| Enum                              | Valor de cadena          | Carga útil (tal como la emite el kernel)         |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(ninguna)_                                      |
| `ApplicationEvent.Started`        | `'started'`              | _(ninguna)_                                      |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(ninguna)_                                      |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(ninguna)_                                      |
| `ApplicationEvent.Error`          | `'error'`                | el `Error` sin procesar (o `{ error }` del bus)  |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (reconfiguración completa) o `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(reservado; el kernel no lo emite por sí mismo)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (o `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(ninguna)_                                      |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | depende del emisor                               |

El enum completo se exporta como `ApplicationEvent` desde
`@omnitron-dev/titan/application` o a través del módulo barril raíz.

## Manejadores tipados {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

El tipo de dato es el que el kernel emite realmente para ese evento;
la estructura exacta de los campos puede cambiar entre versiones menores, por lo que los manejadores
que leen campos anidados deben ser defensivos (usar encadenamiento opcional).

## Eventos personalizados {#custom-events}

Los módulos pueden emitir sus propios eventos y suscribirse a ellos. El nombre del evento
es una cadena libre; la carga útil es tipada por el emisor.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Úsalo con moderación. Para eventos de dominio entre servicios, es preferible usar el
módulo [`titan-events`](../modules/events), que te ofrece validación de
esquemas, entrega programada y composición estructurada de manejadores.
El bus de eventos de la aplicación está destinado a la señalización *a nivel del framework* y a
notificaciones ligeras puntuales, no a flujos de trabajo de negocio.

## Suscripciones comunes {#common-subscriptions}

### Tiempos de arranque {#boot-timing}

`Started` no incluye carga útil; lee `app.uptime` (ms desde el inicio) en
el momento en que se emite:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Señales de fallo {#crash-signals}

`Error` entrega el `Error` sin procesar (el bus de eventos en proceso puede envolverlo
como `{ error }`; conviene ser defensivo):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Auditoría de cambios de configuración {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Registro del apagado {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Garantías de orden de los eventos {#event-ordering-guarantees}

- Los eventos del framework para la misma fase se emiten en orden de dependencias
  (el mismo orden que los propios hooks).
- Los eventos emitidos desde dentro de un manejador se encolan; se ejecutan después
  de que el manejador actual retorne.
- `emit` **no** espera a los manejadores. Para una coordinación síncrona,
  utiliza en su lugar los hooks de ciclo de vida.

## Antipatrones {#anti-patterns}

- **Mutar el estado de la aplicación desde los manejadores.** Los manejadores son
  observadores. Si te encuentras iniciando o deteniendo proveedores
  desde un manejador, probablemente necesites un hook de ciclo de vida.
- **Trabajo asíncrono prolongado en los manejadores.** Los manejadores no se
  esperan. Un manejador `async` que realice trabajo pesado se ejecutará, pero
  el bus de eventos no retrasará los eventos posteriores por él. Para tareas
  prolongadas, utiliza un trabajo programado y dispáralo desde el manejador.
- **Tratar los eventos de usuario como un mecanismo de transporte.** El bus de
  eventos de la aplicación opera en proceso y no ofrece garantías de entrega. Para
  eventos entre procesos, utiliza `titan-events` sobre redis o el
  módulo de notificaciones.

[Definición de módulos](../modules-system/defining-modules.md) explica dónde registrar los proveedores que emiten y manejan eventos.
