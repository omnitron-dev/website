---
sidebar_position: 2
id: "ja/titan/logging/transports"
slug: "/ja/docs/titan/logging/transports"
title: "ログトランスポート"
description: "ログレコードの出力先 — 非同期 stdout、追加の宛先ストリーム、および非同期の ITransport シンクについて解説します。"
locale: "ja"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# ログトランスポート {#log-transports}

Titan のロガーは Pino です。すべてのログ行は stdout に出力されます（非同期、または追加のシンクがある場合は `multistream` 経由）。さらに、レコードを別の場所へファンアウト（分配）する方法が **2 つ** あります。

- **`destinations`** — 生の Pino ストリームです。シリアライズされた JSON 行を `Buffer`/チャンクとして受け取り、Pino の `multistream` に直接接続されます。
- **`transports`** (`ITransport`) — **完全にシリアライズされた後にオブジェクトへパースし直されたレコード**を `write(log)` で受け取るオブジェクトです。Pino のホットパスから**切り離して**配信され、try/catch で**分離**されます。`flush()` は `LoggerService.flush()` によって await されます。

どちらも実用的です。このページでは、書き込みパス、`destinations`、`transports`、そして最後にどちらをいつ使うべきかを説明します。

## 実際の書き込みパス: 非同期 Pino ストリーム {#the-real-write-path-async-pino-streams}

モジュールが起動すると（`LoggerModule.forRoot(...)`）、`LoggerService` は次のいずれかの構成でルート Pino ロガーを構築します。

- **`destinations` なし、`transports` なし、JSON 出力** — Pino は**非同期 stdout 宛先**（`pino.destination({ dest: 1, sync: false })`）に書き込みます。ログ呼び出しによって `write()` システムコールでイベントループがブロックされることはありません。ほとんどすべての本番アプリケーションではこれがデフォルトです。
- **Pretty 出力、追加シンクなし** — Pino は `pino-pretty` ストリームを通じて直接 stdout に書き込みます（[出力フォーマット](./overview.md)を参照）。
- **`destinations` および／または `transports` が設定されている場合** — Pino は stdout ストリーム **加えて** すべての `destinations` ストリーム **加えて**（トランスポートが 1 つでも登録されている場合は）`ITransport` シンクを駆動する単一のファンアウトストリームに対して `multistream` 経由で書き込みます。ユーザーが指定した各 `destinations` ストリームは **`LogSinkGuard`**（`packages/titan/src/modules/logger/sink-guard.ts`）でラップされます。`LogSinkGuard` は `delivery?: 'sync' | 'async'` をサポートし、保留中のバッファデータ量を **1 MiB**（`MAX_PENDING_BYTES`）に制限し、**30 秒**の書き込み確認タイムアウトを適用し、ストリームエラーを分離することで、低速または失敗したシンクがラッパーを `Writable` のエラー状態に陥らせたり、兄弟ストリームを停止させたりしないようにします。

ソース: `LoggerService.initialize`（`packages/titan/src/modules/logger/logger.service.ts`）のストリーム選択分岐および `LogSinkGuard`（`packages/titan/src/modules/logger/sink-guard.ts`）。

### `destinations` による追加ストリームへのファンアウト {#fanning-out-to-extra-streams-with-destinations}

`destinations` は、同じ JSON ログ行を stdout 以外の場所（ファイル、ソケット、2 つ目のシンクなど）へ生ストリームとして送信する方法です。各エントリは生の `WritableStream` または `{ stream, level?, delivery?: 'sync' | 'async' }` のいずれかで、Pino がフォーマットした JSON をチャンクとして受け取ります。

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

実行時のシンクごとのバッファリング、ドロップ、およびエラーは、`loggerService.getSinkHealth(): LogSinkHealth[]` で確認できます。

stdout ストリームは常に最初のストリームとして含まれ、指定したエントリはそれと並列に追加されます。ファイル出力先には `pino.destination()` または `fs.createWriteStream()` を使用してください。このオプションは `ILoggerModuleOptions.destinations`（`logger.types.ts` の `ILoggerModuleOptions.destinations`）で型定義されています。

### 非同期 stdout とシャットダウン {#async-stdout-and-shutdown}

stdout が非同期宛先である場合、プロセスが強制終了されるとバッファリングされた行が失われる可能性があります。正常終了時に可能な限りデータを回収するため、`LoggerService` は `beforeExit`、`SIGTERM`、および `SIGINT` にプロセス全体のフラッシュフックを登録し、登録されたすべての非同期宛先に対して `flushSync()` を呼び出します（`LoggerService.installFlushOnExit`）。なお、`SIGKILL` ではフラッシュされていないデータは引き続き失われます（これに対するユーザー空間でのリカバリ方法はありません）。

このフラッシュフックは**プロセスごとに 1 回だけ**登録され、共有の `Set` で各 `LoggerService` インスタンスの宛先を追跡するため、繰り返し初期化されても（テストやホットリロードなど）フラッシュがスキップされたり二重フラッシュされたりすることはありません。

## `ITransport` インターフェース {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

必須なのは `name` と `write` のみで、`flush` はオプションです。`dispose()` メソッド、`filter` フック、`bufferSize`/`flushEveryMs` オプションはありません。（定義: `logger.types.ts` の `ITransport` インターフェース）

### `write()` の駆動方式 {#how-write-is-driven}

登録されたトランスポートの `write()` は、以下の保証のもとで**すべてのログ行に対して呼び出されます**（`LoggerService.createTransportFanout`）。

- **完全にシリアライズされ、オブジェクトへパースし直されたレコードを受け取ります。**
  ファンアウトストリームは Pino の `multistream` 内に配置されるため、Pino が出力するそのままのデータ（JSON）を受け取り、サービスが `write(record)` を呼び出す前に `JSON.parse` します。（何らかの理由で有効な JSON でない場合は、代わりに生の文字列が渡されます。）
- **プロセッサ処理後、レベルフィルタ後。** レコードは[プロセッサパイプライン](./processors.md)による変換・破棄が行われた後に到着し、レベルフィルタを通過したログのみが対象となります。
- **ホットパス外で実行。** 配信はマクロタスク（`setImmediate`）に遅延されるため、低速または同期的な `transport.write` であっても Pino のホットパスをブロックすることはありません（`createTransportFanout` 内の `setImmediate`）。
- **境界付けとエラー分離。** 各トランスポートは **5 秒**の確認タイムアウト付きの独立した try/catch 内で `deliverTransport()` を通じて実行されます（無制限にキューを肥大化させるのではなく、処理中／バックオフ期間中の書き込みはドロップします）。拒否された Promise はシンクヘルスに記録され、ロギングをクラッシュさせたり兄弟トランスポートに影響を与えたりすることはありません。

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` は、ガードされたすべての `destinations` を確認し、`flush()` を定義している登録済みトランスポートすべての `flush()` を await します（`LoggerService.flush`）。いずれかの宛先またはトランスポートに未確認バイト、ドロップされたバイト、または記録された配信エラーがある場合、**`flush()` は黙って成功するのではなく `AggregateError` をスローします**。シンクの各種カウンタは、いつでも `loggerService.getSinkHealth(): LogSinkHealth[]` で確認できます。

### 注意点: トランスポートは `forRoot` 時に設定する {#caveat-configure-transports-at-forroot}

トランスポートを駆動するファンアウトストリームは**初期化時に作成**され、その時点で少なくとも 1 つのトランスポートが登録されている場合にのみ生成されます（それを組み込むのが `LoggerService.initialize` の multistream 分岐であるためです）。その結果、次の点に注意が必要です。

- 確実に配信するには、**`forRoot` 時**（またはコンストラクタ経由）**にトランスポートを設定**してください。書き込みのたびに現在の `this.transports` リストが読み取られるため、初期化時に追加されたトランスポートはすべてレコードを受け取ります。
- **初期化後の `addTransport()`** は、**ロガーが少なくとも 1 つのトランスポート付きで初期化されていた場合にのみ**有効になります（それによってファンアウトストリームが作成されており、参照されるライブリストに新しいトランスポートが含まれるためです）。ロガーがトランスポート **0 個**で起動した場合、ファンアウトストリームが存在しないため、後から `addTransport()` を呼んでもトランスポートは登録リストに追加され（`flush()` は実行されます）、`write()` はレコードを受け取りません。迷った場合は、最初からトランスポートを登録してください。

## 組み込みトランスポート {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

同梱されている唯一のサンプル実装トランスポートです。コンストラクタは**オプション**の `ILogger` を受け取り（位置引数であり、オプションオブジェクトや `pretty`/`stderr`/`filter` オプションはありません）、`write(log)` は `logger?.info({ log }, 'Console transport log')` へ転送します。ロガーを渡さない場合は何もしません（no-op）。（ソース: `logger.module.ts` の `ConsoleTransport`）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

これは本番用シンクというよりもリファレンス実装であり、通常の出力にはトランスポート自体が不要です（デフォルトは stdout であり、追加の生ストリームは `destinations` で対応できます）。**`FileTransport` は存在せず**、組み込みのローテーション機能もありません。ローテーションする書き込みストリームと組み合わせて `destinations` を使用するか、（本番環境で一般的な選択肢として）stdout に JSON を出力して OS レベルのログシッパーにファイル出力とローテーションを任せてください。

## `destinations` と `transports`: どちらを使うべきか {#destinations-vs-transports-which-to-use}

どちらもレコードをファンアウトしますが、受け取るデータと実行方法が異なります。

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 受け取るデータ | シリアライズされた生の JSON チャンク（`Buffer`） | パース済みのレコード**オブジェクト** |
| 配線方法 | Pino の `multistream` 分岐 | ファンアウトストリーム → `write(record)` |
| スケジューリング | `LogSinkGuard` でラップされた Pino の multistream（`delivery?: 'sync' \| 'async'`、上限 1 MiB、ack タイムアウト 30 秒） | 遅延マクロタスク（ack タイムアウト 5 秒、処理中／バックオフ中のドロップあり） |
| エラー処理 | `LogSinkGuard` により分離（`Writable` のエラー状態にはならず、`getSinkHealth()` で追跡） | トランスポートごとの try/catch で分離（`getSinkHealth()` で追跡） |
| ライフサイクル | 終了時の `flushSync()`（非同期 stdout） + `LoggerService.flush()` による確認（ドロップ／エラー時は `AggregateError` をスロー） | `LoggerService.flush()` が `flush()` を await（ドロップ／エラー時は `AggregateError` をスロー） |
| 動的追加 | 不可（`forRoot` 時に設定） | `addTransport()` は初期化時に 1 つ以上のトランスポートがある場合**のみ**動作 |
| 適した用途 | 高スループットの生バイトシンク（ファイル、ソケット） | パース済みオブジェクトとエラー分離が必要な構造化シンク |

経験則として、ストリーム上に生の JSON バイト列が欲しい場合（ファイルローテーション、ソケット、OS シッパーなど）は **`destinations`** を選び、パース済みのレコードオブジェクトが欲しい場合、ホットパスや兄弟シンクから配信を分離したい場合、あるいは `flush()` ライフサイクルフックが必要な場合は **`transports`** を選んでください。

## アンチパターン {#anti-patterns}

- **初期化後に最初のトランスポートを追加すること。** `forRoot` 時点でトランスポートが 0 個の場合、ファンアウトストリームが存在しないため、後から `addTransport()` を呼んでも `write()` に配信されません。最初から少なくとも 1 つのトランスポートを登録してください。
- **`write()` 内で重い同期処理を行うこと。** 配信はホットパスから切り離されていますが、ブロッキングするトランスポートは依然としてそのマクロタスク上でイベントループを占有します。バッチ処理して非同期で送信してください（`flush()` を参照）。
- **`destinations` ストリームで同期ファイル書き込みを行うこと。** イベントループをブロックします。非同期ストリームと OS レベルのログシッパーの組み合わせを優先してください。
- **構造化レコードをテキストとして書き込むこと。** `String(log)` のような処理を行うシンクは構造化ロギングの意味を損ないます。JSON／オブジェクトのまま保持してください。
- **組み込みの `FileTransport` やローテーションに頼ろうとすること。** そのような機能は存在しません。ローテーション対応ストリームと組み合わせて `destinations` を使用するか、stdout を外部へ送信してください。
