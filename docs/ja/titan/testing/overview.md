---
sidebar_position: 1
id: "ja/titan/testing/overview"
slug: "/ja/docs/titan/testing/overview"
title: "テスト"
description: "単体テスト、統合テスト、E2E テスト — スケールするテストパターンを紹介します。"
locale: "ja"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# テスト {#testing}

Titan は、それぞれ明確な目的を持つ 3 つのレイヤーでテストできるように設計されています。

| レイヤー | テスト対象                                                         | 実行速度          |
| -------- | ------------------------------------------------------------------ | ----------------- |
| 単体     | モック化した依存関係を用いた 1 つのクラス                          | 1 ms 未満 / テスト |
| 統合     | コンテナと実際のフェイクを介した複数のクラス                       | 10 ms / テスト    |
| E2E      | 実際のトランスポートと実際のバックエンドを用いたアプリケーション全体 | 100 ms / テスト   |

テストピラミッドの基本は、単体テストを多く、統合テストを少なめに、そして E2E テストをさらに少なくすることです。

このページはそのエントリーポイントです。詳細は以下をご覧ください。

- [DI オーバーライド](./di-overrides.md) — コンテナを通じたモック化のパターン。
- [統合テスト](./integration.md) — アプリケーションの部分起動、実際の ConfigModule と LoggerModule の利用、およびその他の要素のフェイク化。

## 単体テストのパターン {#the-unit-test-pattern}

`@Service` は単なるクラスです。通常のクラスと同様にテストできます。

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

コンテナもアプリケーションも Netron も不要です。クラスとその依存関係だけで済みます。

これは**ビジネスロジック**のテストに適したレベルです。マイクロ秒単位で実行できるため、数千件のテストを作成できます。

## コンテナを使用すべきタイミング {#when-to-use-the-container}

次のような場合は、コンテナ（および実際の `Application`）を使用してください。

- **ワイヤリング**をテストするとき — このモジュールが実際に正しいプロバイダーをエクスポートしているかを確認する場合
- **ライフサイクル**をテストするとき — データベース接続後に `onInit` が実行されるかを確認する場合
- **デコレーター**をテストするとき — （`@omnitron-dev/titan-cache` の）`@Cacheable` がキャッシュヒット時に実際に処理を短絡するかを確認する場合

これらすべての詳細については、[DI オーバーライド](./di-overrides.md)および[統合テスト](./integration.md)を参照してください。

## E2E テストを行うタイミング {#when-to-go-end-to-end}

E2E テストでは、実際の `Application` を起動して実際のトランスポートをバインドし、クライアントとして動作する 2 つ目の `Netron` で駆動します。単体テストでは見落とされがちなワイヤーフォーマットやトランスポートのバグを検出できますが、実行に時間がかかるため控えめに使用してください。

（`@omnitron-dev/netron-browser` の `NetronClient` は*ブラウザー*向けクライアントです。同じサーバーに対して動作しますが、Node テストでは不要であり、余分な依存関係を増やすことになります。）

パターン:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

デバッグ前に知っておくと役立つ 2 つの詳細事項があります。

- **`transportServers.get('http')!.port`** はバインドされたポートです — `port: 0` を指定した場合、OS が選択したポートになります。サーバーには `address` プロパティもありますが、これは**ホストを保持する文字列**であり、`net.Server` スタイルの `address()` メソッドではありません。関数として呼び出すとエラーがスローされます。
- **登録順序が重要になります。** `app.start()` が Netron を起動するため、その後に登録されたトランスポートはバインドされず、`netron.start()` は `Netron already started` と報告します。

## 適切な比率 {#the-right-ratio}

一般的な Titan サービスでは、最終的に次のような構成になります。

- **80% 単体テスト** — 高速で焦点が絞られた、ビジネスロジックのみのテスト
- **15% 統合テスト** — ワイヤリング、ライフサイクル、モジュール構成のテスト
- **5% E2E テスト** — ネットワーク越しの正常系のテスト

1 つのサービスに対して統合テストを多数書いていることに気づいたら、そのサービスが多くの責務を抱えすぎています。分割を検討してください。

[統合テスト](./integration.md)では、フェイクのインフラストラクチャを用いて実際の `Application` を起動し、コンテナ経由でサービスを実行します。
