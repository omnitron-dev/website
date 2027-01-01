---
sidebar_position: 2
id: "ja/utilities/common"
slug: "/ja/docs/utilities/common"
title: "共通ユーティリティ"
description: "型述語、Promise ヘルパー、オブジェクトツール、データ構造を提供します。"
locale: "ja"
canonicalId: "utilities/common"
canonicalSha256: "eb8905af6dc7fc37"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

焦点の定まった TypeScript ユーティリティライブラリです。実行時の型述語、Promise のライフサイクルヘルパー、範囲制限付きのエラーフォーマット、扱いやすいオブジェクトツール、および小型で高性能なデータ構造を提供します。Node.js、Bun、Deno で動作します。

`packages/common/src/` に対して検証済みです。

## モジュール {#modules}

| モジュール | 公開 API |
| ------ | ------- |
| `predicates` | 50 種類以上の実行時型述語（`isString`、`isPlainObject`、`isPromise` など）+ プラットフォームフラグ |
| `errors` | `describeError(error, options?)`（`DescribeErrorOptions`: `maxDepth = 5`、`maxErrors = 10`）— `AggregateError` の原因を含む範囲制限付きエラーフォーマット（認証情報のマスキングには `@omnitron-dev/titan/diagnostics` を使用してください） |
| `promise` | `defer`、`delay`、`timeout`、`retry`、`props`、`runExclusive`、`promisify`、`promisifyAll`、`callbackify`、`nodeify`、`finally`、`try`、`universalify`、`universalifyFromPromise` |
| `omit` | ディープ・パスベース・述語ベースのプロパティ除外 |
| `entries` | 型付きの `entries` / `keys` / `values` |
| `primitives` | `noop`、`identity`、`truly`、`falsely`、`arrify` |
| `list-buffer` | O(1) の非有界 FIFO キュー |
| `timed-map` | TTL マップ（自動失効するエントリ） |
| `p-limit` | Promise 同時実行数リミッター（`pLimit`、`limitFunction`） |
| `decimal` | ロスレス 10 進数演算 |

## 型述語 {#type-predicates}

`boolean` を返す 50 種類以上の実行時述語ヘルパーです（注意：`v0.4.45` では `isBigInt`、`isAsyncGenerator`、および `Array.isArray` のみが TypeScript の `is X` 型ガードによる型の絞り込みを宣言しており、残りの述語は通常の `boolean` を返します）。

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

さらにプラットフォームフラグも提供されます（インポート時に 1 回設定されます）。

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

`value` を指定せずに `delay(ms)` を呼び出すと TypeScript では `Promise<T | undefined>` に解決されます。明示的に `value` を渡すと、厳密な `Promise<T>` オーバーロードが選択されます。

### `defer()` — 外部から制御可能な Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

あるコールバックで解決・拒否を行う Promise を、アプリケーションの別の箇所で待機したい場合は `defer<T>()` を使用します。このハンドルは `promise`、`resolve`、`reject` を即座に提供します。

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Promise をラップし、時間内に完了しない場合は `Error('Timeout of 5000ms exceeded')` で拒否します。オプションは `{ unref?, signal? }` で、`signal` を使うと外部コードから早期に中断できます（その場合は `Error('Timeout aborted')` で拒否されます）。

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

指数バックオフ（`backoffBase * backoffExponent^(attempt-1)`）、試行ごとのオプションの `timeout`、およびリトライを発生させるエラーを限定するための `match`（文字列、正規表現、またはエラークラス）をサポートします。`max` だけを設定して残りをデフォルト値にする場合は数値を直接渡してください。試行が成功した場合、`report` はリトライの `try` ブロックの外側で実行されるため、コミット後にオブザーバーが例外をスローしても、完了済みのコールバックを再実行することなく呼び出し元へ直接伝播します。

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

オブジェクト版の `Promise.all` です — キーが保持されます。

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

同じオブジェクトを共有する呼び出しは到着順に実行され、異なるオブジェクト同士は独立したまま保たれます。前の処理が拒否されても次の処理は実行されます。これは Lumen と Prism が共有の Mermaid エンジンに対して行っているように、単一の JavaScript ランタイム内でミュータブルなライブラリインスタンスを調整するためのものです。このキューは再入可能ではないため、同じオブジェクトに対する別の排他呼び出しを処理の内部から待機しないでください。また、プロセス間ロックやトランザクションロールバックは提供しません。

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

## オブジェクトツール {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

述語関数には `(key, value, object)` が渡されます。ドット区切りのパスによる削除には第 3 引数のフラグ `{ path: true }` が必要です。このフラグがない場合、文字列は完全一致するキー名として扱われます。

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

オプションは `{ enumOnly = true, followProto = false, all = false }` です。これらはプレーンオブジェクト（自身またはプロトタイプの文字列キー）に対して動作し、`Map` や `Set` のエントリは反復処理**しません**。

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

片方向連結リストを内部に持つため、配列の再割り当てが発生しません。これは**非有界（unbounded）**のキューであり、容量の引数も自動削除もありません。消費しながら `shift()` でサイズを制御してください。

### `TimedMap<K, V>` — 自動失効マップ {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

コンストラクタは `new TimedMap(timeoutMs = 1000, callback?)` です。有効期限が切れるとデフォルトでキーが削除されますが、カスタムの `callback(key)` を指定するとデフォルトの削除処理が**置き換わる**点に注意してください（引き続き削除を行いたい場合は、コールバック内で `map.delete(key)` を呼び出してください）。また、`has`、`delete`、`clear`、`size`、`forEach`、`entries`、`values` も公開されています。各エントリは独自の `setTimeout` を持つため、共有の GC スイープや `.dispose()` はありません。デフォルトを上書きするには、`set()` にキーごとの `(callback, timeout)` を渡してください。

### `pLimit(n)` / `limitFunction(fn, opts)` — 同時実行数リミッター {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

返される `PLimitFunction` は `activeCount`、`pendingCount`、`concurrency`、`clearQueue()`、および `map(items, fn)` も公開しています。`limitFunction(fn, { concurrency })` は単一の非同期関数を直接ラップします。

### `Decimal` — ロスレス 10 進数演算 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

静的メソッド `Decimal.from(value, precision?)` または `Decimal.zero()` で生成します（コンストラクタはプライベートです）。メソッドには `add`、`subtract`、`multiply(n)` / `multiplyBy(other)`、`divide(n)` / `divideBy(other)`、`abs`、`negate`、比較（`equals`、`gt`、`gte`、`lt`、`lte`、`compare`）、`round`/`floor`/`ceil(decimalPlaces)`、および `toString` / `toNumber` / `toBigInt` があります。

金額・通貨向けです。これらに `Number` を決して信頼してはいけません。

#### スタンドアロンヘルパー {#the-standalone-helpers}

このモジュールは、固定精度の計算用に文字列入力・文字列出力の関数も 33 個エクスポートしています。金額ヘルパーの一覧が不完全だと 32 個目の関数を手書きしたくなってしまうため、抜粋ではなく公開 API 全体をすべて列挙しています。すべての関数は末尾に `precision` 引数を受け取り、デフォルトは `DEFAULT_PRECISION`（12）です。

| 算術演算 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 両方のオペランドが文字列 |
| `multiplyDecimal(a, multiplier: number)` | 通常の数値でスケーリング |
| `multiplyDecimals(a, b: string)` | 2 つの 10 進数文字列を乗算 |
| `divideDecimal(a, divisor: number)` | 通常の数値で除算。0 の場合は例外をスロー |
| `divideDecimals(a, b: string)` | 2 つの 10 進数文字列を除算 |
| `sumDecimals(values: string[])` | 配列の合計を計算 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**単数形と複数形のペアに注意してください。** `multiplyDecimal` は `number` を受け取り、`multiplyDecimals` は 10 進数 `string` を受け取ります。`divideDecimal` / `divideDecimals` も同様です。わずか 1 文字違いで第 2 引数の型が異なります — 取り違えるとコンパイラは検出できますが、`any` では検出できません。

| 比較 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 丸めとフォーマット | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 精度に合わせて正規化 |
| `parseDecimal(v: string \| number)` | 境界で数値を受け入れ可能 |

| 暗号資産単位 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| バリデーション | |
| --- | --- |
| `isValidDecimal(v)` | 形式のみを検証 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` を返します。`allowZero` のデフォルトは true、`allowNegative` のデフォルトは false です |

**結果は末尾がトリミングされず、精度に合わせてパディングされます。** `percentOf('100', '2.5')` は `'2.5'` ではなく `'2.500000000000'` になります。手入力したリテラルとの `===` 比較は避け、`compareDecimals` または `isZero` で比較してください。

単位変換関数は例外で、それぞれの通貨独自の精度で結果を返します。そのため `satoshisToBtc(100000000n)` は 12 桁ではなく `'1.00000000'`（小数点以下 8 桁）になります。

また、最小単位（atomic）方向で `bigint` を返すのは意図的な設計です。satoshi や piconero は大きな金額になると `Number.MAX_SAFE_INTEGER` を超えるため、ここで `number` を使うと `Decimal` が回避しようとしている精度損失の罠に陥ってしまいます。

## ネイティブプロセス識別情報 {#native-process-identity}

Node 専用の `@omnitron-dev/common/process-identity` エントリは、ホストブート識別情報とネイティブプロセスの生成時刻を組み合わせます。Omnitron の所有権チェックと Lumen のパブリケーション復旧で同じ実装が使用されています。ブラウザ安全なルートエントリではネイティブプロセスプローブは読み込まれません。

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

`readProcessLifetime(pid)` は、不透過な識別情報を含む `alive`、ネイティブ観測により PID の不在が証明された場合の `dead`、またはそのいずれも確定できない場合の `unknown` を返します。比較は `same`、`different`、または `unknown` を返します。`unknown` の観測結果を、他のプロセスのリソースを奪う許可として解釈してはなりません。

Linux ではカーネルブート UUID とプロセス開始ティックを使用し、macOS ではブートセッション UUID と UTC ネイティブプロセス生成時刻を使用します。レガシーなローカル時刻による生成時刻は、タイムスタンプの変化だけではプロセスの置き換えを証明できません。これらのプローブはまだ Windows をサポートしていません。同じサブパスでは、ホストブートおよび macOS 用のヘルパーである `readHostBootIdentity`、`isStableHostBootIdentity`、`provesDifferentHostBoot`、`isStableDarwinBootIdentity`、`isLegacyDarwinBootIdentity`、`formatDarwinProcessLifetime` もエクスポートされています。ポリシー、クリーンアップ、およびライフサイクルの判断は呼び出し元に委ねてください。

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

最もよく使うことになるのは `arrify` です — 「単一または複数」の引数を一貫した配列へとまとめます。

## スタック全体での利用 {#use-across-the-stack}

- Titan のライフサイクルフックは、グレースフルドレインに `delay` を使用しています。
- Netron のミドルウェアは、一時的なエラーに `retry` を使用しています。
- Omnitron のデーモンは、トークンキャッシュに `TimedMap` を使用しています。
- `titan-cache` は独自の LRU を備えていますが、補助構造に `TimedMap` を使用しています。
- `titan-events` は、リクエスト / レスポンスパターンに `defer` を使用しています。

## 関連項目 {#see-also}

- [eventemitter](./eventemitter.md) — 姉妹ユーティリティ、非同期エミッションパターン
- [cuid](./cuid.md) — ID 生成
- [msgpack](./msgpack.md) — ワイヤフォーマット
