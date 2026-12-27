---
sidebar_position: 3
id: "ja/titan/configuration/validation"
slug: "/ja/docs/titan/configuration/validation"
title: "設定のバリデーション"
description: "スキーマ検証付きの設定 — 深夜3時ではなく起動時に失敗させます。"
locale: "ja"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# 設定のバリデーション {#configuration-validation}

設定に型付きのスキーマを定義することは、最も手軽に信頼性を高められる方法です。設定ミスを数時間後の実行時クラッシュではなく、起動時の失敗として早期に検出できるようになります。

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

:::warning{title="ネストされたオブジェクトに対する .default({}) は内部のデフォルト値を破棄します"}

Zod 4 では、`.default(v)` は**出力（output）**のデフォルト値です。キーが存在しない場合、`v` はパースされることなくそのまま返されます。そのため、`z.object({ tier: …default('memory') }).default({})` は `{}` を返し、内部のデフォルト値は実行されません。その結果、スキーマ上は起こり得ないように見えても、`config.cache.tier` は `undefined` になってしまいます。TypeScript はこれを拒否するため（デフォルト値は出力型を満たす必要があります）、型キャストでごまかさないようにするのが賢明です。

一方、`.prefault({})` は**入力（input）**のデフォルト値です。値はパースされるため、内部のデフォルト値が適用されて `{ tier: 'memory', ttlMs: 60000 }` が得られます。あるいは、`.default({ tier: 'memory', ttlMs: 60_000 })` のようにオブジェクト全体を書く方法でも動作しますが、すべてのデフォルト値を二重に記述する手間がかかります。
:::

設定へ組み込みます。**`validateOnStartup` は必須です** — デフォルト値がないため、スキーマを指定しただけではパースが行われず、不正な設定のまま静かに読み込まれてしまいます。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 起動時の動作 {#what-happens-at-boot}

1. ソースが読み込まれ、候補となる設定オブジェクトにマージされます。
2. 候補オブジェクトがスキーマに対してパースされます。
3. 成功時：型付きの検証結果がフリーズ（freeze）され、`ConfigService` 経由で公開されます。
4. 失敗時：`ConfigService.initialize()` が `Errors.badRequest('Configuration validation failed', { errors })` をスローし、コード `BAD_REQUEST` を持つ `TitanError` として表面化します。専用の `ConfigValidationError` クラスは存在しません。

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

`path` は Zod の issue パスを `.` で連結したものであるため、ネストされたフィールドは `database.url` のように表されます。CI で早期に失敗（fail fast）させるために活用してください。ローカルでバリデーションを通らない設定は、本番環境でも同様に通りません。

この処理は、上記のように `validateOnStartup` と `schema` の両方が設定されている場合にのみ実行されます。

## デフォルト値 {#defaults}

スキーマレベルのデフォルト値（`z.number().default(60_000)`）は、どのソースからも値が提供されない場合に適用されます。これは「開発環境向けの妥当なデフォルト値」を設定するのに適した場所です。

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

本番環境用のデフォルト値はここには記述しないでください。明示的に管理できるよう、`production.yaml` から提供するようにします。

## 型強制（Coercion） {#coercion}

`@omnitron-dev/titan/validation` は、環境変数ソース向けに型強制が有効化された Zod を公開しています。`z.number()` フィールドは文字列 `"3000"` から値を読み取り、数値へ自動変換できます。boolean や date も同様です。

より厳格にパースしたい場合（ソースが正しい型を提供する必要がある場合）は、`z.number().strict()` などを使用してください。

## セクション単位のバリデーション {#per-section-validation}

スキーマ全体を読み込むことなく、設定の一部だけをバリデーションすることもできます。

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` は `path` の位置の値（`path` を省略した場合は設定全体）をパースし、一致しない場合はエラーをスローします。

グローバル設定のサブツリーをオプションとして受け取る動的モジュールで便利です。

## 安全性のためのブランド型 {#branded-types-for-safety}

誤って相互変換されてはならない値（たとえば URL と通常の文字列など）には、Zod の `.brand` を使用します。

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

これで `DatabaseUrl` と `string` は異なる型となり、`DatabaseUrl` が期待される場所に通常の文字列を渡すことはできなくなります。「正しい設定キーを読み取り忘れた」といったバグを型レベルで検出できます。

## アンチパターン {#anti-patterns}

- **至るところで `z.unknown()` を使うこと。** スキーマ定義の意味が失われます。具体的な型を使用してください。値が複数の形状を取り得る場合は union を使用します。
- **スキーマではなくコード内でバリデーションすること。** `onInit` での実行時チェックは状態由来の不変条件（データベーススキーマがコードと一致しているかなど）には適していますが、設定の形状チェックには適していません。形状の検証はスキーマで行うべきです。
- **本番用の値にオプションやデフォルト値を使うこと。** デフォルト値は開発時の利便性のために使います。本番用の値は必須にしておき、不足している場合は起動時に失敗するようにすべきです。
