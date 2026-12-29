---
sidebar_position: 1
id: "ja/titan/configuration/overview"
slug: "/ja/docs/titan/configuration/overview"
title: "設定"
description: "Titan アプリケーション向けの階層化・検証・ホットリロード対応の設定機能。"
locale: "ja"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# 設定 {#configuration}

`ConfigModule` は、すべての Titan アプリケーションで自動的に読み込まれる 2 つのコアモジュールのうちの 1 つです（もう 1 つは `LoggerModule` です）。独自のモジュールを提供する必要がある場合は、`disableCoreModules: true` を指定して無効にしてください。

ここは概要のエントリーポイントです。詳細は以下を参照してください。

- [ソース](./sources.md) — ファイル、環境変数、argv、オブジェクト、リモート。
- [検証](./validation.md) — 起動時のスキーマによる設定チェック。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `onChange` コールバック。

## 基本的な考え方 {#the-mental-model}

設定は**階層化**されています。複数のソースが 1 つの型付きオブジェクトにマージされ、後から指定されたソースが前のソースを上書きします。また、必要に応じて Zod スキーマで検証することもできます。

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` では、`defaults`（インラインでのデフォルト値指定の省略記法）、`cache: { enabled, ttl }`、`global`、`environment` も受け付けます。非同期でセットアップする場合は `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })` を、型付きの機能別サブツリーには `ConfigModule.forFeature(name, schema)` を使用してください。

## 設定の読み取り {#reading-config}

### `ConfigService` を経由した読み取り {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` は、呼び出し側が指定したジェネリクス `<T>` を使ってドット区切りのパスにある値を返します（モジュールレベルの Zod スキーマから自動的に型付けされるわけでは**ありません**）。Zod による検証、推論された戻り値の型、および Zod の `.default()` / `.prefault()` 値を適用したい場合は、`getTyped<T>(schema, path?)`（または `ConfigModule.forFeature(name, schema)`）を使用してください。

### デコレーターを経由した読み取り {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config` の `@InjectConfig()` は、`@Inject(CONFIG_SERVICE_TOKEN)` のパラメーターデコレーターとしての省略記法であり、生の設定オブジェクトではなく **`ConfigService` インスタンス**を注入します。（注: `@omnitron-dev/titan/decorators` は、Nexus の内部設定ストアをバックエンドとする別の `@InjectConfig(path)` デコレーターをエクスポートしています。）

:::warning{title="`v0.4.43` におけるメタデータ専用の設定デコレーター"}
`@omnitron-dev/titan/module/config` の `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults`、および `@ConfigProvider`（メソッドデコレーター）は、`v0.4.43` 時点ではメタデータのみのスタブであり、`ConfigModule`、`ConfigService`、Nexus DI のいずれにも接続されて**いません**（`@Config` は何も設定されない `this.__configService` を読み取るため、常に `undefined` と評価されます）。常に `@Inject(CONFIG_SERVICE_TOKEN)`（または `@InjectConfig()`）を通じて `ConfigService` を注入し、`config.onChange(...)` で変更を購読してください。
:::

## 起動時に検証を行う理由 {#why-validate-at-boot}

設定に型付きのスキーマを用意することには、次のような利点があります。

- **設定ミスがあれば起動時にクラッシュする**ため、不正な値を必要とする処理が最初に呼ばれたときに初めてエラーになるのを防げます。
- **型付きサブツリーの読み取り** — `config.getTyped(CacheConfigSchema, 'cache')` や `ConfigModule.forFeature('cache', CacheConfigSchema)` は、デフォルト値が適用された状態の推論された Zod 型を返します。
- **スキーマ自体がドキュメントになる** — Zod スキーマを読むだけで、アプリケーションがどのような設定を受け付けるかを把握できます。

## 使い分けの指針 {#when-to-use-what}

| アプローチ | 使用する場面 |
| ---------- | ------------ |
| `ConfigService.get(path, default?)` | 個別のキーや動的なキーパスを読み取る場合 |
| `ConfigService.getTyped(schema, path?)` | Zod のデフォルト値が適用された、検証済みかつ型付きのサブツリーを読み取る場合 |
| `ConfigModule.forFeature(name, schema)` | 検証済みの機能別設定スライスをモジュールに提供する場合 |
| コンパイル時定数 | 環境ごとに変化しないコンパイル時の値の場合 |

環境ごとに変化する値には**必ず**設定を使用してください。コード内に `localhost:5432` をハードコードすると、特定のデプロイ環境に縛られてしまいます。

## 次のステップ {#read-on}

- [ソース](./sources.md) — すべてのソースの種類と受け付けるオプション。
- [検証](./validation.md) — スキーマパターンとエラーハンドリング。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `ConfigService.onChange()` コールバック。
