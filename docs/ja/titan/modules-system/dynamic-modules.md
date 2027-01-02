---
sidebar_position: 2
id: "ja/titan/modules-system/dynamic-modules"
slug: "/ja/docs/titan/modules-system/dynamic-modules"
title: "動的モジュール"
description: "設定を受け取るモジュール — forRoot、forFeature、および非同期ファクトリー。"
locale: "ja"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# 動的モジュール {#dynamic-modules}

動的モジュールとは、関数によって生成されるモジュールのことです。モジュールのプロバイダーが呼び出し元から提供される設定に依存する場合に使用します。

## 基本構造 {#the-shape}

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

`DynamicModule` はランタイムの値であり、クラスに付与された静的な `@Module({})` デコレーターは、そのクラスをモジュールとして認識させるためだけに存在します。

## `forRoot` と `forFeature` {#forroot-vs-forfeature}

広く採用されている規約は次のとおりです。

- **`forRoot(options)`** — アプリケーションごとに一度、ルートモジュールで呼び出します。モジュールをグローバルに設定します。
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

すべての動的モジュールが両方を用意する必要はありません。ほとんどのケースでは `forRoot` だけで十分です。

## 非同期の動的モジュール — `forRootAsync` {#async-dynamic-modules--forrootasync}

設定自体が非同期ソース（リモート設定サービス、シークレットマネージャー、環境固有のファイルなど）から取得される場合に使用します。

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

呼び出し側のコードは次のようになります。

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

`useFactory` はブートストラップ時に、解決済みの `inject` 依存関係を引数として一度だけ呼び出されます。このファクトリーが返した値が、`CACHE_OPTIONS` にバインドされる値になります。

## グローバルモジュール {#global-modules}

`DynamicModule` に `global: true` を設定すると、そのエクスポートが `imports` を指定しなくてもアプリケーション内のすべてのモジュールから参照可能になります。

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

使用は最小限にとどめてください。グローバルモジュールはフレームワークのインフラストラクチャ（`ConfigModule`、`LoggerModule`）向けのものであり、ドメインモジュールでは明示的なインポートを要求するべきです。

## `forRoot` 呼び出しをまたいだオプションの構成 {#composing-options-across-forroot-calls}

モジュールによっては、`forRoot` で名前付きリソースをまとめて宣言し、`forFeature` で機能ごとのスライスをバインドします。`DatabaseModule` の場合、`forRoot({ connections })` で複数の名前付き接続を宣言し（サポートされているダイアレクトは `'postgres'`、`'mysql'`、`'sqlite'` です）、`forFeature([...])` でそれらの接続に対して `@Repository` クラスを登録します。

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

一般的な実装は次のようになります。

- `forRoot` は、*デフォルト*の接続（および名前付き接続）を接続レジストリに登録します。
- `forFeature` は、*追加*の接続をレジストリに登録し、その接続を使用する機能スコープのサービスを公開します。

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

このテンプレートは高い拡張性を備えており、`@omnitron-dev/titan-*` のすべてのエコシステムモジュールは同じスケルトンから構築されています。

> **型安全なプロバイダー＆モジュールヘルパー：** `@omnitron-dev/titan/nexus` は、手動のボイラープレートなしで厳密に型付けされたプロバイダー配列や動的モジュールを構築するための `defineFactory`、`defineClass`、`defineValue`、`defineExisting`、`defineProviders`、`createAsyncOptionsProvider`、`createServiceProvider`、`createAliasProvider`、および `ModuleBuilder` / `moduleBuilder` もエクスポートしています。

## アンチパターン {#anti-patterns}

- **モジュールレベルの定数での設定読み込み。** ファイルの読み込み時に `process.env.X` を読み取ってしまうと、動的モジュールが提供する設定可能性が失われます。設定は（呼び出し元が上書きできるように）`forRoot` 内で読み込むか、`ConfigService` を通じて読み込んでください。
- **`forRoot` 後でのオプションのミューテーション。** オプションは `useValue` プロバイダーとなり、登録時点で凍結されます。設定を変更したい場合は、[設定](../configuration/overview.md)モジュールのホットリロードを使用してください。
- **`forRoot` と `forFeature` のセマンティクスの混同。** モジュールが機能スコープの設定を必要としない場合は、`forFeature` を無理に作らないでください。メリットがないまま API サーフェスを増やすだけになります。
