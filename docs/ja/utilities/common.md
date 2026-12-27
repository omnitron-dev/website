---
sidebar_position: 2
id: "ja/utilities/common"
slug: "/ja/docs/utilities/common"
title: "共通ユーティリティ"
description: "型述語、Promise ヘルパー、オブジェクト操作ツール、データ構造を提供するユーティリティライブラリです。"
locale: "ja"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

目的を絞った TypeScript ユーティリティライブラリです。適切な型絞り込みを行う型述語、Promise ライフサイクルヘルパー、扱いやすいオブジェクト操作ツール、小型で高性能なデータ構造を提供します。Node.js および Bun で動作します。

`packages/common/src/` に対して検証済みです。

## モジュール {#modules}

| モジュール | 公開 API |
| ------ | ------- |
| `predicates` | 50 以上の型述語（`isString`、`isPlainObject`、`isPromise` など）+ プラットフォームフラグ |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`callbackify` |
| `omit` | ディープ / パスベース / 述語ベースのプロパティ除外 |
| `entries` | 型付き `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) の無制限 FIFO キュー |
| `timed-map` | TTL マップ（自動期限切れエントリ） |
| `p-limit` | Promise 同時実行数リミッター |
| `decimal` | 誤差のない十進数演算 |

## 型述語 {#type-predicates}

適切な `is X` 戻り値型で型を絞り込む 50 以上の型述語を提供します。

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

さらに、インポート時に一度だけ設定されるプラットフォームフラグもあります。

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise ヘルパー {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — 外部から制御可能な Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

あるコールバックで解決または拒否した Promise をアプリケーションの別の箇所で待機する場合に、`defer<T>()` を使用します。返されるハンドルには `promise`、`resolve`、`reject` が即座に用意されています。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Promise をラップし、時間内に完了しない場合は `Error('Timeout of 5000ms exceeded')` で拒否（reject）します。オプションは `{ unref?, signal? }` で、`signal` を使うと外部コードから早期に中断できます（その場合は `Error('Timeout aborted')` で拒否されます）。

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

指数バックオフ（`backoffBase * backoffExponent^(attempt-1)`）、試行ごとの任意の `timeout`、およびリトライ対象とするエラーを制限する `match`（文字列、正規表現、またはエラークラス）をサポートしています。数値のみを渡すと、残りをデフォルト値のまま `max` を設定できます。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

オブジェクト版の `Promise.all` であり、キーを保持します。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

同じオブジェクトを共有する呼び出しは到着順に実行され、異なるオブジェクト同士は独立して動作します。前の操作が拒否（reject）された場合でも、次の操作は実行されます。これは、Lumen と Prism が共有の Mermaid エンジンを扱う際などに、単一の JavaScript ランタイム内でミュータブルなライブラリインスタンスを調整するために使用されます。同じオブジェクトに対する別の排他呼び出しを、その操作の内部から `await` しないでください。このキューは再入可能（reentrant）ではありません。また、プロセス間ロックやトランザクションのロールバック機能は提供しません。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node スタイルのコールバックと Promise を相互に変換します。

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## オブジェクト操作ツール {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

述語関数は `(key, value, object)` を受け取ります。ドット区切りのパスによる削除には第 3 引数のフラグ `{ path: true }` が必要です。これがない場合、文字列は完全一致のキー名として扱われます。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

オプションは `{ enumOnly = true, followProto = false, all = false }` です。これらはプレーンオブジェクト（独自またはプロトタイプの文字列キー）に対して動作し、`Map` や `Set` のエントリは反復処理**しません**。

## データ構造 {#data-structures}

### `ListBuffer<T>` — O(1) の FIFO キュー {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

片方向連結リストを基盤としており、配列の再割り当てが発生しません。これは**無制限**のキューであり、容量の引数も自動削除もありません。消費時に `shift()` を呼び出してサイズを管理してください。

### `TimedMap<K, V>` — 自動期限切れマップ {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

コンストラクタは `new TimedMap(timeoutMs?, callback?)` です。期限切れになるとキーが削除されます（`callback(key)` が指定されている場合はそれが実行されます）。各エントリが独自の `setTimeout` を保持しており、共有の GC スイープや `.dispose()` はありません。デフォルト設定を上書きするには、`set()` にキー単位の `(callback, timeout)` を渡してください。

### `pLimit(n)` — 同時実行数リミッター {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — 誤差のない十進数演算 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

静的な `Decimal.from(value, precision?)` または `Decimal.zero()` を通じてインスタンス化します（コンストラクタはプライベートです）。メソッドには `add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較メソッド（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`、および `toString` / `toNumber` / `toBigInt` があります。

金額や通貨の計算に使用します。これらに `Number` を信頼して使ってはいけません。

#### スタンドアロンヘルパー {#the-standalone-helpers}

このモジュールは、固定精度の演算を行うための、文字列入力・文字列出力の関数を 31 個エクスポートしています。金額ヘルパーの一覧が不完全だと 32 番目を自前で書いてしまいがちになるため、抜粋ではなく全公開 API をここに記載します。すべての関数は末尾に `DEFAULT_PRECISION`（12）をデフォルトとする `precision` 引数を取ります。

| 算術演算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 両方のオペランドが文字列 |
| `multiplyDecimal(a, multiplier: number)` | 通常の数値でスケーリング |
| `multiplyDecimals(a, b: string)` | 2 つの十進数文字列を乗算 |
| `divideDecimal(a, divisor: number)` | 通常の数値で除算（0 の場合はスロー） |
| `divideDecimals(a, b: string)` | 2 つの十進数文字列を除算 |
| `sumDecimals(values: string[])` | 配列の合計を計算 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**単数形と複数形のペアに注意してください。** `multiplyDecimal` は `number` を取り、`multiplyDecimals` は十進数 `string` を取ります。`divideDecimal` / `divideDecimals` も同様です。1 文字違いで第 2 引数の型が異なるため、取り違えた場合にコンパイラは検出できますが、`any` では検出されません。

| 比較 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 丸めと書式設定 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 指定精度に合わせて正規化 |
| `parseDecimal(v: string \| number)` | 境界で数値を受け付け |

| 暗号資産単位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| バリデーション | |
| --- | --- |
| `isValidDecimal(v)` | 形式のみ検証 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` を返却。`allowZero` のデフォルトは true、`allowNegative` は false |

**結果はトリミングされず、精度に合わせてゼロ埋めされます。** たとえば `percentOf('100', '2.5')` は `'2.5'` ではなく `'2.500000000000'` になります。比較には `compareDecimals` または `isZero` を使用し、手入力したリテラルとの `===` 比較は決して行わないでください。

単位変換関数は例外であり、それぞれの通貨固有の精度で結果を返します。そのため、`satoshisToBtc(100000000n)` は 12 桁ではなく `'1.00000000'`（小数点以下 8 桁）になります。

最小単位（atomic）方向で意図的に `bigint` を返しているのは、大きな金額では satoshi や piconero が `Number.MAX_SAFE_INTEGER` を超えるため、そこで `number` を使うと `Decimal` が回避しようとしている精度損失の罠に陥ってしまうからです。

## ネイティブプロセス識別 {#native-process-identity}

Node 専用の `@omnitron-dev/common/process-identity` エントリは、ホストのブート ID とネイティブのプロセス生成時刻を組み合わせて扱います。Omnitron の所有権チェックと Lumen の公開復旧処理は、この同じ実装を使用しています。ブラウザ対応のルートエントリでは、ネイティブのプロセスプローブを読み込みません。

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

`readProcessLifetime(pid)` は、不透明な識別子を伴う `alive`、ネイティブの観測によって PID の不在が証明された場合の `dead`、またはそのどちらも確定できない場合の `unknown` を返します。比較結果は `same`、`different`、または `unknown` を返します。`unknown` という観測結果を、他プロセスのリソースを取得してよい許可として解釈しないでください。

Linux はカーネルのブート UUID とプロセスの開始ティックを使用します。macOS はブートセッション UUID と UTC のネイティブプロセス生成時刻を使用します。レガシーなローカル時刻の生成情報では、タイムスタンプの変化のみからプロセスの置き換えを証明することはできません。これらのプローブはまだ Windows をサポートしていません。ポリシー、クリーンアップ、およびライフサイクルの判断は呼び出し元で行ってください。

## プリミティブ {#primitives}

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

最もよく使うのは `arrify` です。「単一または複数」の引数を一貫した配列へとまとめます。

## スタック全体での利用 {#use-across-the-stack}

- Titan のライフサイクルフックは、グレースフルドレインに `delay` を使用しています。
- Netron のミドルウェアは、一時的なエラーに対して `retry` を使用しています。
- Omnitron のデーモンは、トークンキャッシュに `TimedMap` を使用しています。
- `titan-cache` は独自の LRU を備えていますが、補助構造に `TimedMap` を使用しています。
- `titan-events` は、リクエスト / レスポンスパターンに `defer` を使用しています。

## 関連項目 {#see-also}

- [eventemitter](./eventemitter.md) — 兄弟ユーティリティ、非同期イベント発行パターン
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — ワイヤーフォーマット
