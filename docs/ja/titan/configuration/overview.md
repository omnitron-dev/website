---
sidebar_position: 1
id: "ja/titan/configuration/overview"
slug: "/ja/docs/titan/configuration/overview"
title: "設定"
description: "Titan アプリ向けの階層化・検証・ホットリロード対応の設定機能です。"
locale: "ja"
canonicalId: "titan/configuration/overview"
canonicalSha256: "73f144a1243cbda8"
---

# 設定 {#configuration}

`ConfigModule` は、すべての Titan アプリで自動的に読み込まれるコアサービスの 1 つです（`LoggerModule` および `Netron` シングルトンの `NETRON_TOKEN` と並びます）。独自の実装を提供する必要がある場合は、`disableCoreModules: true` を指定して無効化できます。

このページは設定機能の導入ガイドです。詳細は以下を参照してください。

- [ソース](./sources.md) — ファイル、環境変数、argv、オブジェクト、リモート。
- [バリデーション](./validation.md) — 起動時のスキーマによる設定検証。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `onChange` コールバック。

## メンタルモデル {#the-mental-model}

設定は**階層化（レイヤー構造）**されています。複数のソースが 1 つの型付きオブジェクトにマージされ、後から指定されたソースが前のソースを上書きします。必要に応じて Zod スキーマで検証することもできます。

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

`ConfigModule.forRoot` は、`defaults`（インラインのデフォルト値指定の省略記法）、`cache: { enabled, ttl }`、`global`、`environment` も受け付けます。非同期セットアップには `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })` を、型付きの機能別サブツリーには `ConfigModule.forFeature(name, schema)` を使用してください。

> **`v0.4.48` における `ConfigModule` の 3 つの注意点:**
> - `sources` が同時に指定されている場合、`defaults` は**無視されます**。`sources` を渡す場合は、代わりに `{ type: 'object', data: defaults }` を `sources` の先頭に配置してください。
> - `ConfigModule.forRootAsync({ imports })` は、返される `DynamicModule` に `imports` を**付与しません**。`inject` で必要なモジュールは、ルートモジュールまたは機能モジュールに直接インポートしてください。
> - `ConfigModule.forFeature(name, schema)` は、検証済みの非同期ファクトリプロバイダーを `createToken(\`Config:${name}\`)`（`@omnitron-dev/titan/nexus` から提供）のもとで登録します。型付きスライスを受け取るには、そのトークンをインジェクトしてください。

## 設定の読み取り {#reading-config}

### `ConfigService` を通じた読み取り {#through-configservice}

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

`get<T>(path, default?)` は、呼び出し元が指定したジェネリック型 `<T>` を用いてドット区切りパスの値を返します（モジュールレベルの Zod スキーマから自動的に型付けされるわけでは**ありません**）。Zod による検証、推論された戻り値の型、および Zod の `.default()` / `.prefault()` の値を適用したい場合は、`getTyped<T>(schema, path?)`（または `ConfigModule.forFeature(name, schema)`）を使用してください。

### デコレーターを通じた読み取り {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config` の `@InjectConfig()` は、`@Inject(CONFIG_SERVICE_TOKEN)` のパラメーターデコレーター省略記法であり、生の設定オブジェクトではなく **`ConfigService` インスタンス**をインジェクトします。（注: `@omnitron-dev/titan/decorators` は、Nexus の内部設定ストアを参照する別の `@InjectConfig(path)` デコレーターをエクスポートしています。）

:::warning{title="`v0.4.48` におけるメタデータ専用の設定デコレーター"}
`@omnitron-dev/titan/module/config` が提供する `@Config`、`@ConfigSchema`、`@Configuration`、`@ConfigWatch`、`@ConfigDefaults`、および `@ConfigProvider`（メソッドデコレーター）は、`v0.4.48` ではメタデータ専用のスタブであり、`ConfigModule`、`ConfigService`、Nexus DI のいずれにも接続されて**いません**（`@Config` は `this.__configService` を読み取りますが、これを設定する処理が存在しないため常に `undefined` と評価されます）。必ず `@Inject(CONFIG_SERVICE_TOKEN)`（または `@InjectConfig()`）経由で `ConfigService` をインジェクトし、`config.onChange(...)` で変更を購読してください。
:::

## 起動時に検証する理由 {#why-validate-at-boot}

設定に対して型付きスキーマを用意することには、次の利点があります。

- **設定ミスを起動時に検出できる** — 不正な値を必要とする最初の呼び出し時ではなく、起動時にエラーとして即座に停止します。
- **型付きのサブツリー読み取り** — `config.getTyped(CacheConfigSchema, 'cache')` および `ConfigModule.forFeature('cache', CacheConfigSchema)` は、デフォルト値が適用された推論済みの Zod 型を返します。
- **スキーマがそのままドキュメントになる** — Zod スキーマを読むことで、アプリがどのような設定を受け付けるかを把握できます。

## 使い分けの指針 {#when-to-use-what}

| アプローチ | 使用する場面 |
| -------- | ---- |
| `ConfigService.get(path, default?)` | 個別のキーや動的なキーパスを読み取る場合 |
| `ConfigService.getTyped(schema, path?)` | Zod のデフォルト値を適用した検証済み・型付きのサブツリーを読み取る場合 |
| `ConfigModule.forFeature(name, schema)` | 検証済みの機能別設定スライスをモジュールに提供する場合 |
| コンパイル時定数 | 環境ごとに変化しないコンパイル時の定数値の場合 |

環境ごとに変化する値には、**必ず**設定機能を使用してください。コード内に `localhost:5432` のような値をハードコードすると、特定のデプロイ環境に縛られてしまいます。

## 関連ドキュメント {#read-on}

- [ソース](./sources.md) — すべてのソースタイプと受け付けるオプション。
- [バリデーション](./validation.md) — スキーマパターンとエラーハンドリング。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `ConfigService.onChange()` コールバック。
