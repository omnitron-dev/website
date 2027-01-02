---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing パッケージ"
description: "クロスランタイムテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型定義。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイム対応のテストヘルパーです。同一のテストソースコードを **Vitest**（Node）、**`bun:test`**（Bun 上の `bun test`）、および **Deno test** で実行できます。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、および Titan 固有のテスト連携機能を提供します。

`packages/testing/src/` に基づいて検証済みです。

## パッケージ構成 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise・タイマー・イベントヘルパー
- `docker/` — テスト内で Postgres / Redis を起動するためのヘルパー
- `helpers/` — 汎用テストヘルパー
- `performance/` — ベンチマークおよびレイテンシ計測ユーティリティ
- `runtime/` — ランタイムアダプター（Node/Vitest、Bun、Deno）
- `titan/` — Titan 固有のテストユーティリティ（Application、DI オーバーライド）
- `env.ts` — テスト環境ヘルパー
- `errors.ts` — エラーマッチングヘルパー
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

`describe`、`it`、`test`、`expect`、4 つのフック、およびコアとなる `vi` モック機能（`fn`、`spyOn`、`isMockFunction`、およびタイマーメソッド）について、同一のテストコードパスが Node（Vitest 経由）、Bun（`bun:test` 経由）、Deno（`Deno.test` 経由）で変更なしに動作します。これはパッケージのアダプターサーフェステストによって 3 つのランタイムすべてで保証されています（モジュールモックなどの高度な Vitest 専用 API は、引き続き Node/Vitest 固有となります）。

**フェイクタイマーに関する注意点:** `fakeTimers` は Node/Vitest および Deno（`FakeTime`）では動作しますが、**Bun** では `timerUtils` に委譲され、`v0.4.47` 時点ではサイレントな no-op（何もしない処理）として振る舞います（`supportsFakeTimers()` / `skipIfNoFakeTimers()` で確認してください）。ルートのランタイムエクスポートには、`isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers`、および直接アダプターを指定するサブパス `./runtime/vitest`、`./runtime/node`、`./runtime/bun`、`./runtime/deno` も含まれています。

## 型付きモック関数 {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Node、Bun、Deno 間でポータブルな最終呼び出しのアサーションを行うには、`mock.calls.at(-1)` の使用を推奨します。エクスポートされている `MockFunction<T>` インターフェースは `mock.lastCall` を関数（Deno アダプターに合わせて `() => Parameters<T> | undefined`）として型定義しているのに対し、Vitest の `vi.fn()` は `mock.lastCall` を配列プロパティ（`Parameters<T> | undefined`）として公開しているため、`vi.fn()` を直接 `MockFunction<T>` に代入したり `mock.lastCall()` を呼び出したりすると Vitest 上で失敗する点に注意してください。

## 非同期ヘルパー — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

パッケージルートからも再エクスポートされています。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

述語が true になるまでポーリングし、タイムアウト期限に達すると例外をスローします。

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値はタイムアウト 5 秒、間隔 50 ミリ秒、メッセージ `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は、同じチェックを位置引数で指定する関数です。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上の複数イベントを同時に待機し、要求した順序でペイロードを解決します（タイムアウト時や登録失敗時には、`finally` ブロック内で `EventListenerTracker` を介してすべてのタイマーと残存リスナーをクリーンアップします）。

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

リスナーを登録し、1 回の呼び出しでそれらすべてを解除します。テストスイートでリソースリークが起きる一般的な原因は、解除し忘れたリスナーです。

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

`RetryOptions` は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した場合でも 3 回実行されて正常に動作したように見えてしまいます（本ページでは以前 `{ attempts: 3 }` と記載していましたが、このキーは実際にはまったく読み取られません）。

`onRetry(error, attempt)` は試行と試行の間に発火するため、不安定なテスト（flaky test）が単に成功したことだけでなく「なぜリトライしたのか」を出力したい場合に使用するフックとして最適です。

### `createDeferred()` / `defer()` — 外部から解決する Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じ概念に基づく 2 つの形式があり、返されるオブジェクトに違いがあります。

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` はクラスを介さない素の `Deferred<T>`（`{ promise, resolve, reject }`）を返します。`createDeferred()` は `DeferredPromise<T>` を返し、`isSettled` ゲッターという 1 つの機能を追加します。

違いはこれだけであり、直感的な推測とは異なるため明確にしておく価値があります。2 回目の `resolve` が無視される点は「両方」に共通しており、これは通常の Promise のセマンティクスであってクラスが追加する機能ではありません。クラスが追加するのは、Promise を await せずに確定済み（settled）かどうかを確認する機能であり、これはテストで「まだ何も起きていないこと」をアサートする必要があるときに求められます。

その確認が必要でない限りは `defer()` を使用してください。

コールバックが通知する何らかの処理をテストで待機する必要がある場合は、どちらも適切な選択肢です。一方で、条件を単純にポーリングできる場合は誤った選択肢となります。その用途には `waitFor` が用意されており、イベントが一切届かなかった場合でも未解決の Promise が残ることはありません。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` が true を返すまで 1 つのイベントの発行を収集し、その配列で解決します。前述の `waitForEvents` が指定された各イベントを 1 回ずつ待機するのに対し、こちらは 1 つのイベントを条件が満たされる回数まで待機します。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

スリープする代わりに時間を決定論的に進めます（`install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()` を提供します。なお、`setInterval` は再帰的な `setTimeout` によってエミュレートされます）。

## エラー — `errors.ts` {#errors--errorsts}

このパッケージは独自のエラークラスをエクスポートしています。

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` は待機・タイムアウト・イベント関連ヘルパーによってスローされ、`NotFoundError` は `PerfTimer.measure` によってスローされます。`RetryError` は利用側での使用向けにエクスポートされているエラークラスです（`retry()` は `RetryError` でラップするのではなく、`fn` が最後にスローした生のエラーをそのまま再スローします）。

呼び出しが reject されることをアサートするには、`@omnitron-dev/testing/helpers` の `assertRejects` を使用します。

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

第 2 引数には、期待される文字列、正規表現（RegExp）、またはエラーコンストラクタを必ず渡してください（`v0.4.47` には、`expectedError` を省略すると resolve された Promise に対するアサーションエラーが捕捉されて握りつぶされてしまうバグがあります）。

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

網羅的なステートマシンテスト向けには、`verifyFiniteTraces(model, subject, bounds)` が `FiniteTraceModel` に対して有界なアクショントレースを探索し（`readTraceBounds()` が環境の上限値を読み込みます）、`recordTraceReceipt(report)` が検証可能なトレースレシートを出力します。

## Titan 固有の連携ヘルパー — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

プレーンな Nexus `IModule` オブジェクト、プロバイダー、およびモックから `TestContainer` を構築し、コンテナレベルの高速なユニットテストを実行します。

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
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

`TestModule` はさらに `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、`spy()`、`get()`、`resetMocks()`、`clearMocks()`、および `restore()` も公開しています。

:::warning{title="`v0.4.47` における `createTestModule` と `TestModule.createApplication()`"}
- `createTestModule({ modules })` は `Container.loadModule` を直接呼び出します。このメソッドは独自の `module.name` / `module.providers` / `module.imports` フィールドのみを読み取り、`@Module(...)` デコレーターのメタデータを無視します。`@Module` デコレーターが付与されたクラスに対して `new AppModule()` を渡すとプロバイダーが 1 つも登録されず、`.name` を持たない `DynamicModule` 記述子（`DatabaseTestingModule.forTest(...)` や `TitanDatabaseModule.forRoot(...)` など）を渡すと TypeScript の型チェックに失敗し、実行時に `Circular module dependency detected: undefined -> undefined` がスローされます。`@Module` クラスおよび `DynamicModule` を読み込む場合は、`Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`（または `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`）を使用してください。
- `TestModule.createApplication()` はアプリケーションを**起動しません**。また、`v0.4.47` では `Application` の getter 専用プロパティである `container` に再代入しようとして失敗します（ESM の strict モードでは `TypeError` になります）。`createTestModule` は、`mod.getContainer()` を介したコンテナレベルのテスト専用として使用してください。
:::

`testModule()` は、同じ機能を流暢なビルダー API（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）で提供します。

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

`Application` インスタンスそのものを扱いたい場合に使う、より薄いラッパーです（`TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()`、`mock()` も公開しています）。

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` には `v0.4.47` における 2 つの注意点があります。`bootstrap()` は `gracefulShutdown: false` を渡しますが（`Application` 側はこれを無視し、`disableGracefulShutdown` / `processHandlers` を優先します）、`override()` は存在しない `container.bindings` マップを参照します（`TypeError` になります）。モジュールプロバイダーを確実に上書きするには、`app.start()` の前に `new Application({ processHandlers: false, disableGracefulShutdown: true })` と `app.registerModule(...)` および `app.register(token, def, { override: true })` を併用してください。

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData`、および `TestTiming` は、よく使われるデータ構造向けの既製フィクスチャです。詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

### データベーステスト、モック、およびテストハーネス {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` は、データベース、コアサービスのモック、プロセスマネージャースイート、および DI コンテナの検査に向けた高水準のヘルパーもエクスポートしています。

| 分野 | エクスポート |
| --- | --- |
| **データベーステスト** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **サービスモック** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis フィクスチャ** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **プロセスマネージャー** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI ハーネスとアサーション** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI とコンテナユーティリティ** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` との名前衝突"}
`@omnitron-dev/testing/titan` は Nexus 独自の `waitFor(condition, timeout?, interval?)`（位置引数を取り、プレーンな `Error` をスローします）と `createDeferred()`（`isSettled` を持たないプレーンな `{ promise, resolve, reject }`）を再エクスポートします。これらは、`@omnitron-dev/testing` および `@omnitron-dev/testing/async` からエクスポートされる `WaitOptions` ベースの `waitFor` や `DeferredPromise` を返す `createDeferred` とは異なります。
:::

`DatabaseTestingModule.forTest` および `withTestDatabase` の具体的な使用例については、[インテグレーションパターン](./integration.md#database-integration) を参照してください。

## Docker ヘルパー — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

結合テストで実際のサービスが必要な場合は、データベースおよび Redis ヘルパーを使用してください。各ファクトリーは、割り当てられたポートと `cleanup()` メソッドを持つ `DockerContainer` を返します。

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

`port: 'auto'` を指定した場合は、`container.ports.get(6379)` から割り当てられたループバックポートを読み取ります。PostgreSQL および MySQL のレディネスプローブは TCP を使用するため、初期化中の一時的なソケットによってデータベースが準備完了と誤判定されることはありません。カスタムの `waitFor` で `port` と `healthcheck` の両方を指定すると、両方の条件が満たされるまで待機します。

並列テストでは互いに異なるコンテナ名を指定してください。名前が衝突すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップはマネージャーが作成した Docker ID を対象に行われます。テストを既存のネットワークに名前で接続することもできます。そのネットワークの所有権は元の管理側に残ります。

Omnitron リポジトリでは、`pnpm test:ci` が専用の Compose プロジェクトを起動し、ワークスペーススイートを実行したあと、そのプロジェクトのテストリソースを削除します。起動、スイート実行、またはティアダウンのいずれかが失敗すると、ゼロ以外の終了ステータスを返します。同一ホスト上で 2 つのスイートを同時に実行する場合は、ルートの Compose ファイルに記載されているとおり、異なるテストポートを割り当ててください。

`RedisTestManager` はマルチノードトポロジーも構築できます（`createRedisCluster()`、`createRedisSentinel()`、およびライフサイクル管理付きヘルパー `withRedis`、`withRedisCluster`、`withRedisSentinel`）。一方、`DatabaseTestManager` はさらに `createMySQLContainer`、`createMariaDBContainer`、`withPostgres`、`withMySQL` を提供し、`DockerTestManager`（`withContainer` など）がこれらに共通する低水準ドライバーとなっています。

コンテナのコマンドには、空文字列を含むリテラル引数をそのまま保持するため、配列を渡してください（例: `command: ['redis-server', '--save', '']`）。文字列を渡すと意図的に `sh -c` 経由で実行されるため、信頼できない値をその形式へ補間しないでください。Docker の起動は非同期で行われるため、あるノードの起動が別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、ヘルパーは試行されたすべての作成処理の完了を待ち、返されたすべてのノードをクリーンアップして、自身が作成したネットワークを削除します。起動時の失敗とクリーンアップ時の失敗は、両方とも確認できる状態で報告されます。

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

ここでは、複数回の実行から得たパーセンタイル値を用いるのが有効なアプローチです。単一の経過時間（wall-clock）を固定のミリ秒しきい値と比較しても、コードと同じくらいマシンの性能を測ることになってしまいます。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）は、イテレーション全体にわたるヒープの増加を追跡します（正確な測定値を得るには `--expose-gc` を付けて Node を実行してください）。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック用の共有エンドポイントです。テスト実行時に開発者自身の Redis や Postgres に誤って接続しないよう、ポート番号は意図的にデフォルト値とは異なるものに設定されています。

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

すべての値は、対応する環境変数（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB` — いずれも `@omnitron-dev/testing/env` から定数としてもエクスポートされています）で上書きできます。

データベーステストでは固定ポートを繰り返し記述する代わりに、共有の `TEST_POSTGRES_URL` を使用してください。明示的な `TEST_POSTGRES_URL` が優先されますが、既存の CI 変数である `TEST_DATABASE_URL` も共有リゾルバーによって引き続き受け付けられます。`testPostgresUrl(name)` はデータベース名のみを変更し、選択されたサーバー、認証情報、およびクエリオプションをそのまま保持します。そのテストサービスが利用できない場合、Omnitron の PostgreSQL 結合プローブは CI を失敗させます。ローカル実行では該当するスイートがスキップされたものとして報告され、テストインフラストラクチャの起動方法が案内されます。

ワークスペーステストでは Turbo の strict 環境モードを使用します。宣言された `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` の設定はテストプロセスに引き渡され、キャッシュキーにも影響します。Docker の接続設定と一時ディレクトリは明示的に引き渡されます。そのため、カスタムのテストポートを指定すると、パッケージ単体の直接テストでもワークスペース全体のコマンドでも同じエンドポイントが選択されます。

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

> **`loadRuntimeAdapter()` に関する注意:** Node ランタイムアダプターは `global.describe`、`global.test`、`global.it`、`global.expect`、および `global.vi` を参照します。`loadRuntimeAdapter()` を呼び出すスイートでは、Vitest 設定で `globals: true` を有効にする必要があります（または、Node 専用スイートで明示的な Vitest インポートを使用してください）。

テストで globals を有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]` を宣言してください。パッケージ解決は hoisted と isolated の両方の依存関係レイアウトに対応しています。`node_modules/vitest/globals.d.ts` を明示的に include すると、特定のレイアウトを前提とすることになります。Omnitron は `tsconfig.vitest.json` を通じてこれらのオプションを共有しています。インクリメンタルチェックが異なるファイルセットの診断結果を誤って再利用しないよう、テスト用の `tsBuildInfoFile` はビルドキャッシュとは分離してください。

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

同じソースコード、3 つのランタイム、同一のアサーションで動作します。

## ベストプラクティス {#best-practices}

- **複数モジュールにまたがるテストには `createTestModule`（または `TestApplication`）を使用する**: 実際の DI を構成し、`cleanup()` によってクリーンにティアダウンできます。
- **内部ではなく境界でオーバーライドする**: 内部サービスをオーバーライドするのではなく、メーラーなどの外部境界をオーバーライドしてください。
- **適切なデータベースヘルパーを選ぶ**: 高速な SQLite テストには `createTestDatabase({ forceSqlite: true })` または `withTestDatabase` を使用し、実際の Postgres のセマンティクス（RLS、アドバイザリロック、jsonb）に依存する振る舞いには `TEST_POSTGRES_URL` に対する `DatabaseTestingModule.forTest` または `DatabaseTestManager.createPostgresContainer` を使用してください。
- **イベントのアサーションには `waitForEvents` / `createEventSpy` を使い、`setTimeout` は避ける**。
- **`try/catch + expect.fail` の代わりに `assertRejects`（`@omnitron-dev/testing/helpers`）または `assertThrows`（`@omnitron-dev/testing/titan`）を使用する**: より読みやすく、より多くの情報を捕捉できます。

## アンチパターン {#anti-patterns}

- **Promise の解決をスリープで待つこと**: `flushPromises`、`waitFor`、または `waitForCondition` を使用してください。
- **適切なリセットなしにテスト間で `Application` を共有すること**: 変更された DI 状態が漏洩します。
- **ユニットテストで実際のネットワーク通信を行うこと**: モックを使用し、実ネットワークは結合テスト / E2E テストに限定してください。
- **実行順序に依存するテストを書くこと**: Vitest はテストを並列実行するため、順序依存のテストは将来的に不安定（フレーク）になります。

## 関連項目 {#see-also}

- [テスト概要](./index.md) — テストピラミッドと使い分けの指針
- [インテグレーションパターン](./integration.md) — `createTestModule` とデータベースのレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントテスト](./react.md) — `TestNetronProvider` のパターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` の基盤となるビルディングブロック
