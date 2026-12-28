---
sidebar_position: 2
id: "es/titan/decorators/lifecycle"
slug: "/es/docs/titan/decorators/lifecycle"
title: "Decoradores de ciclo de vida"
description: "PostConstruct, PreDestroy — y cuándo preferir las interfaces."
locale: "es"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Decoradores de ciclo de vida {#lifecycle-decorators}

El trabajo del ciclo de vida puede declararse de dos maneras: implementando las interfaces `OnInit` / `OnDestroy` (exportadas desde `@omnitron-dev/titan` y `@omnitron-dev/titan/application`) y `OnStart` / `OnStop` (exportadas desde `@omnitron-dev/titan/application`, no desde la entrada raíz), o decorando métodos con `@PostConstruct` / `@PreDestroy`.

El framework los trata de forma idéntica. Elige según tu intención.

## `@PostConstruct()` {#postconstruct}

Se ejecuta después de que el contenedor construya la instancia, en la fase `onInit` ordenada por dependencias. Equivale a implementar `OnInit.onInit()`.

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

Si hay múltiples métodos `@PostConstruct` en una misma clase, se ejecutan en orden de declaración.

## `@PreDestroy()` {#predestroy}

Se ejecuta durante el apagado, en la fase `onDestroy`. Equivale a implementar `OnDestroy.onDestroy()`.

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

Si hay múltiples métodos `@PreDestroy` en una misma clase, se ejecutan en orden de declaración. (Lo que se invierte es el orden de eliminación *entre instancias o módulos* —los dependientes se destruyen antes que sus dependencias—, no los múltiples métodos `@PreDestroy` dentro de una misma clase.)

## Cuándo preferir la forma con interfaz {#when-to-prefer-the-interface-form}

Se recomienda la forma con interfaz (`implements OnInit`) para:

- **Trabajo de ciclo de vida con un único propósito** — un método por fase, con una firma que el sistema de tipos exige.
- **API pública** — la clase declara su participación en el ciclo de vida en su firma de tipo, haciéndolo explícito para quienes la leen.
- **Soporte de herramientas** — los IDE y el framework pueden detectar la interfaz y ofrecer mejor autocompletado o correcciones rápidas.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Cuándo preferir los decoradores {#when-to-prefer-decorators}

La forma con decoradores resulta útil cuando:

- **Múltiples métodos de ciclo de vida del mismo tipo** — quieres que ocurran dos cosas en `onInit`, separadas para mayor legibilidad:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Patrones de mixin** — una clase base necesita comportamiento de ciclo de vida sin obligar a las subclases a implementar una interfaz.

## Correspondencia con las fases del ciclo de vida {#mapping-to-lifecycle-phases}

| Decorador         | Interfaz equivalente  | Fase        |
| ----------------- | --------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`     | `onInit`    |
| —                 | `OnStart.onStart()`   | `onStart`   |
| —                 | `OnStop.onStop()`     | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

No existe ningún decorador equivalente para `onStart` / `onStop` porque la distinción entre `onInit`/`onStart` y `onStop`/`onDestroy` es semánticamente importante: el framework busca que elijas según la fase, y la interfaz obliga a tomar esa decisión.

Para el trabajo en `onStart` / `onStop`, implementa la interfaz.

## Antipatrones {#anti-patterns}

- **Mezclar decoradores e interfaces en la misma clase.** Para la fase de inicialización ambos *no* son aditivos: si una clase tiene algún método `@PostConstruct`, el contenedor ejecuta esos métodos y **omite** `onInit()`. No des por hecho que ambos se dispararán; elige un solo estilo por clase.
- **Decoradores de ciclo de vida en métodos privados.** Funcionan, pero la intención no queda clara. El trabajo del ciclo de vida forma parte del contrato público de la clase, incluso si el método es privado.
- **Trabajo de ciclo de vida en métodos normales.** Llamar a `await this.warmCache()` desde un constructor o desde un `setImmediate` diferido omite las garantías de ordenamiento del framework. Usa el hook adecuado.
