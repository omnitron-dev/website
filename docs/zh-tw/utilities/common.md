---
sidebar_position: 2
id: "zh-tw/utilities/common"
slug: "/zh-tw/docs/utilities/common"
title: "通用工具"
description: "型別述詞、Promise 輔助函式、物件工具與資料結構。"
locale: "zh-tw"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

精簡實用的 TypeScript 工具套件。提供具備正確型別限縮（narrowing）的型別述詞、Promise 生命週期輔助函式、符合直覺的物件工具，以及輕量高效能的資料結構。可於 Node.js 與 Bun 中運作。

已針對 `packages/common/src/` 進行驗證。

## 模組 {#modules}

| 模組 | 公開介面 |
| ------ | ------- |
| `predicates` | 50+ 個型別述詞（`isString`、`isPlainObject`、`isPromise` 等）與平台旗標 |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`callbackify` |
| `omit` | 深層 / 路徑式 / 述詞式屬性排除 |
| `entries` | 具型別的 `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) 無界限 FIFO 佇列 |
| `timed-map` | TTL Map（自動過期項目） |
| `p-limit` | Promise 並行數量限制器 |
| `decimal` | 無損十進位算術 |

## 型別述詞 {#type-predicates}

超過 50 個具備正確 `is X` 回傳型別的述詞，可自動進行型別限縮：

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
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — 由外部控制的 Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

當某個回呼函式需要決定另一個應用程式區塊正在等待的 Promise 狀態時，可使用 `defer<T>()`。該控制柄會立即提供 `promise`、`resolve` 與 `reject`。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

包裝一個 Promise；若未在期限內完成（settle），則會以 `Error('Timeout of 5000ms exceeded')` 拒絕（reject）。選項為 `{ unref?, signal? }` — `signal` 可讓外部程式碼提前中止（以 `Error('Timeout aborted')` 拒絕）。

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

支援指數退避（`backoffBase * backoffExponent^(attempt-1)`）、選用的單次嘗試 `timeout`，以及用於限制觸發重試錯誤類型的 `match`（字串、RegExp 或錯誤類別）。直接傳入數字即可設定 `max`，其餘選項則採用預設值。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

物件版的 `Promise.all` — 會保留原有的鍵值結構。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

共用同一個物件的呼叫會依到達順序執行；不同物件之間則保持獨立。即使前一個操作遭到拒絕，下一個操作仍會繼續執行。此函式用於在單一 JavaScript 執行時期內協調可變函式庫執行個體，例如 Lumen 與 Prism 共用 Mermaid 引擎時的協調機制。請勿在操作內部針對同一個物件再次 `await` 另一個獨佔呼叫：此佇列不具可重入性（reentrant）。它既不提供跨處理程序鎖定，也不提供交易回滾機制。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

在 Node 風格回呼與 Promise 之間進行雙向橋接。

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## 物件工具 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

述詞函式會接收 `(key, value, object)`。若要移除點號分隔路徑（dotted-path），必須傳入第三個參數旗標 `{ path: true }`；未指定該旗標時，字串會被視為精確的鍵名。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

選項為 `{ enumOnly = true, followProto = false, all = false }`。這些函式針對一般物件（自身或原型鏈上的字串鍵）運作 — 它們**不會**疊代 `Map`/`Set` 的項目。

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

底層採用單向鏈結串列實作 — 不會重新配置陣列記憶體。這是一個**無界限**佇列：沒有容量參數，也沒有自動淘汰機制；請在消費資料時透過 `shift()` 控制其大小。

### `TimedMap<K, V>` — 自動過期 Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

建構函式為 `new TimedMap(timeoutMs?, callback?)`；過期時會刪除該鍵（或若提供了 `callback(key)` 則執行該回呼）。每個項目都有各自的 `setTimeout` — 不存在共用的垃圾回收掃描，也沒有 `.dispose()` 方法。呼叫 `set()` 時可針對單一鍵傳入 `(callback, timeout)` 以覆寫預設行為。

### `pLimit(n)` — 並行數量限制器 {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — 無損十進位算術 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

請透過靜態方法 `Decimal.from(value, precision?)` / `Decimal.zero()` 建立執行個體（建構函式為私有）。方法包含：`add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較方法（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`，以及 `toString` / `toNumber` / `toBigInt`。

專為金額與貨幣運算設計。切勿在這些場景中依賴 `Number`。

#### 獨立輔助函式 {#the-standalone-helpers}

此模組亦匯出 31 個以字串輸入、字串輸出的固定精確度數學函式。這裡完整列出全部介面而非僅列舉範例，因為不完整的金額輔助函式清單往往會讓人忍不住自行手寫第 32 個函式。每個函式皆接受一個尾端的 `precision` 參數，預設為 `DEFAULT_PRECISION`（12）。

| 算術運算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 兩個運算元皆為字串 |
| `multiplyDecimal(a, multiplier: number)` | 以一般數值進行縮放 |
| `multiplyDecimals(a, b: string)` | 將兩個十進位字串相乘 |
| `divideDecimal(a, divisor: number)` | 除以一般數值；除以 0 時會拋出例外 |
| `divideDecimals(a, b: string)` | 將兩個十進位字串相除 |
| `sumDecimals(values: string[])` | 加總陣列中的數值 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**請注意單數與複數命名成對出現的差異。** `multiplyDecimal` 接受 `number`；`multiplyDecimals` 則接受十進位 `string`。`divideDecimal` / `divideDecimals` 亦同。僅差一個字母且第二個參數型別不同 — 編譯器能捕捉到誤用，但若使用 `any` 則無法檢查。

| 比較運算 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 四捨五入與格式化 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 正規化為指定精確度 |
| `parseDecimal(v: string \| number)` | 可於邊界處接受數值型別 |

| 加密貨幣單位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| 驗證 | |
| --- | --- |
| `isValidDecimal(v)` | 僅驗證格式 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | 回傳 `{ valid, error? }`；`allowZero` 預設為 true，`allowNegative` 預設為 false |

**結果會依精確度補零對齊**，而非移除尾端零：`percentOf('100', '2.5')` 會回傳 `'2.500000000000'`，而非 `'2.5'`。請務必使用 `compareDecimals` 或 `isZero` 進行比較，切勿使用 `===` 與手寫字面值直接比對。

單位轉換函式則是例外 — 它們會以該幣種自身的精確度回傳結果，因此 `satoshisToBtc(100000000n)` 會是 `'1.00000000'`（8 位小數），而非 12 位。

在轉為最小單位（atomic）的方向上刻意回傳 `bigint`：大額的聰（satoshi）與皮門羅（piconero）會超過 `Number.MAX_SAFE_INTEGER`，因此在此使用 `number` 同樣會掉入 `Decimal` 正是為了避免的精確度遺失陷阱。

## 原生處理程序識別 {#native-process-identity}

僅限 Node 環境的 `@omnitron-dev/common/process-identity` 進入點結合了主機開機識別與原生處理程序啟動時間（process birth）。Omnitron 擁有權檢查與 Lumen 發佈復原機制皆使用相同的實作。適用於瀏覽器的根進入點不會載入原生處理程序探測器。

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

`readProcessLifetime(pid)` 會在觀察到程序存在時回傳帶有不透明識別碼的 `alive`，在原生觀察證明該 PID 不存在時回傳 `dead`，或在無法確定兩者之一時回傳 `unknown`。比對結果會回傳 `same`、`different` 或 `unknown`。切勿將 `unknown` 的觀察結果解讀為可接管其他處理程序資源的許可。

Linux 使用核心開機 UUID 與處理程序啟動 ticks。macOS 使用開機工作階段 UUID 與 UTC 原生處理程序啟動時間。舊式的本地時間啟動戳記無法僅憑時間戳記變更就證明處理程序已被替換。這些探測器目前尚未支援 Windows。請將策略、清理與生命週期決策保留給呼叫端處理。

## 基礎函式 {#primitives}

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

`arrify` 是您最常使用的函式 — 將「單一值或多個值」的參數統一合併為一致的陣列。

## 跨技術堆疊的應用 {#use-across-the-stack}

- Titan 的生命週期勾點使用 `delay` 實作優雅排空（graceful drain）。
- Netron 的中介軟體使用 `retry` 處理暫時性錯誤。
- Omnitron 的背景常駐程式使用 `TimedMap` 實作權杖快取。
- `titan-cache` 內建自身的 LRU，但使用 `TimedMap` 處理輔助資料結構。
- `titan-events` 使用 `defer` 實作請求/回應模式。

## 延伸閱讀 {#see-also}

- [eventemitter](./eventemitter.md) — 同系列工具，非同步事件發射模式
- [cuid](./cuid.md) — ID 產生器
- [msgpack](./msgpack.md) — 傳輸格式（wire format）
