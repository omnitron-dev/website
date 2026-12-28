---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "結合テストのパターン"
description: "実際の Application とフェイクの境界 — スケールするレシピ集。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# 結合テストのパターン {#integration-patterns}

結合テスト層は、バグの約 70% が潜む場所です。モジュール同士は実際の DI で結合しつつ、外部サービス（DB、メーラー、決済プロバイダー、S3）はフェイクに置き換えます。ここは最もシグナル対ノイズ比が高い層です。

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

各要素の役割は以下のとおりです。

- **`createTestModule`** は、モジュール、プロバイダーのオーバーライド、モックからコンテナを組み立てます。コンテナだけでなく `Application` の完全なライフサイクルが必要なテストでは、これに対して `createApplication()` を呼び出してください。
- **`providers`** は `[token, definition]` のペアを受け取り、外部境界のサービスをフェイクに置き換えます。クラスではなくモックオブジェクトを使いたい場合は、`mocks` に `{ token, mock, spy? }` エントリーを指定します。
- **`getContainer().resolve(...)`** はフェイクを含めあらゆるものをコンテナから取得できるため、テストで何が呼び出されたかを検証できます。
- **`cleanup()`** はコンテナと、それが起動したすべてのリソースを破棄します。

トランザクションの分離はこの API には含まれていません。モジュールが解決するコネクションの前後で独自の `beforeEach`/`afterEach` を組むか、ワーカーごとに専用のデータベースを用意してください（下記参照）。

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

呼び出しを記録するだけです。アクションの後に `sent` をアサートします。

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

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**にはフェイクタイマーを使ってください。実時間を使うと、テストが遅く不安定になります。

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

[`msw`](https://mswjs.io/) はアプリケーションコードを変更することなく、ネットワーク層でリクエストをインターセプトします。

## データベースの分離とクリーンアップ {#transaction-rollback-in-detail}

再現可能なスキーマのクリーンアップ、シード投入、またはスイートごとに分離されたスキーマが必要な場合は、`@omnitron-dev/testing/titan` の `DatabaseTestingModule.forTest(...)` と `DatabaseTestingService` を使用します。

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

テストフック内で `await dbTesting.beforeEach()` と `await dbTesting.afterEach()` を呼び出してテスト間のテーブルのクリーンアップおよび（必要に応じて）再シードを行い、ティアダウン時に `await dbTesting.afterAll()` を呼び出します。テスト内で独自の PostgreSQL クエリをトランザクションで囲む場合、`dbTesting.createSavepoint('sp1')` と `dbTesting.rollbackToSavepoint('sp1')` を使うとデータベース全体を切り捨てることなくネストされた変更をロールバックでき、`assertDatabaseHas`、`assertDatabaseMissing`、`assertDatabaseCount` で保存された行を直接検証できます。

**注意点**: トランザクションスコープの分離が有効なのは、同じコネクション上のクエリに限られます。複数のコネクションにまたがるテストでは、トランザクションをまたいだ未コミットの書き込みは参照できません。そのようなケースは E2E に移すか、`DatabaseTestingModule.createIsolatedModule()` を使用してください。

## ライフサイクルテスト {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

ライフサイクルの順序、フックの発火、およびクリーンアップ時の破棄をアサートします。

## データベースの統合 {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

外部依存のない高速なインメモリ SQLite を使いたい場合は、`@omnitron-dev/testing/titan` の `createTestDatabase` または `withTestDatabase` に `forceSqlite: true` を指定します。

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

以下のような場合に適しています。
- テストが読み取り中心で、Postgres 固有の機能を使わない場合。
- リアリティよりも速度を優先する場合。

`forceSqlite: true` を指定しない場合、`createTestDatabase({ dialect: 'postgres' })` は Docker が利用可能であれば自動的に Docker コンテナを起動し、利用できない場合はインメモリ SQLite にフォールバックします（フォールバックせずに失敗させたい場合は `requireDocker: true` を渡してください）。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、jsonb クエリが重要な場合や、スキーマが Postgres 固有である場合は、実際の Postgres を使用してください。共有テストスタックには環境変数ヘルパーを通じて接続できます。

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理のテスト DB {#docker-managed-test-db}

共有スタックではなく、スイート独自のインスタンスが必要な場合は次のようにします。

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
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` は OS に空きポートを割り当てさせる設定であり、これによって複数のスイートを並列実行できます。固定ポートにするとポートが衝突し、テストが指定したはずのないポート名で失敗する原因になります。

## Netron の結合テスト {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [new AppModule()] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

これは最も価値の高い結合テストです。実際のワイヤーフォーマット、実際のシリアライゼーション、実際の認証、実際のミドルウェアを検証できるため、RPC をモックしたテストでは見逃される多種多様なバグを捕捉できます。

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

`waitForEvents` は、要求された順序でイベント名ごとに 1 つのペイロードを解決します。競合を防ぐため、待機処理はアクションをトリガーする**前に**セットアップしてください。最初の 1 回を待つのではなく、発行されたすべてのイベントを検査したい場合は、代わりに `createEventSpy(bus, 'user.created')` を使用します。

## カスタムルート {#custom-routes}

RPC と並行して存在するカスタムルートには、専用のテストが必要です。

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

通常の `fetch` でルートにアクセスし、ステータス、ヘッダー、ボディをアサートします。

## 速度バジェット {#speed-budget}

結合テストスイートを高速に保つための目安は以下のとおりです。

| ティア | テストあたりのバジェット |
| ---- | --------------- |
| ベアモジュール | <50 ms |
| インメモリ DB あり | <100 ms |
| Postgres ロールバックあり | <200 ms |
| 実 HTTP ラウンドトリップあり | <500 ms |
| Docker ブートストラップあり | 共通スイートから除外 |

これらを超過する場合は、1 つのテストでテストしすぎている可能性が高いです。テストを分割するか、E2E へ移動してください。

## CI での考慮事項 {#ci-considerations}

- **並列実行**: Vitest はファイルごとにプロセスをフォークします。同じファイル内のテストはプロセスを共有しますが、異なるファイル間のテストは共有しません。ファイルレベルの状態は最小限に抑えてください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと大きなプールの組み合わせは、コネクション枯渇を引き起こします。
- **コンテナの再利用**: CI では、実行をまたいで Docker コンテナを再利用することを推奨します（既知の名前を付け、自動停止を無効にします）。
- **スナップショットの更新**: 明示的な `pnpm test --update` 実行時のみに制限し、CI で自動更新されることがないようにしてください。

## ベストプラクティス {#best-practices}

- **1 テスト 1 振る舞い**: 失敗したテストは、単一の変更箇所を指し示すべきです。
- **結合テストでは実際の DI を使う**: スタブは使わないでください。DI をスタブ化するとワイヤリングのバグが隠れてしまいます。
- **実際の Application ライフサイクルを使う**: フックをモックしないでください。
- **境界でオーバーライドする**: メーラー、決済プロバイダー、サードパーティ API などです。内部サービスはオーバーライドしないでください。
- **クロックをフェイクにする**: 決してスリープは使わないでください。

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション**: ログは変更されやすいため、観測可能な状態に対してアサートしてください。
- **プライベート状態に対するアサーション**: 公開 API を使って内部状態を調べてください。
- **テスト順序への依存**: 各テストは単独で動作できなければなりません。
- **適切なリセットなしでのアプリ共有**: テスト間での状態リークは気づきにくく厄介な問題を引き起こします。
- **非決定的な出力に対するスナップショットテスト**: タイムスタンプ、ID、ハッシュなどは除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testing パッケージ](./testing-package.md) — `createTestModule` およびデータベーステスト API
- [React コンポーネントのテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / Testing / DI オーバーライド](../titan/testing/di-overrides.md)
