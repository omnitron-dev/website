---
sidebar_position: 2
id: "es/titan/application/lifecycle"
slug: "/es/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy: cuándo se ejecuta cada uno, en qué orden y qué incluir en cada fase."
locale: "es"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Ciclo de vida {#lifecycle}

Cada proveedor en el contenedor tiene la opción de participar en el
ciclo de vida de la aplicación. Cuatro interfaces de hooks, ejecutadas en
orden de dependencias, con contratos tipados.

## Los cuatro hooks {#the-four-hooks}

| Interfaz      | Método            | Cuándo se ejecuta                                                                        |
| ------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Después de que el contenedor resuelva el proveedor; antes de `onStart`                   |
| `OnStart`     | `onStart()`       | Después de que completen todos los `onInit`; cuando la app entra en estado de ejecución |
| `OnStop`      | `onStop()`        | Cuando se ejecuta `app.stop()`; en orden de dependencias **inverso**                     |
| `OnDestroy`   | `onDestroy()`     | Fase final de limpieza; después de `onStop`                                              |

El siguiente diagrama muestra las fases de los hooks frente al eje público
`ApplicationState` (`created → starting → started → stopping →
stopped`, además de `failed`). `onInit` se ejecuta dentro de la transición
`starting` (principalmente durante la inicialización temprana — consulta [Arranque](./bootstrap.md)):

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

Implementa solo los que necesites. Un proveedor sin hooks es totalmente
válido: se construye y se utiliza sin que se ejecute ningún código de ciclo de vida para él.

## Cuándo usar cada uno {#when-to-use-which}

- **`onInit`** — trabajo que produce el estado del que dependen los *consumidores
  de tu constructor*. Precarga de caché, validación de esquemas, precompilación de
  decodificadores. Se ejecuta antes de que cualquier servicio que dependa de ti pueda
  completar *su* `onInit`.
- **`onStart`** — trabajo que abre recursos externos o inicia actividad en
  segundo plano. Pool de conexiones de base de datos, cliente de Redis,
  registro de tareas programadas, observador de archivos.
- **`onStop`** — cierra lo que abrió `onStart`. Drena el trabajo en curso.
  Cancela temporizadores.
- **`onDestroy`** — limpieza final. Vacía los búferes. Escribe el último estado
  en disco. **No inicies trabajo nuevo aquí.**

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

Los cuatro métodos pueden ser `async`. El framework espera a que cada uno termine. Las
firmas son `() => void | Promise<void>`.

## Hooks marcados con decoradores {#decorator-marked-hooks}

Los equivalentes con decoradores de `OnInit` y `OnDestroy` son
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
implementa la interfaz correspondiente: no existen equivalentes con decoradores,
lo cual es deliberado (el límite entre inicio y parada es semánticamente
distinto y la interfaz obliga a tomar esa decisión de diseño).

## Garantías de orden de dependencias {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

El orden del ciclo de vida es:

| Fase        | Orden                                                              |
| ----------- | ------------------------------------------------------------------ |
| `onInit`    | `A`, luego `B` y `D` en paralelo, luego `C`                        |
| `onStart`   | Igual que `onInit`                                                 |
| `onStop`    | `C`, luego `B` y `D` en paralelo, luego `A`                        |
| `onDestroy` | Orden inverso; coordinación por fases — consulta [Apagado](./shutdown.md) |

**Garantía.** No se llamará a tu `onInit` hasta que todos los proveedores
de los que depende tu constructor hayan terminado su `onInit`. Se llamará a tu
`onStop` antes de que se llame al `onStop` de cualquier proveedor del que dependa
tu constructor.

## Semántica de fallos {#failure-semantics}

- **Fallo en `onInit` u `onStart`** — se aborta el arranque. Los módulos
  que ya completaron `onStart` se revierten mediante su `onStop`
  en orden inverso, se desecha el contenedor, la aplicación pasa al estado
  `Failed` y `start()` rechaza la promesa con el error original (los fallos de
  módulo se envuelven con el nombre del módulo y la fase que falló).
- **Fallo en `onStop`** — el apagado continúa. El fallo se registra
  con el nombre del proveedor afectado y se ejecuta el `onStop` del siguiente
  proveedor. Un fallo en `onStop` no debe dejar recursos bloqueados
  en otros proveedores.
- **Fallo en `onDestroy`** — igual que en `onStop`. De todas formas, el
  apagado por fases tiene un tiempo de espera límite estricto; consulta
  [Apagado](./shutdown.md).

## Hooks de ciclo de vida a nivel de aplicación {#application-level-lifecycle-hooks}

La interfaz `IApplication` también expone métodos simples de registro
para hooks ad hoc (no vinculados a un proveedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Resultan útiles para la configuración a nivel de aplicación que no pertenece
a ningún módulo en particular (por ejemplo, vincular un SDK de terceros).

## Antipatrones {#anti-patterns}

- **Bucles de espera en hooks de ciclo de vida.** Si te ves escribiendo
  `while (!this.ready) await sleep(100)`, estás invirtiendo la
  dependencia. Haz que aquello que genera la disponibilidad sea una
  dependencia de este proveedor; el framework lo secuenciará por ti.
- **Estado entre proveedores en `onInit`.** Leer el estado de otro proveedor
  durante `onInit` es un comportamiento indefinido: el otro proveedor podría no
  haber terminado su propio `onInit` todavía. Usa `onStart` para el estado entre
  proveedores si es necesario.
- **Lanzar excepciones ante condiciones reintentables.** Un error lanzado aborta
  el arranque. Si una base de datos no está disponible brevemente al iniciar, lo
  ideal es que `onStart` reintente con retroceso exponencial (usa el auxiliar
  `computeBackoff` en `utils/backoff`), no que detenga el proceso.
- **Olvidar `onStop`.** Todo lo que hayas abierto en `onStart` debe
  cerrarse en `onStop`. El framework no puede liberar descriptores de archivos,
  sockets ni identificadores de temporizadores por ti.
