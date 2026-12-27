---
sidebar_position: 2
id: "ja/titan/modules-system/dynamic-modules"
slug: "/ja/docs/titan/modules-system/dynamic-modules"
title: "動的モジュール"
description: "設定を受け取るモジュール — forRoot、forFeature、非同期ファクトリー。"
locale: "ja"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# 動的モジュール {#dynamic-modules}

動的モジュールとは、関数によって生成されるモジュールです。モジュールのプロバイダーが、呼び出し元から渡される設定に依存する場合に使用します。

## 構造 {#the-shape}

動的モジュールは `DynamicModule` ディスクリプターを返します。

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

`DynamicModule` は実行時の値です。クラスに付与された静的な `@Module({})` デコレーターは、そのクラスがモジュールとして認識されるためだけに存在します。

## `forRoot` と `forFeature` {#forroot-vs-forfeature}

広く採用されている慣例は次のとおりです。

- **`forRoot(options)`** — アプリケーションごとに 1 回、ルートモジュールで呼び出します。モジュールをグローバルに設定します。
- **`forFeature(options)`** — 複数回呼び出します。インポート元のモジュールにスコープされた、機能固有のスライスを返します。

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature({ entities: [User, UserSession] }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

すべての動的モジュールに両方が必要なわけではありません。ほとんどのケースでは `forRoot` だけで十分です。

## 非同期動的モジュール — `forRootAsync` {#async-dynamic-modules--forrootasync}

設定自体が非同期ソース（リモート設定サービス、シークレットマネージャー、環境固有ファイルなど）から取得される場合に使用します。

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

呼び出し側の記述は次のとおりです。

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` はブートストラップ中に、解決された `inject` 依存関係とともに 1 回呼び出されます。その戻り値が `CACHE_OPTIONS` にバインドされる値になります。

## グローバルモジュール {#global-modules}

`DynamicModule` に `global: true` を設定すると、そのエクスポートがアプリケーション内のすべてのモジュールから `imports` なしで参照可能になります。

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

使用は控えめにしてください — グローバルモジュールはフレームワークのインフラストラクチャ（`ConfigModule`、`LoggerModule`）向けの機能です。ドメインモジュールでは明示的なインポートを要求するべきです。

## `forRoot` 呼び出し間でのオプション合成 {#composing-options-across-forroot-calls}

一部のモジュールではオプションの合成が必要です（例：複数の JWT シークレット、複数のデータベース接続）。パターンとしては、`forRoot` を 1 回、`forFeature` を複数回呼び出します。

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

実装は通常次のようになります。

- `forRoot` は*デフォルト*の接続と接続レジストリを登録します。
- `forFeature` はレジストリに*追加の*接続を登録し、それを使用する機能スコープのサービスを公開します。

## 動的モジュールの作成 {#authoring-a-dynamic-module}

標準的なテンプレートは次のとおりです。

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

このテンプレートには拡張性があり、`@omnitron-dev/titan-*` のすべてのエコシステムモジュールが同じ骨格から構築されています。

## アンチパターン {#anti-patterns}

- **モジュールレベルの定数での設定読み込み。** ファイルの読み込み時にモジュールが `process.env.X` を参照すると、動的モジュールが提供する設定可能性が失われます。設定は `forRoot` の内部で読み取るか（呼び出し元が上書きできるようにするため）、`ConfigService` を通じて読み取ってください。
- **`forRoot` 後のオプションの変更。** オプションは `useValue` プロバイダーとなり、登録時に凍結されます。設定を変更するには、[Configuration](../configuration/overview.md) モジュールのホットリロードを使用してください。
- **`forRoot` と `forFeature` のセマンティクスの混同。** モジュールに機能スコープの設定が不要な場合は、無理に `forFeature` を作らないでください — 利点がないまま API サーフェスが増えるだけです。
