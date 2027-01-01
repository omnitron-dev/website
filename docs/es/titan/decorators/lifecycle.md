---
sidebar_position: 2
id: "es/titan/decorators/lifecycle"
slug: "/es/docs/titan/decorators/lifecycle"
title: "Decoradores de ciclo de vida"
description: "PostConstruct, PreDestroy — y cuándo preferir interfaces."
locale: "es"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Decoradores de ciclo de vida {#lifecycle-decorators}

El trabajo del ciclo de vida puede declararse de dos maneras: implementando las
interfaces `OnInit` / `OnDestroy` (exportadas desde `@omnitron-dev/titan` y
`@omnitron-dev/titan/application`) y `OnStart` / `OnStop` (exportadas desde
`@omnitron-dev/titan/application`, no desde la entrada raíz), o decorando
métodos con `@PostConstruct` / `@PreDestroy`.

El framework las trata de forma idéntica. Elige según la intención.

## `@PostConstruct()` {#postconstruct}

Se ejecuta después de que el contenedor construya la instancia, en la fase
`onInit` ordenada por dependencias. Equivale a implementar
`OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Múltiples métodos `@PostConstruct` en una misma clase se ejecutan en el orden
de declaración.

## `@PreDestroy()` {#predestroy}

Se ejecuta durante el apagado, en la fase `onDestroy`. Equivale a
implementar `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Múltiples métodos `@PreDestroy` en una misma clase se ejecutan en el orden
de declaración. (El orden de eliminación *entre instancias/módulos* es el que
se invierte — los dependientes se desmontan antes que sus dependencias —, no
los múltiples métodos `@PreDestroy` dentro de una misma clase.)

## Cuándo preferir la forma de interfaz {#when-to-prefer-the-interface-form}

La forma de interfaz (`implements OnInit`) se recomienda para:

- **Trabajo de ciclo de vida con un único propósito** — un método por fase, con
  una firma que el sistema de tipos exige cumplir.
- **API pública** — la clase declara su participación en el ciclo de vida en su
  firma de tipo, haciéndolo explícito para quienes la leen.
- **Soporte de herramientas** — los IDE y el framework pueden detectar la
  interfaz y ofrecer un mejor autocompletado y correcciones rápidas.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Los proveedores no ejecutan `onStart` / `onStop`:** Nexus DI solo invoca
> `onInit()` / `initialize()` / `@PostConstruct` y `dispose()` / `onDestroy()`
> / `@PreDestroy` en proveedores `@Service` y `@Injectable`. Coloca `onStart` /
> `onStop` en clases `@Module` (`IModule`) o regístralos mediante
> `app.onStart()` / `app.onStop()`.

## Cuándo preferir decoradores {#when-to-prefer-decorators}

La forma con decoradores es útil cuando:

- **Múltiples métodos de ciclo de vida del mismo tipo** — quieres que ocurran
  dos cosas en `onInit`, separadas para mayor legibilidad:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Patrones de mixin** — una clase base requiere comportamiento de ciclo de
  vida sin obligar a las subclases a implementar una interfaz.

## Mapeo a las fases del ciclo de vida {#mapping-to-lifecycle-phases}

| Decorador         | Interfaz equivalente | Propietario | Fase |
| ----------------- | -------------------- | ----------- | ---- |
| `@PostConstruct`  | `OnInit.onInit()`    | Proveedores (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Clases `@Module` y `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Clases `@Module` y `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Proveedores (`@Injectable` / `@Service`) | `onDestroy` |

No existe un decorador equivalente para `onStart` / `onStop` porque esos hooks
pertenecen a clases `@Module` (`IModule`) y a `Application` (`app.onStart` /
`app.onStop`), no a proveedores individuales de DI. Implementa `IModule` en la
clase del módulo o registra hooks `app.onStart()` / `app.onStop()`.

## Antipatrones {#anti-patterns}

- **Mezclar decoradores e interfaces en la misma clase.** Para la fase de
  inicialización ambos *no* son acumulativos: si una clase tiene algún método
  `@PostConstruct`, el contenedor ejecuta esos y **omite** `onInit()`. No
  confíes en que ambos se disparen; elige un solo estilo por clase.
- **Decoradores de ciclo de vida en métodos privados.** Funcionan, pero la
  intención no queda clara. El trabajo de ciclo de vida forma parte del contrato
  público de la clase, incluso si el método es privado.
- **Trabajo de ciclo de vida en métodos regulares.** Llamar a `await
  this.warmCache()` desde un constructor o desde un `setImmediate` diferido
  omite las garantías de ordenación del framework. Utiliza el hook adecuado.
