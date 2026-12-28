---
sidebar_position: 2
id: "es/titan/application/lifecycle"
slug: "/es/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy: cuándo se ejecuta cada uno, en qué orden y qué incluir en cada fase."
locale: "es"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Ciclo de vida {#lifecycle}

Cada proveedor en el contenedor tiene la opción de participar en el
ciclo de vida de la aplicación. Cuatro interfaces de hook, ejecutadas en
orden de dependencias, con contratos tipados.

## Los cuatro hooks {#the-four-hooks}

| Interfaz    | Método        | Se ejecuta cuando                                                                            |
| ----------- | ------------- | -------------------------------------------------------------------------------------------- |
| `OnInit`    | `onInit()`    | Después de que el contenedor resuelva el proveedor; antes de `onStart`                       |
| `OnStart`   | `onStart()`   | Después de que se completen todos los `onInit`; cuando la app entra en estado de ejecución   |
| `OnStop`    | `onStop()`    | Cuando se ejecuta `app.stop()`; en orden **inverso** de dependencias                         |
| `OnDestroy` | `onDestroy()` | Fase final de limpieza; después de `onStop`                                                  |

El siguiente diagrama muestra las fases de los hooks frente al eje
público `ApplicationState` (`created → starting → started → stopping →
stopped`, además de `failed`). `onInit` se ejecuta dentro de la transición
`starting` (principalmente durante la inicialización anticipada; consulta
[Arranque](./bootstrap.md)):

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
se construye y se utiliza sin ejecutar código de ciclo de vida para él.

## Cuándo usar cada uno {#when-to-use-which}

- **`onInit`**: trabajo que produce estado del que dependen los *consumidores
  de tu constructor*. Precarga de caché, validación de esquemas,
  precompilación de decodificadores. Se ejecuta antes de que cualquier
  servicio que dependa de ti pueda finalizar *su* `onInit`.
- **`onStart`**: trabajo que abre recursos externos o inicia actividad
  en segundo plano. Pool de conexiones de base de datos, cliente de Redis,
  registro de tareas programadas, observador de archivos.
- **`onStop`**: cerrar lo que `onStart` abrió. Drenar el trabajo en curso.
  Cancelar temporizadores.
- **`onDestroy`**: limpieza final. Vaciar búferes. Escribir el último
  estado en disco. **No inicies trabajo nuevo aquí.**

## Firmas de los hooks {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Los cuatro métodos pueden ser `async`. El framework espera a cada uno de
ellos. Las firmas son `() => void | Promise<void>`.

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

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy`
equivale a `OnDestroy.onDestroy()`. Para `OnStart` y `OnStop`,
implementa la interfaz correspondiente: no existen decoradores
equivalentes, lo cual es intencional (el límite entre inicio y parada es
semánticamente distinto y la interfaz obliga a tomar esa decisión).

## Garantías de orden de dependencias {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

El orden del ciclo de vida es:

| Fase        | Orden                                                                     |
| ----------- | ------------------------------------------------------------------------- |
| `onInit`    | `A`, luego `B` y `D` en paralelo, luego `C`                               |
| `onStart`   | Igual que `onInit`                                                        |
| `onStop`    | `C`, luego `B` y `D` en paralelo, luego `A`                               |
| `onDestroy` | Orden inverso; coordinación por fases — consulta [Apagado](./shutdown.md) |

**Garantía.** Tu `onInit` no se invocará hasta que todos los proveedores
de los que depende tu constructor hayan terminado su `onInit`. Tu `onStop`
se invocará antes de que se llame al `onStop` de cualquier proveedor del
que dependa tu constructor.

## Semántica de fallos {#failure-semantics}

- **Fallo en `onInit` o `onStart`**: el arranque se aborta. Los módulos
  que ya completaron `onStart` se revierten mediante su `onStop` en orden
  inverso, el contenedor se libera, la aplicación pasa a
  `Failed` y `start()` rechaza la promesa con el error original (los fallos
  de módulos se envuelven con el nombre del módulo y la fase que falló).
- **Fallo en `onStop`**: el apagado continúa. El fallo se registra con
  el nombre del proveedor que falló y se ejecuta el `onStop` del siguiente
  proveedor. Un `onStop` fallido no debe dejar bloqueados recursos
  retenidos por otros proveedores.
- **Fallo en `onDestroy`**: igual que en `onStop`. De cualquier modo, el
  apagado por fases tiene un tiempo límite estricto; consulta
  [Apagado](./shutdown.md).

## Hooks de ciclo de vida a nivel de aplicación {#application-level-lifecycle-hooks}

La interfaz `IApplication` también expone métodos de registro sencillos
para hooks ad hoc (no vinculados a un proveedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Son útiles para configuraciones a nivel de aplicación que no pertenecen
a ningún módulo específico (por ejemplo, vincular un SDK de terceros).

## Antipatrones {#anti-patterns}

- **Bucles de espera en hooks de ciclo de vida.** Si te encuentras
  escribiendo `while (!this.ready) await sleep(100)`, estás invirtiendo la
  dependencia. Haz que aquello que produce la disponibilidad sea una
  dependencia de este proveedor; el framework lo secuenciará por ti.
- **Estado entre proveedores en `onInit`.** Leer el estado de otro
  proveedor durante `onInit` tiene un comportamiento indefinido: el otro
  proveedor puede no haber terminado su propio `onInit` todavía. Si es
  necesario, usa `onStart` para acceder a estado entre proveedores.
- **Lanzar excepciones ante condiciones reintentables.** Un error lanzado
  aborta el arranque. Si una base de datos no está disponible brevemente al
  iniciar, conviene que `onStart` reintente con retroceso
  (usa el helper `computeBackoff` en `@omnitron-dev/titan/utils`) en lugar
  de provocar la caída del proceso.
- **Coordinación de apagado independiente.** Cuando ejecutes workers fuera
  de `Application`, utiliza directamente `LifecycleController` de
  `@omnitron-dev/titan/lifecycle` — consulta
  [Apagado ordenado](./shutdown.md#standalone-lifecycle-controller).
- **Olvidar `onStop`.** Todo lo que hayas abierto en `onStart` debe
  cerrarse en `onStop`. El framework no puede liberar descriptores de
  archivos, sockets ni identificadores de temporizadores por ti.
