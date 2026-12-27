---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "統合テストのパターン"
description: "実際のアプリケーションとフェイクの境界で実現する、スケールするテストレシピ。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# 統合テストのパターン {#integration-patterns}

バグのおよそ 70% は統合レイヤーに潜んでいます。各モジュールは実際の DI で結合しつつ、外部サービス（DB、メーラー、決済プロバイダー、S3 など）にはフェイクを使用します。このレイヤーは、最も高い S/N 比（シグナル対ノイズ比）を得られる層です。

## 基本パターン {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

各要素の役割：

- **`createTestModule`** は、モジュール、プロバイダーのオーバーライド、モックからコンテナを組み立てます。テストでコンテナだけでなく完全な `Application` ライフサイクルが必要な場合は、これに対して `createApplication()` を呼び出します。
- **`providers`** は `[token, definition]` のペアを受け取り、外部境界のサービスをフェイクに置き換えます。クラスではなくモックオブジェクトを使いたい場合は、`mocks` に `{ token, mock, spy? }` エントリを指定します。
- **`getContainer().resolve(...)`** はフェイクを含め任意の依存関係を取り出せるため、テスト内で何が呼び出されたかを検証できます。
- **`cleanup()`** はコンテナと、それによって起動されたすべてのリソースを破棄します。

トランザクション分離はこの API には含まれていません。モジュールが解決するコネクションに対して独自の `beforeEach`/`afterEach` で設定するか、ワーカーごとに独立したデータベースを割り当ててください（後述）。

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

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**にはフェイクタイマーを使用してください。実際の時計を使うと、テストが遅くなり不安定（フレイキー）になります。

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

[`msw`](https://mswjs.io/) を使用すると、アプリケーションコードを変更せずにネットワークレイヤーでリクエストをインターセプトできます。

## データベースの分離とクリーンアップ {#transaction-rollback-in-detail}

テストスイートで再現可能なスキーマのクリーンアップ、シードデータの投入、またはスイートごとに分離されたスキーマが必要な場合は、`@omnitron-dev/testing/titan` の `DatabaseTestingModule.forTest(...)` と `DatabaseTestingService` を使用します。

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

テストフック内で `await dbTesting.beforeEach()` と `await dbTesting.afterEach()` を呼び出すと、テスト間でテーブルをクリーンアップし、必要に応じてシードデータを再投入できます。ティアダウンでは `await dbTesting.afterAll()` を呼び出してください。テスト内で PostgreSQL クエリをトランザクションでラップする場合、`dbTesting.createSavepoint('sp1')` と `dbTesting.rollbackToSavepoint('sp1')` を使用するとデータベース全体を切り捨てることなくネストされた変更をロールバックでき、`assertDatabaseHas`、`assertDatabaseMissing`、`assertDatabaseCount` によって保存された行を直接検証できます。

**注意点**: トランザクションスコープの分離は、その同一コネクション上のクエリのみを対象とします。複数のコネクションにまたがるテストでは、トランザクションをまたいだ未コミットの書き込みを参照できません。そのようなテストは E2E に移すか、`DatabaseTestingModule.createIsolatedModule()` を使用してください。

## ライフサイクルのテスト {#lifecycle-test}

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

ライフサイクルの実行順序、フックの発火、クリーンアップの破棄処理をアサートします。

## データベース統合テスト {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

外部依存のない高速なインメモリ SQLite を使用したい場合は、`@omnitron-dev/testing/titan` の `createTestDatabase` または `withTestDatabase` に `forceSqlite: true` を指定して使用します。

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

適しているケース：
- 読み取り中心のテストであり、Postgres 固有の機能を使用しない場合。
- リアルさよりも速度を優先する場合。

`forceSqlite: true` を指定しない場合、`createTestDatabase({ dialect: 'postgres' })` は Docker が利用可能であれば自動的に Docker コンテナを起動し、利用できない場合はインメモリ SQLite にフォールバックします（フォールバックせずに失敗させたい場合は `requireDocker: true` を渡してください）。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、jsonb クエリが重要な場合や、スキーマが Postgres 固有である場合は、実際の Postgres を使用します。共有テストスタックには環境変数ヘルパーを通じて接続できます。

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理のテスト DB {#docker-managed-test-db}

テストスイートが共有スタックではなく独自のインスタンスを必要とする場合：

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
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` は OS に空きポートを要求するため、複数のテストスイートを並列実行できます。固定ポートを指定するとポートが衝突し、テストが意図しないポートでエラーが発生する原因になります。

## Netron 統合テスト {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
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

これは最も価値の高い統合テストです。実際のワイヤーフォーマット、実際のシリアライズ、実際の認証、実際のミドルウェアを通して検証するため、RPC をモックしたテストでは見逃してしまう多種多様なバグを検出できます。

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

`waitForEvents` は要求された順序で、イベント名ごとに 1 つのペイロードを返して解決します。競合状態（レースコンディション）を防ぐため、アクションをトリガーする**前に**待機を設定してください。最初の 1 件を待つのではなく発行されたすべてのイベントを検査したい場合は、代わりに `createEventSpy(bus, 'user.created')` を使用します。

## カスタムルート {#custom-routes}

RPC と並存するカスタムルートには、それぞれ独自のテストが必要です。

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

通常の `fetch` でルートにアクセスし、ステータス、ヘッダー、ボディに対してアサーションを行います。

## 実行速度の目安 {#speed-budget}

統合テストスイートを高速に保つための目安は次のとおりです。

| 階層 | テスト 1 件あたりの目安 |
| ---- | --------------- |
| モジュール単体 | 50 ms 未満 |
| インメモリ DB あり | 100 ms 未満 |
| Postgres ロールバックあり | 200 ms 未満 |
| 実際の HTTP ラウンドトリップあり | 500 ms 未満 |
| Docker ブートストラップあり | 共通スイートから除外 |

これらの目安を大幅に超える場合は、1 つのテストで多くのことを検証しすぎている可能性があります。テストを分割するか、E2E テストへ移してください。

## CI での考慮事項 {#ci-considerations}

- **並列実行**: Vitest はファイル単位でプロセスをフォークします。同一ファイル内のテストはプロセスを共有しますが、異なるファイル間では共有されません。ファイルレベルの状態は最小限に抑えてください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと大きなプールの組み合わせは、コネクション枯渇の原因になります。
- **コンテナの再利用**: CI では、実行間で Docker コンテナを再利用することを推奨します（既知の名前を付け、自動停止しない設定にしてください）。
- **スナップショットの更新**: 明示的な `pnpm test --update` でのみ実行されるように制限し、CI で自動更新しないようにしてください。

## ベストプラクティス {#best-practices}

- **1 つのテストで 1 つの振る舞い。** テストが失敗したとき、原因となる変更点が 1 つに特定できるようにします。
- **統合テストでは実際の DI を使う。** スタブは使用しません。DI をスタブ化すると結線（ワイヤリング）のバグが隠蔽されます。
- **実際の Application** ライフサイクルを使い、モック化されたフックは使わない。
- **境界部分でオーバーライドする。** メーラー、決済プロバイダー、サードパーティ API などを対象とし、内部サービスはオーバーライドしないでください。
- **時計をフェイク化し、sleep は使わない。**

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション。** ログは変化するため、観測可能な状態に対してアサーションを行ってください。
- **プライベート状態に対するアサーション。** 状態の検証にはパブリック API を使用してください。
- **テスト順序への依存。** 各テストは単体で動作するようにしてください。
- **適切なリセットなしにアプリをテスト間で共有すること。** テスト間での状態のリークは、発見が困難な問題を引き起こします。
- **非決定的な出力に対するスナップショットテスト。** タイムスタンプ、ID、ハッシュなどは除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テスト概要](./index.md)
- [Testing パッケージ](./testing-package.md) — `createTestModule` およびデータベーステスト API
- [React コンポーネントのテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / テスト / DI オーバーライド](../titan/testing/di-overrides.md)
