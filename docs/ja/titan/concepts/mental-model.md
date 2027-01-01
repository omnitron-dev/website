---
sidebar_position: 3
id: "ja/titan/concepts/mental-model"
slug: "/ja/docs/titan/concepts/mental-model"
title: "メンタルモデル"
description: "動作中の Titan アプリケーションの捉え方。"
locale: "ja"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "8017e2ef1b5f0742"
---

# メンタルモデル {#mental-model}

動作中の Titan アプリケーションを、3 つの視点から見ていきます。

## 視点 1 — プロセス外からの視点 {#viewpoint-1--from-outside-the-process}

ネットワーク側から見た Titan サービスは、**バージョン付き識別子の背後にある名前付きメソッドの集まり**です。識別子は `name@semver` であり、公開されるメソッドは `@Public` が付与されたものすべてで、ワイヤーフォーマットには Netron が使われます（トランスポートは任意に選択できます）。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

クライアントは、どの DI コンテナがサービスをインスタンス化したか、どのモジュールがそれを宣言したか、どのライフサイクルフェーズが実行中であるかを気にしません。クライアントが気にするのはワイヤーコントラクトだけです。**ワイヤーコントラクトとは、TypeScript のインターフェースそのものです。**

## 視点 2 — サービスメソッド内部からの視点 {#viewpoint-2--from-inside-a-service-method}

メソッド本体の内部では、サービスは通常の TypeScript クラスです。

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

メソッド本体からは見えてい*ない*ものの、実際には裏で動作している仕組みは次のとおりです。

- コンテナはこのオブジェクトを 1 回だけインスタンス化し（デフォルトのスコープは Singleton）、すべての呼び出しで再利用します。
- `this.logger` は `LoggerModule` から提供されます（また、`logger.child({ service: 'orders' })` や `@Logger('orders')` によってスコープを設定できます）。
- `@Contract(OrdersContract)` が `@Service` の上に配置されているため、メソッド本体が実行される*前*に、Netron が `IdSchema` に照らして `id` 引数を検証します（不一致の場合は `TitanError` `400 INVALID_ARGUMENT` をスローします。`@Validate` や `422 ValidationError` を伴う `output` バリデーションを行う場合は、`ValidationMiddleware` でラップしてください）。
- Ingress ミドルウェアに `@omnitron-dev/titan/tracing` を組み込んでいる場合（`extractTraceparent` + `withTrace`）、`currentTrace()` は非同期スコープ全体でバインドされた状態を維持します（なお、`v0.4.46` 時点では Netron は `traceparent` ヘッダーを自動伝播しないため、送信ヘッダーは `formatTraceparent` を使って明示的に接続してください）。
- エラーのワイヤー上の振る舞いはトランスポートによって異なります。
  - `TitanError`（`NetronError`、`HttpError`、`ValidationError` などのサブクラスを含む）は、すべてのトランスポートにおいて `code`、`httpStatus`、`message`、`details` を保持したまま転送されます。
  - **HTTP** 経由でスローされた通常の `Error` / `TypeError` は `toTitanError` を通り、`500 INTERNAL_ERROR` として返されます。**バイナリトランスポート**（WebSocket、TCP、Unix）経由では、msgpack シリアライザーが ext `126` を使って標準 `Error` サブクラスをエンコードし、デフォルトでスタックトレースを除去しつつ、クラスの識別情報とメッセージを保持します（[シリアライズ](../netron/serialization.md)を参照してください）。

  このことは、エラーメッセージに何を含めるかを考える上で重要です。バイナリトランスポートでは**メッセージがそのまま相手側に渡る**ため、`throw new Error(\`bad password for ${user}\`)` と書くとその文字列が呼び出し元に送信されてしまいます。想定内の失敗にはクライアント向けの意図したメッセージを持つ `TitanError` をスローし、機密性の高い詳細は別途ログに記録してください。

開発者はこれらの仕組みが存在しないかのようにメソッドを記述でき、フレームワーク側がそれらを自動で組み込みます。

## 視点 3 — ライフサイクルからの視点 {#viewpoint-3--from-the-lifecycles-perspective}

ライフサイクルのステートマシンは、アプリケーションを**トポロジカルソートされたプロバイダーの集合**として捉えます。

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

- あるプロバイダーの `onInit` は、依存しているすべてのプロバイダーの `onInit` が完了した後にのみ呼び出されます。
- 各プロバイダーは、所有元のモジュールがモジュールの逆依存順序で `onStop` / `onDestroy` を実行するより前に、破棄処理（`onDestroy` / `dispose` / `@PreDestroy`）が実行されます。
- Eager な `onInit` 中に失敗すると `Application.create()` が拒否（reject）されます。モジュールの `onStart` 中に失敗すると、すでに開始されたモジュールを `onStop` でロールバックし、コンテナを破棄（dispose）します。
- `onStop` / `onDestroy` 中の失敗は（タイムアウトを除き）ログに記録され、残りのモジュールやプロバイダーのクリーンアップが継続されます。

これは、現代的な DI フレームワーク（Spring、Guice、Dagger）が提供するものと同じ保証です。ライフサイクル状態の実装は[ソースリポジトリ](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts)で確認できます。ただし、このソースファイルはサポートされたパッケージインポートではないため、公開されている[アプリケーションおよびライフサイクル API](../../reference/api-index.mdx)を使用してください。

## 押さえておくべき 3 つの原則 {#three-things-to-internalise}

### 1. コンテナがすべて {#1-the-container-is-the-world}

「X はどこから来るのか？」と疑問に思ったとき、その答えは常に「何らかのモジュールで宣言されたプロバイダーからコンテナが解決したもの」です。グローバル変数は存在しません。`Object` に保存されたシングルトンや、`state.ts` ファイルからインポートされるシングルトンもありません。モジュールレベルの状態に手を伸ばしたくなったら、それは Titan のモデルから外れようとしています。

### 2. メソッドは単なるメソッド {#2-methods-are-just-methods}

`@Public` メソッドは、Netron からディスパッチできるという点を除けば、プライベートメソッドと何ら変わりません。同じクラス内から `this.findById(...)` を呼び出せば、それは通常のメソッド呼び出しです。同一プロセス内の別のサービスから `other.findById(...)` を呼び出しても、やはり通常のメソッド呼び出しです。呼び出しがネットワーク境界（ワイヤー）を越えるときにだけ Netron が関与し、しかもメソッド本体からは Netron の関与は見えません。

Titan サービスのテストが簡単なのはこのためです。モックの依存関係を渡してクラスをインスタンス化し、メソッドを直接呼び出すだけで済みます。ワイヤー層そのものをテストするのでない限り、「テストクライアント」は必要ありません。

### 3. フレームワークは邪魔をしない {#3-the-framework-gets-out-of-the-way}

`Application` が起動した後は、リクエスト処理中にフレームワークが行うことはほとんどありません。Netron がパケットをデコードし、マップからサービスを検索し、パラメーターを検証し、メソッドを呼び出して、結果をエンコードするだけです。呼び出しごとにコンテナが参照されることはありません（サービスはデフォルトでシングルトンであり、インスタンスはすでにメモリ上に存在するためです）。ライフサイクルも参照されません（すでに `onStart` を完了し、`onStop` を待機している状態だからです）。

実行されているのは Node.js プロセス上の TypeScript メソッドです。フレームワークは周囲を支える足場であり、呼び出しごとに解釈を行うインタープリターではありません。

## パフォーマンスへの意味 {#what-this-means-for-performance}

Titan サービスのホットパスは次のとおりです。

1. トランスポートがバイト列を受信する。
2. msgpack がリクエストへとデシリアライズする。
3. サービスディスクリプターを検索する（Map の 1 回のルックアップ）。
4. パラメーターを検証する（事前コンパイル済みの Zod バリデーター）。
5. メソッドを呼び出す。
6. 結果をシリアライズする。
7. トランスポートがバイト列を送信する。

ステップ 3〜6 がフレームワークのコードです。これらは呼び出しあたり O(1) です。DI コンテナはホットパス上にありません。ライフサイクルもホットパス上にありません。イベントバスもホットパス上にありません。

Titan のスループットをチューニングするときに調整対象となるのは、メソッド本体、バリデーションスキーマ、そしてトランスポート設定です。フレームワーク自体は、実行時にはほぼ存在しないに等しい負荷しかかけません。

Titan がコンテナを構築しトランスポートを開始する順序については、[アプリケーションのブートストラップ](../application/bootstrap.md)を参照してください。
