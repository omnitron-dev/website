---
sidebar_position: 8
id: "es/titan/di/circular-dependencies"
slug: "/es/docs/titan/di/circular-dependencies"
title: "Dependencias circulares"
description: "Detecta, diagnostica y rompe ciclos en el grafo de DI."
locale: "es"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Dependencias circulares {#circular-dependencies}

Una dependencia circular es un ciclo en el grafo de constructores: el constructor de A necesita a B y el constructor de B necesita a A. El contenedor no puede construir ninguno sin que el otro esté ya construido. Nexus detecta esto y lanza `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Qué se muestra {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

El mensaje (generado por el formateador de errores accionables de Nexus) nombra cada nodo del ciclo, en orden, y enumera las soluciones: extraer un servicio compartido, usar inyección diferida, cambiar a inyección por propiedades o usar `forwardRef()`.

## Por qué los ciclos son perjudiciales {#why-cycles-are-bad}

Más allá de que «el contenedor no puede hacer su trabajo»:

- **El orden de construcción es indefinido.** Si tanto A como B pudieran construirse en algún orden, ese orden se filtra en la semántica en tiempo de ejecución. Las pruebas pasan bajo un orden y fallan bajo otro.
- **La refactorización es frágil.** Un método se mueve de A a B y el ciclo se cierra de repente. La compilación falla y nadie sabe por qué.
- **Indicio arquitectónico negativo.** Dos módulos que dependen mutuamente suelen tener un concepto compartido que ambos necesitan conocer. Extraerlo es casi siempre la decisión correcta.

## Tres formas de romper un ciclo {#three-ways-to-break-a-cycle}

### 1. Extraer el concepto compartido {#1-extract-the-shared-concept}

La mayoría de los ciclos ocultan un tercer concepto que debería ser su propio módulo.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Esta es la solución más limpia. El tercer concepto suele ser un «directorio», «registro», «contexto» o «núcleo» del dominio.

### 2. Invertir la dependencia {#2-invert-the-dependency}

Si A y B realmente se necesitan mutuamente en tiempo de ejecución, reestructura el código para que la dependencia en el constructor vaya en una sola dirección:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Resolución diferida con `@Lazy` o `resolveLazy` {#3-lazy-resolution-with-forwardref}

Usa el **decorador de propiedad** `@Lazy(() => Token)` de `@omnitron-dev/titan/decorators` (o `container.resolveLazy(token)`) para diferir la resolución del proveedor hasta el primer acceso a la propiedad:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` es solo para `imports` de módulos.** En Nexus, `forwardRef(() => OtherModule)` devuelve la propia función flecha y únicamente el cargador de módulos la desenvuelve dentro de `@Module({ imports: [...] })`. Pasar `forwardRef(() => AuthService)` a `@Inject(...)` registra la función flecha como un token de DI literal y falla con `DependencyNotFoundError` en tiempo de ejecución. En su lugar, usa `@Lazy(() => AuthService)` en una propiedad o `container.resolveLazy(token)` (junto con `createLazyToken`) para ciclos entre proveedores.

Usa la resolución diferida con moderación: oculta el cableado y hace que el grafo de dependencias sea más difícil de seguir que extraer un servicio compartido.

## Ciclos entre módulos frente a ciclos entre proveedores {#cycles-between-modules-vs-cycles-between-providers}

| Error | Dónde | Detección |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Ciclo de importación de módulos | `@Module({ imports: [...] })` | Descubrimiento de módulos (tiempo de arranque) |
| Ciclo de constructores de proveedores | Firmas de constructores | Análisis del grafo del contenedor |

Ambos lanzan un error al arrancar. Ambos nombran el ciclo. Ambos tienen las mismas tres soluciones.

## Evitar ciclos en el diseño {#avoiding-cycles-in-design}

### Organiza tus módulos en capas {#layer-your-modules}

Ordena los módulos en capas: núcleo (sin dependencias de dominio), dominio (depende del núcleo) y funcionalidad (depende del dominio). Un ciclo implica una violación de capas.

| Capa | Módulos de ejemplo | Dirección de dependencia |
| --- | --- | --- |
| Funcionalidad | `BillingModule`, `UsersModule`, `OrdersModule` | Dominio y núcleo |
| Dominio | `AuthModule` | Núcleo |
| Núcleo | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infraestructura compartida |

Las capas superiores pueden importar las capas inferiores, nunca al revés.

### Tipos de dominio en su propio módulo {#domain-types-in-their-own-module}

Si tanto `UsersModule` como `OrdersModule` necesitan un tipo `User`, coloca el tipo en un `UsersTypesModule` (o en un archivo compartido `domain/users.types` que exporte tipos pero ningún proveedor). Ambos módulos importan los tipos sin depender de la implementación.

## Diagnosticar un ciclo en un grafo grande {#diagnosing-a-cycle-in-a-large-graph}

Cuando la ruta del ciclo es larga, usa [DevTools](./devtools.md) para renderizar el grafo completo del contenedor y localizar visualmente el ciclo.
