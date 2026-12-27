---
sidebar_position: 4
id: "ja/titan/configuration/hot-reload"
slug: "/ja/docs/titan/configuration/hot-reload"
title: "設定のホットリロード"
description: "再起動せずに設定を変更する方法 — 使いどころ、設定手順、注意点。"
locale: "ja"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# 設定のホットリロード {#configuration-hot-reload}

`ConfigWatcherService` はファイルソースの変更を監視します。変更を検知すると `ConfigService.reload()` を呼び出し、**すべての**ソースを再読み込みして（オプションでスキーマに対する再検証も実行し）、`ConfigService.onChange()` で登録された購読者に通知します。

この仕組みは意図的にシンプルに設計されています。これを前提に実装する前に、以下の仕様を把握しておくと役立ちます。

- 購読は `onChange(listener)` コールバックで行います。アプリケーションバス上に `config:changed` イベントは**ありません**。
- ウォッチャーは Node の `fs.watch` を使用しており、ポーリングやデバウンスのオプションは**ありません**。
- ファイルが変更されると設定**全体**を再読み込み・再検証し、イベントを **1 つ**発火します。リーフキー単位の差分比較は行われません。

このページの残りの部分では、[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config) のソースコードを参照しながら、それぞれの詳細を解説します。

## ホットリロードが適している場面 {#when-hot-reload-is-the-right-tool}

再起動のサイクルを省くことができます。以下のような用途に便利です。

- **機能フラグ。** 再デプロイせずに機能を切り替えます。
- **レート制限のしきい値。** インシデント発生時に制限を厳しくしたり緩和したりします。
- **ログレベル。** 稼働中の問題を調査するために `debug` に引き上げます。
- **キャッシュ TTL。** キャッシュを無効化せずに有効期限を調整します。

一方で、以下のような用途には**適していません**。

- **データベース接続文字列。** 処理中の呼び出しを落とさずに、稼働中の接続プールを切り替えることはできません。
- **サービス識別子。** 稼働中に `users@1.0.0` の名前を変更すると、接続中のすべてのクライアントが壊れます。
- **スキーマ変更。** フレームワークは、起動からシャットダウンまでスキーマが安定していることを前提としています。

これらの「適していない」ケースでは、プロセスを再起動してください。

## 有効化 {#enabling}

ファイル監視は**オプトイン**です。`watchForChanges` で有効にします。

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略する（または `false` に設定する）と監視は無効になります。`onInit` において、`ConfigService` は `watchForChanges` が truthy かつウォッチャーサービスが存在する場合にのみウォッチャーをアタッチします。ウォッチャーの変更ハンドラーが `reload()` を呼び出します（ウォッチャーの接続処理は `ConfigService.initialize` と `ConfigService.handleConfigChange` にあります）。監視対象となるのは `file` ソースのみです — `ConfigWatcherService` はソース一覧を `type === 'file'` でフィルタリングし、それ以外は無視します（`ConfigWatcherService.watch`）。

## 変更の購読 {#subscribing-to-changes}

`ConfigService.onChange()` でリスナーを登録します。内部の `Set` にリスナーが追加され、リスナーを削除する購読解除関数が返されます（`ConfigService.onChange`）。メモリリークを防ぐため、`onDestroy` 内でこの解除関数を呼び出してください。アプリケーションバス上に `config:changed` イベントは**存在しない**ため、コールバックが唯一の購読手段です。

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

## 発火されるイベントの内容 {#what-gets-emitted}

ファイルが変更されると完全な `reload()` が実行され、`path: ''`、`source: 'reload'`、そして変更前と変更後の設定オブジェクト全体を `oldValue` / `newValue` に持つイベントが **1 つ**発火します。リーフキー単位で差分を比較して個別に発火することは**ありません**（`ConfigService.reload`）。もう 1 つの発火パスはプログラムからの `config.set(path, value)` であり、この場合は `source: 'runtime'` とともにその `path` を対象としたイベントが発火し、該当パスの変更前と変更後の値が渡されます（`ConfigService.set`）。

したがって、`onChange` ハンドラー内ではファイルリロード時のキー別ペイロードに頼るのではなく、`event.source`（または `event.path === ''`）で分岐し、必要な特定のキーを `ConfigService` から読み直してください。

## リロード時のバリデーション {#validation-on-reload}

`reload()` が再バリデーションを実行するのは、`validateOnStartup` が有効で、かつスキーマが設定されている場合のみです（`ConfigService` の `validateOnStartup`）。その場合、バリデーションに失敗したリロードは**拒否**されます — `reload()` は以前の設定を復元して例外をスローするため、稼働中のアプリケーションは最後に正常だった設定値を保持します（`ConfigService.reload` のバリデーション分岐）。リロードはウォッチャーの変更ハンドラー（`handleConfigChange`）から呼び出され、ハンドラーは `try/catch` 内で `reload()` を `await` し、エラーを伝播させるのではなくログに記録します（`ConfigService.handleConfigChange`）。

つまり、設定ファイルに入力ミスがあっても稼働中のアプリケーションがクラッシュすることはありません。ログでエラーを確認してファイルを修正すれば、次の変更時に新しい設定が適用されます。

> 注意: `validateOnStartup` が有効に**なっていない**場合、リロード時は無条件で新しい設定に切り替わります。不正なリロードを拒否したい場合は、`validateOnStartup` を有効にしてください。

## アトミック性 {#atomicity}

`reload()` は*設定全体*を再読み込みしてマージし、バリデーションを実行したうえで、その結果をアトミックに切り替えます。半分のキーだけ更新され、残りが未更新のままになるような中間状態は発生しません。切り替えが完了した後に、設定全体を対象とする単一の `onChange` イベントが発火します。

## 監視の仕組み {#watch-mechanism}

ウォッチャーは各ファイルソースのパスを解決し、すでに監視済みのパスを重複排除したうえで Node の `fs.watch` を開始します（`ConfigWatcherService.watch`）。`eventType` が `'change'` の `fs.watch` イベントに反応し、`ConfigService` にコールバックしてリロードを実行します。ポーリング間隔やデバウンスのオプションはありません。変更イベントが直接リロードをトリガーするため、短時間に連続して書き込みが発生すると複数回のリロードが実行されることがあります。`unwatch()` はすべての `FSWatcher` をクローズし、追跡対象のセットをクリアします（`ConfigWatcherService.unwatch`）。`ConfigService` は `onStop` と `onDestroy` の両方でこれを呼び出します。`fs.watch` の信頼性が低いファイルシステム（一部の NFS マウントなど）では、代わりに変更時再起動によるデプロイまたは `remote` ソースの使用を検討してください。

## マルチ Pod 環境での考慮事項 {#multi-pod-considerations}

ホットリロードは**ファイルが変更された Pod 上でのみ**設定を変更します。マルチ Pod デプロイでは、以下のように対応してください。

- すべての Pod に設定をプッシュするツールを使用する（例: K8s ConfigMap と Pod 再起動の組み合わせ、またはポーリングを行うリモートソース）。
- または設定変更時に Pod を再起動する — ホットリロードの利点は失われますが、Pod 間の一貫性を確保できます。

`remote` ソースタイプ（実験的機能）は、すべての Pod への反映が必要なケース向けに設計されており、中央サーバーをポーリングします。

## アンチパターン {#anti-patterns}

- **`onChange` コールバックをトランザクションのように扱う。** ハンドラーが途中で失敗すると、不整合な状態になります。ハンドラーは冪等に実装してください。
- **リロードイベントのたびにプールを再起動する。** ファイルリロードでは、関心のあるキーが変更されていなくても設定全体のイベントが発火します。処理を実行する前に、読み取った値と現在の値を比較してください。
- **ホットパス内で可変シングルトンが設定を読み取る。** `onInit` で一度読み取り、`onChange` 内で更新するようにしてください。呼び出しのたびに読み取ると、ルックアップのコストがかかり続けます。
- **購読解除を忘れる。** `onChange` は解除関数を返します。`onDestroy` 内で必ず呼び出してください。

→ [設定の概要](./overview.md)に戻る。
