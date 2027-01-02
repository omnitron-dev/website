---
sidebar_position: 1
id: "ja/titan/modules-system/defining-modules"
slug: "/ja/docs/titan/modules-system/defining-modules"
title: "モジュールの定義"
description: "Titan における構成単位 — モジュールとは何か、どのように構成されるか、そして適切に設計する方法について説明します。"
locale: "ja"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# モジュールの定義 {#defining-modules}

モジュールは Titan における構成単位です。これは、`@Module` デコレーターを持ち、次の 3 つのセットを宣言するクラスです。

- **`providers`** — このモジュールがコンテナに*提供する*もの。
- **`imports`** — このモジュールが他のモジュールに*依存する*もの。
- **`exports`** — このモジュールがインポート元に*公開する*もの。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

ほとんどのモジュールでは、これが全体のインターフェースになります。

## 可視性のルール {#the-visibility-rule}

プロバイダーは次の範囲から可視になります。

1. **同じモジュール内の他のプロバイダー** — 常に可視です。
2. **このモジュールをインポートするモジュール内のプロバイダー** — そのプロバイダーが `exports` に含まれている場合にのみ可視です。

`providers` に含まれているが `exports` に含まれていないプロバイダーは**モジュールプライベート**になります。このモジュール内のサービスからはインジェクトできますが、このモジュールをインポートする別のモジュールからは参照できません。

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

これは、あらゆるモジュールシステムが提供するカプセル化のルールと同じです。ぜひ活用してください。すべてをエクスポートするモジュールは、パブリックなインターフェースのみをエクスポートするモジュールよりもリファクタリングが難しくなります。

## 構成のルール {#the-composition-rule}

`imports` は一方向には推移的です。つまり、`A` が `B` をインポートする場合、`A` は `B` のエクスポートを使用できます。しかし、複数段階にわたって推移的**ではありません** — `A` が `B` をインポートし、`B` が `C` をインポートしている場合、`B` が再エクスポートしない限り、`A` から `C` のエクスポートは自動的に見えません。

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

依存関係をパブリックなコントラクトに*バンドル*したい場合は再エクスポートします。それ以外の場合は、インポート元が必要なものを直接インポートすべきです。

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
    this.logger.info({ id }, 'findById');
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

構造を上から下に読んでみましょう。

- `UsersRepository` はモジュールプライベートです。インジェクトされた `ConfigService` を保持しています（`ConfigModule` をインポートしているため可視です）。
- `UsersService` はエクスポートされています。これは `UsersRepository`（同じモジュール）と `LoggerService`（インポート済み）に依存しています。
- `UsersModule` は `UsersService` をエクスポートしているため、`UsersModule` をインポートする他のモジュールはそれをインジェクトできます。

## ルートモジュール {#the-root-module}

1 つだけ特別なモジュールがあります。それは `Application.create` に渡すモジュールです。これが**ルート**になります。ルートモジュールの推移的な `imports` によってコンテナ全体が形成されます。

通常、ルートモジュールには独自のプロバイダーはなく、他のモジュールを組み合わせるだけです。

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

これは強い慣例となっています。つまり、ルートモジュールはアプリケーションの「マニフェスト」であり、`AppModule` を開けばそのアプリが何で構成されているかがわかります。

## 静的モジュールと動的モジュール {#static-vs-dynamic-modules}

上記の例は**静的モジュール**です — クラス定義時に宣言された固定の構造を持ちます。コードベース内のほとんどのモジュールは静的モジュールになります。

**動的モジュール**は、`DynamicModule` を返す静的な `forRoot()` / `forFeature()` メソッドによって作成されます。動的モジュールは設定を受け取ります。

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

詳細については、[動的モジュール](./dynamic-modules.md)を参照してください。

## モジュールの識別 {#module-identity}

モジュールは名前ではなく**クラス参照**によって識別されます。同じモジュールクラスを 2 回インポートしても何もしません（no-op）。フレームワークが重複を排除します。一方、同じプロバイダークラスをエクスポートする 2 つの*異なる*クラスをインポートすると競合が発生し、コンテナは登録時に明確なエラーをスローします。

つまり、同じアプリケーション内に 2 つの `UsersModule` を持つことはできません。どちらも「ユーザー」を管理する無関係な 2 つのサービスを組み合わせたい場合は、モジュールに異なる名前を付けてください。

## 適切な設計 {#designing-well}

コードベースが成長するにつれて効果を発揮するいくつかの経験則を紹介します。

### 境界づけられたコンテキストごとに 1 つのモジュール {#one-module-per-bounded-context}

技術的なレイヤーではなく、サービスが担うドメインの概念ごとにサービスをグループ化します。`UsersModule` には `UsersService`、`UsersRepository`、`UsersValidator` が含まれます。たとえユーザーモジュールがウェルカムメールを送信するとしても、`EmailService` は含め**ません** — それは `NotificationsModule` に配置し、`UsersModule` がそれをインポートします。

プロバイダーが 5〜10 個を超えるようになったモジュールは、通常 1 つのふりをした 2 つのモジュールです。分割しましょう。

### `exports` を最小限に保つ {#keep-exports-minimal}

プロバイダーをモジュール外から可視にする必要がない場合は、エクスポートしないでください。エクスポート面が小さいほど、リファクタリングが容易になります。

### 循環インポートを避ける {#avoid-circular-imports}

`A` が `B` をインポートし、`B` が `A` をインポートしている場合、両方のモジュールを再構成する必要があります。フレームワークは起動時にこれを検出し、明確な循環パスとともにエラーをスローします。一般的な修正方法は次のとおりです。

- `A` と `B` の両方が依存する第 3 のモジュールを抽出する。
- 別モジュールに共有インターフェースを置き、両方がそれを実装する。

[循環依存](../di/circular-dependencies.md)を参照してください。

### 関連するインフラモジュールを `forRoot` でバンドルする {#bundle-related-infra-modules-with-forroot}

すべての呼び出し元に `JwtSigner` と `JwtVerifier` を手動で接続させるよりも、`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` の方が優れています。低レベルなプロバイダーを組み合わせた高レベルなエントリーポイントを提供しましょう。
