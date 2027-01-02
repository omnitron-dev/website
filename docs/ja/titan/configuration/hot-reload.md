---
sidebar_position: 4
id: "ja/titan/configuration/hot-reload"
slug: "/ja/docs/titan/configuration/hot-reload"
title: "設定のホットリロード"
description: "再起動せずに設定を変更する ― いつ使うべきか、どのように機能するか、そして注意点について解説します。"
locale: "ja"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "58dcceec6939f495"
---

# 設定のホットリロード {#configuration-hot-reload}

`ConfigWatcherService` はファイルソースの変更を監視します。変更を検知すると `ConfigService.reload()` をトリガーし、**すべて**のソースを再読み込みして（オプションでスキーマに対して再検証を行い）、`ConfigService.onChange()` で登録されたサブスクライバーに通知します。

このモデルは意図的にシンプルに設計されており、これを基盤に構築する前にその構造を把握しておくと役立ちます。

- サブスクリプションは `onChange(listener)` コールバックで行います。`ConfigService` のリロードは `onChange()` に通知を行いますが、アプリケーションバス上に `ApplicationEvent.ConfigChanged` を発行**しません**（`ApplicationEvent.ConfigChanged` は `app.configure()` / `app.setConfig()` によってのみ発行されます）。
- ウォッチャーは Node の `fs.watch` を使用しており、ポーリングやデバウンスのオプションは**ありません**。
- ファイルが変更されると設定**全体**が再読み込み・再検証され、イベントが **1 回**だけ発行されます。リーフキー単位の差分検出は行われません。

このページの残りのセクションでは、[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.48/packages/titan/src/modules/config) のソース参照とともに、これらの詳細について順に説明します。

## ホットリロードが適しているケース {#when-hot-reload-is-the-right-tool}

再起動サイクルを省くことができます。以下のような用途に便利です。

- **フィーチャーフラグ。** 再デプロイせずに機能のオン・オフを切り替えます。
- **レート制限のしきい値。** インシデント発生時に制限を厳しくしたり緩和したりします。
- **ログレベル。** 本番環境の不具合を調査するために `debug` へ引き上げます。
- **キャッシュの TTL。** キャッシュを無効化せずに有効期限を調整します。

以下のような用途には**適していません**。

- **データベース接続文字列。** 稼働中のコネクションプールは、処理中の呼び出しを中断せずに切り替えることができません。
- **サービス ID。** 稼働中に `users@1.0.0` などの名前を変更すると、接続中のすべてのクライアントでエラーが発生します。
- **スキーマ変更。** フレームワークは、起動からシャットダウンまでスキーマが安定していることを前提としています。

「適していないケース」に該当する場合は、プロセスを再起動してください。

## 有効化 {#enabling}

ファイル監視は**オプトイン**です。`watchForChanges` で有効にします。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略する（または `false` を設定する）と監視は無効になります。`onInit` において、`ConfigService` は `watchForChanges` が truthy であり、かつウォッチャーサービスが存在する場合にのみウォッチャーをアタッチします。ウォッチャーの変更ハンドラーが `reload()` を呼び出す仕組みになっています（ウォッチャーの接続処理は `ConfigService.onInit`、変更ハンドリングは `ConfigService.handleConfigChange` にあります）。監視対象となるのは `file` ソースのみです。`ConfigWatcherService` はソース一覧を `type === 'file'` でフィルタリングし、それ以外は無視します（`ConfigWatcherService.watch`）。

## 変更のサブスクライブ {#subscribing-to-changes}

`ConfigService.onChange()` でリスナーを登録します。リスナーは内部の `Set` に追加され、削除用のアンサブスクライブ関数が返されます（`ConfigService.onChange`）。メモリリークを防ぐため、`onDestroy` 内でこの関数を呼び出してください。`ConfigService` は `ApplicationEvent.ConfigChanged` を発行しないため、ファイルのリロードや `config.set()` による更新を購読する手段は `onChange()` になります。

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

リスナーは `IConfigChangeEvent` を受け取ります。

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## 発行されるイベントの内容 {#what-gets-emitted}

ファイルが変更されると完全な `reload()` がトリガーされ、`path: ''`、`source: 'reload'`、そして変更前後の設定オブジェクト全体を持つ `oldValue` / `newValue` を含むイベントが **1 回**発行されます。リーフキーごとの差分検出や個別イベントの発行は行われません（`ConfigService.reload`）。もう 1 つの発行経路はプログラムからの `config.set(path, value)` 呼び出しで、こちらはその `path` に対して `source: 'runtime'` とそのパスにおける変更前後の値を持つターゲットイベントを発行します（`ConfigService.set`）。

そのため、`onChange` ハンドラー内では `event.source`（または `event.path === ''`）で分岐し、ファイルリロードからのキー単位のペイロードに依存するのではなく、関心のある特定のキーを `ConfigService` から再読み込みするようにしてください。

## リロード時のバリデーション {#validation-on-reload}

`reload()` は、`validateOnStartup` が設定されており、かつスキーマが存在する場合にのみ再検証を実行します（`ConfigService` の `validateOnStartup`）。その場合、バリデーションに失敗したリロードは**拒否**されます。`reload()` は以前の設定を復元して例外をスローするため、実行中のアプリケーションは最後に正常と確認された値を保持し続けます（`ConfigService.reload` のバリデーション分岐）。リロードはウォッチャーの変更ハンドラー（`handleConfigChange`）からトリガーされ、ハンドラーは `try/catch` 内で `reload()` を `await` し、エラーを伝播させる代わりにログへ記録します（`ConfigService.handleConfigChange`）。

つまり、設定ファイルにタイプミスがあっても実行中のアプリケーションがクラッシュすることはありません。ログでエラーを確認してファイルを修正すれば、次の変更時に適用されます。

> 注: `validateOnStartup` が有効になって**いない**場合、リロードは無条件で新しい設定に切り替わります。不正なリロードを拒否したい場合は `validateOnStartup` を有効にしてください。

## 原子性（アトミシティ） {#atomicity}

`reload()` は*設定全体*を再読み込みしてマージし、バリデーションを実行したうえで、結果をアトミックに切り替えます。キーの半分だけが更新され、残りの半分が更新されていないといった中間状態は存在しません。切り替え完了後に、設定全体を対象とする単一の `onChange` イベントが発行されます。

## 監視の仕組み {#watch-mechanism}

ウォッチャーは各ファイルソースのパスを解決し、すでに監視中のパスを重複排除したうえで Node の `fs.watch` を開きます（`ConfigWatcherService.watch`）。`eventType` が `'change'` である `fs.watch` イベントに反応し、`ConfigService` へコールバックしてリロードを行います。ポーリング間隔やデバウンスのオプションはありません。変更イベントが直接リロードをトリガーするため、短時間に連続して書き込みが発生すると複数回のリロードが実行されることがあります。`unwatch()` はすべての `FSWatcher` を閉じ、追跡中のセットをクリアします（`ConfigWatcherService.unwatch`）。`ConfigService` は `onStop` と `onDestroy` の両方でこれを呼び出します。`fs.watch` の動作が不安定なファイルシステム（一部の NFS マウントなど）では、変更時に再起動するデプロイ方式や `remote` ソースの使用を検討してください。

## マルチポッド環境での考慮事項 {#multi-pod-considerations}

ホットリロードは、**ファイルが変更されたポッド上でのみ**設定を変更します。マルチポッド構成のデプロイでは、次のように対応してください。

- すべてのポッドへ設定をプッシュするツール（例: Kubernetes の ConfigMap とポッドの再起動）を使用するか、`remote` ソースと定期実行または Webhook トリガーによる明示的な `config.reload()` 呼び出しを組み合わせます。
- あるいは設定変更時にポッドを再起動します。ホットリロードの利点は失われますが、ポッド間の一貫性を確保できます。

なお、`remote` ソースタイプは `load()` / `reload()` のたびに 1 回フェッチを実行します（自動ポーリングは**行わず**、`ConfigWatcherService` は `file` 以外のソースを無視します）。

## アンチパターン {#anti-patterns}

- **`onChange` コールバックをトランザクションのように扱うこと。** ハンドラーが途中で失敗すると、状態が不整合になります。ハンドラーは冪等（べきとう）に実装してください。
- **リロードイベントのたびにプールを再起動すること。** ファイルリロードは、関心のあるキーが変更されていない場合でも設定全体のイベントを発行します。処理を実行する前に、読み取った値と現在の値を比較してください。
- **ホットパスで設定を読み込むミュータブルなシングルトン。** `onInit` 時に一度読み込み、`onChange` 内で更新するようにしてください。呼び出しのたびに読み込むと、ルックアップのコストがかかり続けます。
- **アンサブスクライブを忘れること。** `onChange` は破棄用の関数を返します。`onDestroy` 内で必ず呼び出してください。

→ [設定の概要](./overview.md) に戻る。
