---
sidebar_position: 4
id: "ja/troubleshooting"
slug: "/ja/docs/troubleshooting"
title: "FAQ とトラブルシューティング"
description: "スタック全体でよくある質問とつまずきやすいポイント。"
locale: "ja"
canonicalId: "troubleshooting"
canonicalSha256: "e10f8617cef223ef"
---

# FAQ とトラブルシューティング {#faq-troubleshooting}

`E401`、パッケージバージョンの欠落、ロックファイルの整合性、または最小リリース経過時間エラーが発生した場合は、まず[レジストリ診断](./getting-started/package-registry.md#troubleshooting)からご確認ください。

最も頻繁に発生する質問とエラーをまとめています。モジュールごとのページにはそれぞれ「アンチパターン」セクションがありますが、このページではモジュール横断的な内容を取り上げています。

## よくある質問（FAQ） {#faq}

### なぜデコレーターを使うのですか？ {#why-decorators}

Titan は TypeScript のデコレーターからサービス、モジュール、およびインジェクションの宣言を読み取ります。公開されている設定では、`experimentalDecorators` と `emitDecoratorMetadata` を有効にし、ブートストラップ前に `reflect-metadata` をインポートしてください。明示的なトークンによって、実行時にインターフェースが識別されます。[クイックスタート](./getting-started/quickstart.md) · [依存性の注入](./titan/di/overview.md)

### なぜ独自の DI コンテナ（Nexus）を採用しているのですか？ {#why-a-custom-di-container-nexus}

Nexus は Titan 内部でプロバイダーを管理します。トークンが解決対象を識別し、プロバイダーがその構築方法を記述し、スコープがインスタンスの生存期間を制御します。たとえば、データベースプールはアプリケーションのライフタイム全体にわたって維持し、リクエストコンテキストは 1 回の呼び出しにのみ紐づけることができます。[プロバイダーの宣言](./titan/di/providers.md) · [スコープ](./titan/di/scopes.md)

### なぜ通信フォーマットに JSON ではなく MessagePack を採用しているのですか？ {#why-messagepack-over-json-for-the-wire}

Netron のバイナリプロトコルは MessagePack を使用しています。単純な数値、文字列、オブジェクト、または配列以外の値を扱う場合、通信の両端で拡張型について合意している必要があります。Titan は `Date`、`Map`、`BigInt` などの値に対するコーデックを登録しています。エンコード後のサイズは実際のメッセージ内容に依存します。[ワイヤー型と拡張コード](./titan/netron/serialization.md)

### なぜアプリごとのサイドカーではなく 1 つのデーモンなのですか？ {#why-one-daemon-not-per-app-sidecars}

各ノードは、登録されたアプリケーションに対して 1 つのコントロールプレーンを公開します。CLI と Console は Netron を使用してステータスの読み取りやライフサイクル操作のリクエストを行います。常駐実行（resident execution）では、オーナーがアプリケーションプロセスを保持し、ガーディアンがバックエンドを監視します。これにより、バックエンドを置き換えても実行中のアプリケーションを維持できます。[図解ノードアーキテクチャ](./omnitron/architecture.md) · [バックエンドの置き換え](./omnitron/backend-handoff.md)

### なぜモノレポ構成なのですか？ {#why-monorepo}

ワークスペースにより、メンテナーはサービスコントラクト、そのクライアント、およびテストをまとめて変更できます。別々のリポジトリにあるアプリケーションの場合は、共有型をパッケージとして公開できます。クライアントとサーバーを独立してデプロイする場合は、どちらの構成でも互換性計画が必要です。[ワークスペース構成](./foundations/monorepo.md)

### Titan は本番環境で利用可能ですか？ {#is-titan-production-ready}

アプリケーションが依存するパスを評価してください。代表的な負荷条件下で、起動、グレースフルシャットダウン、依存関係の障害、マイグレーション、およびリカバリを検証することをおすすめします。本番準備ガイドには確認項目の一覧があり、互換性ページにはサポートされているランタイムが記載されています。[本番環境への対応](./deployment/production-readiness.md) · [互換性](./reference/compatibility.md)

### なぜ X モジュールがないのですか？ {#why-isnt-there-x-module}

[モジュールマップ](./titan/modules/module-map.mdx)には、公開されている統合モジュールとその責務が一覧表示されています。アプリケーション固有の機能については、そのプロバイダー、依存関係、およびライフサイクルを Titan モジュールとして宣言してください。[モジュールの作成](./titan/modules-system/authoring-modules.md)

### Bun や Deno は使用できますか？ {#can-i-use-bun-or-deno}

Omnitron デーモンは Node.js 上で動作します。一部のライブラリパッケージでは、選択された API について Bun および Deno でのテストも行われています。アプリケーションがインポートするパッケージとランタイムの組み合わせを確認してください。[クロスランタイムカバレッジ](./testing/cross-runtime.md) · [互換性](./reference/compatibility.md)

### 価格とライセンスの仕組みはどうなっていますか？ {#how-does-pricing--licensing-work}

公開されている Omnitron リポジトリは MIT ライセンスのもとで提供されています。コードの使用および配布の条件はこのライセンスによって定められています。ホスティング、ドメイン、および有効化する外部サービスの費用は別途必要です。[ライセンス](https://github.com/omnitron-dev/omni/blob/v0.4.42/LICENSE)

### このスタックを使用すべきでないのはどのような場合ですか？ {#when-should-i-not-use-this-stack}

プロジェクトに必要なパッケージを選択してください。Lumen は通常の Web ホストへ静的サイトを公開できます。Xec は単一の自動化処理を独立して実行できます。ブラウザーは React なしで `netron-browser` を通じて Netron を呼び出すことができます。スーパーバイザーは、プロセスやインフラストラクチャのための永続的なコントロールプレーンが必要な場合に役立ちます。[Lumen のユースケース](./lumen/use-cases.md) · [プロジェクトスターター](./omnitron/projects.md#choose-a-project) · [互換性](./reference/compatibility.md)

## トラブルシューティング {#troubleshooting}

### "Cannot resolve token X" エラー {#cannot-resolve-token-x}

コンテナがトークン `X` に対するプロバイダーを見つけられませんでした。主な原因は以下のとおりです。

| 原因 | 対処法 |
| ----- | --- |
| モジュールがインポートされていない | 親モジュールの `imports: [...]` に追加してください |
| プロバイダーが不足している | `providers: [...]` に `{provide: TOKEN, useClass: ...}` を追加してください |
| 循環依存 | 依存パスを確認し、共有プロバイダーを切り出すか、明示的な境界を導入してください |
| 2つのバージョンの `@omnitron-dev/titan` がインストールされている | `pnpm why @omnitron-dev/titan` を実行してください（解決されたバージョンが1つだけ報告される必要があります） |
| モジュール参照の誤り（例：サービスが `Bar` にあるのにアプリ `Foo` をインポートしている） | `app.resolve(TOKEN)` でイントロスペクションを行い、宣言元を辿ってください |

### "Container class identity mismatch" エラー {#container-class-identity-mismatch}

Omnitron の module-worker モードでアプリを起動した際にこのエラーが表示されます。

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：アプリがデーモンとは異なるバージョンの `@omnitron-dev/titan` を固定しているか、**または**ワークスペース内に並列の `node_modules` が存在し、解決先が異なっています。

対処法：`pnpm dedupe` を実行してから `pnpm why @omnitron-dev/titan` を実行してください。解決されるバージョンが1つだけである必要があります。そうなっていない場合は、パッケージ間で peerDependency の範囲を揃えてください。

### アプリは起動するが、最初のリクエストがハングする {#app-boots-but-first-request-hangs}

重いサービスの初期化がまだ完了していない可能性が高いです。`afterCreate` で先行ロード（eager-load）を行ってください。

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

[ベストプラクティス / 重いサービスの先行ロード](./omnitron/best-practices.md#eager-loading-heavy-services)を参照してください。

### 開発環境でウォッチャーが絶えず発火する {#watcher-fires-constantly-in-dev}

まずウォッチャーの種類を特定してください。ブートストラップアプリケーションは esbuild のインポートグラフを使用し、コマンドベースのアプリケーションはファイルシステムウォッチャーを使用します。テストファイル、依存関係、生成出力ディレクトリ（`node_modules`、`dist`、`.turbo`、`coverage`、`.next` を含む）は、デフォルトでファイルシステムウォッチャーから除外されます。

追加の除外設定は glob 式ではなく**パスセグメント**で指定します。

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` は一致するセグメントではないため使用しないでください。ログで変更されたパスを確認し、ブートストラップアプリケーションの外部パッケージから生成された出力を監視するのではなく、冗長なウォッチャーを削除してください。[共有ワークスペースでの開発](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)を参照してください。

### ブートストラップ定義の読み込み時にソースワークスペースパッケージが失敗する {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

ソースをエクスポートするパッケージが TypeScript としてのみ存在する兄弟の `.js` モジュールをインポートしている場合、通常の Node 読み込みでは不十分です。定義リーダーは、アプリケーションバンドラーと同じポリシーでそのワークスペースグラフをコンパイルする必要があります。デコレーターやパラメータープロパティにもコンパイルが必要であり、単にインポート拡張子を変更しただけではそのコントラクトは解決されません。

`omnitron backend status` を実行して、アクティブなオーナーとバックエンドを確認してください。バックエンドのハンドオフでは、オーナーが読み込んだコードが保持されます。ワークロードを開始する前に、正確なオーナーランタイムに対して開発ソースパスを検証してください。オーナーの置き換えが必要な場合は、具体的な一時停止およびロールバック計画のもとで実施してください。バックエンドのソース監視が有効であると主張しながら、ソースディレクトリに JavaScript ファイルをコピーしたり、固定リリースで代用したりしないでください。

### "Daemon already running" エラー {#daemon-already-running}

`omnitron backend status` と `omnitron status` を実行して、サービスを提供しているバックエンド、そのオーナー、および実行中のアプリケーションを特定してください。再起動後はプロセス識別子だけでは所有権を確定できません。中断されたランタイム更新については、`omnitron runtime update status` で保存されたプランを確認してください。そのレシートにサポートされている復旧アクションが記載されています。[デーモンのライフサイクル](./omnitron/daemon.md) · [ランタイム更新](./omnitron/cli.md#local-runtime-updates)

### ハートビート / ディスカバリのフラッピング {#heartbeat--discovery-flapping}

損失を報告したレイヤーを特定してください。`omnitron node check` は登録済みノードへの接続をテストします。Titan Discovery を使用するアプリケーションは、自身のレジストリ内で独自のハートビートと TTL を維持します。しきい値を変更する前に、実際のハートビート間隔、レジストリのレイテンシ、および設定された TTL を比較してください。[Discovery の TTL チューニング](./titan/modules/discovery.mdx#ttl-tuning-guide)

### ビルドが "broken anchor" で失敗する {#build-fails-with-broken-anchor}

Lumen の Markdown リンクは、見出しから自動生成された見出しアンカー ID を使用します。見出しが `## Some long heading` であるにもかかわらず `#someAnchor` にリンクしている場合、正しいアンカーは `#some-long-heading` になります。

対処法：自動生成されたスラッグに合わせてください。ビルドを実行すると、解決されたパスが警告に表示されます。

### React コンポーネントが頻繁に再レンダリングされる {#react-component-re-renders-too-often}

まずブラウザーの Network パネルを使用して、React のレンダリングとネットワークリクエストを区別してください。Netron React はサービス、メソッド、およびシリアライズされた引数からキャッシュキーを導出します。同じ値を含む新しく割り当てられた配列であっても、同じクエリとして識別されます。

リクエストが繰り返される場合は、キー、コンポーネントの再マウント、`staleTime`、無効化（invalidation）、および再フェッチ（refetch）設定を確認してください。キーとリクエスト回数が安定している場合は、React プロファイラーを使用して、変更された state または親コンポーネントのレンダリングを特定してください。[クエリキャッシュと再フェッチオプション](./frontend/netron/caching.md#cache-key)

### サーバー変更後に TypeScript で "Type X is not assignable to type Y" エラーが発生する {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

呼び出し元の引数および戻り値の型を、新しいサービス宣言と比較してください。意図されたコントラクトに合わせてコンシューマーとそのテストを更新してください。クライアントとサーバーを別々にデプロイする場合は、新しい形状を必須にする前に互換性のある移行期間を導入してください。[サービスコントラクト](./titan/netron/services.md)

### ミドルウェアで "Maximum call stack exceeded" が発生する {#maximum-call-stack-exceeded-in-middleware}

再帰的なミドルウェアが原因です。通常は `next()` を呼び出したミドルウェアが同じミドルウェアに再入している状態です（ガードの忘れ、無限リトライなど）。

対処法：リトライ回数に上限を設け、1回の呼び出しにつき `next()` がちょうど1回だけ呼ばれるようにしてください。

### デプロイ後に Web アプリで ChunkLoadError が表示される {#webapp-shows-chunkloaderror-after-deploy}

ユーザーのブラウザーにキャッシュされた古い HTML が、前回のビルドから削除された JS チャンクを取得しようとしています。

対処法（両方を組み合わせてください）：
1. **リリースをまたいで以前のハッシュ付きチャンクをオンラインに保つ：** `omnitron --json fleet publish-assets`（または `carryPreviousBuildForward` / `publishLocalAssets`。詳細は[イミュータブルな静的アセットプール](./omnitron/releases.md#immutable-static-asset-pools)を参照）を使用して以前のビルドのアセットをホストのイミュータブルな静的アセットプールへ引き継ぎ、存在しないアセットに対しては SPA の HTML フォールバックではなく、`Cache-Control: no-store` を付与した実際の `404` を返してください。
2. **ブラウザー側でクリーンに復旧する：** Prism の `useUpdateMonitor` / `isChunkLoadError`（またはグローバルな `error` / `unhandledrejection` リスナー）を使用し、アクティブなバンドルが置き換わった際にセッションごとに1回だけページをリロードしてください。

### ホストの Ingress が `recoveryPending` で停止する、または世代競合が発生する {#host-ingress-recovery-pending}

中断された `omnitron infra ingress apply`、`remove`、または `takeover` によって永続的な公開ジャーナルが残っているか、またはご自身の `apply` が実行される前に別のオペレーターがホストの Ingress 世代を進めています。

- まず状態を確認してください：`omnitron --json infra ingress status`（`generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- クラッシュやリロード失敗後に `recoveryPending` が true になっている場合は、デプロイを再試行する前に `omnitron --json infra ingress recover` でジャーナルを明示的に調整してください。
- 世代競合が発生した場合は、ステータスを再取得し、新しい `expectedGeneration` で `infra ingress validate` を再実行したうえで、ご自身の `(project, stack, app)` オーナーマニフェストのみを適用してください。[ホスト所有のパブリック Ingress](./omnitron/infrastructure.md#host-owned-public-ingress)を参照してください。

### 中断後にバックエンドのアップグレードまたはローカルゲートウェイのリロードがブロックされる {#backend-upgrade-recovery}

- 候補バックエンドが証明書の公開後に失敗したか、`unconfirmed` 保留状態で終了した場合は、`omnitron backend installation --recovery` および `omnitron backend recover <checkpoint> --certified-candidate --check`（または `omnitron backend recover --current-state --check`）で復旧プランを確認し、一致するレビューダイジェスト（`--review <digest>`）のみを適用してください。[バックエンドハンドオフ](./omnitron/backend-handoff.md)を参照してください。
- ローカル Docker の再起動によってゲートウェイのアップストリーム配線が壊れた場合は、`omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` で検証およびリロードを行ってください。

### 開発環境起動時に Redis で "ECONNREFUSED" が発生する {#redis-econnrefused-on-dev-boot}

インフラストラクチャコンテナーが起動していません。以下のいずれかを実行してください。

- `omnitron up`（インフラを自動プロビジョニングします）
- `omnitron infra up`（インフラのみ起動します）
- `omnitron infra status`（エイリアス `ps`）で確認してください

### データベースマイグレーションがロックされている {#database-migration-locked}

ランナーがマイグレーションロックを取得できませんでした。すでに進行中のデプロイを確認し、同じデータベースのマイグレーション状態を確認してください。PostgreSQL では、`pg_locks` でアドバイザリロックの保持者を、`pg_stat_activity` でそのセッションを特定できます。セッションレベルのアドバイザリロックは、保持している接続が終了すると解放されます。`pg_advisory_unlock_all()` は呼び出したセッションにのみ影響します。

実行中のマイグレーションが完了するまで待つか、所有しているデプロイの復旧手順を使用してください。保持者が完了したら、再試行する前にマイグレーション履歴とチェックサムを検証してください。[Omnitron マイグレーション](./omnitron/migrations.md) · [PostgreSQL アドバイザリロック](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" エラー {#health-probe-times-out}

ヘルスエンドポイントの応答に `health.timeout`（デフォルト 5 秒）以上かかっています。

原因：
- プローブが実際の DB クエリを実行している — キャッシュされたヘルスサマリーを使用する必要があります。
- いずれかのインジケーターがハングしている — `omnitron health-check <app>` を実行してプローブごとの詳細レポートを取得し、遅延しているインジケーターを特定してください。

対処法：ヘルス結果を事前にキャッシュし、インジケーターごとのタイムアウトを設定してください。

### サインインしたばかりなのに "JWT expired" になる {#jwt-expired-but-i-just-signed-in}

検証側の時刻を発行サービスと照合し、トークンの有効期限および有効開始時刻クレームを、設定されたクロックズレ許容範囲と比較してください。トークンはアプリケーションの信頼できるツール内に保持してください。まずクロックのズレを修正し、そのうえでアクセストークンの有効期間とリフレッシュ処理を確認してください。[トークンの発行とローテーション](./auth/token-issuance.md)

### CLI コマンドが何も返さない {#cli-command-returns-nothing}

生の出力を確認するには `--json` を使用してください。ほとんどのコマンドは、表示する内容がない場合に出力を抑制します。

```bash
omnitron --json status
```

### プルリクエストの CI が無関係なテストで失敗する {#pull-request-fails-ci-on-unrelated-test}

テスト間で共有されている状態がないか確認してください。よくある原因は以下のとおりです。
- `vi.useFakeTimers()` が復元されていない — 次のテストへリークします。
- シングルトンモックの状態 — `beforeEach` で `vi.clearAllMocks()` を実行してください。
- ロールバックされないテストから残された DB 行。
- `tmp/` 外へのファイルシステム書き込み。

失敗しているテストを単独で実行してください：`vitest run path/to/file.test.ts -t 'test name'`。

## 次に参照すべきページ {#where-to-look-next}

上記の質問で解決しなかった場合は、以下をご参照ください。

| 症状 | ページ |
| ------- | ---- |
| モジュール固有の問題 | 各モジュールのページ →「アンチパターン」セクション |
| RPC / ワイヤ通信の問題 | [Netron トランスポート](./frontend/netron/transports.md) + [エラー](./frontend/netron/errors.md) |
| 認証の問題 | [認証と RBAC](./omnitron/auth-rbac.md) |
| デーモンが起動しない | [デーモン](./omnitron/daemon.md) |
| テストの問題 | [テスト](./testing/index.md) |
| 処理が遅い / CPU 使用率が高い | [可観測性](./omnitron/observability.md) |
| インフラ（Postgres / Redis） | [インフラストラクチャ](./omnitron/infrastructure.md) |
| コンポーネントの描画がおかしい | [Prism コンポーネント](./frontend/prism/components.md) |
| 修正に貢献したい | [コントリビュート](./community/contributing.md) |

## 関連項目 {#see-also}

- [比較](./comparison.md) — 「なぜこのスタックなのか」の背景
- [ベストプラクティス](./omnitron/best-practices.md) — 上記の問題のほとんどを未然に防ぐパターン
- [アーキテクチャ](./foundations/architecture.md) — レイヤーの構成方法
