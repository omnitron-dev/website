---
sidebar_position: 2
id: "es/titan/di/providers"
slug: "/es/docs/titan/di/providers"
title: "Proveedores"
description: "Los tipos de proveedores que Nexus entiende y las funciones auxiliares que los construyen."
locale: "es"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Proveedores {#providers}

Un proveedor le indica al contenedor *cómo* producir un valor para un token.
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

O mediante una función auxiliar — ten en cuenta que estas funciones toman el token y devuelven una
tupla `[token, provider]` lista para desestructurar en `register`:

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
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

La fábrica puede devolver una Promise; declárala con `async: true` o usa
`resolveAsync` en el lado del llamador:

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

Al usar `resolveAsync` (o `resolveManyAsync`), un `FactoryProvider` también puede
declarar `timeout` (ms) y `retry`:

- Un `timeout` positivo limita cada intento de la fábrica — incluidas las funciones
  simples que devuelven una Promise incluso sin `async: true` (establece `async: true` en
  fábricas asíncronas envueltas para evitar un `resolve()` síncrono accidental).
- Las dependencias inyectadas se resuelven antes de que comience el temporizador límite: el intento 1
  reutiliza esas dependencias resueltas sin volver a resolver las transitorias, mientras que
  los reintentos posteriores resuelven dependencias transitorias nuevas. La inicialización se ejecuta
  solo después de que la fábrica tenga éxito, y los temporizadores límite se limpian de inmediato
  al resolverse o rechazarse.
- Que expire el tiempo de espera **no** cancela el cuerpo de una fábrica que ya está en ejecución — habilita
  `retry` únicamente en fábricas que sea seguro solapar.
- `clearCache()` bloquea las resoluciones asíncronas obsoletas para que las fábricas en curso no puedan
  volver a poblar cachés limpiadas, preservando el seguimiento de eliminación;
  `destroyInstances()` y `dispose()` rechazan las creaciones tardías en curso con
  `ContainerDisposedError` y eliminan los recursos tardíos no reclamados.

Úsalo cuando: el valor requiera inicialización asíncrona, lógica de construcción
compleja o una decisión en tiempo de ejecución.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias de un token hacia otro. Resolver el alias devuelve lo mismo que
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

Úsalo cuando: quieras que dos tokens se refieran al mismo objeto —
banderas de funcionalidad que controlan qué implementación usar, envoltorios de abstracción
o migración gradual entre dos interfaces.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Múltiples proveedores se registran bajo el mismo multi-token. Usa `resolveAll`
(o `@InjectAll` de `@omnitron-dev/titan/decorators` en un constructor) para
resolver todos ellos como un arreglo (`container.resolve(VALIDATORS)` devuelve solo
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
`ResolutionContext`; si devuelve falso, se usa el proveedor `fallback`.
(`condition` y `fallback` son campos de primer nivel en cada forma de
proveedor — consulta `types.ts`.)

## Resumen de opciones de proveedor {#provider-options-summary}

| Opción       | Valor predeterminado | Efecto                                                      |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Ciclo de vida — consulta [Ámbitos](./scopes.md)             |
| `inject`     | `[]`                 | Tokens para argumentos de `useFactory` o parámetros del constructor |
| `multi`      | `false`              | Inyección múltiple — múltiples proveedores por token        |
| `async`      | `false`              | Solo `FactoryProvider` — el proveedor produce una Promise (bloquea el `resolve()` síncrono) |
| `timeout`    | —                    | Solo `FactoryProvider` — límite por intento en ms bajo `resolveAsync` (también limita fábricas con Promise sin `async`) |
| `retry`      | —                    | Solo `FactoryProvider` — política de reintentos para fábricas asíncronas seguras para solaparse bajo `resolveAsync` |
| `condition`  | —                    | Predicado de contexto; recurre a `fallback` cuando es falso |
| `fallback`   | —                    | Proveedor utilizado cuando `condition` devuelve falso       |

## Predicados de proveedor {#provider-predicates}

Predicados auxiliares para introspección:

| Función                        | Qué comprueba                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | ¿El valor es un constructor de clase?       |
| `isAsyncProvider(provider)`    | ¿El proveedor produce una Promise?          |
| `isMultiProvider(provider)`    | ¿Está registrado como `multi: true`?        |
| `hasScope(provider, scope)`    | ¿Declara `provider` el `Scope` especificado (`provider.scope === scope`)? |

## Cómo elegir entre tipos de proveedor {#choosing-between-provider-types}

| Si tienes …                                                  | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una clase que puedes instanciar directamente con `new`       | `useClass`                       |
| Un objeto preconstruido, literal o constante                 | `useValue`                       |
| Una función que produce el valor (síncrona o asíncrona)      | `useFactory`                     |
| Un token que debe reflejar a otro                            | `useToken`                       |
| Múltiples contribuciones independientes para un consumidor   | `multi: true`                    |
| Condicional basado en contexto o configuración               | `createConditionalProvider`      |

## Antipatrones {#anti-patterns}

- **`useFactory` para construcción trivial.** Si la fábrica es simplemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` para estado compartido mutable.** Un proveedor `useValue`
  entrega la *misma referencia* cada vez. Si los consumidores la mutan,
  el estado es global. Envuelve el estado mutable en una clase.
- **Proveedores asíncronos en rutas críticas.** La resolución asíncrona espera una
  Promise en cada llamada (por ámbito). Prefiere la configuración asíncrona temprana en
  hooks del ciclo de vida `onStart`.
