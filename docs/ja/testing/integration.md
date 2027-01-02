---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "統合テストのパターン"
description: "実際の Application とフェイクの境界を用いた、スケーラブルなテストレシピ集です。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# 統合テストのパターン {#integration-patterns}

バグの約 70% は統合レイヤーに潜んでいます。モジュール同士は実際の DI で接続しつつ、外部サービス（DB、メーラー、決済プロバイダー、S3）はフェイクに置き換えます。これは最も S/N 比（シグナル対ノイズ比）の高いテストレイヤーです。

## 基本パターン {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

構成要素は以下のとおりです。

- **`registerModule` と `app.register(..., { override: true })` を併用した `Application`** は、`@Module` デコレーター付きクラスや `DynamicModule` ファクトリ（`forRoot`、`forTest`）を、完全な DI およびライフサイクルフックとともに接続します。`@omnitron-dev/testing/titan` の `createTestModule` は、プレーンな Nexus `IModule` オブジェクト（例: `createModule({ name, providers, imports })`）およびコンテナのみのプロバイダー上書きにのみ使用してください。`createTestModule` は `Container.loadModule` を直接呼び出すため、`@Module` デコレーターのメタデータや `.name` プロパティを持たない `DynamicModule` ディスクリプターを読み取りません（[`createTestModule` の注意点](./testing-package.md#createtestmoduleoptions--testmodule) を参照してください）。
- **`app.register(token, definition, { override: true })`** は、`app.start()` の前に外部境界のサービスを置き換えます。（`Application.create({ modules, providers })` に `providers` を渡すと `{ override: true }` なしで追加のルートプロバイダーが登録されるため、モジュールがそのトークンをすでに登録している場合は `DuplicateRegistrationError` がスローされます。）
- **`app.resolve(...)`** はフェイクを含む任意のプロバイダーを取得できるため、テストで何が呼び出されたかを検証できます。
- **`app.stop()`** はコンテナを破棄し、ティアダウンフックをクリーンに実行します。

トランザクション分離はこの API には含まれていません。モジュールが解決するコネクションの前後で独自の `beforeEach`/`afterEach` を構成するか、各ワーカーに専用のデータベースを割り当ててください（後述）。

## フェイクのパターン {#fake-patterns}

### フェイクメーラー {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

呼び出しを記録するだけです。アクションの実行後に `sent` に対してアサーションを行います。

### フェイククロック {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**にはフェイクタイマーを使用してください。実際のクロックを使うと、テストが遅くなり不安定（flaky）になります。

### 外部 HTTP のスタブ化 {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) はアプリケーションコードを変更することなく、ネットワークレイヤーでリクエストをインターセプトします。

## データベースの分離とクリーンアップ {#transaction-rollback-in-detail}

テストスイートで再現可能なスキーマのクリーンアップ、シード投入、またはスイートごとに分離されたスキーマが必要な場合は、`@omnitron-dev/testing/titan` の `DatabaseTestingModule.forTest(...)` と `DatabaseTestingService` を使用してください。

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

テストフック内で `await dbTesting.beforeEach()` と `await dbTesting.afterEach()` を呼び出してテスト間でテーブルをクリーンアップおよび必要に応じて再シードし、ティアダウンで `await dbTesting.afterAll()` を呼び出します。テストが独自の PostgreSQL クエリをトランザクションでラップしている場合は、`dbTesting.createSavepoint('sp1')` と `dbTesting.rollbackToSavepoint('sp1')` を使うことで、データベース全体を truncate せずにネストされた変更をロールバックできます。`assertDatabaseHas`、`assertDatabaseMissing`、`assertDatabaseCount` は `Promise<boolean>` を返し、単独では例外をスローしないため、必ず `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` でラップしてください。

**注意点**: トランザクションスコープの分離は同じコネクション上のクエリのみを対象とします。複数のコネクションにまたがるテストでは、トランザクション間の未コミットの書き込みを参照できません。そのようなテストは E2E に移行するか、`Promise<{ module, service?, cleanup }>` を返す `DatabaseTestingModule.createIsolatedModule()` を `await` してください。

## ライフサイクルテスト {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

ライフサイクルの実行順序、フックの発火、およびクリーンアップの破棄処理を検証します。

## データベース統合テスト {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

高速で依存関係のないインメモリ SQLite が必要な場合は、`@omnitron-dev/testing/titan` の `createTestDatabase` または `withTestDatabase` を `forceSqlite: true` とともに使用してください。

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

適したユースケース:
- 読み取りが多く、Postgres 固有の機能を使用しないテスト。
- リアリズムよりも実行速度を優先する場合。

`forceSqlite: true` を指定しない場合、`createTestDatabase({ dialect: 'postgres' })` は Docker が利用可能であれば自動的に Docker コンテナを起動し、そうでない場合はインメモリ SQLite にフォールバックします（フォールバックせずに失敗させる場合は `requireDocker: true` を渡してください）。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、jsonb クエリが重要な場合、またはスキーマが Postgres 固有である場合は、実際の Postgres を使用してください。共有テストスタックには環境変数ヘルパー経由で接続できます。

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker 管理のテスト DB {#docker-managed-test-db}

テストスイートが共有スタックではなく独自のインスタンスを必要とする場合:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` は OS に空きポートを要求するため、複数のスイートを並列実行できます。固定ポートを指定すると衝突が発生し、テストが意図しないポート番号でエラーが出力されます。

## Netron 統合テスト {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

これは最も価値の高い統合テストです。実際のワイヤーフォーマット、実際のシリアライズ、実際の認証、実際のミドルウェアを通すことで、RPC をモックしたテストでは見逃される数多くのバグを検出できます。

## イベント駆動のアサーション {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` は、指定したイベント名ごとに 1 つのペイロードを要求した順序で解決します。レースコンディションを防ぐため、待機処理はアクションをトリガーする**前に**セットアップしてください。最初の発行を待つのではなく、発行されたすべてのイベントを検査したい場合は、代わりに `createEventSpy(bus, 'user.created')` を使用します。

## カスタムルート {#custom-routes}

RPC と併用するカスタムルートには、それぞれ独自のテストが必要です。

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

プレーンな `fetch` でルートにリクエストを送信し、ステータス、ヘッダー、ボディに対してアサーションを行います。

## 実行速度の目安 {#speed-budget}

統合テストスイートの高速性を維持するための目安は以下のとおりです。

| ティア | テストあたりの目安時間 |
| ---- | --------------- |
| 素のモジュール | <50 ms |
| インメモリ DB あり | <100 ms |
| Postgres ロールバックあり | <200 ms |
| 実際の HTTP ラウンドトリップあり | <500 ms |
| Docker ブートストラップあり | 通常スイートからは除外 |

これらの目安を大幅に超える場合は、1 つのテストで多くのことを検証しすぎている可能性が高いため、テストを分割するか E2E テストへ移行してください。

## CI における考慮事項 {#ci-considerations}

- **並列実行**: Vitest はファイル単位でプロセスをフォークします。同一ファイル内のテストはプロセスを共有しますが、異なるファイル間のテストは共有しません。ファイルレベルの状態は最小限に保ってください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと大きなプールサイズを組み合わせると、コネクション枯渇につながります。
- **コンテナの再利用**: CI では、実行間で Docker コンテナを再利用することを推奨します（既知の名前を付け、自動停止しないように設定します）。
- **スナップショットの更新**: 明示的な `pnpm test --update` の実行時のみ許可し、CI で自動更新されることがないようにしてください。

## ベストプラクティス {#best-practices}

- **1 つのテストにつき 1 つの振る舞い。** 失敗したテストは、単一の変更箇所を指し示すべきです。
- **統合テストではスタブではなく実際の DI を使用する。** DI をスタブ化すると、接続（wiring）のバグが隠蔽されます。
- モックされたフックではなく、**実際の Application** のライフサイクルを使用する。
- **境界でのみ上書きする**: メーラー、決済プロバイダー、サードパーティ API などを対象とし、内部サービスは上書きしないでください。
- sleep は使わず、**クロックをフェイク化する**。

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション。** ログは変更されるため、観測可能な状態に対してアサーションを行ってください。
- **プライベートな状態に対するアサーション。** 内部状態の検証にはパブリック API を使用してください。
- **テスト順序への依存。** 各テストは単独で動作する必要があります。
- 適切なリセットを行わずに **テスト間でアプリを共有すること。** テスト間の状態リークは発見が困難な不具合を招きます。
- **非決定的な出力に対するスナップショットテスト。** タイムスタンプ、ID、ハッシュなどは除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testing パッケージ](./testing-package.md) — `createTestModule` とデータベーステスト API
- [React コンポーネントのテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / Testing / DI のオーバーライド](../titan/testing/di-overrides.md)
