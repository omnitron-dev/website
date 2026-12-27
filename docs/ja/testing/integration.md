---
sidebar_position: 3
id: "ja/testing/integration"
slug: "/ja/docs/testing/integration"
title: "統合テストパターン"
description: "実際の Application とフェイクの境界 — スケールするテストのレシピ。"
locale: "ja"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# 統合テストパターン {#integration-patterns}

バグの約 70% が潜むのは統合レイヤーです。モジュールは実際の DI で組み合わされますが、外部サービス（DB、メーラー、決済プロバイダー、S3）はフェイクに置き換えます。ここは、シグナル対ノイズ比が最も高いレイヤーです。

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

- **`createTestModule`** は、モジュール、プロバイダーのオーバーライド、およびモックからコンテナを組み立てます。コンテナだけでなく完全な `Application` ライフサイクルがテストに必要な場合は、この上で `createApplication()` を呼び出します。
- **`providers`** は `[token, definition]` のペアを受け取り、外部境界のサービスをフェイクに置き換えます。クラスではなくモックオブジェクトを使いたい場合は、`mocks` に `{ token, mock, spy? }` のエントリを渡します。
- **`getContainer().resolve(...)`** はフェイクを含めあらゆるインスタンスを取り出せるため、テストで何が呼び出されたかを検証できます。
- **`cleanup()`** はコンテナと、それが起動したすべてのリソースを破棄します。

トランザクション分離はこの API には含まれていません。モジュールが解決するコネクションの前後で独自の `beforeEach`/`afterEach` を組むか、ワーカーごとに専用のデータベースを用意してください（下記参照）。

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

バックオフ、TTL、cron、デバウンスなど、**時間に依存するあらゆる処理**にはフェイクタイマーを使用してください。実際のクロックを使うと、テストが遅く不安定（flaky）になります。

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

[`msw`](https://mswjs.io/) はアプリケーションコードを変更することなく、ネットワーク層で通信をインターセプトします。

## トランザクションロールバックの詳細 {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

内部での動作：

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- すべてのテストがクリーンな DB 状態で開始されます。
- テスト間で `TRUNCATE` を行わないため、桁違いに高速です。
- テスト分離が確実に行われます（トランザクションはシードデータと自身の書き込みのみを参照します）。

**注意点**: 複数のコネクションにまたがるテストでは、互いの書き込みが見えません（別のトランザクションになるため）。そのようなテストは E2E に移行してください。

## ライフサイクルテスト {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

ライフサイクルの順序、フックの発火、エラーの伝播をアサートします。

## データベース統合 {#database-integration}

### インメモリ SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

使用する場面：
- テストが読み取り中心で、Postgres 固有の機能を使用しない場合。
- 忠実さよりも速度を優先したい場合。

### 実際の Postgres {#real-postgres}

RLS、トリガー、アドバイザリーロック、あるいは jsonb クエリが重要な場合や、スキーマが Postgres 固有である場合は、実際の Postgres を使用します。共有のテストスタックは env ヘルパー経由でアクセスできます：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理のテスト DB {#docker-managed-test-db}

共有スタックではなく、スイート独自のインスタンスが必要な場合：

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

`port: 'auto'` は OS に空きポートを要求する設定で、複数のスイートを並列実行できるようにします。固定ポートにすると衝突が発生し、テスト側が意図して選んだわけではないポート番号で失敗してしまいます。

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

これは最も価値の高い統合テストです。実際のワイヤーフォーマット、実際のシリアライズ、実際の認証、実際のミドルウェアが動作します。モック化された RPC テストでは見逃してしまう、非常に多くのバグを検出できます。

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

`waitForEvents` は、指定した順序でイベント名ごとに 1 つのペイロードを解決します。競合状態（race condition）を防ぐため、待機処理はアクションをトリガーする**前に**セットアップしてください。最初のイベントを待つのではなく、発行されたすべてのイベントを検査したい場合は、`createEventSpy(bus, 'user.created')` が代替手段になります。

## カスタムルート {#custom-routes}

RPC と併存するカスタムルートには、独自のテストが必要です：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

通常の `fetch` でルートにアクセスし、ステータス、ヘッダー、ボディをアサートします。

## 速度バジェット {#speed-budget}

統合テストスイートを高速に保つための基準：

| ティア | テストあたりのバジェット |
| ---- | --------------- |
| 素のモジュール | <50 ms |
| インメモリ DB あり | <100 ms |
| Postgres ロールバックあり | <200 ms |
| 実際の HTTP ラウンドトリップあり | <500 ms |
| Docker ブートストラップあり | 共通スイートから除外 |

これらを超過する場合は、1 つのテストで多くのことを検証しすぎている可能性が高いです。テストを分割するか、E2E へ移行してください。

## CI での考慮事項 {#ci-considerations}

- **並列実行**: Vitest はファイル単位でフォークします。同一ファイル内のテストはプロセスを共有しますが、異なるファイル間では共有しません。ファイルレベルの状態は最小限に保ってください。
- **DB コネクション**: テスト設定でプールサイズを制限してください。多数の並列ワーカーと大きなプールの組み合わせは、コネクション枯渇を招きます。
- **コンテナの再利用**: CI では、実行間で Docker コンテナを再利用することを推奨します（既知の名前を付け、自動停止をオフにします）。
- **スナップショットの更新**: 明示的な `pnpm test --update` の背後に限定し、CI で自動更新されることがないようにしてください。

## ベストプラクティス {#best-practices}

- **1 テスト 1 振る舞い。** 失敗したテストは、単一の変更箇所を指し示すべきです。
- **統合テストではスタブではなく実際の DI** を使用してください。DI のスタブはワイヤリングのバグを隠蔽します。
- モック化されたフックではなく、**実際の Application** ライフサイクルを使用してください。
- **境界でオーバーライドする**: メーラー、決済プロバイダー、サードパーティ API など。内部サービスはオーバーライドしないでください。
- sleep は使わず、**クロックをフェイク**してください。

## アンチパターン {#anti-patterns}

- **ログ出力に対するアサーション。** ログは変更されるため、観測可能な状態に対してアサートしてください。
- **プライベート状態に対するアサーション。** 内部状態の調査には公開 API を使用してください。
- **テスト順序への依存。** 各テストは単独で動作する必要があります。
- 適切なリセットなしでの **テスト間でのアプリ共有**。テスト間の状態リークは気づきにくく危険です。
- **非決定的な出力に対するスナップショットテスト。** タイムスタンプ、ID、ハッシュなどは除外するかサニタイズしてください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [テストパッケージ](./testing-package.md) — `createTestApp` API
- [React コンポーネントテスト](./react.md)
- [クロスランタイムテスト](./cross-runtime.md)
- [Titan / テスト / DI オーバーライド](../titan/testing/di-overrides.md)
