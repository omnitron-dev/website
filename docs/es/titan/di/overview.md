---
sidebar_position: 1
id: "es/titan/di/overview"
slug: "/es/docs/titan/di/overview"
title: "Inyección de dependencias"
description: "Nexus: el contenedor IoC que gestiona cada objeto administrado por Titan."
locale: "es"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Inyección de dependencias {#dependency-injection}

El contenedor DI es la única fuente de verdad para cada objeto en una
aplicación de Titan. Se llama **Nexus** y se incluye en la subruta
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Esta página es el punto de entrada. Los mecanismos detallados se
encuentran en las referencias de cada página.

## Qué hace un contenedor DI {#what-a-di-container-does}

Tres tareas:

1. **Registro**: le indicas al contenedor «este token se asigna a este
   proveedor».
2. **Resolución**: solicitas un token al contenedor; este construye
   (o devuelve la instancia en caché de) lo que indique el proveedor.
3. **Ciclo de vida**: el contenedor decide cuándo una instancia construida
   se reutiliza, se limita a un ámbito o se libera.

En una aplicación de Titan, casi nunca llamas a `container.resolve`
directamente. Declaras una clase con dependencias en el constructor;
el contenedor recorre la firma del constructor, resuelve cada dependencia
y las inyecta.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Qué aporta Nexus más allá de un contenedor DI básico {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> Se eliminaron los módulos experimentales de malla de servicios, trazado
> distribuido y depurador DevTools (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` y `DEVTOOLS` son todos `false`). La exportación del
> grafo de dependencias y los observadores del ciclo de vida permanecen
> como diagnósticos estables; consulta [DevTools](./devtools.md).

- **Multitokens**: un único token puede contener múltiples proveedores
  (`createMultiToken<T[]>('Validators')`).
- **Inyección contextual**: `ContextManager` + estrategias
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) resuelven distintos proveedores por solicitud,
  inquilino o indicador de funcionalidad.
- **Middleware de DI**: `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware` y
  `TransactionMiddleware` envuelven la propia resolución.
- **Multiplataforma**: Node, Bun, Deno y navegador. Detección del entorno
  de ejecución mediante `Runtime`, `detectRuntime()`, `isBun()`,
  `isNode()`, `isDeno()` e `isBrowser()`.
- **Hooks de ciclo de vida**: `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, además de observadores integrados (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

No necesitas aprender un nuevo modelo mental —Nexus es «DI tal como ya
la conoces»—, pero las páginas avanzadas cubren las partes que van más
allá de lo básico.

## Un ejemplo completo {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

En una aplicación de Titan, no escribes llamadas a `container.register`;
`@Module`, `@Service` y `@Injectable` se traducen a los mismos registros
internamente.

## Qué garantiza el contenedor {#what-the-container-guarantees}

| Garantía                                      | Explicación                                                    |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Resolución topológica**                     | Las dependencias se construyen antes que los dependientes      |
| **Detección de ciclos**                       | Lanza `CircularDependencyError` en tiempo de resolución        |
| **Corrección de ámbito**                      | Un `Singleton` devuelve la misma instancia cada vez            |
| **Liberación**                                | `container.dispose()` ejecuta el desmontaje del ciclo de vida  |
| **Seguridad de tipos**                        | Los tokens están tipados; `resolve(LOGGER)` devuelve `ILogger` |
| **Resolución asíncrona**                      | `resolveAsync<T>(token)` para proveedores asíncronos           |

## Tipos de errores expuestos {#error-types-exposed}

La jerarquía de errores de Nexus (`NexusError` → subclases especializadas):

| Clase de error                    | Cuándo ocurre                                             |
| --------------------------------- | --------------------------------------------------------- |
| `RegistrationError`               | Registro de proveedor no válido                           |
| `ResolutionError`                 | Error genérico de resolución                              |
| `DependencyNotFoundError`         | Proveedor para el token no registrado                     |
| `CircularDependencyError`         | Ciclo detectado en el constructor                         |
| `ScopeMismatchError`              | Ámbito más estrecho capturado en un ámbito más amplio     |
| `NotInjectableError`              | Clase sin el decorador `@Injectable`                      |
| `DuplicateRegistrationError`      | Dos proveedores para el mismo token único                 |
| `InvalidProviderError`            | Definición de proveedor malformada                        |
| `InitializationError`             | La construcción del proveedor lanzó una excepción         |
| `AsyncResolutionError`            | Llamada síncrona a `resolve()` en un proveedor asíncrono  |
| `ContainerDisposedError`          | Resolución después de la liberación                       |
| `DisposalError`                   | Error durante el desmontaje                               |
| `NexusAggregateError`             | Múltiples errores agrupados (p. ej., liberación en paralelo) |
| `ModuleError`                     | Error de configuración a nivel de módulo                  |

## Lee las páginas en profundidad {#read-the-deep-pages}

| Tema                                          | Cuándo leerla                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| [Proveedores](./providers.md)                 | Los tipos de proveedores y cuándo usar cada uno                         |
| [Ámbitos](./scopes.md)                        | Transient / Singleton / Scoped / Request                                |
| [Tokens](./tokens.md)                         | Tokens de clase, símbolo, múltiples, diferidos, asíncronos y opcionales |
| [Multiinyección](./multi-injection.md)        | Patrones de plugins y cadenas de middleware                             |
| [Inyección contextual](./contextual-injection.md) | Por solicitud / por inquilino / por entorno                         |
| [Middleware](./middleware.md)                 | Cómo envolver la propia resolución                                      |
| [Dependencias circulares](./circular-dependencies.md) | Diagnóstico y corrección de ciclos                              |
| [DevTools](./devtools.md)                     | Inspección del contenedor en tiempo de ejecución                        |
