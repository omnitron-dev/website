---
sidebar_position: 1
id: "ja/titan/concepts/design-principles"
slug: "/ja/docs/titan/concepts/design-principles"
title: "設計原則"
description: "TitanのあらゆるAPIを形作る7つの設計上の決定。"
locale: "ja"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# 設計原則 {#design-principles}

どのフレームワークにも、構造を支える中核的な設計上の決定がいくつかあります。Titanには7つの原則があります。これらはフレームワーク内部における譲れない前提であり、フレームワークがどのように設計されたか、なぜAPIが現在の姿になっているのか、そしてその上にアプリケーションを構築する際に何が変わるのかを決定づけています。

## 1. 暗黙の動作より明示性を重視する {#1-explicitness-over-magic}

アプリケーションのプロバイダーとインポートは明示的に登録します。

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

一部のAPIでは検出機能や規約も使用されます。たとえば、スケジューラーやイベントのデコレーターは登録済みプロバイダーをスキャンし、モジュール検出は設定されたパスを読み込み、特定のメソッドデコレーターは規約に沿ったインスタンスフィールドや環境フォールバックを読み取ります。依存関係の供給源がコンストラクターインジェクションだけだと決めつけず、各デコレーターの結線コントラクトを確認してください。

## 2. 使用する分だけコストを払う {#2-pay-only-for-what-you-use}

Titanモジュールはそれぞれ独立したワークスペースパッケージですが、Titanコア自体はすでにPino、Zod、WebSocketサポートなどのランタイムライブラリに依存しています。コアモジュールを無効化しない限り、ConfigとLoggerはデフォルトで読み込まれます。使用されない統合機能は、インストールグラフからパッケージを取り除かなくても初期化を回避できる場合があります。

インストールコストを把握するには、[モジュール依存関係一覧](../modules/module-map.mdx#install-footprint)とパッケージマニフェストを参照してください。パッケージが分割されていることだけでは、ランタイムフットプリントの削減や独立したバージョン互換性は保証されません。

## 3. 同じプリミティブでシステムを運用する {#3-the-same-primitives-operate-the-system}

OmnitronはTitanのライフサイクル、DI、Netron RPCの上に構築されています。CLIとConsoleは公開されているデーモンサービスを利用します。スタンドアロンのTitanサービスには、依然として独自の結線、認証、計測処理が必要です。モジュールをインポートしただけで、デーモンのHTTPメトリクスサーバーやオーケストレーターブリッジを自動的に獲得するわけではありません。

ヘルスチェックRPCとHTTPプローブは異なるエントリーポイントです。ある挙動を特定のモジュールに起因するものと判断する前に、運用者が実際に使用しているルートまたはサービスメソッドを追跡してください。

## 4. コントラクトはTypeScriptの型である {#4-the-contract-is-a-typescript-type}

サーバーとあらゆる呼び出し元（ブラウザー、モバイル、サービス間通信、CLI）との間の通信コントラクトは、**TypeScriptのサービスインターフェースそのもの**です。コード生成ステップは不要です。同期を保つべきOpenAPI仕様も、protobufのコンパイルもありません。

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

サーバー側でシグネチャを変更すると、同じ`tsc`の実行内で、すべての呼び出し元のビルドが失敗します。コントラクトの乖離はコンパイルエラーとして検出されるのであり、深夜3時の本番障害アラートにはなりません。

## 5. エラーは値である {#5-errors-are-values}

失敗する可能性のあるサービスメソッドは、型付きエラー（`TitanError`およびそのサブクラス）をスローします。各エラーにはHTTPスタイルのステータス、構造化された`details`ペイロード、安定した`code`が含まれます。クライアントは同じペイロードを持つ同じ型付きエラーを受け取ります。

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

**HTTP**トランスポート経由では、コードから送出されたネイティブの`Error`インスタンスは`toTitanError`を通じて`ErrorCode.INTERNAL_ERROR`（ステータス`500`）に変換され、サーバー側でログに記録されます。**バイナリのNetronトランスポート**（WebSocket、TCP、Unix）経由では、標準の`Error`サブクラスはクラス情報とメッセージを保持したままmsgpack ext `126`としてシリアライズされます（スタックトレースはデフォルトで省略されます）。クライアント向けのエラーについては、生の`Error`メッセージをそのまま通信経路に流すのではなく、意図したメッセージを伴う明示的な`TitanError`インスタンスをスローしてください。

## 6. ライフサイクルは観測可能である {#6-lifecycle-is-observable}

プロバイダーは`onInit`と`onDestroy`（または`@PostConstruct` / `@PreDestroy`）を宣言し、`@Module`クラスは`onStart(app)`と`onStop(app)`を宣言します。Titanは依存順・逆依存順でモジュールの開始と停止を実行し、モジュールの破棄前にDIプロバイダーインスタンスを解放します。起動時に失敗が発生した場合は遷移を中止し、すでに開始されたモジュールをロールバックするため、「中途半端に初期化された」実行状態が生じることはありません。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

シャットダウン時には、グローバルな`gracefulShutdownTimeout`ウォッチドッグの監視下でライフサイクルフックが逆順に実行されます。強制終了の仕組みにより、ゾンビプロセスが残らないことが保証されます。

## 7. コンテナーが単一の信頼できる情報源である {#7-the-container-is-the-single-source-of-truth}

Titanが管理するすべてのオブジェクトはNexusコンテナーによって所有されます。コンテナーは依存関係を解決し、スコープを管理し、ミドルウェアを適用し、ライフサイクルフックを実行します。ここから次の3つの帰結が導かれます。

- **グローバル変数を持たない。** 「グローバルサービス」とは、コンテナー内のシングルトンスコープのプロバイダーを指します。
- **インスタンスが漏洩しない。** テストではテストごとに新しいコンテナーがインスタンス化されるため、テスト間で状態が持ち越されることはありません。
- **確認すべき場所は1か所だけ。** 「このアプリには何が含まれているのか」という問いに対する答えは、「モジュールによって宣言されたトポロジーに従い、コンテナーが保持しているすべて」です。

## これらの決定が生み出す全体像 {#the-shape-these-decisions-produce}

外部から見たTitanアプリケーションは次の要素で構成されます。

- すべてを所有する単一の`Application`オブジェクト。
- imports / exports / providersが宣言されたモジュールのツリー。
- Netron経由で公開される一連のサービス。
- 一連のオプショナルなエコシステムモジュール（config、logger、db、cacheなど）。
- 環境依存の暗黙的な状態がゼロであること。

サービスメソッドの内部から見たTitanアプリケーションは次のようになります。

- `this`はサービスインスタンスであり、依存関係がコンストラクターインジェクションによって注入されています。
- `@Service`の上位にクラスレベルの`@Contract`が宣言されている場合（または`ValidationMiddleware`による入出力全体の検証を使用している場合）、入力引数は自動的に検証されます。
- イングレスミドルウェア（`extractTraceparent` + `withTrace`）に組み込まれている場合、W3Cトレースコンテキストは`@omnitron-dev/titan/tracing`を介して現在の非同期スコープにバインドされたまま維持されます。
- 構造化ロギングは`LOGGER_TOKEN`（`ILogger`）または`@Logger()`を通じて注入されます。
- スローされたエラーは通信経路上で構造化されたレスポンスになります（すべてのトランスポートで`TitanError`として扱われ、HTTPでは通常の`Error`が`500 INTERNAL_ERROR`としてラップされます）。

これがフレームワークの全体像です。具体的な仕組みについては、この先のセクションをご覧ください。
