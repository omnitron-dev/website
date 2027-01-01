---
sidebar_position: 3
id: "es/titan/di/scopes"
slug: "/es/docs/titan/di/scopes"
title: "Ámbitos"
description: "Transient, Singleton, Scoped, Request: cómo decide Nexus cuándo reutilizar una instancia."
locale: "es"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Ámbitos {#scopes}

Un ámbito es la respuesta del contenedor a «¿cuándo creo una nueva instancia?».
Nexus tiene cuatro:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Ámbito        | Nueva instancia por…                               | Usar para                                                       |
| ------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| `Singleton`   | Contenedor (una para toda la aplicación)           | Servicios sin estado, infraestructura (logger, pool de BD)      |
| `Transient`   | Llamada a `resolve()` (cada vez)                   | Objetos de valor ligeros, builders                              |
| `Scoped`      | Ámbito de contenedor hijo                          | Estado por funcionalidad, fábricas conscientes de solicitudes   |
| `Request`     | Ámbito de solicitud                                | Datos por solicitud: usuario actual, ID de solicitud            |

`Singleton` es el valor predeterminado. La precedencia de ámbito es: `scope` explícito del proveedor >
metadatos del decorador de clase > opciones de registro (`useValue` siempre devuelve el
valor proporcionado). Las resoluciones asíncronas concurrentes particionan las promesas en curso por
`(scopeId, registration)` para que distintos ámbitos nunca compartan promesas pendientes.

## Singleton {#singleton}

Una instancia durante todo el ciclo de vida del contenedor. El contenedor almacena en caché
el resultado de la primera llamada a `resolve()` y lo devuelve en cada
llamada posterior.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Usar para**: servicios sin estado, servicios que mantienen
infraestructura compartida (pool, cliente, registro), servicios con una
construcción costosa.

**Evitar para**: servicios que mantienen estado por solicitud (usuario actual,
manejador de transacción). Usa `Request` en su lugar.

## Transient {#transient}

Una nueva instancia cada vez que el contenedor resuelve el token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Usar para**: objetos de valor ligeros (builders, formateadores,
calculadoras de vida corta) cuya instanciación es económica.

**Evitar para**: servicios que asignan recursos (manejadores de archivos,
sockets, cachés grandes). Cada instancia genera fugas a menos que se
libere explícitamente.

## Scoped {#scoped}

Una instancia por ámbito de contenedor hijo. Se usa para aislar el estado de una
funcionalidad o de un manejador de solicitudes.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

En el código habitual de Titan, `Scoped` se solapa con la encapsulación a nivel
de módulo; por lo general puedes lograr el mismo aislamiento declarando el
proveedor en el módulo propietario del ámbito y sin exportarlo.

## Request {#request}

Una instancia por ámbito de solicitud. El contenedor crea un ámbito hijo
por solicitud (normalmente por cada llamada de Netron); los proveedores con ámbito
`Request` viven exactamente tanto como ese ámbito.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Usar para**:
- Mantener el usuario actual (establecido por el middleware de autenticación y leído por
  la lógica de negocio).
- Transportar el contexto de traza entre manejadores dentro de una misma solicitud.
- Manejadores de transacción por solicitud en módulos de base de datos.

**Evitar para**: infraestructura compartida. Un pool de base de datos con ámbito `Request`
crearía una nueva conexión por solicitud, justo lo que el
pool busca evitar.

## Mezcla de ámbitos: la regla de «más estrecho en más amplio» {#mixing-scopes--the-narrower-into-wider-rule}

Un proveedor de ámbito más amplio **no debería** depender de uno de ámbito más
estrecho (por ejemplo, un singleton que inyecta un objeto con ámbito de solicitud):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Por qué: un singleton vive durante toda la aplicación. Si captura un
objeto con ámbito de solicitud, ese objeto sobrevive a su ámbito y las solicitudes
posteriores ven datos obsoletos.

> **Nota sobre la aplicación de esta regla:** Aunque `ScopeMismatchError` se exporta desde
> `@omnitron-dev/titan/nexus`, el contenedor actualmente **no** lo detecta ni lo
> lanza en tiempo de ejecución cuando un singleton depende de un proveedor con ámbito de solicitud.
> Haz cumplir este límite mediante revisiones de código y pruebas.

La solución: inyecta una *fábrica* que resuelva el ámbito más estrecho bajo
demanda, o usa `@Lazy` (consulta [Tokens](./tokens.md)).

## Ciclo de vida por ámbito {#lifetime-by-scope}

| Ámbito        | Creación                           | Liberación                                          |
| ------------- | ---------------------------------- | --------------------------------------------------- |
| `Singleton`   | Primera resolución                 | `container.dispose()`                               |
| `Transient`   | Cada resolución                    | Nunca (responsabilidad del llamador)                |
| `Scoped`      | Primera resolución en el ámbito    | Liberación del ámbito hijo                          |
| `Request`     | Primera resolución en la solicitud | Fin de la solicitud                                 |

Las instancias `Transient` no son rastreadas por el contenedor. Si
mantienen recursos, el llamador debe liberarlos.

## Antipatrones {#anti-patterns}

- **`Singleton` para estado por solicitud.** Error frecuente; normalmente
  se soluciona envolviendo el estado en un servicio que inyecta un
  contexto con ámbito `Request`.
- **`Transient` para servicios que mantienen recursos.** Cada instancia
  genera fugas. Usa `Singleton` o un pooling explícito.
- **`Request` para calculadoras sin estado.** Ineficiente: una nueva
  instancia por solicitud sin ningún beneficio.
