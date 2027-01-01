---
sidebar_position: 1
id: "ja/titan/netron"
slug: "/ja/docs/titan/netron"
title: "Netron RPC 概要"
description: "HTTP、WebSocket、TCP、Unix 間で同一のサービスサーフェスを提供するトランスポート非依存の RPC プレーンです。"
locale: "ja"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Netron RPC {#netron-rpc}

Netron は Titan が提供する RPC プレーンです。役割はシンプルで、TypeScript のクラスを受け取り、そのメソッドをネットワーク越しに公開し、受信した呼び出しを対応するメソッドへディスパッチします。ワイヤフォーマットにはバイナリの msgpack を使用し、コントラクトは TypeScript インターフェースそのものになります。

このページは Netron のエントリーポイントです。各仕組みの詳細は以下のページをご覧ください。

| ページ                                            | トピック                                               |
| ------------------------------------------------- | ------------------------------------------------------ |
| [サービス](./netron/services.md)                  | `@Service` クラス、ディスクリプタ、ピアの定義          |
| [トランスポート](./netron/transports.md)          | HTTP / WebSocket / TCP / Unix — 用途に応じた選択基準   |
| [ミドルウェア](./netron/middleware.md)              | 呼び出しごとのラッピング（認証、レート制限、トレーシング） |
| [認証](./netron/authentication.md)                | アイデンティティ、クレーム、ポリシー                   |
| [ストリーミング](./netron/streaming.md)           | AsyncIterable メソッド、バックプレッシャー             |
| [マルチバックエンド](./netron/multi-backend.md)   | クライアント → 複数サーバー、フェイルオーバー、ロードバランシング |
| [シリアライゼーション](./netron/serialization.md) | ワイヤフォーマット、msgpack、カスタムコーデック        |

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

これがコアとなる API サーフェスです。バージョニング、ルーティング、シリアライゼーション、エラーマッピングはすべてその背後で処理されます（分散トレースの伝播を行う場合は、ミドルウェアと送信元の呼び出し側で `@omnitron-dev/titan/tracing` を明示的に組み込んでください）。

> ブラウザ内クライアントは独自の接続 API を持つ別パッケージ
> （`@omnitron-dev/netron-browser`）として提供されています。このページでは
> サーバーサイドの `@omnitron-dev/titan/netron` ランタイムについて説明します。

## Netron の特徴 {#what-netron-is}

Netron は、それぞれ明確なスコープを持つ以下の要素で構成されています。

- **サービスディスクリプタシステム:** `@Service` が型付きコントラクトを登録し、
  クライアントは名前とバージョンでそれを解決します。
- **トランスポートの抽象化:** 4 つのトランスポートが組み込まれており、すべて
  同じサービスサーフェスを共有します。カスタムトランスポートを追加できるプラガブル設計です。
- **ミドルウェアパイプライン（HTTP トランスポート）:** 認証、レート制限、
  トレーシング、ロギングなどの横断的関心事を呼び出しごとにラップします。
  永続トランスポート（WS/TCP/Unix）では、パイプラインではなくディスパッチ時に
  インラインで認証を強制します。
- **認証・認可ポリシーフレームワーク:** 認証（Authentication）と認可（Authorisation）を
  明確に分離し、`BuiltInPolicies`（`requireRole`、`requireAnyRole`、
  `requirePermission` など）を通じて合成可能なポリシーを提供します。
- **マルチバックエンドクライアント:** 1 つのクライアントから多数のサーバーへ
  ルーティングでき、ヘルス状態を考慮したフェイルオーバー、サーキットブレーカー、
  サービスごとのルーティングルールを備えています。
- **ストリーミングプリミティブ:** `NetronReadableStream` /
  `NetronWritableStream`（`readable-stream` を介したオブジェクトモードの Node ストリーム）により、
  WebSocket / TCP / Unix 経由で長寿命のデータをやり取りできます。`async *` ジェネレーターメソッドは、
  リモート呼び出し元向けに自動的にストリームへラップされます。

## Netron が対象としない領域 {#what-netron-is-not}

- **サービスメッシュではありません:** クラスタースコープでのサービスディスカバリ、
  mTLS、トラフィックシェーピングは対象外です。これらの用途には専用のサービスメッシュ
  （Linkerd、Istio、Consul Connect）をご利用ください。
- **キューではありません:** Netron の呼び出しはリクエスト／レスポンス型です（レスポンスが
  ストリームになることはあります）。疎結合な非同期処理には
  [`titan-events`](./modules/events) または
  [`titan-notifications`](./modules/notifications) をご使用ください。
- **スキーマ言語ではありません:** TypeScript インターフェースそのものがスキーマです。
  `.proto` ファイルや OpenAPI YAML は不要です。

## パフォーマンス特性 {#performance-characteristics}

ウォームアップ済みの接続（HTTP/1.1、localhost、ミドルウェアなし）における
呼び出しごとのコストは次のとおりです。

| 操作                                  | 概算コスト |
| ------------------------------------- | ---------- |
| msgpack エンコード（小さいペイロード） | 5–10 µs    |
| サービスディスクリプタ検索            | <1 µs      |
| バリデーション（一般的なスキーマ）    | 1–5 µs     |
| メソッド呼び出し（ユーザーコード）    | 実装に依存 |
| msgpack デコード                      | 5–10 µs    |
| HTTP フレーミング                     | 50–200 µs  |

持続的なスループットが必要な場合は WebSocket（呼び出しごとの HTTP フレーミング
コストがありません）または TCP を使用してください。バースト的で短命なクライアントの場合は
HTTP で十分であり、あらゆるリバースプロキシ経由で動作します。
