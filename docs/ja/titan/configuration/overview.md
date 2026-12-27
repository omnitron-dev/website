---
sidebar_position: 1
id: "ja/titan/configuration/overview"
slug: "/ja/docs/titan/configuration/overview"
title: "設定"
description: "Titan アプリケーション向けの階層化され、検証可能で、ホットリロードに対応した設定機能。"
locale: "ja"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# 設定 {#configuration}

`ConfigModule` は、すべての Titan アプリケーションで自動的に読み込まれる 2 つのコアモジュールの 1 つです（もう 1 つは `LoggerModule` です）。独自のものを提供する必要がある場合は、`disableCoreModules: true` で無効化できます。

ここはエントリーポイントです。詳細は以下を参照してください：

- [ソース](./sources.md) — ファイル、環境変数、コマンドライン引数、オブジェクト、リモート。
- [バリデーション](./validation.md) — 起動時のスキーマによる設定検証。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `onChange` コールバック。

## メンタルモデル {#the-mental-model}

設定は**階層化（layered）**されています。複数のソースが 1 つの型付きオブジェクトにマージされ、後のソースが前のソースを上書きします。必要に応じて Zod スキーマに対して検証することもできます。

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
    // …
  }
}
```

`get<T>(path, default?)` は、ドット区切りのパスにある型付きの値を返します。キーが存在しない場合はデフォルト値が返されます。

### デコレーターを通じた読み取り {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` は特定の値を注入します。`@InjectConfig()` は設定オブジェクト全体を注入します。

その他の設定デコレーター：

| デコレーター               | 効果                                                    |
| -------------------------- | ------------------------------------------------------- |
| `@ConfigSchema(schema)`    | このクラスの設定サブツリーに対するクラスレベルの Zod スキーマ |
| `@Configuration(prefix?)`  | クラスを設定プレフィックスにバインド（フィールドを自動設定） |
| `@ConfigWatch(path)`       | 監視対象のパスが変更されたときにメソッドを実行          |
| `@ConfigDefaults({...})`   | クラスレベルでデフォルト値を提供                        |
| `@ConfigProvider(name)`    | クラスをカスタム設定プロバイダーとしてマーク            |

## 起動時に検証する理由 {#why-validate-at-boot}

設定に型付きスキーマを持たせることには以下の利点があります：

- **設定ミスを起動時に検知できる**：不正な値を必要とする最初の呼び出し時までクラッシュが遅れることがありません。
- **コード内の型安全性**：`config.get('database.url')` は `string | undefined` ではなくスキーマで定義された型を返します。
- **スキーマ自体がドキュメントになる**：Zod スキーマを読むだけで、アプリケーションがどのような設定を受け付けるかを把握できます。

## 使い分けの指針 {#when-to-use-what}

| アプローチ                | 適した場面                                          |
| ------------------------- | --------------------------------------------------- |
| `ConfigService.get(path)` | 互いに関連しない複数のキーや動的なキーパスを読み取る場合 |
| `@Config(path, default?)` | クラスが 1〜2 個の特定の値のみを必要とする場合      |
| `@Configuration(prefix)`  | クラスが設定サブツリーの*型付きビュー*である場合    |
| コンパイル時定数          | 環境によって変化しないコンパイル時の値              |

環境ごとに変わる値には、**常に**設定を使用してください。コード内に `localhost:5432` をハードコードすると、特定のデプロイ環境に縛られてしまいます。

## 関連ドキュメント {#read-on}

- [ソース](./sources.md) — すべてのソース種別と受け付ける形式。
- [バリデーション](./validation.md) — スキーマパターンとエラーハンドリング。
- [ホットリロード](./hot-reload.md) — `ConfigWatcherService` と `ConfigService.onChange()` コールバック。
