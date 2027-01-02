---
sidebar_position: 4
id: "ja/troubleshooting"
slug: "/ja/docs/troubleshooting"
title: "FAQ とトラブルシューティング"
description: "スタック全体でよくある質問とつまずきやすいポイント。"
locale: "ja"
canonicalId: "troubleshooting"
canonicalSha256: "c2d91064f6c61db0"
---

# FAQ とトラブルシューティング {#faq-troubleshooting}

`E401`、パッケージバージョンの欠落、ロックファイルの整合性エラー、または最小リリース経過期間（minimum release age）エラーについては、まず [レジストリ診断](./getting-started/package-registry.md#troubleshooting) を参照してください。

最もよく寄せられる質問とエラーをまとめています。各モジュールのページにはそれぞれ「アンチパターン」セクションがありますが、このページでは複数モジュールにまたがる内容を取り上げています。

## FAQ {#faq}

### なぜデコレーターを使うのですか？ {#why-decorators}

Titan は TypeScript デコレーターからサービス、モジュール、およびインジェクションの宣言を読み取ります。公開されている構成では、`experimentalDecorators` と `emitDecoratorMetadata` を有効にし、ブートストラップ前に `reflect-metadata` をインポートしてください。実行時には明示的なトークンによってインターフェースを識別します。[クイックスタート](./getting-started/quickstart.md) · [依存性注入](./titan/di/overview.md)

### なぜ独自の DI コンテナ（Nexus）を使うのですか？ {#why-a-custom-di-container-nexus}

Nexus は Titan 内部のプロバイダーを管理します。トークンで解決対象を識別し、プロバイダーで構築方法を記述し、スコープでインスタンスの生存期間を制御します。たとえば、データベースプールはアプリケーションの生存期間中ずっと保持し、リクエストコンテキストは 1 回の呼び出しにのみ紐づけることができます。[プロバイダー宣言](./titan/di/providers.md) · [スコープ](./titan/di/scopes.md)

### なぜ通信（wire）に JSON ではなく MessagePack を使うのですか？ {#why-messagepack-over-json-for-the-wire}

Netron のバイナリプロトコルは MessagePack を使用しています。通常の数値、文字列、オブジェクト、配列以外の値が必要な場合、双方で拡張型（extension type）について合意している必要があります。Titan は `Date`、`Map`、`BigInt` などの値に対するコーデックを登録します。エンコード後のサイズは実際のメッセージ内容によって異なります。[Wire の型と拡張コード](./titan/netron/serialization.md)

### なぜアプリごとのサイドカーではなく 1 つのデーモンなのですか？ {#why-one-daemon-not-per-app-sidecars}

各ノードは、登録されたアプリケーションに対して 1 つのコントロールプレーンを公開します。CLI と Console は Netron を使用してステータスを読み取り、ライフサイクル操作をリクエストします。常駐実行（resident execution）では、オーナーがアプリケーションプロセスを保持し、ガーディアンがバックエンドを監視します。これにより、バックエンドを置き換えても実行中のアプリケーションを維持できます。[図解ノードアーキテクチャ](./omnitron/architecture.md) · [バックエンドの置き換え](./omnitron/backend-handoff.md)

### なぜモノレポなのですか？ {#why-monorepo}

ワークスペースを使うことで、メンテナーはサービスコントラクト、そのクライアント、およびテストをまとめて変更できます。別々のリポジトリにあるアプリケーションでは、共有する型をパッケージとして公開できます。どちらの構成であっても、クライアントとサーバーを独立してデプロイする場合は互換性計画が必要です。[ワークスペース構成](./foundations/monorepo.md)

### Titan は本番環境で利用できますか？ {#is-titan-production-ready}

アプリケーションが依存するパスを評価してください。代表的な負荷のもとで、起動、グレースフルシャットダウン、依存関係の障害、マイグレーション、および復旧をテストしてください。準備状況ガイドには確認項目の一覧があり、互換性ページにはサポートされているランタイムが記載されています。[本番環境への準備](./deployment/production-readiness.md) · [互換性](./reference/compatibility.md)

### なぜ X というモジュールがないのですか？ {#why-isnt-there-x-module}

[モジュールマップ](./titan/modules/module-map.mdx) には、公開されている連携機能とその責務が一覧表示されています。アプリケーション固有の機能については、そのプロバイダー、依存関係、およびライフサイクルを Titan モジュールとして宣言してください。[モジュールの作成](./titan/modules-system/authoring-modules.md)

### Bun や Deno は使えますか？ {#can-i-use-bun-or-deno}

Omnitron デーモンは Node.js 上で動作します。一部のライブラリパッケージでは、選択された API を Bun および Deno でもテストしています。アプリケーションがインポートするパッケージとランタイムの組み合わせを確認してください。[クロスランタイムカバレッジ](./testing/cross-runtime.md) · [互換性](./reference/compatibility.md)

### 価格設定とライセンスはどのようになっていますか？ {#how-does-pricing--licensing-work}

公開されている Omnitron リポジトリは MIT ライセンスで提供されています。コードの使用および配布に関する条件はそのライセンスによって付与されます。ホスティング、ドメイン、および有効にする外部サービスには別途費用がかかります。[ライセンス](https://github.com/omnitron-dev/omni/blob/v0.4.51/LICENSE)

### このスタックを使わない方がよいのはどのような場合ですか？ {#when-should-i-not-use-this-stack}

プロジェクトに必要なパッケージを選択してください。Lumen は静的サイトを通常の Web ホストに公開できます。Xec は単一の自動化処理を単独で実行できます。ブラウザーは React なしで `netron-browser` を通じて Netron を呼び出せます。スーパーバイザーは、プロセスやインフラストラクチャのための永続的なコントロールプレーンが必要な場合に適しています。[Lumen のユースケース](./lumen/use-cases.md) · [プロジェクトスターター](./omnitron/projects.md#choose-a-project) · [互換性](./reference/compatibility.md)

## トラブルシューティング {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

コンテナがトークン `X` のプロバイダーを見つけられませんでした。主な原因は以下のとおりです。

| 原因 | 対処法 |
| ---- | ------ |
| モジュールがインポートされていない | 親モジュールの `imports: [...]` に追加します |
| プロバイダーが不足している | `providers: [...]` に `{provide: TOKEN, useClass: ...}` を追加します |
| 循環依存 | 依存パスを確認し、共有プロバイダーを抽出するか明示的な境界を導入します |
| 2 つのバージョンの `@omnitron-dev/titan` がインストールされている | `pnpm why @omnitron-dev/titan` を実行します — 解決されたバージョンが 1 つだけ報告される必要があります |
| モジュール参照の誤り（例: サービスが `Bar` にあるのにアプリ `Foo` をインポートしている） | `app.resolve(TOKEN)` でイントロスペクションを行い、宣言をトレースします |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Omnitron の module-worker モードでアプリを起動すると、このエラーが表示されることがあります。

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因: アプリがデーモンとは異なる `@omnitron-dev/titan` バージョンを固定しているか、**あるいは**ワークスペース内に並行する `node_modules` があり解決結果が異なっています。

対処法: `pnpm dedupe` を実行してから `pnpm why @omnitron-dev/titan` を実行します — 解決されたバージョンが 1 つだけ返される必要があります。そうならない場合は、パッケージ間で peer-dependency の範囲を揃えてください。

### アプリは起動するが、最初のリクエストがハングする {#app-boots-but-first-request-hangs}

重いサービスがまだ初期化されていない可能性が高いです。`afterCreate` で先行ロード（Eager-load）してください。

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

詳細は [ベストプラクティス / 重いサービスの先行ロード](./omnitron/best-practices.md#eager-loading-heavy-services) を参照してください。

### 開発中にウォッチャーが絶えず発火する {#watcher-fires-constantly-in-dev}

まずウォッチャーの種類を特定してください。Bootstrap アプリケーションは esbuild のインポートグラフを使用し、コマンドベースのアプリケーションはファイルシステムウォッチャーを使用します。テストファイル、依存関係、および生成された出力ディレクトリ（`node_modules`、`dist`、`.turbo`、`coverage`、`.next` を含む）は、デフォルトでファイルシステムウォッチャーから無視されます。

追加の無視設定は、glob 式ではなく**パスセグメント**で指定します。

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` は使用しないでください。これは一致するセグメントになりません。ログで変更されたパスを確認し、bootstrap アプリケーションの外部パッケージから生成された出力を監視するのではなく、冗長なウォッチャーを削除してください。詳細は [共有ワークスペースでの開発](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps) を参照してください。

### bootstrap 定義の読み込み中にソースワークスペースパッケージが失敗する {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

ソースをエクスポートするパッケージが、TypeScript としてのみ存在する兄弟 `.js` モジュールをインポートする場合、通常の Node 読み込みだけでは不十分です。定義リーダーは、アプリケーションバンドラーと同じポリシーでそのワークスペースグラフをコンパイルする必要があります。デコレーターやパラメータープロパティにもコンパイルが必要であり、単にインポートの拡張子を変更するだけではこのコントラクトは解決されません。

バックエンドとあわせてアクティブなオーナーも `omnitron backend status` で確認してください。バックエンドのハンドオフでは、オーナーのロード済みコードが保持されます。ワークロードを開始する前に、正確なオーナーランタイムに対して開発ソースパスを検証し、オーナーの置き換えが必要な場合は具体的な一時停止およびロールバック計画のもとで実施してください。バックエンドのソース監視が有効であると主張しながら、ソースディレクトリに JavaScript ファイルをコピーしたり、固定リリースに差し替えたりしないでください。

### "Daemon already running" {#daemon-already-running}

`omnitron backend status` と `omnitron status` を実行して、サービスを提供しているバックエンド、そのオーナー、および実行中のアプリケーションを特定してください。再起動後はプロセス識別子だけでは所有権を確定できません。中断されたランタイム更新については、`omnitron runtime update status` で保存されたプランを確認してください。そのレシートにより、サポートされている復旧アクションが特定されます。[デーモンのライフサイクル](./omnitron/daemon.md) · [ランタイム更新](./omnitron/cli.md#local-runtime-updates)

### ハートビート / ディスカバリのフラッピング {#heartbeat--discovery-flapping}

ロストを報告したレイヤーを特定してください。`omnitron node check` は登録済みノードの接続をテストします。Titan Discovery を使用するアプリケーションは、自身のレジストリ内で独自のハートビートと TTL を維持します。しきい値を変更する前に、実際のハートビート間隔、レジストリレイテンシ、および設定された TTL を比較してください。[Discovery TTL チューニング](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor" でビルドが失敗する {#build-fails-with-broken-anchor}

Lumen の Markdown リンクは、見出しから生成される見出しアンカー ID を使用します。見出しが `## Some long heading` であるにもかかわらず `#someAnchor` にリンクしている場合、実際のアンカーは `#some-long-heading` になります。

対処法: 自動生成されるスラッグに合わせてください。ビルドを実行すると、解決されたパスが警告に表示されます。

### React コンポーネントの再レンダリングが頻繁すぎる {#react-component-re-renders-too-often}

まず、ブラウザーの Network パネルを使って React のレンダリングとネットワークリクエストを区別してください。Netron React はサービス、メソッド、およびシリアライズされた引数からキャッシュキーを導出します。同じ値を含む新しく割り当てられた配列であっても、同じクエリを識別できます。

リクエストが繰り返される場合は、キー、コンポーネントの再マウント、`staleTime`、無効化（invalidation）、および再フェッチ設定を確認してください。キーとリクエスト数が安定している場合は、React プロファイラーを使用して、変更されたステートまたは親のレンダリングを特定してください。[クエリキャッシュと再フェッチオプション](./frontend/netron/caching.md#cache-key)

### サーバー変更後の TypeScript エラー "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

呼び出し元の引数および戻り値の型を新しいサービス宣言と比較してください。意図したコントラクトに合わせてコンシューマーとそのテストを更新してください。クライアントとサーバーを別々にデプロイする場合は、新しい形式を必須にする前に互換性のある移行期間を設けてください。[サービスコントラクト](./titan/netron/services.md)

### ミドルウェアでの "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

再帰的なミドルウェアが原因です — 多くの場合、`next()` を呼び出すミドルウェアが同じミドルウェアに再入しています（ガードの忘れ、無限リトライなど）。

対処法: リトライ回数に上限を設け、1 回の呼び出しにつき `next()` が 1 回だけ呼ばれるようにしてください。

### デプロイ後に Webapp で ChunkLoadError が表示される {#webapp-shows-chunkloaderror-after-deploy}

ユーザーのブラウザーにキャッシュされた古い HTML が、前回のビルドから削除された JS チャンクを取得しようとしています。

対処法（両方を組み合わせてください）:
1. **リリース間で以前のハッシュ付きチャンクをオンラインに維持する:** `omnitron --json fleet publish-assets`（または `carryPreviousBuildForward` / `publishLocalAssets` — [不変静的アセットプール](./omnitron/releases.md#immutable-static-asset-pools)を参照）を介して、以前のビルドのアセットをホストの不変静的アセットプールに引き継ぎ、存在しないアセットに対しては SPA の HTML フォールバックではなく `Cache-Control: no-store` を付けた実際の `404` を返します。
2. **ブラウザー側でクリーンに復旧する:** Prism の `useUpdateMonitor` / `isChunkLoadError`（またはグローバルな `error`/`unhandledrejection` リスナー）を使用して、アクティブなバンドルが置き換えられたときにセッションあたり 1 回ページをリロードします。

### ホストのイングレスが `recoveryPending` または世代競合で停止している {#host-ingress-recovery-pending}

中断された `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover`、または `remove` によって永続的な公開ジャーナルが残っているか、あるいは自身の apply が実行される前に別のオペレーターがホストのイングレス世代を進めています。

- まず状態を確認します: `omnitron --json infra ingress status`（`generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- クラッシュやリロード失敗後に `recoveryPending` が true になっている場合は、デプロイを再試行する前に `omnitron --json infra ingress recover` で明示的にジャーナルを調停（reconcile）してください。
- 世代競合が発生した場合は、ステータスを再読み込みし、新しい `expectedGeneration` を使って `infra ingress validate` を再実行したうえで、ご自身の `(project, stack, app)` オーナーマニフェストのみを適用してください。[ホスト所有のパブリックイングレス](./omnitron/infrastructure.md#host-owned-public-ingress)を参照してください。

### 中断後にバックエンドのアップグレードまたはローカルゲートウェイのリロードがブロックされる {#backend-upgrade-recovery}

- 候補バックエンドが証明書の公開後に失敗したか、`unconfirmed` 保留状態で終了した場合は、`omnitron backend installation --recovery` および `omnitron backend recover <checkpoint> --certified-candidate --check`（または `omnitron backend recover --current-state --check`）で復旧プランを確認し、一致するレビューダイジェスト（`--review <digest>`）のみを適用してください。[バックエンドハンドオフ](./omnitron/backend-handoff.md)を参照してください。
- 変更のないチェックアウト上でローカル Docker の再起動によりゲートウェイのアップストリーム配線が破損した場合は、`omnitron stack revalidate <project> <stack> --checkout-restart` で復旧をプレビューし、一致するレビューダイジェスト（`--review <sha256>`）を適用してください。異なる 2 つのフル Git SHA 間で `lua/*.lua` の変更も同時に適用する場合は、`omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` でプレビューし、`--review <sha256>` を指定して適用してください。

### 開発環境起動時の Redis "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

インフラストラクチャコンテナが起動していません。次のいずれかを実行してください。

- `omnitron up`（インフラを自動プロビジョニングします）。
- `omnitron infra up`（インフラのみ起動します）。
- `omnitron infra status`（エイリアス `ps`）で確認します。

### データベースマイグレーションがロックされている {#database-migration-locked}

ランナーがマイグレーションロックを取得できませんでした。すでに進行中のデプロイを確認し、同じデータベースに対するマイグレーションステータスを調査してください。PostgreSQL では、`pg_locks` でアドバイザリロックの保持者を、`pg_stat_activity` でそのセッションを特定できます。セッションレベルのアドバイザリロックは、保持している接続が終了すると解放されます。`pg_advisory_unlock_all()` は、それを呼び出したセッションにのみ影響します。

アクティブなマイグレーションを完了させるか、所有しているデプロイの復旧手順を使用してください。保持者が終了したら、再試行する前にマイグレーション履歴とチェックサムを検証してください。[Omnitron マイグレーション](./omnitron/migrations.md) · [PostgreSQL アドバイザリロック](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

ヘルスエンドポイントの処理に `health.timeout`（デフォルト 5 秒）以上かかっています。

原因:
- プローブが実際の DB クエリを実行している — キャッシュされたヘルスサマリーを使用する必要があります。
- いずれかのインジケーターがハングしている — `omnitron health-check <app>` を実行してプローブごとの詳細レポートを取得し、遅いインジケーターを特定してください。

対処法: ヘルス結果を事前にキャッシュし、インジケーターごとにタイムアウトを設定してください。

### サインイン直後にもかかわらず "JWT expired" が発生する {#jwt-expired-but-i-just-signed-in}

発行サービスに対する検証側の時刻を確認し、トークンの有効期限（expiry）および有効開始（start-of-validity）クレームを設定されたスキュー許容量と比較してください。トークンはアプリケーションの信頼できるツール内に保持してください。まず時刻のずれ（clock drift）を修正してから、アクセストークンの有効期間とリフレッシュ処理を見直してください。[トークンの発行とローテーション](./auth/token-issuance.md)

### CLI コマンドが何も返さない {#cli-command-returns-nothing}

生の出力を確認するには `--json` を使用してください。ほとんどのコマンドは、表示する内容がない場合に出力を抑制します。

```bash
omnitron --json status
```

### 無関係なテストでプルリクエストの CI が失敗する {#pull-request-fails-ci-on-unrelated-test}

テスト間で共有されているステートがないか確認してください。よくある原因は以下のとおりです。
- `vi.useFakeTimers()` が復元されていない — 次のテストに漏れ出します。
- シングルトンのモックステート — `beforeEach` で `vi.clearAllMocks()` を呼び出してください。
- ロールバックしないテストから残った DB 行。
- `tmp/` 外部へのファイルシステム書き込み。

失敗しているテストを単独で実行してください: `vitest run path/to/file.test.ts -t 'test name'`。

## 次のステップ {#where-to-look-next}

上記の質問で解決しなかった場合は、以下を参照してください。

| 症状 | ページ |
| ---- | ------ |
| モジュール固有の問題 | 各モジュールのページ → 「アンチパターン」セクション |
| RPC / ワイヤの問題 | [Netron トランスポート](./frontend/netron/transports.md) + [エラー](./frontend/netron/errors.md) |
| 認証の問題 | [認証と RBAC](./omnitron/auth-rbac.md) |
| デーモンが起動しない | [デーモン](./omnitron/daemon.md) |
| テストの問題 | [テスト](./testing/index.md) |
| 動作が遅い / CPU 使用率が高い | [オブザーバビリティ](./omnitron/observability.md) |
| インフラストラクチャ（Postgres/Redis） | [インフラストラクチャ](./omnitron/infrastructure.md) |
| コンポーネントの描画がおかしい | [Prism コンポーネント](./frontend/prism/components.md) |
| 修正をコントリビュートしたい | [コントリビューション](./community/contributing.md) |

## 関連項目 {#see-also}

- [比較](./comparison.md) — 「なぜこのスタックなのか」の背景
- [ベストプラクティス](./omnitron/best-practices.md) — 上記の問題のほとんどを防ぐパターン
- [アーキテクチャ](./foundations/architecture.md) — 各レイヤーの構成方法
