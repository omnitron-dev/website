---
sidebar_position: 3
id: "ja/titan/logging/processors"
slug: "/ja/docs/titan/logging/processors"
title: "ログプロセッサ"
description: "ILogProcessor パイプライン（変換 / 破棄、子ロガーへの継承）および Pino ネイティブの redact との関係について説明します。"
locale: "ja"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# ログプロセッサ {#log-processors}

最初にお読みください: **プロセッサは、ホットパス上で動作する関数型のパイプラインです。**
登録されたすべての `ILogProcessor` は、ルートロガー**および**すべての子ロガーに継承される Pino の `logMethod` フックを通じて、すべてのログ行に対して実行されます。各プロセッサは、レコードを**変換**（変更後のオブジェクトを返却）するか、ログを完全に**破棄**（`null`/`undefined` を返却）するかのいずれかを行います。リダクション（機密情報のマスク処理）には、Pino ネイティブの `redact` オプション（単純なパス指定によるリダクションに推奨）と `RedactionProcessor`（任意の変換 / 破棄ロジック用）の 2 つの実用的な方法があります。

## パイプラインの実行方法 {#how-the-pipeline-runs}

`LoggerService` はルートロガーの構築時に、パイプラインを Pino の `logMethod` フックとして組み込みます（`packages/titan/src/modules/logger/logger.service.ts` の `LoggerService.initialize` 内の `logMethod` フック）。このフックはルートロガー上に存在するため、**すべての子ロガーがそれを継承します**。つまり、プロセッサはルートだけでなくあらゆる場所で適用されます。

サービスはログ呼び出しごとにプロセッサが参照するレコードを構築し、各プロセッサを順番に実行したうえで、ログを破棄するか（必要に応じて変換された）フィールドを Pino に渡します（`LoggerService.runProcessors`）。レコードの形式は次のとおりです:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

パイプラインの実行後、`level`/`time`/`msg` は **Pino によって管理される**ため呼び出し前に取り除かれ、Pino が自身の値を再出力します（`runProcessors` 内）。トップレベルの `Error` は元のオブジェクトのまま保持されるため、Pino ネイティブのエラーシリアライザが引き続き適用されます（こちらも `runProcessors` 内）。

**ファストパス。** プロセッサが 1 つも登録されていない場合、フックは単なる配列長のチェックとパススルー（フック内の `processors.length === 0` による早期リターン）のみとなるため、一般的なケースでは Pino ネイティブのオーバーヘッドのまま追加コストは発生しません。

**動的な登録。** プロセッサリストは**ログ出力のたびに参照渡しで読み取られる**ため、初期化後に `LoggerService.addProcessor()` を呼び出すと次のログ行から有効になります（`LoggerService.addProcessor` によって追加され、リストは `runProcessors` 内で使用されます）。起動時に `LoggerModule.forRoot({ processors })` を使用して登録することもできます。

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## `ILogProcessor` インターフェース {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

プロセッサは単一の `process(log)` メソッドで構成され、変換後のログオブジェクトを返すか、レコードを破棄するために `null`/`undefined` を返します（`logger.types.ts` の `ILogProcessor` インターフェース）。プロセッサは登録順に実行され、最初に `null`/`undefined` を返した時点で残りの処理を短絡終了し、何も出力しません（`runProcessors`）。

## リダクション {#redaction}

リダクションには 2 つの実用的な方法があり、用途に応じて使い分けます:

- **`redact` オプション（単純なパス指定によるリダクションに推奨）。**
  モジュールオプションで設定する Pino 独自のリダクション機能で、ホットパス上の Pino のシリアライズ処理内で実行されます。Pino に最適化されており、`*` ワイルドカードやブラケット記法をサポートしています。詳細は後述します。
- **プロセッサ（任意の変換 / 破棄ロジック用）。**
  条件付きリダクション、複数フィールドにまたがるロジック、計算値の付与、またはログの破棄が必要な場合は、`ILogProcessor` パイプラインを使用します。同梱の `RedactionProcessor`（後述）はそのシンプルな実装例です。

### `redact`（Pino ネイティブ） {#redact-pino-native}

モジュールオプションに `redact` を設定します。`LoggerService` はルートロガーの構築時にこのオプションをそのまま Pino へ転送します（`LoggerService.initialize` 内の `redact`）:

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

これは Pino 独自のリダクション機能であるため、次のような特性があります:

- `*` ワイルドカードやブラケット記法（`headers["x-api-key"]`）を含む **Pino パス構文**を使用します。
- 一致した値はデフォルトで `[Redacted]` に置換されます。`ILoggerModuleOptions` では `redact` は `string[]` として型定義されているため、独自のマスク文字列やキーの削除が必要な場合はカスタムの `ILogProcessor` を使用してください（Pino の `{ paths, censor, remove }` オブジェクト形式を渡すには明示的な型キャストが必要です）。
- 子ロガーを含むすべてのログ行に対して、実際のホットパス上の Pino のシリアライズ処理内で実行されます。

また、`ConfigService` の `logger.redact` キーを通じてこのリストを指定することもでき、`LoggerService` が起動時に読み取ります（`LoggerService.getConfiguration` 内）。機密情報とみなされる対象はプロジェクトごとに異なるため、Titan はデフォルトでは何もリダクションしません（`LoggerService.initialize` 内の `redact: config.redact || []`）。**アプリケーションごとにリストを設定してください。**

> **リダクションは多層防御の一部であり、主要な制御手段ではありません。** うっかり紛れ込んだフィールドを捕捉するためのものであり、シークレットをログに出力してよい理由にはなりません。そもそも認証情報をログ呼び出しに含めないでください。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` はエクスポートされており、`ILogProcessor` を実装しています。コンストラクタは（オプションオブジェクトではなく）ドット区切りパスの `string[]` を**位置引数**として受け取り、`process()` は各パスを辿って一致したリーフの値をリテラル文字列 `'[REDACTED]'` に置換します。パスはリテラルのドット区切りセグメントのみであり、このクラスでは **`*` ワイルドカードはサポートされていません**（ソース: `logger.module.ts` の `RedactionProcessor`）:

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

`forRoot({ processors })` で登録すると、他のプロセッサと同様にホットパス上で実行され、ログを**実際に**リダクションします。単純なパス指定のリダクションには Pino の `redact` オプション（Pino に最適化されており、ワイルドカードやカスタムのマスク処理に対応）を優先して使用し、プロセッサパイプラインの高度な機能（条件付きロジック、破棄）が必要な場合にこのプロセッサを選択してください。

## その他のログ整形メカニズム {#other-shaping-mechanisms}

- すべての行に静的なフィールドを**付与する**場合は、`base`（`forRoot({ base: { region, version } })`）や `setContext(...)` も使用できます。どちらも Pino のバインディングに組み込まれるため、フィールドが定数の場合はプロセッサよりも手軽に記述できます。
- **リクエストごとのコンテキスト**（トレース ID、ユーザー ID）を追加する場合は、**子ロガー**をバインドしてください（[子ロガー](./child-loggers.md)を参照）。これがスコープ単位のフィールドを付与する慣用的な方法です。
- **レベルでフィルタリングする**場合は、レベルを設定します（`forRoot({ level })` または `setLevel`）。Pino はしきい値未満のレコードをシリアライズ前に破棄するため、純粋なレベル制限であればログを破棄するプロセッサよりも低コストです。

## 整形出力（Pretty output） {#pretty-output}

開発時向けの人間が読みやすい出力はプロセッサではなく Pino の役割です。モジュールのプリティプリント処理（pino-pretty 経由）および JSON 出力と整形出力の切り替え方法については、[ロギングの概要](./overview.md)を参照してください。

## アンチパターン {#anti-patterns}

- **レベル制限で済む場面での破棄プロセッサの使用。** ログレベル全体を抑制するには `level` を設定してください。Pino はシリアライズ前にしきい値未満のレコードを破棄するため、`null` を返すプロセッサを実行するよりも低コストです。
- **`process()` 内での重い処理。** （レベルフィルタ通過後の）すべてのログ行に対して実行されます。処理は軽量に保ち、負荷の高い送信処理はホットパス外で動作する[トランスポート](./transports.md)にオフロードしてください。
- **リダクションのみに頼ったプライバシー保護。** リダクションは多層防御です。最初からシークレットをログに出力しないでください。
- **定数フィールドのためのプロセッサの使用。** 静的な値は `base` または `setContext` に、スコープ単位の値は子ロガーに配置すべきであり、グローバルな変換処理で扱うべきではありません。
