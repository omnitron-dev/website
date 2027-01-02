---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing テストユーティリティ"
description: "クロスランタイムのテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型定義。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "89e81b9f1d970243"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイムのテストヘルパーです。同一のテストソースを **Vitest**（Node）、**`bun:test`**（Bun 上の `bun test`）、および **Deno test** で実行できます。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、Titan 固有のテスト連携機能を提供します。

`packages/testing/src/` に対して検証済みです。

## パッケージの内容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise・タイマー・イベントヘルパー
- `docker/` — テストで Postgres / Redis を起動するためのヘルパー
- `helpers/` — 汎用テストヘルパー
- `performance/` — ベンチマークおよびレイテンシ計測ユーティリティ
- `runtime/` — ランタイムアダプター（Node/Vitest、Bun、Deno）
- `titan/` — Titan 固有のテストユーティリティ（Application、DI オーバーライド）
- `env.ts` — テスト環境ヘルパー
- `errors.ts` — エラーマッチングヘルパー
- `globals.d.ts` — Vitest / Jest のグローバル型定義（インポート不要）
:::

## ランタイムの検出 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

同一のテストコードパスが、`describe`、`it`、`test`、`expect`、4 つのフック、およびコアの `vi` モック機能（`fn`、`spyOn`、`isMockFunction`、タイマーメソッド）について、Node（Vitest 経由）、Bun（`bun:test` 経由）、Deno（`Deno.test` 経由）上で変更なしに動作します。これは 3 つのランタイムすべてを対象としたパッケージのアダプターサーフェステストによって保証されています（モジュールモックなどの高度な Vitest 専用 API は、引き続き Node/Vitest 固有となります）。

**フェイクタイマーに関する注意点:** `adapter.fakeTimers` / `adapter.vi` は Node/Vitest および Deno（`FakeTime`）では動作しますが、**Bun** 上では `timerUtils` に委譲され、`v0.4.49` では何も行わないサイレントな no-op として振る舞います。また、`supportsFakeTimers()` / `skipIfNoFakeTimers()` およびルートヘルパーの `timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers` は Node/Vitest 上でのみ検出・動作する点にもご留意ください（Bun と Deno の両方では `false` / `true` / no-op を返します）。ルートのランタイムエクスポートには、このほかに `isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、および直接アダプターサブパスの `./runtime/vitest`、`./runtime/node`、`./runtime/bun`、`./runtime/deno` も含まれます。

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

Node、Bun、Deno 間でポータブルな最終呼び出しアサーションを行うには、`mock.calls.at(-1)` の使用を推奨します。エクスポートされている `MockFunction<T>` インターフェースは `mock.lastCall` を関数（`() => Parameters<T> | undefined`、Deno アダプターに準拠）として型定義していますが、Vitest の `vi.fn()` は `mock.lastCall` を配列プロパティ（`Parameters<T> | undefined`）として公開しているため、`vi.fn()` を直接 `MockFunction<T>` に代入したり `mock.lastCall()` を呼び出したりすると Vitest 上で失敗する点にご注意ください。

## 非同期ヘルパー — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

パッケージルートからも再エクスポートされています。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

述語が true になるまでポーリングし、期限に達した場合は例外をスローします:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値は、タイムアウト 5 秒、間隔 50 ミリ秒、メッセージ `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は同じチェックを位置引数で行う関数です。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上の複数イベントを同時に待機し、要求された順序でそれらのペイロードを解決します（タイムアウト時や登録失敗時には、`finally` 内で `EventListenerTracker` を通じてすべてのタイマーと残存リスナーをクリーンアップします）:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` と `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` は 1 つのイベントのすべてのペイロードを記録し、`{ events, clear }` を返します。`EventCollector` は複数のイベントに対して同様の処理を行い、さらにアサーション機能を追加します:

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

リスナーを登録し、1 回の呼び出しでそれらすべてを削除します — テストスイートでリークが発生する典型的な原因は、誰も解除しなかったリスナーです:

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

`RetryOptions` は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した呼び出しでも 3 回実行されて動作したように見えます — このページでは以前 `{ attempts: 3 }` と記載していましたが、このキーはまったく読み取られません。

`onRetry(error, attempt)` は試行の間に発火します。不安定なテストが単に成功したことだけでなく、なぜリトライしたのかを出力する必要がある場合に使用するフックです。

### `createDeferred()` / `defer()` — 外部から解決される Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じ発想に基づく 2 つの形式であり、違いは戻り値にあります:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` はクラスを使用しない素の `Deferred<T>`（`{ promise, resolve, reject }`）を返します。`createDeferred()` は `DeferredPromise<T>` を返し、これには 1 つだけ追加機能として `isSettled` ゲッターがあります。

違いはそれだけであり、直感的な推測が誤解を招きやすいため明確に述べておく価値があります。2 回目の `resolve` は両方とも無視します — これは通常の Promise のセマンティクスであり、クラスが追加するものではありません。クラスが追加するのは、await せずに Promise が決済（settle）済みかどうかを問い合わせる機能であり、テストで「まだ何も起きていないこと」をアサートする必要があるときに求められます。

その確認が必要ない限り、`defer()` を使用してください。

コールバックが通知する何らかの完了をテストが待機する必要がある場合はどちらも適切な選択ですが、条件を単にポーリングできる場合には不適切です — そのために `waitFor` が用意されており、イベントが一切到達しなくても Promise が宙ぶらりんのまま残ることはありません。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

1 つのイベントの発行を `condition(events)` が true を返すまで収集し、それらを結果として解決します。上記の `waitForEvents` は指定した各イベントを 1 回ずつ待機するのに対し、こちらは 1 つのイベントを条件が求める回数だけ待機します。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

スリープする代わりに、決定論的に時間を進めます（`install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`。なお、`setInterval` は再帰的な `setTimeout` によってエミュレートされます）。

## エラー — `errors.ts` {#errors--errorsts}

パッケージは独自のエラークラスをエクスポートしています:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` は待機・タイムアウト・イベント関連のヘルパーによってスローされ、`NotFoundError` は `PerfTimer.measure` によってスローされます。また、`RetryError` は利用側で使用するためにエクスポートされたエラークラスです（`retry()` は最後のエラーを `RetryError` でラップせず、`fn` がスローした生のエラーをそのまま再スローします）。

呼び出しが拒否（reject）されることをアサートするには、`@omnitron-dev/testing/helpers` の `assertRejects` を使用してください:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

第 2 引数には、期待される文字列、RegExp、または標準の `ErrorConstructor`（`typeof Error`、例: `Error`、`TypeError`）を必ず渡してください（`expectedError` を省略すると、`v0.4.49` のバグにより解決された Promise に対するアサーションエラーが捕捉されて握りつぶされてしまいます。`NotFoundError` のように非標準のコンストラクターパラメーターを持つカスタム `Error` サブクラスの場合は、`await expect(...).rejects.toBeInstanceOf(NotFoundError)` を使用してください）。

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

網羅的なステートマシンテストを行う場合は、`verifyFiniteTraces(model, subject, bounds)` が `FiniteTraceModel` に対して有界のアクショントレースを探索し（`readTraceBounds()` は環境境界を読み取ります）、`recordTraceReceipt(report)` が検証可能なトレースレシートを出力します。

## Titan 固有のグルーコード — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

プレーンな Nexus の `IModule` オブジェクト、プロバイダー、およびモックを使って
高速なコンテナレベルのユニットテストを行うための `TestContainer` を構築します。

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

`TestModule` は `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、
`spy()`、`get()`、`resetMocks()`、`clearMocks()`、および `restore()` も公開しています。

:::warning{title="`v0.4.49` における `createTestModule` と `TestModule.createApplication()`"}
- `createTestModule({ modules })` は `Container.loadModule` を直接呼び出します。このメソッドは
  モジュール自身の `module.name` / `module.providers` / `module.imports` フィールドのみを読み取り、
  `@Module(...)` デコレーターのメタデータを無視します。`@Module` デコレーター付きクラスに対して
  `new AppModule()` を渡すとプロバイダーが 1 つも登録されず、`DatabaseTestingModule.forTest(...)` や
  `TitanDatabaseModule.forRoot(...)` のように `.name` を持たない `DynamicModule` ディスクリプターを渡すと
  TypeScript でエラーになり、実行時には `Circular module dependency detected: undefined -> undefined`
  がスローされます。`@Module` クラスや `DynamicModule` は、
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  （または `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`）
  経由で読み込んでください。
- `TestModule.createApplication()` はアプリケーションを起動**せず**、`v0.4.49` では
  `Application` の getter 専用 `container` プロパティを再代入しようとしてエラーになります
  （ESM strict モードにおける `TypeError`）。`createTestModule` は、`mod.getContainer()` を介した
  コンテナレベルのテスト専用として使用してください。
:::

`testModule()` は、同じ機能を流暢なビルダー（`withModule`、`withProvider`、`withMock`、
`withConfig`、`withAutoMock`）で提供します。

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 本体が必要な場合のより薄いラッパーです（`TestApplication.create(rootModule, options?)`、
`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()`、および `mock()` も公開しています）。

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`v0.4.49` における `TestApplication` の 2 つの注意点にご留意ください。`bootstrap()` は
`gracefulShutdown: false` を渡します（`Application` 側ではこれが無視され、
`disableGracefulShutdown` / `processHandlers` が優先されます）。また、`override()` は
存在しない `container.bindings` マップを参照します（`TypeError`）。モジュールプロバイダーを
クリーンにオーバーライドするには、`app.start()` の前に
`new Application({ processHandlers: false, disableGracefulShutdown: true })` とともに
`app.registerModule(...)` および `app.register(token, def, { override: true })` を使用してください。

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、
`TestData`、および `TestTiming` は、一般的なデータ構造向けの既製フィクスチャです。
詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

### データベーステスト、モック、ハーネス {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` は、データベース、コアサービスのモック、
プロセスマネージャースイート、および DI コンテナ検査向けのより高レベルなヘルパーもエクスポートしています。

| 領域 | エクスポート |
| --- | --- |
| **データベーステスト** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **サービスモック** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis フィクスチャ** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **プロセスマネージャー** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI ハーネスとアサーション** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI とコンテナユーティリティ** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` との名前衝突"}
`@omnitron-dev/testing/titan` は、Nexus 独自の `waitFor(condition, timeout?, interval?)`
（位置引数を取り、プレーンな `Error` をスローします）および `createDeferred()`
（`isSettled` を持たないプレーンな `{ promise, resolve, reject }`）を再エクスポートしています。
これらは `@omnitron-dev/testing` および `@omnitron-dev/testing/async` からエクスポートされる、
`WaitOptions` ベースの `waitFor` と `DeferredPromise` を返す `createDeferred` とは異なります。
:::

`DatabaseTestingModule.forTest` および `withTestDatabase` の具体的な例については、
[統合パターン](./integration.md#database-integration)を参照してください。

## Docker ヘルパー — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

統合テストで実際のサービスが必要な場合は、データベースおよび Redis ヘルパーを使用してください。各ファクトリーは、割り当てられたポートと `cleanup()` メソッドを持つ `DockerContainer` を返します。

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

`port: 'auto'` を指定した場合、割り当てられたループバックポートは `container.ports.get(6379)` から読み取ります。PostgreSQL および MySQL のレディネスプローブは TCP を使用するため、一時的な初期化ソケットによってデータベースが準備完了と判定されることはありません。`port` と `healthcheck` の両方を指定したカスタムの `waitFor` は、両方の条件が満たされるまで待機します。

並列テストにはそれぞれ異なる名前を選択してください。名前が衝突すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップは、マネージャーが作成した Docker ID を対象に行われます。既存のネットワークに名前でアタッチすることもでき、その場合ネットワークは元の所有者に保持されます。

Omnitron リポジトリでは、`pnpm test:ci` が専用の Compose プロジェクトを起動してワークスペーススイートを実行し、終了後にそのプロジェクトのテストリソースを削除します。起動、スイート実行、またはティアダウンに失敗すると、ゼロ以外の終了ステータスを返します。同一ホスト上で 2 つのスイートを実行する場合は、ルートの Compose ファイルに記載されているとおりに異なるテストポートを割り当ててください。

`RedisTestManager` はマルチノードトポロジも構築できます —
`createRedisCluster()`、`createRedisSentinel()`、およびライフサイクル管理付きヘルパー
`withRedis`、`withRedisCluster`、`withRedisSentinel` を提供します。一方、
`DatabaseTestManager` はさらに `createMySQLContainer`、`createMariaDBContainer`、
`withPostgres`、および `withMySQL` を提供し、`DockerTestManager`（`withContainer` など）は
これらが共有する低レベルドライバーです。

コンテナコマンドでは、空文字列を含むリテラル引数をそのまま保持するために配列を渡してください：
`command: ['redis-server', '--save', '']`。文字列を渡すと意図的に `sh -c` を経由して実行されるため、
信頼できない値をその形式に補間しないでください。Docker の起動は非同期で実行されるため、
1 つのノードが別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、
ヘルパーは試行されたすべての作成処理が完了するのを待ち、返されたすべてのノードをクリーンアップして、
独自のネットワークを削除します。起動エラーとクリーンアップエラーは両方とも確認できる状態で残ります。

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

ここでは、反復実行に対するパーセンタイルが有用な指標になります。1 回限りの実時間計測を
固定のミリ秒上限と比較すると、コードだけでなくマシンの性能も測ってしまうことになります。
`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）は
反復間のヒープ増加量を追跡します（正確な計測を行うには `--expose-gc` を付けて Node を実行してください）。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック用の共有エンドポイントです。テスト実行が開発者自身の Redis や Postgres に
誤って到達しないよう、ポートはデフォルトとは意図的に異なる値に設定されています。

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

すべての値は、対応する環境変数で上書き可能です
（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、
`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、
`TEST_POSTGRES_DB` — それぞれ `@omnitron-dev/testing/env` から定数としてもエクスポートされています）。

データベーステストでは固定ポートを繰り返す代わりに、共有の `TEST_POSTGRES_URL` を使用してください。
明示的に設定された `TEST_POSTGRES_URL` が優先されますが、既存の `TEST_DATABASE_URL` CI 変数も
共有リゾルバーで引き続き受け入れられます。`testPostgresUrl(name)` はデータベース名のみを変更し、
選択されたサーバー、認証情報、およびクエリオプションをそのまま保持します。そのテストサービスが
利用できない場合、Omnitron の PostgreSQL 統合プローブは CI を失敗させます。ローカル実行では、
影響を受けるスイートをスキップとして報告し、テストインフラストラクチャの起動方法を案内します。

ワークスペーステストは Turbo の strict 環境変数モードを使用します。宣言された `TEST_*`、
`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` 設定はテストプロセスに渡され、
キャッシュキーに影響します。Docker の接続設定と一時ディレクトリは明示的にパススルーされます。
したがって、カスタムのテストポートを指定すると、パッケージ単体の直接テストでも
ワークスペース全体のコマンドでも同じエンドポイントが選択されます。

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

> **`loadRuntimeAdapter()` に関する注意:** Node ランタイムアダプターは
> `global.describe`、`global.test`、`global.it`、`global.expect`、および
> `global.vi` を参照します。`loadRuntimeAdapter()` を呼び出すスイートでは、
> Vitest 設定で `globals: true` を有効にする必要があります（または Node 専用スイートで
> 明示的な Vitest インポートを使用してください）。

テストで globals を有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]`
を宣言してください。パッケージ解決は hoisted と isolated の両方の依存関係レイアウトを
サポートしています。`node_modules/vitest/globals.d.ts` を明示的に include すると、
どちらか一方のレイアウトを前提とすることになります。Omnitron はこれらのオプションを
`tsconfig.vitest.json` を通じて共有しています。インクリメンタルチェックが別のファイルセットの
診断結果を再利用できないよう、テスト用の `tsBuildInfoFile` はビルドキャッシュとは別に保持してください。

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

同一のソース、3 つのランタイム、同一のアサーションで動作します。

## ベストプラクティス {#best-practices}

- **複数のモジュールに触れるテストには `createTestModule`（または `TestApplication`）を使用してください**
  — 実際の DI を配線し、`cleanup()` によってクリーンにティアダウンを行います。
- **中間ではなく境界でオーバーライドしてください**。オーバーライドすべきはメーラー（外部境界）であり、
  内部サービスではありません。
- **適切なデータベースヘルパーを選択してください:** 高速な SQLite テストには
  `createTestDatabase({ forceSqlite: true })` または `withTestDatabase` を使用し、
  実際の Postgres のセマンティクス（RLS、アドバイザリロック、jsonb）に依存する動作には、
  `TEST_POSTGRES_URL` に対する `DatabaseTestingModule.forTest` または
  `DatabaseTestManager.createPostgresContainer` を使用してください。
- **イベントのアサーションには `waitForEvents` / `createEventSpy` を使用し**、`setTimeout` は避けてください。
- **`try/catch + expect.fail` の代わりに `assertRejects`（`@omnitron-dev/testing/helpers`）
  または `assertThrows`（`@omnitron-dev/testing/titan`）を使用してください** —
  より読みやすく、より多くの情報を捕捉できます。

## アンチパターン {#anti-patterns}

- **Promise の解決をスリープで待つこと。** `flushPromises`、`waitFor`、または
  `waitForCondition` を使用してください。
- **適切なリセットなしにテスト間で `Application` を共有すること。**
  変更された DI の状態がリークします。
- **ユニットテストで実際のネットワークを使用すること。** モックを使用し、実際の通信は
  統合テスト / E2E テスト用に取っておいてください。
- **実行順序に依存するテスト。** Vitest は並列実行を行うため、
  順序に依存するテストは将来的に不安定（flake）になります。

## 関連項目 {#see-also}

- [テスト概要](./index.md) — テストピラミッドと各手法の使い分け
- [統合パターン](./integration.md) — `createTestModule` とデータベースレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントテスト](./react.md) — `TestNetronProvider` パターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` が基盤とする構成要素
