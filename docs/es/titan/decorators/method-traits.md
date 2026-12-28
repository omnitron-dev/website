---
sidebar_position: 3
id: "es/titan/decorators/method-traits"
slug: "/es/docs/titan/decorators/method-traits"
title: "Rasgos de método"
description: "Composición de decoradores en un mismo método: orden, semántica y pilas comunes."
locale: "es"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Rasgos de método {#method-traits}

Un «rasgo de método» es una responsabilidad transversal aplicada mediante un decorador.
La mayoría de los métodos tienen un rasgo o ninguno; algunos métodos apilan varios.

## Dos formas de expresar lo mismo {#two-ways-to-express-the-same-thing}

`@Public(options)` acepta los mismos metadatos que `@Auth`, `@RateLimit` y
`@Cache` establecen de forma individual (no existe un decorador `@Audit`; `audit` y
`prefetch` solo existen como claves de metadatos dentro de `@Public(options)`).

> **Nota sobre la aplicación en tiempo de ejecución:** Netron aplica `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` y `holds` durante el despacho. `@RateLimit`, `@Cache`,
> `audit` y `prefetch` de `@omnitron-dev/titan/decorators` solo almacenan
> metadatos de Reflect — Netron **no** aplica límites de tasa ni caché de respuestas
> a partir de ellos. Aplica límites de tasa mediante `TransportRequestLimiter`, middleware HTTP
> o `@omnitron-dev/titan-ratelimit`, y usa `@omnitron-dev/titan-cache` para
> caché compartida.

### En línea (un solo decorador): {#inline-single-decorator}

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

Elige un estilo por proyecto. En línea es más conciso; compuesto se lee de arriba hacia abajo
y se agrupa con facilidad.

## La regla del orden (al componer) {#the-order-rule-when-composing}

Los decoradores de metadatos (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
solo llaman a `Reflect.defineMetadata(...)` — reordenarlos **no** cambia
el orden de ejecución en tiempo de llamada, el cual está controlado por la canalización
fija de solicitudes de Netron (admisión de transporte → autenticación/autorización → validación →
invocación del método).

Los interceptores envolventes (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` y decoradores personalizados de `createMethodInterceptor`)
reemplazan `descriptor.value`: TypeScript aplica los decoradores de abajo hacia arriba, por lo que el
envoltorio más externo se ejecuta **primero** al entrar en la llamada y **al final** al retornar.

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

- Aplica presupuestos de tasa por transporte o por cliente con `TransportRequestLimiter` o
  `@omnitron-dev/titan-ratelimit`.
- La autenticación hace cumplir el alcance requerido antes de que se ejecute el controlador.

### Endpoint solo para administradores {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Sin límite de tasa — las operaciones de administración son deliberadas y poco frecuentes.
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

`@PostConstruct` y `@PreDestroy` marcan métodos para fases del ciclo de vida.
**No** se apilan con rasgos de método — el método marcado se
ejecuta durante el ciclo de vida, no como un envoltorio para una llamada normal.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si necesitas memoización en tareas del ciclo de vida, extrae el auxiliar
memoizado:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Rasgos personalizados mediante `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Si necesitas un rasgo que los integrados no cubren, escribe el tuyo propio:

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

Los interceptores personalizados se apilan de adentro hacia afuera junto con los integrados.

## Nivel de clase frente a nivel de método {#class-level-vs-method-level}

`@Auth`, `@RateLimit` y `@Cache` son **solo decoradores de método** — aplicarlos
a una clase falla en la compilación de TypeScript y escribe metadatos que el lector de métodos de Netron
nunca consulta. Los valores predeterminados a nivel de servicio pertenecen a `@Service(...)`
(por ejemplo `transports`) o al middleware de Netron, mientras que la autorización por método
va directamente en cada método `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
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

- **Aplicar `@Auth` o `@RateLimit` a una clase.** Ambos son decoradores exclusivos de método;
  coloca `@Auth` en cada método `@Public()` protegido.
- **Confiar en `@RateLimit` / `@Cache` de solo metadatos para su aplicación.**
  Ninguno se ejecuta en tiempo de ejecución en Netron; usa `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` y `@omnitron-dev/titan-cache` en su lugar.
- **Asumir que el orden de declaración de los decoradores reordena la canalización de Netron.**
  Los decoradores de metadatos (`@Public`, `@Auth`, `@Validate`) no envuelven el método;
  solo los envoltorios de `createMethodInterceptor` se apilan por orden.
- **Compartir `@Memoize` por instancia entre entidades principales autenticadas.**
  `@Memoize` genera claves únicamente a partir de los argumentos serializados — nunca lo uses en métodos
  cuyos resultados varíen según la identidad del llamante sin incluir la entidad principal en la
  clave.

→ Volver a [Decoradores](./index.md).
