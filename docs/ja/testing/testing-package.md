---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing パッケージ"
description: "クロスランタイム対応のテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型を提供します。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイム対応のテストヘルパーです。同じテストソースを **Vitest**（Node + Bun）と **Deno test** の両方で実行できます。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、および Titan 固有のテスト用グルーコードを提供します。

`packages/testing/src/` を基に検証済みです。

## パッケージ構成 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise + タイマー + イベントヘルパー
- `docker/` — テストで Postgres / Redis を起動するためのヘルパー
- `helpers/` — 汎用テストヘルパー
- `performance/` — ベンチマークおよびレイテンシ計測ユーティリティ
- `runtime/` — ランタイムアダプター（vitest / jest / bun / deno）
- `titan/` — Titan 固有のテストユーティリティ（Application、DI オーバーライド）
- `env.ts` — テスト環境ヘルパー
- `errors.ts` — エラーマッチングヘルパー
- `globals.d.ts` — Vitest / Jest のグローバル型定義（インポート不要）
:::

## ランタイム検出 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

`describe`、`it`、`test`、`expect`、4 つのフック、および `fakeTimers` については、同じテストコードパスを変更なしで Node + Bun（Vitest 経由）および Deno（Deno ネイティブの `Deno.test` 経由）で実行できます。3 つのアダプター間に乖離が生じた場合、パッケージ内のサーフェステストが失敗します。

**モック処理は例外です**。Node と Bun では `vi` を使用し、Deno では `mockFn` を使用します。テスト内でモックを行う場合、その部分はそのままではポータブルではありません。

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

`MockFunction<T>` は `T` の型を保持するため、`mock.calls[0]` は `any[]` ではなく推論されたパラメータータプルになります。

## 非同期ヘルパー — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

パッケージルートからも再エクスポートされています。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

述語が真になるまでポーリングし、期限に達すると例外をスローします。

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値は、タイムアウトが 5 秒、間隔が 50 ミリ秒、メッセージが `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は、同じチェックを位置引数で行う関数です。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上の複数のイベントを同時に待機し、指定した順序でペイロードを解決します。

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` と `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` は 1 つのイベントに対するすべてのペイロードを記録し、`{ events, clear }` を返します。`EventCollector` は複数のイベントに対して同様の処理を行い、さらにアサーション機能を提供します。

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

リスナーを登録し、1 回の呼び出しでそれらをすべて削除します。テストスイートでリークが発生する一般的な原因は、解除し忘れたリスナーです。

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

`RetryOptions` は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した呼び出しでも 3 回実行され、一見動作したかのように見えます（このページでは以前 `{ attempts: 3 }` と記載していましたが、このキーは実際にはまったく読み取られません）。

`onRetry(error, attempt)` は試行と試行の間に発火します。不安定（flaky）なテストで、単に成功したことだけでなく「なぜリトライしたのか」を出力する必要がある場合に使うべきフックです。

### `createDeferred()` / `defer()` — 外部から解決される Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じコンセプトに基づく 2 つの形式があり、違いは返されるオブジェクトにあります。

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` はクラスを使用しない素の `Deferred<T>`（`{ promise, resolve, reject }`）を返します。`createDeferred()` は `DeferredPromise<T>` を返し、これに 1 つだけ追加されるのが `isSettled` ゲッターです。

違いはそれだけであり、一見して推測しがちな動作とは異なるため明確に述べておく価値があります。2 回目の `resolve` は**どちらも**無視します — これはクラスが追加する機能ではなく、通常の Promise のセマンティクスです。このクラスが追加するのは、Promise を await せずに解決済み（settled）かどうかを**問い合わせる**機能であり、テストで「まだ何かが起きていないこと」をアサートする必要がある場合に使用します。

その確認が不要な場合は、`defer()` を使用してください。

コールバックが通知する何かをテストで待機する必要がある場合は、どちらも適切な選択肢です。一方、条件を単純にポーリングできる場合は誤った選択肢になります — その目的には `waitFor` が用意されており、イベントが一切届かなくても Promise が宙ぶらりんのまま残ることがありません。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

1 つのイベントの発行を `condition(events)` が true を返すまで収集し、その後それらを解決します。前述の `waitForEvents` が指定された**各**イベントを 1 回ずつ待つのに対し、こちらは**1 つの**イベントを条件が求める回数だけ待ちます。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

スリープする代わりに、時間を決定論的に進めます。

## エラー — `errors.ts` {#errors--errorsts}

このパッケージは、上記のヘルパーからスローされる独自のエラー型をエクスポートしています。

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

呼び出しが reject されることをアサートするには、`@omnitron-dev/testing/helpers` の `assertRejects` を使用します。

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

文字列、正規表現（RegExp）、またはエラーコンストラクタを受け取ります。

## 汎用ヘルパー — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

網羅的なステートマシンテストには、`verifyFiniteTraces(model, subject, bounds)` が `FiniteTraceModel` に対して境界付きアクショントレースを探索し（`readTraceBounds()` が環境の境界値を読み取ります）、`recordTraceReceipt(report)` が検証可能なトレースレシートを出力します。

## Titan 固有のグルーコード — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

モジュール、プロバイダー、モックを含むコンテナを構築し、そこから `Application` を作成できます。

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

`resetMocks()`、`clearMocks()`、`restore()` はテスト間でモックの状態を管理します。完全なライフサイクルが必要なテストでは、`createApplication()` が起動済みの `Application` を返します。

`testModule()` は、流暢な（fluent）ビルダーで同じことを行います。

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 自体を扱いたい場合の、より薄いラッパーです。

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData`、および `TestTiming` は、一般的な構成向けの既製フィクスチャです。詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

### データベーステスト、モック、およびハーネス {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` は、データベース、コアサービスのモック、プロセスマネージャースイート、DI コンテナ検査のための高レベルなヘルパーもエクスポートしています。

| 領域 | エクスポート |
| --- | --- |
| **データベーステスト** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **サービスモック** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis フィクスチャ** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **プロセスマネージャー** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI ハーネスとアサーション** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

`DatabaseTestingModule.forTest` および `withTestDatabase` の具体的な使用例については、[統合パターン](./integration.md#database-integration)を参照してください。

## Docker ヘルパー — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

統合テストで実際のサービスが必要な場合は、データベースおよび Redis のヘルパーを使用します。各ファクトリーは、割り当てられたポートと `cleanup()` メソッドを持つ `DockerContainer` を返します。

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

`port: 'auto'` を指定した場合、割り当てられたループバックポートを `container.ports.get(6379)` から読み取ります。PostgreSQL および MySQL のレディネスプローブは TCP を使用するため、一時的な初期化ソケットによってデータベースが準備完了と誤判定されることはありません。`port` と `healthcheck` の両方を指定したカスタム `waitFor` は、両方の条件が満たされるまで待機します。

並列テストでは互いに異なる名前を選択してください。名前の衝突が発生すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップは、マネージャーが作成した Docker ID を対象に行われます。名前を指定して既存のネットワークにテストをアタッチすることもできます。そのネットワークは引き続き所有者の管理下に留まります。

Omnitron リポジトリでは、`pnpm test:ci` によって専用の Compose プロジェクトが起動され、ワークスペースのスイートが実行された後、そのプロジェクトのテストリソースが削除されます。起動、スイート実行、またはティアダウンに失敗すると、ゼロ以外の終了ステータスが返されます。同じホスト上で 2 つのスイートを実行する場合は、ルートの Compose ファイルに記載されているとおり、異なるテストポートを割り当ててください。

`RedisTestManager` はマルチノードトポロジー（`createRedisCluster()` および `createRedisSentinel()`）も構築します。`DockerTestManager` は、他の 2 つが使用する低レベルドライバーです。

コンテナコマンドでは、空文字列を含むリテラル引数をそのまま保持するために配列を渡してください（例: `command: ['redis-server', '--save', '']`）。文字列を渡すと意図的に `sh -c` を経由して実行されるため、その形式には信頼できない値を絶対に補間しないでください。Docker の起動は非同期で実行されるため、あるノードが別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、ヘルパーは試行されたすべての作成処理の完了を待ち、返されたすべてのノードをクリーンアップして、独自のネットワークを削除します。起動時のエラーとクリーンアップ時のエラーは両方とも表示されたままになります。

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

ここでは繰り返し実行におけるパーセンタイルを用いるのが有用です。単一の経過時間（wall-clock）計測値を固定のミリ秒上限と比較するだけでは、コードと同じくらいマシンの性能を測ることになってしまいます。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック用の共有エンドポイントです。テスト実行時に開発者自身の Redis や Postgres に接続してしまわないよう、ポートは意図的にデフォルトと異なる値に設定されています。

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

すべての値は、対応する環境変数（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）で上書きできます。

データベーステストでは固定ポートを繰り返すのではなく、共有の `TEST_POSTGRES_URL` を使用してください。明示的に指定された `TEST_POSTGRES_URL` が優先されますが、既存の `TEST_DATABASE_URL` CI 変数も共有リゾルバーによって引き続き受け入れられます。`testPostgresUrl(name)` はデータベース名のみを変更し、選択されたサーバー、認証情報、クエリオプションは保持します。Omnitron の PostgreSQL 統合プローブは、そのテストサービスが利用できない場合 CI で失敗します。ローカル実行では該当スイートがスキップされたと報告され、テストインフラストラクチャの起動方法が表示されます。

ワークスペーステストでは Turbo の厳格な環境変数モード（strict environment mode）を使用します。宣言された `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` の設定はテストプロセスに引き渡され、キャッシュキーに影響します。Docker 接続設定と一時ディレクトリも明示的に引き渡されます。そのため、カスタムテストポートを指定すると、パッケージ単体の直接テストでもワークスペース全体のコマンドでも同じエンドポイントが選択されます。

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

テストでグローバルを有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]` を宣言してください。パッケージ解決はホイスト（hoisted）および分離（isolated）の両方の依存関係レイアウトをサポートしています。`node_modules/vitest/globals.d.ts` を明示的に include すると、特定のレイアウトを前提とすることになります。Omnitron はこれらのオプションを `tsconfig.vitest.json` で共有しています。インクリメンタルチェックが別のファイルセットからの診断結果を再利用しないよう、テスト用の `tsBuildInfoFile` はビルドキャッシュとは別に保持してください。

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

同じソース、3 つのランタイム、同一のアサーションで動作します。

## ベストプラクティス {#best-practices}

- 複数のモジュールにまたがるテストでは **`createTestModule`（または `TestApplication`）を使用します** — 実際の DI を接続し、`cleanup()` によってクリーンに破棄できます。
- **中間ではなく境界でオーバーライドします。** メーラー（外部境界）をオーバーライドし、内部サービスはオーバーライドしないでください。
- **適切なデータベースヘルパーを選択します:** 高速な SQLite テストには `createTestDatabase({ forceSqlite: true })` または `withTestDatabase` を、実際の Postgres セマンティクス（RLS、アドバイザリーロック、jsonb）に依存する動作をテストする場合は `TEST_POSTGRES_URL` に対する `DatabaseTestingModule.forTest` または `DatabaseTestManager.createPostgresContainer` を使用します。
- イベントのアサーションには **`waitForEvents` / `createEventSpy`** を使用し、`setTimeout` は避けてください。
- `try/catch + expect.fail` の代わりに **`assertRejects`（`@omnitron-dev/testing/helpers`）または `assertThrows`（`@omnitron-dev/testing/titan`）を使用します** — 可読性が高く、より多くの情報を取得できます。

## アンチパターン {#anti-patterns}

- **Promise の解決を待つためにスリープすること。** `flushPromises`、`waitFor`、または `waitForCondition` を使用してください。
- **適切なリセットを行わずにテスト間で `Application` を共有すること。** 変更された DI の状態が漏洩します。
- **ユニットテストで実際のネットワークを使用すること。** モックを使用し、実際のネットワーク通信は統合テスト / E2E テストでのみ使用してください。
- **実行順序に依存するテスト。** Vitest は並列実行を行うため、順序に依存するテストは将来的な不安定（フレイキー）の原因になります。

## 関連項目 {#see-also}

- [テストの概要](./index.md) — テストピラミッドと用途別の使い分け
- [統合テストパターン](./integration.md) — `createTestModule` とデータベースのレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントのテスト](./react.md) — `TestNetronProvider` パターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` の基盤となる構成要素
