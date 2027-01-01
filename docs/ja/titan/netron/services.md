---
sidebar_position: 1
id: "ja/titan/netron/services"
slug: "/ja/docs/titan/netron/services"
title: "サービス"
description: "@Service、@Public、サービスディスクリプタ、およびピアについて説明します。"
locale: "ja"
canonicalId: "titan/netron/services"
canonicalSha256: "786eb59d2b697944"
---

# サービス {#services}

Netron サービスは、フレームワークがネットワーク上の名前付き・バージョン付き識別子にバインドする TypeScript クラスです。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

識別子は `name@semver` の形式をとります。これらが組み合わさってサービスの*パブリックアイデンティティ（public identity）*を形成し、クライアントが `queryInterface` に渡す対象となります。

バージョンは実装の詳細ではなく、アイデンティティの一部です。`users@1.0.0` と `users@2.0.0` は**異なるサービス**であり、同じアプリケーション上で共存でき、異なるメソッドシグネチャを公開し、どちらか一方を指定したクライアントから呼び出すことができます。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **自動公開におけるクラストークンの要件:** `ServiceExposer` は `@Service` クラスを `LocalPeer` にバインドする際、`container.has(serviceClass)` を確認します。自動公開するすべての `@Service` クラスは、自身のクラストークンで登録してください（例：`providers: [UsersServiceV1]`）。シンボル トークン**のみ**で登録されている場合（`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`）、自動公開ではスキップされます。シンボル トークンも併用したい場合は、`useExisting: UsersServiceV1` でエイリアスを設定してください。

これが API バージョニングの標準的な方法です。クライアントは作成時に対象としたバージョンに固定（pin）でき、サーバーはクライアントが移行するまで複数バージョンを並行して稼働させられます。

## `@Public()` — オプトイン方式の公開 {#public--opt-in-exposure}

メソッドはデフォルトではプロセス内部のプライベートな存在です。`@Public()` を付けることで、RPC から呼び出し可能であることを明示します。

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

これは*意図的な*制約です。多くのフレームワークはすべての public メソッドを自動的に公開しますが、Netron はそうしません。プロセス内部では問題なく見えるメソッドでも、外部に公開すると危険になるケースがあるためです（内部専用操作、バリデーションをバイパスするヘルパーメソッド、非推奨ルートなど）。`@Public()` により、メソッドごとに明示的な判断を行う必要があります。

## サービスディスクリプタ {#service-descriptors}

`@Service` クラスを登録すると、Netron は `reflect-metadata` の設計時型情報から構築されたレコードである*サービスメタデータ*を抽出します。

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

（リフレクションが記録するのは完全なスキーマではなく、実行時の*型名*です。たとえば `Promise`、`String`、`Object` などであり、ジェネリック型引数は消去されます。）

このメタデータは `queryInterface<T>()` が解決を行う際の対象となります。ジェネリック `<T>` はクライアント側で指定する TypeScript インターフェースであり、ネットワーク上では上記のメタデータがやり取りされます。

ディスクリプタのメタデータは `@Service` デコレータによって（`reflect-metadata` 経由で）クラスに付与され、サービスの公開時に読み取られます。ローカルピアは稼働中の `Netron` インスタンスを通じて参照できます。

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共有型付きコントラクト — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

サーバーとクライアントの双方で文字列名やクライアント側ジェネリクスを重複して記述する代わりに、`@omnitron-dev/netron-protocol` を使用してコントラクトパッケージに単一の共有 `ServiceDescriptor` を定義し、サーバー側では `@Service(...)` に、ブラウザおよび React クライアント側では `client.service(...)` / `client.invoke(...)` に渡すことができます。

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

任意の `@Public()` ハンドラ内では、`@omnitron-dev/titan/netron` から `getCurrentInvocationContext()` を呼び出すことで、パラメータデコレータを独自に定義することなく、アクティブな `serviceName`、`methodName`、`requestId`、`peerId`、`transport`、および検証済みの `auth` コンテキストを参照できます。

Omnitron コンソールは、オペレーターサービスを通じて同じメタデータを公開しています。

## サービスバージョンの選択 {#selecting-a-service-version}

HTTP トランスポートと永続 Netron トランスポートは、まったく同じ方法で名前を解決します。呼び出し元が `orders` をリクエストした場合、`orders@2.0.0` よりもバージョンなしの完全一致公開である `orders` が優先されます。バージョンなしの公開が存在しない場合、バージョン指定なしのリクエストでは有効なセマンティックバージョンのうち最も高いものが選択されます。`orders@1.0.0` のような明示的なリクエストではその正確な公開が必要となり、別のバージョンへのフォールバックは一切行われません。登録順序はこの決定に影響しません。1 つの公開を削除しても、他のバージョンは引き続き利用可能です。アプリケーションが特定のワイヤコントラクトに依存する場合は、明示的なバージョンを指定してください。

## ピア {#peers}

Netron のランタイムモデルには、2 種類のピアがあります。

- **`LocalPeer`** — 現在のプロセスを表します。登録されたサービス一式を所有します。`Application` ごとに 1 つ存在します。
- **`RemotePeer`** — 別のプロセスへのプロキシです。このプロキシに対する呼び出しは RPC パケットとしてマーシャリングされます。

アプリケーションの `LocalPeer` には `app.netron?.getLocalPeer()` からアクセスできます。フレームワークが代わりにサービスのワイヤリングを行うため、開発者が直接操作することはほとんどありません。

`RemotePeer` はクライアント側のビューです。`netron.connect(address)` がこれを返し、その `queryInterface<T>('name@version')` を通じて型付きプロキシを取得します。

## ローカル呼び出しとリモート呼び出し — 同じコード {#local-vs-remote-calls--the-same-code}

同じプロセス内のサービスは通常のメソッドとして呼び出すことができ、RPC は介在しません。

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

フレームワークは `users` がローカルプロバイダであることを検出し、呼び出しを直接ルーティングします。シリアライズも、トランスポートも、ミドルウェアも通りません。同じコードをプロセス外から実行した場合は、ネットワーク経由で通信されます。

つまり、**どこから呼び出されるかに関わらず、サービスを同じ方法で記述できる**ということです。ネットワーク経由かローカルかの最適化は透過的に処理されます。

## 1 クラスに複数サービス？いいえ {#multiple-services-per-class-no}

1 クラス = 1 サービス = 1 識別子です。異なるサービスに属するメソッドが 1 つのクラスにある場合は、2 つのクラスに分割してください。

これは意図的な設計です。無関係なメソッドを 1 つのサービスに詰め込むと、ワイヤコントラクトの一貫性が損なわれ、バージョニングが複雑になります。

## サービスレベルとメソッドレベルの認可 {#service-level-decorators}

`@Service` は、インポート時にクラスをインスタンス化することなく、プロトタイプメタデータ（`netron:public-fields`）から `@Public()` インスタンスフィールドを検出します。また、サブクラスは親クラスを変更することなくフィールドメタデータを継承・オーバーライドできます。コアの Netron ワイヤタスク（`CORE_TASK_*`）は明示的なワイヤ名で登録されるため（`TaskManager.addTask(fn, wireName)`）、ミニファイによってルーティングが壊れることはありません。

`v0.4.46` において、`@Auth(...)` は**メソッドレベル専用のデコレータ**です。クラス宣言に対してはコンパイルされず、Netron のメソッドオーソライザがクラスレベルの `@Auth` メタデータ（または `AuthConfig.inherit` / `override`）を読み取ることもありません。公開されている各 `@Public()` メソッドに `@Auth(...)`（または `@Public({ auth: ... })`）を宣言してください。

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

すべてのメソッドに適用するサービス全体のデフォルトルール（必要に応じて `methodACL.__override` によるメソッド単位のオーバーライドも併用可能）を設定するには、`AuthorizationManager` にサービス ACL を登録し、`authDefaultDeny: true` を有効にして、明示的なポリシーや ACL が欠落しているメソッドがフェイルクローズ（拒否）されるようにします。詳細は[認証](./authentication.md#class-level-vs-method-level)を参照してください。

> `@RateLimit`、`@Cache`、および `@Public` のオプションも同様にメソッドレベル専用です（なお、`@omnitron-dev/titan/decorators` の `@RateLimit` / `@Cache` はメタデータのみを格納する点にご注意ください — [RPC ミドルウェア](./middleware.md#per-method-policy-via-decorators)を参照）。

## アンチパターン {#anti-patterns}

- **ミュータブルなサービス状態。** シングルトンサービスは呼び出し間で共有されます。`this` に保存された状態は共有状態となり、それに伴うあらゆる並行性の危険性を抱えることになります。サービスインスタンスの状態は参照（データベース、キャッシュ、設定）にとどめ、呼び出しごとの状態はメソッド内のローカル変数または `Request` スコープのコンテキストに持たせてください。
- **プライベートメソッドへの `@Public` 付与。** プライベートメソッドは外部から呼び出されることを意図していません。公開メソッドが必要な場合は、名前を変更してコントラクトの一部として定義してください。
- **1 つのクラスへのサービスアイデンティティの混在。** ヘルパーを共有していたとしても、「UsersService」と「AdminService」は 2 つのクラスに分けるべきです。ワイヤコントラクトはクラス単位で定義されます。
- **バージョンの省略。** `@Service('users')` とするとバージョンが**空**になります（修飾名は `users@1.0.0` ではなく単なる `users` になります）。有効なアイデンティティではありますが、クライアントはバージョンを固定せずに `'users'` を解決することになります。常に明示的なバージョンを記述してください。
