---
sidebar_position: 5
id: "es/titan/application/events"
slug: "/es/docs/titan/application/events"
title: "Eventos de la aplicación"
description: "El bus de eventos del framework: qué se dispara, a qué suscribirse y qué ignorar."
locale: "es"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Eventos de la aplicación {#application-events}

El kernel emite un conjunto tipado de eventos a través del bus de eventos de `Application`. Suscríbete cuando necesites observar el comportamiento del framework o instrumentar el entorno de ejecución.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` y `off` están tipados a valores del enum `ApplicationEvent` (mientras que `emit` y `emitAsync` aceptan `ApplicationEvent | string`). Los manejadores reciben `(data, meta?)`, donde `meta` contiene los metadatos del evento. Los valores de retorno de los manejadores se ignoran.

## Eventos emitidos por el framework {#framework-emitted-events}

| Enum | Valor de cadena | Carga útil (tal como la emite el kernel) |
| ---- | --------------- | ---------------------------------------- |
| `ApplicationEvent.Starting` | `'starting'` | _(ninguna)_ |
| `ApplicationEvent.Started` | `'started'` | _(ninguna)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(ninguna)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(ninguna)_ |
| `ApplicationEvent.Error` | `'error'` | el `Error` sin procesar (o `{ error }` del bus) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }` (reconfiguración completa) o `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(reservado; no lo emite el propio kernel)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (o `{ error, recovered: true }`) |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` (o `{ reason, promise, recovered: true }` para rechazos operacionales recuperados) |
| `ApplicationEvent.StateSave` | `'state:save'` | _(ninguna)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | depende del emisor |

El enum completo se exporta como `ApplicationEvent` desde `@omnitron-dev/titan/application` o a través del barrel raíz.

## Manejadores tipados {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

El tipo de datos es el que el kernel realmente emite para ese evento; la forma exacta de los campos puede cambiar entre versiones menores, por lo que los manejadores que leen campos profundos deben ser defensivos (usar encadenamiento opcional).

## Eventos personalizados {#custom-events}

Los módulos pueden emitir cargas útiles personalizadas en `ApplicationEvent.Custom` (o convertir un nombre de evento de cadena personalizado a `ApplicationEvent` al suscribirse, ya que `on` / `once` / `off` restringen su tipo de parámetro a `ApplicationEvent`, mientras que `emit` / `emitAsync` aceptan `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Úsalo con moderación. Para eventos de dominio entre servicios, prefiere el módulo [`titan-events`](../modules/events): te ofrece validación de esquemas, entrega programada y composición estructurada de manejadores. El bus de eventos de la aplicación es para señalización a *nivel de framework* y notificaciones ligeras ad hoc, no para flujos de trabajo de negocio.

## Suscripciones comunes {#common-subscriptions}

### Tiempo de arranque {#boot-timing}

`Started` no lleva carga útil: lee `app.uptime` (ms desde el inicio) en el momento en que se dispara:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Señales de fallo {#crash-signals}

`Error` entrega el `Error` sin procesar (el bus de eventos en proceso puede envolverlo como `{ error }`; sé defensivo):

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

### Registro de apagado {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garantías de orden de eventos {#event-ordering-guarantees}

- Los eventos del framework para una misma fase se disparan en orden de dependencias (igual que los propios hooks).
- Los eventos emitidos desde dentro de un manejador se despachan de forma **síncrona y reentrante** (no hay cola interna: los listeners del evento anidado se ejecutan inmediatamente antes de que `emit()` regrese al manejador externo).
- `emit` **no** espera (`await`) a los manejadores. Para coordinación síncrona, usa en su lugar los hooks del ciclo de vida.

## Antipatrones {#anti-patterns}

- **Mutar el estado de la aplicación desde los manejadores.** Los manejadores son observadores. Si te encuentras iniciando o deteniendo proveedores desde un manejador, probablemente estás buscando un hook del ciclo de vida.
- **Trabajo asíncrono de larga duración en manejadores.** No se espera a los manejadores. Un manejador `async` que realice trabajo pesado se ejecutará, pero el bus de eventos no retrasará los eventos posteriores por él. Para trabajo prolongado, usa una tarea programada y dispárala desde el manejador.
- **Tratar los eventos de usuario como un transporte.** El bus de eventos de la aplicación funciona en proceso y no tiene garantías de entrega. Para eventos entre procesos, usa `titan-events` sobre redis o el módulo de notificaciones.

[Definición de módulos](../modules-system/defining-modules.md) explica dónde registrar los proveedores que emiten y manejan eventos.
