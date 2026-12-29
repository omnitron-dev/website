---
sidebar_position: 2
id: "es/titan/application/lifecycle"
slug: "/es/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy: cuándo se ejecuta cada uno, en qué orden y qué incluir en cada cual."
locale: "es"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Ciclo de vida {#lifecycle}

Los proveedores y los módulos participan en el ciclo de vida de la aplicación mediante distintos contratos de hooks:

- **Proveedores (`@Injectable()` / `@Service()`)** — Nexus DI invoca
  `onInit()` / `initialize()` / `@PostConstruct` en la inicialización y
  `onDestroy()` / `dispose()` / `@PreDestroy` en el desmontaje (si un proveedor
  define tanto `dispose()` como `onDestroy()`, **solo se ejecuta `dispose()`**).
  Nexus DI **no** invoca `onStart()` ni `onStop()` en los proveedores.
- **Módulos (`@Module` / `IModule`) y `Application`** — Titan invoca
  `onRegister(app)`, `onStart(app)` y `onStop(app)` en las clases `@Module`
  registradas, así como los callbacks registrados mediante `app.onStart()` y `app.onStop()`.

## Los cuatro hooks {#the-four-hooks}

| Interfaz / Hook | Método | Propietario | Cuándo se ejecuta |
| --------------- | ------ | ----------- | ----------------- |
| `OnInit` | `onInit()` / `initialize()` | Proveedores (`@Injectable` / `@Service`) | Después de que el contenedor resuelve el proveedor; antes de `onStart` del módulo |
| `IModule` (`OnStart`) | `onStart(app)` | Clases `@Module` y `app.onStart()` | Después del `onInit` temprano de los proveedores; una vez que la aplicación entra en estado de ejecución (`onRegister(app)` se ejecuta antes durante el registro) |
| `IModule` (`OnStop`) | `onStop(app)` | Clases `@Module` y `app.onStop()` | Cuando se ejecuta `app.stop()`; en orden **inverso** de dependencias de módulos |
| `OnDestroy` | `onDestroy()` / `dispose()` | Proveedores (`@Injectable` / `@Service`) | Fase final de eliminación del contenedor DI; después de `onStop` |

El siguiente diagrama muestra las fases de los hooks sobre el eje público
`ApplicationState` (`created → starting → started → stopping →
stopped`, además de `failed`). `onInit` se ejecuta dentro de la transición
`starting` (principalmente durante la inicialización temprana; consulta [Arranque](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementa solo los que necesites. Un proveedor sin hooks es válido:
se construye y se utiliza sin que se ejecute código de ciclo de vida para él.

## Cuándo usar cada uno {#when-to-use-which}

- **`onInit` (proveedor)** — trabajo que genera el estado del que dependen
  *los consumidores de tu constructor*. Precarga de caché, validación de
  esquemas, precompilación de decodificadores. Se ejecuta antes de que
  cualquier proveedor que dependa de ti pueda finalizar *su* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabajo que abre recursos externos
  o inicia actividad en segundo plano una vez completado el cableado de DI.
  Pool de conexiones a bases de datos, cliente de Redis, registro de tareas
  programadas, observador de archivos.
- **`onStop` (`@Module` / `app.onStop`)** — cerrar lo que abrió `onStart`.
  Drenar el trabajo en curso. Cancelar temporizadores.
- **`onDestroy` / `dispose` (proveedor)** — limpieza final de recursos durante
  la eliminación del contenedor. Vaciar búferes, cerrar manejadores. **No inicies
  nuevo trabajo aquí.**

## Firmas de los hooks {#hook-signatures}

Los proveedores implementan `onInit()` / `onDestroy()` (o `@PostConstruct` /
`@PreDestroy`):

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

Todos los métodos de hook pueden ser `async`. El framework espera a que cada uno
finalice con `await`. Los hooks de proveedor no reciben argumentos; los hooks de módulo
`onRegister` / `onStart` / `onStop` reciben la instancia de `IApplication`.

## Hooks marcados con decoradores {#decorator-marked-hooks}

Los decoradores equivalentes a `OnInit` y `OnDestroy` son
`@PostConstruct` y `@PreDestroy`:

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

`@PostConstruct` es equivalente a `OnInit.onInit()`; `@PreDestroy`
es equivalente a `OnDestroy.onDestroy()` (recuerda: si un proveedor define
`dispose()`, Nexus DI llama a `dispose()` en lugar de `onDestroy()`). Para las fases
de inicio y detención de módulos, implementa `onStart(app)` / `onStop(app)` en tu clase
`@Module` (o registra `app.onStart()` / `app.onStop()`); no existen equivalentes
con decoradores, y Nexus DI no invoca `onStart` / `onStop` en proveedores
`@Injectable()` o `@Service()`.

## Garantías de orden de dependencias {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

El orden del ciclo de vida es:

| Fase        | Orden                                                                   |
| ----------- | ----------------------------------------------------------------------- |
| `onInit`    | `A`, luego `B` y `D` en paralelo, luego `C`                             |
| `onStart`   | Igual que `onInit`                                                      |
| `onStop`    | `C`, luego `B` y `D` en paralelo, luego `A`                             |
| `onDestroy` | Orden inverso; coordinación por fases — consulta [Apagado](./shutdown.md) |

**Garantía.** Tu `onInit` no se ejecutará hasta que todos los proveedores
de los que depende tu constructor hayan terminado su `onInit`. Tu `onStop`
se ejecutará antes de que se llame al `onStop` de cualquier proveedor del
que dependa tu constructor.

## Semántica de fallos {#failure-semantics}

- **Fallo en `onInit` o `onStart`** — se aborta el arranque. Los módulos
  que ya completaron `onStart` se revierten mediante su `onStop`
  en orden inverso, se elimina el contenedor, la aplicación pasa al estado
  `Failed` y `start()` rechaza la promesa con el error original (los fallos
  de módulos se envuelven con el nombre del módulo y la fase que falló).
- **Fallo en `onStop`** — el apagado continúa. El fallo se registra
  con el nombre del proveedor que falló; a continuación se ejecuta el
  `onStop` del siguiente proveedor. Un `onStop` fallido no debe dejar
  recursos bloqueados pertenecientes a otros proveedores.
- **Fallo en `onDestroy`** — igual que `onStop`. De todos modos, el apagado
  por fases tiene un tiempo límite estricto; consulta
  [Apagado](./shutdown.md).

## Hooks de ciclo de vida a nivel de aplicación {#application-level-lifecycle-hooks}

La interfaz `IApplication` también expone métodos simples de registro
para hooks ad-hoc (no vinculados a un proveedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Estos resultan útiles para la configuración a nivel de aplicación que no pertenece
a ningún módulo en particular (por ejemplo, vincular un SDK de terceros).

## Antipatrones {#anti-patterns}

- **Bucles de espera en hooks de ciclo de vida.** Si te encuentras escribiendo
  `while (!this.ready) await sleep(100)`, estás invirtiendo la
  dependencia. Haz que aquello que produce la disponibilidad sea una
  dependencia de este proveedor; el framework lo secuenciará por ti.
- **Estado entre proveedores en `onInit`.** Leer el estado de otro proveedor
  durante `onInit` produce un comportamiento indefinido: el otro proveedor
  podría no haber terminado aún su propio `onInit`. Si es imprescindible, usa
  `onStart` para el estado entre proveedores.
- **Lanzar excepciones ante condiciones reintentables.** Un error lanzado aborta
  el arranque. Si una base de datos no está disponible brevemente al inicio,
  conviene que `onStart` reintente con retroceso exponencial (usa el helper
  `computeBackoff` de `@omnitron-dev/titan/utils`) en lugar de provocar la caída del proceso.
- **Coordinación de apagado independiente.** Cuando ejecutes workers fuera de
  `Application`, usa directamente `LifecycleController` de `@omnitron-dev/titan/lifecycle`
  — consulta [Apagado ordenado](./shutdown.md#standalone-lifecycle-controller).
- **Olvidar `onStop`.** Todo lo que abras en `onStart` debe cerrarse en
  `onStop`. El framework no puede liberar descriptores de archivos, sockets ni
  manejadores de temporizadores por ti.
