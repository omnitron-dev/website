---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing パッケージ"
description: "クロスランタイムのテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型を提供します。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイム対応のテストヘルパーです。同じテストソースコードが **Vitest**（Node + Bun）および **Deno test** の両方で動作します。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、および Titan 固有のテスト連携機能を提供します。

`packages/testing/src/` を基準に検証済みです。

## パッケージ構成 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise・タイマー・イベントヘルパー
- `docker/` — テスト内で Postgres / Redis を起動するためのヘルパー
- `helpers/` — 汎用テストヘルパー
- `performance/` — ベンチマークおよびレイテンシ計測ユーティリティ
- `runtime/` — ランタイムアダプター（vitest / jest / bun / deno）
- `titan/` — Titan 固有のテストユーティリティ（Application、DI オーバーライド）
- `env.ts` — テスト環境ヘルパー
- `errors.ts` — エラーマッチングヘルパー
- `globals.d.ts` — Vitest / Jest グローバル定義（インポート不要）
:::

## ランタイム検出 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

`describe`、`it`、`test`、`expect`、4 つのフック、および `fakeTimers` について、同じテストコードパスが Node + Bun（Vitest 経由）と Deno（Deno ネイティブの `Deno.test` 経由）で変更なしに動作します。3 つのアダプター間に乖離が生じた場合、パッケージ内のサーフェステストが失敗する仕組みになっています。

**モック機能は例外です**：Node と Bun では `vi` を使用し、Deno では `mockFn` を使用します。テストでモックを使用する場合、その部分はそのままではランタイム間で移植できません。

## 型付きモック関数 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` は `T` の型を保持するため、`mock.calls[0]` は `any[]` ではなく、推論されたパラメーターのタプル型になります。

## 非同期ヘルパー — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

パッケージルートからも再エクスポートされています。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

述語（predicate）が真になるまでポーリングし、期限までに満たされない場合は例外をスローします：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値は、タイムアウト 5 秒、ポーリング間隔 50 ミリ秒、メッセージ `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は同じチェックを位置引数で指定する形式です。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上の複数イベントを同時に待機し、要求した順序でペイロードを解決（resolve）します：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` と `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` は単一イベントのすべてのペイロードを記録し、`{ events, clear }` を返します。`EventCollector` は複数のイベントに対して同様の記録を行い、さらにアサーション機能を提供します：

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

リスナーを登録し、1 回の呼び出しですべて削除します。テストスイートでリソースリークが起きる一般的な原因は、解除し忘れたリスナーにあります：

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` の型は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した呼び出しでも 3 回実行されて正常に動作しているように見えてしまいます（以前のドキュメントでは `{ attempts: 3 }` と記載されていましたが、このキーは実際にはまったく参照されません）。

`onRetry(error, attempt)` は試行と試行の間に発火します。不安定な（flaky）テストで、単に成功したかどうかだけでなく「なぜリトライしたのか」を出力したい場合にこのフックを使用します。

### `createDeferred()` / `defer()` — 外部から解決される Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じ概念に基づく 2 つの形式があり、返り値の型が異なります：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` はクラスを使用しないプレーンな `Deferred<T>`（`{ promise, resolve, reject }`）を返します。`createDeferred()` は `DeferredPromise<T>` を返し、これに 1 つだけ機能を追加します：`isSettled` ゲッターです。

違いはそれだけであり、直感的な推測は誤りになりやすいため明確に述べておく価値があります。2 回目の `resolve` は**どちらも**無視します。これは通常の Promise の仕様であり、クラスが追加する機能ではありません。クラスが追加するのは、Promise を `await` せずに「確定済み（settled）かどうか」を問い合わせる機能であり、テストで「何かが**まだ**起きていないこと」をアサートする必要があるときに役立ちます。

その確認が不要な場合は `defer()` を使用してください。

コールバックによって通知される何かをテストが待機する必要がある場合はどちらも適切な選択肢ですが、単に条件をポーリングできる場合には不適切です。その用途には `waitFor` が用意されており、イベントが一度も到着しなくても未解決の Promise が宙に浮いたままになることはありません。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` が真を返すまで単一イベントの発行を収集し、収集した配列で解決します。上記の `waitForEvents` が指定した**各**イベントを 1 回ずつ待機するのに対し、こちらは条件が求める回数だけ**1 つ**のイベントを待機します。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

スリープで待機する代わりに、決定論的に時間を進めます。

## エラー — `errors.ts` {#errors--errorsts}

パッケージは上記のヘルパーからスローされる独自のエラー型をエクスポートしています：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

呼び出しが拒否（reject）されることをアサートするには、`@omnitron-dev/testing/helpers` の `assertRejects` を使用します：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

引数には文字列、正規表現（RegExp）、またはエラーコンストラクターを指定できます。

## 汎用ヘルパー — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Titan 固有の連携機能 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

モジュール、プロバイダー、モックを含むコンテナを構築し、そこから `Application` を作成できます：

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`resetMocks()`、`clearMocks()`、`restore()` はテスト間のモック状態を管理します。テストで完全なライフサイクルが必要な場合、`createApplication()` は起動済みの `Application` を返します。

`testModule()` は同じ機能を流暢なビルダー（fluent builder）形式で提供します：

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 自体を直接扱いたい場合のための、より軽量なラッパーです：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData`、`TestTiming` は一般的な構成向けに用意されたフィクスチャです。詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

## Docker ヘルパー — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

統合テストで実際のサービスが必要な場合は、データベースおよび Redis ヘルパーを使用します。各ファクトリーは、割り当てられたポートと `cleanup()` メソッドを持つ `DockerContainer` を返します。

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

`port: 'auto'` を指定した場合、割り当てられたループバックポートは `container.ports.get(6379)` から読み取ります。PostgreSQL と MySQL のレディネスプローブは TCP を使用するため、一時的な初期化ソケットによってデータベースが準備完了と誤判定されることはありません。`port` と `healthcheck` の両方を指定するカスタムの `waitFor` は、両方の条件が満たされるまで待機します。

並列テストでは重複しない名前を選択してください。名前が衝突すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップはマネージャーが作成した Docker ID を対象に行われます。既存のネットワークに名前を指定してテストを接続することもでき、そのネットワークは元の所有者に保持されます。

Omnitron リポジトリでは、`pnpm test:ci` が専用の Compose プロジェクトを起動してワークスペース全体のテストスイートを実行し、そのプロジェクトのテストリソースを削除します。起動、テストスイート、または後処理（teardown）に失敗すると、ゼロ以外の終了ステータスが返されます。同じホスト上で 2 つのテストスイートを同時に実行する場合は、ルートの Compose ファイルの記載に従って異なるテストポートを割り当ててください。

`RedisTestManager` はマルチノードトポロジー（`createRedisCluster()` および `createRedisSentinel()`）も構築でき、`DockerTestManager` は他の 2 つが使用する低レベルドライバーです。

コンテナコマンドでは、空文字列を含むリテラル引数をそのまま保持するために配列を渡してください（例：`command: ['redis-server', '--save', '']`）。文字列を渡すと意図的に `sh -c` を経由して実行されるため、信頼できない値をその形式に補間しないでください。Docker の起動は非同期で実行されるため、あるノードが別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、ヘルパーは試行されたすべての作成処理の完了を待ち、返されたすべてのノードをクリーンアップし、自身が作成したネットワークを削除します。起動失敗とクリーンアップ失敗の両方が確認可能な状態で保持されます。

## パフォーマンスヘルパー — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

ここでは反復実行におけるパーセンタイルを用いるのが有効です。単発の経過時間計測を一律のミリ秒上限と比較すると、コードだけでなくマシンの性能まで測ってしまうことになります。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック向けの共有エンドポイントです。テスト実行時に開発者自身の Redis や Postgres に接続してしまわないよう、ポート番号はデフォルトから意図的にずらしてあります：

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

すべての値は対応する環境変数（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）で上書き可能です。

データベーステストでは、固定ポートを繰り返し記述する代わりに共有の `TEST_POSTGRES_URL` を使用してください。明示的な `TEST_POSTGRES_URL` が優先されますが、既存の CI 変数である `TEST_DATABASE_URL` も共有リゾルバーで引き続き受け入れられます。`testPostgresUrl(name)` は選択されたサーバー、認証情報、クエリオプションを保持したままデータベース名のみを変更します。Omnitron の PostgreSQL 統合プローブは、テストサービスが利用できない場合に CI を失敗させます。ローカル実行では該当スイートがスキップされたものとして報告され、テストインフラストラクチャの起動方法が表示されます。

ワークスペースのテストでは Turbo の厳格環境変数モード（strict environment mode）を使用します。宣言された `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` の設定はテストプロセスに渡され、キャッシュキーにも影響します。Docker 接続設定と一時ディレクトリは明示的に透過されます。そのため、カスタムのテストポートを指定すると、パッケージ単体の直接テストでもワークスペース全体のコマンドでも同じエンドポイントが選択されます。

## Vitest 設定のベースライン {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports
  },
});
```

テストでグローバル変数を有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]` を宣言してください。パッケージ解決はホイスト（hoisted）構成と分離（isolated）構成の両方の依存関係レイアウトをサポートしていますが、明示的に `node_modules/vitest/globals.d.ts` をインクルードすると特定のレイアウトを前提とすることになります。Omnitron はこれらのオプションを `tsconfig.vitest.json` で共有しています。インクリメンタルチェックが別のファイルセットの診断結果を再利用しないよう、テスト用の `tsBuildInfoFile` はビルドキャッシュとは別に保持してください。

## クロスランタイムテスト — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

実行コマンド：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同じソースコード、3 つのランタイム、同一のアサーションで動作します。

## ベストプラクティス {#best-practices}

- **複数モジュールにまたがるテストには `createTestApp` を使用してください** — ライフサイクルを適切に処理します。
- **中間ではなく境界でオーバーライドしてください**。内部サービスをオーバーライドするのではなく、メーラー（外部境界）をオーバーライドします。
- ユニットテスト寄りのモジュールテストには **`database: 'memory'`** を使用し、実際の Postgres のセマンティクス（RLS、アドバイザリロック、jsonb クエリ）に依存する動作には `'rollback'` を使用してください。
- 非同期のアサーションには **`waitForEvent`** を使用し、`setTimeout` は避けてください。
- `try/catch + expect.fail` の代わりに **`expectThrowsAsync` を使用してください** — 可読性が高く、より多くの情報を取得できます。

## アンチパターン {#anti-patterns}

- **Promise の解決を待つためにスリープすること。** `flushPromises` または `eventually` を使用してください。
- 適切なリセットなしに**テスト間で `Application` を共有すること**。変更された DI 状態がリークします。
- **ユニットテストで実際のネットワークを使用すること。** モックを使用し、実ネットワークは統合テスト / E2E テスト用にとっておいてください。
- **実行順序に依存するテスト。** Vitest は並列実行を行うため、順序依存のテストは将来的に不安定（flaky）になります。

## 関連項目 {#see-also}

- [テストの概要](./index.md) — テストピラミッドと用途別の使い分け
- [統合テストパターン](./integration.md) — `Application.create` のレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントのテスト](./react.md) — `TestNetronProvider` パターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` の基盤となるビルディングブロック
