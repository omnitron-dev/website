---
sidebar_position: 6
id: "es/titan/di/contextual-injection"
slug: "/es/docs/titan/di/contextual-injection"
title: "Inyección contextual"
description: "Resuelve distintos proveedores según el contexto de ejecución: usuario actual, entorno, indicadores de funcionalidad o inquilino."
locale: "es"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "686bf7490f8d97fa"
---

# Inyección contextual {#contextual-injection}

La inyección contextual permite que un mismo token se resuelva a **diferentes
proveedores** según el contexto de ejecución: el usuario actual, el
inquilino activo, el entorno o un indicador de funcionalidad. La misma dependencia,
una implementación distinta, elegida por solicitud o por ámbito.

Todo el subsistema reside en
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/titan/src/nexus/context.ts).
Cuenta con cuatro piezas principales:

- **`ContextProvider`**: un contenedor clave/valor de valores de contexto
  (`get`/`set`/`has`/…), con herencia encadenada hacia el padre.
- **`ContextManager`**: gestiona el `ContextProvider` activo
  (aislado por flujo asíncrono mediante `AsyncLocalStorage`) y el registro
  de estrategias de resolución.
- **`ResolutionStrategy`**: `{ name, applies(token, ctx), select(providers, ctx) }`;
  dado un arreglo de proveedores candidatos y un `ResolutionContext`,
  elige uno.
- **`ContextAwareProvider`**: `{ provide(ctx), canProvide?(ctx) }`;
  un proveedor cuyo valor se calcula a partir del contexto de resolución.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Cuándo la necesitas {#when-you-need-it}

Tres escenarios que se reducen a «esta dependencia depende de quién
la solicita»:

1. **Multitenencia.** El inquilino A utiliza un backend de almacenamiento distinto
   al del inquilino B.
2. **Indicadores de funcionalidad.** Los usuarios nuevos obtienen el nuevo procesador de pagos;
   los usuarios anteriores obtienen el heredado.
3. **Comportamiento por rol.** Los administradores ven consultas con auditoría; los
   usuarios habituales ven consultas simples.

Sin inyección contextual, tendrías que escribir
`if (tenant === 'X') { useA() } else { useB() }` en cada consumidor.
La inyección contextual traslada esa decisión al contenedor.

## Cómo propaga el contexto la resolución {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Conviene dejar claros dos hechos sobre este flujo desde el principio:

1. **Los valores de contexto viven en un `ContextProvider`, no en el
   `ContextManager`.** `ContextManager.getCurrentContext()` devuelve el
   `ContextProvider` activo, y `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` son todos métodos de *ese* objeto
   (la interfaz `ContextProvider` en `nexus/context.ts`).
2. **La selección de estrategia es una llamada explícita.** Una estrategia nunca se ejecuta
   «automáticamente» en un simple `container.resolve(token)`. El código que
   dispone de varios proveedores candidatos para un token llama a
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   que recorre las estrategias registradas y devuelve un proveedor
   (`ContextManager.selectProvider`). El `ResolutionContext.metadata` que lee se
   construye mediante `createResolutionContext`, que aplana el
   `ContextProvider` actual en un objeto plano con `toObject()`
   (`createResolutionContext`).

Los cuatro bloques fundamentales:

- **`ContextProvider`**: el contenedor clave/valor por flujo.
- **`ContextKey<T>`**: clave tipada para una pieza del contexto.
- **`ResolutionStrategy`**: asigna `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`**: un proveedor cuyo valor se calcula a partir del
  contexto de resolución.

## Estrategias integradas {#built-in-strategies}

| Estrategia              | Qué lee                            |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | El ID de inquilino del contexto    |
| `RoleBasedStrategy`     | El rol del usuario actual          |
| `EnvironmentStrategy`   | `context.metadata['environment']` (establecido mediante `ContextKeys.Environment`; no lee `process.env.NODE_ENV` automáticamente) |
| `FeatureFlagStrategy`   | Consulta de indicador              |

Estas estrategias se componen con el `ContextManager` para guiar la resolución.

## Definición de una clave de contexto {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` es un registro de claves predefinidas que utiliza el framework
(consulta el código fuente para ver el conjunto canónico).

## Configuración del contexto por solicitud {#setting-context-per-request}

El `ContextManager` gestiona el registro de estrategias y el contexto
activo. Los métodos de acceso clave/valor —`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`—
residen en el **`ContextProvider`** devuelto por `getCurrentContext()`,
por lo que el middleware de solicitud accede a través del gestor para establecer valores:

`ContextManager` no se registra automáticamente como proveedor del contenedor; registra
una instancia de forma explícita o llama a `getContextManager()` desde
`@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Para vincular un contexto a un flujo asíncrono —de modo que las solicitudes concurrentes no
vean los valores de las demás—, envuelve el manejador de la solicitud en
`runWithContext`. El `ContextProvider` activo se almacena en un marco de
`AsyncLocalStorage`, por lo que cada llamada a `getCurrentContext()` dentro
del callback (incluso entre `await`) ve el mismo proveedor
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> El `Container` de Nexus mantiene su propio `ContextManager` y un
> `ContextProvider` raíz. `container.getContext()` devuelve ese proveedor y
> `container.withContext(fn)` ejecuta `fn` dentro del marco de contexto
> del contenedor (`Container.getContext` / `Container.withContext`), lo cual resulta práctico al conectar
> el contexto fuera de una capa HTTP.

## De principio a fin: selección de proveedores guiada por el contexto {#end-to-end-context-driven-provider-selection}

Este es el ciclo completo, que refleja la prueba de integración en
`test/nexus/context/context.spec.ts`. Poblamos un contexto con ámbito de
solicitud, ejecutamos un manejador dentro de él, construimos un `ResolutionContext` y dejamos que
las estrategias elijan el proveedor adecuado de un arreglo de candidatos:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Recorrido de `ContextManager.selectProvider`:

- `selectProvider` hace cortocircuito cuando hay 0 o 1 candidatos.
- En caso contrario, itera las estrategias **en orden de registro**
  (`environment`, luego `feature-flag`, luego `tenant`, luego
  `role-based` por defecto) y llama a `applies(token, ctx)` en cada una.
- La primera estrategia cuyo `applies` devuelve `true` ejecuta
  `select(providers, ctx)`; si devuelve un proveedor válido (truthy),
  gana. En este caso `EnvironmentStrategy.applies` es verdadero (los metadatos tienen
  `environment`) y su `select` coincide con `provider.environment ===
  'production'`.
- Si ninguna estrategia aplica (o ninguna selecciona un proveedor), recurre a
  `providers[0]`.

Dado que `environment` se registra primero, tiene prioridad sobre
`tenant` cuando ambas podrían coincidir: el orden de registro desempata.

## Creación de un proveedor consciente del contexto {#building-a-context-aware-provider}

`createContextAwareProvider` es un ayudante de identidad sobre la interfaz
`ContextAwareProvider` —`{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` en `nexus/context.ts`). Devuelve su argumento sin cambios; su única función
es proporcionarte la forma tipada. El callback `provide` recibe el
`ResolutionContext` activo y devuelve el valor (o una Promise del mismo);
la función opcional `canProvide` permite que un proveedor se excluya de un contexto:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Toda la lógica condicional vive dentro de `provide`; lee lo que necesites desde
`context.metadata`, que `createResolutionContext` pobló a partir del
`ContextProvider` actual mediante `toObject()`, de modo que una clave establecida como
`ContextKeys.Tenant` (nombre `'tenant'`) puede leerse en
`context.metadata['tenant']`.

Este es un mecanismo **distinto** de `ResolutionStrategy`. Un
proveedor consciente del contexto calcula *un* valor a partir del contexto;
las estrategias *eligen entre varios* proveedores preconstruidos. Usa un
proveedor consciente del contexto cuando el valor sea económico de calcular en línea; usa
estrategias (+ `selectProvider`) cuando tengas varias implementaciones concretas
entre las que elegir.

## Composición con ámbitos {#composition-with-scopes}

Los proveedores contextuales suelen vivir en el ámbito `Request`: el contexto
varía por solicitud, así que la resolución también debería hacerlo. Un proveedor contextual
`Singleton` se resolvería una vez y almacenaría en caché el resultado,
lo que frustraría su propósito.

| Ámbito        | Comportamiento con inyección contextual                       |
| ------------- | ------------------------------------------------------------- |
| `Singleton`   | La estrategia se ejecuta una vez en la primera resolución; el resultado se almacena en caché para siempre |
| `Request`     | La estrategia se ejecuta una vez por solicitud; el resultado se almacena en caché durante la solicitud |
| `Transient`   | La estrategia se ejecuta en cada resolución                    |

`Request` es casi siempre la respuesta correcta. (Esto supone que has
conectado `selectProvider`/`provide` dentro de una fábrica registrada con ese
ámbito: el ámbito rige con qué frecuencia se vuelve a ejecutar esa fábrica, y la
fábrica es donde se invoca la estrategia o el `provide` consciente del contexto.)

## Decorador `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` es un decorador de **parámetro** que marca un
parámetro de constructor (o de método) para recibir un único **valor** de
contexto, identificado por su `ContextKey`; no inyecta el
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Internamente el decorador solo registra metadatos: escribe la clave
en un mapa `context:inject` indexado por la posición del parámetro, mediante
`Reflect.defineMetadata('context:inject', …)` (el decorador `InjectContext`).
Actualmente ni `container.resolve()` ni ninguna capa de servicio integrada de Titan
lee los metadatos `'context:inject'` automáticamente: consúmelos en tu propia
fábrica o resolvedor personalizado, o llama directamente a `getContextManager().getCurrentContext().get(key)`.

Úsalo con moderación. Llevar el contexto al código de negocio difumina la frontera
que la inyección contextual pretende trazar: idealmente un servicio recibe
la *implementación* correcta y nunca inspecciona el contexto
por sí mismo.

## Estrategias personalizadas {#custom-strategies}

Implementa `ResolutionStrategy` —`{ name, applies(token, ctx), select(providers, ctx) }`—
y regístrala con `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` recibe el **arreglo** de proveedores candidatos y el
`ResolutionContext`, y devuelve el proveedor elegido. `applies` controla
si la estrategia llega a ejecutarse para un token y contexto determinados.

`registerStrategy` indexa las estrategias por `name`, por lo que registrar una
estrategia cuyo nombre coincida con una integrada la reemplaza; usa un nombre
nuevo para añadirla junto a las predeterminadas, o `unregisterStrategy('environment')`
para eliminar una integrada. Las estrategias recién registradas se añaden al final, de modo que se
consultan *después* de las cuatro predeterminadas; el orden importa porque gana la
primera estrategia que tanto `applies` como devuelva un proveedor
(registro de estrategias y `selectProvider`).

## Antipatrones {#anti-patterns}

- **Usar contexto para decisiones estáticas.** Si «qué almacenamiento usar» se
  decide en el arranque, usa un proveedor normal (o
  `EnvironmentStrategy` en el momento del registro). Lo contextual añade
  costo en tiempo de ejecución.
- **Leer el contexto manualmente dentro de los servicios.** El objetivo de la
  inyección contextual es trasladar la decisión a una estrategia o a un
  proveedor consciente del contexto, no a la lógica de negocio.
- **Olvidar establecer el contexto.** Una estrategia que lee `tenant` de un
  contexto que nunca se estableció no tiene nada con qué coincidir, por lo que
  `selectProvider` recurre a `providers[0]`. Asegúrate de que el middleware
  que establece el contexto se ejecute (dentro de `runWithContext`) antes de que ocurra
  la selección.
- **Estrategias con efectos secundarios.** Las estrategias se consultan durante la
  resolución; deben ser funciones puras del contexto.
