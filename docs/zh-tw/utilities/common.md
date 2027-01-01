---
sidebar_position: 2
id: "zh-tw/utilities/common"
slug: "/zh-tw/docs/utilities/common"
title: "通用工具 (common)"
description: "型別述詞、Promise 輔助函式、物件工具與資料結構。"
locale: "zh-tw"
canonicalId: "utilities/common"
canonicalSha256: "eb8905af6dc7fc37"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

一個精煉的 TypeScript 工具函式庫。提供執行時期型別述詞、Promise 生命週期輔助函式、有界錯誤格式化、直覺好用的物件工具，以及精巧的高效能資料結構。可於 Node.js、Bun 與 Deno 中運作。

已針對 `packages/common/src/` 進行驗證。

## 模組 {#modules}

| 模組 | 公開介面 |
| ------ | ------- |
| `predicates` | 超過 50 個執行時期型別述詞（`isString`、`isPlainObject`、`isPromise` 等）與平台旗標 |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`：`maxDepth = 5`、`maxErrors = 10`）— 包含 `AggregateError` 原因的有界錯誤格式化（若需憑證遮罩，請使用 `@omnitron-dev/titan/diagnostics`） |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | 深層 / 路徑式 / 述詞式屬性排除 |
| `entries` | 具型別的 `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) 無界先進先出（FIFO）佇列 |
| `timed-map` | TTL Map（自動過期項目） |
| `p-limit` | Promise 並行限制器（`pLimit`、`limitFunction`） |
| `decimal` | 無損十進位算術 |

## 型別述詞 {#type-predicates}

超過 50 個回傳 `boolean` 的執行時期述詞輔助函式（請注意：在 `v0.4.45` 中，僅 `isBigInt`、`isAsyncGenerator` 與 `Array.isArray` 宣告了 TypeScript 的 `is X` 型別守衛限縮；其餘述詞皆回傳單純的 `boolean`）：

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

另有平台旗標（於匯入時設定一次）：

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise 輔助函式 {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

在 TypeScript 中，不傳入 `value` 呼叫 `delay(ms)` 會解析為 `Promise<T | undefined>`；傳入明確的 `value` 則會選用嚴格的 `Promise<T>` 多載。

### `defer()` — 外部控制的 Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

當應用程式中的某個回呼需要決定另一個部分正在等待的 Promise 結果時，可使用 `defer<T>()`。該控制代碼會立即提供 `promise`、`resolve` 與 `reject`。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

包裝一個 Promise；若未能在時間內完成，將以 `Error('Timeout of 5000ms exceeded')` 拒絕。選項為 `{ unref?, signal? }` —— `signal` 可讓外部程式碼提前中止（並以 `Error('Timeout aborted')` 拒絕）。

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

指數退避（`backoffBase * backoffExponent^(attempt-1)`）、可選的單次嘗試 `timeout`，以及用於限制哪些錯誤會觸發重試的 `match`（字串、RegExp 或錯誤類別）。傳入單純的數字即可設定 `max`，其餘使用預設值。在嘗試成功時，`report` 會在重試 `try` 區塊之外執行，因此若觀察者在提交後擲出錯誤，會直接回傳給呼叫端而不會重播已完成的回呼。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

物件版的 `Promise.all` — 會保留鍵值。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

共用同一個物件的呼叫會依到達順序執行；不同物件之間則保持獨立。即使前一個操作遭到拒絕，下一個操作仍會繼續執行。這用於協調單一 JavaScript 執行時期內的可變函式庫執行個體，正如 Lumen 與 Prism 共用 Mermaid 引擎時的做法。請勿在操作內部等待針對同一物件的另一個獨佔呼叫：此佇列不具備可重入性。它既不提供跨程序鎖定，也不提供交易復原。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

在 Node 風格回呼與 Promise 之間進行橋接轉換。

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

述詞會接收 `(key, value, object)`。若要進行點分路徑（dotted-path）移除，必須傳入第三個參數旗標 `{ path: true }`；若未傳入，字串將被視為確切的鍵名。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

選項為 `{ enumOnly = true, followProto = false, all = false }`。這些函式僅針對一般物件（自有／原型字串鍵）運作 — 它們**不會**疊代 `Map` / `Set` 的項目。

## 資料結構 {#data-structures}

### `ListBuffer<T>` — O(1) 先進先出佇列 {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

以單向鏈結串列實作 — 不會發生陣列重新配置。這是一個**無界**佇列：沒有容量參數，也沒有自動逐出機制；請在消費時透過 `shift()` 控制大小。

### `TimedMap<K, V>` — 自動過期 Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

建構函式為 `new TimedMap(timeoutMs = 1000, callback?)`；預設會在過期時刪除該鍵 — 請注意，若提供自訂的 `callback(key)`，將會**取代**預設的刪除行為（若仍需移除，請在回呼內呼叫 `map.delete(key)`）。同時公開了 `has`、`delete`、`clear`、`size`、`forEach`、`entries` 與 `values`。每個項目各自擁有獨立的 `setTimeout` — 沒有共用的垃圾回收掃描，也沒有 `.dispose()`。可在 `set()` 中傳入單鍵專屬的 `(callback, timeout)` 來覆寫預設值。

### `pLimit(n)` / `limitFunction(fn, opts)` — 並行限制器 {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

回傳的 `PLimitFunction` 亦公開 `activeCount`、`pendingCount`、`concurrency`、`clearQueue()` 與 `map(items, fn)`。`limitFunction(fn, { concurrency })` 則直接包裝單一非同步函式。

### `Decimal` — 無損十進位算術 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

透過靜態方法 `Decimal.from(value, precision?)` / `Decimal.zero()` 建構（建構函式為私有）。方法包含：`add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較方法（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`，以及 `toString` / `toNumber` / `toBigInt`。

專為金額／貨幣運算設計。切勿將這類數值交給 `Number` 處理。

#### 獨立輔助函式 {#the-standalone-helpers}

此模組同時匯出 33 個以字串輸入、字串輸出的固定精度數學函式。此處完整列出所有函式而非僅作抽樣，因為不完整的金額輔助函式清單往往會誘使人手寫出第 32 個不安全的版本。每個函式皆可接受一個尾隨的 `precision` 參數，預設為 `DEFAULT_PRECISION`（12）。

| 算術運算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 兩個運算元皆為字串 |
| `multiplyDecimal(a, multiplier: number)` | 乘以一般數字進行縮放 |
| `multiplyDecimals(a, b: string)` | 將兩個十進位字串相乘 |
| `divideDecimal(a, divisor: number)` | 除以一般數字；為 0 時擲出錯誤 |
| `divideDecimals(a, b: string)` | 將兩個十進位字串相除 |
| `sumDecimals(values: string[])` | 加總陣列中的數值 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**請留意單數／複數成對函式的差異。**`multiplyDecimal` 接受 `number`；`multiplyDecimals` 則接受十進位 `string`。`divideDecimal` 與 `divideDecimals` 亦同。僅差一個字母，第二個參數型別卻截然不同 —— 編譯器能捕捉到誤用，但 `any` 型別則無法。

| 比較運算 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 捨入與格式化 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 正規化至指定精度 |
| `parseDecimal(v: string \| number)` | 於邊界處接受數字輸入 |

| 加密貨幣單位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → 字串 | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → 字串 | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 驗證 | |
| --- | --- |
| `isValidDecimal(v)` | 僅檢查格式 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | 回傳 `{ valid, error? }`；`allowZero` 預設為 true，`allowNegative` 預設為 false |

**結果會補零至指定精度**，而不會進行修剪：`percentOf('100', '2.5')` 的結果為 `'2.500000000000'`，而非 `'2.5'`。請使用 `compareDecimals` 或 `isZero` 進行比較，切勿使用 `===` 與手寫的字面值比對。

單位轉換函式為例外 —— 它們會依各自幣別本身的精度回傳，因此 `satoshisToBtc(100000000n)` 的結果為 `'1.00000000'`（8 位小數），而非 12 位。

在轉換至最小單位（atomic）方向時特意回傳 `bigint`：對大額資金而言，satoshi 與 piconero 的數值會超過 `Number.MAX_SAFE_INTEGER`，因此在此處使用 `number` 正會掉入 `Decimal` 所致力避免的精度遺失陷阱。

## 原生程序識別 {#native-process-identity}

僅限 Node 環境的 `@omnitron-dev/common/process-identity` 進入點結合了主機開機識別與原生程序建立時間。Omnitron 所有權檢查與 Lumen 發佈復原皆使用相同的實作。適用於瀏覽器的根進入點不會載入原生程序探針。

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

`readProcessLifetime(pid)` 會回傳帶有不透明識別碼的 `alive`、當原生觀測證明該 PID 不存在時回傳 `dead`，或在兩者皆無法確定時回傳 `unknown`。比較結果會回傳 `same`、`different` 或 `unknown`。切勿將 `unknown` 的觀測結果解讀為取得其他程序資源的許可。

Linux 使用核心開機 UUID 與程序啟動 ticks。macOS 使用開機工作階段 UUID 與 UTC 原生程序建立時間。舊式的本地時間建立紀錄無法單憑時間戳記變更來證明程序已被替換。這些探針目前尚未支援 Windows。同一子路徑亦匯出了主機開機與 macOS 輔助函式：`readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity` 以及 `formatDarwinProcessLifetime`。策略、清理與生命週期決策應保留在呼叫端處理。

## 基本函式 {#primitives}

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

`arrify` 是您最常使用的函式 —— 將「單一或多個」參數統一收斂為一致的陣列。

## 技術堆疊中的使用情境 {#use-across-the-stack}

- Titan 的生命週期掛勾使用 `delay` 進行優雅排空（graceful drain）。
- Netron 的中介軟體使用 `retry` 處理暫時性錯誤。
- Omnitron 的背景服務使用 `TimedMap` 作為權杖快取。
- `titan-cache` 內建自己的 LRU，但使用 `TimedMap` 處理輔助結構。
- `titan-events` 使用 `defer` 實作請求／回應模式。

## 延伸閱讀 {#see-also}

- [eventemitter](./eventemitter.md) — 兄弟工具套件，提供非同步事件發送模式
- [cuid](./cuid.md) — ID 產生
- [msgpack](./msgpack.md) — 傳輸格式
