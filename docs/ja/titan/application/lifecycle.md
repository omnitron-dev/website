---
sidebar_position: 2
id: "ja/titan/application/lifecycle"
slug: "/ja/docs/titan/application/lifecycle"
title: "ライフサイクル"
description: "OnInit、OnStart、OnStop、OnDestroy — それぞれの発火タイミング、実行順序、および記述すべき処理について解説します。"
locale: "ja"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# ライフサイクル {#lifecycle}

コンテナ内のすべてのプロバイダーは、必要に応じてアプリケーションのライフサイクルに参加できます。型付きコントラクトを備えた 4 つのフックインターフェースが、依存関係の順序に従って呼び出されます。

## 4 つのフック {#the-four-hooks}

| インターフェース | メソッド      | 発火タイミング                                                   |
| ---------------- | ------------- | ---------------------------------------------------------------- |
| `OnInit`         | `onInit()`    | コンテナがプロバイダーを解決した後、`onStart` の前               |
| `OnStart`        | `onStart()`   | すべての `onInit` が完了し、アプリケーションが実行状態に入った後 |
| `OnStop`         | `onStop()`    | `app.stop()` の実行時（依存関係の**逆順**）                      |
| `OnDestroy`      | `onDestroy()` | 最終クリーンアップフェーズ（`onStop` の後）                      |

以下の図は、公開されている `ApplicationState` の遷移軸（`created → starting → started → stopping → stopped`、および `failed`）に対するフックの実行フェーズを示しています。`onInit` は `starting` への遷移中に実行されます（主に先行初期化フェーズ中 — 詳細は[ブートストラップ](./bootstrap.md)を参照してください）。

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

必要なフックのみを実装してください。フックを持たないプロバイダーでも問題ありません。通常どおり構築されて使用され、ライフサイクルコードは一切実行されません。

## 各フックの使い分け {#when-to-use-which}

- **`onInit`** — *コンストラクタのコンシューマー*が依存する状態を生成する処理。キャッシュのウォームアップ、スキーマの検証、デコーダーの事前コンパイルなどが該当します。自身に依存するサービスの `onInit` が完了する前に実行されます。
- **`onStart`** — 外部リソースを開く処理やバックグラウンド処理を開始する処理。データベース接続プール、Redis クライアント、スケジュール済みジョブの登録、ファイルウォッチャーなどが該当します。
- **`onStop`** — `onStart` で開いたリソースを閉じる処理。処理中のタスク（in-flight work）のドレインや、タイマーのキャンセルを行います。
- **`onDestroy`** — 最終的なクリーンアップ処理。バッファのフラッシュや、最終状態のディスクへの書き出しを行います。**ここで新しい処理を開始しないでください。**

## フックのシグネチャ {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

4 つのメソッドはすべて `async` にできます。フレームワークは各メソッドの完了を待機（await）します。シグネチャは `() => void | Promise<void>` です。

## デコレーターによるフックの指定 {#decorator-marked-hooks}

`OnInit` と `OnDestroy` に相当するデコレーターとして、`@PostConstruct` と `@PreDestroy` が用意されています。

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` は `OnInit.onInit()` と同等であり、`@PreDestroy` は `OnDestroy.onDestroy()` と同等です。`OnStart` と `OnStop` についてはインターフェース形式で実装してください。これらには対応するデコレーターがありませんが、これは意図的な設計です（開始と停止の境界は意味的に明確な区別があり、インターフェースによって実装の選択を明示させるためです）。

## 依存順序の保証 {#dependency-order-guarantees}

次のような依存関係があるとします。

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

この場合、ライフサイクルの実行順序は次のようになります。

| フェーズ    | 実行順序                                                                 |
| ----------- | ------------------------------------------------------------------------ |
| `onInit`    | `A`、次に `B` と `D` が並列実行、最後に `C`                              |
| `onStart`   | `onInit` と同じ                                                          |
| `onStop`    | `C`、次に `B` と `D` が並列実行、最後に `A`                              |
| `onDestroy` | 逆順、段階的な連携制御あり — 詳細は[シャットダウン](./shutdown.md)を参照 |

**保証事項:** コンストラクタが依存するすべてのプロバイダーの `onInit` が完了するまで、自身の `onInit` は呼び出されません。また、コンストラクタが依存するどのプロバイダーよりも先に、自身の `onStop` が呼び出されます。

## 失敗時のセマンティクス {#failure-semantics}

- **`onInit` または `onStart` での失敗** — 起動処理は中断されます。すでに `onStart` を完了したモジュールは逆順で `onStop` によりロールバックされ、コンテナは破棄されてアプリケーションは `Failed` 状態に遷移し、`start()` は元のエラーで reject されます（モジュールの失敗は、モジュール名と失敗したフェーズでラップされます）。
- **`onStop` での失敗** — シャットダウンは継続されます。失敗は該当プロバイダー名とともにログ出力され、次のプロバイダーの `onStop` が実行されます。1 つの `onStop` の失敗によって、他のプロバイダーが保持しているリソースが解放されないまま残るべきではありません。
- **`onDestroy` での失敗** — `onStop` と同じ動作です。いずれにせよ段階的なシャットダウンには厳格なタイムアウトが設定されています。詳細は[シャットダウン](./shutdown.md)を参照してください。

## アプリケーションレベルのライフサイクルフック {#application-level-lifecycle-hooks}

`IApplication` インターフェースでは、プロバイダーに紐づかないアドホックなフックを簡単に登録するためのメソッドも公開しています。

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

これらは、特定の単一モジュールに属さないアプリケーションレベルのセットアップ（例: サードパーティ製 SDK のバインドなど）に便利です。

## アンチパターン {#anti-patterns}

- **ライフサイクルフック内でのスリープループ** — `while (!this.ready) await sleep(100)` のようなコードを書いている場合、依存関係が逆転しています。準備完了状態を生成する対象をこのプロバイダーの依存関係として指定すれば、フレームワークが適切な順序で実行してくれます。
- **`onInit` 内でのプロバイダー間の状態参照** — `onInit` の実行中に別のプロバイダーの状態を読み取ることは未定義動作です。その別のプロバイダーが自身の `onInit` をまだ完了していない可能性があるためです。どうしてもプロバイダー間の状態を参照する必要がある場合は `onStart` を使用してください。
- **リトライ可能な状態での例外スロー** — エラーをスローすると起動処理が中断されます。起動時にデータベースが一時的に利用できない場合は、プロセスをクラッシュさせるのではなく、`onStart` 内でバックオフ付きのリトライ（`utils/backoff` の `computeBackoff` ヘルパーを使用）を行うようにしてください。
- **`onStop` の実装漏れ** — `onStart` で開いたリソースはすべて `onStop` で閉じる必要があります。ファイルディスクリプタ、ソケット、タイマーハンドルをフレームワークが代わりに解放することはできません。
