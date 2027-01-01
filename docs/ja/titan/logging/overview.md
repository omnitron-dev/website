---
sidebar_position: 1
id: "ja/titan/logging/overview"
slug: "/ja/docs/titan/logging/overview"
title: "ロギング"
description: "子ロガー、トランスポート、プロセッサーを備えた pino ベースの構造化ロギングです。"
locale: "ja"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# ロギング {#logging}

`LoggerModule` は、すべての Titan アプリに自動的に読み込まれるコアサービスの 1 つです（`ConfigModule` および `NETRON_TOKEN` の `Netron` シングルトンと並びます）。独自のロガーを提供する必要がある場合は、`disableCoreModules: true` で無効化できます。

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## `ILogger` インターフェース {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **6 つのレベル。** `ILogger` は Pino の全レベル（`trace`、`debug`、`info`、`warn`、`error`、`fatal`）を公開しています。`LogLevel` は `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'` です。

> **オブジェクト優先のシグネチャ。** Pino v9 に準拠し、構造化データを**最初**に渡し、次にメッセージを渡します：`logger.info({ userId }, 'login')`。文字列のみの呼び出しも機能します：`logger.info('login')`。

## 最小限の使用方法 {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

出力（pino 形式の JSON）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 構造化ロガーを使用する理由 {#why-a-structured-logger}

理由は 3 つあります。

1. **検索性。** ログ行は名前付きフィールドを持つ JSON オブジェクトです。`level=error service=users method=findById userId=u_42` はクエリ可能ですが、自由形式のテキスト文字列はクエリできません。
2. **コンテキスト伝播。** 子ロガーは親ロガーのコンテキストを継承します。リクエストスコープのロガーは、すべてのログにトレース ID、ユーザー ID、コール ID を自動的にタグ付けします。
3. **パフォーマンス。** Pino は非同期で動作し、ホットパスでの JSON シリアライズを回避します。

## レベルの設定 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

子ロガーを通じてコンテキストごとのレベル上書きを行えます（`child` は、pino 上で `level` を含むオプションオブジェクトを受け取ります）。

## 出力形式（JSON、または開発環境での pretty 出力） {#output-format-json-or-pretty-in-dev}

デフォルトでは、ロガーは 1 行につき 1 レコードの**構造化 JSON** を出力します。これはログシッパー（Loki、ELK、Datadog）が期待する形式です。本番環境ではこの形式を維持してください。

ローカル環境で人間が読みやすい出力にするには、`prettyPrint`（または `pretty` エイリアス、あるいは `ConfigService` のキー `logger.prettyPrint`）を設定します。するとロガーは、宣言済み依存関係である [`pino-pretty`](https://github.com/pinojs/pino-pretty) を標準出力先として使用し、色付きで読みやすい行を出力します。pino-pretty はファイル記述子 1（fd 1）に直接書き込みます：

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService` は、**標準出力が TTY（`process.stdout.isTTY === true`）であり**、かつ `prettyPrint === true`、`pretty === true`、または `environment === 'development'`（いずれのフラグも `false` に設定されていない場合）のいずれかを満たす**場合のみ** pretty 出力を選択します（`prettyDecision()`）。標準出力が TTY で**ない**場合（パイプ、デーモン、TTY なしの Docker コンテナなど）、`LoggerService` は常に pretty 出力を拒否し、構造化 JSON を維持します（pretty 出力が明示的に要求されていた場合は、1 回限りの通知をログ出力します）。pretty 出力のタイムスタンプには UTC が使用されます（`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`）。ログシッパーが各行を解析できるよう、本番環境では pretty 出力をオフにしてください。

ロガーの JSON は `pino-pretty` と互換性があるため、必要に応じて外部から JSON 出力を `pino-pretty` にパイプすることもできます（`node dist/main.js | npx pino-pretty`）。

## デコレーター {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)` は、最初のプロパティアクセス時にコンテナへの逆参照を介して `LOGGER_SERVICE_TOKEN` を**遅延解決**し、`name || this.constructor.name` をバインドします。コンテナがインスタンスにアタッチされる*前*にコンストラクタ内でプロパティが読み取られた場合は、キャッシュされない null ロガーを返します（コンストラクタ実行後の後続の読み取りでは、実際の子ロガーが解決されてキャッシュされます）。

## トレーシングとの統合 {#integration-with-tracing}

トレースコンテキストがアクティブな場合、同じ非同期スコープ内のすべてのログ行に `traceId` と `spanId` を含めることができます。`currentTrace()` を読み取る `ILogProcessor` を使ってこれを連携させます：

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

ログアグリゲーターで `traceId` によりサービス間のログを相関させることができます。

## ヘルパー {#helpers}

- `createNullLogger()` — すべてのログを破棄する `ILogger` を返します。テストで役立ちます。
- `isLogger(value)` — 型ガードです。

## トークン {#tokens}

| トークン | 用途 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN` | デフォルトの `ILogger` |
| `LOGGER_SERVICE_TOKEN` | `LoggerService` ラッパー |
| `LOGGER_OPTIONS_TOKEN` | 解決済みオプションバンドル |
| `LOGGER_TRANSPORTS_TOKEN` | 登録済みトランスポート |
| `LOGGER_PROCESSORS_TOKEN` | 登録済みプロセッサー |

## 関連ドキュメント {#read-on}

- [トランスポート](./transports.md) — プラグイン可能な出力先。
- [プロセッサー](./processors.md) — 変換・フィルタリングパイプライン。
- [子ロガー](./child-loggers.md) — バインドされたコンテキスト。
