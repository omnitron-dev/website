---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing パッケージ"
description: "クロスランタイム対応のテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型を提供します。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "679bcfcc3f9f0159"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイム対応のテストヘルパーです。同一のテストソースを **Vitest**（Node）、**`bun:test`**（Bun 上の `bun test`）、および **Deno test** で実行できます。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、そして Titan 固有のテスト連携機能を提供します。

`packages/testing/src/` を基に検証済みです。

## パッケージ構成 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise・タイマー・イベントヘルパー
- `docker/` — テストで Postgres / Redis を起動するためのヘルパー
- `helpers/` — 汎用テストヘルパー
- `performance/` — ベンチマークおよびレイテンシ計測ユーティリティ
- `runtime/` — ランタイムアダプター（Node/Vitest、Bun、Deno）
- `titan/` — Titan 固有のテストユーティリティ（Application、DI オーバーライド）
- `env.ts` — テスト環境ヘルパー
- `errors.ts` — エラー検証ヘルパー
- `globals.d.ts` — Vitest / Jest グローバル型定義（インポート不要）
:::

## ランタイム検出 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

`describe`、`it`、`test`、`expect`、4つのフック、およびコアの `vi` モック機能（`fn`、`spyOn`、`isMockFunction`、タイマーメソッド）について、同一のテストコードパスが Node（Vitest 経由）、Bun（`bun:test` 経由）、Deno（`Deno.test` 経由）で変更なしに動作します。これは3つのランタイムすべてにわたるパッケージのアダプターサーフェステストによって保証されています。（モジュールモックなど、Vitest 専用の高度な API は引き続き Node/Vitest 固有です。）

**フェイクタイマーに関する注意点:** `fakeTimers` は Node/Vitest および Deno（`FakeTime`）では動作しますが、**Bun** では `fakeTimers` が `timerUtils` に委譲され、`v0.4.45` ではサイレントな no-op として動作します（`supportsFakeTimers()` / `skipIfNoFakeTimers()` で確認してください）。ルートのランタイムエクスポートには、`isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers`、および直接のアダプターサブパスである `./runtime/vitest`、`./runtime/node`、`./runtime/bun`、`./runtime/deno` も含まれます。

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

述語が true になるまでポーリングし、期限に達すると例外をスローします：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値は、タイムアウト 5 秒、間隔 50 ms、メッセージ `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は、位置引数で同じチェックを行います。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上で複数のイベントを同時に待機し、要求された順序でそれらのペイロードとともに解決します（タイムアウトまたは登録失敗時には、`finally` 内で `EventListenerTracker` を介してすべてのタイマーと残りのリスナーをクリーンアップします）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` と `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` は1つのイベントに対するすべてのペイロードを記録し、`{ events, clear }` を返します。`EventCollector` は複数のイベントに対して同様の処理を行い、さらにアサーション機能を追加します：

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

リスナーを登録し、1回の呼び出しでそれらすべてを削除します。テストスイートでリークが発生する一般的な原因は、解除されずに残ったリスナーです：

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

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した呼び出しでも3回実行され、正常に動作したように見えてしまいます。このページでは以前 `{ attempts: 3 }` と記載していましたが、これはまったく読み取られません。

`onRetry(error, attempt)` は試行の間に呼び出されます。不安定なテストが単に成功したことだけでなく、「なぜ」リトライしたのかを出力する必要がある場合に使用するフックです。

### `createDeferred()` / `defer()` — 外部から解決される Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じアイデアに基づく2つの形式であり、違いは戻り値にあります：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` はクラスを持たない素の `Deferred<T>` — `{ promise, resolve, reject }` を返します。`createDeferred()` は `DeferredPromise<T>` を返し、これに1つの要素、すなわち `isSettled` ゲッターが追加されます。

違いはそれだけであり、直感的な推測は誤りになりやすいため、明確に述べておく価値があります。2回目の `resolve` は**両方**で無視されますが、これはクラスが追加する機能ではなく通常の Promise のセマンティクスです。このクラスが追加するのは、Promise を await せずに確定（settled）したかどうかを**問い合わせる**機能であり、テストで「何かがまだ起きていないこと」をアサートする必要があるときに求められます。

その確認が必要でない限り、`defer()` を使用してください。

どちらも、コールバックが通知する何かをテストで待機しなければならない場合には適切な選択ですが、条件を単にポーリングできる場合には誤った選択です。その目的には `waitFor` が用意されており、イベントが一度も到着しなくても Promise が未解決のまま残ることはありません。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` が true を返すまで1つのイベントの発行を収集し、その後それらとともに解決します。上記の `waitForEvents` は指定された**各**イベントを1つずつ待機しますが、こちらは条件が求める数だけ**1つの**イベントを待機します。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

スリープする代わりに、時間を決定論的に進めます（`install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`。なお、`setInterval` は再帰的な `setTimeout` を介してエミュレートされます）。

## エラー — `errors.ts` {#errors--errorsts}

このパッケージは独自のエラークラスをエクスポートしています：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` は待機、タイムアウト、およびイベントヘルパーによってスローされます。`NotFoundError` は `PerfTimer.measure` によってスローされます。また、`RetryError` は利用側が使うためにエクスポートされたエラークラスです（`retry()` は `RetryError` でラップせず、`fn` がスローした最後の生のエラーをそのまま再スローします）。

呼び出しがリジェクトされることをアサートするには、`@omnitron-dev/testing/helpers` の `assertRejects` を使用します：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

第2引数には、期待される文字列、RegExp、またはエラーコンストラクタを必ず渡してください（`expectedError` を省略すると、`v0.4.45` のバグにより、解決された Promise のアサーションエラーが捕捉されて握りつぶされてしまいます）。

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

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

網羅的なステートマシンテストには、`verifyFiniteTraces(model, subject, bounds)` が `FiniteTraceModel` に対して有界のアクショントレースを探索し（`readTraceBounds()` が環境境界を読み取ります）、`recordTraceReceipt(report)` が検証可能なトレースレシートを書き出します。

## Titan 固有の連携ユーティリティ — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

モジュール、プロバイダー、モックを含むコンテナを構築し、そこから `Application` を作成できます：

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects `IModule` instances (e.g. `new AppModule()`), not bare
    // `@Module` class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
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

`TestModule` は `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、`spy()`、`get()`、`resetMocks()`、`clearMocks()`、および `restore()` も公開しています。

:::warning{title="`v0.4.45` における `TestModule.createApplication()`"}
`createApplication()` はアプリケーションを**起動しません**。また、`v0.4.45` では `Application` のゲッター専用プロパティである `container` を再代入しようとします（ESM strict モードで `TypeError: Cannot set property container of #<Application> which has only a getter` がスローされます）。`createTestModule` は `mod.getContainer()` を介したコンテナレベルのテスト専用とし、テストで完全な `Application` ライフサイクルが必要な場合は `Application.create({ modules, providers, disableGracefulShutdown: true })` を使用してください。
:::

`testModule()` は流暢なビルダー（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）を備えた同等の機能です：

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 自体が必要な場合のより薄いラッパーです（`TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()`、`mock()` も公開しています）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` には `v0.4.45` における2つの注意点があります。`bootstrap()` は `gracefulShutdown: false` を渡しますが（`Application` はこれを無視し、`disableGracefulShutdown` / `processHandlers` を優先します）、`override()` は存在しない `container.bindings` マップにアクセスします（`TypeError`）。代わりに、`Application.create({ modules, providers })` 経由でオーバーライドを渡してください。

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData`、および `TestTiming` は、一般的な形状向けの既製フィクスチャです。詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

### データベーステスト、モック、ハーネス {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` は、データベース、コアサービスのモック、プロセスマネージャースイート、DI コンテナ検査のための高レベルヘルパーもエクスポートしています：

| 領域 | エクスポート |
| --- | --- |
| **データベーステスト** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **サービスモック** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis フィクスチャ** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **プロセスマネージャー** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI ハーネス＆アサーション** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI ＆コンテナユーティリティ** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` との名前衝突"}
`@omnitron-dev/testing/titan` は、Nexus 独自の `waitFor(condition, timeout?, interval?)`（位置引数、プレーンな `Error` をスロー）と `createDeferred()`（`isSettled` を持たないプレーンな `{ promise, resolve, reject }`）を再エクスポートします。これらは、`@omnitron-dev/testing` および `@omnitron-dev/testing/async` からエクスポートされる `WaitOptions` ベースの `waitFor` や `DeferredPromise` を返す `createDeferred` とは異なります。
:::

具体的な `DatabaseTestingModule.forTest` および `withTestDatabase` の例については、[統合パターン](./integration.md#database-integration) を参照してください。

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

`port: 'auto'` を指定した場合、`container.ports.get(6379)` から割り当てられたループバックポートを読み取ります。PostgreSQL および MySQL のレディネスプローブは TCP を使用するため、一時的な初期化ソケットによってデータベースが準備完了と判定されることはありません。`port` と `healthcheck` の両方を指定したカスタム `waitFor` は、両方の条件が満たされるまで待機します。

並列テストでは重複しない名前を選択してください。名前が衝突すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップは、マネージャーが作成した Docker ID を対象として実行されます。既存のネットワークに名前でテストを接続することもできます。そのネットワークは所有者側で保持されます。

Omnitron リポジトリでは、`pnpm test:ci` によって専用の Compose プロジェクトが起動され、ワークスペーススイートが実行された後、そのプロジェクトのテストリソースが削除されます。起動、スイート、またはティアダウンが失敗すると、0 以外の終了ステータスが返されます。同じホスト上で 2 つのスイートを実行する場合は、ルートの Compose ファイルに記載されているとおり、異なるテストポートを割り当ててください。

`RedisTestManager` は、`createRedisCluster()`、`createRedisSentinel()`、およびマネージドライフサイクルヘルパーの `withRedis`、`withRedisCluster`、`withRedisSentinel` といったマルチノードトポロジも構築します。一方、`DatabaseTestManager` はさらに `createMySQLContainer`、`createMariaDBContainer`、`withPostgres`、`withMySQL` を提供し、`DockerTestManager`（`withContainer` など）はこれらが共有する低レベルドライバーです。

コンテナコマンドについては、`command: ['redis-server', '--save', '']` のように空文字列を含むリテラル引数を保持するために配列を渡してください。文字列を渡すと意図的に `sh -c` を経由して実行されるため、信頼できない値をその形式で補間しないでください。Docker の起動は非同期で実行されるため、あるノードが別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、ヘルパーは試行されたすべての作成の完了を待ち、返されたすべてのノードをクリーンアップして、自身のネットワークを削除します。起動の失敗とクリーンアップの失敗は両方とも可視化されたままになります。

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

ここでは、複数回の実行にわたるパーセンタイルが有用な指標となります。1 回の実経過時間（wall-clock）の計測値を固定のミリ秒の上限と比較するだけでは、コードと同様にマシンの性能を測ることになってしまいます。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）は、イテレーション全体でのヒープの増加を追跡します（正確な計測値を得るには、`--expose-gc` を付けて Node を実行してください）。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック用の共有エンドポイントです。テスト実行時に開発者自身の Redis や Postgres に接続されないよう、ポートはデフォルト値から意図的に変更されています。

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

すべての値は、対応する環境変数（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB` — それぞれ `@omnitron-dev/testing/env` からも定数としてエクスポートされています）を通じて上書きできます。

データベーステストでは、固定ポートを繰り返し指定するのではなく、共有の `TEST_POSTGRES_URL` を使用してください。明示的な `TEST_POSTGRES_URL` が優先されますが、既存の `TEST_DATABASE_URL` CI 変数も共有リゾルバーで引き続き受け入れられます。`testPostgresUrl(name)` はデータベース名のみを変更し、選択されたサーバー、認証情報、およびクエリオプションを保持します。Omnitron の PostgreSQL 統合プローブは、そのテストサービスが利用できない場合に CI を失敗させます。ローカル実行では、影響を受けるスイートをスキップとして報告し、テストインフラストラクチャの起動方法を説明します。

ワークスペーステストでは Turbo の strict environment モードが使用されます。宣言された `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` の設定はテストプロセスに到達し、キャッシュキーに影響します。Docker 接続設定と一時ディレクトリは明示的にパススルーされます。そのため、カスタムのテストポートを指定すると、直接のパッケージテストでもワークスペース全体のコマンドでも同じエンドポイントが選択されます。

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
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **`loadRuntimeAdapter()` に関する注意:** Node ランタイムアダプターは `global.describe`、`global.test`、`global.it`、`global.expect`、および `global.vi` を読み取ります。`loadRuntimeAdapter()` を呼び出すスイートでは、Vitest 設定で `globals: true` を有効にする必要があります（または、Node 専用スイートで明示的な Vitest インポートを使用してください）。

テストでグローバル変数を有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]` を宣言してください。パッケージ解決は hoisted と isolated の両方の依存関係レイアウトをサポートしていますが、明示的な `node_modules/vitest/globals.d.ts` の include は特定のレイアウトを前提とします。Omnitron は `tsconfig.vitest.json` を通じてこれらのオプションを共有しています。インクリメンタルチェックが別のファイルセットの診断を再利用できないよう、テストの `tsBuildInfoFile` はビルドキャッシュとは別に保持してください。

## クロスランタイムテスト — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

次のコマンドで実行します。

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同じソース、3 つのランタイム、同一のアサーションです。

## ベストプラクティス {#best-practices}

- **複数モジュールに触れるテストには `createTestModule`（または `TestApplication`）を使用する** — 実際の DI を配線し、`cleanup()` を通じてクリーンにティアダウンします。
- **中間ではなく境界でオーバーライドする**。メーラー（外部境界）をオーバーライドし、内部サービスはオーバーライドしないでください。
- **適切なデータベースヘルパーを選択する:** 高速な SQLite テストには `createTestDatabase({ forceSqlite: true })` または `withTestDatabase` を使用します。動作が実際の Postgres セマンティクス（RLS、アドバイザリーロック、jsonb）に依存する場合は、`TEST_POSTGRES_URL` に対して `DatabaseTestingModule.forTest` を使用するか、`DatabaseTestManager.createPostgresContainer` を使用します。
- **イベントのアサーションには `waitForEvents` / `createEventSpy` を使用し**、`setTimeout` は避けてください。
- **`try/catch + expect.fail` の代わりに `assertRejects`（`@omnitron-dev/testing/helpers`）または `assertThrows`（`@omnitron-dev/testing/titan`）を使用する** — 可読性が高く、より多くの情報を取得できます。

## アンチパターン {#anti-patterns}

- **Promise の解決を待つためにスリープすること。** `flushPromises`、`waitFor`、または `waitForCondition` を使用してください。
- **適切なリセットを行わずにテスト間で `Application` を共有すること。** 変更された DI の状態がリークします。
- **ユニットテストで実際のネットワークを使用すること。** モックを使用し、実際のネットワークは統合テスト / E2E テスト用に残してください。
- **実行順序に依存するテスト。** Vitest は並列実行を行うため、順序に依存するテストは将来的な不安定（flaky）なテストの原因になります。

## 関連項目 {#see-also}

- [テストの概要](./index.md) — テストピラミッドと使い分け
- [統合パターン](./integration.md) — `createTestModule` とデータベースのレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントのテスト](./react.md) — `TestNetronProvider` パターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` の基盤となるビルディングブロック
