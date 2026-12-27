---
sidebar_position: 3
id: "ja/titan/logging/processors"
slug: "/ja/docs/titan/logging/processors"
title: "ログプロセッサー"
description: "ILogProcessor パイプライン（変換／破棄、子ロガーへの継承）と Pino ネイティブの redact との関係について説明します。"
locale: "ja"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# ログプロセッサー {#log-processors}

最初にお読みください：**プロセッサーは関数型でホットパス上で動作するパイプラインです。**
登録されたすべての `ILogProcessor` は、ルートロガー**および**すべてのチルドロガーに
継承される Pino の `logMethod` フックを通じて、すべてのログ行に対して実行されます。
各プロセッサーはレコードを**変換**（変更したオブジェクトを返す）するか、
ログを完全に**破棄**（`null`/`undefined` を返す）します。マスキング（Redaction）には
2 つの有効な方法があります。Pino ネイティブの `redact` オプション（単純なパスの
マスキングに推奨）と、`RedactionProcessor`（任意の変換／破棄ロジック向け）です。

## パイプラインの動作 {#how-the-pipeline-runs}

`LoggerService` は、ルートロガーを構築する際に Pino の `logMethod` フックとして
パイプラインを組み込みます
（`packages/titan/src/modules/logger/logger.service.ts` の
`LoggerService.initialize` 内にある `logMethod` フック）。
フックはルートロガー上に配置されているため、**すべてのチルドロガーがこれを継承します**。
つまり、プロセッサーはルートだけでなくあらゆる場所のロガーに適用されます。

各ログ呼び出しにおいて、サービスはプロセッサーが参照するレコードを構築し、
各プロセッサーを順番に実行した上で、ログを破棄するか、（場合によっては変換された）
フィールドを Pino に渡します（`LoggerService.runProcessors`）。レコードの形式は次のとおりです。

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

パイプラインの実行後、`level`/`time`/`msg` は呼び出し前に取り除かれます。
これらは **Pino が管理するフィールド**であり、Pino が独自の値を再出力するためです
（`runProcessors` 内）。トップレベルの `Error` は元のオブジェクトのまま保持されるため、
Pino ネイティブのエラーシリアライザーが引き続き適用されます
（こちらも `runProcessors` 内）。

**高速パス（Fast path）。** プロセッサーが 1 つも登録されていない場合、
フックは単なる配列長のチェックとパススルーのみを行います（フック内の
`processors.length === 0` による早期リターン）。そのため、一般的なケースでは
Pino ネイティブのオーバーヘッドのみが維持され、追加コストはゼロになります。

**動的な登録。** プロセッサーのリストは**ログ出力ごとに参照で読み取られる**ため、
初期化後に `LoggerService.addProcessor()` を呼び出すと、次のログ行から即座に
有効になります（`LoggerService.addProcessor`、リストは `runProcessors` 内で
参照されます）。起動時に `LoggerModule.forRoot({ processors })` 経由で
登録することもできます。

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

プロセッサーは単一の `process(log)` メソッドを持ち、変換後のログオブジェクトを返すか、
レコードを破棄するために `null`/`undefined` を返します
（`logger.types.ts` の `ILogProcessor` インターフェース）。プロセッサーは登録順に実行され、
最初に `null`/`undefined` を返した時点で後続の処理が短絡（ショートサーキット）され、
ログは一切出力されません（`runProcessors`）。

## マスキング {#redaction}

マスキングには 2 つの有効な方法があり、用途に応じて選択できます。

- **`redact` オプション（単純なパスのマスキングに推奨）。** モジュールオプションで
  設定する Pino 独自のマスキング機能であり、ホットパス上の Pino シリアライズ処理内で
  実行されます。Pino 向けに最適化されており、`*` ワイルドカードやブラケット記法に
  対応しています。詳細は以下をご覧ください。
- **プロセッサー（任意の変換／破棄ロジック向け）。** 条件付きマスキング、
  複数フィールドをまたぐロジック、計算値、またはログの破棄が必要な場合は、
  `ILogProcessor` パイプラインを使用します。同梱の `RedactionProcessor`（下記）は、
  そのシンプルな実装例です。

### `redact`（Pino ネイティブ） {#redact-pino-native}

`redact` モジュールオプションを設定します。`LoggerService` はルートロガーを
構築する際に、この設定をそのまま Pino に渡します（`LoggerService.initialize` 内の `redact`）。

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

これは Pino 独自のマスキング機能であるため、以下の特徴があります。

- `*` ワイルドカードやブラケット記法（`headers["x-api-key"]`）を含む
  **Pino のパス構文**を使用します。
- 一致した値はデフォルトで `[Redacted]` に置換されます。Pino ではオブジェクト形式
  （`{ paths, censor, remove }`）を使うことで、任意の値への置換やキー自体の削除にも
  対応しています。
- チルドロガーを含むすべてのログ行に対して、実際のホットパス上にある
  Pino のシリアライズ処理内で実行されます。

このリストは、`ConfigService` の `logger.redact` キーを通じて指定することもでき、
`LoggerService` が起動時に読み取ります（`LoggerService.getConfiguration` 内）。
**リストはアプリケーションごとに設定してください** — どの情報を機密扱いとするかは
プロジェクト固有であるため、Titan はデフォルトでは何もマスキングしません
（`LoggerService.initialize` 内の `redact: config.redact || []`）。

> **マスキングは多層防御（ディフェンス・イン・デプス）であり、一次的な制御手段ではありません。**
> 誤って混入したフィールドを捕捉するための仕組みであり、シークレットをログに出力してよい
> 免罪符ではありません。そもそも認証情報などをログ呼び出しに渡さないようにしてください。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` はエクスポートされており、`ILogProcessor` を実装しています。
コンストラクターはオプションオブジェクトではなく、ドット区切りパスの `string[]` を
**位置引数**として受け取り、`process()` が各パスを辿って一致した末端の値を
文字列リテラル `'[REDACTED]'` に置換します。パスは文字通りのドット区切りセグメントのみに
対応しており、このクラスでは **`*` ワイルドカードはサポートされていません**
（ソース：`logger.module.ts` の `RedactionProcessor`）。

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

`forRoot({ processors })` 経由で登録すると、ログのマスキングが**実際に実行されます** —
他のプロセッサーと同様にホットパス上で動作します。単純なパスのマスキングには Pino の
`redact` オプション（Pino 向けに最適化されており、ワイルドカードやカスタムの置換文字に対応）を
優先して使用し、プロセッサーパイプラインの高度な機能（条件ロジック、破棄）が必要な場合に
プロセッサーを使用してください。

## その他のログ整形メカニズム {#other-shaping-mechanisms}

- すべてのログ行に静的なフィールドを**追加（エンリッチ）する**には、`base`
  （`forRoot({ base: { region, version } })`）または `setContext(...)` も使用できます。
  どちらも Pino のバインディングに組み込まれるため、フィールドが定数である場合は
  プロセッサーよりも記述が少なくて済みます。
- **リクエスト単位のコンテキスト**（トレース ID、ユーザー ID など）を追加するには、
  **チルドロガー**をバインドします — [チルドロガー](./child-loggers.md)を参照してください。
  これがスコープ単位のフィールドを付与する慣用的な方法です。
- **ログレベルでフィルタリングする**には、レベルを設定します（`forRoot({ level })` または
  `setLevel`）。Pino はしきい値未満のレコードをシリアライズ前に破棄するため、
  単純にレベルで間引く場合は破棄用プロセッサーを使うよりも低コストです。

## 整形出力 {#pretty-output}

人間が読みやすい開発向け出力は Pino の責務であり、プロセッサーの責務ではありません。
モジュールでの整形出力（pino-pretty 経由）の扱いと、JSON 出力と整形出力の切り替え方法に
ついては、[ロギングの概要](./overview.md)を参照してください。

## アンチパターン {#anti-patterns}

- **レベル設定で済む場面で破棄用プロセッサーを使うこと。** ログレベル全体を抑制するには
  `level` を設定してください。Pino はシリアライズ前にしきい値未満のレコードを破棄するため、
  `null` を返すプロセッサーを実行するより低コストです。
- **`process()` 内で重い処理を行うこと。** このメソッドは（レベルフィルターを通過した）
  すべてのログ行で実行されます。処理は軽量に保ち、負荷の高い送信処理などはホットパス外で
  実行される[トランスポート](./transports.md)にオフロードしてください。
- **マスキングだけをプライバシー保護の手段にすること。** マスキングはあくまで多層防御です。
  最初からシークレットをログに出力しないようにしてください。
- **定数フィールドのためにプロセッサーを使うこと。** 静的な値は `base` や `setContext` に、
  スコープ単位の値はチルドロガーに設定すべきであり、グローバルな変換処理で扱うべきではありません。
