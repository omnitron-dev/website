---
sidebar_position: 2
id: "ja/utilities/common"
slug: "/ja/docs/utilities/common"
title: "共通ユーティリティ"
description: "型述語、Promise ヘルパー、オブジェクト操作ツール、データ構造。"
locale: "ja"
canonicalId: "utilities/common"
canonicalSha256: "eb076101d7a1372f"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

目的を絞った TypeScript ユーティリティライブラリです。実行時の型述語、Promise ライフサイクルヘルパー、深さ・件数制限付きのエラーフォーマット、直感的なオブジェクト操作ツール、そして小型で高速なデータ構造を提供します。Node.js、Bun、Deno で動作します。

`packages/common/src/` を基準に検証されています。

## モジュール {#modules}

| モジュール | 公開 API |
| ------ | ------- |
| `predicates` | 50 種類以上の実行時型述語（`isString`、`isPlainObject`、`isPromise` など）＋ プラットフォームフラグ |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`: `maxDepth = 5`、`maxErrors = 10`）— `AggregateError` の原因を含む上限付きエラーフォーマット（認証情報のマスキングには `@omnitron-dev/titan/diagnostics` を使用してください） |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | ディープ指定 / パス指定 / 述語指定によるプロパティ除外 |
| `entries` | 型付きの `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) の非有界 FIFO キュー |
| `timed-map` | TTL Map（自動期限切れエントリ） |
| `p-limit` | Promise の並列実行数リミッター（`pLimit`、`limitFunction`） |
| `decimal` | ロスレス十進演算 |

## 型述語 {#type-predicates}

`boolean` を返す 50 種類以上の実行時述語ヘルパーを提供します（注: `v0.4.49` 時点で TypeScript の `is X` 型ガードによる絞り込みを宣言しているのは `isBigInt`、`isAsyncGenerator`、`Array.isArray` のみで、残りの述語は通常の `boolean` を返します）。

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
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

TypeScript では、`value` を指定せずに `delay(ms)` を呼び出すと `Promise<T | undefined>` として解決され、明示的に `value` を渡すと厳密な `Promise<T>` オーバーロードが選択されます。

### `defer()` — 外部から制御可能な Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

あるコールバックで解決・拒否する Promise を、アプリケーションの別の箇所で `await` したい場合には `defer<T>()` を使用します。返されるハンドルは、`promise`、`resolve`、`reject` を即座に提供します。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Promise をラップし、制限時間内に完了しない場合は `Error('Timeout of 5000ms exceeded')` で reject します。オプションは `{ unref?, signal? }` で、`signal` を使うと外部コードから早期に中断できます（その場合は `Error('Timeout aborted')` で reject します）。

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

指数バックオフ（`backoffBase * backoffExponent^(attempt-1)`）、試行ごとのオプションの `timeout`、リトライ対象とするエラーを限定する `match`（文字列、RegExp、またはエラークラス）をサポートしています。数値のみをそのまま渡すと、その値が `max` に設定され、残りはデフォルト値が使用されます。試行が成功した場合、`report` はリトライの `try` ブロックの外で実行されるため、コミット後にオブザーバーが例外を投げても、完了済みのコールバックを再実行することなく呼び出し元へそのまま送出されます。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

オブジェクト向けの `Promise.all` であり、キーを保持したまま解決します。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

同じオブジェクトを共有する呼び出しは到着順に直列実行され、異なるオブジェクト同士は独立して動作します。先行する処理が reject した場合でも、次の処理は実行されます。これは 1 つの JavaScript ランタイム内でミュータブルなライブラリインスタンスを調整するための仕組みであり、Lumen や Prism で共有の Mermaid エンジンを扱う際にも使用されています。`operation` の内部から、その同じオブジェクトに対する別の排他呼び出しを `await` しないでください（このキューは再入可能ではありません）。また、プロセス間ロックやトランザクションロールバックを提供するものでもありません。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node スタイルのコールバックと Promise を相互に変換します。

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

## オブジェクト操作ツール {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

述語関数は `(key, value, object)` を受け取ります。ドット区切りのパスによる削除を行うには第 3 引数に `{ path: true }` フラグを指定する必要があり、指定しない場合、文字列は完全一致のキー名として扱われます。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

オプションは `{ enumOnly = true, followProto = false, all = false }` です。これらはプレーンオブジェクト（自身およびプロトタイプの文字列キー）に対して動作するものであり、`Map` や `Set` のエントリを反復処理するものでは**ありません**。

## データ構造 {#data-structures}

### `ListBuffer<T>` — O(1) FIFO キュー {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

片方向連結リストで実装されており、配列の再割り当てが発生しません。これは**非有界（unbounded）**キューであり、容量の引数や自動破棄機能はないため、消費側で `shift()` を呼んでサイズを管理してください。

### `TimedMap<K, V>` — 自動期限切れマップ {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

コンストラクタは `new TimedMap(timeoutMs = 1000, callback?)` です。期限切れになるとデフォルトでキーは削除されますが、カスタムの `callback(key)` を指定するとデフォルトの削除処理が**置き換わる**点に注意してください（削除も必要な場合はコールバック内で `map.delete(key)` を呼び出してください）。そのほか `has`、`delete`、`clear`、`size`、`forEach`、`entries`、`values` も公開しています。各エントリは個別の `setTimeout` を持つため、共有の GC スイープや `.dispose()` はありません。`set()` にキー単位の `(callback, timeout)` を渡すことでデフォルト設定を上書きできます。

### `pLimit(n)` / `limitFunction(fn, opts)` — 並列実行数リミッター {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

返される `PLimitFunction` は `activeCount`、`pendingCount`、`concurrency`、`clearQueue()`、`map(items, fn)` も公開しています。`limitFunction(fn, { concurrency })` は、単一の非同期関数を直接ラップします。

### `Decimal` — ロスレス十進演算 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

静的メソッド `Decimal.from(value, precision?)` または `Decimal.zero()` を使ってインスタンス化します（コンストラクタは private です）。メソッドには `add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較メソッド（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round` / `floor` / `ceil(decimalPlaces)`、および `toString` / `toNumber` / `toBigInt` があります。

金額や通貨の計算に使用してください。これらに `Number` を使ってはいけません。

#### スタンドアロンヘルパー関数 {#the-standalone-helpers}

このモジュールでは、固定精度の計算用に文字列入力・文字列出力の関数も 33 個エクスポートしています。金額関連のヘルパーが一部しか載っていないと 32 個目の関数を自分で手書きしたくなってしまうため、抜粋ではなく全 API を掲載しています。すべての関数は末尾に `precision` 引数を受け取り、デフォルトは `DEFAULT_PRECISION`（12）です。

| 算術演算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 両方のオペランドが文字列 |
| `multiplyDecimal(a, multiplier: number)` | 通常の数値でスケーリング |
| `multiplyDecimals(a, b: string)` | 2 つの十進数文字列を乗算 |
| `divideDecimal(a, divisor: number)` | 通常の数値で除算（0 の場合は例外を送出） |
| `divideDecimals(a, b: string)` | 2 つの十進数文字列を除算 |
| `sumDecimals(values: string[])` | 配列の合計を計算 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**単数形と複数形のペアに注意してください。** `multiplyDecimal` は第 2 引数に `number` を受け取り、`multiplyDecimals` は十進数 `string` を受け取ります。`divideDecimal` / `divideDecimals` も同様です。1 文字違いで第 2 引数の型が異なりますが、`any` でない限りコンパイラが取り違えを検出してくれます。

| 比較 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 丸め・フォーマット | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 指定精度に正規化 |
| `parseDecimal(v: string \| number)` | 境界で数値を受け付け可能 |

| 暗号資産単位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| バリデーション | |
| --- | --- |
| `isValidDecimal(v)` | 形式のみを検証 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` を返却。`allowZero` のデフォルトは true、`allowNegative` のデフォルトは false |

**計算結果は指定精度までゼロ埋めされ**、末尾のゼロは切り詰められません。たとえば `percentOf('100', '2.5')` の結果は `'2.5'` ではなく `'2.500000000000'` になります。比較には `compareDecimals` や `isZero` を使用し、手入力したリテラルとの `===` 比較は決して行わないでください。

単位変換関数は例外で、各通貨自身の精度で結果を返します。そのため `satoshisToBtc(100000000n)` は 12 桁ではなく `'1.00000000'`（小数点以下 8 桁）になります。

最小単位（atomic）方向への変換で意図的に `bigint` を返しているのは、大きな金額では satoshi や piconero が `Number.MAX_SAFE_INTEGER` を超えてしまい、`number` を使うとまさに `Decimal` が回避しようとしている精度欠落の罠に陥るためです。

## ネイティブプロセス識別 {#native-process-identity}

Node 専用の `@omnitron-dev/common/process-identity` エントリは、ホストのブート識別子とネイティブプロセスの生成時刻を組み合わせた機能を提供します。Omnitron の所有権チェックと Lumen の公開復旧処理で同じ実装が使われています。ブラウザ安全なルートエントリではネイティブのプロセス調査処理は読み込まれません。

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

`readProcessLifetime(pid)` は、不透明な識別子を伴う `alive`、ネイティブ観測によって PID の不在が証明された場合の `dead`、どちらも確定できない場合の `unknown` のいずれかを返します。比較結果は `same`、`different`、または `unknown` を返します。`unknown` という観測結果を、他プロセスのリソースを奪ってよい許可として決して解釈しないでください。

Linux ではカーネルブート UUID とプロセス開始ティックを使用し、macOS ではブートセッション UUID と UTC ベースのネイティブプロセス生成時刻を使用します。レガシーなローカル時刻ベースの生成時刻では、タイムスタンプの変化だけからプロセスの置き換わりを証明することはできません。なお、これらのプローブは Windows にはまだ対応していません。同じサブパスからはホストブートおよび macOS 向けのヘルパーとして `readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity`、`formatDarwinProcessLifetime` もエクスポートされています。ポリシー、クリーンアップ、ライフサイクルの判断は呼び出し側に任せる設計にしてください。

## プリミティブ関数 {#primitives}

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

最もよく使うのは `arrify` です。「単一値または複数値」を受け取る引数を、一貫した配列にまとめるのに便利です。

## スタック全体での利用例 {#use-across-the-stack}

- **Titan Netron** は `TimedMap`（トークンおよびポリシーのキャッシュ）、`describeError`、`isAsyncGenerator` を使用しています。
- **`@omnitron-dev/msgpack`** は `isBuffer` と `isPlainObject` を使用しています。
- **`@omnitron-dev/eventemitter`**、**`@omnitron-dev/lumen`**、および **Omnitron** は、上限付き並列実行のために `pLimit` を使用しています。
- **`@omnitron-dev/lumen-ast`**、**`@omnitron-dev/prism`**、および **Omnitron** は、直列化された非同期クリティカルセクションのために `runExclusive` を使用しています。
- **`@omnitron-dev/titan-notifications`** は `defer` と `delay` を使用しています。
- **Omnitron** は、OS レベルのプロセス識別チェックに `@omnitron-dev/common/process-identity` を使用しています。

## 関連項目 {#see-also}

- [eventemitter](./eventemitter.md) — 姉妹ユーティリティ、非同期イベント発行パターン
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — ワイヤーフォーマット
