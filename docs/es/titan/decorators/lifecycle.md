---
sidebar_position: 2
id: "es/titan/decorators/lifecycle"
slug: "/es/docs/titan/decorators/lifecycle"
title: "Decoradores de ciclo de vida"
description: "PostConstruct, PreDestroy — y cuándo preferir interfaces."
locale: "es"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Decoradores de ciclo de vida {#lifecycle-decorators}

El trabajo del ciclo de vida puede declararse de dos maneras: implementando las interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy`, o decorando métodos con `@PostConstruct` / `@PreDestroy`.

El framework los trata de manera idéntica. Elige según tu intención.

## `@PostConstruct()` {#postconstruct}

Se ejecuta después de que el contenedor construye la instancia, en la fase `onInit` ordenada por dependencias. Es equivalente a implementar `OnInit.onInit()`.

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

Si hay varios métodos `@PostConstruct` en una misma clase, se ejecutan en orden de declaración.

## `@PreDestroy()` {#predestroy}

Se ejecuta durante el apagado, en la fase `onDestroy`. Es equivalente a implementar `OnDestroy.onDestroy()`.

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

Si hay varios métodos `@PreDestroy` en una misma clase, se ejecutan en orden de declaración. (El orden que se invierte es el de eliminación *entre instancias y módulos* —los dependientes se desmontan antes que sus dependencias—, no el de los múltiples métodos `@PreDestroy` dentro de una misma clase).

## Cuándo preferir la forma de interfaz {#when-to-prefer-the-interface-form}

La forma de interfaz (`implements OnInit`) se recomienda para:

- **Trabajo de ciclo de vida de propósito único** — un método por fase, con una firma que el sistema de tipos exige cumplir.
- **API pública** — la clase declara su participación en el ciclo de vida dentro de su firma de tipos, haciéndola explícita para quienes la lean.
- **Soporte de herramientas** — los IDE y el framework pueden detectar la interfaz y ofrecer mejor autocompletado y correcciones rápidas.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Cuándo preferir decoradores {#when-to-prefer-decorators}

La forma con decoradores es útil cuando:

- **Múltiples métodos de ciclo de vida del mismo tipo** — quieres que ocurran dos cosas en `onInit`, separadas para mayor legibilidad:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Patrones mixin** — una clase base quiere tener comportamiento de ciclo de vida sin obligar a las subclases a implementar una interfaz.

## Correspondencia con las fases del ciclo de vida {#mapping-to-lifecycle-phases}

| Decorador         | Interfaz equivalente    | Fase        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

No existe un decorador equivalente para `onStart` / `onStop` porque la distinción entre `onInit`/`onStart` y `onStop`/`onDestroy` es semánticamente importante: el framework busca que elijas según la fase, y la interfaz fuerza esa elección.

Para el trabajo de `onStart` / `onStop`, implementa la interfaz.

## Antipatrones {#anti-patterns}

- **Mezclar decoradores e interfaces en la misma clase.** Para la fase de inicialización, ambos *no* son acumulativos: si una clase tiene algún método `@PostConstruct`, el contenedor ejecuta esos y **omite** `onInit()`. No confíes en que ambos se ejecuten; elige un único estilo por clase.
- **Decoradores de ciclo de vida en métodos privados.** Funcionan, pero la intención es poco clara. El trabajo de ciclo de vida forma parte del contrato público de la clase, incluso si el método es privado.
- **Trabajo de ciclo de vida en métodos regulares.** Llamar a `await this.warmCache()` desde un constructor o desde un `setImmediate` diferido elude las garantías de ordenamiento del framework. Usa el hook adecuado.
