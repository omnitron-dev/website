---
sidebar_position: 1
id: "ja/titan/netron/services"
slug: "/ja/docs/titan/netron/services"
title: "サービス"
description: "@Service、@Public、サービスディスクリプター、およびピア。"
locale: "ja"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# サービス {#services}

Netron サービスは、フレームワークがワイヤ上の名前付き・バージョン付き識別子にバインドする TypeScript クラスです。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

識別子は `name@semver` の形式です。この組み合わせによってサービスの*公開 ID（public identity）*が形成され、クライアントはこれを `queryInterface` に渡します。

バージョンは実装の詳細ではなく、識別子の一部です。`users@1.0.0` と `users@2.0.0` は**別個のサービス**であり、同じアプリケーション上で共存でき、異なるメソッドシグネチャを公開し、クライアントはどちらか一方を指定して呼び出すことができます。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

これが API バージョニングの標準的な方法です。クライアントは作成時に対象としたバージョンに固定し、サーバーはクライアントが移行するまで複数バージョンを並行して稼働させることができます。

## `@Public()` — オプトインによる公開 {#public--opt-in-exposure}

デフォルトでは、メソッドはプロセス内部に対してプライベートです。`@Public()` を付けることで、RPC から呼び出し可能なメソッドとしてマークされます。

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

これは*意図的な*制約です。多くのフレームワークはすべてのパブリックメソッドを自動的に公開しますが、Netron はそうしません。プロセス内部では問題なく見えるメソッドであっても、外部に公開すると危険になり得るためです（内部専用操作、バリデーションをバイパスするヘルパーメソッド、非推奨のルートなど）。`@Public()` により、メソッドごとに明示的な判断が求められます。

## サービスディスクリプター {#service-descriptors}

`@Service` クラスを登録すると、Netron は*サービスメタデータ*を抽出します。これは `reflect-metadata` のデザイン型から構築されるレコードです。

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

（リフレクションが記録するのは完全なスキーマではなく、実行時の*型名*です — 例: `Promise`、`String`、`Object`。ジェネリック型引数は消去されます。）

このメタデータは、`queryInterface<T>()` が解決の際に参照する情報です。ジェネリック `<T>` はクライアント側で指定する TypeScript インターフェースであり、上記のメタデータがワイヤ上でやり取りされます。

ディスクリプターメタデータは `@Service` デコレーターによって（`reflect-metadata` 経由で）クラスに付与され、サービスの公開時に読み取られます。ローカルピアには実行中の `Netron` インスタンスを通じてアクセスできます。

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共有型コントラクト — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

両端で文字列の名前とクライアント側のジェネリックを重複して記述する代わりに、`@omnitron-dev/netron-protocol` を使用してコントラクトパッケージに共有の `ServiceDescriptor` を 1 つ定義し、サーバー側の `@Service(...)` や、ブラウザーおよび React クライアント側の `client.service(...)` / `client.invoke(...)` に渡します。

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

任意の `@Public()` ハンドラーの内部では、`@omnitron-dev/titan/netron` から `getCurrentInvocationContext()` を呼び出すことで、パラメーターデコレーターを自作することなく、アクティブな `serviceName`、`methodName`、`requestId`、`peerId`、`transport`、および検証済みの `auth` コンテキストを参照できます。

Omnitron コンソールは、operator サービスを通じて同じメタデータを公開しています。

## サービスバージョンの選択 {#selecting-a-service-version}

HTTP トランスポートと永続的な Netron トランスポートは、サービス名をまったく同じ方法で解決します。呼び出し元が `orders` をリクエストした場合、`orders` のようなバージョンなしの完全一致公開が `orders@2.0.0` よりも優先されます。バージョンなしの公開が存在しない場合、バージョン指定のないリクエストは最も高い有効なセマンティックバージョンを選択します。`orders@1.0.0` のような明示的なリクエストではその正確な公開が必要となり、別のバージョンにフォールバックすることはありません。登録順序がこの判断に影響することはありません。1 つの公開を削除しても、他のバージョンは引き続き利用可能です。アプリケーションが特定のワイヤコントラクトに依存する場合は、明示的なバージョンを指定してください。

## ピア {#peers}

Netron のランタイムモデルには 2 種類のピアがあります。

- **`LocalPeer`** — 現在のプロセスを表します。登録されたサービス一式を所有します。`Application` ごとに 1 つ存在します。
- **`RemotePeer`** — 別プロセスへのプロキシです。プロキシ上の呼び出しは RPC パケットとしてマーシャリングされます。

アプリケーションの `LocalPeer` には `app.netron?.getLocalPeer()` からアクセスできます。フレームワークが代わりにサービスのワイヤリングを行うため、直接操作することはほとんどありません。

`RemotePeer` はクライアント側のビューです。`netron.connect(address)` が `RemotePeer` を返し、その `queryInterface<T>('name@version')` を通じて型付きプロキシを取得します。

## ローカル呼び出しとリモート呼び出し — 同じコード {#local-vs-remote-calls--the-same-code}

同じプロセス内のサービスは、RPC を介さず通常のメソッドとして呼び出すことができます。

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

フレームワークは `users` がローカルプロバイダーであることを検出し、呼び出しを直接ルーティングします。シリアライズも、トランスポートも、ミドルウェアも介しません。プロセス外からの同じコードは、ワイヤを経由します。

つまり、**どこから呼び出されるかに関係なく、同じ方法でサービスを記述できます**。ワイヤ経由とローカル呼び出しの最適化は透過的です。

## 1 クラスに複数のサービスは持てるか？ いいえ。 {#multiple-services-per-class-no}

1 クラス = 1 サービス = 1 識別子です。1 つのクラスに異なるサービスに属するメソッドが含まれている場合は、2 つのクラスに分割してください。

これは意図的な設計です。無関係なメソッドを 1 つのサービスにまとめると、ワイヤコントラクトの一貫性が損なわれ、バージョニングが複雑になります。

## サービスレベルのデコレーター {#service-level-decorators}

メソッドレベルのデコレーターに加えて、**クラス**レベルに `@Auth` を適用することもできます。この場合、そのクラスのすべての `@Public` メソッドに適用されます。

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

メソッドレベルの `@Auth` は、そのメソッドに対するクラスレベルの設定を**上書き（オーバーライド）**します（より細かな制御には `AuthConfig` の `inherit` / `override` フラグを使用してください）。1 つのメソッドのみ匿名アクセスを許可するには、`@Auth({ allowAnonymous: true })` を宣言します。

> クラスレベルでこのように組み合わされるデコレーターは `@Auth` のみです。`@RateLimit`、`@Cache`、および `@Public` のその他のオプションはメソッドレベル専用です。

## アンチパターン {#anti-patterns}

- **可変なサービス状態。** シングルトンサービスは呼び出し間で共有されます。`this` に保存された状態は共有状態となり、それに伴うあらゆる並行性の問題を引き起こします。サービスインスタンスの状態は参照（データベース、キャッシュ、設定）のみに留め、呼び出しごとの状態はメソッド内のローカル変数や `Request` スコープのコンテキストに保持してください。
- **プライベートメソッドへの `@Public` 付与。** プライベートメソッドは外部から呼び出されることを想定していません。公開メソッドが必要な場合は、名前を変更してコントラクトの一部にしてください。
- **1 つのクラス内でのサービス ID の混在。** ヘルパーを共有していたとしても、"UsersService" と "AdminService" は 2 つのクラスに分けるべきです。ワイヤコントラクトはクラス単位で定義されます。
- **バージョンの省略。** `@Service('users')` とするとバージョンが**空**になります（修飾名は `users@1.0.0` ではなく単なる `users` になります）。これ自体は有効な識別子ですが、クライアントがバージョン固定なしで `'users'` を解決することになります。常に明示的なバージョンを記述してください。
