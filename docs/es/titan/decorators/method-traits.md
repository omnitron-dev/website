---
sidebar_position: 3
id: "es/titan/decorators/method-traits"
slug: "/es/docs/titan/decorators/method-traits"
title: "Rasgos de método"
description: "Composición de decoradores en un solo método — orden, semántica y pilas comunes."
locale: "es"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Rasgos de método {#method-traits}

Un «rasgo de método» (*method trait*) es una responsabilidad transversal aplicada mediante un decorador.
La mayoría de los métodos tienen un rasgo o ninguno; algunos métodos apilan varios.

## Dos formas de expresar lo mismo {#two-ways-to-express-the-same-thing}

`@Public(options)` acepta los mismos metadatos que `@Auth`, `@RateLimit` y
`@Cache` establecen de forma individual (no existe un decorador `@Audit`; `audit` y
`prefetch` existen únicamente como claves de metadatos dentro de `@Public(options)`).

> **Nota sobre la aplicación en tiempo de ejecución:** Netron aplica `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` y `holds` durante el despacho. `@RateLimit`, `@Cache`,
> `audit` y `prefetch` de `@omnitron-dev/titan/decorators` solo almacenan
> metadatos de Reflect — Netron **no** aplica límites de tasa ni almacenamiento en caché de respuestas
> a partir de ellos. Aplique límites de tasa mediante `TransportRequestLimiter`, middleware HTTP
> o `@omnitron-dev/titan-ratelimit`, y use `@omnitron-dev/titan-cache` para el
> almacenamiento en caché compartido.

### En línea (decorador único): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Compuesto (decoradores apilados): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Elija un estilo por proyecto. El estilo en línea es más conciso; el compuesto se lee de arriba abajo
y se agrupa con facilidad.

## La regla de orden (al componer) {#the-order-rule-when-composing}

Los decoradores de metadatos (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
solo llaman a `Reflect.defineMetadata(...)` — reordenarlos **no** cambia
el orden de ejecución en el momento de la llamada, que está controlado por la canalización fija de solicitudes
de Netron (admisión de transporte → autenticación/autorización → validación de entrada
`@Contract` a nivel de clase → invocación del método). Recuerde que `@Validate` solo se ejecuta cuando se envuelve mediante
`new ValidationMiddleware(new ValidationEngine())`; para la validación automática de entradas RPC de Netron,
adjunte un `@Contract` a nivel de clase encima de `@Service`.

Los interceptores envolventes (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` y decoradores personalizados de `createMethodInterceptor`)
reemplazan `descriptor.value`: TypeScript aplica los decoradores de abajo hacia arriba, por lo que el
envoltorio más externo se ejecuta **primero** al entrar en la llamada y **último** al retornar.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Pilas comunes {#common-stacks}

### Endpoint público de lectura {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint autenticado de escritura {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Aplique presupuestos de tasa por transporte o por cliente con `TransportRequestLimiter` o
  `@omnitron-dev/titan-ratelimit`.
- La autenticación exige el alcance (*scope*) requerido antes de que se ejecute el manejador.

### Endpoint solo para administradores {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Sin límite de tasa — las operaciones de administración son deliberadas e infrecuentes.
Sin caché — las operaciones de administración deben ejecutarse siempre.

### Método interno (no RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Los métodos internos usan `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (todos
exportados desde `@omnitron-dev/titan/decorators`) — no `@Public` ni `@Auth`,
que se aplican en el límite RPC.

## Combinación de decoradores de ciclo de vida {#combining-lifecycle-decorators}

`@PostConstruct` y `@PreDestroy` marcan métodos para las fases del ciclo de vida.
**No** se apilan con rasgos de método — el método marcado se
ejecuta durante el ciclo de vida, no como un envoltorio para una llamada normal.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si necesita memoización en el trabajo del ciclo de vida, extraiga el
auxiliar memoizado:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Rasgos personalizados mediante `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Si necesita un rasgo que los integrados no cubren, escriba el suyo propio:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Uso:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Los interceptores personalizados se apilan de adentro hacia afuera con los integrados.

## Nivel de clase frente a nivel de método {#class-level-vs-method-level}

`@Auth`, `@RateLimit` y `@Cache` son **solo decoradores de método** — aplicarlos
a una clase falla la compilación de TypeScript y escribe metadatos que el lector de métodos de Netron
nunca consulta. Los valores predeterminados a nivel de servicio pertenecen a `@Service(...)`
(por ejemplo, `transports` o `contract`) o al middleware de Netron, mientras que
la autorización por método va directamente en cada método `@Public()`.

> **Los tipos de opción de transporte difieren:** `@Service({ transports })` toma
> **instancias** de `ITransport[]` (pasar cadenas lanza `BadRequest` en tiempo de
> decoración de clase), mientras que `@Public({ transports })` toma nombres de transporte `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Antipatrones {#anti-patterns}

- **Aplicar `@Auth` o `@RateLimit` a una clase.** Ambos son decoradores exclusivos
  de método; coloque `@Auth` en cada método `@Public()` protegido.
- **Confiar en `@RateLimit` / `@Cache` de solo metadatos para la aplicación en tiempo de ejecución.**
  Ninguno se ejecuta en tiempo de ejecución en Netron; use `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` y `@omnitron-dev/titan-cache` en su lugar.
- **Asumir que el orden de declaración de decoradores reordena la canalización de Netron.**
  Los decoradores de metadatos (`@Public`, `@Auth`, `@Validate`) no envuelven el método;
  solo los envoltorios de `createMethodInterceptor` se apilan por orden.
- **Compartir `@Memoize` por instancia entre entidades autenticadas.**
  `@Memoize` usa como clave únicamente los argumentos serializados — nunca lo use en métodos
  cuyos resultados varíen según la identidad del llamante sin incluir a la entidad en la
  clave.

→ Volver a [Decoradores](./index.md).
