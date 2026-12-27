---
sidebar_position: 2
id: "ja/titan/logging/transports"
slug: "/ja/docs/titan/logging/transports"
title: "ログトランスポート"
description: "ログレコードの出力先 — 非同期の stdout、追加の出力先ストリーム、および非同期の ITransport シンク。"
locale: "ja"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# ログトランスポート {#log-transports}

Titan のロガーは Pino を使用しています。すべてのログ行は stdout に出力されます（非同期、または追加のシンクがある場合は `multistream` 経由）。さらに、レコードを別の場所へファンアウトする方法が **2 つ** 用意されています。

- **`destinations`** — 生の Pino ストリームです。シリアライズされた JSON 行を `Buffer`/チャンクとして受け取り、Pino の `multistream` に直接接続されます。
- **`transports`** (`ITransport`) — **完全にシリアライズされた後にオブジェクトへパースし直された各レコード** を `write(log)` で受け取るオブジェクトです。Pino のホットパス **外** で配信され、try/catch によって **分離** されます。`flush()` は `LoggerService.flush()` によって待機されます。

どちらも機能します。このページでは、まず書き込みパス、次に `destinations`、続いて `transports`、最後に使い分けについて説明します。

## 実際の書き込みパス: 非同期 Pino ストリーム {#the-real-write-path-async-pino-streams}

モジュールが起動すると（`LoggerModule.forRoot(...)`）、`LoggerService` は次のいずれかの構成でルート Pino ロガーを構築します。

- **`destinations` なし、`transports` なし、JSON 出力** — Pino は **非同期 stdout 出力先**（`pino.destination({ dest: 1, sync: false })`）に書き込みます。ログ呼び出しが `write()` システムコールでイベントループをブロックすることはありません。ほぼすべての本番アプリケーションにおけるデフォルトです。
- **整形出力（Pretty）、追加シンクなし** — Pino は `pino-pretty` ストリームを介して直接 stdout に書き込みます（[出力フォーマット](./overview.md) を参照してください）。
- **`destinations` および／または `transports` が設定されている場合** — Pino は stdout ストリーム、**さらに** すべての `destinations` ストリーム、**さらに**（いずれかのトランスポートが登録されている場合）`ITransport` シンクを駆動する単一のファンアウトストリームをまとめた `multistream` を通じて書き込みます。ユーザー指定の各 `destinations` ストリームは非同期フォワーダーでラップされるため、低速なコンシューマーや完全に同期的なコンシューマーが Pino のホットパスや兄弟ストリームを停滞させることはありません。

ソース: `LoggerService.initialize`（`packages/titan/src/modules/logger/logger.service.ts`）内のストリーム選択分岐と、同じファイル内の `wrapAsyncStream` フォワーダー。

### `destinations` による追加ストリームへのファンアウト {#fanning-out-to-extra-streams-with-destinations}

`destinations` は、同じ JSON ログ行を stdout 以外の場所（ファイル、ソケット、第 2 のシンクなど）へ送信するための生ストリーム方式です。各エントリは生の `WritableStream` または `{ stream, level }` のいずれかで、Pino がフォーマットした JSON をチャンクとして受け取ります。

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

stdout ストリームは常に最初のストリームとして含まれ、指定したエントリはその横に並べて追加されます。ファイルを出力先とする場合は `pino.destination()` または `fs.createWriteStream()` を使用してください。このオプションは `ILoggerModuleOptions.destinations`（`logger.types.ts` 内の `ILoggerModuleOptions.destinations`）で型定義されています。

### 非同期 stdout とシャットダウン {#async-stdout-and-shutdown}

stdout が非同期出力先である場合、プロセスが強制終了されるとバッファ内の行が失われることがあります。正常終了時に可能な限りデータを回収するため、`LoggerService` は `beforeExit`、`SIGTERM`、および `SIGINT` に対してプロセス全体のフラッシュフックをインストールし、登録されているすべての非同期出力先に対して `flushSync()` を呼び出します（`LoggerService.installFlushOnExit`）。なお、`SIGKILL` では未フラッシュのデータが失われます — これに対するユーザー空間でのリカバリ手段はありません。

フラッシュフックは **プロセスごとに 1 回だけ** インストールされ、すべての `LoggerService` インスタンスの出力先を共有の `Set` で追跡するため、初期化が繰り返されても（テストやホットリロードなど）フラッシュがスキップされたり二重にフラッシュされたりすることはありません。

## `ITransport` インターフェース {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

必須なのは `name` と `write` のみで、`flush` は任意です。`dispose()` メソッド、`filter` フック、`bufferSize`/`flushEveryMs` オプションはありません。（定義: `logger.types.ts` 内の `ITransport` インターフェース。）

### `write()` の呼び出し方 {#how-write-is-driven}

登録されたトランスポートの `write()` は **すべてのログ行に対して呼び出され**、次の保証があります（`LoggerService.createTransportFanout`）。

- **完全にシリアライズされたレコードがオブジェクトへパースし直されて渡されます。** ファンアウトストリームは Pino の `multistream` 内に配置されているため、Pino が出力したそのままの JSON を受け取り、サービスがそれを `JSON.parse` してから `write(record)` を呼び出します。（何らかの理由で行が有効な JSON でない場合は、代わりに生の文字列が渡されます。）
- **プロセッサ後、レベルフィルタ後。** レコードは [プロセッサパイプライン](./processors.md) によって変換・破棄された後に届き、レベルフィルタを通過したログのみが対象となります。
- **ホットパス外での実行。** 配信は 1 マクロタスク（`setImmediate`）遅延されるため、低速または同期的な `transport.write` が Pino のホットパスをブロックすることはありません（`createTransportFanout` 内の `setImmediate`）。
- **エラー分離。** 各トランスポートは個別の try/catch 内で実行され、拒否（reject）された Promise も飲み込まれるため、例外をスローしたり拒否したりするトランスポートがロギング自体を壊したり兄弟トランスポートに影響を与えたりすることはありません（`createTransportFanout` 内のトランスポート単位の try/catch）。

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

`LoggerService.flush()` は、`flush()` を定義している登録済みトランスポートのすべてに対して `flush()` を待機（await）します（`LoggerService.flush`）。トランスポートがバッファリングしているデータをすべて排出するため、シャットダウン時に呼び出してください。

### 注意点: トランスポートは `forRoot` 時に設定する {#caveat-configure-transports-at-forroot}

トランスポートを駆動するファンアウトストリームは **初期化時に** 作成され、しかもその時点で少なくとも 1 つのトランスポートが登録されている場合にのみ作成されます — それを接続するのが multistream の分岐であるためです（`LoggerService.initialize` の multistream 分岐）。これにより次の制約が生じます。

- **確実な配信のために、`forRoot` 時に（またはコンストラクタ経由で）トランスポートを設定してください。** 書き込みのたびにライブの `this.transports` リストが参照されるため、初期化時に追加されたトランスポートはすべてレコードを受け取ります。
- **初期化後の `addTransport()`** は、**ロガーが少なくとも 1 つのトランスポートを伴って初期化されている場合にのみ** 有効になります（それによってファンアウトストリームが作成されており、参照されるライブリストに新しいトランスポートが含まれるためです）。ロガーが **0 個** のトランスポートで開始された場合、ファンアウトストリームは存在しないため、後から `addTransport()` を呼んでもトランスポートは収集されますが（また `flush()` は実行されますが）、その `write()` はレコードを受け取りません。迷った場合は、最初からトランスポートを登録しておいてください。

## 組み込みトランスポート {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

バンドルされている唯一のサンプル用トランスポートです。コンストラクタは **任意指定の** `ILogger` を受け取り（位置引数であり、オプションオブジェクトや `pretty`/`stderr`/`filter` オプションはありません）、`write(log)` は `logger?.info({ log }, 'Console transport log')` へ転送します。ロガーが渡されない場合は何もしません（no-op）。（ソース: `logger.module.ts` 内の `ConsoleTransport`。）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

これは本番用シンクというよりもリファレンス実装です — 通常の出力にはトランスポートはまったく必要ありません（stdout がデフォルトであり、追加の生ストリームには `destinations` で対応できます）。**`FileTransport` は存在せず**、組み込みのローテーション機能もありません。ローテーション対応の書き込みストリームを指定して `destinations` を使用するか、（本番環境で一般的な選択として）stdout に JSON を出力して OS レベルのシッパーにファイル出力とローテーションを任せてください。

## `destinations` と `transports`: どちらを使うべきか {#destinations-vs-transports-which-to-use}

どちらもレコードをファンアウトしますが、受け取るデータの形式と実行方法が異なります。

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 受け取るデータ | シリアライズ済みの生 JSON チャンク（`Buffer`） | パース済みのレコード **オブジェクト** |
| 接続方法 | Pino の `multistream` 分岐 | ファンアウトストリーム → `write(record)` |
| スケジューリング | Pino の multistream（ユーザーストリームは非同期ラップ） | 常に 1 マクロタスク遅延 |
| エラー処理 | `_write` がスローするとストリームエラーとして表面化 | トランスポート単位の try/catch で分離 |
| ライフサイクル | 終了時に `flushSync()`（非同期 stdout のみ） | `LoggerService.flush()` が `flush()` を待機 |
| 動的追加 | 不可（`forRoot` 時に設定） | 初期化時に 1 つ以上のトランスポートがある **場合のみ** `addTransport()` が動作 |
| 適した用途 | 高スループットの生バイトシンク（ファイル、ソケット） | パース済みオブジェクトとエラー分離を必要とする構造化シンク |

経験則として、ストリーム上に生の JSON バイト列が欲しい場合（ファイルローテーション、ソケット、OS シッパーなど）は **`destinations`** を選び、パース済みのレコードオブジェクトが欲しい場合、ホットパスや兄弟シンクから配信を分離したい場合、あるいは `flush()` ライフサイクルフックが必要な場合は **`transports`** を選んでください。

## アンチパターン {#anti-patterns}

- **初期化後に最初のトランスポートを追加すること。** `forRoot` 時点でトランスポートが 0 個の場合、ファンアウトストリームが存在しないため、後から `addTransport()` を呼んでも `write()` に配信されません。最初から少なくとも 1 つのトランスポートを登録してください。
- **`write()` 内で重い同期処理を行うこと。** 配信はホットパス外で行われますが、ブロックするトランスポートはそのマクロタスク上でイベントループを占有してしまいます。バッチ処理して非同期で送信してください（`flush()` を参照してください）。
- **`destinations` ストリームで同期的なファイル書き込みを行うこと。** イベントループをブロックします。非同期ストリームと OS レベルのログシッパーの組み合わせを優先してください。
- **構造化レコードをテキストとして書き込むこと。** `String(log)` を実行するシンクは構造化ロギングの意味を損ないます。JSON やオブジェクトのまま保持してください。
- **組み込みの `FileTransport` やローテーションに頼ること。** そのような機能はありません。ローテーション対応ストリームを用いた `destinations` を使用するか、stdout を外部へ送信してください。
