---
sidebar_position: 2
id: "ja/utilities/common"
slug: "/ja/docs/utilities/common"
title: "共通ユーティリティ"
description: "型述語、Promiseヘルパー、オブジェクト操作ツール、データ構造を提供します。"
locale: "ja"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

厳選されたTypeScriptユーティリティライブラリです。適切な型絞り込みを行う型述語、Promiseライフサイクルヘルパー、境界付きエラーフォーマット、扱いやすいオブジェクト操作ツール、そして軽量で高性能なデータ構造を備えています。Node.js、Bun、Denoで動作します。

`packages/common/src/` に対して検証済みです。

## モジュール {#modules}

| モジュール | 提供機能 |
| ------ | ------- |
| `predicates` | 50種類以上の型述語（`isString`、`isPlainObject`、`isPromise` など）とプラットフォームフラグ |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`）— `AggregateError` の原因を含め、長さ制限と認証情報のマスキングを行うエラーフォーマット |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | ネスト対応・パス指定・述語関数によるプロパティ除外 |
| `entries` | 型付きの `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1)の無制限FIFOキュー |
| `timed-map` | TTLマップ（自動期限切れエントリ） |
| `p-limit` | Promise同時実行数リミッター |
| `decimal` | 誤差のない十進数演算 |

## 型述語 {#type-predicates}

`is X` 戻り値型により適切に型を絞り込む50種類以上の述語関数を提供します。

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

さらに、プラットフォームフラグ（インポート時に1度だけ設定されます）も用意されています。

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promiseヘルパー {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — 外部から制御可能なPromise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

あるコールバックでPromiseを確定（settle）させ、アプリケーションの別の箇所でそのPromiseを待機したい場合に `defer<T>()` を使用します。返されるハンドルから `promise`、`resolve`、`reject` を即座に取得できます。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Promiseをラップし、時間内に完了しない場合は `Error('Timeout of 5000ms exceeded')` でrejectします。オプションは `{ unref?, signal? }` であり、`signal` を指定すると外部コードから早期に中断できます（その場合は `Error('Timeout aborted')` でrejectされます）。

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

指数バックオフ（`backoffBase * backoffExponent^(attempt-1)`）、試行ごとのオプションの `timeout`、およびリトライ対象とするエラーを制限する `match`（文字列、正規表現、またはエラークラス）をサポートしています。数値を直接渡すと、その値が `max` に設定され、残りはデフォルト値が使用されます。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

オブジェクト版の `Promise.all` です — キーをそのまま保持します。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

同じオブジェクトを共有する呼び出しは到着順に実行され、異なるオブジェクトに対する呼び出しは互いに独立して動作します。前の操作がrejectされた場合でも、次の操作は実行されます。これは、LumenとPrismが共有Mermaidエンジンに対して行っているように、単一のJavaScriptランタイム内でミュータブルなライブラリインスタンスの実行を調整するための仕組みです。操作の内部から、その同じオブジェクトに対する別の排他呼び出しをawaitしないでください（キューは再入可能ではありません）。また、プロセス間ロックやトランザクションのロールバック機能は提供しません。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

NodeスタイルのコールバックとPromiseを相互に変換します。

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

述語関数には `(key, value, object)` が渡されます。ドット区切りパスによる削除を行うには第3引数のフラグ `{ path: true }` が必要です。このフラグがない場合、文字列は完全一致するキー名として扱われます。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

オプションは `{ enumOnly = true, followProto = false, all = false }` です。これらはプレーンオブジェクト（独自またはプロトタイプの文字列キー）に対して動作し、`Map` や `Set` のエントリは反復処理**しません**。

## データ構造 {#data-structures}

### `ListBuffer<T>` — O(1) FIFOキュー {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

単方向連結リストを内部構造としており、配列の再割り当てが発生しません。これは**無制限**のキューであり、容量の引数や自動エビクション機能はありません。要素を消費する際に `shift()` を呼び出してサイズを管理してください。

### `TimedMap<K, V>` — 自動期限切れマップ {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

コンストラクタは `new TimedMap(timeoutMs?, callback?)` です。有効期限が切れるとキーが削除されます（`callback` が指定されている場合は `callback(key)` が実行されます）。各エントリが独自の `setTimeout` を持つため、共有のGCスイープや `.dispose()` は存在しません。キー単位でデフォルト設定を上書きするには、`set()` に `(callback, timeout)` を渡してください。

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

静的メソッドの `Decimal.from(value, precision?)` または `Decimal.zero()` を介してインスタンス化します（コンストラクタはprivateです）。メソッドには `add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較メソッド（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`、および `toString` / `toNumber` / `toBigInt` があります。

金額や通貨の計算向けです。こうした用途で `Number` を信頼してはいけません。

#### スタンドアロンヘルパー関数 {#the-standalone-helpers}

このモジュールでは、固定精度の数値計算向けに、文字列を入力として文字列を返す関数も33個エクスポートしています。金額計算ヘルパーの一覧が不完全だと32個目を自前で書いてしまいがちであるため、抜粋ではなく全APIを掲載しています。すべての関数は、デフォルトが `DEFAULT_PRECISION`（12）の末尾引数 `precision` を受け取ります。

| 算術演算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 両方のオペランドが文字列 |
| `multiplyDecimal(a, multiplier: number)` | 通常の数値でスケーリング |
| `multiplyDecimals(a, b: string)` | 2つの十進数文字列を乗算 |
| `divideDecimal(a, divisor: number)` | 通常の数値で除算（0の場合は例外をスロー） |
| `divideDecimals(a, b: string)` | 2つの十進数文字列を除算 |
| `sumDecimals(values: string[])` | 配列の合計を算出 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**単数形と複数形のペアに注意してください。** `multiplyDecimal` は `number` を受け取り、`multiplyDecimals` は十進数の `string` を受け取ります。`divideDecimal` / `divideDecimals` も同様です。1文字違いで第2引数の型が異なるため、取り違えてもコンパイラが検出してくれますが、`any` を使うと検出できなくなります。

| 比較 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 丸めとフォーマット | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 指定精度に正規化 |
| `parseDecimal(v: string \| number)` | 境界で数値を受け入れる |

| 暗号通貨単位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| バリデーション | |
| --- | --- |
| `isValidDecimal(v)` | 形式のみを検証 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` を返す。`allowZero` のデフォルトは true、`allowNegative` のデフォルトは false |

**結果は指定された精度までゼロ埋め（パディング）され**、末尾のゼロは切り詰められません。たとえば `percentOf('100', '2.5')` は `'2.5'` ではなく `'2.500000000000'` になります。比較には手入力のリテラルに対する `===` ではなく、必ず `compareDecimals` または `isZero` を使用してください。

単位変換関数は例外であり、それぞれの通貨固有の精度で結果を返します。そのため、`satoshisToBtc(100000000n)` は12桁ではなく `'1.00000000'`（小数点以下8桁）になります。

最小単位（atomic）方向への変換で `bigint` を返すのは意図的な設計です。金額が大きくなるとsatoshiやpiconeroの値は `Number.MAX_SAFE_INTEGER` を超えるため、そこで `number` を使うと、`Decimal` がまさに回避しようとしている精度損失の罠に陥ってしまいます。

## ネイティブプロセス識別 {#native-process-identity}

Node専用の `@omnitron-dev/common/process-identity` エントリは、ホストのブート識別子とネイティブプロセスの生成時刻を組み合わせます。Omnitronの所有権チェックとLumenの公開リカバリは同じ実装を使用しています。ブラウザ対応のルートエントリはネイティブプロセスプローブを読み込みません。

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

`readProcessLifetime(pid)` は、プロセスが存在する場合は不透明（opaque）な識別子とともに `alive` を、ネイティブの観測によってPIDが存在しないことが証明された場合は `dead` を、いずれも確定できない場合は `unknown` を返します。比較結果は `same`、`different`、または `unknown` を返します。`unknown` の観測結果を、他のプロセスのリソースを奪ってよい許可として解釈してはなりません。

LinuxはカーネルブートUUIDとプロセス開始ティックを使用します。macOSはブートセッションUUIDとUTCのネイティブプロセス生成時刻を使用します。従来のローカル時刻ベースの生成時刻では、タイムスタンプの変化だけでプロセスの置き換わりを証明することはできません。これらのプローブはまだWindowsをサポートしていません。同じサブパスからは、ホストブートおよびmacOS向けのヘルパー（`readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity`、`formatDarwinProcessLifetime`）もエクスポートされています。ポリシー、クリーンアップ、およびライフサイクルの判断は呼び出し元で行ってください。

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

最も頻繁に使用するのは `arrify` でしょう — 「単一または複数」の引数を一貫した配列へとまとめます。

## スタック全体での利用例 {#use-across-the-stack}

- Titanのライフサイクルフックでは、グレースフルドレインのために `delay` を使用しています。
- Netronのミドルウェアでは、一時的なエラーに対して `retry` を使用しています。
- Omnitronのデーモンでは、トークンキャッシュに `TimedMap` を使用しています。
- `titan-cache` は独自のLRUを備えていますが、補助的なデータ構造には `TimedMap` を使用しています。
- `titan-events` では、リクエスト／レスポンスパターンに `defer` を使用しています。

## 関連項目 {#see-also}

- [eventemitter](./eventemitter.md) — 姉妹ユーティリティ、非同期イベント発行パターン
- [cuid](./cuid.md) — ID生成
- [msgpack](./msgpack.md) — ワイヤーフォーマット
