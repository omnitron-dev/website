---
sidebar_position: 1
id: "ja/titan/netron"
slug: "/ja/docs/titan/netron"
title: "Netron RPC の概要"
description: "トランスポートに依存しない RPC プレーン — HTTP、WebSocket、TCP、Unix のすべてで同一のサービスインターフェースを提供します。"
locale: "ja"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron RPC の概要 {#netron-rpc}

Netron は Titan に搭載されている RPC プレーンです。その役割は明快で、TypeScript クラスのメソッドをネットワーク越しに公開し、受信した呼び出しをそれらのメソッドへディスパッチします。永続的なパケットトランスポート（WebSocket、TCP、Unix）ではバイナリの msgpack を使用し、HTTP では JSON を使用します。コントラクトは TypeScript インターフェースそのものです。

このページは Netron のエントリーポイントです。各仕組みの詳細は以下のページで解説しています。

| ページ                                            | トピック                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| [サービス](./netron/services.md)                  | `@Service` クラスの定義、ディスクリプタ、ピア                            |
| [トランスポート](./netron/transports.md)          | HTTP / WebSocket / TCP / Unix — 用途別の使い分け                         |
| [ミドルウェア](./netron/middleware.md)            | 呼び出し単位のラッピング（認証、レート制限、トレーシング）               |
| [認証](./netron/authentication.md)                | ID、クレーム、ポリシー                                                   |
| [ストリーミング](./netron/streaming.md)           | AsyncIterable メソッド、バックプレッシャー                               |
| [マルチバックエンド](./netron/multi-backend.md)   | クライアントから複数サーバーへの接続、フェイルオーバー、負荷分散         |
| [シリアライゼーション](./netron/serialization.md) | ワイヤーフォーマット、msgpack、カスタムコーデック                        |

## 簡単な概要 {#the-short-tour}

サーバー側 — サービスを定義し、実行中の `Netron` インスタンスにトランスポートサーバーをバインドします。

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

クライアント側 — 接続して `RemotePeer` を取得し、型付きプロキシを解決します。

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

これがコアとなる API サーフェスです。バージョニング、ルーティング、シリアライゼーション、エラーマッピングはすべてこの背後で処理されます（分散トレースの伝播には、ミドルウェアと送信側呼び出し元で `@omnitron-dev/titan/tracing` を明示的に組み込んでください）。

> ブラウザー内クライアントは独自の接続 API を持つ別パッケージ（`@omnitron-dev/netron-browser`）です。このページではサーバー側の `@omnitron-dev/titan/netron` ランタイムについて説明します。

## Netron が提供する機能 {#what-netron-is}

Netron は意図的にスコープを定めた、いくつかの具体的な要素で構成されています。

- **サービスディスクリプタシステム:** `@Service` によって型付きコントラクトを登録し、クライアントは名前とバージョンによってそれを解決します。
- **トランスポートの抽象化:** 4 つのトランスポートが組み込まれており、すべてが同一のサービスサーフェスを共有します。カスタムトランスポートをプラグインすることも可能です。
- **ミドルウェアパイプライン（HTTP トランスポート）:** 認証、レート制限、トレーシング、ロギングといった横断的関心事のための呼び出し単位のラッピング機能です。永続トランスポート（WS/TCP/Unix）では、パイプラインではなくディスパッチ時にインラインで認証を適用します。
- **認証ポリシーフレームワーク:** 認証（Authentication）と認可（Authorisation）を明確に分離し、`BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` など）を通じて合成可能なポリシーを提供します。
- **マルチバックエンドクライアント:** 1 つのクライアントから複数のサーバーへルーティングでき、ヘルス状態を考慮したフェイルオーバー、サーキットブレーカー、サービス単位のルーティングルールを備えています。
- **ストリーミングプリミティブ:** `NetronReadableStream` / `NetronWritableStream`（`readable-stream` によるオブジェクトモードの Node ストリーム）により、WebSocket / TCP / Unix 上で長寿命のデータをやり取りできます。`async *` ジェネレーターメソッドは、リモート呼び出し元向けに自動的にストリームへラップされます。

## Netron のスコープ外 {#what-netron-is-not}

- **サービスメッシュではありません:** クラスター規模のサービスディスカバリー、mTLS、トラフィックシェーピングはスコープ外です。これらが必要な場合は、専用のメッシュ（Linkerd、Istio、Consul Connect）をご使用ください。
- **キューではありません:** Netron の呼び出しはリクエスト／レスポンス型です（レスポンスとしてストリームを返すことは可能です）。疎結合な非同期処理には、[`titan-events`](./modules/events) または [`titan-notifications`](./modules/notifications) をご使用ください。
- **スキーマ言語ではありません:** TypeScript インターフェースそのものがスキーマとなります。`.proto` ファイルや OpenAPI YAML は不要です。

## パフォーマンス特性 {#performance-characteristics}

ウォームアップ済みコネクションにおける 1 呼び出しあたりのコスト（HTTP/1.1 + JSON、localhost、ミドルウェアなしの場合。なお、WebSocket/TCP/Unix でのバイナリ msgpack エンコード／デコードは約 5〜10 µs です）：

| 操作                                  | おおよそのコスト |
| ------------------------------------- | ---------------- |
| JSON エンコード（小規模ペイロード）   | 5–15 µs          |
| サービスディスクリプタ参照            | <1 µs            |
| バリデーション（一般的なスキーマ）    | 1–5 µs           |
| メソッド呼び出し（ユーザーコード）    | 処理内容による   |
| JSON デコード                         | 5–15 µs          |
| HTTP フレーミング                     | 50–200 µs        |

持続的なスループットが求められる場合は、WebSocket（呼び出しごとの HTTP フレーミングコストが発生しない）または TCP をご使用ください。バースト的で短命なクライアントの場合は HTTP で問題なく動作し、あらゆるリバースプロキシを経由できます。
