---
sidebar_position: 1
id: "ja/titan/modules-system/defining-modules"
slug: "/ja/docs/titan/modules-system/defining-modules"
title: "モジュールの定義"
description: "Titan における合成の基本単位 — モジュールとは何か、どのように合成されるのか、そして適切に設計する方法について解説します。"
locale: "ja"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# モジュールの定義 {#defining-modules}

モジュールは Titan における合成の基本単位です。`@Module` デコレーターが付与されたクラスであり、次の 3 つのセットを宣言します。

- **`providers`** — このモジュールがコンテナーに*提供*するもの。
- **`imports`** — このモジュールが他のモジュールに*依存*するもの。
- **`exports`** — このモジュールがインポート元に*公開*するもの。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

ほとんどのモジュールにおいて、これが全体像のすべてです。

## 可視性ルール {#the-visibility-rule}

プロバイダーは次の範囲から参照できます。

1. **同じモジュール内の他のプロバイダー** — 常に参照可能です。
2. **このモジュールをインポートするモジュール内のプロバイダー** — プロバイダーが `exports` に記載されている場合のみ参照可能です。

`providers` に含まれていても `exports` に含まれていないプロバイダーは**モジュールプライベート**となります。このモジュール内のサービスからはインジェクトできますが、このモジュールをインポートする別のモジュールからは参照できません。

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

これは、あらゆるモジュールシステムにおけるモジュールが提供するカプセル化のルールと同じです。ぜひ活用してください。すべてをエクスポートするモジュールよりも、公開サーフェスのみをエクスポートするモジュールのほうがリファクタリングが容易になります。

## 合成ルール {#the-composition-rule}

`imports` は一方向に推移的です。つまり、`A` が `B` をインポートすると、`A` は `B` のエクスポートを使用できます。一方で、モジュールをまたいだ推移的な公開は行われ**ません**。`A` が `B` をインポートし、`B` が `C` をインポートしている場合、`B` がそれらを再エクスポートしない限り、`A` から `C` のエクスポートは自動的に見えません。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

依存関係を自身の公開コントラクトに*バンドル*したい場合にのみ再エクスポートしてください。それ以外の場合は、インポート元が必要なものを直接インポートすべきです。

## 完全な例 {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

構造を上から順に読み解いてみましょう。

- `UsersRepository` はモジュールプライベートです。インジェクトされた `ConfigService` を保持しています（`ConfigModule` をインポートしているため参照可能です）。
- `UsersService` はエクスポートされています。`UsersRepository`（同一モジュール）と `LoggerService`（インポート済み）に依存しています。
- `UsersModule` は `UsersService` をエクスポートしているため、`UsersModule` をインポートする他のモジュールからインジェクトできます。

## ルートモジュール {#the-root-module}

1 つだけ特別なモジュールがあります。`Application.create` に渡すモジュールです。これが**ルート**となります。ルートモジュールの推移的な `imports` がコンテナー全体を形成します。

ルートモジュールは通常、独自のプロバイダーを持たず、他のモジュールを合成する役割のみを担います。

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

これは強い慣例です。つまり、ルートモジュールはアプリケーションの「マニフェスト」であり、`AppModule` を開けばアプリケーションが何で構成されているかが一目でわかります。

## 静的モジュールと動的モジュール {#static-vs-dynamic-modules}

上記の例は**静的モジュール**であり、クラス定義時に決定される固定の構造を持ちます。コードベース内のほとんどのモジュールは静的モジュールになります。

**動的モジュール**は、`DynamicModule` を返す静的な `forRoot()` / `forFeature()` メソッドによって作成されます。動的モジュールは設定を受け取ります。

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

詳細は [動的モジュール](./dynamic-modules.md) を参照してください。

## モジュールの識別 {#module-identity}

モジュールは名前ではなく**クラス参照**によって識別されます。同じモジュールクラスを 2 回インポートしてもノーオペレーションとなり、フレームワークが重複を排除します。一方、どちらも同じプロバイダークラスをエクスポートする 2 つの*異なる*クラスをインポートすると競合が発生し、コンテナーは登録時に明確なエラーをスローします。

つまり、同じアプリケーション内に 2 つの `UsersModule` を存在させることはできません。どちらも「ユーザー」を管理する無関係な 2 つのサービスを合成したい場合は、モジュールに異なる名前を付けてください。

## 適切な設計 {#designing-well}

コードベースの成長に伴って効果を発揮する経験則をいくつか紹介します。

### 1 つの境界づけられたコンテキストにつき 1 モジュール {#one-module-per-bounded-context}

技術レイヤーではなく、対象とするドメイン概念ごとにサービスをグループ化してください。`UsersModule` には `UsersService`、`UsersRepository`、`UsersValidator` を含めます。ユーザーモジュールがウェルカムメールを送信する場合であっても、`EmailService` はここに含め**ません**。それは `NotificationsModule` に配置し、`UsersModule` がそれをインポートします。

プロバイダー数が 5〜10 個を超えるほど肥大化したモジュールは、通常 1 つのふりをした 2 つのモジュールです。分割しましょう。

### `exports` を最小限に保つ {#keep-exports-minimal}

プロバイダーをモジュールの外部から参照する必要がない場合は、エクスポートしないでください。エクスポートのサーフェスが小さいほど、リファクタリングが容易になります。

### 循環インポートを避ける {#avoid-circular-imports}

`A` が `B` をインポートし、`B` が `A` をインポートしている場合、両方のモジュールを再構成する必要があります。フレームワークは起動時にこれを検出し、明確な循環パスとともにエラーをスローします。一般的な対処法は次のとおりです。

- `A` と `B` の両方が依存する 3 つ目のモジュールを抽出する。
- 両者が実装する共有インターフェースを別のモジュールに配置する。

[循環依存](../di/circular-dependencies.md) を参照してください。

### 関連するインフラモジュールを `forRoot` でバンドルする {#bundle-related-infra-modules-with-forroot}

呼び出し元のすべてに `JwtSigner` と `JwtVerifier` を自前で配線させるよりも、`AuthModule.forRoot({ jwt: { … } })` を提供するほうが優れています。低レベルのプロバイダーを合成する高レベルのエントリーポイントを提供しましょう。
