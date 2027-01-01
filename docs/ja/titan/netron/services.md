---
sidebar_position: 1
id: "ja/titan/netron/services"
slug: "/ja/docs/titan/netron/services"
title: "サービス"
description: "@Service、@Public、サービス記述子、およびピアについて説明します。"
locale: "ja"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# サービス {#services}

Netron サービスは、フレームワークがネットワーク上の名前付き・バージョン付きの識別子にバインドする TypeScript クラスです。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

識別子は `name@semver` の形式です。これらが一体となってサービスの*パブリックアイデンティティ*（クライアントが `queryInterface` に渡すもの）を形成します。

バージョンは実装の詳細ではなく、アイデンティティの一部です。`users@1.0.0` と `users@2.0.0` は、同じアプリケーション上に共存でき、異なるメソッドシグネチャを公開でき、どちらか一方に固定したクライアントから呼び出すことができる**別のサービス**です。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

これが API バージョニングの標準的な方法です。クライアントは作成時に対象としたバージョンに固定し、サーバーはクライアントが移行するまで複数のバージョンを並存させて実行できます。

## `@Public()` — オプトイン公開 {#public--opt-in-exposure}

デフォルトでは、メソッドはプロセス内に対してプライベートです。`@Public()` を付けることで、そのメソッドを RPC 呼び出し可能としてマークします。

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

これは*意図的な*制約です。多くのフレームワークはすべてのパブリックメソッドを自動的に公開しますが、Netron はそうしません。プロセス内部では問題なく見えるメソッドでも、外部に公開すると危険になる場合があるためです（内部専用操作、バリデーションをバイパスするヘルパーメソッド、非推奨ルートなど）。`@Public()` により、メソッドごとに明示的な判断が必要になります。

## サービス記述子 {#service-descriptors}

`@Service` クラスを登録すると、Netron は `reflect-metadata` のデザイン型から構築されたレコードである*サービスメタデータ*を抽出します：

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

（リフレクションは完全なスキーマではなく、ランタイムの*型名*のみを記録します — 例: `Promise`、`String`、`Object`。ジェネリック型引数は消去されます。）

このメタデータが、`queryInterface<T>()` の解決対象となります。ジェネリック `<T>` はクライアント側で指定する TypeScript インターフェースであり、ネットワーク上では上記のメタデータがやり取りされます。

記述子メタデータは `@Service` デコレータによって（`reflect-metadata` 経由で）クラスに付与され、サービスが公開されるときに読み取られます。ローカルピアには、実行中の `Netron` インスタンスを通じてアクセスできます：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共有型付きコントラクト — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

文字列名やクライアント側のジェネリクスを両端で繰り返す代わりに、`@omnitron-dev/netron-protocol` を使用してコントラクトパッケージ内で共有の `ServiceDescriptor` を 1 つ定義し、サーバー側では `@Service(...)` に、ブラウザや React クライアント側では `client.service(...)` / `client.invoke(...)` に渡します：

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

任意の `@Public()` ハンドラー内で `@omnitron-dev/titan/netron` から `getCurrentInvocationContext()` を呼び出すことで、独自のパラメーターデコレータを定義することなく、アクティブな `serviceName`、`methodName`、`requestId`、`peerId`、`transport`、および検証済みの `auth` コンテキストを参照できます。

Omnitron コンソールも同じメタデータをオペレーターサービス経由で公開しています。

## サービスバージョンの選択 {#selecting-a-service-version}

HTTP トランスポートと永続 Netron トランスポートは、名前を同一の方法で解決します。呼び出し元が `orders` を要求した場合、`orders` のようなバージョン指定なしの完全一致公開は `orders@2.0.0` よりも優先されます。バージョン指定なしの公開が存在しない場合、修飾子のないリクエストは有効なセマンティックバージョンの中で最も高いものを選択します。`orders@1.0.0` のような明示的なリクエストではその正確な公開が必要となり、別のバージョンにフォールバックすることはありません。登録順によってこの決定が変わることはありません。1 つの公開を削除しても、他のバージョンは引き続き利用可能です。アプリケーションが特定のワイヤコントラクトに依存する場合は、明示的なバージョンを使用してください。

## ピア {#peers}

Netron のランタイムモデルには 2 種類のピアがあります：

- **`LocalPeer`** — 現在のプロセスを表します。登録されたサービスのセットを所有します。`Application` ごとに 1 つ存在します。
- **`RemotePeer`** — 別プロセスへのプロキシです。プロキシ上の呼び出しは RPC パケットとしてマーシャリングされます。

アプリケーションの `LocalPeer` には `app.netron?.getLocalPeer()` からアクセスできます。フレームワークが代わりにサービスを接続するため、直接操作することはほとんどありません。

`RemotePeer` はクライアント側のビューです。`netron.connect(address)` がこれを返し、`queryInterface<T>('name@version')` 経由で型付きプロキシを取得します。

## ローカル呼び出しとリモート呼び出し — 同じコード {#local-vs-remote-calls--the-same-code}

同じプロセス内のサービスは通常のメソッドとして呼び出すことができ、RPC は発生しません：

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

フレームワークは `users` がローカルプロバイダーであることを検出し、呼び出しを直接ルーティングします。シリアライズも、トランスポートも、ミドルウェアも通りません。プロセス外からの同じコードはネットワークを経由します。

つまり、**どこから呼び出されるかに関わらず、同じ方法でサービスを記述できます**。ワイヤ経由かローカルかの最適化は透過的です。

## 1クラスに複数サービス？ いいえ。 {#multiple-services-per-class-no}

1 クラス = 1 サービス = 1 識別子です。1 つのクラスに異なるサービスに属するメソッドがある場合は、2 つのクラスに分割してください。

これは意図的な設計です。無関係なメソッドを 1 つのサービスにまとめると、ワイヤコントラクトの一貫性が損なわれ、バージョニングが複雑になります。

## サービスレベルとメソッドレベルの認可 {#service-level-decorators}

`@Service` はインポート時にクラスをインスタンス化することなく、プロトタイプメタデータ（`netron:public-fields`）から `@Public()` インスタンスフィールドを検出し、サブクラスは親クラスを変更せずにフィールドメタデータを継承およびオーバーライドできます。コア Netron ワイヤタスク（`CORE_TASK_*`）は明示的なワイヤ名（`TaskManager.addTask(fn, wireName)`）で登録されるため、ミニファイによってルーティングが壊れることはありません。

`v0.4.46` では、`@Auth(...)` は**メソッドレベル専用のデコレータ**であり、クラス宣言ではコンパイルされず、Netron のメソッドオーソライザーはクラスレベルの `@Auth` メタデータ（および `AuthConfig.inherit` / `override`）を読み取りません。公開する各 `@Public()` メソッドに `@Auth(...)`（または `@Public({ auth: ... })`）を宣言してください：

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

すべてのメソッドにまたがるサービス全体のデフォルトルール（必要に応じて `methodACL.__override` によるメソッド単位のオーバーライドも併用）を適用するには、`AuthorizationManager` にサービス ACL を登録し、`authDefaultDeny: true` を有効にして、明示的なポリシーや ACL が欠落しているメソッドがフェイルクローズされるようにしてください。詳細は [認証](./authentication.md#class-level-vs-method-level) を参照してください。

> `@RateLimit`、`@Cache`、および `@Public` のオプションもメソッドレベル専用です（また、`@omnitron-dev/titan/decorators` の `@RateLimit` / `@Cache` はメタデータのみを保存する点に注意してください — [RPC ミドルウェア](./middleware.md#per-method-policy-via-decorators) を参照してください）。

## アンチパターン {#anti-patterns}

- **ミュータブルなサービス状態。** シングルトンサービスは呼び出し間で共有されます。`this` に保存された状態は共有状態となり、それに伴うすべての並行性の危険性を抱えることになります。サービスインスタンスの状態は参照（データベース、キャッシュ、設定）のみにとどめ、呼び出しごとの状態はメソッドのローカル変数または `Request` スコープのコンテキストに保持してください。
- **プライベートメソッドに `@Public` を付けること。** プライベートメソッドは外部から呼び出されることを意図していません。公開メソッドが必要な場合は、名前を変更してコントラクトの一部にしてください。
- **1 つのクラスに複数のサービスアイデンティティを混在させること。** ヘルパーを共有しているとしても、「UsersService」と「AdminService」は 2 つのクラスに分けるべきです。ワイヤコントラクトはクラス単位です。
- **バージョンを省略すること。** `@Service('users')` とするとバージョンが**空**になります（修飾名は `users@1.0.0` ではなく単なる `users` になります）。これ自体は有効なアイデンティティですが、クライアントはバージョンを固定せずに `'users'` を解決することになります。常に明示的なバージョンを記述してください。
