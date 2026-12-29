---
sidebar_position: 1
id: "ja/titan/netron"
slug: "/ja/docs/titan/netron"
title: "Netron RPC 概要"
description: "HTTP、WebSocket、TCP、Unix で同じサービスサーフェスを提供する、トランスポート非依存の RPC プレーンです。"
locale: "ja"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Netron RPC 概要 {#netron-rpc}

Netron は Titan に標準搭載されている RPC プレーンです。その役割はシンプルで、TypeScript クラスを受け取り、そのメソッドをネットワーク越しに公開し、受信した呼び出しを元のメソッドへディスパッチすることです。ワイヤフォーマットにはバイナリの msgpack を使用し、コントラクトには TypeScript インターフェースを使用します。

このページは Netron のエントリーポイントです。詳細な仕組みについては以下の各ページをご参照ください。

| ページ | トピック |
| ------ | -------- |
| [サービス](./netron/services.md) | `@Service` クラス、ディスクリプタ、ピアの定義 |
| [トランスポート](./netron/transports.md) | HTTP / WebSocket / TCP / Unix — 用途に応じた選択方法 |
| [ミドルウェア](./netron/middleware.md) | 呼び出しごとのラッピング（認証、レート制限、トレーシング） |
| [認証](./netron/authentication.md) | ID、クレーム、ポリシー |
| [ストリーミング](./netron/streaming.md) | AsyncIterable メソッド、バックプレッシャー |
| [マルチバックエンド](./netron/multi-backend.md) | 1 クライアント → 複数サーバー、フェイルオーバー、ロードバランシング |
| [シリアライゼーション](./netron/serialization.md) | ワイヤフォーマット、msgpack、カスタムコーデック |

## クイックツアー {#the-short-tour}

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

これがコアとなる API サーフェスです。バージョニング、ルーティング、シリアライゼーション、エラーマッピング、トレース伝播はすべてこの背後で自動的に処理されます。

> ブラウザー内クライアントは独自の接続 API を備えた別パッケージ（`@omnitron-dev/netron-browser`）として提供されています。このページではサーバー側の `@omnitron-dev/titan/netron` ランタイムについて解説します。

## Netron が提供するもの {#what-netron-is}

Netron は、それぞれ明確なスコープを持つ以下の機能で構成されています。

- **サービスディスクリプタシステム:** `@Service` により型付きのコントラクトを登録し、クライアントは名前とバージョンでサービスを解決します。
- **トランスポート抽象化:** 4 種類のトランスポートが組み込まれており、すべて同じサービスサーフェスを共有します。カスタムトランスポートをプラグインとして追加することも可能です。
- **ミドルウェアパイプライン（HTTP トランスポート）:** 認証、レート制限、トレーシング、ロギングなどの横断的関心事について、呼び出しごとのラッピングを行います。永続接続型トランスポート（WS / TCP / Unix）では、パイプラインではなくディスパッチ時にインラインで認証を適用します。
- **認証・認可ポリシーフレームワーク:** 認証（Authentication）と認可（Authorisation）を分離された関心事として扱い、`BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` など）を通じて組み合わせ可能なポリシーを提供します。
- **マルチバックエンドクライアント:** 1 つのクライアントから複数のサーバーへルーティングでき、ヘルス状態を考慮したフェイルオーバー、サーキットブレーカー、サービスごとのルーティングルールを備えています。
- **ストリーミングプリミティブ:** `NetronReadableStream` / `NetronWritableStream`（`readable-stream` 経由のオブジェクトモード Node ストリーム）が、WebSocket / TCP / Unix 上で長時間接続のデータを伝送します。`async *` ジェネレーターメソッドは、リモート呼び出し元向けに自動的にストリームへラップされます。

## Netron が対象としないもの {#what-netron-is-not}

- **サービスメッシュではありません:** クラスター規模でのサービスディスカバリー、mTLS、トラフィックシェイピングは対象外です。これらが必要な場合は、専用のサービスメッシュ（Linkerd、Istio、Consul Connect）をご利用ください。
- **キューではありません:** Netron の呼び出しはリクエスト／レスポンス型です（レスポンスとしてストリームを返すことは可能です）。疎結合な非同期処理には、[`titan-events`](./modules/events) または [`titan-notifications`](./modules/notifications) をご使用ください。
- **スキーマ言語ではありません:** TypeScript インターフェースそのものがスキーマとなります。`.proto` ファイルや OpenAPI YAML は不要です。

## パフォーマンス特性 {#performance-characteristics}

ウォームアップ済みの接続（HTTP/1.1、localhost、ミドルウェアなし）における呼び出しあたりの処理コストは以下のとおりです。

| 処理 | 概算コスト |
| ---- | ---------- |
| msgpack エンコード（小規模ペイロード） | 5–10 µs |
| サービスディスクリプタ検索 | <1 µs |
| バリデーション（一般的なスキーマ） | 1–5 µs |
| メソッド実行（ユーザーコード） | 実装に依存 |
| msgpack デコード | 5–10 µs |
| HTTP フレーミング | 50–200 µs |

持続的なスループットが求められる場合は、呼び出しごとの HTTP フレーミングコストがかからない WebSocket または TCP を使用してください。短命でバースト的なクライアントの場合は HTTP で問題なく動作し、あらゆるリバースプロキシ経由で利用できます。
