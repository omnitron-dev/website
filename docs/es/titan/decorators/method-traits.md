---
sidebar_position: 3
id: "es/titan/decorators/method-traits"
slug: "/es/docs/titan/decorators/method-traits"
title: "Rasgos de método"
description: "Composición de decoradores en un mismo método: orden, semántica y pilas comunes."
locale: "es"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Rasgos de método {#method-traits}

Un «rasgo de método» es una responsabilidad transversal aplicada mediante un decorador.
La mayoría de los métodos tienen un rasgo o ninguno; algunos apilan varios.

## Dos formas de expresar lo mismo {#two-ways-to-express-the-same-thing}

`@Public(options)` acepta la misma configuración que `@Auth`,
`@RateLimit`, `@Cache` y `@Audit` establecen de forma individual. Ambos estilos
son equivalentes.

### En línea (un único decorador): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Compuesto (decoradores apilados): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Elige un estilo por proyecto. El estilo en línea es más conciso; el compuesto se lee de arriba abajo
y se agrupa con facilidad.

## La regla de orden (al componer) {#the-order-rule-when-composing}

Los decoradores se evalúan **de fuera hacia dentro** al declararse; se ejecutan
**de dentro hacia fuera** en el momento de la llamada.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` se ejecuta primero, luego `@RateLimit`, luego `@Auth` y después `@Public`
finaliza el despacho. El orden en tiempo de ejecución es crítico para pilas como
«validar antes de aplicar el límite de tasa», de modo que las solicitudes malformadas no consuman cuota
de límite de tasa.

## Pilas comunes {#common-stacks}

### Endpoint de lectura público {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Caché en el nivel más externo: los aciertos de caché omiten todo lo demás.
- Límite de tasa antes de la validación.

### Endpoint de escritura autenticado {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- El límite de tasa se aplica a *todos* los invocadores (autenticados o no).
- La autenticación exige un alcance (*scope*).

### Endpoint exclusivo para administradores {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Sin límite de tasa: las operaciones de administración son deliberadas e infrecuentes.
Sin caché: las operaciones de administración deben ejecutarse siempre.

### Método interno (no RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Los métodos internos usan `@Retry`, `@Memoize`, `@Timeout` (de
`/decorators/utility.ts`), etc., pero no `@Public`, `@Auth` ni
`@RateLimit`, que solo tienen sentido en el borde de la red.

## Combinación de decoradores de ciclo de vida {#combining-lifecycle-decorators}

`@PostConstruct` y `@PreDestroy` marcan métodos para fases del ciclo de vida.
**No** se apilan con rasgos de método: el método marcado se
ejecuta durante el ciclo de vida, no como un envoltorio de una llamada normal.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si necesitas memoización en tareas del ciclo de vida, extrae el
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

Los interceptores personalizados se apilan de dentro hacia fuera junto con los integrados.

## Nivel de clase frente a nivel de método {#class-level-vs-method-level}

Muchos rasgos también admiten la aplicación a nivel de clase: se aplican a
cada método `@Public` de la clase:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Los decoradores a nivel de método **sobrescriben** a los de nivel de clase para ese
método.

## Antipatrones {#anti-patterns}

- **Caché por fuera de un método protegido por autenticación.** Los aciertos de caché omiten la comprobación
  de autenticación: cualquiera que pueda precalentar la caché puede leer sus contenidos. Coloca
  `@Auth` por fuera de `@Cache`, o almacena en caché por usuario con un `keyGenerator`
  que incluya la identidad del usuario.
- **Límite de tasa dentro de la autenticación.** Los usuarios malintencionados sin autenticar golpean tu backend
  de autenticación a máxima velocidad. Aplica el límite de tasa *antes* de la autenticación (o aplica
  el límite de tasa a nivel de clase para que cubra todos los métodos).
- **Validar después del límite de tasa en endpoints económicos.** Las solicitudes
  malformadas deben rechazarse antes de consumir la cuota de límite de tasa:
  `@Validate` va por dentro (se ejecuta primero).
- **Apilar decoradores similares.** `@Cache` y `@Memoize` juntos
  almacenan en caché la misma llamada dos veces. Elige uno: `@Cache` para uso compartido,
  `@Memoize` por instancia.

→ Volver a [Decoradores](./index.md).
