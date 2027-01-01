---
sidebar_position: 2
id: "es/utilities/common"
slug: "/es/docs/utilities/common"
title: "común"
description: "Predicados de tipo, funciones auxiliares de promesas, herramientas de objetos y estructuras de datos."
locale: "es"
canonicalId: "utilities/common"
canonicalSha256: "4cda46cd771f263d"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Una biblioteca de utilidades TypeScript enfocada. Predicados de tipo en tiempo de ejecución, funciones auxiliares para el ciclo de vida de promesas, formateo acotado de errores, herramientas ergonómicas para objetos y pequeñas estructuras de datos de alto rendimiento. Funciona en Node.js, Bun y Deno.

Verificado contra `packages/common/src/`.

## Módulos {#modules}

| Módulo | Superficie |
| ------ | ---------- |
| `predicates` | Más de 50 predicados de tipo en tiempo de ejecución (`isString`, `isPlainObject`, `isPromise`, …) + indicadores de plataforma |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — formateo acotado de errores que incluye causas `AggregateError` (para la censura de credenciales, use `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Omisión de propiedades en profundidad / basada en rutas / basada en predicados |
| `entries` | `entries` / `keys` / `values` tipados |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Cola FIFO no acotada O(1) |
| `timed-map` | Mapa con TTL (entradas con expiración automática) |
| `p-limit` | Limitador de concurrencia de promesas (`pLimit`, `limitFunction`) |
| `decimal` | Aritmética decimal sin pérdida |

## Predicados de tipo {#type-predicates}

Más de 50 funciones auxiliares de predicado en tiempo de ejecución que devuelven `boolean` (nota: solo `isBigInt`, `isAsyncGenerator` y `Array.isArray` declaran reducción de guardia de tipos `is X` de TypeScript en `v0.4.46`; los predicados restantes devuelven `boolean` simple):

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function classify(value: unknown): string {
  if (isString(value))      return `string: ${(value as string).toUpperCase()}`;
  if (isPlainObject(value)) return `keys: ${Object.keys(value as Record<string, unknown>).join(',')}`;
  if (isPromise(value))     return 'promise';
  return 'other';
}
```

Además de indicadores de plataforma (establecidos una vez al importar):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Funciones auxiliares de promesas {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Llamar a `delay(ms)` sin un `value` resuelve `Promise<T | undefined>` en TypeScript; pasar un `value` explícito selecciona la sobrecarga estricta `Promise<T>`.

### `defer()` — promesa controlada externamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Use `defer<T>()` cuando un callback resuelve o rechaza una promesa que otra parte de la aplicación espera con `await`. El identificador proporciona `promise`, `resolve` y `reject` de inmediato.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Envuelve una promesa; rechaza con `Error('Timeout of 5000ms exceeded')` si no se resuelve ni rechaza a tiempo. Las opciones son `{ unref?, signal? }` — `signal` permite que código externo aborte anticipadamente (rechaza con `Error('Timeout aborted')`).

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

Retroceso exponencial (`backoffBase * backoffExponent^(attempt-1)`), `timeout` opcional por intento y `match` para restringir qué errores desencadenan un reintento (cadenas, expresiones regulares o clases de error). Pase un número simple para establecer `max` con valores predeterminados para el resto. En un intento exitoso, `report` se ejecuta fuera del bloque `try` de reintento para que un observador que lance una excepción después de confirmar se propague directamente al llamador sin volver a ejecutar el callback completado.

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

Las llamadas que comparten el mismo objeto se ejecutan en orden de llegada; los objetos diferentes permanecen independientes. La siguiente operación se ejecuta incluso cuando su predecesora es rechazada. Esto coordina instancias de bibliotecas mutables dentro de un único entorno de ejecución de JavaScript, tal como lo utilizan Lumen y Prism para un motor Mermaid compartido. No espere con `await` otra llamada exclusiva para ese mismo objeto desde el interior de su operación: la cola no es reentrante. No proporciona bloqueo entre procesos ni reversión de transacciones.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Puente entre callbacks al estilo de Node ↔ promesas.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

// Unlike Node's util.promisify, common's promisify ignores `util.promisify.custom`:
// by default it resolves to the first callback result (`stdout` string).
const execAsync = promisify(exec);
const stdout = await execAsync('git log');

// Pass `{ multiArgs: true }` to receive `[stdout, stderr]`:
const execAll = promisify(exec, { multiArgs: true });
const [out, err] = await execAll('git log');
```

## Herramientas de objetos {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

El predicado recibe `(key, value, object)`. La eliminación por ruta con puntos requiere el indicador del tercer argumento `{ path: true }`; sin él, una cadena se trata como un nombre de clave exacto.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Las opciones son `{ enumOnly = true, followProto = false, all = false }`. Operan sobre objetos planos (claves de cadena propias o del prototipo) — **no** iteran entradas de `Map`/`Set`.

## Estructuras de datos {#data-structures}

### `ListBuffer<T>` — cola FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Respaldada por una lista simplemente enlazada — sin reasignación de arreglos. Es una cola **no acotada**: no hay argumento de capacidad ni expulsión automática; controle su tamaño haciendo `shift()` a medida que consume.

### `TimedMap<K, V>` — mapa con expiración automática {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

El constructor es `new TimedMap(timeoutMs = 1000, callback?)`; al expirar, la clave se elimina de forma predeterminada — tenga en cuenta que proporcionar un `callback(key)` personalizado **reemplaza** la eliminación predeterminada (llame a `map.delete(key)` dentro de su callback si aún desea eliminarla). También expone `has`, `delete`, `clear`, `size`, `forEach`, `entries` y `values`. Cada entrada tiene su propio `setTimeout` — no hay un barrido de recolección de basura compartido ni `.dispose()`. Pase un `(callback, timeout)` por clave a `set()` para anular el valor predeterminado.

### `pLimit(n)` / `limitFunction(fn, opts)` — limitador de concurrencia {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

La `PLimitFunction` devuelta también expone `activeCount`, `pendingCount`, `concurrency`, `clearQueue()` y `map(items, fn)`. `limitFunction(fn, { concurrency })` envuelve directamente una única función asíncrona.

### `Decimal` — aritmética decimal sin pérdida {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Se construye mediante los métodos estáticos `Decimal.from(value, precision?)` / `Decimal.zero()` (el constructor es privado). Métodos: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, comparaciones (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` y `toString` / `toNumber` / `toBigInt`.

Para dinero y divisas. Nunca confíe en `Number` para eso.

#### Las funciones auxiliares independientes {#the-standalone-helpers}

El módulo también exporta 33 funciones con entrada y salida de tipo cadena para matemáticas de precisión fija. Constituyen toda la superficie, enumeradas en lugar de muestreadas, porque una lista incompleta de funciones auxiliares para dinero es una invitación a escribir la trigésima segunda a mano. Cada una acepta un argumento final `precision` con valor predeterminado `DEFAULT_PRECISION` (12).

| Aritmética | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | ambos operandos son cadenas |
| `multiplyDecimal(a, multiplier: number)` | escala por un número simple |
| `multiplyDecimals(a, b: string)` | multiplica dos cadenas decimales |
| `divideDecimal(a, divisor: number)` | divide por un número simple; lanza excepción en 0 |
| `divideDecimals(a, b: string)` | divide dos cadenas decimales |
| `sumDecimals(values: string[])` | suma un arreglo |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Preste atención al par singular/plural.** `multiplyDecimal` toma un `number`; `multiplyDecimals` toma un `string` decimal. Lo mismo ocurre con `divideDecimal` / `divideDecimals`. A una letra de distancia y con un segundo argumento diferente: el compilador detecta un intercambio, un `any` no.

| Comparación | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Redondeo y formato | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normaliza a la precisión |
| `parseDecimal(v: string \| number)` | acepta un número en el límite |

| Unidades criptográficas | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validación | |
| --- | --- |
| `isValidDecimal(v)` | solo formato |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | devuelve `{ valid, error? }`; `allowZero` es true de forma predeterminada y `allowNegative` es false |

**Los resultados se rellenan hasta alcanzar la precisión**, no se recortan: `percentOf('100', '2.5')` es `'2.500000000000'`, no `'2.5'`. Compare con `compareDecimals` o `isZero`, nunca con `===` frente a un literal escrito a mano.

Los conversores de unidades son la excepción: responden en la precisión propia de su moneda, por lo que `satoshisToBtc(100000000n)` es `'1.00000000'` (8 decimales), no 12.

Devuelven `bigint` en la dirección atómica a propósito: los satoshis y los piconeros superan `Number.MAX_SAFE_INTEGER` en cantidades grandes, por lo que usar un `number` allí supone la misma trampa de pérdida de precisión que `Decimal` existe para evitar.

## Identidad nativa de procesos {#native-process-identity}

El punto de entrada solo para Node `@omnitron-dev/common/process-identity` combina una identidad de arranque del host con el nacimiento nativo del proceso. Las comprobaciones de propiedad de Omnitron y la recuperación de publicaciones de Lumen utilizan la misma implementación. La raíz segura para el navegador no carga sondas nativas de procesos.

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

`readProcessLifetime(pid)` devuelve `alive` con una identidad opaca, `dead` cuando la observación nativa demuestra que el PID está ausente, o `unknown` cuando no puede establecer ninguno de los dos. Las comparaciones devuelven `same`, `different` o `unknown`. Nunca interprete una observación desconocida como permiso para tomar los recursos de otro proceso.

Linux usa el UUID de arranque del kernel y los ticks de inicio del proceso. macOS usa el UUID de la sesión de arranque y el nacimiento nativo del proceso en UTC. Los nacimientos heredados en hora local no pueden probar un reemplazo de proceso únicamente a partir de una marca de tiempo modificada. Estas sondas aún no admiten Windows. La misma subruta también exporta funciones auxiliares de arranque del host y de macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` y `formatDarwinProcessLifetime`. Mantenga las decisiones de políticas, limpieza y ciclo de vida en el llamador.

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

`arrify` es la que más utilizará: unifica argumentos «uno o varios» en un arreglo consistente.

## Uso en todo el stack {#use-across-the-stack}

- Los hooks de ciclo de vida de Titan usan `delay` para un drenado ordenado.
- El middleware de Netron usa `retry` para errores transitorios.
- El daemon de Omnitron usa `TimedMap` para la caché de tokens.
- `titan-cache` incluye su propio LRU pero usa `TimedMap` para estructuras auxiliares.
- `titan-events` usa `defer` para el patrón solicitud/respuesta.

## Véase también {#see-also}

- [eventemitter](./eventemitter.md) — utilidad hermana, patrones de emisión asíncrona
- [cuid](./cuid.md) — generación de IDs
- [msgpack](./msgpack.md) — formato de transmisión
