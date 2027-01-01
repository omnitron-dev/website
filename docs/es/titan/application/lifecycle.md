---
sidebar_position: 2
id: "es/titan/application/lifecycle"
slug: "/es/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy: cuándo se ejecuta cada uno, en qué orden y qué incluir en cada uno."
locale: "es"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Ciclo de vida {#lifecycle}

Los proveedores y los módulos participan en el ciclo de vida de la aplicación mediante distintos contratos de hooks:

- **Proveedores (`@Injectable()` / `@Service()`)** — Nexus DI invoca `onInit()` / `initialize()` / `@PostConstruct` en la inicialización y `onDestroy()` / `dispose()` / `@PreDestroy` en la destrucción (si un proveedor define tanto `dispose()` como `onDestroy()`, **solo se ejecuta `dispose()`**). Nexus DI **no** invoca `onStart()` ni `onStop()` en los proveedores.
- **Módulos (`@Module` / `IModule`) y `Application`** — Titan invoca `onRegister(app)`, `onStart(app)` y `onStop(app)` en las clases `@Module` registradas, así como los callbacks registrados mediante `app.onStart()` y `app.onStop()`.

## Los cuatro hooks {#the-four-hooks}

| Interfaz / Hook | Método | Propietario | Cuándo se ejecuta |
| --------------- | ------ | ----------- | ----------------- |
| `OnInit` | `onInit()` / `initialize()` | Proveedores (`@Injectable` / `@Service`) | Después de que el contenedor resuelva el proveedor (los singletons eager se ejecutan durante `Application.create()`); antes de `onStart` del módulo |
| `IModule` (`OnStart`) | `onStart(app)` | Clases `@Module` y `app.onStart()` | Secuencialmente en el orden de dependencias de módulos durante `app.start()` (`onRegister(app)` se ejecuta antes, durante el registro) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Proveedores (`@Injectable` / `@Service`) | Durante `app.stop()` **antes** de `onStop` / `onDestroy` del módulo (para que los proveedores drenen mientras los pools propiedad del módulo siguen abiertos) |
| `IModule` (`OnStop`) | `onStop(app)` | Clases `@Module` y `app.onStop()` | Durante `app.stop()` **después** de la eliminación de proveedores (`destroyInstances()`), secuencialmente en orden **inverso** de dependencias de módulos, seguido de la detención y limpieza de Netron |

El siguiente diagrama muestra las fases de los hooks frente al eje público `ApplicationState` (`created → starting → started → stopping → stopped`, además de `failed`). El `onInit` de los proveedores eager se ejecuta durante `Application.create()` (y cualquier inicialización restante se procesa durante `start()`), y durante `stop()` Titan ejecuta los hooks `app.onStop` → tareas de cierre → `onDestroy` / `dispose` de proveedores → `onStop` / `onDestroy` de módulos → detención de Netron → limpieza:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementa solo los que necesites. Un proveedor sin hooks es perfectamente válido: se construye y se utiliza sin ejecutar ningún código de ciclo de vida.

## Cuándo usar cada uno {#when-to-use-which}

- **`onInit` (proveedor)** — trabajo que genera el estado del que dependen los *consumidores de tu constructor*. Precarga de caché, validación de esquemas, precompilación de decodificadores. Se ejecuta antes de que cualquier proveedor que dependa de ti pueda terminar *su* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabajo que abre recursos externos o inicia actividad en segundo plano una vez completado el cableado de DI. Pool de conexiones de base de datos, cliente de Redis, registro de tareas programadas, observador de archivos.
- **`onStop` (`@Module` / `app.onStop`)** — cerrar lo que abrió `onStart`. Drenar el trabajo en curso. Cancelar temporizadores.
- **`onDestroy` / `dispose` (proveedor)** — limpieza final de recursos durante la eliminación del contenedor. Vaciar búferes, cerrar manejadores. **No inicies nuevo trabajo aquí.**

## Firmas de los hooks {#hook-signatures}

Los proveedores implementan `onInit()` / `onDestroy()` (o `@PostConstruct` / `@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Todos los métodos de hook pueden ser `async`. El framework espera a que cada uno termine. Los hooks de proveedor no reciben argumentos; los hooks de módulo `onRegister` / `onStart` / `onStop` reciben la instancia de `IApplication`.

## Hooks marcados con decoradores {#decorator-marked-hooks}

Los equivalentes mediante decoradores de `OnInit` y `OnDestroy` son `@PostConstruct` y `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` es equivalente a `OnInit.onInit()`; `@PreDestroy` es equivalente a `OnDestroy.onDestroy()` (recuerda: si un proveedor define `dispose()`, Nexus DI llama a `dispose()` en lugar de `onDestroy()`). Para las fases de inicio y detención de módulos, implementa `onStart(app)` / `onStop(app)` en tu clase `@Module` (o registra `app.onStart()` / `app.onStop()`): no existen equivalentes con decoradores, y Nexus DI no invoca `onStart` ni `onStop` en proveedores `@Injectable()` o `@Service()`.

## Garantías de orden de dependencias {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

El orden del ciclo de vida es:

| Fase | Orden |
| ---- | ----- |
| `onInit` (proveedores) | Orden topológico de dependencias (`A`, luego `B` y `D` después de `A`, luego `C` después de `B`) |
| `onStart` (módulos) | Orden topológico **secuencial** de módulos (`A`, luego `B`, `D`, `C`) |
| `onDestroy` / `dispose` (proveedores) | Se ejecuta **antes** de `onStop` del módulo para que los proveedores en drenaje aún puedan usar pools propiedad del módulo |
| `onStop` / `onDestroy` (módulos) | Orden topológico inverso **secuencial** de módulos (`C`, `D`, `B`, luego `A`) |

**Garantía.** No se llamará al `onInit` de tu proveedor hasta que cada proveedor del que depende tu constructor haya terminado `onInit`. Durante el cierre, los proveedores de DI se eliminan antes de que los módulos ejecuten `onStop` en orden inverso de dependencias, y los hooks de módulo se ejecutan secuencialmente (sin competir nunca entre módulos hermanos).

## Semántica de fallos {#failure-semantics}

- **Fallo en `onInit` o `onStart`** — se aborta el inicio. Los módulos que ya completaron `onStart` se revierten mediante su `onStop` en orden inverso, se elimina el contenedor, la aplicación pasa a `Failed` y `start()` se rechaza con el error original (los fallos de módulo se envuelven con el nombre del módulo y la fase que falló).
- **Fallo en `onStop`** — el cierre continúa. El fallo se registra con el nombre del proveedor que falló y se ejecuta el `onStop` del siguiente proveedor. Un `onStop` fallido no debe dejar bloqueados recursos retenidos por otros proveedores.
- **Fallo en `onDestroy`** — igual que en `onStop`. De todos modos, el cierre por fases tiene un tiempo límite estricto; consulta [Cierre](./shutdown.md).

## Hooks de ciclo de vida a nivel de aplicación {#application-level-lifecycle-hooks}

La interfaz `IApplication` también expone métodos simples de registro para hooks ad-hoc (no vinculados a un proveedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Estos resultan útiles para la configuración a nivel de aplicación que no pertenece a ningún módulo en particular (p. ej., vincular un SDK de terceros).

## Antipatrones {#anti-patterns}

- **Bucles de espera en los hooks de ciclo de vida.** Si te encuentras escribiendo `while (!this.ready) await sleep(100)`, estás invirtiendo la dependencia. Haz que aquello que produce la disponibilidad sea una dependencia de este proveedor; el framework lo secuenciará por ti.
- **Estado entre proveedores en `onInit`.** Leer el estado de otro proveedor durante `onInit` produce un comportamiento indefinido, ya que el otro proveedor puede no haber terminado aún su propio `onInit`. Usa `onStart` para estado entre proveedores si es indispensable.
- **Lanzar excepciones ante condiciones reintentables.** Un error lanzado aborta el inicio. Si una base de datos no está disponible brevemente al arrancar, conviene que `onStart` reintente con backoff (usa el helper `computeBackoff` en `@omnitron-dev/titan/utils`), en lugar de hacer caer el proceso.
- **Coordinación de cierre independiente.** Cuando ejecutes workers fuera de `Application`, usa directamente `LifecycleController` de `@omnitron-dev/titan/lifecycle`; consulta [Cierre ordenado](./shutdown.md#standalone-lifecycle-controller).
- **Olvidar `onStop`.** Todo lo que abriste en `onStart` debe cerrarse en `onStop`. El framework no puede liberar descriptores de archivos, sockets ni manejadores de temporizadores por ti.
