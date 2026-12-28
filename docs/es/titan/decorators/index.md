---
sidebar_position: 1
id: "es/titan/decorators/index"
slug: "/es/docs/titan/decorators"
title: "Decoradores"
description: "Todos los decoradores que incluye Titan: qué hace cada uno, cuándo usarlo y qué importar."
locale: "es"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Decoradores {#decorators}

Los decoradores de Titan provienen de dos ubicaciones:

| Ruta de importación                    | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Conjunto principal: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Conjunto completo: todo lo anterior más `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` y utilidades para decoradores personalizados (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Para el código del día a día, importa el conjunto principal desde el punto de entrada principal. Recurre al subpaquete `/decorators` cuando necesites los adicionales.

## Nivel de clase {#class-level}

### `@Module(options)` {#moduleoptions}

Marca una clase como un módulo. Sin este decorador, la clase es invisible para el registro de módulos.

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

Marca una clase como resoluble por DI. El contenedor puede construirla; los parámetros de su constructor se resuelven como dependencias.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` para utilidades que no son servicios (repositorios, mapeadores, utilidades internas).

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

El identificador cualificado es `name@version`. El nombre debe coincidir con `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — únicamente letras latinas, números y puntos (los puntos se usan para espacios de nombres). La versión debe ser un semver válido si se proporciona.

`@Service` implica `@Injectable()`.

→ [Servicios de Netron](../netron/services.md)

### Abreviaturas de ámbito {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` y `Transient` también se reexportan desde el punto de entrada principal; `Scoped` y `Request` se encuentran en `/decorators`.

→ [Ámbitos](../di/scopes.md)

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

Úsalo con moderación. Reservado para infraestructura del framework.

## Nivel de método — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expone un método (o propiedad) a través de Netron. El objeto de opciones puede incluir `auth`, `transports`, `readonly`, `holds` y ranuras solo de metadatos (`rateLimit`, `cache`, `audit`, `prefetch`). Los métodos sin `@Public` son visibles para el proceso, pero no invocables por RPC.

> **Campos aplicados en ejecución vs. solo metadatos:** En tiempo de ejecución, Netron aplica `auth`,
> `transports`, `readonly` y `holds` (`holds: true` excluye el tiempo de espera de long-poll
> de las ventanas de latencia HTTP). Los campos `rateLimit`, `cache`, `audit` y
> `prefetch` solo registran metadatos de Reflect; Titan/Netron **no**
> aplica limitación de tasa, almacenamiento en caché de respuestas, auditoría ni precarga a partir de estos
> campos de forma automática. Usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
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

`@Public` es de **inclusión explícita**. El comportamiento predeterminado es interno: los métodos que funcionan bien dentro del proceso no deben volverse invocables por RPC de forma silenciosa sin una decisión explícita.

La lista `transports` de un miembro restringe la propia lista del servicio; no puede ampliarla. Omitirla significa sin restricciones y `[]` deniega todos los transportes remotos. La misma regla se aplica a métodos y propiedades, tanto en transportes HTTP como persistentes. Consulta los [límites de transporte](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` y un `@Auth(...)` separado se componen en cualquier orden de decoradores; las opciones de transporte nunca anulan los requisitos de autorización.

### `@Auth(config)` {#authconfig}

Configura la autenticación y autorización para un método. Úsalo junto con `@Public()` para una separación de responsabilidades más limpia. La forma de `AuthConfig`:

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

Registra metadatos de Reflect para limitación de tasa (`method:rateLimit`) en un método usando `RateLimitConfig` de `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` no tiene una propiedad `limit` de nivel superior: los límites se configuran mediante `defaultTier` y `tiers` (cada `RateLimitTier` requiere `name: string`).

> **Solo metadatos:** `@RateLimit` de `@omnitron-dev/titan/decorators` solo
> adjunta metadatos de Reflect; Netron **no** los aplica automáticamente durante
> el despacho. Para aplicar límites de tasa en tiempo de ejecución, usa `TransportRequestLimiter` en
> el transporte, el middleware HTTP de limitación de tasa de Netron o el decorador envolvente `@RateLimit`
> exportado desde `@omnitron-dev/titan-ratelimit` (que acepta `windowMs`
> en lugar de `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Registra metadatos de Reflect para caché (`method:cache`) en un método:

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
> envuelve ni almacena en caché la llamada al método en sí; solo guarda metadatos para
> interceptores personalizados o herramientas. Para un almacenamiento en caché real, inyecta `CacheService` de
> `@omnitron-dev/titan-cache` o usa `@Memoize()` para memoización en memoria
> por instancia.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` y `@Contract(contract)` {#validateschema-options-and-contractcontract}

Valida la entrada (y opcionalmente la salida) contra esquemas de Zod.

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

`@Validate` es un decorador de **método**. Recibe un objeto de opciones `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) de esquemas Zod, no un esquema suelto ni un decorador de parámetro.

Otras exportaciones de validación de `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract` (decorador a nivel de clase), `contract` (constructor) y `Contracts` (espacio de nombres con plantillas de contrato como `Contracts.crud(...)`).

→ [Validación](../validation/overview.md)

## Nivel de método — utilidades {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoización por instancia de los resultados de un método, indexada mediante `JSON.stringify` de los argumentos. Solo en memoria; vive mientras viva la instancia.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Reintenta el método en caso de fallo con un retardo **fijo** entre intentos. `attempts` toma 3 por defecto y `delay` toma 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Para retroceso exponencial y filtrado por predicado directamente como decorador, usa `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` de `@omnitron-dev/titan/decorators`, o combina `computeBackoff` de `@omnitron-dev/titan/utils` con tu propio bucle de reintentos. Consulta [Resiliencia / Reintentos](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marca el método como obsoleto y **registra una advertencia en cada llamada** (a través de `logger` / `_logger` / `log` de la instancia, o una advertencia de consola de respaldo).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptores de método utilitarios adicionales (además de `TimeoutError`) exportados desde `@omnitron-dev/titan/decorators`. A diferencia de los decoradores RPC que solo añaden metadatos, estos envuelven `descriptor.value` en tiempo de ejecución.

## Nivel de parámetro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Especifica el token de DI para este parámetro. Es obligatorio para tokens de símbolo y multitokens; opcional para tokens de clase (detectados automáticamente a partir de los metadatos del constructor).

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

Inyecta todos los proveedores registrados bajo un multitoken.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inyecta condicionalmente `token` cuando se cumple `condition(context)`; en caso contrario, recurre a `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inyectan valores desde fuentes de configuración. `@Value` resuelve a través de un árbol de configuración; `@InjectEnv` lee `process.env`; `@InjectConfig` lee a través de `ConfigService` (consulta [Configuración](../configuration/overview.md)).

## Nivel de propiedad {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decorador de propiedad** (no un decorador de parámetro de constructor) que define un getter perezoso sobre la propiedad de la clase y resuelve la dependencia en el primer acceso. Se usa para romper dependencias circulares.

→ [Dependencias circulares](../di/circular-dependencies.md)

## Decoradores del ciclo de vida {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marcan los métodos que se ejecutan durante las fases del ciclo de vida `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalente a implementar las interfaces `OnInit` / `OnDestroy`. Consulta [Decoradores del ciclo de vida](./lifecycle.md).

## Orden de los decoradores {#decorator-order}

Distingue entre **decoradores de metadatos** e **interceptores envolventes**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` y `@Validate` solo llaman a `Reflect.defineMetadata(...)`. Apilarlos en cualquier orden produce exactamente los mismos metadatos; el orden de ejecución en tiempo de llamada lo determina el pipeline de peticiones de Netron, no el orden de declaración.
- Los interceptores envolventes construidos con `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) envuelven `descriptor.value`, de modo que el envoltorio más externo se ejecuta primero a la entrada y último al retorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Rasgos de método](./method-traits.md) para obtener orientación sobre cómo apilarlos.

## Antipatrones {#anti-patterns}

- **Decorar métodos privados con `@Public`.** Los métodos privados no están pensados para ser llamados desde el exterior; hacerlos invocables por RPC supone un riesgo de seguridad.
- **Esperar que `@RateLimit` o `@Cache` de `@omnitron-dev/titan/decorators` apliquen límites o caché en tiempo de ejecución.** Solo escriben metadatos de Reflect; usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` y `@omnitron-dev/titan-cache` para la aplicación en tiempo de ejecución.
- **Usar `@Memoize` para caché entre instancias.** La memoización es por instancia. Para caché compartida entre llamadas e instancias, inyecta `CacheService` de `@omnitron-dev/titan-cache`.
- **Decorar constructores.** Los decoradores sobre constructores no hacen nada en Titan: el framework lee decoradores a nivel de clase, no a nivel de constructor. Mueve los metadatos a la clase.
