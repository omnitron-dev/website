---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "インテグレーションパターン"
description: "実際の Application とフェイクの境界 — スケールするテストレシピ。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "b2a564f1cbd886b0"
---

# インテグレーションパターン {#integration-patterns}

バグの約 70% はインテグレーション層に潜んでいます。モジュール同士は実際の DI で接続しつつ、外部サービス（DB、メーラー、決済プロバイダー、S3）にはフェイクを使用します。この層は、シグナル対ノイズ比（S/N 比）が最も高いテスト層です。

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

構成要素:

- **`Application` と `registerModule` + `app.register(..., { override: true })`**
  は、`@Module` デコレーター付きクラスと `DynamicModule` ファクトリ（`forRoot`、
  `forTest`）を完全な DI およびライフサイクルフック付きで接続します。
  `@omnitron-dev/testing/titan` の `createTestModule` は、プレーンな Nexus `IModule`
  オブジェクト（例: `createModule({ name, providers, imports })`）やコンテナのみの
  プロバイダーオーバーライドに限定して使用してください。`createTestModule` は
  `Container.loadModule` を直接呼び出すため、`@Module` デコレーターのメタデータや
  `.name` プロパティを持たない `DynamicModule` ディスクリプタを読み取りません（
  [`createTestModule` の注意点](./testing-package.md#createtestmoduleoptions--testmodule)を参照してください）。
- **`app.register(token, definition, { override: true })`** は、`app.start()`
  の前に外部境界のサービスを置き換えます。（`Application.create({ modules, providers })`
  に `providers` を渡すと、`{ override: true }` なしで追加のルートプロバイダーが登録されるため、
  すでにモジュールがそのトークンを登録している場合は `DuplicateRegistrationError` がスローされます。）
- **`app.resolve(...)`** は、フェイクを含め任意のプロバイダーを取得できるため、
  テストで何が呼び出されたかを検査できます。
- **`app.stop()`** はコンテナを破棄し、ティアダウンフックをクリーンに実行します。

トランザクション分離はこの API には含まれていません。モジュールが解決するコネクションに対して
独自の `beforeEach`/`afterEach` で構成するか、ワーカーごとに専用のデータベースを
用意してください（後述）。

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

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**には
フェイクタイマーを使用してください。実際のクロックを使うと、テストが遅くなり不安定になります。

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

[`msw`](https://mswjs.io/) はアプリケーションコードを変更せずにネットワーク層で
通信をインターセプトします。

## データベースの分離とクリーンアップ {#transaction-rollback-in-detail}

テストスイートで再現可能なスキーマのクリーンアップ、シード投入、またはスイートごとに
分離されたスキーマが必要な場合は、`@omnitron-dev/testing/titan` の
`DatabaseTestingModule.forTest(...)` と `DatabaseTestingService` を使用します。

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

テストフック内で `await dbTesting.beforeEach()` と `await dbTesting.afterEach()`
を呼び出してテスト間でテーブルのクリーンアップ（および必要に応じて再シード）を行い、
ティアダウン時に `await dbTesting.afterAll()` を呼び出してください。データベース全体を
truncate せずにトランザクション単位で分離する場合は、テスト本体を
`dbTesting.runInTransaction(async (trx) => ...)` または
`dbTesting.runWithSavepoints(async (trx) => ...)` でラップします（`v0.4.48` では
`currentTransaction` が未設定であるため、`createSavepoint` および `rollbackToSavepoint`
は常に例外をスローする点に注意してください）。`assertDatabaseHas`、`assertDatabaseMissing`、
および `assertDatabaseCount` は `Promise<boolean>` を返し、単独では例外をスローしないため、
必ず `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` のようにラップしてください。

**注意点**: トランザクションスコープの分離は同一コネクション上のクエリのみを対象とします。
複数のコネクションにまたがるテストでは、トランザクションをまたいで未コミットの書き込みを参照できません。
そうしたテストは E2E に移行するか、`Promise<{ module, service?, cleanup }>` を返す
`DatabaseTestingModule.createIsolatedModule()` を `await` して使用してください。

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

ライフサイクルの順序、フックの発火、およびクリーンアップ時の破棄処理を検証します。

## データベースのインテグレーション {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

高速で外部依存のないインメモリ SQLite を使いたい場合は、`@omnitron-dev/testing/titan` の
`createTestDatabase` または `withTestDatabase` を `forceSqlite: true` 付きで使用します。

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

適しているケース:
- 読み取り中心のテストで、Postgres 固有の機能を使用しない場合。
- 再現性よりも実行速度を優先する場合。

`forceSqlite: true` を指定しない場合、`createTestDatabase({ dialect: 'postgres' })`
は Docker が利用可能であれば自動的に Docker コンテナを起動し、そうでなければインメモリ SQLite に
フォールバックします（フォールバックせずに失敗させたい場合は `requireDocker: true` を渡してください）。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、jsonb クエリが重要な場合や、スキーマが Postgres 固有である場合は、
実際の Postgres を使用してください。共有テストスタックには環境変数ヘルパー経由で接続できます。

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

スイートが共有スタックではなく独自のインスタンスを必要とする場合は次のようにします。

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

`port: 'auto'` は OS に空きポートを要求するため、複数のスイートを並列実行できます。
固定ポートを指定するとポートが衝突し、テストが指定した覚えのないポート名で失敗する原因になります。

## Netron のインテグレーションテスト {#netron-integration-tests}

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

これは最も価値の高いインテグレーションテストです。実際のワイヤーフォーマット、実際のシリアライゼーション、
実際の認証、実際のミドルウェアを通して検証するため、RPC をモックしたテストでは見逃してしまう多くのバグを検出できます。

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

`waitForEvents` は、指定したイベント名ごとに 1 つのペイロードを、リクエストした順序で解決します。
競合状態を防ぐため、待機処理はアクションをトリガーする**前**に設定してください。
最初のイベントを待つのではなく、発行されたすべてのイベントを検査したい場合は、代わりに
`createEventSpy(bus, 'user.created')` を使用します。

## カスタムルート {#custom-routes}

RPC と併用するカスタムルートには、それぞれ独自のテストが必要です。

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

通常の `fetch` でルートにリクエストを送り、ステータス、ヘッダー、ボディをアサートします。

## 速度バジェット {#speed-budget}

インテグレーションテストスイートを高速に保つための目安です。

| 階層 | テストあたりのバジェット |
| ---- | ------------------------ |
| ベアモジュール | <50 ms |
| インメモリ DB あり | <100 ms |
| Postgres ロールバックあり | <200 ms |
| 実際の HTTP ラウンドトリップあり | <500 ms |
| Docker ブートストラップあり | 通常スイートから除外 |

これらの基準を大きく超える場合は、1 つのテストで多くのことをテストしすぎている可能性が高いため、
テストを分割するか E2E に移行してください。

## CI における考慮事項 {#ci-considerations}

- **並列実行**: Vitest はファイル単位でプロセスをフォークします。同じファイル内のテストは
  プロセスを共有しますが、異なるファイル間のテストは共有しません。ファイルレベルの状態は
  最小限に抑えてください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと
  大きなプールの組み合わせは、コネクション枯渇の原因になります。
- **コンテナの再利用**: CI では、実行間で Docker コンテナを再利用することを推奨します
  （既知の名前を付与し、自動停止しないように設定します）。
- **スナップショットの更新**: 明示的な `pnpm test --update` の実行時のみ許可し、
  CI で自動更新されることがないようにしてください。

## ベストプラクティス {#best-practices}

- **1 つのテストにつき 1 つの振る舞い。** 失敗したテストが単一の変更箇所を指し示すようにします。
- **インテグレーションでは実際の DI を使用し**、スタブは使わないでください。DI をスタブ化すると
  接続のバグが隠れてしまいます。
- モックされたフックではなく、**実際の Application** のライフサイクルを使用します。
- **境界でのみオーバーライド**: メーラー、決済プロバイダー、サードパーティ API などを対象とし、
  内部サービスはオーバーライドしないでください。
- sleep は使わず、**クロックをフェイク化**してください。

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション。** ログは変更されやすいため、観測可能な状態に対してアサートしてください。
- **プライベート状態に対するアサーション。** 状態の検査にはパブリック API を使用してください。
- **テスト順序への依存。** 各テストは単独で動作する必要があります。
- 適切なリセットなしでの **テスト間での app の共有。** テスト間での状態リークは発見が困難な不具合につながります。
- **非決定的な出力に対するスナップショットテスト。** タイムスタンプ、ID、ハッシュなどは
  除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テスト概要](./index.md)
- [Testing パッケージ](./testing-package.md) — `createTestModule` とデータベーステスト API
- [React コンポーネントテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / テスト / DI オーバーライド](../titan/testing/di-overrides.md)
