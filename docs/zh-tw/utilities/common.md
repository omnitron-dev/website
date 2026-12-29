---
sidebar_position: 2
id: "zh-tw/utilities/common"
slug: "/zh-tw/docs/utilities/common"
title: "通用工具"
description: "型別謂詞、Promise 輔助函式、物件工具與資料結構。"
locale: "zh-tw"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

精簡專注的 TypeScript 工具程式庫。提供執行時期型別謂詞、Promise 生命週期輔助函式、有界錯誤格式化、符合人體工學的物件工具，以及小巧高效能的資料結構。支援 Node.js、Bun 與 Deno。

已針對 `packages/common/src/` 進行驗證。

## 模組 {#modules}

| 模組 | 功能介面 |
| ---- | -------- |
| `predicates` | 50+ 個執行時期型別謂詞（`isString`、`isPlainObject`、`isPromise` 等）與平台旗標 |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`：`maxDepth = 5`、`maxErrors = 10`）— 含 `AggregateError` 原因的有界錯誤格式化（若需憑證遮罩請使用 `@omnitron-dev/titan/diagnostics`） |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | 深層 / 路徑式 / 謂詞式屬性排除 |
| `entries` | 具型別的 `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) 無界 FIFO 佇列 |
| `timed-map` | TTL Map（自動過期項目） |
| `p-limit` | Promise 並行數限制器（`pLimit`、`limitFunction`） |
| `decimal` | 無損十進位算術 |

## 型別謂詞 {#type-predicates}

50+ 個回傳 `boolean` 的執行時期謂詞輔助函式（注意：在 `v0.4.43` 中僅 `isBigInt`、`isAsyncGenerator` 與 `Array.isArray` 宣告了 TypeScript 的 `is X` 型別守衛限縮；其餘謂詞皆回傳單純的 `boolean`）：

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

以及平台旗標（於匯入時設定一次）：

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise 輔助函式 {#promise-helpers}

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

當某個回呼函式需要結算應用程式另一處正在等待的 Promise 時，可使用 `defer<T>()`。該控制柄會立即提供 `promise`、`resolve` 與 `reject`。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

包裝一個 Promise；若未能在時限內結算，則以 `Error('Timeout of 5000ms exceeded')` 拒絕。選項為 `{ unref?, signal? }` — `signal` 允許外部程式碼提前中止（以 `Error('Timeout aborted')` 拒絕）。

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

指數退避（`backoffBase * backoffExponent^(attempt-1)`）、可選的單次嘗試 `timeout`，以及用於限制觸發重試之錯誤類型的 `match`（支援字串、RegExp 或錯誤類別）。若僅傳入單一數字，則代表設定 `max`，其餘選項採用預設值。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

適用於物件的 `Promise.all` — 保留鍵值對的鍵名。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

共用同一個物件的呼叫會依到達順序執行；不同物件之間則維持獨立。即使前一個操作遭到拒絕，下一個操作仍會繼續執行。這用於在單一 JavaScript 執行時期內協調可變的程式庫實例，例如 Lumen 與 Prism 共用 Mermaid 引擎時的做法。請勿在操作內部 await 同一個物件的另一個獨佔呼叫：該佇列不具可重入性。它也不提供跨程序鎖定或交易回滾功能。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

橋接 Node 風格回呼函式 ↔ Promise。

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

## 物件工具 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

謂詞函式會接收 `(key, value, object)`。若要以點分隔路徑移除屬性，必須傳入第三個參數旗標 `{ path: true }`；未設定時，字串會被視為精確的鍵名。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

選項為 `{ enumOnly = true, followProto = false, all = false }`。這些函式作用於一般物件（自身或原型上的字串鍵）— 它們**不會**疊代 `Map`/`Set` 的項目。

## 資料結構 {#data-structures}

### `ListBuffer<T>` — O(1) FIFO 佇列 {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

底層採用單向鏈結串列實作，無需重新配置陣列記憶體。這是一個**無界**佇列：沒有容量參數，也不會自動淘汰項目；請在消費時透過 `shift()` 自行控制大小。

### `TimedMap<K, V>` — 自動過期 Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

建構函式為 `new TimedMap(timeoutMs = 1000, callback?)`；預設情況下，項目過期時會自動刪除該鍵 — 請注意，若提供自訂的 `callback(key)`，將會**取代**預設的刪除行為（若仍需移除該項目，請在回呼函式中自行呼叫 `map.delete(key)`）。同時提供 `has`、`delete`、`clear`、`size`、`forEach`、`entries` 與 `values`。每個項目各自擁有獨立的 `setTimeout` — 沒有共用的垃圾回收掃描機制，也沒有 `.dispose()` 方法。呼叫 `set()` 時可傳入針對單一鍵的 `(callback, timeout)` 以覆寫預設值。

### `pLimit(n)` / `limitFunction(fn, opts)` — 並行數限制器 {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

回傳的 `PLimitFunction` 亦提供 `activeCount`、`pendingCount`、`concurrency`、`clearQueue()` 與 `map(items, fn)`。`limitFunction(fn, { concurrency })` 則可直接包裝單一非同步函式。

### `Decimal` — 無損十進位算術 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

透過靜態方法 `Decimal.from(value, precision?)` / `Decimal.zero()` 建立實例（建構函式為私有）。提供的方法包含：`add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較方法（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`，以及 `toString` / `toNumber` / `toBigInt`。

適用於金額與貨幣計算。切勿在此類場景中信任 `Number`。

#### 獨立輔助函式 {#the-standalone-helpers}

此模組亦匯出了 33 個以字串輸入並以字串輸出的定點精度數學函式。此處完整列出整個介面而非僅提供範例，因為不完整的金額輔助函式清單往往會誘使人手寫第三十二個函式。每個函式皆接受一個可選的結尾 `precision` 參數，預設為 `DEFAULT_PRECISION`（12）。

| 算術運算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 兩個運算元皆為字串 |
| `multiplyDecimal(a, multiplier: number)` | 以一般數字進行縮放 |
| `multiplyDecimals(a, b: string)` | 將兩個十進位字串相乘 |
| `divideDecimal(a, divisor: number)` | 以一般數字相除；除以 0 時拋出例外 |
| `divideDecimals(a, b: string)` | 將兩個十進位字串相除 |
| `sumDecimals(values: string[])` | 加總陣列中的數值 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**請留意單複數成對函式的差異。** `multiplyDecimal` 接受 `number`；`multiplyDecimals` 則接受十進位 `string`。`divideDecimal` / `divideDecimals` 亦同。僅差一個字母且第二個參數型別不同 — 編譯器能夠捕捉到誤用的情況，但 `any` 型別則無法。

| 比較運算 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 四捨五入與格式化 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 正規化為指定精度 |
| `parseDecimal(v: string \| number)` | 於邊界處接受數字輸入 |

| 加密貨幣單位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → 字串 | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → 字串 | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 驗證 | |
| --- | --- |
| `isValidDecimal(v)` | 僅驗證格式 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | 回傳 `{ valid, error? }`；`allowZero` 預設為 true，`allowNegative` 預設為 false |

**結果會依精度補齊位數**，不會移除尾隨零：`percentOf('100', '2.5')` 的結果為 `'2.500000000000'`，而非 `'2.5'`。請使用 `compareDecimals` 或 `isZero` 進行比較，切勿使用 `===` 與手寫的字面值比對。

單位轉換函式是例外 — 它們會以各自幣別本身的精度回傳結果，因此 `satoshisToBtc(100000000n)` 的結果為 `'1.00000000'`（8 位小數），而非 12 位。

在轉換為最小原子單位的方向上刻意回傳 `bigint`：大額的 satoshis 與 piconeros 會超過 `Number.MAX_SAFE_INTEGER`，因此在此使用 `number` 同樣會落入 `Decimal` 原本正是為了避免的精度遺失陷阱。

## 原生程序識別 {#native-process-identity}

僅限 Node.js 的 `@omnitron-dev/common/process-identity` 進入點結合了主機開機識別碼與原生程序建立時間。Omnitron 擁有權檢查與 Lumen 發布恢復皆採用這套相同的實作。瀏覽器安全的根目錄進入點則不會載入原生程序探測器。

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

`readProcessLifetime(pid)` 在確認程序存活時會回傳 `alive` 與不透明識別碼、當原生觀測證明該 PID 不存在時回傳 `dead`，或在無法確定任一狀態時回傳 `unknown`。比對函式則回傳 `same`、`different` 或 `unknown`。切勿將 `unknown` 觀測結果視為可接管其他程序資源的許可。

Linux 使用核心開機 UUID 與程序啟動 ticks。macOS 使用開機工作階段 UUID 與 UTC 原生程序建立時間。舊版（legacy）本地時間的建立時間無法單憑變更的時間戳記證明程序已被替換。這些探測器目前尚未支援 Windows。同一子路徑亦匯出主機開機與 macOS 輔助函式：`readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity` 與 `formatDarwinProcessLifetime`。請將策略、清理與生命週期決策保留於呼叫端處理。

## 基礎原語 {#primitives}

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

`arrify` 是最常用的函式 — 用於將「單一項目或多個項目」的引數統一合併為一致的陣列。

## 在整體技術堆疊中的應用 {#use-across-the-stack}

- Titan 的生命週期掛鉤使用 `delay` 進行優雅排空。
- Netron 的中介軟體使用 `retry` 處理暫時性錯誤。
- Omnitron 的背景常駐程式使用 `TimedMap` 作為權杖快取。
- `titan-cache` 內建自身的 LRU 快取，但使用 `TimedMap` 作為輔助結構。
- `titan-events` 使用 `defer` 實作請求/回應模式。

## 延伸閱讀 {#see-also}

- [eventemitter](./eventemitter.md) — 姊妹工具套件、非同步發送模式
- [cuid](./cuid.md) — ID 產生器
- [msgpack](./msgpack.md) — 傳輸格式
