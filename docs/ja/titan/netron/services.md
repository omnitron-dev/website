---
sidebar_position: 1
id: "ja/titan/netron/services"
slug: "/ja/docs/titan/netron/services"
title: "サービス"
description: "@Service、@Public、サービス記述子、およびピア。"
locale: "ja"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# サービス {#services}

Netron サービスは、フレームワークがワイヤ上の名前付きかつバージョン付きの識別子にバインドする TypeScript クラスです。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

識別子は `name@semver` です。これらが一体となってサービスの*公開アイデンティティ*（クライアントが `queryInterface` に渡すもの）を形成します。

バージョンは実装の詳細ではなく、アイデンティティの一部です。`users@1.0.0` と `users@2.0.0` は**別個のサービス**であり、同じアプリ上に共存し、異なるメソッドシグネチャを公開し、いずれかをピン留めしているクライアントから呼び出すことができます。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

これが API バージョニングを行う標準的な方法です。クライアントは作成時に想定したバージョンにピン留めし、サーバーはクライアントが移行するまで複数のバージョンを並べて稼働させることができます。

## `@Public()` — オプトイン公開 {#public--opt-in-exposure}

メソッドはデフォルトでプロセス内部に対してプライベートです。`@Public()` を付けることで RPC 呼び出し可能としてマークします。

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

これは*意図的な*制約です。多くのフレームワークはすべてのパブリックメソッドを自動的に公開しますが、Netron はそうしません。プロセス内部では問題なく見えるメソッドであっても、公開すると危険になり得るためです（内部専用の操作、バリデーションをバイパスするヘルパーメソッド、非推奨のルートなど）。`@Public()` により、メソッドごとの明示的な判断が求められます。

## サービス記述子 {#service-descriptors}

`@Service` クラスを登録すると、Netron は*サービスメタデータ*（`reflect-metadata` のデザイン型から構築されたレコード）を抽出します。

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

（リフレクションが記録するのは完全なスキーマではなく実行時の*型名*です — 例: `Promise`、`String`、`Object`。ジェネリック型引数は消去されます。）

このメタデータに対して `queryInterface<T>()` が解決を行います。ジェネリクス `<T>` はクライアント側で指定する TypeScript インターフェースであり、ワイヤ上では上記のメタデータがやり取りされます。

記述子メタデータは `@Service` デコレータによって（`reflect-metadata` 経由で）クラスに付与され、サービスが公開される際に読み出されます。ローカルピアには、実行中の `Netron` インスタンスからアクセスできます。

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Omnitron コンソールも、オペレーターサービス経由で同じメタデータを公開しています。

## サービスバージョンの選択 {#selecting-a-service-version}

HTTP トランスポートと永続 Netron トランスポートは、名前をまったく同じ方法で解決します。呼び出し側が `orders` を要求した場合、`orders` のようなバージョンなしの完全一致公開が `orders@2.0.0` より優先されます。バージョンなしの公開が存在しない場合、バージョン指定のないリクエストは最も高い有効なセマンティックバージョンを選択します。`orders@1.0.0` に対する明示的なリクエストではその正確な公開が必要となり、別のバージョンにフォールバックすることはありません。登録順によってこの決定が変わることはありません。1 つの公開を削除しても、他のバージョンは利用可能なまま残ります。アプリケーションが特定のワイヤコントラクトに依存する場合は、明示的なバージョンを使用してください。

## ピア {#peers}

Netron のランタイムモデルには 2 種類のピア型があります。

- **`LocalPeer`** — 現在のプロセスを表します。登録されたサービスのセットを所有します。`Application` ごとに 1 つ存在します。
- **`RemotePeer`** — 別のプロセスへのプロキシです。プロキシ上の呼び出しは RPC パケットとしてマーシャリングされます。

アプリケーションの `LocalPeer` には `app.netron?.getLocalPeer()` からアクセスできます。直接操作することはほとんどなく、フレームワークが代わりにサービスを接続します。

`RemotePeer` はクライアント側のビューです。`netron.connect(address)` がこれを返し、その `queryInterface<T>('name@version')` を通じて型付きプロキシを取得します。

## ローカル呼び出しとリモート呼び出し — 同一のコード {#local-vs-remote-calls--the-same-code}

同一プロセス内のサービスは通常のメソッドとして呼び出すことができ、RPC は介在しません。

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

フレームワークは `users` がローカルプロバイダであることを検出し、呼び出しを直接ルーティングします。シリアライズも、トランスポートも、ミドルウェアも通りません。プロセス外から同じコードを実行した場合はワイヤを経由します。

つまり、**どこから呼び出されるかに関係なく同じようにサービスを書ける**ということです。ワイヤ経由かローカルかの最適化は透過的に行われます。

## 1 つのクラスに複数のサービスを持てますか？ いいえ。 {#multiple-services-per-class-no}

1 クラス = 1 サービス = 1 識別子です。別のサービスに属するメソッドがクラスに含まれている場合は、2 つのクラスに分割してください。

これは意図的な設計です。無関係なメソッドを 1 つのサービスにまとめると、ワイヤコントラクトの一貫性が損なわれ、バージョニングが複雑になります。

## サービスレベルのデコレータ {#service-level-decorators}

メソッドレベルのデコレータに加えて、**クラス**レベルで `@Auth` を適用することもできます。これにより、そのクラス上のすべての `@Public` メソッドが対象になります。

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

メソッドレベルの `@Auth` は、そのメソッドに対してクラスレベルの設定を**上書き**します（より細かい制御を行うには `AuthConfig` の `inherit` / `override` フラグを使用してください）。特定のメソッドで匿名アクセスを許可するには、`@Auth({ allowAnonymous: true })` を宣言します。

> クラスレベルでこのように組み合わされるデコレータは `@Auth` のみです。`@RateLimit`、`@Cache`、および `@Public` のその他のオプションはメソッドレベル専用です。

## アンチパターン {#anti-patterns}

- **ミュータブルなサービス状態。** シングルトンサービスは呼び出し間で共有されます。`this` に保存された状態は共有状態となり、それに伴うあらゆる並行性の危険が生じます。サービスインスタンスの状態は参照（データベース、キャッシュ、設定）のみにとどめ、呼び出しごとの状態はメソッドのローカル変数または `Request` スコープのコンテキストに保持してください。
- **プライベートメソッドに `@Public` を付けること。** プライベートメソッドは外部から呼び出されることを意図していません。パブリックなメソッドが必要な場合は、名前を変更してコントラクトの一部にしてください。
- **1 つのクラスに複数のサービスアイデンティティを混在させること。** ヘルパーを共有している場合でも、「UsersService」と「AdminService」は 2 つのクラスに分けるべきです。ワイヤコントラクトはクラス単位です。
- **バージョンを省略すること。** `@Service('users')` とするとバージョンは**空**になります（修飾名は `users@1.0.0` ではなく単なる `users` になります）。これは有効なアイデンティティではありますが、クライアントはバージョンをピン留めせずに `'users'` を解決することになります。常に明示的なバージョンを記述してください。
