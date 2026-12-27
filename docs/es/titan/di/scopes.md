---
sidebar_position: 3
id: "es/titan/di/scopes"
slug: "/es/docs/titan/di/scopes"
title: "Ámbitos"
description: "Transient, Singleton, Scoped, Request: cómo decide Nexus cuándo reutilizar una instancia."
locale: "es"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Ámbitos {#scopes}

Un ámbito es la respuesta del contenedor a la pregunta "¿cuándo creo una nueva instancia?".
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

| Ámbito        | Nueva instancia por …                              | Uso recomendado                                        |
| ------------- | -------------------------------------------------- | ------------------------------------------------------ |
| `Singleton`   | Contenedor (una para toda la aplicación)           | Servicios sin estado, infraestructura (logger, pool de BD) |
| `Transient`   | Llamada a `resolve()` (cada vez)                   | Objetos de valor ligeros, builders                     |
| `Scoped`      | Ámbito de contenedor hijo                          | Estado por funcionalidad, factorías conscientes de la petición |
| `Request`     | Ámbito de petición                                 | Datos por petición — usuario actual, ID de petición    |

`Singleton` es el valor predeterminado.

## Singleton {#singleton}

Una única instancia durante todo el ciclo de vida del contenedor. El contenedor
almacena en caché el resultado del primer `resolve()` y lo devuelve en cada
llamada posterior.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Úsalo para**: servicios sin estado, servicios que mantienen infraestructura
compartida (pool, cliente, registro), servicios con una construcción costosa.

**Evítalo para**: servicios que mantienen estado por petición (usuario actual,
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

**Úsalo para**: objetos de valor ligeros (builders, formateadores,
calculadoras de vida corta) donde la instanciación es económica.

**Evítalo para**: servicios que asignan recursos (manejadores de archivos,
sockets, cachés grandes). Cada instancia genera fugas de recursos a menos que
se libere explícitamente.

## Scoped {#scoped}

Una instancia por cada ámbito de contenedor hijo. Se usa para aislar el estado
de una funcionalidad o de un manejador de peticiones.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

En el código cotidiano de Titan, `Scoped` se solapa con la encapsulación a nivel
de módulo; normalmente puedes lograr el mismo aislamiento declarando el
proveedor en el módulo propietario del ámbito y sin exportarlo.

## Request {#request}

Una instancia por ámbito de petición. El contenedor crea un ámbito hijo por
petición (normalmente por llamada de Netron); los proveedores en el ámbito
`Request` viven exactamente lo mismo que ese ámbito.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Úsalo para**:
- Mantener el usuario actual (establecido por el middleware de autenticación y
  leído por la lógica de negocio).
- Transportar el contexto de traza entre manejadores dentro de una misma petición.
- Manejadores de transacción por petición en módulos de base de datos.

**Evítalo para**: infraestructura compartida. Un pool de base de datos con
ámbito `Request` crearía una nueva conexión por petición, exactamente lo que el
pool busca evitar.

## Mezcla de ámbitos: la regla de "más estrecho dentro de más amplio" {#mixing-scopes--the-narrower-into-wider-rule}

Un proveedor de ámbito más amplio **no debe** depender de uno de ámbito más
estrecho. Esto produce un `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Por qué: un singleton vive durante toda la aplicación. Si captura un objeto con
ámbito de petición, ese objeto sobrevive a su ámbito y las peticiones
posteriores ven datos obsoletos.

La solución: inyectar una *factoría* que resuelva el ámbito más estrecho bajo
demanda, o usar `Lazy` (consulta [Tokens](./tokens.md)).

## Ciclo de vida por ámbito {#lifetime-by-scope}

| Ámbito        | Creación                          | Liberación                                         |
| ------------- | --------------------------------- | -------------------------------------------------- |
| `Singleton`   | Primera resolución                | `container.dispose()`                              |
| `Transient`   | Cada resolución                   | Nunca (responsabilidad del llamador)               |
| `Scoped`      | Primera resolución en el ámbito   | Liberación del ámbito hijo                         |
| `Request`     | Primera resolución en la petición | Fin de la petición                                 |

El contenedor no realiza seguimiento de las instancias `Transient`. Si
mantienen recursos, quien las solicita debe encargarse de liberarlas.

## Antipatrones {#anti-patterns}

- **`Singleton` para estado por petición.** Error frecuente; normalmente se
  soluciona envolviendo el estado en un servicio que inyecta un contexto con
  ámbito `Request`.
- **`Transient` para servicios que mantienen recursos.** Cada instancia genera
  fugas. Usa `Singleton` o un pool explícito.
- **`Request` para calculadoras sin estado.** Desperdicio innecesario: se crea
  una nueva instancia por petición sin ningún beneficio.
