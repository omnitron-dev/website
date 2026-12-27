---
sidebar_position: 1
id: "ja/titan/concepts/design-principles"
slug: "/ja/docs/titan/concepts/design-principles"
title: "設計原則"
description: "Titan のあらゆる API を形作る 7 つのエンジニアリング上の設計判断。"
locale: "ja"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# 設計原則 {#design-principles}

どのフレームワークにも、構造を支える中核となる設計判断がいくつか存在します。Titan には 7 つの設計原則があります。これらはフレームワーク内部における譲れない前提であり、Titan がどのように設計されたか、API がなぜこのような形になっているか、そしてその上にアプリケーションを構築する際に何が変わるかを決定づけています。

## 1. 暗黙よりも明示性を優先する {#1-explicitness-over-magic}

アプリケーションのプロバイダーやインポートは明示的に登録します。

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

一部の API ではディスカバリーや規約も併用されます。たとえば、スケジューラーやイベントのデコレーターは登録済みのプロバイダーをスキャンし、モジュールディスカバリーは設定されたパスを読み込みます。また、特定のメソッドデコレーターは規約に沿ったインスタンスフィールドやアンビエントなフォールバックを参照します。コンストラクターインジェクションのみが依存関係の供給元であると思い込まず、各デコレーターのワイヤリング規約を確認してください。

## 2. 使う分だけコストを払う {#2-pay-only-for-what-you-use}

Titan のモジュールは独立したワークスペースパッケージですが、Titan コア自体が Pino や Zod、WebSocket サポートなどのランタイムライブラリにすでに依存しています。コアモジュールを無効にしない限り、Config と Logger はデフォルトで読み込まれます。未使用の連携機能は初期化を回避できますが、そのパッケージがインストールグラフから除外されるわけではありません。

インストールコストを把握するには、[モジュール依存関係インベントリ](../modules/module-map.mdx#install-footprint)と各パッケージのマニフェストを参照してください。パッケージを分割するだけでは、ランタイムフットプリントの削減や独立したバージョン互換性は保証されません。

## 3. 同じプリミティブがシステムを動かす {#3-the-same-primitives-operate-the-system}

Omnitron は Titan のライフサイクル、DI、および Netron RPC の上に構築されています。CLI と Console は公開されているデーモンサービスを利用します。スタンドアロンの Titan サービスであっても独自のワイヤリング、認証、計装が必要であり、モジュールをインポートしただけでデーモンの HTTP メトリクスサーバーやオーケストレーターブリッジが自動的に組み込まれるわけではありません。

ヘルスチェック用 RPC と HTTP プローブは異なるエントリーポイントです。動作の原因を特定のモジュールに帰属させる前に、運用者が実際に使用しているルートまたはサービスメソッドをトレースしてください。

## 4. コントラクトは TypeScript の型そのもの {#4-the-contract-is-a-typescript-type}

サーバーとあらゆる呼び出し元（ブラウザー、モバイル、サービス間通信、CLI）の間のワイヤーコントラクトは、**TypeScript のサービスインターフェースそのもの**です。コード生成ステップはありません。同期を維持すべき OpenAPI 仕様もありません。protobuf のコンパイルも不要です。

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

サーバー側でシグネチャを変更すると、同じ `tsc` の実行の中で、すべての呼び出し元でビルドが失敗します。仕様の乖離は深夜 3 時の本番障害アラートではなく、コンパイルエラーとして検出されます。

## 5. エラーも値として扱う {#5-errors-are-values}

失敗する可能性のあるサービスメソッドは、型付きエラー（`TitanError` およびそのサブクラス）をスローします。各エラーは HTTP スタイルのステータス、構造化された `details` ペイロード、そして安定した `code` を保持します。クライアントは同じペイロードを持つ同じ型付きエラーを受け取ります。

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

コードから送出されたネイティブの `Error` インスタンスは `ErrorCode.INTERNAL_ERROR`（ステータス 500）でラップされ、元のスタックトレースとともにサーバー側でログに記録されます。構造のない不透明な 500 エラーがクライアントにそのまま返されることはありません。

## 6. ライフサイクルを観測可能にする {#6-lifecycle-is-observable}

すべてのサービスは `onInit`、`onStart`、`onStop`、`onDestroy` を宣言できます。コンテナはこれらを**依存関係順**に呼び出します。依存先が多いサービスほど依存先の後に初期化され、依存先より先にシャットダウンされます。いずれかのフェーズで失敗が発生すると、対応する状態遷移が型付きエラーによって中止されます。一部のサービスだけが準備完了で他が未完了という「中途半端に初期化された」状態は存在しません。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

シャットダウン時は、グローバルな `gracefulShutdownTimeout` ウォッチドッグの監視下でライフサイクルフックが逆順に実行されます。強制終了によってゾンビプロセスが残らないことが保証されます。

## 7. コンテナを唯一の信頼できる情報源とする {#7-the-container-is-the-single-source-of-truth}

Titan が管理するすべてのオブジェクトは Nexus コンテナによって所有されます。コンテナが依存関係を解決し、スコープを管理し、ミドルウェアを適用し、ライフサイクルフックを発火します。ここから次の 3 つの帰結が導かれます。

- **グローバル変数を持たない。**「グローバルサービス」とは、コンテナ内のシングルトンスコープのプロバイダーを指します。
- **インスタンスのリークがない。** テストではテストごとに新しいコンテナがインスタンス化されるため、テスト間で状態が持ち越されません。
- **参照先が 1 か所に集約される。**「このアプリには何が含まれているか？」に対する答えは、「モジュールによって宣言されたトポロジーに従い、コンテナが保持しているものすべて」になります。

## これらの設計判断が形作る構造 {#the-shape-these-decisions-produce}

外部から見た Titan アプリケーションは、次のような姿をしています。

- すべてを所有する単一の `Application` オブジェクト。
- 宣言された imports / exports / providers を持つモジュールのツリー。
- Netron 経由で公開されるサービス群。
- オプションのエコシステムモジュール群（config、logger、db、cache など）。
- アンビエントな状態の排除（ゼロアンビエントステート）。

サービスメソッドの内部から見た Titan アプリケーションは、次のような姿をしています。

- `this` は、コンストラクターインジェクションによって依存関係が注入されたサービスインスタンスです。
- メソッドのパラメーターは、宣言されたスキーマに対して検証されます。
- トレースコンテキストが現在の非同期スコープにアタッチされています。
- `this.logger` 経由でアクセスできるロガーは、サービス名にバインドされています。
- スローされたエラーは、通信経路上で型付きレスポンスに変換されます。

これがフレームワークの全体像です。具体的な仕組みについては、以降のセクションをお読みください。
