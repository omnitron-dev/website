---
sidebar_position: 2
id: "ja/utilities/common"
slug: "/ja/docs/utilities/common"
title: "共通ユーティリティ (common)"
description: "型述語、Promise ヘルパー、オブジェクト操作ツール、データ構造を提供します。"
locale: "ja"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

目的を絞った TypeScript ユーティリティライブラリです。実行時の型述語、Promise ライフサイクルヘルパー、深さ制限付きエラーフォーマット、扱いやすいオブジェクト操作ツール、小型で高性能なデータ構造を提供します。Node.js、Bun、Deno で動作します。

`packages/common/src/` に対して検証済みです。

## モジュール {#modules}

| モジュール | 公開 API |
| ------ | ------- |
| `predicates` | 50 種類以上の実行時型述語 (`isString`、`isPlainObject`、`isPromise`、…) とプラットフォームフラグ |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — `AggregateError` の原因を含む制限付きエラーフォーマット（認証情報のマスキングには `@omnitron-dev/titan/diagnostics` を使用してください） |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | ディープ / パスベース / 述語ベースのプロパティ除外 |
| `entries` | 型付きの `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) 無制限 FIFO キュー |
| `timed-map` | TTL Map（自動期限切れエントリ） |
| `p-limit` | Promise 同時実行数リミッター (`pLimit`, `limitFunction`) |
| `decimal` | 損失のない十進演算 |

## 型述語 {#type-predicates}

`boolean` を返す 50 種類以上の実行時述語ヘルパーです（注: `v0.4.43` で TypeScript の `is X` 型ガードによる絞り込みを宣言しているのは `isBigInt`、`isAsyncGenerator`、`Array.isArray` のみであり、残りの述語は通常の `boolean` を返します）。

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

さらにプラットフォームフラグ（インポート時に一度だけ設定されます）も提供します。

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

あるコールバックで解決・拒否する Promise を、アプリケーションの別の箇所で待機する場合に `defer<T>()` を使用します。返されるハンドルは `promise`、`resolve`、`reject` を即座に提供します。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Promise をラップし、時間内に完了しない場合は `Error('Timeout of 5000ms exceeded')` で拒否します。オプションは `{ unref?, signal? }` です。`signal` を指定すると外部コードから早期に中断できます（その場合は `Error('Timeout aborted')` で拒否されます）。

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

指数バックオフ（`backoffBase * backoffExponent^(attempt-1)`）、試行ごとのオプションの `timeout`、リトライ対象とするエラーを限定するための `match`（文字列、RegExp、またはエラークラス）を備えています。残りをデフォルト値にして `max` のみを指定したい場合は、数値だけを直接渡せます。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

オブジェクト向けの `Promise.all` です。キーを保持したまま解決します。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

同じオブジェクトを共有する呼び出しは到着順に実行され、異なるオブジェクト同士は独立したまま動作します。先行する処理が拒否された場合でも、次の処理は実行されます。これは Lumen や Prism が共有 Mermaid エンジンに対して行っているように、1 つの JavaScript ランタイム内で可変なライブラリインスタンスを調整するための仕組みです。同じオブジェクトに対する別の排他呼び出しを、その処理の内部から待機しないでください。このキューは再入可能ではありません。また、プロセス間ロックやトランザクションのロールバックも提供しません。

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node スタイルのコールバックと Promise を相互変換します。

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

述語関数は `(key, value, object)` を受け取ります。ドット区切りのパスによる削除には第 3 引数のフラグ `{ path: true }` が必要です。このフラグがない場合、文字列は完全一致のキー名として扱われます。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

オプションは `{ enumOnly = true, followProto = false, all = false }` です。これらはプレーンオブジェクト（独自またはプロトタイプ上の文字列キー）に対して動作し、`Map` や `Set` のエントリは反復処理**しません**。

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

単方向連結リストを基盤としているため、配列の再割り当てが発生しません。これは**無制限**のキューであり、容量の引数も自動エビクションもありません。消費時に `shift()` を呼び出してサイズを管理してください。

### `TimedMap<K, V>` — 自動期限切れマップ {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

コンストラクターは `new TimedMap(timeoutMs = 1000, callback?)` です。期限切れ時にはデフォルトでキーが削除されます。ただし、カスタムの `callback(key)` を渡すとデフォルトの削除処理が**置き換えられる**点に注意してください（引き続き削除したい場合は、コールバック内で `map.delete(key)` を呼び出してください）。`has`、`delete`、`clear`、`size`、`forEach`、`entries`、`values` も公開しています。各エントリはそれぞれ独自の `setTimeout` を持ち、共有の GC スイープや `.dispose()` はありません。デフォルトを上書きするには、`set()` にキーごとの `(callback, timeout)` を渡します。

### `pLimit(n)` / `limitFunction(fn, opts)` — 同時実行数リミッター {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

返される `PLimitFunction` は `activeCount`、`pendingCount`、`concurrency`、`clearQueue()`、`map(items, fn)` も公開しています。`limitFunction(fn, { concurrency })` は単一の非同期関数を直接ラップします。

### `Decimal` — 損失のない十進演算 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

静的メソッド `Decimal.from(value, precision?)` / `Decimal.zero()` を通じてインスタンス化します（コンストラクターは非公開です）。メソッドには `add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較メソッド（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`、および `toString` / `toNumber` / `toBigInt` があります。

金額や通貨の計算用です。こうした用途では決して `Number` を信用しないでください。

#### スタンドアロンヘルパー {#the-standalone-helpers}

このモジュールは、固定精度の計算用に文字列入力・文字列出力の関数も 33 個エクスポートしています。金額ヘルパーの一覧が不完全だと 32 個目を自作してしまう誘因になるため、抜粋ではなく全公開 API を網羅して記載しています。すべての関数は末尾に `precision` 引数を受け取り、デフォルトは `DEFAULT_PRECISION` (12) です。

| 算術演算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 両方のオペランドが文字列 |
| `multiplyDecimal(a, multiplier: number)` | 通常の数値でスケーリング |
| `multiplyDecimals(a, b: string)` | 2 つの十進数文字列を乗算 |
| `divideDecimal(a, divisor: number)` | 通常の数値で除算（0 の場合は例外をスロー） |
| `divideDecimals(a, b: string)` | 2 つの十進数文字列を除算 |
| `sumDecimals(values: string[])` | 配列の合計を算出 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**単数形と複数形のペアに注意してください。** `multiplyDecimal` は `number` を受け取り、`multiplyDecimals` は十進数の `string` を受け取ります。`divideDecimal` / `divideDecimals` も同様です。1 文字違いで第 2 引数の型が異なるため、取り違えるとコンパイラが検出しますが、`any` 型では検出されません。

| 比較 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 丸めとフォーマット | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 精度に合わせて正規化 |
| `parseDecimal(v: string \| number)` | 境界で数値を受け入れ |

| 暗号通貨単位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| バリデーション | |
| --- | --- |
| `isValidDecimal(v)` | 形式のみを検証 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` を返却。`allowZero` のデフォルトは true、`allowNegative` のデフォルトは false |

**結果はトリミングされず、指定精度までゼロ埋めされます。** たとえば `percentOf('100', '2.5')` は `'2.5'` ではなく `'2.500000000000'` になります。比較には手書きのリテラルに対する `===` ではなく、`compareDecimals` または `isZero` を使用してください。

単位変換関数は例外であり、各コイン固有の精度で結果を返します。そのため、`satoshisToBtc(100000000n)` は 12 桁ではなく `'1.00000000'`（小数点以下 8 桁）になります。

また、最小単位への変換方向では意図的に `bigint` を返します。大きな金額では satoshi や piconero が `Number.MAX_SAFE_INTEGER` を超えるため、そこで `number` を使うと、`Decimal` が回避しようとしているのと同じ精度損失の罠に陥ってしまいます。

## ネイティブプロセス ID {#native-process-identity}

Node 専用の `@omnitron-dev/common/process-identity` エントリは、ホストのブート ID とネイティブプロセスの生成時刻を組み合わせます。Omnitron の所有権チェックと Lumen の公開リカバリでは同じ実装を使用しています。ブラウザセーフなルートエントリはネイティブプロセスプローブを読み込みません。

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

`readProcessLifetime(pid)` は、不透明な識別子付きの `alive`、ネイティブの観測により PID が存在しないことが証明された場合の `dead`、またはどちらも確定できない場合の `unknown` を返します。比較結果は `same`、`different`、または `unknown` を返します。`unknown` の観測結果を、他プロセスのリソースを奪う許可として解釈しないでください。

Linux はカーネルのブート UUID とプロセス開始ティックを使用します。macOS はブートセッション UUID と UTC のネイティブプロセス生成時刻を使用します。レガシーなローカル時刻ベースの生成時刻では、タイムスタンプが変化しただけではプロセスの置き換わりを証明できません。これらのプローブは Windows をまだサポートしていません。同じサブパスでは、ホストブートおよび macOS 向けのヘルパーである `readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity`、`formatDarwinProcessLifetime` もエクスポートしています。ポリシー、クリーンアップ、ライフサイクルの判断は呼び出し側に任せてください。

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

最もよく使うことになるのは `arrify` です。「単一または複数」の引数を一貫した配列へとまとめます。

## スタック全体での利用 {#use-across-the-stack}

- Titan のライフサイクルフックは、グレースフルドレインのために `delay` を使用しています。
- Netron のミドルウェアは、一時的なエラーに対して `retry` を使用しています。
- Omnitron のデーモンは、トークンキャッシュに `TimedMap` を使用しています。
- `titan-cache` は独自の LRU を備えていますが、補助的な構造には `TimedMap` を使用しています。
- `titan-events` は、リクエスト / レスポンスパターンに `defer` を使用しています。

## 関連項目 {#see-also}

- [eventemitter](./eventemitter.md) — 姉妹ユーティリティ、非同期イベント発火パターン
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — ワイヤーフォーマット
