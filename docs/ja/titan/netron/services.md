---
sidebar_position: 1
id: "ja/titan/netron/services"
slug: "/ja/docs/titan/netron/services"
title: "サービス"
description: "@Service、@Public、サービス記述子、およびピア。"
locale: "ja"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# サービス {#services}

Netron サービスは、フレームワークによってワイヤー上の名前付き・バージョン付き識別子にバインドされる TypeScript クラスです。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

識別子は `name@semver` の形式です。これらを組み合わせて、クライアントが `queryInterface` に渡すサービスの*公開アイデンティティ*を形成します。

バージョンは実装の詳細ではなく、アイデンティティの一部です。`users@1.0.0` と `users@2.0.0` は、同じアプリケーション上に共存し、異なるメソッドシグネチャを公開し、いずれか一方をピン留めしたクライアントから呼び出すことができる**別個のサービス**です。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

これが API バージョニングの標準的な方法です。クライアントは作成時に対象としたバージョンをピン留めし、サーバーはクライアントが移行するまで複数のバージョンを並行して稼働させることができます。

## `@Public()` — オプトインによる公開 {#public--opt-in-exposure}

メソッドはデフォルトでプロセス内部に対してプライベートです。`@Public()` を付けることで、そのメソッドが RPC で呼び出し可能になります。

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

これは*意図的な*制約です。多くのフレームワークはすべてのパブリックメソッドを自動的に公開しますが、Netron はそうしません。プロセス内部では問題なく見えるメソッド（内部専用操作、バリデーションをバイパスするヘルパーメソッド、非推奨のルートなど）も、外部に公開すると危険になり得るためです。`@Public()` はメソッドごとに明示的な判断を要求します。

## サービス記述子 {#service-descriptors}

`@Service` クラスを登録すると、Netron は `reflect-metadata` のデザイン型から構築されたレコードである*サービスメタデータ*を抽出します。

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

（リフレクションが記録するのは完全なスキーマではなく、実行時の*型名*です — 例：`Promise`、`String`、`Object`。ジェネリック型引数は消去されます。）

このメタデータに対して `queryInterface<T>()` が解決を行います。ジェネリック `<T>` はクライアント側で指定する TypeScript インターフェースであり、ワイヤー上では上記のメタデータがやり取りされます。

記述子メタデータは `@Service` デコレーターによって（`reflect-metadata` 経由で）クラスに付与され、サービスが公開される際に読み取られます。ローカルピアへは稼働中の `Netron` インスタンスを通じてアクセスできます。

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共有型付きコントラクト — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

文字列の名前とクライアント側のジェネリクスを両端で繰り返す代わりに、`@omnitron-dev/netron-protocol` を使用してコントラクトパッケージ内で共有の `ServiceDescriptor` を1つ定義し、サーバー側の `@Service(...)` やブラウザーおよび React クライアント側の `client.service(...)` / `client.invoke(...)` に渡します。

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

任意の `@Public()` ハンドラー内では、`@omnitron-dev/titan/netron` から `getCurrentInvocationContext()` を呼び出すことで、独自のパラメーターデコレーターを作ることなく、現在の `serviceName`、`methodName`、`requestId`、`peerId`、`transport`、および検証済みの `auth` コンテキストを参照できます。

Omnitron コンソールも同じメタデータをオペレーターサービス経由で公開しています。

## サービスバージョンの選択 {#selecting-a-service-version}

HTTP トランスポートと永続 Netron トランスポートは、名前をまったく同じ方法で解決します。呼び出し元が `orders` を要求した場合、`orders` のようなバージョンなしの完全一致公開が `orders@2.0.0` よりも優先されます。バージョンなしの公開が存在しない場合、修飾子のないリクエストは有効な中で最も高いセマンティックバージョンを選択します。`orders@1.0.0` のように明示的に指定されたリクエストでは、その正確な公開が必要となり、別のバージョンへフォールバックすることはありません。登録順序によってこの決定が変わることはありません。1つの公開を削除しても、他のバージョンは引き続き利用できます。アプリケーションが特定のワイヤーコントラクトに依存する場合は、明示的なバージョンを使用してください。

## ピア {#peers}

Netron のランタイムモデルには2種類のピアがあります。

- **`LocalPeer`** — 現在のプロセスを表します。登録されたサービスのセットを所有します。`Application` ごとに1つ存在します。
- **`RemotePeer`** — 別プロセスへのプロキシです。プロキシ上の呼び出しは RPC パケットとしてマーシャリングされます。

アプリケーションの `LocalPeer` には `app.netron?.getLocalPeer()` からアクセスできます。フレームワークが代わりにサービスを接続するため、開発者がこれを直接操作することはめったにありません。

`RemotePeer` はクライアント側のビューです。`netron.connect(address)` がこれを返し、その `queryInterface<T>('name@version')` を通じて型付きプロキシを取得します。

## ローカル呼び出しとリモート呼び出し — 同じコード {#local-vs-remote-calls--the-same-code}

同じプロセス内のサービスは、RPC を介さずに通常のメソッドとして呼び出せます。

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

フレームワークは `users` がローカルプロバイダーであることを検出し、呼び出しを直接ルーティングします。シリアライズも、トランスポートも、ミドルウェアも通りません。プロセス外から同じコードを実行した場合は、ワイヤーを経由します。

つまり、**どこから呼び出されるかに関係なく、サービスは同じ方法で記述できる**ということです。ワイヤー経由とローカル呼び出しの最適化は透過的に行われます。

## 1つのクラスに複数のサービスを定義できますか？ いいえ。 {#multiple-services-per-class-no}

1つのクラス = 1つのサービス = 1つの識別子です。異なるサービスに属するメソッドが同じクラスに含まれている場合は、2つのクラスに分割してください。

これは意図的な設計です。無関係なメソッドを1つのサービスにまとめると、ワイヤーコントラクトの一貫性が損なわれ、バージョニングが複雑になります。

## サービスレベルとメソッドレベルの認可 {#service-level-decorators}

`v0.4.43` では、`@Auth(...)` は**メソッドレベルのデコレーターのみ**として提供されており、クラス宣言に付与してもコンパイルされず、Netron のメソッド認可機構はクラスレベルの `@Auth` メタデータ（および `AuthConfig.inherit` / `override`）を読み取りません。公開する各 `@Public()` メソッドに `@Auth(...)`（または `@Public({ auth: ... })`）を宣言してください。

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

すべてのメソッドに適用するサービス全体のデフォルトルール（`methodACL.__override` によるメソッドごとのオプションの上書きを含む）を設定するには、`AuthorizationManager` にサービス ACL を登録し、`authDefaultDeny: true` を有効にして、明示的なポリシーや ACL がないメソッドがフェイルクローズされるようにします。詳細は[認証](./authentication.md#class-level-vs-method-level)を参照してください。

> `@RateLimit`、`@Cache`、および `@Public` のオプションもメソッドレベルのみです（また、`@omnitron-dev/titan/decorators` の `@RateLimit` / `@Cache` はメタデータを格納するだけである点に注意してください — [RPC ミドルウェア](./middleware.md#per-method-policy-via-decorators)を参照してください）。

## アンチパターン {#anti-patterns}

- **ミュータブルなサービス状態。** シングルトンサービスは呼び出し間で共有されます。`this` に保存された状態は共有状態となり、それに伴うあらゆる並行性の危険が生じます。サービスインスタンスの状態は参照（データベース、キャッシュ、設定）にとどめ、呼び出しごとの状態はメソッドのローカル変数または `Request` スコープのコンテキストに保持してください。
- **プライベートメソッドへの `@Public` デコレート。** プライベートメソッドは外部から呼び出されることを意図していません。パブリックなメソッドが必要な場合は、名前を変更してコントラクトの一部として定義してください。
- **1つのクラスへのサービスアイデンティティの混在。** 「UsersService」と「AdminService」は、ヘルパーを共有していても2つのクラスに分けるべきです。ワイヤーコントラクトはクラス単位です。
- **バージョンの省略。** `@Service('users')` とするとバージョンが**空**になります（修飾名は `users@1.0.0` ではなく単なる `users` になります）。これ自体は有効なアイデンティティですが、クライアントはバージョンをピン留めせずに `'users'` を解決することになります。常に明示的なバージョンを記述してください。
