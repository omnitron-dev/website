---
sidebar_position: 1
id: "ja/titan/logging/overview"
slug: "/ja/docs/titan/logging/overview"
title: "ロギング"
description: "子ロガー、トランスポート、プロセッサーを備えた Pino ベースの構造化ロギングです。"
locale: "ja"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# ロギング {#logging}

`LoggerModule` は、すべての Titan アプリケーションで自動的に読み込まれるコアサービスの 1 つです（`ConfigModule` および `NETRON_TOKEN` の `Netron` シングルトンと並びます）。独自の実装を提供する必要がある場合は、`disableCoreModules: true` で無効化できます。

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

> **オブジェクト優先のシグネチャ。** Pino v9 に準拠し、構造化データを**最初**に、メッセージをその後に渡します（`logger.info({ userId }, 'login')`）。文字列のみの呼び出し（`logger.info('login')`）も動作します。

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

出力（Pino フォーマットの JSON）:

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 構造化ロガーを使う理由 {#why-a-structured-logger}

理由は 3 つあります。

1. **検索性。** ログ行は名前付きフィールドを持つ JSON オブジェクトです。`level=error service=users method=findById userId=u_42` のようにクエリできますが、自由形式のテキスト文字列ではそれができません。
2. **コンテキストの伝播。** 子ロガーは親のコンテキストを継承します。リクエストスコープのロガーは、すべてのログにトレース ID、ユーザー ID、コール ID を自動的に付与します。
3. **パフォーマンス。** Pino は非同期で動作し、ホットパスでの JSON シリアライズを回避します。

## ログレベルの設定 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

コンテキストごとのレベル上書きは子ロガーを通じて行います。`ILogger.child(bindings)` に単一のバインディングオブジェクトを渡し、返された子ロガーに対して `child.setLevel('debug')` を呼び出します。

## 出力形式（JSON、または開発時の整形出力） {#output-format-json-or-pretty-in-dev}

デフォルトでは、ロガーはログシッパー（Loki、ELK、Datadog など）が期待する形式である、1 行 1 レコードの**構造化 JSON** を出力します。本番環境ではこの設定のままにしてください。

ローカル開発で人が読みやすい出力にするには、`LoggerModule.forRoot(...)` で `prettyPrint: true` を設定します（または `ConfigService` の `logger.prettyPrint` / `logger.pretty` キーを設定します）。するとロガーは、宣言済み依存関係である [`pino-pretty`](https://github.com/pinojs/pino-pretty) を標準出力の出力先として使用し、色付きの読みやすい行を生成します。pino-pretty は fd 1 に直接書き込みます。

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

`LoggerService` は、**標準出力が TTY（`process.stdout.isTTY === true`）であり**、かつ `prettyPrint === true`、`pretty === true`、または `environment === 'development'`（いずれのフラグも `false` に設定されていない場合）の条件を満たす場合に**のみ**整形出力（`prettyDecision()`）を選択します。標準出力が TTY **ではない**場合（パイプ、デーモン、TTY のない Docker コンテナなど）、`LoggerService` は常に整形出力を拒否して構造化 JSON を維持します（整形出力が明示的に要求されていた場合は、1 回限りの通知をログに出力します）。整形出力のタイムスタンプには UTC（`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`）が使用されます。ログシッパーが各行を解析できるよう、本番環境では整形出力を無効にしておいてください。

ロガーの JSON は `pino-pretty` と互換性があるため、必要に応じて外部で JSON 出力を `pino-pretty` にパイプすることもできます（`node dist/main.js | npx pino-pretty`）。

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

`@Logger(name?)` は、初回のプロパティアクセス時にコンテナの逆参照を通じて `LOGGER_SERVICE_TOKEN` を**遅延解決**し、`name || this.constructor.name` をバインドします。コンテナがインスタンスにアタッチされる*前*にコンストラクター内でプロパティが読み取られた場合は、キャッシュされない Null ロガーを返します（コンストラクター実行後の後続の読み取りでは、実際の子ロガーが解決されてキャッシュされます）。

## トレーシングとの統合 {#integration-with-tracing}

トレースコンテキストがアクティブな場合、同じ非同期スコープ内のすべてのログ行に `traceId` と `spanId` を含めることができます。これは、`currentTrace()` を読み取る `ILogProcessor` を通じて組み込みます。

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

ログアグリゲーター上で `traceId` を使ってサービス間のログを相関させることができます。

## ヘルパー {#helpers}

- `createNullLogger()` — すべての出力を破棄する `ILogger` を返します。テストで便利です。
- `isLogger(value)` — 型ガードです。

## トークン {#tokens}

| トークン                       | 用途                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | デフォルトの `ILogger`               |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` ラッパー             |
| `LOGGER_OPTIONS_TOKEN`         | 解決済みオプションバンドル           |
| `LOGGER_TRANSPORTS_TOKEN`      | 登録済みトランスポート               |
| `LOGGER_PROCESSORS_TOKEN`      | 登録済みプロセッサー                 |

## 関連ドキュメント {#read-on}

- [トランスポート](./transports.md) — プラグイン可能な出力先。
- [プロセッサー](./processors.md) — 変換・フィルタリングパイプライン。
- [子ロガー](./child-loggers.md) — バインドされたコンテキスト。
