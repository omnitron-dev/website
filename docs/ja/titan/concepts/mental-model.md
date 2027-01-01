---
sidebar_position: 3
id: "ja/titan/concepts/mental-model"
slug: "/ja/docs/titan/concepts/mental-model"
title: "メンタルモデル"
description: "実行中の Titan アプリケーションの捉え方。"
locale: "ja"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "eeaef8d13cebe5ae"
---

# メンタルモデル {#mental-model}

実行中の Titan アプリケーションの全体像を、3 つの視点から解説します。

## 視点 1 — プロセスの外部から {#viewpoint-1--from-outside-the-process}

ネットワーク側から見た Titan サービスとは、**バージョン付き識別子の背後にある名前付きメソッドの集合**です。識別子は `name@semver`、公開されるメソッドは `@Public` が付与されたものであり、ワイヤーフォーマットは Netron です（トランスポートは自由に選択できます）。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

クライアントは、どの DI コンテナがサービスをインスタンス化したか、どのモジュールがそれを宣言したか、どのライフサイクルフェーズが実行中であるかを気にしません。クライアントが気にするのはワイヤーコントラクトだけです。**そして、そのワイヤーコントラクトこそが TypeScript インターフェースです。**

## 視点 2 — サービスメソッドの内部から {#viewpoint-2--from-inside-a-service-method}

メソッド本体の内部では、サービスは通常の TypeScript クラスとして振る舞います。

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

メソッド本体からは*見えません*が、実際には次のような仕組みが動作しています。

- コンテナはこのオブジェクトを一度だけインスタンス化し（デフォルトスコープ: Singleton）、すべての呼び出しで再利用します。
- `this.logger` はサービス名にバインドされているため、すべてのログ行に `service: 'orders'` が自動的に付与されます。
- `id` パラメータは、メソッド本体が実行される*前*に `IdSchema` に対してバリデーションされます。
- 現在の非同期スコープにはトレースコンテキストが関連付けられており、このメソッドから他のサービスを呼び出すとコンテキストが伝播されます。
- このメソッドがスローしたエラーは、**元のクラスのまま**クライアントに届きます。`TitanError` は `code`、`message`、および詳細情報を保持した `TitanError` として届き、通常の `Error` は `Error` として、`TypeError` は `TypeError` として届きます。シリアライザーが `TitanError` とともに標準エラーを登録しているため、クラスのアイデンティティはワイヤー越しの通信後も維持されます。`NetronError` クラスや `InternalError` ラッパーは存在しません。

  これはメッセージに何を含めるかを決める上で重要です。**メッセージはそのままの文字列で送信される**ため、`throw new Error(\`bad password for ${user}\`)` と書くとその文字列が呼び出し元に送られます。デフォルトで取り除かれるのはスタックトレースのみであり（[シリアライゼーション](../netron/serialization.md)を参照）、メッセージは取り除かれません。クライアントに見せるべき内容については意図を明確にしたメッセージを持つ `TitanError` をスローし、詳細な情報は別途ログに記録してください。

開発者はこれらが存在しないかのようにメソッドを記述でき、フレームワークがそれらを裏側で組み込みます。

## 視点 3 — ライフサイクルの観点から {#viewpoint-3--from-the-lifecycles-perspective}

ライフサイクルの状態マシンは、アプリケーションを**トポロジカル順序に並べられたプロバイダーの集合**として認識します。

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

フレームワークは次のことを保証します。

- プロバイダーの `onInit` は、すべての依存先の `onInit` が完了した後にのみ呼び出されます。
- プロバイダーの `onStop` は、どの依存先の `onStop` よりも先に呼び出されます。
- `onInit` 中に障害が発生すると起動全体が中止され、部分的に初期化されたプロバイダーについてはクリーンアップ時に `onStop` が呼び出されます。
- `onStop` 中に障害が発生してもシャットダウンは中止されず、障害がログに記録された後、次のプロバイダーの `onStop` が実行されます。

これは、最新の DI フレームワーク（Spring、Guice、Dagger）が提供するのと同じ保証です。ライフサイクル状態の実装は[ソースリポジトリ](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/titan/src/application/_internal/lifecycle-state.ts)で確認できます。このソースファイルはサポートされたパッケージインポートではないため、公開されている[アプリケーションおよびライフサイクル API](../../reference/api-index.mdx) を使用してください。

## 押さえておくべき 3 つのポイント {#three-things-to-internalise}

### 1. コンテナがすべてである {#1-the-container-is-the-world}

「X はどこから来るのか？」と疑問に思ったときの答えは、常に「コンテナがいずれかのモジュールで宣言されたプロバイダーから解決したもの」です。グローバル変数は存在しません。`Object` に保存されたシングルトンも、`state.ts` ファイルからインポートされるシングルトンも存在しません。モジュールレベルの状態に頼りたくなった場合、それは Titan のモデルから逸脱しています。

### 2. メソッドは単なるメソッドである {#2-methods-are-just-methods}

`@Public` メソッドは、Netron からディスパッチできるという点を除けば、プライベートメソッドと何ら変わりません。同じクラス内から `this.findById(...)` を呼び出せば、それは通常のメソッド呼び出しです。同じプロセス内の別のサービスから `other.findById(...)` を呼び出しても、やはり通常のメソッド呼び出しです。呼び出しがネットワーク越しの通信を伴う場合にのみ Netron が関与しますが、その関与はメソッド本体からは見えません。

だからこそ、Titan サービスのテストは簡単です。モックの依存関係を使ってクラスをインスタンス化し、メソッドを直接呼び出すだけで済みます。ワイヤー層そのものをテストするのでない限り、「テストクライアント」は必要ありません。

### 3. フレームワークは邪魔をしない {#3-the-framework-gets-out-of-the-way}

`Application` が一度起動すると、リクエスト処理中にフレームワークが行うことはほとんどありません。Netron がパケットをデコードし、マップからサービスを検索し、パラメータをバリデーションし、メソッドを呼び出し、結果をエンコードするだけです。呼び出しのたびにコンテナに問い合わせることはありません（サービスはデフォルトでシングルトンであり、インスタンスはすでにメモリ上に存在します）。ライフサイクルにも問い合わせません（`onStart` を終えて `onStop` を待っているだけの状態です）。

実行しているのは Node.js プロセス上の TypeScript メソッドです。フレームワークは周囲の足場であり、呼び出しごとに動作するインタプリタではありません。

## パフォーマンスへの影響 {#what-this-means-for-performance}

Titan サービスのホットパスは次のとおりです。

1. トランスポートがバイト列を受信する。
2. msgpack がリクエストへデシリアライズする。
3. サービス記述子の検索（Map のルックアップ 1 回）。
4. パラメータのバリデーション（事前コンパイル済みの Zod バリデーター）。
5. メソッドの実行。
6. 結果のシリアライズ。
7. トランスポートがバイト列を送信する。

ステップ 3〜6 がフレームワークのコードであり、呼び出しあたりの計算量は O(1) です。DI コンテナも、ライフサイクルも、イベントバスも、ホットパスには含まれません。

スループット向上のために Titan をチューニングする際に対象となるのは、メソッド本体、バリデーションスキーマ、およびトランスポート設定です。フレームワーク自体は実行時にほぼ意識する必要がないほど軽量です。

Titan がコンテナを構築し、トランスポートを起動する順序については、[アプリケーションのブートストラップ](../application/bootstrap.md)を参照してください。
