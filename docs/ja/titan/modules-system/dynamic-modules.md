---
sidebar_position: 2
id: "ja/titan/modules-system/dynamic-modules"
slug: "/ja/docs/titan/modules-system/dynamic-modules"
title: "動的モジュール"
description: "設定を受け取るモジュール — forRoot、forFeature、非同期ファクトリについて説明します。"
locale: "ja"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# 動的モジュール {#dynamic-modules}

動的モジュールとは、関数によって生成されるモジュールです。モジュールのプロバイダーが呼び出し元から提供される設定に依存する場合に使用します。

## 構造 {#the-shape}

動的モジュールは `DynamicModule` ディスクリプタを返します。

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

`DynamicModule` は実行時の値です。クラスに付与された静的な `@Module({})` デコレーターは、そのクラスをモジュールとして認識させるためだけに存在します。

## `forRoot` と `forFeature` の使い分け {#forroot-vs-forfeature}

広く採用されている規約は次のとおりです。

- **`forRoot(options)`** — ルートモジュール内でアプリごとに 1 回だけ呼び出します。モジュールをグローバルに設定します。
- **`forFeature(options)`** — 複数回呼び出します。インポート元のモジュールにスコープされた、機能固有のスライスを返します。

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

すべての動的モジュールに両方が必要なわけではありません。ほとんどのケースでは `forRoot` のみで十分です。

## 非同期の動的モジュール — `forRootAsync` {#async-dynamic-modules--forrootasync}

設定自体が非同期のソース（リモート設定サービス、シークレットマネージャー、環境ごとの設定ファイルなど）から取得される場合に使用します。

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

呼び出し側：

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` はブートストラップ時に、解決済みの `inject` 依存関係を引数として 1 回呼び出されます。返された値が `CACHE_OPTIONS` にバインドされる値となります。

## グローバルモジュール {#global-modules}

`DynamicModule` で `global: true` を設定すると、`imports` を指定しなくても、そのエクスポートがアプリケーション内のすべてのモジュールから参照できるようになります。

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

多用は避けてください。グローバルモジュールはフレームワークのインフラストラクチャ（`ConfigModule`、`LoggerModule` など）向けです。ドメインモジュールでは明示的なインポートを要求するべきです。

## `forRoot` 呼び出し間でのオプションの構成 {#composing-options-across-forroot-calls}

一部のモジュールでは、`forRoot` で名前付きリソースをまとめて宣言し、`forFeature` で機能ごとのスライスをバインドします。`DatabaseModule` の場合、`forRoot({ connections })` で複数の名前付き接続を宣言し（サポートされているダイアレクトは `'postgres'`、`'mysql'`、`'sqlite'` です）、`forFeature([...])` でそれらの接続に対して `@Repository` クラスを登録します。

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

通常、実装は次のようになります。

- `forRoot` は接続レジストリに *デフォルト* 接続（および任意の名前付き接続）を登録します。
- `forFeature` はレジストリに *追加* の接続を登録し、それを使用する機能スコープのサービスを公開します。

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

このテンプレートは拡張性が高く、`@omnitron-dev/titan-*` のすべてのエコシステムモジュールは同じ骨格から構築されています。

> **型安全なプロバイダーおよびモジュールヘルパー:** `@omnitron-dev/titan/nexus` では、手動のボイラープレートなしで厳密に型付けされたプロバイダー配列や動的モジュールを構築するための `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider`、および `ModuleBuilder` / `moduleBuilder` もエクスポートしています。

## アンチパターン {#anti-patterns}

- **モジュールレベルの定数での設定読み込み。** ファイルの読み込み時にモジュールが `process.env.X` を読み取ると、動的モジュールによって得られる設定の柔軟性が失われます。設定は `forRoot` の内部（呼び出し元が上書きできるように）または `ConfigService` を通じて読み取ってください。
- **`forRoot` 後のオプションの変更。** オプションは `useValue` プロバイダーとなり、登録時に固定されます。設定を変更するには、[設定](../configuration/overview.md)モジュールのホットリロードを使用してください。
- **`forRoot` と `forFeature` のセマンティクスの混同。** モジュールに機能スコープの設定が不要な場合は、独自の `forFeature` を作らないでください。メリットがないまま API サーフェスが増えるだけです。
