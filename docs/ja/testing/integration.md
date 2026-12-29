---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "統合パターン"
description: "実際の Application とフェイクの境界 — スケールする実践レシピ。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# 統合パターン {#integration-patterns}

統合レイヤーは、バグの約 70% が潜む領域です。各モジュールは実際の DI で結合されますが、外部サービス（DB、メーラー、決済プロバイダー、S3）はフェイクに置き換えられます。このレイヤーは、最も高い S/N 比（シグナル・ノイズ比）が得られます。

## 基本パターン {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

構成要素：

- **`createTestModule`** は、モジュール、プロバイダーのオーバーライド、およびモックから DI コンテナを組み立て、`mod.getContainer()` を通じてコンテナレベルのテストを行えるようにします。テストで完全な `Application` ライフサイクル（`start()` / `stop()`、モジュールフック、Netron リスナー）が必要な場合は、`Application.create({ modules, providers, disableGracefulShutdown: true })` で直接構築してください（[`TestModule.createApplication()` の注意点](./testing-package.md#createtestmoduleoptions--testmodule) を参照）。
- **`providers`** は `[token, definition]` のペアを受け取り、外部境界のサービスをフェイクに置き換えます。クラスではなくモックオブジェクトを使いたい場合は、`mocks` に `{ token, mock, spy? }` エントリを指定します。
- **`getContainer().resolve(...)`** は、フェイクを含めあらゆる依存関係を取り出せるため、テストから何が呼び出されたかを検証できます。
- **`cleanup()`** は、コンテナとそれが起動したすべてのリソースを破棄します。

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

呼び出しを記録するだけです。アクションの後に `sent` に対してアサーションを行います。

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

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**にフェイクタイマーを使用してください。実際のクロックを使うと、テストが遅くなり不安定（フレイキー）になります。

### スタブ化された外部 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) は、アプリケーションコードを変更することなくネットワークレイヤーでリクエストをインターセプトします。

## データベースの分離とクリーンアップ {#transaction-rollback-in-detail}

テストスイートで再現可能なスキーマのクリーンアップ、シード投入、またはスイートごとの分離されたスキーマが必要な場合は、`@omnitron-dev/testing/titan` の `DatabaseTestingModule.forTest(...)` と `DatabaseTestingService` を使用します：

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

テストフック内で `await dbTesting.beforeEach()` と `await dbTesting.afterEach()` を呼び出して、テスト間にテーブルのクリーンアップと（必要に応じて）再シードを行い、ティアダウンで `await dbTesting.afterAll()` を呼び出してください。テストで独自の PostgreSQL クエリをトランザクション内にラップする場合は、`dbTesting.createSavepoint('sp1')` と `dbTesting.rollbackToSavepoint('sp1')` を使うことで、データベース全体を truncate することなくネストされた変更をロールバックできます。`assertDatabaseHas`、`assertDatabaseMissing`、`assertDatabaseCount` は `Promise<boolean>` を返し、単体では例外をスローしません。必ず `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` でラップしてください。

**注意点**：トランザクションスコープの分離が適用されるのは、その同一コネクション上のクエリのみです。複数のコネクションにまたがるテストでは、トランザクションをまたいだ未コミットの書き込みは見えません。そうしたテストは E2E に移すか、`Promise<{ module, service?, cleanup }>` を返す `DatabaseTestingModule.createIsolatedModule()` を `await` してください。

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

ライフサイクルの順序、フックの発火、およびクリーンアップ時の破棄をアサートします。

## データベース統合 {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

高速で外部依存のないインメモリ SQLite を使いたい場合は、`@omnitron-dev/testing/titan` の `createTestDatabase` または `withTestDatabase` に `forceSqlite: true` を指定して使用します：

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

以下の場合に使用してください：
- テストが読み取り中心であり、Postgres 固有の機能が使用されない場合。
- リアリティよりも速度を優先したい場合。

`forceSqlite: true` を指定しない場合、`createTestDatabase({ dialect: 'postgres' })` は Docker が利用可能であれば自動的に Docker コンテナを起動し、そうでない場合はインメモリ SQLite にフォールバックします（フォールバックせずに失敗させたい場合は `requireDocker: true` を渡してください）。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、あるいは jsonb クエリが重要な場合や、スキーマが Postgres 固有である場合は、実際の Postgres を使用してください。共有テストスタックには、環境変数ヘルパーを通じて接続できます：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理のテスト DB {#docker-managed-test-db}

スイートが共有スタックではなく独自のインスタンスを必要とする場合：

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` は OS に空きポートを要求する設定であり、これにより複数のスイートを並列実行できます。固定ポートを指定すると衝突が発生し、テストが選択した覚えのないポートに関する失敗が報告されます。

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

これは最も価値の高い統合テストです。実際のワイヤーフォーマット、実際のシリアライゼーション、実際の認証、実際のミドルウェアを通します。モック化された RPC テストでは見逃される、膨大な種類のバグを検出できます。

## イベント駆動のアサーション {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` は、要求された順序でイベント名ごとに 1 つのペイロードを解決します。競合（レースコンディション）を防ぐため、アクションをトリガーする**前**に待機をセットアップしてください。最初のイベントを待つのではなく発行されたすべてのイベントを検査したい場合は、代わりに `createEventSpy(bus, 'user.created')` を使用します。

## カスタムルート {#custom-routes}

RPC と並存するカスタムルートには、専用のテストが必要です：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

通常の `fetch` でルートにアクセスし、ステータス、ヘッダー、ボディをアサートしてください。

## 実行速度の目安 {#speed-budget}

統合テストスイートを高速に保つための目安です：

| ティア | テストあたりの目安時間 |
| ---- | --------------- |
| 素のモジュール | <50 ms |
| インメモリ DB 使用 | <100 ms |
| Postgres ロールバック使用 | <200 ms |
| 実際の HTTP ラウンドトリップあり | <500 ms |
| Docker ブートストラップあり | 通常スイートからは除外 |

これらの目安を超える場合は、1 つのテストで多くをテストしすぎている可能性が高いです。テストを分割するか、E2E に移してください。

## CI における考慮事項 {#ci-considerations}

- **並列性**: Vitest はファイルごとにプロセスをフォークします。同じファイル内のテストはプロセスを共有しますが、異なるファイル間では共有しません。ファイルレベルの状態は最小限に抑えてください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと大きなプールの組み合わせはコネクション枯渇を招きます。
- **コンテナの再利用**: CI では、実行間で Docker コンテナを再利用することを推奨します（既知の名前を付け、自動停止を無効にします）。
- **スナップショットの更新**: 明示的な `pnpm test --update` の背後にゲートを設け、CI で自動更新されないようにしてください。

## ベストプラクティス {#best-practices}

- **1 テスト、1 振る舞い。** 失敗したテストは、単一の変更箇所を指し示すべきです。
- **統合テストでは実際の DI を使い**、スタブは使わないでください。DI のスタブはワイヤリングのバグを隠してしまいます。
- **モック化されたフックではなく、実際の Application** ライフサイクルを使用してください。
- **境界でオーバーライドする**：メーラー、決済プロバイダー、サードパーティ API などです。内部サービスはオーバーライドしないでください。
- **クロックはフェイクを使い**、決して sleep しないでください。

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション。** ログは変更されるものです。観測可能な状態に対してアサートしてください。
- **プライベート状態に対するアサーション。** 内部状態の確認にはパブリック API を使用してください。
- **テスト順序への依存。** 各テストは単独で動作する必要があります。
- **適切なリセットなしでのテスト間でのアプリ共有。** テストをまたいだ状態リークは気付きにくいバグの温床です。
- **非決定的な出力に対するスナップショットテスト。** タイムスタンプ、ID、ハッシュなどは除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testing パッケージ](./testing-package.md) — `createTestModule` とデータベーステスト API
- [React コンポーネントのテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / テスト / DI オーバーライド](../titan/testing/di-overrides.md)
