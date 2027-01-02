---
sidebar_position: 1
id: "es/titan/decorators/index"
slug: "/es/docs/titan/decorators"
title: "Decoradores"
description: "Todos los decoradores que incluye Titan: qué hace cada uno, cuándo usarlo y qué importar."
locale: "es"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# Decoradores {#decorators}

Los decoradores de Titan provienen de dos ubicaciones:

| Ruta de importación                    | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Conjunto principal: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Conjunto completo: todo lo anterior más `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` y helpers para decoradores personalizados (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — ten en cuenta que `CustomDecoratorConfig.hooks.onResolve` no está implementado en tiempo de ejecución en `v0.4.51`) |

Para el código del día a día, importa el conjunto principal desde el punto de entrada principal. Recurre
a la subruta `/decorators` cuando necesites las opciones adicionales.

## Nivel de clase {#class-level}

### `@Module(options)` {#moduleoptions}

Marca una clase como un módulo. Sin él, la clase es invisible para el
registro de módulos.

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

Marca una clase como resoluble por DI. El contenedor puede construirla; sus
parámetros del constructor se resuelven como dependencias.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` para
helpers que no son servicios (repositorios, mapeadores, utilidades internas).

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

El identificador calificado es `name@version`. El nombre debe coincidir con
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — solo letras latinas, números y
puntos (los puntos se usan para espacios de nombres). La versión debe ser un semver válido
si se proporciona.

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

`Singleton` y `Transient` también se reexportan desde el punto de entrada principal;
`Scoped` y `Request` viven en `/decorators`.

→ [Alcances](../di/scopes.md)

### `@Global()` {#global}

Marca un módulo como global — sus exportaciones son visibles para cada módulo
de la aplicación sin importaciones explícitas.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Úsalo con moderación. Reservado para infraestructura del framework.

## Nivel de método — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expone un método (o propiedad) a través de Netron. El objeto de opciones puede
incluir `auth`, `transports`, `readonly`, `holds` y ranuras de solo metadatos
(`rateLimit`, `cache`, `audit`, `prefetch`). Los métodos sin `@Public` son
visibles para el proceso, pero no son invocables por RPC.

> **Campos aplicados frente a campos de solo metadatos:** En tiempo de ejecución, Netron aplica `auth`,
> `transports`, `readonly` y `holds` (`holds: true` excluye la duración de espera de long-poll
> de las ventanas de latencia HTTP). Los campos `rateLimit`, `cache`, `audit` y
> `prefetch` solo registran metadatos de Reflect — Titan/Netron **no**
> aplica automáticamente limitación de tasa, almacenamiento en caché de respuestas, auditoría ni precarga a partir de estos
> campos. Usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` o middleware de Netron cuando necesites aplicación en tiempo de ejecución.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` es **opcional (opt-in)**. El comportamiento predeterminado es interno — los métodos que
son válidos dentro del proceso no deberían volverse silenciosamente invocables por RPC
sin una decisión explícita.

La lista `transports` de un miembro restringe la propia lista del servicio; no puede ampliarla.
Omitirla significa sin restricciones y `[]` deniega todos los transportes remotos. La misma
regla cubre métodos y propiedades, tanto en HTTP como en transportes persistentes. Consulta
[límites de transporte](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` y un `@Auth(...)` separado se componen en cualquier
orden de decoradores; las opciones de transporte nunca anulan los requisitos de autorización.

### `@Auth(config)` {#authconfig}

Configura la autenticación y autorización para un método. Úsalo
junto con `@Public()` para una separación de responsabilidades más limpia. La forma
de `AuthConfig`:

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

El framework de políticas (consulta `BuiltInPolicies` en
`@omnitron-dev/titan/netron/auth`) proporciona funciones reutilizables como
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` y políticas similares.

→ [Autenticación en Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Registra metadatos de Reflect de limitación de tasa (`method:rateLimit`) en un método usando
`RateLimitConfig` de `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` no tiene una propiedad `limit` de nivel superior — los límites se configuran mediante
`defaultTier` y `tiers` (cada `RateLimitTier` requiere `name: string`).

> **Solo metadatos:** `@RateLimit` de `@omnitron-dev/titan/decorators` solo
> adjunta metadatos de Reflect; Netron **no** los aplica automáticamente durante
> el despacho. Para aplicar límites de tasa en tiempo de ejecución, usa `TransportRequestLimiter` en
> el transporte, el middleware de limitación de tasa HTTP de Netron o el decorador envolvente `@RateLimit`
> exportado desde `@omnitron-dev/titan-ratelimit` (que acepta `windowMs`
> en lugar de `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Registra metadatos de Reflect de caché (`method:cache`) en un método:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Solo metadatos:** `@Cache` de `@omnitron-dev/titan/decorators` **no**
> envuelve ni almacena en caché la llamada al método en sí — solo guarda metadatos para
> interceptores personalizados o herramientas. Para almacenamiento en caché real, inyecta `CacheService` desde
> `@omnitron-dev/titan-cache` o usa `@Memoize()` para memoización en memoria
> por instancia.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` y `@Contract(contract)` {#validateschema-options-and-contractcontract}

Adjuntan esquemas Zod a una clase de servicio (`@Contract`) o a métodos individuales
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Despacho RPC automático frente a `ValidationMiddleware`:** En `v0.4.51`, el despacho
> RPC de Netron aplica **únicamente** los esquemas `input` de `@Contract(...)` a nivel de clase
> (lanzando `TitanError` `400 INVALID_ARGUMENT`). Coloca `@Contract` **encima** de
> `@Service` (o pasa `contract` dentro de `@Service({ name, version, contract })`)
> para que los transportes WebSocket / TCP / Unix reciban los metadatos del contrato. Los decoradores de método
> (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) y las comprobaciones de `output`/`stream` solo se ejecutan cuando se envuelven
> mediante `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) desde `@omnitron-dev/titan/validation`.

`@Validate` es un decorador de **método** que recibe un objeto `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) — no un esquema aislado ni
un decorador de parámetro. Otras exportaciones de validación desde
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder` y `Contracts` (espacio de nombres con plantillas como
`Contracts.crud(...)`).

→ [Validación](../validation/overview.md)

## Nivel de método — utilidades {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoización por instancia de los resultados de un método, indexada mediante `JSON.stringify`
de los argumentos. Solo en memoria; vive tanto como la instancia.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Reintenta el método en caso de fallo con un retraso **fijo** entre
intentos. `attempts` toma el valor predeterminado de 3 y `delay` de 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Para retroceso exponencial y filtrado por predicado directamente como decorador, usa
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` de
`@omnitron-dev/titan/decorators`, o combina `computeBackoff` de
`@omnitron-dev/titan/utils` con tu propio bucle de reintentos. Consulta
[Resiliencia / Reintentos](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marca el método como obsoleto y **registra una advertencia en cada llamada** (mediante el
`logger` / `_logger` / `log` de la instancia, o una advertencia de consola de respaldo).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptores de método utilitarios adicionales (además de `TimeoutError`) exportados desde
`@omnitron-dev/titan/decorators`. A diferencia de los decoradores RPC de solo metadatos, estos
envuelven `descriptor.value` en tiempo de ejecución.

## Nivel de parámetro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Especifica el token de DI para este parámetro. Requerido para tokens
de símbolo y multi-tokens; opcional para tokens de clase (se autodetectan
a partir de los metadatos del constructor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Hace que la dependencia sea opcional. Si no hay ningún proveedor registrado, el
parámetro recibe `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inyecta todos los proveedores registrados bajo un multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inyecta `token` de forma condicional cuando el predicado sin argumentos
`condition(): boolean` devuelve `true`; de lo contrario recurre a `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inyectan desde fuentes de configuración. `@Value` resuelve a través de un
árbol de configuración; `@InjectEnv` lee `process.env`; `@InjectConfig` lee
a través de `ConfigService` (consulta [Configuración](../configuration/overview.md)).

## Nivel de propiedad {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decorador de propiedad** (no un decorador de parámetro del constructor) que define un
getter diferido en la propiedad de la clase y resuelve la dependencia en el primer acceso.
Se usa para romper dependencias circulares.

→ [Dependencias circulares](../di/circular-dependencies.md)

## Decoradores de ciclo de vida {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marcan métodos que se ejecutan durante las fases del ciclo de vida `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalente a implementar las interfaces `OnInit` / `OnDestroy`. Consulta
[Decoradores de ciclo de vida](./lifecycle.md).

## Orden de los decoradores {#decorator-order}

Distingue los **decoradores de metadatos** de los **interceptores envolventes**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` y `@Validate` solo llaman a
  `Reflect.defineMetadata(...)`. Apilar decoradores de metadatos de método en cualquier
  orden produce exactamente los mismos metadatos; el orden de ejecución en tiempo de llamada viene
  determinado por el pipeline de solicitudes de Netron, no por el orden de declaración. (Para la
  validación a nivel de clase, coloca `@Contract(...)` **encima** de `@Service(...)` — o
  pasa `contract` en `@Service({ name, version, contract })` — porque los decoradores de clase
  se evalúan de abajo hacia arriba y `@Contract` se fusiona con los metadatos existentes de
  `'netron:service'`.)
- Los interceptores envolventes construidos con `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) envuelven
  `descriptor.value`, de modo que el envoltorio más externo se ejecuta primero al entrar y último al
  retornar.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Rasgos de métodos](./method-traits.md) para ver orientación sobre el apilamiento.

## Antipatrones {#anti-patterns}

- **Decorar métodos privados con `@Public`.** Los métodos privados
  no están pensados para ser llamados desde el exterior; hacerlos invocables por RPC
  supone un riesgo de seguridad.
- **Esperar que `@RateLimit` o `@Cache` de `@omnitron-dev/titan/decorators`
  apliquen límites o almacenamiento en caché en tiempo de ejecución.** Solo escriben metadatos de Reflect; usa
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` y
  `@omnitron-dev/titan-cache` para su aplicación en tiempo de ejecución.
- **Usar `@Memoize` para almacenamiento en caché entre instancias.** La memoización es
  por instancia. Para almacenamiento en caché compartido entre llamadas e instancias, inyecta
  `CacheService` desde `@omnitron-dev/titan-cache`.
- **Decorar constructores.** Los decoradores en constructores no hacen
  nada en Titan — el framework lee decoradores a nivel de clase,
  no a nivel de constructor. Mueve los metadatos a la clase.
