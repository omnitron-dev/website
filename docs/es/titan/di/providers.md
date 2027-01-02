---
sidebar_position: 2
id: "es/titan/di/providers"
slug: "/es/docs/titan/di/providers"
title: "Proveedores"
description: "Los tipos de proveedores que Nexus comprende y las funciones auxiliares que los construyen."
locale: "es"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Proveedores {#providers}

Un proveedor indica al contenedor *cómo* producir un valor para un token.
Nexus expone cuatro formas principales más variantes asíncronas, condicionales
y múltiples, junto con funciones auxiliares que las generan.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

El predeterminado. El contenedor invoca `new` sobre la clase, resolviendo primero
las dependencias de su constructor.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Un `ClassProvider` también acepta `condition` (un predicado de contexto) y
`fallback` (un proveedor que se utiliza cuando la condición falla). `async` y
`timeout`/`retry` pertenecen a `FactoryProvider`, no a `ClassProvider`.

En Titan, esto es en lo que se convierte `@Module({ providers: [ConsoleLogger] })`.
La forma de clase directa es una abreviatura:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Úsalo cuando: el valor sea una clase que controlas y el contenedor pueda
construirla.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valor preconstruido. El contenedor entrega el mismo valor cada vez.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

O mediante función auxiliar — ten en cuenta que las funciones auxiliares reciben el token y devuelven una
tupla `[token, provider]` lista para expandirse en `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Úsalo cuando: el valor sea un dato, un objeto externo o una constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Una función llamada una vez (por ámbito) para producir el valor. La fábrica
puede declarar sus propias dependencias mediante `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

La fábrica puede devolver una Promise; declárala con `async: true` o usa
`resolveAsync` del lado del llamador:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Al usar `resolveAsync` (o `resolveManyAsync`), un `FactoryProvider` también puede
declarar `timeout` (ms) y `retry`:

- Un `timeout` positivo acota cada intento de la fábrica — incluidas funciones simples
  que devuelven una Promise incluso sin `async: true` (establece `async: true` en
  fábricas asíncronas envueltas para evitar un `resolve()` síncrono accidental).
- Las dependencias inyectadas se resuelven antes de que comience el temporizador de plazo límite: el intento 1
  reutiliza esas dependencias resueltas sin resolver doblemente las transitorias, mientras que
  los reintentos posteriores resuelven dependencias transitorias nuevas. La inicialización se ejecuta
  solo después de que la fábrica tenga éxito, y los temporizadores de plazo límite se limpian inmediatamente
  al completarse.
- El agotamiento del tiempo límite **no** cancela un cuerpo de fábrica que ya está en ejecución — habilita
  `retry` solo en fábricas seguras para solaparse.
- `clearCache()` aísla las resoluciones asíncronas obsoletas para que las fábricas en curso no puedan
  repoblar cachés limpiadas mientras se preserva el seguimiento de liberación;
  `destroyInstances()` y `dispose()` rechazan las creaciones tardías en curso con
  `ContainerDisposedError` y liberan los recursos tardíos no reclamados.

Úsalo cuando: el valor requiera configuración asíncrona, lógica de construcción
compleja o una decisión en tiempo de ejecución.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias de un token hacia otro. Resolver el alias devuelve lo que
resuelva el otro token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Úsalo cuando: quieras que dos tokens hagan referencia al mismo objeto —
banderas de funcionalidad que controlan qué implementación usar, envoltorios de abstracción,
migración gradual entre dos interfaces.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Múltiples proveedores se registran contra el mismo multitoken. Usa `resolveAll`
(o `@InjectAll` de `@omnitron-dev/titan/decorators` en un constructor) para
resolverlos todos como un arreglo (`container.resolve(VALIDATORS)` devuelve solo
el **primer** proveedor registrado y lanza `DependencyNotFoundError` si no hay ninguno
registrado):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consulta [Inyección múltiple](./multi-injection.md) para ver el patrón completo.

## Proveedores condicionales — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

El predicado `condition` se ejecuta en tiempo de resolución contra el
`ResolutionContext`; si devuelve `false`, se utiliza el proveedor `fallback`.
(`condition` y `fallback` son campos de primera clase en cada forma de
proveedor — consulta `types.ts`.)

## Resumen de opciones de proveedor {#provider-options-summary}

| Opción       | Predeterminado       | Efecto                                                      |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Tiempo de vida — consulta [Ámbitos](./scopes.md)            |
| `inject`     | `[]`                 | Tokens para argumentos de `useFactory` o parámetros del constructor |
| `multi`      | `false`              | Inyección múltiple — múltiples proveedores por token        |
| `async`      | `false`              | Solo `FactoryProvider` — el proveedor produce una Promise (bloquea `resolve()` síncrono) |
| `timeout`    | —                    | Solo `FactoryProvider` — plazo límite por intento en ms bajo `resolveAsync` (también acota fábricas de Promise sin `async`) |
| `retry`      | —                    | Solo `FactoryProvider` — política de reintentos para fábricas asíncronas seguras ante solapamiento bajo `resolveAsync` |
| `condition`  | —                    | Predicado de contexto; recurre a `fallback` cuando es falso |
| `fallback`   | —                    | Proveedor utilizado cuando `condition` devuelve falso       |

## Predicados de proveedor {#provider-predicates}

Predicados auxiliares para introspección:

| Función                        | Qué comprueba                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | ¿Es el valor un constructor de clase?       |
| `isAsyncProvider(provider)`    | ¿El proveedor produce una Promise?          |
| `isMultiProvider(provider)`    | ¿Está registrado como `multi: true`?        |
| `hasScope(provider, scope)`    | ¿Declara `provider` el `Scope` especificado (`provider.scope === scope`)? |

## Cómo elegir entre tipos de proveedor {#choosing-between-provider-types}

| Si tienes …                                                  | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una clase que puedes instanciar con `new` directamente       | `useClass`                       |
| Un objeto preconstruido, literal o constante                 | `useValue`                       |
| Una función que produce el valor (síncrona o asíncrona)      | `useFactory`                     |
| Un token que debe reflejar a otro                            | `useToken`                       |
| Múltiples contribuciones independientes para un consumidor   | `multi: true`                    |
| Condicional basado en contexto / configuración               | `createConditionalProvider`      |

## Antipatrones {#anti-patterns}

- **`useFactory` para construcción trivial.** Si la fábrica es simplemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` para estado mutable compartido.** Un proveedor `useValue`
  entrega la *misma referencia* cada vez. Si los consumidores lo mutan,
  el estado es global. Envuelve el estado mutable en una clase.
- **Proveedores asíncronos en rutas críticas.** La resolución asíncrona espera una
  Promise en cada llamada (por ámbito). Prefiere una configuración asíncrona temprana en
  hooks de ciclo de vida `onStart`.

## Liberación y limpieza de caché {#disposal-and-cache-clearing}

`container.clearCache()` limpia tanto las instancias en caché del contenedor como
las entradas actuales en curso de `resolutionState.resolved` sin mutar el
`scopedInstances` padre. Las llamadas concurrentes a `container.dispose()` rastrean el grafo activo
de liberación mediante `AsyncLocalStorage`: los llamadores independientes esperan la desmontaje completo
antes de que se dispare `LifecycleEvent.ContainerDisposed` (comprobable mediante
`LifecycleManager.hasListeners(event)`), mientras que las llamadas anidadas cíclicas a `dispose()`
regresan inmediatamente en lugar de quedarse bloqueadas.
