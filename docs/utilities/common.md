---
id: "utilities/common"
slug: "/docs/utilities/common"
sidebar_position: 2
title: common
description: Type predicates, promise helpers, object tools, data structures.
---

# @omnitron-dev/common

```bash
pnpm add @omnitron-dev/common
```

A focused TypeScript utility library. Runtime type predicates,
promise lifecycle helpers, bounded error formatting, ergonomic
object tools, and small high-performance data structures. Works in Node.js,
Bun, and Deno.

Verified against `packages/common/src/`.

## Modules {#modules}

| Module | Surface |
| ------ | ------- |
| `predicates` | 50+ runtime type predicates (`isString`, `isPlainObject`, `isPromise`, …) + platform flags |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — bounded error formatting including `AggregateError` causes (for credential redaction, use `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Deep / path-based / predicate-based property omission |
| `entries` | Typed `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) unbounded FIFO queue |
| `timed-map` | TTL Map (auto-expiring entries) |
| `p-limit` | Promise concurrency limiter (`pLimit`, `limitFunction`) |
| `decimal` | Lossless decimal arithmetic |

## Type predicates {#type-predicates}

50+ runtime predicate helpers returning `boolean` (note: only `isBigInt`,
`isAsyncGenerator`, and `Array.isArray` declare TypeScript `is X` type-guard
narrowing in `v0.4.51`; the remaining predicates return plain `boolean`):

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

Plus platform flags (set once at import):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise helpers {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Calling `delay(ms)` without a `value` resolves `Promise<T | undefined>` in
TypeScript; passing an explicit `value` selects the strict `Promise<T>` overload.

### `defer()` — externally-controlled promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Use `defer<T>()` when one callback settles a promise that another part of the application awaits. The handle provides `promise`, `resolve` and `reject` immediately.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Wraps a promise; rejects with `Error('Timeout of 5000ms exceeded')`
if it doesn't settle in time. Options are `{ unref?, signal? }` —
`signal` lets external code abort early (rejects with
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

Exponential backoff (`backoffBase * backoffExponent^(attempt-1)`),
optional per-attempt `timeout`, and `match` to restrict which
errors trigger a retry (strings, RegExps, or error classes). Pass a
bare number to set `max` with defaults for the rest. On a successful attempt,
`report` runs outside the retry `try` block so an observer throwing after commit
surfaces directly to the caller without replaying the completed callback.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` for objects — preserves keys.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Calls sharing the same object run in arrival order; different objects remain
independent. The next operation runs even when its predecessor rejects. This
coordinates mutable library instances inside one JavaScript runtime, as used by
Lumen and Prism for a shared Mermaid engine. Do not await another exclusive call
for that same object from inside its operation: the queue is not reentrant. It
provides neither inter-process locking nor transaction rollback.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Bridge Node-style callbacks ↔ promises.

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

## Object tools {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

The predicate receives `(key, value, object)`. Dotted-path removal
requires the third-arg flag `{ path: true }`; without it a string is
treated as an exact key name.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Options are `{ enumOnly = true, followProto = false, all = false }`.
These operate on plain objects (own/prototype string keys) — they do
**not** iterate `Map`/`Set` entries.

## Data structures {#data-structures}

### `ListBuffer<T>` — O(1) FIFO queue {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Backed by a singly-linked list — no array reallocation. It is an
**unbounded** queue: there is no capacity argument and no automatic
eviction; size it by `shift()`-ing as you consume.

### `TimedMap<K, V>` — auto-expiring map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Constructor is `new TimedMap(timeoutMs = 1000, callback?)`; on expiry the
key is deleted by default — note that providing a custom `callback(key)`
**replaces** default deletion (call `map.delete(key)` inside your callback if
you still want removal). Also exposes `has`, `delete`, `clear`, `size`,
`forEach`, `entries`, and `values`. Each entry has
its own `setTimeout` — there is no shared GC sweep and no `.dispose()`.
Pass a per-key `(callback, timeout)` to `set()` to override the default.

### `pLimit(n)` / `limitFunction(fn, opts)` — concurrency limiter {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

The returned `PLimitFunction` also exposes `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()`, and `map(items, fn)`. `limitFunction(fn, { concurrency })`
wraps a single async function directly.

### `Decimal` — lossless decimal arithmetic {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Construct via the static `Decimal.from(value, precision?)` /
`Decimal.zero()` (the constructor is private). Methods: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, comparisons (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
and `toString` / `toNumber` / `toBigInt`.

For money / currency. Never trust `Number` for those.

#### The standalone helpers {#the-standalone-helpers}

The module also exports 33 string-in / string-out functions for fixed-precision
maths. They are the whole surface, listed rather than sampled, because an
incomplete list of money helpers is an invitation to write a thirty-second one
by hand. Every one takes a trailing `precision` argument defaulting to
`DEFAULT_PRECISION` (12).

| Arithmetic | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | both operands are strings |
| `multiplyDecimal(a, multiplier: number)` | scale by a plain number |
| `multiplyDecimals(a, b: string)` | multiply two decimal strings |
| `divideDecimal(a, divisor: number)` | divide by a plain number; throws on 0 |
| `divideDecimals(a, b: string)` | divide two decimal strings |
| `sumDecimals(values: string[])` | sum an array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Watch the singular/plural pair.** `multiplyDecimal` takes a `number`;
`multiplyDecimals` takes a decimal `string`. Same for `divideDecimal` /
`divideDecimals`. One letter apart and a different second argument — the
compiler catches a swap, an `any` does not.

| Comparison | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Rounding and formatting | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalise to the precision |
| `parseDecimal(v: string \| number)` | accepts a number at the boundary |

| Crypto units | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validation | |
| --- | --- |
| `isValidDecimal(v)` | format only |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | returns `{ valid, error? }`; `allowZero` defaults true, `allowNegative` false |

**Results are padded to the precision**, not trimmed: `percentOf('100', '2.5')`
is `'2.500000000000'`, not `'2.5'`. Compare with `compareDecimals` or
`isZero`, never with `===` against a literal you typed by hand.

The unit converters are the exception — they answer in their coin's own
precision, so `satoshisToBtc(100000000n)` is `'1.00000000'` (8 places), not 12.

They return `bigint` in the atomic direction on purpose: satoshis and piconeros
exceed `Number.MAX_SAFE_INTEGER` for large amounts, so a `number` there is the
same lossy trap `Decimal` exists to avoid.

## Native process identity {#native-process-identity}

The Node-only `@omnitron-dev/common/process-identity` entry combines a host boot
identity with the native process birth. Omnitron ownership checks and Lumen
publication recovery use the same implementation. The browser-safe root does not
load native process probes.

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

`readProcessLifetime(pid)` returns `alive` with an opaque identity, `dead` when
native observation proves the PID absent, or `unknown` when it cannot establish
either. Comparisons return `same`, `different` or `unknown`. Never interpret an
unknown observation as permission to take another process's resources.

Linux uses the kernel boot UUID and process start ticks. macOS uses the boot
session UUID and UTC native process birth. Legacy local-time births cannot prove
a process replacement from a changed timestamp alone. These probes do not yet
support Windows. The same subpath also exports host-boot and macOS helpers:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` and
`formatDarwinProcessLifetime`. Keep policy, cleanup and lifecycle decisions in
the caller.

## Primitives {#primitives}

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

`arrify` is the one you'll reach for most — coalescing
"single-or-many" args into a consistent array.

## Use across the stack {#use-across-the-stack}

- **Titan Netron** uses `TimedMap` (token and policy caches), `describeError`,
  and `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** uses `isBuffer` and `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`**, and
  **Omnitron** use `pLimit` for bounded concurrency.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`**, and **Omnitron**
  use `runExclusive` for serialized async critical sections.
- **`@omnitron-dev/titan-notifications`** uses `defer` and `delay`.
- **Omnitron** uses `@omnitron-dev/common/process-identity` for OS-level
  process identity checks.

## See also {#see-also}

- [eventemitter](./eventemitter.md) — sibling utility, async emission patterns
- [cuid](./cuid.md) — ID generation
- [msgpack](./msgpack.md) — wire format
