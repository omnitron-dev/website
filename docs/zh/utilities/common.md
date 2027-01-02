---
sidebar_position: 2
id: "zh/utilities/common"
slug: "/zh/docs/utilities/common"
title: "通用工具"
description: "类型谓词、Promise 辅助函数、对象工具与数据结构。"
locale: "zh"
canonicalId: "utilities/common"
canonicalSha256: "94eb8cfbb20ba4de"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

一个专注的 TypeScript 工具库，提供运行时类型谓词、Promise 生命周期辅助函数、有界错误格式化、符合人体工程学的对象工具以及轻量级高性能数据结构。支持在 Node.js、Bun 和 Deno 中运行。

已对照 `packages/common/src/` 验证。

## 模块 {#modules}

| 模块 | 功能概览 |
| ------ | ------- |
| `predicates` | 50 多个运行时类型谓词（`isString`、`isPlainObject`、`isPromise` 等）+ 平台标识 |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`：`maxDepth = 5`，`maxErrors = 10`）— 包含 `AggregateError` cause 的有界错误格式化（如需凭据脱敏，请使用 `@omnitron-dev/titan/diagnostics`） |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | 深度 / 基于路径 / 基于谓词的属性剔除 |
| `entries` | 带类型的 `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) 无界 FIFO 队列 |
| `timed-map` | TTL Map（自动过期的条目） |
| `p-limit` | Promise 并发限制器（`pLimit`、`limitFunction`） |
| `decimal` | 无损十进制算术 |

## 类型谓词 {#type-predicates}

50 多个返回 `boolean` 的运行时谓词辅助函数（注意：在 `v0.4.51` 中，只有 `isBigInt`、`isAsyncGenerator` 和 `Array.isArray` 声明了 TypeScript 的 `is X` 类型守卫收窄；其余谓词仅返回普通的 `boolean`）：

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

以及平台标识（在导入时设置一次）：

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise 辅助函数 {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

在 TypeScript 中，不传入 `value` 调用 `delay(ms)` 会兑现为 `Promise<T | undefined>`；传入显式的 `value` 则会选择严格的 `Promise<T>` 重载。

### `defer()` — 外部控制的 Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

当应用程序中的某个回调需要去敲定（settle）另一处正在等待的 Promise 时，可使用 `defer<T>()`。返回的句柄会立即提供 `promise`、`resolve` 和 `reject`。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

包装一个 Promise；如果未能在规定时间内敲定，则以 `Error('Timeout of 5000ms exceeded')` 拒绝。选项为 `{ unref?, signal? }` — `signal` 允许外部代码提前中止（会以 `Error('Timeout aborted')` 拒绝）。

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

支持指数退避（`backoffBase * backoffExponent^(attempt-1)`）、可选的单次尝试 `timeout`，以及用于限定哪些错误触发重试的 `match`（支持字符串、正则表达式或错误类）。直接传入纯数字可设置 `max`，其余参数使用默认值。在某次尝试成功时，`report` 会在重试的 `try` 块之外运行，因此提交后若观察器抛出异常，会直接透传给调用方，而不会重放已完成的回调。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

对象版的 `Promise.all` — 保留对象键名。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

共享同一对象的调用会按到达顺序依次执行；不同对象之间保持独立。即使前一个操作被拒绝，下一个操作仍会继续执行。这用于在单个 JavaScript 运行时内协调可变的库实例，正如 Lumen 和 Prism 对共享 Mermaid 引擎所做的那样。切勿在某个对象的操作内部等待针对同一对象的另一个独占调用：该队列不可重入。它既不提供跨进程锁，也不提供事务回滚。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

在 Node 风格回调与 Promise 之间进行双向桥接。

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

## 对象工具 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

谓词接收 `(key, value, object)` 作为参数。基于点分路径（dotted-path）的移除需要在第三个参数中设置标志 `{ path: true }`；如果不设置，字符串将被视为精确的键名。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

选项为 `{ enumOnly = true, followProto = false, all = false }`。这些函数作用于普通对象（自有/原型字符串键）— 它们**不会**迭代 `Map`/`Set` 的条目。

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

底层基于单向链表实现 — 无需数组重新分配内存。它是一个**无界**队列：没有容量参数，也没有自动淘汰机制；请在消费时通过 `shift()` 来控制队列大小。

### `TimedMap<K, V>` — 自动过期映射 {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

构造函数为 `new TimedMap(timeoutMs = 1000, callback?)`；默认情况下会在过期时删除对应的键 — 注意，提供自定义的 `callback(key)` 会**替代**默认的删除行为（如果你仍希望移除该键，请在回调内部调用 `map.delete(key)`）。此外还暴露了 `has`、`delete`、`clear`、`size`、`forEach`、`entries` 和 `values`。每个条目都有各自独立的 `setTimeout` — 没有共享的 GC 扫描，也没有 `.dispose()` 方法。向 `set()` 传入单键级别的 `(callback, timeout)` 可覆盖默认配置。

### `pLimit(n)` / `limitFunction(fn, opts)` — 并发限制器 {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

返回的 `PLimitFunction` 还暴露了 `activeCount`、`pendingCount`、`concurrency`、`clearQueue()` 和 `map(items, fn)`。`limitFunction(fn, { concurrency })` 可直接包装单个异步函数。

### `Decimal` — 无损十进制算术 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

通过静态方法 `Decimal.from(value, precision?)` / `Decimal.zero()` 进行构造（构造函数为私有）。提供的方法包括：`add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比较方法（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)` 以及 `toString` / `toNumber` / `toBigInt`。

专用于资金与货币计算。切勿在此类场景下信任原生的 `Number`。

#### 独立辅助函数 {#the-standalone-helpers}

该模块还导出了 33 个“字符串输入 / 字符串输出”的定精度数学函数。这里列出的是完整接口而非抽样示例，因为不完整的金额辅助函数清单往往会诱使人自己手写第 32 个。每个函数都接受一个可选的末尾参数 `precision`，默认值为 `DEFAULT_PRECISION`（12）。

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

**注意单复数命名配对。** `multiplyDecimal` 接受一个 `number`；`multiplyDecimals` 接受一个十进制 `string`。`divideDecimal` / `divideDecimals` 同理。仅一字母之差且第二个参数类型不同 — 编译器能捕获参数传错的情况，但 `any` 类型则不能。

| 比较运算 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 舍入与格式化 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 规范化到指定精度 |
| `parseDecimal(v: string \| number)` | 在边界处接受数字类型 |

| 加密货币单位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 校验 | |
| --- | --- |
| `isValidDecimal(v)` | 仅校验格式 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | 返回 `{ valid, error? }`；`allowZero` 默认为 true，`allowNegative` 默认为 false |

**结果会按精度补零填充**，而不会裁剪末尾零：`percentOf('100', '2.5')` 的结果是 `'2.500000000000'`，而不是 `'2.5'`。请使用 `compareDecimals` 或 `isZero` 进行比较，切勿直接使用 `===` 与手写的字面量比对。

单位换算函数属于例外 — 它们会按对应币种自身的精度返回结果，因此 `satoshisToBtc(100000000n)` 的结果是 `'1.00000000'`（8 位小数），而不是 12 位。

在换算为原子单位的方向上，它们有意返回 `bigint`：对于大额数量，satoshi 和 piconero 会超出 `Number.MAX_SAFE_INTEGER`，因此在此处使用 `number` 会掉入 `Decimal` 正是为了避免的精度丢失陷阱。

## 原生进程标识 {#native-process-identity}

仅限 Node 环境的 `@omnitron-dev/common/process-identity` 入口将主机启动标识与原生进程创建时间结合在一起。Omnitron 所有权检查和 Lumen 发布恢复均使用同一实现。浏览器安全的根入口不会加载原生进程探测功能。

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

`readProcessLifetime(pid)` 会在进程存活时返回 `alive` 及一个不透明标识，在原生观测证明该 PID 不存在时返回 `dead`，在两者皆无法确定时返回 `unknown`。比对操作返回 `same`、`different` 或 `unknown`。切勿将未知的观测结果解读为可以接管其他进程资源的许可。

Linux 使用内核启动 UUID 和进程启动时钟滴答数（ticks）。macOS 使用启动会话 UUID 和 UTC 原生进程创建时间。仅凭变化的时间戳，旧版基于本地时间的进程创建时间无法证明进程已被替换。这些探测机制目前尚不支持 Windows。同一子路径还导出了主机启动与 macOS 辅助函数：`readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity` 和 `formatDarwinProcessLifetime`。策略、清理与生命周期决策应保留在调用方处理。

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

`arrify` 是你最常使用到的函数 — 它将“单个或多个”参数统一归并为一个数组。

## 在技术栈中的应用 {#use-across-the-stack}

- **Titan Netron** 使用 `TimedMap`（令牌和策略缓存）、`describeError` 和 `isAsyncGenerator`。
- **`@omnitron-dev/msgpack`** 使用 `isBuffer` 和 `isPlainObject`。
- **`@omnitron-dev/eventemitter`**、**`@omnitron-dev/lumen`** 和 **Omnitron** 使用 `pLimit` 实现有界并发。
- **`@omnitron-dev/lumen-ast`**、**`@omnitron-dev/prism`** 和 **Omnitron** 使用 `runExclusive` 实现串行化的异步临界区。
- **`@omnitron-dev/titan-notifications`** 使用 `defer` 和 `delay`。
- **Omnitron** 使用 `@omnitron-dev/common/process-identity` 进行操作系统级别的进程标识检查。

## 另请参阅 {#see-also}

- [eventemitter](./eventemitter.md) — 姊妹工具库，异步事件发射模式
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — 线格式（wire format）
