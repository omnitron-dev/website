---
sidebar_position: 1
id: "ja/titan/best-practices/structuring-services"
slug: "/ja/docs/titan/best-practices/structuring-services"
title: "サービスの構造化"
description: "コードベースの成長に合わせてサービスの規模設定、整理、構成を行う方法を説明します。"
locale: "ja"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# サービスの構造化 {#structuring-services}

サービスは振る舞いの単位であり、モジュールは構成の単位です。適切な粒度に設定できればコードベースはスケーラブルに成長しますが、誤るとそうはなりません。

## 境界づけられたコンテキストでサービスの規模を決める {#size-a-service-by-its-bounded-context}

サービスは 1 つの*境界づけられたコンテキスト（bounded context）*、すなわちビジネス上の意味が凝集した 1 つの領域に対応させるべきです。1 つのデータベーステーブルでも、1 つの HTTP エンドポイントでも、1 つの画面でもなく、1 つの境界づけられたコンテキストに対応させます。

| 不適切な粒度 | より良い粒度 |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService`（1 つのテーブル） | `UsersService`（ユーザー概念全体） |
| `LoginEndpointService`（1 つのルート） | `AuthService`（認証全般） |
| `OrderListPageService`（1 つの画面） | `OrdersService`（注文全般） |

サービスが小さすぎると、連携のためのボイラープレートコードがコードベースにあふれてしまいます。逆に大きすぎると、テストやリファクタリングが扱いづらくなります。

経験則として、`@Public` メソッドが 5〜15 個程度であれば健全な状態です。20 個を超えたら分割を検討し始めてください。

## アプリケーションをまたいだ呼び出し {#calls-across-applications}

同一プロセス内ではサービスをインジェクトします。Titan アプリケーションをまたぐ場合は、バージョニングされた Netron サービスを公開し、Netron クライアント経由で型付きインターフェースを呼び出します。サービスメソッドには認可ポリシーを一度だけ設定します。サービスはブラウザ、CLI、およびサービスからの呼び出し元に対して同じポリシーを評価し、各呼び出し元の認証済みアイデンティティに応じてアクセスを許可します。

接続に適した Netron トランスポートを使用してください。たとえば、ブラウザはリクエストに HTTP を、サブスクリプションに WebSocket を使用できます。Netron はそれらの接続上でのハンドシェイク、メソッド呼び出し、およびイベントフレーミングを管理します。独自のワイヤプロトコルを持つプロバイダーを統合する場合は、そのクライアントをプロバイダーアダプター内に留め、アプリケーション操作は Netron 経由で公開してください。[Netron トランスポート](../netron/transports.md)

## サービスはレイヤー別ではなくドメイン別にモジュールへまとめる {#group-services-into-modules-by-domain-not-by-layer}

**誤り** — レイヤー別：

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

「コントローラーモジュール」には共通点がなく、レイヤー名が同じというだけで無関係な機能がひとまとめにされてしまいます。

**正解** — ドメイン別：

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

これにより `UsersModule` は自己完結型になります。リファクタリングを行っても、無関係なコードに影響を与えることはありません。

## `@Public` メソッドを小さく保つ {#keep-public-methods-small}

`@Public` メソッドはワイヤコントラクトです。次の責務に留めるべきです。

- 型付きの入力を受け取る（境界でバリデーションを行う）。
- 実際の処理をプライベートヘルパーに委譲する。
- 型付きの出力を返す。

ロジックの大部分は、プライベートメソッドやインジェクトされたヘルパー（リポジトリ、バリデーター、計算処理など）に配置します。`@Public` メソッドは外殻に徹します。

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

`@Public` メソッドを読めば、ワイヤコントラクトと大まかな処理の流れが把握でき、詳細はヘルパーが補完する構成になります。

## 同一プロセス内でのサービス間呼び出しは可能な限り避ける {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

同一プロセス内の 2 つのサービスは、DI を介して互いに直接呼び出すことができます。これ自体は問題ありませんが、結合が隠蔽される恐れがあります。次の 2 つのパターンを優先して使用してください。

- **共有リポジトリ。** `UsersService` と `OrdersService` の両方がユーザーを参照する必要がある場合は、両方に `UsersRepository` をインジェクトします。`UsersService` 自体は必要ありません。
- **ドメインイベント。** `OrdersService` がユーザーの変更に反応する必要がある場合は、`UsersService` を直接呼び出すのではなく `user.updated` をサブスクライブします。

これらによりサービス間の直接的な依存関係が減少し、（後々）別プロセスへ分割することも容易になります。

## モジュール非公開のプロバイダーを積極的に活用する {#use-module-private-providers-liberally}

`providers` に含まれるが `exports` には含まれないプロバイダーは、他のモジュールからは見えません。これは次の用途に活用してください。

- 内部リポジトリ（`UsersRepository`）
- バリデーター（`UsersValidator`）
- マッパー（`UsersDtoMapper`）
- パブリック API が使用するものの、他のモジュールからは必要とされないヘルパー

エクスポート面を小さく保つほど、結合度は低くなります。

## 「サービスがサービスを継承する」パターンを避ける {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

これには 2 つの問題があります。

- **隠れた結合。** `BaseService` への変更がすべてのサブクラスに影響します。
- **DI の混乱。** `BaseService` には何がインジェクトされるのでしょうか？サブクラスごとに同じものか、それとも異なるものかという曖昧さが生じます。

コンポジションを優先してください。共通ロジックをヘルパーサービスとして抽出し、インジェクトします。

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## アンチパターン {#anti-patterns}

- **ゴッドサービス（God services）。** すべてのドメインにまたがる 30 個のメソッドを持つ単一の `AppService`。常に分割可能です。
- **貧血サービス（Anemic services）。** 1 つのリポジトリ呼び出しに委譲するだけのメソッドが 1 つしかないサービス。インライン化してください。そのようなサービスには価値がありません。
- **`@Public` メソッド内での直接のデータベースアクセス。** ワイヤコントラクトとスキーマが密結合になります。（薄いものであっても）リポジトリを使用してください。
- **シングルトンサービス内の状態保持。** インスタンスの状態がすべての呼び出し間で共有されてしまいます。`Request` スコープのサービスへ移行するか、データベースに保存してください。
