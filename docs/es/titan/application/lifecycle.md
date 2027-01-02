---
sidebar_position: 2
id: "es/titan/application/lifecycle"
slug: "/es/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy — cuándo se ejecuta cada uno, en qué orden y qué incluir en cada uno."
locale: "es"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Ciclo de vida {#lifecycle}

Los proveedores y los módulos participan en el ciclo de vida de la aplicación mediante distintos contratos de hooks:

- **Proveedores (`@Injectable()` / `@Service()`)** — Nexus DI invoca `onInit()` / `initialize()` / `@PostConstruct` durante la inicialización y `onDestroy()` / `dispose()` / `@PreDestroy` durante la destrucción (si un proveedor define tanto `dispose()` como `onDestroy()`, **solo se ejecuta `dispose()`**). Nexus DI **no** invoca `onStart()` ni `onStop()` en los proveedores.
- **Módulos (`@Module` / `IModule`) y `Application`** — Titan invoca `onRegister(app)`, `onStart(app)` y `onStop(app)` en las clases `@Module` registradas, así como los callbacks registrados mediante `app.onStart()` y `app.onStop()`.

## Los cuatro hooks {#the-four-hooks}

| Interfaz / Hook | Método | Propietario | Cuándo se ejecuta |
| --------------- | ------ | ----------- | ----------------- |
| `OnInit` | `onInit()` / `initialize()` | Proveedores (`@Injectable` / `@Service`) | Después de que el contenedor resuelve el proveedor (los singletons *eager* se ejecutan durante `Application.create()`); antes del `onStart` de los módulos |
| `IModule` (`OnStart`) | `onStart(app)` | Clases `@Module` y `app.onStart()` | Secuencialmente en orden de dependencias de módulos durante `app.start()` (`onRegister(app)` se ejecuta durante `app.start()` inmediatamente antes de `onStart(app)` de cada módulo) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Proveedores (`@Injectable` / `@Service`) | Durante `app.stop()`, **antes** del `onStop` / `onDestroy` de los módulos (para que los proveedores drenen mientras los pools propiedad de los módulos siguen abiertos) |
| `IModule` (`OnStop`) | `onStop(app)` | Clases `@Module` y `app.onStop()` | Durante `app.stop()`, **después** de la eliminación de proveedores (`destroyInstances()`), secuencialmente en orden **inverso** de dependencias de módulos, seguido de la detención de Netron y la limpieza |

El siguiente diagrama muestra las fases de los hooks frente al eje público `ApplicationState` (`created → starting → started → stopping → stopped`, además de `failed`). El `onInit` de los proveedores *eager* se ejecuta durante `Application.create()` (cualquier inicialización restante se procesa durante `start()`), y durante `stop()`, Titan ejecuta los hooks `app.onStop` → tareas de apagado → `onDestroy` / `dispose` de proveedores → `onStop` / `onDestroy` de módulos → detención de Netron → limpieza:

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

Implementa solo los que necesite tu aplicación. Un proveedor sin hooks es perfectamente válido: se construye y se utiliza sin ejecutar ningún código de ciclo de vida.

## Cuándo usar cada uno {#when-to-use-which}

- **`onInit` (proveedor)** — trabajo que genera estado del que dependen los *consumidores de tu constructor*. Precalentamiento de caché, validación de esquemas, precompilación de decodificadores. Se ejecuta antes de que cualquier proveedor que dependa de ti pueda finalizar *su* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabajo que abre recursos externos o inicia actividad en segundo plano una vez completado el cableado de DI. Pool de conexiones de base de datos, cliente de Redis, registro de tareas programadas, observador de archivos.
- **`onStop` (`@Module` / `app.onStop`)** — cerrar lo que abrió `onStart`. Drenar el trabajo en curso. Cancelar temporizadores.
- **`onDestroy` / `dispose` (proveedor)** — limpieza final de recursos durante la eliminación del contenedor. Vaciar búferes, cerrar manejadores (*handles*). **No inicies nuevo trabajo aquí.**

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

Todos los métodos de hook pueden ser `async`; el framework espera (`await`) a cada uno. Los hooks de proveedor no reciben argumentos; los hooks de módulo `onRegister` / `onStart` / `onStop` reciben la instancia de `IApplication`.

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

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy` equivale a `OnDestroy.onDestroy()` (recuerda: si un proveedor define `dispose()`, Nexus DI llama a `dispose()` en lugar de `onDestroy()`). Para las fases de inicio y detención de módulos, implementa `onStart(app)` / `onStop(app)` en tu clase `@Module` (o registra `app.onStart()` / `app.onStop()`); no existen equivalentes mediante decoradores, y Nexus DI no invoca `onStart` ni `onStop` en proveedores `@Injectable()` o `@Service()`.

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
| `onDestroy` / `dispose` (proveedores) | Se ejecuta **antes** del `onStop` de los módulos para que los proveedores en drenado aún puedan usar los pools propiedad de los módulos |
| `onStop` / `onDestroy` (módulos) | Orden topológico inverso **secuencial** de módulos (`C`, `D`, `B` y luego `A`) |

**Garantía.** El `onInit` de tu proveedor no se llamará hasta que cada proveedor del que depende tu constructor haya finalizado `onInit`. Durante el apagado, los proveedores de DI se eliminan antes de que los módulos ejecuten `onStop` en orden inverso de dependencias, y los hooks de módulo se ejecutan secuencialmente (sin competir nunca con módulos hermanos).

## Semántica de fallos {#failure-semantics}

- **Fallo en `onInit` o `onStart`** — un proveedor singleton *eager* cuyo `onInit` lanza un error durante `eagerlyInitialize()` de `Application.create()` rechaza `Application.create()` de inmediato (mientras que cualquier hook restante procesado por `container.initialize()` al final de `start()` captura y registra los errores sin abortar el inicio). Un fallo en el `onStart` de un módulo o de la aplicación aborta el arranque: los módulos que ya completaron `onStart` se revierten mediante su `onStop` en orden inverso, el contenedor se elimina, la aplicación pasa al estado `Failed` y `start()` se rechaza con el error de origen (los fallos de módulo se envuelven con el nombre del módulo y la fase que falló).
- **Fallo en `onStop`** — durante el apagado controlado (el comportamiento predeterminado), los fallos en el `onStop` de los módulos se registran y el apagado continúa para que un módulo con fallos no deje bloqueados recursos retenidos por otros módulos. Llamar a `app.stop({ graceful: false })` (sin `force: true`) vuelve a lanzar los errores de `onStop` de los módulos.
- **Fallo en `onDestroy`** — igual que `onStop` controlado. De todas formas, el apagado por fases tiene un tiempo límite estricto; consulta [Apagado](./shutdown.md).

## Hooks de ciclo de vida a nivel de aplicación {#application-level-lifecycle-hooks}

La interfaz `IApplication` también expone métodos sencillos de registro para hooks ad-hoc (no vinculados a un proveedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Son útiles para configuraciones a nivel de aplicación que no pertenecen a ningún módulo concreto (por ejemplo, enlazar un SDK de terceros).

## Antipatrones {#anti-patterns}

- **Bucles de espera en hooks de ciclo de vida.** Si te encuentras escribiendo `while (!this.ready) await sleep(100)`, estás invirtiendo la dependencia. Haz que aquello que produce el estado listo sea una dependencia de este proveedor; el framework lo secuenciará por ti.
- **Estado entre proveedores en `onInit`.** Leer el estado de otro proveedor durante `onInit` tiene un comportamiento indefinido, ya que el otro proveedor puede no haber terminado aún su propio `onInit`. Usa `onStart` para estado entre proveedores si es indispensable.
- **Lanzar excepciones ante condiciones reintentables.** Un error lanzado aborta el arranque. Si una base de datos no está disponible brevemente al iniciar, te conviene que `onStart` reintente con retroceso exponencial (*backoff*) usando la función auxiliar `computeBackoff` en `@omnitron-dev/titan/utils`, en lugar de provocar el fallo del proceso.
- **Coordinación de apagado independiente.** Al ejecutar workers fuera de `Application`, usa directamente `LifecycleController` desde `@omnitron-dev/titan/lifecycle` — consulta [Apagado controlado](./shutdown.md#standalone-lifecycle-controller).
- **Olvidar `onStop`.** Todo lo que hayas abierto en `onStart` debe cerrarse en `onStop`. El framework no puede liberar descriptores de archivos, sockets ni manejadores de temporizadores por ti.
