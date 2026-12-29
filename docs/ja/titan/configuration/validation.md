---
sidebar_position: 3
id: "ja/titan/configuration/validation"
slug: "/ja/docs/titan/configuration/validation"
title: "設定のバリデーション"
description: "スキーマで検証される設定 — 深夜3時ではなく起動時に失敗させるために。"
locale: "ja"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# 設定のバリデーション {#configuration-validation}

設定に型付きのスキーマを用意することは、最も手軽に取り入れられる信頼性向上の手段です。設定ミスは、数時間後の実行時クラッシュではなく、起動時のエラーとして即座に検出できるようになります。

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

:::warning{title="ネストしたオブジェクトでの .default({}) は内部のデフォルト値を破棄します"}

zod 4 では `.default(v)` は**出力（output）**のデフォルト値です。キーが存在しない場合、`v` はパースされずにそのまま返されます。そのため `z.object({ tier: …default('memory') }).default({})` は `{}` を返し、内部のデフォルト値は一切適用されません。結果として、スキーマ上は必須のように見えるにもかかわらず `config.cache.tier` は `undefined` になってしまいます。TypeScript はこれをエラーとして拒否します（デフォルト値は出力型を満たす必要があるため）が、型キャストで無理に回避しないようにしてください。

`.prefault({})` は**入力（input）**のデフォルト値です。値がパースされるため、内部のデフォルト値が適用されて `{ tier: 'memory', ttlMs: 60000 }` が得られます。あるいは `.default({ tier: 'memory', ttlMs: 60_000 })` のようにオブジェクトを完全に書き下す方法も機能しますが、すべてのデフォルト値を二重に記述する必要があります。
:::

スキーマを組み込みます。**`validateOnStartup` の指定は必須です** — デフォルト値がないため、スキーマを指定しただけではパースは行われず、不正な設定もエラーなく読み込まれてしまいます。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 起動時の動作 {#what-happens-at-boot}

1. 各ソースが読み込まれ、候補となる設定オブジェクトにマージされます。
2. `validateOnStartup: true` と `schema` の両方が設定されている場合、`ConfigService.onInit()` はマージされた設定をスキーマに対して検証します（注意：`ConfigValidatorService` は妥当性チェックのために `schema.parse(config)` を実行したあと、パース済みのコピーを破棄します。`this.config` をフリーズすることも、Zod の `.default()` や `.prefault({})` の値を生の `ConfigService` ストアに書き戻すことも**行いません**）。
3. 成功時：読み込まれた設定が `ConfigService` 経由で公開されます（スキーマのデフォルト値が適用された Zod パース済みオブジェクトを取得するには、`config.getTyped(AppConfigSchema)` または `ConfigModule.forFeature(name, schema)` を使用してください）。
4. 失敗時：`ConfigService.onInit()` は `Errors.badRequest('Configuration validation failed', { errors })` をスローし、コード `BAD_REQUEST` を持つ `TitanError` として送出されます。`ConfigValidationError` クラスは存在しません。

不正なフィールドはすべて `details.errors` に格納され、Zod の issue ごとに 1 つのエントリが含まれます。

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

`path` は Zod の issue パスを `.` で結合したものであり、ネストしたフィールドは `database.url` のようになります。これを活用して CI で早期に失敗させてください。ローカルでバリデーションを通らない設定は、本番環境でも通りません。

この処理は、上記のように `validateOnStartup` と `schema` の両方が設定されている場合にのみ実行されます。

## デフォルト値 {#defaults}

スキーマレベルのデフォルト値（`z.number().default(60_000)`）は、`config.getTyped(schema, path?)` または `ConfigModule.forFeature(name, schema)` を通じて読み取る際に適用されます（起動時バリデーションだけでは、生の `config.get(...)` 参照に Zod のデフォルト値は書き戻されません。生の参照には `config.get(path, fallback)` にフォールバック引数を渡すか、`ConfigModule.forRoot({ defaults })` を使用してください）。ここは「開発環境向けの妥当なデフォルト値」を設定するのに適した場所です。

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

本番環境向けのデフォルト値はここに書かないでください。それらは明示的になるよう `production.yaml` から読み込むべきです。

## 型変換 {#coercion}

`@omnitron-dev/titan/validation` は、独自の型変換ラッパーを持たず標準の Zod をそのまま再エクスポートしています（`export { z } from 'zod'`）。その代わり、`ConfigLoaderService.parseEnvValue()` が環境変数の文字列を事前に真偽値（`true` / `false`）、整数・浮動小数点数、`null`、JSON 配列・オブジェクトへとパースします。そのため、`z.number()` や `z.boolean()` フィールドは `env` ソースからパース済みのプリミティブ値を受け取ります。なお、日付は `parseEnvValue()` によって自動パース**されません**（スキーマで `z.coerce.date()` を使用しない限り文字列のままになります）。

## セクションごとのバリデーション {#per-section-validation}

スキーマ全体を読み込まなくても、設定の一部だけを検証できます。

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` は `path` の位置にある値（`path` を省略した場合は設定全体）をパースし、一致しない場合は例外をスローします。

オプションがグローバル設定のサブツリーとなっている動的モジュールで便利です。

## 安全性のためのブランド型 {#branded-types-for-safety}

誤って相互に変換されてはならない値（たとえば URL と通常の文字列など）には、Zod の `.brand` を使用します。

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

これで `DatabaseUrl` と `string` は異なる型として区別され、`DatabaseUrl` が期待される箇所に通常の文字列を渡すことはできなくなります。「正しい設定キーを読み取り忘れた」といったバグを型レベルで検出できます。

## アンチパターン {#anti-patterns}

- **至る所で `z.unknown()` を使う。** これではスキーマを使う意味がありません。具体的な型を使用し、複数の形式を取り得る値にはユニオン型（union）を使用してください。
- **スキーマではなくコード内で検証する。** 状態に由来する不変条件（データベーススキーマがコードと一致するかなど）については `onInit` での実行時チェックで問題ありませんが、設定の形状チェックには使わないでください — それこそがスキーマの役割です。
- **本番用の値におけるオプショナルとデフォルトの使い分け。** デフォルト値は開発時の利便性のために使用してください。本番環境で使う値は必須項目とし、不足している場合は起動時に失敗するようにするべきです。
