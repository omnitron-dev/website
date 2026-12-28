---
sidebar_position: 1
id: "es/titan/di/overview"
slug: "/es/docs/titan/di/overview"
title: "Inyección de dependencias"
description: "Nexus — el contenedor IoC que gestiona cada objeto administrado por Titan."
locale: "es"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Inyección de dependencias {#dependency-injection}

El contenedor de DI es la fuente única de verdad para cada objeto en una aplicación de Titan. Se llama **Nexus** y se distribuye en la subruta `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Esta página es el punto de entrada. Los mecanismos detallados se encuentran en las referencias de cada página.

## Qué hace un contenedor de DI {#what-a-di-container-does}

Tres tareas:

1. **Registro** — le indicas al contenedor "este token corresponde a este proveedor".
2. **Resolución** — le solicitas un token al contenedor; este construye (o devuelve la instancia en caché de) lo que indique el proveedor.
3. **Ciclo de vida** — el contenedor decide cuándo se reutiliza, se acota a un ámbito o se desecha una instancia construida.

En una aplicación de Titan, casi nunca llamas directamente a `container.resolve`. Declaras una clase con dependencias en el constructor; el contenedor recorre la firma del constructor, resuelve cada dependencia y las inyecta.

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

## Qué aporta Nexus más allá de un contenedor de DI básico {#what-nexus-brings-beyond-a-basic-di-container}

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

> Los módulos experimentales de Service Mesh, Distributed Tracing y el depurador de DevTools fueron eliminados (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING` y `DEVTOOLS` están todos en `false`). La exportación del grafo de dependencias y los observadores del ciclo de vida se mantienen como diagnósticos estables — consulta [DevTools](./devtools.md).

- **Multi-tokens** — un solo token puede contener múltiples proveedores (`createMultiToken<T>('Validators')`, resueltos mediante `resolveAll` o `@InjectAll`).
- **Inyección contextual** — `ContextManager` + estrategias (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`) resuelven distintos proveedores por solicitud / inquilino / feature flag.
- **Middleware de DI** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware` envuelven la resolución misma.
- **Multiplataforma** — Node, Bun, Deno y navegador. Detección del entorno de ejecución mediante `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`.
- **Hooks del ciclo de vida** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver`, además de observadores integrados (`AuditObserver`, `MemoryObserver`, `PerformanceObserver`).

No necesitas aprender un nuevo modelo mental — Nexus es "DI tal como ya lo conoces" —, pero las páginas avanzadas cubren las partes que van más allá de lo básico.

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

En una aplicación de Titan, no escribes llamadas a `container.register` — `@Module`, `@Service` y `@Injectable` se traducen en los mismos registros internamente.

## Qué garantiza el contenedor {#what-the-container-guarantees}

| Garantía | Explicación |
| --- | --- |
| **Resolución topológica** | Las dependencias se construyen antes que los dependientes |
| **Detección de ciclos** | Lanza `CircularDependencyError` en tiempo de resolución |
| **Corrección de ámbitos** | Un `Singleton` devuelve la misma instancia cada vez |
| **Liberación de recursos** | `container.dispose()` ejecuta la limpieza del ciclo de vida |
| **Seguridad de tipos** | Los tokens están tipados; `resolve(LOGGER)` devuelve `ILogger` |
| **Resolución asíncrona** | `resolveAsync<T>(token)` para proveedores asíncronos |

## Tipos de error expuestos {#error-types-exposed}

La jerarquía de errores de Nexus (`NexusError` → subclases especializadas):

| Clase de error | Cuándo |
| --- | --- |
| `RegistrationError` | Registro de proveedor no válido |
| `ResolutionError` | Fallo genérico de resolución |
| `DependencyNotFoundError` | Proveedor para el token no registrado |
| `CircularDependencyError` | Ciclo detectado en el constructor |
| `ScopeMismatchError` | Ámbito más estrecho capturado en un ámbito más amplio |
| `NotInjectableError` | Clase sin el decorador `@Injectable` |
| `DuplicateRegistrationError` | Dos proveedores para el mismo token único |
| `InvalidProviderError` | Definición de proveedor mal formada |
| `InitializationError` | La construcción del proveedor lanzó un error |
| `AsyncResolutionError` | Llamada síncrona a `resolve()` sobre un proveedor asíncrono |
| `ContainerDisposedError` | Resolución después de llamar a `dispose` |
| `DisposalError` | Error durante la limpieza |
| `NexusAggregateError` | Múltiples errores agrupados (p. ej., limpieza en paralelo) |
| `ModuleError` | Error de configuración a nivel de módulo |

## Consulta las páginas en profundidad {#read-the-deep-pages}

| Tema | Cuándo leerlo |
| --- | --- |
| [Proveedores](./providers.md) | Los tipos de proveedores y cuándo usar cada uno |
| [Ámbitos](./scopes.md) | Transient / Singleton / Scoped / Request |
| [Tokens](./tokens.md) | Tokens de clase, símbolo, múltiples, diferidos, asíncronos y opcionales |
| [Inyección múltiple](./multi-injection.md) | Patrones de plugins y cadenas de middleware |
| [Inyección contextual](./contextual-injection.md) | Por solicitud / por inquilino / por entorno |
| [Middleware](./middleware.md) | Envolver la resolución misma |
| [Dependencias circulares](./circular-dependencies.md) | Diagnóstico y corrección de ciclos |
| [DevTools](./devtools.md) | Inspección del contenedor en tiempo de ejecución |
