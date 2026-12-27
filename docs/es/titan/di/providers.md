---
sidebar_position: 2
id: "es/titan/di/providers"
slug: "/es/docs/titan/di/providers"
title: "Proveedores"
description: "Los tipos de proveedores que Nexus entiende y las funciones auxiliares que los construyen."
locale: "es"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Proveedores {#providers}

Un proveedor indica al contenedor *cómo* producir un valor para un token.
Nexus expone cuatro formas principales más variantes asíncronas,
condicionales y múltiples — y funciones auxiliares que las producen.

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

La opción predeterminada. El contenedor invoca `new` sobre la clase, resolviendo primero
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
`fallback` (un proveedor que se usa cuando la condición falla). `async` y
`timeout`/`retry` pertenecen a `FactoryProvider`, no a `ClassProvider`.

En Titan, en esto es en lo que se convierte `@Module({ providers: [ConsoleLogger] })`.
La forma de clase directa es una abreviatura:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Cuándo usarlo: cuando el valor es una clase que controlas y el contenedor puede
construirla.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valor preconstruido. El contenedor entrega el mismo valor cada vez.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

O mediante una función auxiliar — ten en cuenta que las funciones auxiliares reciben el token y devuelven una
tupla `[token, provider]` lista para expandirla en `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Cuándo usarlo: cuando el valor son datos, un objeto externo o una constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Una función invocada una vez (por ámbito) para producir el valor. La fábrica
puede declarar sus propias dependencias mediante `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

La fábrica puede devolver una Promise; declárala con `async: true` o usa
`resolveAsync` en el lado de quien invoca:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Cuándo usarlo: cuando el valor requiere configuración asíncrona, lógica de
construcción compleja o una decisión en tiempo de ejecución.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias de un token hacia otro. Resolver el alias devuelve aquello
a lo que se resuelva el otro token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Cuándo usarlo: cuando quieres que dos tokens hagan referencia al mismo objeto —
banderas de funcionalidades (*feature flags*) que determinan qué implementación usar,
envoltorios de abstracción o una migración gradual entre dos interfaces.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Múltiples proveedores se registran bajo el mismo multi-token. Al resolverlo
se devuelve un arreglo.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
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
`ResolutionContext`; si devuelve false, se utiliza el proveedor `fallback`.
(`condition` y `fallback` son campos de primera clase en cada
forma de proveedor — consulta `types.ts`.)

## Resumen de opciones de proveedores {#provider-options-summary}

| Opción       | Valor predeterminado | Efecto                                                            |
| ------------ | -------------------- | ----------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Ciclo de vida — consulta [Ámbitos](./scopes.md)                   |
| `inject`     | `[]`                 | Tokens para argumentos de `useFactory` o parámetros del constructor |
| `multi`      | `false`              | Inyección múltiple — múltiples proveedores por token              |
| `async`      | `false`              | Solo `FactoryProvider` — el proveedor produce una Promise         |
| `condition`  | —                    | Predicado de contexto; recurre a `fallback` cuando es false       |
| `fallback`   | —                    | Proveedor usado cuando `condition` devuelve false                 |

## Predicados de proveedores {#provider-predicates}

Predicados auxiliares para introspección:

| Función                        | Qué comprueba                             |
| ------------------------------ | ----------------------------------------- |
| `isConstructor(value)`         | ¿Es el valor un constructor de clase?     |
| `isAsyncProvider(provider)`    | ¿El proveedor produce una Promise?        |
| `isMultiProvider(provider)`    | ¿Está registrado con `multi: true`?       |
| `hasScope(provider)`           | ¿Tiene el proveedor un ámbito explícito?  |

## Cómo elegir entre tipos de proveedores {#choosing-between-provider-types}

| Si tienes …                                                  | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una clase que puedes instanciar con `new` directamente       | `useClass`                       |
| Un objeto preconstruido, un literal o una constante          | `useValue`                       |
| Una función que produce el valor (síncrona o asíncrona)      | `useFactory`                     |
| Un token que debe reflejar a otro                            | `useToken`                       |
| Múltiples contribuciones independientes para un consumidor   | `multi: true`                    |
| Lógica condicional basada en el contexto o la configuración  | `createConditionalProvider`      |

## Antipatrones {#anti-patterns}

- **`useFactory` para una construcción trivial.** Si la fábrica es simplemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` para estado compartido mutable.** Un proveedor `useValue`
  entrega la *misma referencia* cada vez. Si los consumidores la mutan,
  el estado se vuelve global. Envuelve el estado mutable en una clase.
- **Proveedores asíncronos en rutas críticas (*hot paths*).** La resolución asíncrona espera una
  Promise en cada llamada (por ámbito). Prefiere una configuración asíncrona temprana en
  los hooks de ciclo de vida `onStart`.
