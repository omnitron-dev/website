---
sidebar_position: 2
id: "ja/testing/testing-package"
slug: "/ja/docs/testing/testing-package"
title: "@omnitron-dev/testing パッケージ"
description: "クロスランタイム対応のテストユーティリティ — 非同期ヘルパー、ランタイムアダプター、モック型定義を提供します。"
locale: "ja"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

クロスランタイム対応のテストヘルパーです。同じテストソースを **Vitest**（Node + Bun）と **Deno test** の両方で実行できます。型付きモックプリミティブ、非同期ヘルパー、ランタイム検出、および Titan 固有のテスト連携機能を提供します。

`packages/testing/src/` に対して検証済みです。

## パッケージの構成 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — テスト用の Promise・タイマー・イベントヘルパー
- `docker/` — テストで Postgres / Redis を起動するためのヘルパー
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

`describe`、`it`、`test`、`expect`、4つのフック、および `fakeTimers` については、同じテストコードパスを変更なしで Node + Bun（Vitest 経由）と Deno（Deno ネイティブの `Deno.test` 経由）で実行できます。パッケージ内のサーフェステストにより、これら3つのアダプター間で差異が生じた場合は失敗するようになっています。

**モック機能は例外です**：Node と Bun では `vi` を使用し、Deno では `mockFn` を使用します。テストでモックを使用する場合、その部分は記述したままではランタイム間で移植できません。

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

`MockFunction<T>` は `T` の型を保持するため、`mock.calls[0]` は `any[]` ではなく推論されたパラメーターのタプル型になります。

## 非同期ヘルパー — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

パッケージルートからも再エクスポートされています。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

述語が true になるまでポーリングし、期限に達すると例外をスローします。

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

デフォルト値は、タイムアウトが 5 秒、間隔が 50 ms、メッセージが `'Condition not met'` です。`waitForCondition(fn, timeout, interval)` は、位置引数で同じチェックを行います。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

エミッター上の複数のイベントを同時に待機し、指定した順序でそれぞれのペイロードを返して解決します。

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` と `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` は1つのイベントに対するすべてのペイロードを記録し、`{ events, clear }` を返します。`EventCollector` は複数のイベントに対して同様の記録を行い、アサーション機能を追加します。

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

リスナーを登録し、1回の呼び出しですべてのリスナーを削除します。テストスイートでリソースリークが起きる一般的な原因は、解除し忘れたリスナーです。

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

`RetryOptions` は `{ retries?, delay?, backoff?, onRetry? }` です。`retries` のデフォルトは 3 であるため、認識されないキーを渡した呼び出しでも3回実行され、一見動作したように見えてしまいます（このページでは以前、実際にはまったく読み取られない `{ attempts: 3 }` を記載していました）。

`onRetry(error, attempt)` は試行と試行の間に呼び出されます。不安定なテスト（flaky test）で単に成功しただけでなく「なぜリトライしたのか」を出力する必要がある場合に、このフックを使用します。

### `createDeferred()` / `defer()` — 外部から解決する Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同じ仕組みの2つの形態であり、違いは戻り値にあります。

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` は素の `Deferred<T>`（`{ promise, resolve, reject }`、クラスなし）を返します。`createDeferred()` は `DeferredPromise<T>` を返し、これに1つだけ機能を追加します：`isSettled` ゲッターです。

違いはこれだけであり、直感的な推測が外れやすいため明記しておく価値があります。2回目の `resolve` は**どちらも**無視します。これはクラスが追加する機能ではなく、通常の Promise のセマンティクスです。クラスが追加するのは、Promise を `await` せずに決済済み（settled）かどうかを問い合わせる機能であり、テストで「何かがまだ発生していないこと」をアサートする必要がある場合に必要となります。

その確認が必要ない場合は、`defer()` を使用してください。

テストでコールバックが通知する処理を待つ必要がある場合はどちらを使っても適切ですが、単に条件をポーリングできる場合には不適切です。その用途には `waitFor` が用意されており、イベントが到着しなかった場合に未解決の Promise が宙吊りになるのを防げます。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` が true を返すまで1つのイベントの発生を収集し、収集したイベントの配列で解決します。前述の `waitForEvents` が指定された各イベントを1回ずつ待機するのに対し、こちらは1つのイベントを条件が求める回数だけ待機します。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

実際にスリープする代わりに、時間を決定論的に進めます。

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

文字列、RegExp、またはエラーコンストラクタを受け取ります。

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

網羅的なステートマシンテストでは、`verifyFiniteTraces(model, subject, bounds)` が `FiniteTraceModel` に対して境界付きのアクショントレースを探索し（`readTraceBounds()` が環境の境界値を読み取ります）、`recordTraceReceipt(report)` が検証可能なトレースレシートを出力します。

## Titan 固有のテスト連携 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

モジュール、プロバイダー、モックを備えたコンテナを構築し、そこから `Application` を生成できます。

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

`resetMocks()`、`clearMocks()`、`restore()` はテスト間のモック状態を管理します。テストで完全なライフサイクルが必要な場合は、`createApplication()` が起動済みの `Application` を返します。

`testModule()` は、流れるようなビルダー（fluent builder）形式で同じ機能を提供します。

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 本体が必要な場合に使う、より薄いラッパーです。

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### フィクスチャ {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData`、および `TestTiming` は、一般的なデータ構造向けに用意された既製のフィクスチャです。詳細は `packages/testing/src/titan/test-fixtures.ts` を参照してください。

### データベーステスト、モック、およびテストハーネス {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` は、データベース、コアサービスのモック、プロセスマネージャーのテストスイート、DI コンテナの検査用高レベルヘルパーもエクスポートしています。

| 分野 | エクスポート |
| --- | --- |
| **データベーステスト** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **サービスモック** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis フィクスチャ** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **プロセスマネージャー** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI ハーネスとアサーション** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

`DatabaseTestingModule.forTest` と `withTestDatabase` の具体的な使用例については、[統合パターン](./integration.md#database-integration)を参照してください。

## Docker ヘルパー — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

結合テストで実際のサービスが必要な場合は、データベースおよび Redis ヘルパーを使用してください。各ファクトリは、割り当てられたポートと `cleanup()` メソッドを持つ `DockerContainer` を返します。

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

`port: 'auto'` を指定した場合、割り当てられたループバックポートは `container.ports.get(6379)` から読み取ります。PostgreSQL および MySQL のレディネスプローブには TCP を使用しているため、一時的な初期化ソケットによってデータベースが準備完了と誤認されることはありません。`port` と `healthcheck` の両方を指定したカスタムの `waitFor` は、両方の条件が満たされるまで待機します。

並列テストでは重複しないコンテナ名を選択してください。名前の衝突が発生すると、ヘルパーが既存のコンテナに触れる前に失敗します。クリーンアップ処理は、マネージャーが作成した Docker ID を対象に行われます。テストを既存のネットワークに名前で接続することもでき、そのネットワークは所有者の管理下に留まります。

Omnitron リポジトリでは、`pnpm test:ci` によって専用の Compose プロジェクトが起動され、ワークスペースのテストスイートが実行された後、そのプロジェクトのテストリソースが削除されます。起動、スイート実行、またはティアダウンが失敗すると、0 以外の終了ステータスが返されます。同一ホスト上で2つのスイートを同時に実行する場合は、ルートの Compose ファイルの記載に従って異なるテストポートを割り当ててください。

`RedisTestManager` はマルチノードトポロジ（`createRedisCluster()` および `createRedisSentinel()`）も構築でき、`DockerTestManager` は他の2つが内部で使用する低レベルドライバーです。

コンテナのコマンドでは、空文字列を含むリテラル引数を保持するために配列を渡してください（例：`command: ['redis-server', '--save', '']`）。文字列で渡すと意図的に `sh -c` 経由で実行されるため、信頼できない値をその形式に補間しないでください。Docker の起動は非同期で行われるため、あるノードが別のノードのレディネスチェックをブロックすることはありません。クラスターの作成に失敗した場合、ヘルパーは試行中のすべての作成処理を待機し、返されたすべてのノードをクリーンアップして、自身が作成したネットワークを削除します。起動時の失敗とクリーンアップ時の失敗は、ともに可視化された状態で保持されます。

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

ここでは繰り返し実行に基づくパーセンタイル値が有効な指標となります。単一のウォールクロック計測値を固定のミリ秒しきい値と比較すると、コードだけでなく実行マシンの性能まで測ってしまうためです。

## 環境変数ヘルパー — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

テストスタック用の共有エンドポイントです。テスト実行時に開発者自身の Redis や Postgres に接続してしまわないよう、ポート番号は意図的にデフォルト値と変えてあります。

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

データベーステストでは固定のポートを繰り返し指定するのではなく、共有の `TEST_POSTGRES_URL` を使用してください。明示的に指定された `TEST_POSTGRES_URL` が優先され、既存の CI 用変数である `TEST_DATABASE_URL` も共有リゾルバーによって引き続き受け入れられます。`testPostgresUrl(name)` はデータベース名のみを変更し、選択されたサーバー、認証情報、およびクエリオプションを保持します。Omnitron の PostgreSQL 統合プローブは、そのテストサービスが利用できない場合に CI を失敗させます。ローカル実行では該当スイートがスキップされたものとして報告され、テストインフラストラクチャの起動方法が表示されます。

ワークスペースのテストでは Turbo の strict environment モードを使用します。宣言された `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME`、および `USE_MOCK_REDIS` の設定はテストプロセスに引き継がれ、キャッシュキーに影響します。Docker 接続設定や一時ディレクトリは明示的に引き継がれます。そのため、カスタムのテストポートを指定すると、パッケージ単位の直接テストでもワークスペース全体のコマンドでも同じエンドポイントが選択されます。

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

> **`loadRuntimeAdapter()` に関する注意：** Node ランタイムアダプターは `global.describe`、`global.test`、`global.it`、`global.expect`、および `global.vi` を参照します。`loadRuntimeAdapter()` を呼び出すスイートでは、Vitest 設定で `globals: true` を有効にする必要があります（または、Node 専用スイートで明示的な Vitest インポートを使用してください）。

テストでグローバルを有効にする場合は、TypeScript 設定で `"types": ["node", "vitest/globals"]` を宣言してください。パッケージ解決は hoisted レイアウトと isolated レイアウトの両方をサポートしています。`node_modules/vitest/globals.d.ts` を明示的に include すると、特定のレイアウトを前提とすることになります。Omnitron はこれらのオプションを `tsconfig.vitest.json` で共有しています。インクリメンタルチェックが別のファイルセットの診断情報を再利用しないよう、テスト用の `tsBuildInfoFile` はビルドキャッシュとは別に保持してください。

## クロスランタイムテスト — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

以下のコマンドで実行します:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同じソース、3つのランタイムで、同一のアサーションが動作します。

## ベストプラクティス {#best-practices}

- 複数のモジュールにまたがるテストには **`createTestModule`（または `TestApplication`）を使用してください** — 実際の DI を接続し、`cleanup()` によってクリーンにティアダウンします。
- 中間ではなく**境界でオーバーライドしてください**。メーラー（外部境界）をオーバーライドし、内部サービスはオーバーライドしないでください。
- **適切なデータベースヘルパーを選択してください:** 高速な SQLite テストには `createTestDatabase({ forceSqlite: true })` または `withTestDatabase` を使用し、動作が実際の Postgres のセマンティクス（RLS、アドバイザリーロック、jsonb）に依存する場合は `TEST_POSTGRES_URL` に対する `DatabaseTestingModule.forTest` または `DatabaseTestManager.createPostgresContainer` を使用します。
- イベントのアサーションには **`waitForEvents` / `createEventSpy`** を使用し、`setTimeout` は避けてください。
- `try/catch + expect.fail` の代わりに **`assertRejects`（`@omnitron-dev/testing/helpers`）または `assertThrows`（`@omnitron-dev/testing/titan`）を使用してください** — より読みやすく、より多くの情報を取得できます。

## アンチパターン {#anti-patterns}

- **Promise の解決をスリープで待つこと。** `flushPromises`、`waitFor`、または `waitForCondition` を使用してください。
- 適切なリセットを行わずに**テスト間で `Application` を共有すること。** 変更された DI 状態がリークします。
- **ユニットテストで実際のネットワークを使用すること。** モックを使用し、実際のネットワークは統合テストや E2E テストでのみ使用してください。
- **実行順序に依存するテストを書くこと。** Vitest は並列実行するため、順序に依存したテストは将来的に不安定（フレーク）になる原因となります。

## 関連項目 {#see-also}

- [テストの概要](./index.md) — テストピラミッドと用途ごとの使い分け
- [統合テストパターン](./integration.md) — `createTestModule` とデータベースのレシピ
- [クロスランタイムテスト](./cross-runtime.md) — Node + Bun + Deno
- [React コンポーネントテスト](./react.md) — `TestNetronProvider` のパターン
- [common — Promise ヘルパー](../utilities/common.md#promise-helpers) — `testing` の基盤となるビルディングブロック
