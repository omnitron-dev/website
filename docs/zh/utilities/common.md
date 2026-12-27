---
sidebar_position: 2
id: "zh/utilities/common"
slug: "/zh/docs/utilities/common"
title: "通用工具"
description: "类型谓词、Promise 辅助函数、对象工具与数据结构。"
locale: "zh"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

一个专注的 TypeScript 工具库，提供具备完善类型收窄能力的类型谓词、Promise 生命周期辅助函数、便捷易用的对象工具以及轻量级高性能数据结构，支持在 Node.js 与 Bun 中运行。

已基于 `packages/common/src/` 核验。

## 模块 {#modules}

| 模块 | 功能范围 |
| ------ | ------- |
| `predicates` | 50+ 个类型谓词（`isString`、`isPlainObject`、`isPromise` 等）与平台标志 |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`callbackify` |
| `omit` | 深度、基于路径及基于谓词的属性剔除 |
| `entries` | 带类型推导的 `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) 无界 FIFO 队列 |
| `timed-map` | TTL Map（自动过期条目） |
| `p-limit` | Promise 并发限制器 |
| `decimal` | 无损十进制算术 |

## 类型谓词 {#type-predicates}

50+ 个类型谓词，均具备可正确收窄类型的 `is X` 返回类型：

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

此外还有平台标志（在模块导入时一次性求值）：

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise 辅助函数 {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — 外部控制的 Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

当需要在一个回调中完成（settle）某个 Promise，而由应用程序的其他部分等待该 Promise 时，可使用 `defer<T>()`。返回的句柄会立即提供 `promise`、`resolve` 和 `reject`。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

包装一个 Promise；若未能在规定时间内完成，则以 `Error('Timeout of 5000ms exceeded')` 拒绝。选项为 `{ unref?, signal? }` —— `signal` 允许外部代码提前中止（以 `Error('Timeout aborted')` 拒绝）。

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

支持指数退避（`backoffBase * backoffExponent^(attempt-1)`）、可选的单次尝试 `timeout`，以及用于限定触发重试的错误类型的 `match`（支持字符串、正则表达式或错误类）。直接传入数字即可在其余选项使用默认值的情况下设置 `max`。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

面向对象的 `Promise.all` —— 会保留对象的键。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

共享同一对象的调用会按到达顺序依次执行；不同对象之间则保持相互独立。即使前一个操作拒绝（reject），下一个操作仍会继续执行。该机制用于在单个 JavaScript 运行时内协调可变库实例，例如 Lumen 和 Prism 对共享 Mermaid 引擎的协调。切勿在某个独占操作的内部再去 `await` 同一对象的另一个独占调用：该队列不可重入。它既不提供跨进程锁，也不提供事务回滚。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

在 Node 风格回调与 Promise 之间进行双向桥接。

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## 对象工具 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

谓词函数接收 `(key, value, object)`。按点分路径移除属性时，必须传入第三个参数标志 `{ path: true }`；未传入该标志时，字符串会被视为精确的键名。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

选项为 `{ enumOnly = true, followProto = false, all = false }`。这些函数仅作用于普通对象（自有/原型字符串键）——它们**不会**遍历 `Map`/`Set` 的条目。

## 数据结构 {#data-structures}

### `ListBuffer<T>` — O(1) FIFO 队列 {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

底层由单向链表实现 —— 不会触发数组重分配。它是一个**无界**队列：没有容量参数，也不会自动淘汰元素；请在消费时通过 `shift()` 控制其大小。

### `TimedMap<K, V>` — 自动过期 Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

构造函数为 `new TimedMap(timeoutMs?, callback?)`；条目过期时会删除对应的键（若提供了 `callback(key)`，则执行该回调）。每个条目都维护各自的 `setTimeout` —— 没有共享的垃圾回收扫描，也没有 `.dispose()`。调用 `set()` 时可传入单键级别的 `(callback, timeout)` 以覆盖默认设置。

### `pLimit(n)` — 并发限制器 {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — 无损十进制算术 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

通过静态方法 `Decimal.from(value, precision?)` / `Decimal.zero()` 构造（其构造函数为私有）。提供的方法包括：`add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比较运算（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)` 以及 `toString` / `toNumber` / `toBigInt`。

专为金额与货币计算打造，切勿在这类场景下信任 `Number`。

#### 独立辅助函数 {#the-standalone-helpers}

该模块还导出了 31 个“字符串输入 / 字符串输出”的定精度数学函数。这里列出的是完整接口而非示例抽样，因为不完整的金额辅助函数清单只会诱使开发者手动再造第三十二个。每个函数都接受一个可选的末尾 `precision` 参数，默认值为 `DEFAULT_PRECISION`（12）。

| 算术运算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 两个操作数均为字符串 |
| `multiplyDecimal(a, multiplier: number)` | 按普通数字进行缩放 |
| `multiplyDecimals(a, b: string)` | 两个十进制字符串相乘 |
| `divideDecimal(a, divisor: number)` | 除以普通数字；除数为 0 时抛出异常 |
| `divideDecimals(a, b: string)` | 两个十进制字符串相除 |
| `sumDecimals(values: string[])` | 对数组求和 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**注意单复数命名配对。**`multiplyDecimal` 接受一个 `number`；`multiplyDecimals` 接受一个十进制 `string`。`divideDecimal` 与 `divideDecimals` 同理。两者仅差一个字母且第二个参数类型不同——编译器能捕获误用，但 `any` 无法捕获。

| 比较运算 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 舍入与格式化 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 按指定精度进行规范化 |
| `parseDecimal(v: string \| number)` | 在边界处可接受数字输入 |

| 加密货币单位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| 校验 | |
| --- | --- |
| `isValidDecimal(v)` | 仅校验格式 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | 返回 `{ valid, error? }`；`allowZero` 默认为 `true`，`allowNegative` 默认为 `false` |

**结果会按精度补零填充**，而不会截断尾随零：`percentOf('100', '2.5')` 的结果是 `'2.500000000000'`，而不是 `'2.5'`。请使用 `compareDecimals` 或 `isZero` 进行比较，切勿使用 `===` 直接与手写字面量对比。

单位转换函数是例外——它们按对应币种自身的精度返回结果，因此 `satoshisToBtc(100000000n)` 的结果是 `'1.00000000'`（8 位小数），而非 12 位。

在向最小原子单位转换的方向上特意返回 `bigint`：对于大额数量，聪（satoshi）和皮门罗（piconero）会超出 `Number.MAX_SAFE_INTEGER`，因此在这里使用 `number` 正是 `Decimal` 所要避免的那种精度丢失陷阱。

## 原生进程标识 {#native-process-identity}

仅限 Node 环境的 `@omnitron-dev/common/process-identity` 入口将主机启动标识与原生进程创建时间（birth）结合在一起。Omnitron 的所有权检查和 Lumen 的发布恢复均使用同一套实现。浏览器安全的根入口不会加载原生进程探测模块。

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

`readProcessLifetime(pid)` 在进程存活时返回包含不透明标识的 `alive`，在原生观测证明该 PID 不存在时返回 `dead`，而在两者都无法确认时返回 `unknown`。比较结果返回 `same`、`different` 或 `unknown`。切勿将 `unknown` 观测结果解读为允许接管另一个进程资源的许可。

Linux 使用内核启动 UUID 和进程启动时钟滴答（start ticks）。macOS 使用启动会话 UUID 和 UTC 原生进程创建时间。仅凭时间戳变化，传统的本地时间进程创建时间无法证明进程已被替换。这些探针目前尚不支持 Windows。请将策略、清理与生命周期决策保留在调用方中处理。

## 基础原语 {#primitives}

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

`arrify` 是你最常使用的一个——将“单个或多个”参数统一归并成一致的数组。

## 在技术栈中的应用 {#use-across-the-stack}

- Titan 的生命周期钩子使用 `delay` 实现优雅排空（graceful drain）。
- Netron 的中间件使用 `retry` 处理瞬态错误。
- Omnitron 的守护进程使用 `TimedMap` 作为令牌缓存。
- `titan-cache` 自带 LRU 实现，但使用 `TimedMap` 维护辅助结构。
- `titan-events` 使用 `defer` 实现请求/响应模式。

## 另请参阅 {#see-also}

- [eventemitter](./eventemitter.md) — 同系列工具，异步事件发射模式
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — 传输格式
