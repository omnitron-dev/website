---
sidebar_position: 2
id: "ja/titan/configuration/sources"
slug: "/ja/docs/titan/configuration/sources"
title: "設定ソース"
description: "ファイル、環境変数、argv、オブジェクト、リモートなど、設定を取り込むためのあらゆる方法。"
locale: "ja"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# 設定ソース {#configuration-sources}

ソースは部分的な設定オブジェクトを生成します。複数のソースがマージされ、その統合結果がアプリケーションから参照されます。

以下の型定義は、`@omnitron-dev/titan/module/config` の実際の `ConfigSource` ユニオン型です。

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 5 つの組み込みソースタイプ {#five-built-in-source-types}

### ファイル — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

起動時にファイルを読み込みます。`format` が指定されていない場合、拡張子から形式が自動判別されます。

> `format` 型は `'toml' | 'ini'` を受け入れますが、現在の
> `ConfigLoaderService` は `json`、`yaml`、`env`、および
> `properties` のみを解析します。`toml` / `ini` を渡すと読み込み時にエラーがスローされます。ローダーが対応するまでは、サポートされている形式のいずれかを使用してください。

#### `optional` が許容する範囲 {#what-optional-forgives}

`optional: true` は、ファイルが「存在しなくてもよい」ことを意味します。ファイルが「誤っていてもよい」ことを意味するわけではありません。

パスが存在しない場合は `{}` を返して起動を続行します。これこそがこのオプションの目的であり、たとえばほとんどのマシンには存在しない、git で無視される `config/local.yaml` などのためのものです。一方で、ファイルが「存在する」にもかかわらず使用できない場合（解析不能な内容、未サポートの `format`、読み取れないパスなど）は、`optional` の指定に関わらず例外がスローされます。

境界線はローダーがすでに行っている存在確認の段階に引かれています。以前は、オプションの YAML ファイル内のタイプミスもファイル欠如と同じようにスキップされていたため、読み込むよう指示したファイルが無視されたことを示す通知もないまま、アプリケーションがデフォルト値で起動してしまっていました。ファイルを記述した運用者はそれが有効になっていると信じているため、これこそ `optional` において最も避けるべき障害です。

この 2 つのケースはメッセージの文言を照合するのではなく、コード上で区別されており（ローダーはエラーに `malformed` のマークを付けます）、文言が変わっても動作が変化することはありません。

### 環境変数 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

`prefix` に一致する環境変数が設定キーになります。`separator: '__'` の場合、`APP_DATABASE__URL` は `database.url` になります。

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

コマンドラインフラグを読み込みます。

### インラインオブジェクト {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

（`value` ではなく）`data` である点にご注意ください。リテラルオブジェクトであり、ファイルにするほどではないデフォルト値に便利です。

### リモート HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

`load()` / `reload()` の実行ごとに 1 回設定を取得します（定期的なポーリングは**行いません**）。`ConfigLoaderService.loadRemote()` のデフォルトは `timeout: 5_000` ミリ秒、`retry: 3` 回で、`5xx`、`408`、`429`、`AbortError`、および一時的なネットワークエラーに対して 200 ミリ秒〜2 秒の指数バックオフ + ジッターで再試行します。

## ソースの順序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

ソースは記載された順にマージされます（ディープマージ — リーフキーごとに後の指定が優先されます）。

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

自然な記述順序では扱いにくい場合、基底の `IConfigSource` で明示的な `priority` を割り当てることもできます。

## 一般的なソース構成 {#conventional-source-layout}

よく使われるパターンは次のとおりです。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — git にコミットされる、適切なデフォルト値。
- `local.yaml` — git で無視される、開発者ごとの上書き設定。
- `APP_*` 環境変数 — 本番環境のシークレット、動的なインフラパラメーター。

環境固有のファイル（`production.yaml` など）は、アプリケーションの環境判定結果から起動時に `path` を算出するソースを追加することで読み込めます。

## カスタムソース {#custom-sources}

`ConfigLoaderService` を拡張するか、`IConfigSource` と登録用シムを実装することで独自のローダーを提供できます。どちらも `@omnitron-dev/titan/module/config` からエクスポートされています。

## アンチパターン {#anti-patterns}

- **git にコミットされたファイルへのシークレットの記載。** `config/default.yaml` に本番環境のシークレットを含めるべきではありません。環境変数またはシークレットマネージャーを使用してください。
- **ユーザー入力に基づく動的な設定パス。** 設定インジェクションの脆弱性につながります。静的なパス、または信頼できるソースからの値のみを使用してください。
- **巨大なモノリシック設定。** 500 行に及ぶ `default.yaml` は把握が困難です。ドメインごとのファイルに分割し、個別に読み込んでください。
