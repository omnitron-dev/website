---
sidebar_position: 3
id: "ja/titan/configuration/validation"
slug: "/ja/docs/titan/configuration/validation"
title: "設定のバリデーション"
description: "スキーマで検証された設定 — 深夜 3 時ではなく起動時にクラッシュさせます。"
locale: "ja"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# 設定のバリデーション {#configuration-validation}

設定に型付きスキーマを導入することは、最も手軽に信頼性を高める手段です。設定ミスは数時間後のランタイムクラッシュではなく、起動時の失敗として即座に検出できるようになります。

## スキーマの定義 {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title="ネストされたオブジェクトに対する .default({}) は内側のデフォルト値を破棄します"}

zod 4 では、`.default(v)` は**出力**デフォルトです。キーが存在しない場合、`v` はパースされずにそのまま返されます。そのため、`z.object({ tier: …default('memory') }).default({})` は `{}` を返し、内側のデフォルト値は一切適用されません。スキーマ上は必須であるかのように見えるにもかかわらず、`config.cache.tier` は `undefined` になります。TypeScript はこれをエラーとして拒否します（デフォルト値は出力型を満たす必要があるため）が、型キャストで握りつぶさない方が賢明です。

`.prefault({})` は**入力**デフォルトです。値がパースされるため内側のデフォルト値が適用され、`{ tier: 'memory', ttlMs: 60000 }` が得られます。`.default({ tier: 'memory', ttlMs: 60_000 })` のようにオブジェクト全体を書き出す方法でも動作しますが、すべてのデフォルト値を二重に記述する必要があります。
:::

これを組み込みます。**`validateOnStartup` は必須です** — デフォルト値がないため、スキーマを指定しただけでは何もパースされず、無効な設定がそのまま静かに読み込まれてしまいます。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 起動時に行われる処理 {#what-happens-at-boot}

1. ソースが読み込まれ、候補となる設定オブジェクトにマージされます。
2. `validateOnStartup: true` と `schema` の両方が設定されている場合、`ConfigService.onInit()` がマージされた設定をスキーマに対して検証します（注：`ConfigValidatorService` は妥当性を確認するために `schema.parse(config)` を実行し、パース後のコピーを破棄します — `this.config` をフリーズすることも、Zod の `.default()` / `.prefault({})` の値を生の `ConfigService` ストアに書き戻すことも**行いません**）。
3. 成功時：読み込まれた設定が `ConfigService` を通じて公開されます（スキーマのデフォルト値が適用された Zod パース済みのオブジェクトを取得するには、`config.getTyped(AppConfigSchema)` または `ConfigModule.forFeature(name, schema)` を使用してください）。
4. 失敗時：`ConfigService.onInit()` が `Errors.badRequest('Configuration validation failed', { errors })` をスローし、コード `BAD_REQUEST` を持つ `TitanError` として表面化します。`ConfigValidationError` クラスは存在しません。

無効なすべてのフィールドは、Zod のイシューごとに 1 エントリずつ `details.errors` に格納されます。

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` は Zod のイシューパスを `.` で結合した文字列であるため、ネストされたフィールドは `database.url` のようになります。これを利用して CI で早期に失敗させてください。ローカルでバリデーションを通らない設定は、本番環境でも同様に通りません。

この処理は、上記のように `validateOnStartup` と `schema` の両方が設定されている場合にのみ実行されます。

## デフォルト値 {#defaults}

スキーマレベルのデフォルト値（`z.number().default(60_000)`）は、`config.getTyped(schema, path?)` または `ConfigModule.forFeature(name, schema)` を通じて読み取る際に適用されます（起動時のバリデーションだけでは、Zod のデフォルト値は生の `config.get(...)` 参照には書き戻されません — `config.get(path, fallback)` にフォールバック引数を渡すか、`sources` を省略する場合は `ConfigModule.forRoot({ defaults })` を使用するか、明示的に `sources` を指定する場合は先頭のエントリとして `{ type: 'object', data: { ... } }` を配置してください）。ここは「開発環境向けの妥当なデフォルト値」を設定するのに適した場所です。

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

ここには本番環境用のデフォルト値を記述しないでください — 本番環境用の値は明示的になるよう `production.yaml` から読み込むべきです。

## 型変換（Coercion） {#coercion}

`@omnitron-dev/titan/validation` は、独自の型変換ラッパーを介さず標準の Zod（`export { z } from 'zod'`）をそのまま再エクスポートしています。その代わり、`ConfigLoaderService.parseEnvValue()` が環境変数の文字列を真偽値（`true` / `false`）、整数・浮動小数点数、`null`、および JSON の配列・オブジェクトへと事前にパースします。そのため、`z.number()` や `z.boolean()` のフィールドは `env` ソースからパース済みのプリミティブ値を受け取ります。なお、日付は `parseEnvValue()` によって自動パース**されません**（スキーマで `z.coerce.date()` を使用しない限り文字列のままとなります）。

## セクション単位のバリデーション {#per-section-validation}

スキーマ全体を読み込むことなく、設定の一部だけを検証することもできます。

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` は `path` の位置にある値（`path` を省略した場合は設定全体）をパースし、一致しない場合は例外をスローします。

グローバル設定のサブツリーをオプションとして受け取る動的モジュールで便利です。

## 安全性のための Branded 型 {#branded-types-for-safety}

誤って相互変換されてはならない値（たとえば URL と通常の文字列など）には、Zod の `.brand` を使用します。

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

これにより `DatabaseUrl` と `string` は異なる型となり、`DatabaseUrl` が期待される場所に通常の文字列を渡すことができなくなります。「正しい設定キーを読み取り忘れた」といったバグを型レベルで検出できます。

## アンチパターン {#anti-patterns}

- **いたるところで `z.unknown()` を使う。** スキーマを使う意味がなくなってしまいます。具体的な型を使用し、複数の形式を取り得る場合はユニオン型を使用してください。
- **スキーマではなくコード内で検証する。** 状態に由来する不変条件（データベーススキーマがコードと一致しているかなど）に対する `onInit` でのランタイムチェックは問題ありませんが、設定の形式チェックはスキーマに任せるべきです。
- **本番環境用の値にオプショナルやデフォルト値を使う。** デフォルト値は開発時の利便性のために使用してください。本番環境用の値は必須にし、欠落している場合は起動が失敗するようにすべきです。
