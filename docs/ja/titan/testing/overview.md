---
sidebar_position: 1
id: "ja/titan/testing/overview"
slug: "/ja/docs/titan/testing/overview"
title: "テスト"
description: "ユニット、統合、E2E — スケールするテストパターン。"
locale: "ja"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# テスト {#testing}

Titan は 3 つのレイヤーでテストできるように設計されており、それぞれ明確な目的を持っています：

| レイヤー | テスト対象 | 速度 |
| ----------- | ------------------------------------------------------ | ------------- |
| ユニット | モックされた依存関係を持つ 1 つのクラス | <1 ms / テスト |
| 統合 | コンテナー経由の複数クラス、リアルなフェイク | 10 ms / テスト |
| エンドツーエンド | 実際のトランスポートおよび実際のバックエンド上のアプリ全体 | 100 ms / テスト |

ピラミッド構成：多くのユニットテスト、少なめの統合テスト、さらに少数の E2E テスト。

このページはエントリーポイントです。詳細は以下を参照してください：

- [DI オーバーライド](./di-overrides.md) — コンテナーを通じたモックのパターン。
- [統合テスト](./integration.md) — 部分的なアプリの起動、実際の ConfigModule と LoggerModule を使用し、その他をフェイクにする手法。

## ユニットテストパターン {#the-unit-test-pattern}

`@Service` は単なるクラスです。通常のクラスと同様にテストします：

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

コンテナーも、アプリケーションも、Netron も不要です。クラスとその依存関係だけです。

これは**ビジネスロジック**のテストに最適なレベルです。マイクロ秒単位で実行でき、何千件も書くことができます。

## コンテナーを使用すべきタイミング {#when-to-use-the-container}

次のような場合にコンテナー（および実際の `Application`）を使用します：

- **ワイヤリング**をテストする場合 — このモジュールは本当に正しいプロバイダーをエクスポートしているか？
- **ライフサイクル**をテストする場合 — `onInit` はデータベース接続後に実行されるか？
- **デコレーター**をテストする場合 — `@Cache` はヒット時に本当にショートサーキットするか？

これらについては、[DI オーバーライド](./di-overrides.md) と [統合テスト](./integration.md) を参照してください。

## エンドツーエンドにするタイミング {#when-to-go-end-to-end}

エンドツーエンドテストでは、実際の `Application` を起動し、実際のトランスポートをバインドして、クライアントとして動作する 2 つ目の `Netron` で操作します。ユニットテストでは見逃されるワイヤーフォーマットやトランスポートのバグを検出できますが、低速であるため控えめに使用してください。

（`@omnitron-dev/netron-browser` の `NetronClient` は*ブラウザ用*クライアントです。同じサーバーに対して動作しますが、Node テストでは不要であり、余分な依存関係を増やすことになります。）

パターン：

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

デバッグする前に知っておくべき 2 つの詳細があります：

- **`transportServers.get('http')!.port`** がバインドされたポートです — `port: 0` の場合、OS が選択したポートになります。サーバーには `address` プロパティもありますが、これは**ホストを保持する文字列**であり、`net.Server` スタイルの `address()` メソッドではありません。関数として呼び出すと例外がスローされます。
- **登録順序には重要な意味があります。** `app.start()` が Netron を起動するため、その後に登録されたトランスポートはバインドされず、`netron.start()` は `Netron already started` を報告します。

## 適切な比率 {#the-right-ratio}

典型的な Titan サービスは次のような構成になります：

- **80% ユニットテスト** — 高速で、焦点を絞ったビジネスロジックのみのテスト。
- **15% 統合テスト** — ワイヤリング、ライフサイクル、モジュール構成のテスト。
- **5% E2E テスト** — ネットワーク経由の正常系パス。

1 つのサービスに対して多くの統合テストを書いていると感じたら、そのサービスは責務が多すぎます。分割してください。

[統合テスト](./integration.md) では、実際のトランスポート上で動作するアプリケーションを検証します。
