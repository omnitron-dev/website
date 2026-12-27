---
sidebar_position: 1
id: "ja/titan/logging/overview"
slug: "/ja/docs/titan/logging/overview"
title: "ロギング"
description: "子ロガー、トランスポート、プロセッサーを備えた Pino ベースの構造化ロギングです。"
locale: "ja"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# ロギング {#logging}

`LoggerModule` は、すべての Titan アプリケーションで自動的に読み込まれる 2 つのコアモジュールのうちの 1 つです（もう 1 つは `ConfigModule` です）。独自に提供する必要がある場合は、`disableCoreModules: true` を指定して無効化できます。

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

> **6 つのログレベル。** `ILogger` は Pino の全レベル（`trace`、`debug`、`info`、`warn`、`error`、`fatal`）を公開しています。`LogLevel` は `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'` です。

> **オブジェクト優先のシグネチャ。** Pino v9 に従い、構造化データを**先に**渡し、次にメッセージを渡します：`logger.info({ userId }, 'login')`。文字列のみの呼び出し（`logger.info('login')`）も動作します。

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

出力（pino フォーマットによる JSON）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 構造化ロガーを使う理由 {#why-a-structured-logger}

理由は 3 つあります：

1. **検索性。** ログの 1 行が名前付きフィールドを持つ JSON オブジェクトになります。`level=error service=users method=findById userId=u_42` はクエリ可能ですが、自由形式のテキスト文字列はクエリできません。
2. **コンテキストの伝播。** 子ロガーは親のコンテキストを継承します。リクエストスコープのロガーは、すべてのログにトレース ID、ユーザー ID、呼び出し ID を自動的にタグ付けします。
3. **パフォーマンス。** Pino は非同期であり、ホットパスでの JSON シリアライズを回避します。

## レベルの設定 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

子ロガーを通じてコンテキストごとにレベルを上書きできます（`child` は pino の `level` を含むオプションオブジェクトを受け付けます）。

## 出力形式（JSON、または開発時の整形出力） {#output-format-json-or-pretty-in-dev}

デフォルトでは、ロガーは 1 行につき 1 レコードの**構造化 JSON** を出力します。これはログシッパー（Loki、ELK、Datadog）が想定している形式です。本番環境ではこの設定を維持してください。

ローカル環境で人間が読みやすい出力を得るには、`prettyPrint`（またはエイリアスの `pretty`、あるいは ConfigService の `logger.prettyPrint` キー）を設定します。設定すると、ロガーは標準出力先として（宣言済みの依存関係である）[`pino-pretty`](https://github.com/pinojs/pino-pretty) を使用し、色付きで読みやすい行を出力します。pino-pretty は fd 1 に直接書き込みます：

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

`LoggerService` は、`prettyPrint === true` のとき、`pretty` エイリアスが true のとき、または環境が `development` かつどちらのフラグも明示的に `false` ではないときに整形出力を選択し、それ以外の場合は構造化 JSON のままにします（`packages/titan/src/modules/logger/logger.service.ts` の `LoggerService.initialize` 内の `prettyPrint` 分岐）。ログシッパーが各行を解析できるよう、本番環境ではオフ（JSON）にしておいてください。

ロガーの JSON は `pino-pretty` と互換性があるため、必要に応じて外部から JSON 出力を `pino-pretty` にパイプすることもできます（`node dist/main.js | npx pino-pretty`）。

## デコレーター {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## トレーシングとの統合 {#integration-with-tracing}

トレースコンテキストがアクティブな場合、同じ非同期スコープ内のすべてのログ行に `traceId` と `spanId` を含めることができます。`currentTrace()` を読み取る `ILogProcessor` を通じてこれを接続します：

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

ログアグリゲーター上で `traceId` を使ってサービス間のログを相関付けます。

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
