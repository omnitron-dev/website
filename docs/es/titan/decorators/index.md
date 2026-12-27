---
sidebar_position: 1
id: "es/titan/decorators/index"
slug: "/es/docs/titan/decorators"
title: "Decoradores"
description: "Todos los decoradores que incluye Titan: qué hacen, cuándo usarlos y qué importar."
locale: "es"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Decoradores {#decorators}

Los decoradores de Titan provienen de dos ubicaciones:

| Ruta de importación                    | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Conjunto principal: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Conjunto completo: todo lo anterior más `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Para el código del día a día, importa el conjunto principal desde el punto de entrada principal. Recurre a la subruta `/decorators` cuando necesites los extras.

## Nivel de clase {#class-level}

### `@Module(options)` {#moduleoptions}

Marca una clase como módulo. Sin él, la clase es invisible para el registro de módulos.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definición de módulos](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Marca una clase como resoluble mediante inyección de dependencias (DI). El contenedor puede construirla; los parámetros de su constructor se resuelven como dependencias.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` para auxiliares que no son servicios (repositorios, mapeadores, utilidades internas).

→ [Proveedores](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Marca una clase como un servicio RPC de Netron.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

El identificador calificado es `name@version`. El nombre debe coincidir con `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/`: solo letras latinas, números y puntos (los puntos se usan para espacios de nombres). La versión debe ser un semver válido si se proporciona.

`@Service` implica `@Injectable()`.

→ [Servicios de Netron](../netron/services.md)

### Abreviaturas de alcance {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` y `Transient` también se reexportan desde el punto de entrada principal; `Scoped` y `Request` residen en `/decorators`.

→ [Alcances](../di/scopes.md)

### `@Global()` {#global}

Marca un módulo como global: sus exportaciones son visibles para todos los módulos de la aplicación sin necesidad de importaciones explícitas.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Úsalo con moderación. Está reservado para la infraestructura del framework.

## Nivel de método — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expone un método (o propiedad) a través de Netron. El objeto de opciones puede incluir la configuración de `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports` y `readonly`. Los métodos sin `@Public` son visibles dentro del proceso, pero no se pueden invocar mediante RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` es **optativo (opt-in)**. El comportamiento predeterminado es interno: los métodos que funcionan bien dentro del proceso no deben volverse invocables por RPC de forma silenciosa sin una decisión explícita.

La lista `transports` de un miembro restringe la propia lista del servicio; no puede ampliarla. Si se omite, no hay restricciones, y `[]` deniega todos los transportes remotos. La misma regla aplica a métodos y propiedades, tanto en HTTP como en transportes persistentes. Consulta [límites de transporte](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` y un `@Auth(...)` separado se combinan en cualquier orden de decoradores; las opciones de transporte nunca anulan los requisitos de autorización.

### `@Auth(config)` {#authconfig}

Configura la autenticación y autorización de un método. Úsalo junto con `@Public()` para lograr una separación de responsabilidades más limpia. La estructura de `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

El framework de políticas (consulta `BuiltInPolicies` en `@omnitron-dev/titan/netron/auth`) proporciona políticas reutilizables como `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` y otras similares.

→ [Autenticación en Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Configura la limitación de tasa (rate limiting). La estructura básica:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Estructura avanzada (basada en niveles):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

La definición real de `RateLimitConfig` se encuentra en `@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Este decorador REGISTRA el límite: escribe metadatos que lee la capa de autorización de Netron. Un segundo decorador con el mismo nombre, exportado desde `@omnitron-dev/titan-ratelimit`, ENVUELVE el método y aplica el límite por sí mismo. Se distinguen por la ruta de importación y por sus opciones (`window` aquí, `windowMs` allá), por lo que una pila que los mezcle compilará, pero hará algo distinto de lo que aparenta al leerlo.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Almacena en caché el resultado del método. La estructura:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` y `@Contract(contract)` {#validateschema-options-and-contractcontract}

Valida la entrada (y opcionalmente la salida) frente a esquemas de Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` es un decorador de **método**. Recibe un objeto de opciones `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) con esquemas de Zod; no recibe un esquema aislado ni es un decorador de parámetro.

Otros decoradores de validación: `ValidateInput`, `ValidateOutput`, `NoValidation`, `Contracts` (a nivel de clase) y `contract` (constructor).

→ [Validación](../validation/overview.md)

## Nivel de método — utilidades {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoización por instancia de los resultados de un método, indexada mediante `JSON.stringify` de los argumentos. Solo en memoria; vive tanto como la instancia.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Reintenta el método en caso de fallo con un retraso **fijo** entre intentos. Por defecto, `attempts` es 3 y `delay` es 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Para retroceso exponencial y decisiones basadas en clasificadores, usa la función auxiliar `computeBackoff` de `@omnitron-dev/titan/utils` con tu propio bucle de reintentos. Consulta [Resiliencia / Reintentos](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marca el método como obsoleto (deprecated). Solo metadatos; el framework no registra advertencias en los logs.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptores de utilidad adicionales en `@omnitron-dev/titan/decorators/utility.ts`. Se usan con menos frecuencia; consulta el código fuente para ver las firmas actuales.

## Nivel de parámetro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Especifica el token de DI para este parámetro. Es obligatorio para tokens de símbolo y multi-tokens; opcional para tokens de clase (se detecta automáticamente a partir de los metadatos del constructor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Hace que la dependencia sea opcional. Si no hay ningún proveedor registrado, el parámetro recibe `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inyecta todos los proveedores registrados bajo un mismo multi-token.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inyecta valores desde fuentes de configuración. `@Value` resuelve a través de un árbol de configuración; `@InjectEnv` lee `process.env`; `@InjectConfig` lee a través de `ConfigService` (consulta [Configuración](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Inyecta un token que se resuelve de forma diferida (lazy) en su primer uso. Se utiliza para romper dependencias circulares.

→ [Dependencias circulares](../di/circular-dependencies.md)

## Decoradores de ciclo de vida {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marcan métodos que se ejecutan durante las fases de ciclo de vida `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivale a implementar las interfaces `OnInit` / `OnDestroy`. Consulta [Decoradores de ciclo de vida](./lifecycle.md).

## Orden de los decoradores {#decorator-order}

Al apilar decoradores, el orden de declaración es **del más externo al más interno**; la ejecución en tiempo de llamada ocurre **de adentro hacia afuera**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Rasgos de método](./method-traits.md) para ver recomendaciones sobre el apilamiento.

## Antipatrones {#anti-patterns}

- **Decorar métodos privados con `@Public`.** Los métodos privados no están pensados para ser llamados desde el exterior; hacerlos invocables por RPC supone un riesgo de seguridad.
- **Configuración en línea frente a decoradores.** `@Public({ auth: …, rateLimit: …, cache: … })` equivale a apilar `@Public() @Auth(…) @RateLimit(…) @Cache(…)`. Elige un estilo por proyecto y mantenlo de forma consistente.
- **Usar `@Memoize` para caché entre instancias.** La memoización es por instancia. Para caché compartida entre llamadas y clientes, usa `@Cache`.
- **Decorar constructores.** Los decoradores en constructores no hacen nada en Titan: el framework lee los decoradores a nivel de clase, no a nivel de constructor. Mueve los metadatos a la clase.
