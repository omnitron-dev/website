---
sidebar_position: 1
id: "ja/titan/netron"
slug: "/ja/docs/titan/netron"
title: "Netron RPC の概要"
description: "HTTP・WebSocket・TCP・Unix 間で同一のサービスサーフェスを提供する、トランスポート非依存の RPC プレーンです。"
locale: "ja"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron RPC の概要 {#netron-rpc}

Netron は Titan に同梱されている RPC プレーンです。役割はシンプルで、TypeScript クラスを受け取ってそのメソッドをネットワーク経由で公開し、受信した呼び出しを該当メソッドへディスパッチします。ワイヤーフォーマットにはバイナリの msgpack を採用し、コントラクトには TypeScript インターフェースを使用します。

このページは Netron の入り口です。詳細な仕組みについては、各ページを参照してください。

| ページ                                             | トピック                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| [サービス](./netron/services.md)                   | `@Service` クラスの定義、ディスクリプター、ピア                              |
| [トランスポート](./netron/transports.md)           | HTTP / WebSocket / TCP / Unix — 用途別の使い分け                             |
| [ミドルウェア](./netron/middleware.md)             | 呼び出し単位のラッピング（認証、レート制限、トレーシング）                   |
| [認証](./netron/authentication.md)                 | ID、クレーム、ポリシー                                                       |
| [ストリーミング](./netron/streaming.md)            | AsyncIterable メソッド、バックプレッシャー                                   |
| [マルチバックエンド](./netron/multi-backend.md)    | クライアントから複数サーバーへの接続、フェイルオーバー、ロードバランシング   |
| [シリアライズ](./netron/serialization.md)          | ワイヤーフォーマット、msgpack、カスタムコーデック                            |

## クイックツアー {#the-short-tour}

サーバー側では、サービスを定義し、実行中の `Netron` インスタンスにトランスポートサーバーをバインドします。

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

クライアント側では、接続して `RemotePeer` を取得し、型付きプロキシを解決します。

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

これがコアとなる API サーフェスです。バージョニング、ルーティング、シリアライズ、エラーマッピング、トレース伝播はすべてこの背後で処理されます。

> ブラウザー内クライアントは独自の接続 API を備えた別パッケージ（`@omnitron-dev/netron-browser`）として提供されています。このページでは、サーバーサイドの `@omnitron-dev/titan/netron` ランタイムについて説明します。

## Netron が提供するもの {#what-netron-is}

Netron は、それぞれ明確なスコープを持ついくつかの機能で構成されています。

- **サービスディスクリプターシステム:** `@Service` によって型付きコントラクトが登録され、クライアントは名前とバージョンでサービスを解決します。
- **トランスポートの抽象化:** 同じサービスサーフェスを共有する 4 つのトランスポートが組み込まれており、カスタムトランスポートのプラグインにも対応しています。
- **ミドルウェアパイプライン（HTTP トランスポート）:** 認証、レート制限、トレーシング、ロギングといった横断的関心事を呼び出し単位でラップします。永続的なトランスポート（WS / TCP / Unix）では、パイプラインではなくディスパッチ時にインラインで認証を適用します。
- **認証・認可ポリシーフレームワーク:** 認証（Authentication）と認可（Authorisation）を分離し、`BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` など）を通じて組み合わせ可能なポリシーを提供します。
- **マルチバックエンドクライアント:** 1 つのクライアントから、ヘルスチェックに基づくフェイルオーバー、サーキットブレーカー、サービス単位のルーティングルールを用いて複数のサーバーへルーティングできます。
- **ストリーミングプリミティブ:** `NetronReadableStream` / `NetronWritableStream`（Node Web Streams）により、WebSocket / TCP / Unix 経由で長寿命のデータを伝送します。`async *` ジェネレーターメソッドは、リモート呼び出し元向けに自動的にストリームへラップされます。

## Netron が対象外とするもの {#what-netron-is-not}

- **サービスメッシュではありません:** クラスター規模でのサービスディスカバリー、mTLS、トラフィックシェーピングはスコープ外です。これらが必要な場合は、専用のサービスメッシュ（Linkerd、Istio、Consul Connect）をご利用ください。
- **キューではありません:** Netron の呼び出しはリクエスト／レスポンス型です（レスポンスとしてストリームを返すことはできます）。疎結合な非同期処理には、[`titan-events`](./modules/events) または [`titan-notifications`](./modules/notifications) を使用してください。
- **スキーマ言語ではありません:** TypeScript インターフェースそのものがスキーマとなります。`.proto` ファイルや OpenAPI YAML は不要です。

## パフォーマンス特性 {#performance-characteristics}

ウォームアップ済みの接続（HTTP/1.1、localhost、ミドルウェアなし）における 1 呼び出しあたりのコスト目安は次のとおりです。

| 操作                                      | おおよそのコスト  |
| ----------------------------------------- | ----------------- |
| msgpack エンコード（小規模ペイロード）    | 5–10 µs           |
| サービスディスクリプターのルックアップ    | 1 µs 未満         |
| バリデーション（一般的なスキーマ）        | 1–5 µs            |
| メソッド実行（ユーザーコード）            | 処理内容による    |
| msgpack デコード                          | 5–10 µs           |
| HTTP フレーミング                         | 50–200 µs         |

持続的なスループットが求められる場合は、WebSocket（呼び出しごとの HTTP フレーミングコストが発生しません）または TCP を使用してください。短命でバースト的なクライアント通信には HTTP で十分であり、あらゆるリバースプロキシ経由で動作します。
