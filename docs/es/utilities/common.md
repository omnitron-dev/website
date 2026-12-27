---
sidebar_position: 2
id: "es/utilities/common"
slug: "/es/docs/utilities/common"
title: "Utilidades comunes"
description: "Predicados de tipo, funciones auxiliares para promesas, herramientas para objetos y estructuras de datos."
locale: "es"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Una biblioteca de utilidades enfocada en TypeScript. Predicados de tipo con
estrechamiento de tipos (*narrowing*) adecuado, funciones auxiliares para el ciclo de vida de promesas, herramientas ergonómicas para objetos
y pequeñas estructuras de datos de alto rendimiento. Funciona en Node.js y Bun.

Verificado respecto a `packages/common/src/`.

## Módulos {#modules}

| Módulo | Superficie |
| ------ | ---------- |
| `predicates` | Más de 50 predicados de tipo (`isString`, `isPlainObject`, `isPromise`, …) + indicadores de plataforma |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Omisión de propiedades en profundidad, por ruta o por predicado |
| `entries` | `entries` / `keys` / `values` tipados |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Cola FIFO ilimitada en O(1) |
| `timed-map` | Map con TTL (entradas que expiran automáticamente) |
| `p-limit` | Limitador de concurrencia para promesas |
| `decimal` | Aritmética decimal sin pérdida de precisión |

## Predicados de tipo {#type-predicates}

Más de 50 predicados con tipos de retorno `is X` adecuados que realizan estrechamiento de tipos:

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function process(value: unknown) {
  if (isString(value))     return value.toUpperCase();   // ← narrowed to string
  if (isPlainObject(value)) return Object.keys(value);   // ← narrowed to object
  if (isPromise(value))    return value.then(handle);    // ← narrowed to Promise
  return value;
}
```

Además de indicadores de plataforma (establecidos una sola vez al importar):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Funciones auxiliares para promesas {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promesa controlada externamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Usa `defer<T>()` cuando un callback resuelve o rechaza una promesa que otra parte de la aplicación está esperando. El manejador proporciona `promise`, `resolve` y `reject` de inmediato.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Envuelve una promesa; la rechaza con `Error('Timeout of 5000ms exceeded')`
si no se resuelve o rechaza a tiempo. Las opciones son `{ unref?, signal? }` —
`signal` permite que código externo aborte anticipadamente (rechaza con
`Error('Timeout aborted')`).

### `retry(callback, opts | max)` {#retrycallback-opts--max}

```typescript
import { retry } from '@omnitron-dev/common';

const data = await retry(
  ({ current }) => fetch(url).then(r => r.json()),   // callback gets { current } attempt no.
  {
    max:             5,           // max attempts
    timeout:         8_000,       // per-attempt timeout (ms), optional
    backoffBase:     500,         // base delay (ms), default 100
    backoffExponent: 2,           // multiplier, default 1.1
    match:           [NetworkError, /ECONN/],  // only retry matching errors
    name:            'fetchJson',
    report:          (msg, opts, err) => log(msg),
  },
);

// Shorthand — just a max attempt count:
await retry(() => doThing(), 3);
```

Retroceso exponencial (`backoffBase * backoffExponent^(attempt-1)`),
`timeout` opcional por intento y `match` para restringir qué errores
disparan un reintento (cadenas, expresiones regulares o clases de error). Pasa un
número simple para definir `max` con los valores predeterminados para el resto.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` para objetos — conserva las claves.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Las llamadas que comparten el mismo objeto se ejecutan en orden de llegada; los objetos distintos permanecen
independientes. La siguiente operación se ejecuta incluso cuando su predecesora se rechaza. Esto
coordina instancias mutables de bibliotecas dentro de un único entorno de ejecución JavaScript, tal como lo usan
Lumen y Prism para un motor Mermaid compartido. No esperes (`await`) otra llamada exclusiva
para ese mismo objeto desde dentro de su operación: la cola no es reentrante. Tampoco
proporciona bloqueo entre procesos ni reversión de transacciones.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Puente entre callbacks al estilo Node ↔ promesas.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Herramientas para objetos {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

El predicado recibe `(key, value, object)`. La eliminación por ruta con puntos
requiere el indicador `{ path: true }` como tercer argumento; sin él, una cadena se
trata como un nombre de clave exacto.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Las opciones son `{ enumOnly = true, followProto = false, all = false }`.
Operan sobre objetos planos (claves de cadena propias o del prototipo) — **no**
iteran entradas de `Map`/`Set`.

## Estructuras de datos {#data-structures}

### `ListBuffer<T>` — cola FIFO en O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Respaldada por una lista simplemente enlazada — sin reasignación de arrays. Es una
cola **ilimitada**: no tiene argumento de capacidad ni expulsión
automática; controla su tamaño llamando a `shift()` a medida que consumes elementos.

### `TimedMap<K, V>` — mapa con expiración automática {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

El constructor es `new TimedMap(timeoutMs?, callback?)`; al expirar, la
clave se elimina (o se ejecuta `callback(key)` si se proporciona). Cada entrada tiene
su propio `setTimeout` — no hay un barrido de recolección compartido ni un método `.dispose()`.
Pasa `(callback, timeout)` por clave a `set()` para sobrescribir el comportamiento predeterminado.

### `pLimit(n)` — limitador de concurrencia {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — aritmética decimal sin pérdida de precisión {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Se construye mediante los métodos estáticos `Decimal.from(value, precision?)` /
`Decimal.zero()` (el constructor es privado). Métodos: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, comparaciones (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
y `toString` / `toNumber` / `toBigInt`.

Para dinero y divisas. Nunca confíes en `Number` para esos casos.

#### Funciones auxiliares independientes {#the-standalone-helpers}

El módulo también exporta 31 funciones de entrada y salida en cadena para matemática de precisión
fija. Constituyen toda la superficie, listadas por completo en lugar de muestreadas, porque una
lista incompleta de funciones auxiliares monetarias invita a escribir manualmente la trigésima segunda.
Cada una acepta un argumento final `precision` cuyo valor predeterminado es
`DEFAULT_PRECISION` (12).

| Aritmética | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | ambos operandos son cadenas |
| `multiplyDecimal(a, multiplier: number)` | escala por un número simple |
| `multiplyDecimals(a, b: string)` | multiplica dos cadenas decimales |
| `divideDecimal(a, divisor: number)` | divide por un número simple; lanza un error si es 0 |
| `divideDecimals(a, b: string)` | divide dos cadenas decimales |
| `sumDecimals(values: string[])` | suma un array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Presta atención al par singular/plural.** `multiplyDecimal` toma un `number`;
`multiplyDecimals` toma un `string` decimal. Lo mismo ocurre con `divideDecimal` /
`divideDecimals`. Se diferencian por una sola letra y aceptan un segundo argumento distinto: el
compilador detecta un intercambio accidental, pero un `any` no.

| Comparación | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Redondeo y formato | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normaliza a la precisión |
| `parseDecimal(v: string \| number)` | acepta un número en la frontera |

| Unidades cripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → cadena | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → cadena | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Validación | |
| --- | --- |
| `isValidDecimal(v)` | solo formato |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | devuelve `{ valid, error? }`; `allowZero` toma true por defecto y `allowNegative` toma false |

**Los resultados se rellenan con ceros hasta la precisión**, no se recortan: `percentOf('100', '2.5')`
es `'2.500000000000'`, no `'2.5'`. Compara usando `compareDecimals` o
`isZero`, nunca con `===` frente a un literal escrito a mano.

Los conversores de unidades son la excepción: responden con la precisión propia de su moneda,
por lo que `satoshisToBtc(100000000n)` es `'1.00000000'` (8 decimales), no 12.

Devuelven `bigint` en la dirección atómica de forma intencional: los satoshis y los piconeros
superan `Number.MAX_SAFE_INTEGER` en montos grandes, de modo que usar `number` ahí supondría la
misma trampa de pérdida de precisión que `Decimal` busca evitar.

## Identidad nativa de procesos {#native-process-identity}

El punto de entrada exclusivo de Node `@omnitron-dev/common/process-identity` combina una identidad de arranque
del host con el nacimiento nativo del proceso. Las comprobaciones de propiedad de Omnitron y la recuperación de
publicaciones de Lumen usan la misma implementación. La raíz compatible con navegadores no
carga sondas nativas de procesos.

```typescript
import {
  readProcessLifetime,
  compareProcessLifetimes,
} from '@omnitron-dev/common/process-identity';

const before = readProcessLifetime(process.pid);
const after = readProcessLifetime(process.pid);
if (before.state === 'alive' && after.state === 'alive') {
  console.log(compareProcessLifetimes(before.identity, after.identity));
}
```

`readProcessLifetime(pid)` devuelve `alive` con una identidad opaca, `dead` cuando
la observación nativa demuestra que el PID está ausente, o `unknown` cuando no puede establecer
ninguno de los dos casos. Las comparaciones devuelven `same`, `different` o `unknown`. Nunca interpretes una
observación desconocida como permiso para apropiarte de los recursos de otro proceso.

Linux usa el UUID de arranque del kernel y los ticks de inicio del proceso. macOS usa el UUID de sesión
de arranque y el nacimiento nativo del proceso en UTC. Los registros heredados en hora local no pueden demostrar
el reemplazo de un proceso únicamente a partir de un cambio en la marca de tiempo. Estas sondas aún no
admiten Windows. Mantén las decisiones de política, limpieza y ciclo de vida en el llamador.

## Primitivas {#primitives}

```typescript
import { noop, identity, truly, falsely, arrify } from '@omnitron-dev/common';

noop();                                  // returns undefined
identity(x);                              // returns x
truly();                                  // returns true
falsely();                                // returns false
arrify(value);                            // [value] if not array, else value
arrify(null);                             // []
arrify([1, 2]);                          // [1, 2]
```

`arrify` es la que usarás con más frecuencia: unifica
argumentos «únicos o múltiples» en un array consistente.

## Uso en toda la pila {#use-across-the-stack}

- Los hooks de ciclo de vida de Titan usan `delay` para un drenado ordenado.
- El middleware de Netron usa `retry` para errores transitorios.
- El daemon de Omnitron usa `TimedMap` para la caché de tokens.
- `titan-cache` incluye su propio LRU, pero usa `TimedMap` para
  estructuras auxiliares.
- `titan-events` usa `defer` para el patrón de solicitud/respuesta.

## Véase también {#see-also}

- [eventemitter](./eventemitter.md) — utilidad hermana, patrones de emisión asíncrona
- [cuid](./cuid.md) — generación de ID
- [msgpack](./msgpack.md) — formato de transmisión
