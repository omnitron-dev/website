---
sidebar_position: 3
id: "ja/titan/concepts/mental-model"
slug: "/ja/docs/titan/concepts/mental-model"
title: "メンタルモデル"
description: "実行中の Titan アプリケーションを、Netron のワイヤーコントラクト、DI サービスの内部動作、モジュールライフサイクルの 3 つの視点から理解します。"
locale: "ja"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# メンタルモデル {#mental-model}

実行中の Titan アプリケーションの全体像を、3 つの視点から説明します。

## 視点 1 — プロセスの外部から {#viewpoint-1--from-outside-the-process}

ネットワーク側から見た Titan サービスは、**バージョン付きの識別子の背後にある名前付きメソッドの集合**です。識別子は `name@semver` であり、公開されるメソッドは `@Public` が付与されたものすべてで、ワイヤーフォーマットは Netron です（トランスポートは任意に選択できます）。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

クライアントは、どの DI コンテナがサービスをインスタンス化したか、どのモジュールがそれを宣言したか、あるいはどのライフサイクルフェーズが実行中であるかを気にしません。クライアントが気にするのはワイヤーコントラクトだけです。**そして、そのワイヤーコントラクトこそが TypeScript インターフェースです。**

## 視点 2 — サービスメソッドの内部から {#viewpoint-2--from-inside-a-service-method}

メソッド本体の内部では、サービスは通常の TypeScript クラスとして振る舞います。

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

メソッド本体からは*見えません*が、実際には裏で次のように機能しています。

- コンテナはこのオブジェクトを一度だけインスタンス化し（デフォルトのスコープは Singleton です）、すべての呼び出しで再利用します。
- `this.logger` は `LoggerModule` から提供されます（`logger.child({ service: 'orders' })` または `@Logger('orders')` を使ってスコープを設定できます）。
- `@Contract(OrdersContract)` が `@Service` の上に配置されているため、メソッド本体が実行される*前*に Netron が `id` 引数を `IdSchema` に対して検証します（一致しない場合は `TitanError` の `400 INVALID_ARGUMENT` をスローします。`422 ValidationError` を伴う `@Validate` や `output` の検証を行う場合は、`ValidationMiddleware` でラップしてください）。
- イングレスミドルウェアに `@omnitron-dev/titan/tracing`（`extractTraceparent` + `withTrace`）を組み込んでいる場合、非同期スコープ全体を通じて `currentTrace()` がバインドされた状態が維持されます（なお、`v0.4.51` では Netron は `traceparent` ヘッダーを自動伝播しないため、アウトバウンドヘッダーは `formatTraceparent` を使って明示的に接続してください）。
- エラーのワイヤー上の振る舞いはトランスポートによって異なります。
  - `TitanError`（`NetronError`、`HttpError`、`ValidationError` などのサブクラスを含む）は、すべてのトランスポートにおいて、`code`、`httpStatus`、`message`、`details` をそのまま保持した状態で伝送されます。
  - **HTTP** 経由でスローされた通常の `Error` / `TypeError` は `toTitanError` を通過し、`500 INTERNAL_ERROR` として返されます。**バイナリトランスポート**（WebSocket、TCP、Unix）では、msgpack シリアライザーが ext `126` を使って標準の `Error` サブクラスをエンコードし、デフォルトでスタックトレースを除去しつつ、クラスの識別情報とメッセージを保持します（[シリアライゼーション](../netron/serialization.md)を参照）。

  これはメッセージに何を含めるかにおいて重要です。バイナリトランスポートでは**メッセージがそのまま送信される**ため、`throw new Error(\`bad password for ${user}\`)` のようなコードはその文字列を呼び出し元に送ってしまいます。想定内の失敗にはクライアント向けに意図して作成したメッセージを持つ `TitanError` をスローし、機密性の高い詳細は別途ログに出力してください。

開発者はこれらが存在しないかのようにメソッドを記述し、フレームワークがそれらを裏で接続します。

## 視点 3 — ライフサイクルの観点から {#viewpoint-3--from-the-lifecycles-perspective}

ライフサイクルのステートマシンは、アプリケーションを**トポロジカルソートされたプロバイダーの集合**として認識します。

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

フレームワークは次のことを保証します。

- プロバイダーの `onInit` は、すべての依存関係の `onInit` が完了した後にのみ呼び出されます。
- プロバイダーは、それを所有するモジュールがモジュール依存関係の逆順で `onStop` / `onDestroy` を実行する前に破棄されます（`onDestroy` / `dispose` / `@PreDestroy`）。
- イーガーな `onInit` 中の失敗は `Application.create()` をリジェクトします。モジュールの `onStart` 中の失敗は、起動済みのモジュールを `onStop` でロールバックし、コンテナを破棄します。
- （タイムアウトを伴わない）`onStop` / `onDestroy` 中の失敗はログに記録され、残りのモジュールやプロバイダーのクリーンアップが続行されます。

これは、Spring、Guice、Dagger などの現代的な DI フレームワークが提供するのと同じ保証です。ライフサイクル状態の実装は[ソースリポジトリ](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts)で確認できます。このソースファイルはサポートされたパッケージインポート対象ではないため、公開されている[アプリケーションおよびライフサイクル API](../../reference/api-index.mdx)をご利用ください。

## 押さえておくべき 3 つのポイント {#three-things-to-internalise}

### 1. コンテナがすべてである {#1-the-container-is-the-world}

「X はどこから来ているのか？」と疑問に思ったとき、答えは常に「どこかのモジュールで宣言されたプロバイダーからコンテナが解決した」です。例外はありません。グローバル変数も、`Object` に保存されたシングルトンも、`state.ts` ファイルからインポートされる状態も存在しません。モジュールレベルの状態に手を伸ばしたくなったら、それは Titan のモデルから外れています。

### 2. メソッドは単なるメソッドである {#2-methods-are-just-methods}

`@Public` メソッドは、Netron からディスパッチできる点を除けばプライベートメソッドと何ら変わりません。同じクラス内部から `this.findById(...)` を呼び出せば、それは通常のメソッド呼び出しです。同じプロセス内の別サービスから `other.findById(...)` を呼び出しても、通常のメソッド呼び出しになります。呼び出しがネットワーク（ワイヤー）を越えるときにのみ Netron が関与しますが、その関与はメソッド本体からは見えません。

これが Titan サービスのテストが容易である理由です。モックの依存関係を使ってクラスをインスタンス化し、メソッドを直接呼び出すだけです。ワイヤー層そのものをテストするのでない限り、「テストクライアント」は必要ありません。

### 3. フレームワークは邪魔をしない {#3-the-framework-gets-out-of-the-way}

`Application` が起動した後は、リクエスト処理中にフレームワークが行うことはほとんどありません。Netron がパケットをデコードし、マップからサービスを検索し、パラメーターを検証して、メソッドを呼び出し、結果をエンコードするだけです。呼び出しのたびにコンテナに問い合わせることはありません（サービスはデフォルトでシングルトンであり、そのインスタンスはすでにメモリ上にあります）。ライフサイクルにも問い合わせません（`onStart` を終えて `onStop` を待っている状態だからです）。

実行しているのは Node.js プロセス上の TypeScript メソッドです。フレームワークは周囲を支える足場であり、呼び出しごとに解釈を行うインタープリターではありません。

## パフォーマンスへの意味 {#what-this-means-for-performance}

Titan サービスのホットパスは次のとおりです。

1. トランスポートがバイト列を受信する。
2. msgpack がリクエストへとデシリアライズする。
3. サービスディスクリプターの検索（Map のルックアップ 1 回）。
4. パラメーターの検証（事前コンパイルされた Zod バリデーター）。
5. メソッドの呼び出し。
6. 結果のシリアライズ。
7. トランスポートがバイト列を送信する。

ステップ 3〜6 がフレームワークのコードです。これらは呼び出しあたり O(1) です。DI コンテナはホットパス上にありません。ライフサイクルもホットパス上にありません。イベントバスもホットパス上にありません。

スループット向上のために Titan をチューニングする際、対象となるのはメソッド本体、検証スキーマ、およびトランスポート設定です。フレームワーク自体は実行時にほぼ意識する必要のないほど軽量です。

Titan がコンテナを構築しトランスポートを起動する順序については、[アプリケーションのブートストラップ](../application/bootstrap.md)を参照してください。
