---
sidebar_position: 2
id: "ja/titan/configuration/sources"
slug: "/ja/docs/titan/configuration/sources"
title: "設定ソース"
description: "ファイル、環境変数、argv、オブジェクト、リモートなど、設定を読み込むためのあらゆる方法。"
locale: "ja"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# 設定ソース {#configuration-sources}

ソースは部分的な設定オブジェクトを生成します。複数のソースがマージされ、その統合結果がアプリケーションから参照される設定となります。

以下は、`@omnitron-dev/titan/module/config` で定義されている実際の `ConfigSource` 共用体（union）の型形状です。

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 5つの組み込みソースタイプ {#five-built-in-source-types}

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

起動時にファイルを読み込みます。`format` が指定されていない場合、拡張子から形式が自動検出されます。

> `format` 型は `'toml' | 'ini'` を受け入れますが、現在の
> `ConfigLoaderService` は `json`、`yaml`、`env`、および
> `properties` のみをパースします — `toml`/`ini` を渡すと読み込み時に
> 例外が発生します。ローダーの対応が実装されるまでは、サポートされている
> いずれかの形式をご利用ください。

#### `optional` が許容する範囲 {#what-optional-forgives}

`optional: true` は、ファイルが「存在しない」場合があることを意味します。ファイルの内容が「誤っている」ことを許容するものではありません。

パスが存在しない場合は `{}` が返され、起動処理は続行されます。これこそがこのオプションの本来の目的であり、ほとんどのマシンに存在しない git-ignore 対象の `config/local.yaml` などのための仕組みです。しかし、ファイルが「存在する」にもかかわらず使用できない場合（パース不能な内容、未サポートの `format`、読み取り不可能なパスなど）は、`optional` の指定に関わらず例外が発生します。

境界線はローダーがすでに引いている箇所、すなわち「存在確認」に置かれています。以前は、オプションの YAML ファイル内のタイポもファイル欠如と同様にスキップされていたため、読み込むよう指示されたファイルが無視されたことを示すものが何もないまま、アプリケーションがデフォルト値で起動してしまっていました。ファイルを記述した運用担当者はその設定が有効になっていると思い込んでいるため、これこそが `optional` において最も避けなければならない失敗です。

これら 2 つのケースは、エラーメッセージの文言を照合するのではなく、コード上で区別されています（ローダーがエラーを `malformed` としてマークします）。そのため、文言が変更されてもこの挙動は変わりません。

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

（`value` ではなく）`data` を指定する点にご注意ください。リテラルオブジェクトであり、ファイルを用意するほどではないデフォルト値の定義に便利です。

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

URL から設定を取得します。定期的な再取得の動作は実装依存です。現在の挙動については `ConfigLoaderService` のソースをご確認ください。

## ソースの順序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

ソースはリストに記載された順にマージされます（ディープマージ — リーフキーごとに後の値が優先されます）。

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

自然な記述順での指定が扱いにくい場合は、基底の `IConfigSource` で `priority` を明示的に割り当てることもできます。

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

- `default.yaml` — git にコミットされる、妥当なデフォルト設定。
- `local.yaml` — git-ignore 対象の、開発者ごとの上書き設定。
- `APP_*` 環境変数 — 本番環境のシークレットや動的なインフラパラメータ。

環境固有のファイル（`production.yaml` など）は、アプリケーションの環境判定に基づいて起動時に `path` を計算する追加ソースを加えることで読み込めます。

## カスタムソース {#custom-sources}

`ConfigLoaderService` を拡張するか、`IConfigSource` の実装と登録用シムを用意することで、独自のローダーを提供できます。ソースのインターフェースとローダーは `@omnitron-dev/titan/module/config/config-loader.service.ts` にあります。

## アンチパターン {#anti-patterns}

- **git にコミットされるファイルへのシークレットの記載。** `config/default.yaml` には本番用のシークレットを含めないでください。環境変数またはシークレットマネージャーを使用してください。
- **ユーザー入力に基づく動的な設定パス。** 設定インジェクションの脆弱性につながります。静的なパス、または信頼できるソースからの値のみを使用してください。
- **巨大で一枚岩の設定ファイル。** 500 行もある `default.yaml` は把握が困難になります。ドメインごとのファイルに分割し、個別に読み込むようにしてください。
