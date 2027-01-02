---
sidebar_position: 4
id: "ja/troubleshooting"
slug: "/ja/docs/troubleshooting"
title: "FAQ とトラブルシューティング"
description: "スタック全体におけるよくある質問とつまずきやすいポイント。"
locale: "ja"
canonicalId: "troubleshooting"
canonicalSha256: "ac0d472ed150c198"
---

# FAQ とトラブルシューティング {#faq-troubleshooting}

`E401`、パッケージバージョンの欠落、ロックファイルの整合性エラー、または最小リリース経過時間（minimum release age）エラーが発生した場合は、まず[レジストリ診断](./getting-started/package-registry.md#troubleshooting)からご確認ください。

最もよく寄せられる質問とエラーをまとめています。各モジュールのページにはそれぞれ「アンチパターン」セクションがありますが、このページでは複数の領域にまたがる横断的な項目を取り上げています。

## FAQ {#faq}

### なぜデコレータを使うのですか？ {#why-decorators}

Titan は TypeScript のデコレータからサービス、モジュール、およびインジェクションの宣言を読み取ります。公開されている構成では、`experimentalDecorators` と `emitDecoratorMetadata` を有効にし、ブートストラップ前に `reflect-metadata` をインポートしてください。実行時にインターフェースを識別するには、明示的なトークンを使用します。[クイックスタート](./getting-started/quickstart.md) · [依存性注入](./titan/di/overview.md)

### なぜ独自の DI コンテナ（Nexus）を採用しているのですか？ {#why-a-custom-di-container-nexus}

Nexus は Titan 内部のプロバイダーを管理します。トークンは解決対象を識別し、プロバイダーはインスタンスの構築方法を記述し、スコープはインスタンスの生存期間を制御します。たとえば、データベースプールはアプリケーションのライフタイム全体にわたって生存させ、リクエストコンテキストは 1 回の呼び出しのみに属させることができます。[プロバイダー宣言](./titan/di/providers.md) · [スコープ](./titan/di/scopes.md)

### なぜ通信プロトコルに JSON ではなく MessagePack を使うのですか？ {#why-messagepack-over-json-for-the-wire}

Netron のバイナリプロトコルは MessagePack を使用しています。通常の数値、文字列、オブジェクト、配列以外の値を扱う場合、通信の両端で拡張型について合意している必要があります。Titan は `Date`、`Map`、`BigInt` などの値に対するコーデックを登録します。エンコード後のサイズは実際のメッセージ内容によって異なります。[ワイヤ型と拡張コード](./titan/netron/serialization.md)

### なぜアプリごとのサイドカーではなく 1 つのデーモンなのですか？ {#why-one-daemon-not-per-app-sidecars}

各ノードは、登録されたアプリケーションに対して 1 つのコントロールプレーンを公開します。CLI と Console は Netron を使用してステータスを読み取り、ライフサイクル操作をリクエストします。常駐実行（resident execution）では、owner がアプリケーションプロセスを保持し、guardian がバックエンドを監視します。これにより、バックエンドの置き換え時にも実行中のアプリケーションを維持できます。[図解ノードアーキテクチャ](./omnitron/architecture.md) · [バックエンドの置き換え](./omnitron/backend-handoff.md)

### なぜモノレポを採用しているのですか？ {#why-monorepo}

ワークスペースにより、メンテナーはサービスコントラクト、そのクライアント、およびテストをまとめて変更できます。別々のリポジトリにあるアプリケーションでは、共有型をパッケージとして公開することも可能です。どちらの構成であっても、クライアントとサーバーを独立してデプロイする場合は互換性計画が必要です。[ワークスペース構成](./foundations/monorepo.md)

### Titan は本番環境で利用できますか？ {#is-titan-production-ready}

アプリケーションが依存するパスを評価してください。代表的な負荷条件下で、起動、グレースフルシャットダウン、依存関係の障害、マイグレーション、および復旧を十分にテストしてください。本番準備ガイドには確認項目の一覧が記載されており、互換性ページではサポートされているランタイムを確認できます。[本番環境への対応状況](./deployment/production-readiness.md) · [互換性](./reference/compatibility.md)

### なぜ ○○ モジュールがないのですか？ {#why-isnt-there-x-module}

[モジュールマップ](./titan/modules/module-map.mdx)に、公開されているインテグレーションとその責務が一覧でまとめられています。アプリケーション固有の機能が必要な場合は、そのプロバイダー、依存関係、およびライフサイクルを Titan モジュールとして宣言してください。[モジュールの作成](./titan/modules-system/authoring-modules.md)

### Bun や Deno は使用できますか？ {#can-i-use-bun-or-deno}

Omnitron デーモンは Node.js 上で動作します。一部のライブラリパッケージでは、厳選された API について Bun および Deno でのテストも行われています。アプリケーションがインポートするパッケージとランタイムの組み合わせをご確認ください。[クロスランタイム対応状況](./testing/cross-runtime.md) · [互換性](./reference/compatibility.md)

### 価格やライセンスの仕組みはどうなっていますか？ {#how-does-pricing--licensing-work}

公開されている Omnitron リポジトリは MIT ライセンスで提供されています。コードの使用および配布に関する条件はこのライセンスによって定められています。ホスティング、ドメイン、および有効化する外部サービスの費用は別途発生します。[ライセンス](https://github.com/omnitron-dev/omni/blob/v0.4.47/LICENSE)

### このスタックを使用すべきでないのはどのような場合ですか？ {#when-should-i-not-use-this-stack}

プロジェクトに必要なパッケージを選択してください。Lumen は一般的な Web ホストへ静的サイトを公開できます。Xec は単発の自動化処理を単独で実行できます。ブラウザは React を使用せずに `netron-browser` を介して Netron を呼び出せます。スーパーバイザは、プロセスやインフラストラクチャ向けの永続的なコントロールプレーンが必要な場合に適しています。[Lumen のユースケース](./lumen/use-cases.md) · [プロジェクトスターター](./omnitron/projects.md#choose-a-project) · [互換性](./reference/compatibility.md)

## トラブルシューティング {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

コンテナがトークン `X` のプロバイダーを見つけられませんでした。原因は以下のとおりです。

| 原因 | 対処法 |
| --- | --- |
| モジュールがインポートされていない | 親モジュールの `imports: [...]` に追加してください |
| プロバイダーが不足している | `providers: [...]` に `{provide: TOKEN, useClass: ...}` を追加してください |
| 循環依存 | 依存パスを確認し、共有プロバイダーを切り出すか明示的な境界を導入してください |
| `@omnitron-dev/titan` のバージョンが 2 つインストールされている | `pnpm why @omnitron-dev/titan` を実行してください（解決されたバージョンは 1 つだけ報告される必要があります） |
| モジュール参照の誤り（例: サービスが `Bar` にあるのにアプリ `Foo` をインポートしている） | `app.resolve(TOKEN)` を使ってイントロスペクションを行い、宣言元をたどってください |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Omnitron の module-worker モードでアプリを起動するときに、このエラーが表示されます。

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因: アプリがデーモンとは異なる `@omnitron-dev/titan` のバージョンを固定している、**または** ワークスペース内の並列な `node_modules` が異なるバージョンを解決しています。

対処法: `pnpm dedupe` を実行し、続いて `pnpm why @omnitron-dev/titan` を実行してください。解決されるバージョンが 1 つでなければなりません。そうなっていない場合は、パッケージ間で peer-dependency の範囲を揃えてください。

### アプリは起動するが、最初のリクエストがハングする {#app-boots-but-first-request-hangs}

重いサービスがまだ初期化されていない可能性が高いです。`afterCreate` で先行ロード（eager-load）してください。

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

[ベストプラクティス / 重いサービスの先行ロード](./omnitron/best-practices.md#eager-loading-heavy-services) を参照してください。

### 開発時にウォッチャーが絶えず発火する {#watcher-fires-constantly-in-dev}

まず、どのウォッチャーが動作しているかを特定してください。ブートストラップアプリケーションは esbuild のインポートグラフを使用し、コマンドベースのアプリケーションはファイルシステムウォッチャーを使用します。テストファイル、依存関係、生成出力ディレクトリ（`node_modules`、`dist`、`.turbo`、`coverage`、`.next` を含む）は、デフォルトでファイルシステムウォッチャーから無視されます。

追加の除外指定は glob 式ではなく **パスセグメント** です。

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` は使用しないでください。これは一致するセグメントではありません。ログで変更されたパスを確認し、ブートストラップアプリケーションの外部パッケージから生成された出力を監視するのではなく、冗長なウォッチャーを削除してください。[共有ワークスペース開発](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps) を参照してください。

### ブートストラップ定義の読み取り中にソースワークスペースパッケージが失敗する {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

ソースをエクスポートするパッケージが、TypeScript としてのみ存在する兄弟の `.js` モジュールをインポートしている場合、通常の Node 読み込みだけでは不十分です。定義リーダーは、アプリケーションバンドラーと同じポリシーでそのワークスペースグラフをコンパイルする必要があります。デコレーターやパラメータープロパティにもコンパイルが必要であり、単にインポート拡張子を変更するだけではそのコントラクトを満たせません。

`omnitron backend status` を実行して、バックエンドだけでなくアクティブなオーナーも確認してください。バックエンドのハンドオフでは、オーナーのロード済みコードが保持されます。ワークロードを開始する前に、正確なオーナーランタイムに対して開発ソースパスを検証してください。必要なオーナーの置き換えは、具体的な一時停止およびロールバック計画のもとで行ってください。バックエンドのソース監視が有効であると主張したまま、ソースディレクトリに JavaScript ファイルをコピーしたり、固定リリースに差し替えたりしないでください。

### "Daemon already running" {#daemon-already-running}

`omnitron backend status` と `omnitron status` を実行して、サービス提供中のバックエンド、そのオーナー、および実行中のアプリケーションを特定してください。再起動後は、プロセス識別子だけでは所有権を確定できません。中断されたランタイム更新については、`omnitron runtime update status` で保存済みプランを確認してください。そのレシートにサポートされている復旧アクションが示されます。[デーモンのライフサイクル](./omnitron/daemon.md) · [ランタイムの更新](./omnitron/cli.md#local-runtime-updates)

### ハートビート / ディスカバリのフラッピング {#heartbeat--discovery-flapping}

消失を報告したレイヤーを特定してください。`omnitron node check` は登録済みノードへの接続をテストします。Titan Discovery を使用するアプリケーションは、自身のレジストリ内で独自のハートビートと TTL を維持します。しきい値を変更する前に、実際のハートビート間隔、レジストリのレイテンシ、設定された TTL を比較してください。[Discovery TTL チューニング](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 「broken anchor」でビルドが失敗する {#build-fails-with-broken-anchor}

Lumen の Markdown リンクは、見出しから生成される見出しアンカー ID を使用します。見出しが `## Some long heading` なのに `#someAnchor` へリンクしている場合、実際のアンカーは `#some-long-heading` です。

対処法: 自動生成されるスラッグに合わせてください。ビルドを実行すると、解決されたパスが警告に表示されます。

### React コンポーネントの再レンダリングが多すぎる {#react-component-re-renders-too-often}

まず、ブラウザーの Network パネルを使って React のレンダーとネットワークリクエストを切り分けてください。Netron React は、サービス、メソッド、およびシリアライズされた引数からキャッシュキーを導出します。新しく割り当てられた配列であっても、同じ値を含んでいれば同じクエリとして識別されます。

リクエストが繰り返される場合は、キー、コンポーネントの再マウント、`staleTime`、無効化（invalidation）、および再フェッチ設定を確認してください。キーとリクエスト数が安定している場合は、React プロファイラーを使って変更された state や親レンダーを特定してください。[クエリキャッシュと再フェッチオプション](./frontend/netron/caching.md#cache-key)

### サーバー変更後に TypeScript で "Type X is not assignable to type Y" が発生する {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

呼び出し側の引数と戻り値の型を、新しいサービス宣言と比較してください。意図したコントラクトに合わせてコンシューマーとそのテストを更新してください。クライアントとサーバーを別々にデプロイする場合は、新しい形式を必須にする前に互換性のある移行期間を導入してください。[サービスコントラクト](./titan/netron/services.md)

### ミドルウェアで "Maximum call stack exceeded" が発生する {#maximum-call-stack-exceeded-in-middleware}

再帰的なミドルウェアが原因です。通常は `next()` を呼び出すミドルウェアが同じミドルウェアに再入しています（ガードの忘れや無限リトライなど）。

対処法: リトライ回数に上限を設け、1 回の呼び出しにつき `next()` が正確に 1 回だけ呼ばれるようにしてください。

### デプロイ後に Web アプリで ChunkLoadError が表示される {#webapp-shows-chunkloaderror-after-deploy}

ユーザーのブラウザーにキャッシュされた古い HTML が、前回のビルドから削除された JS チャンクを取得しようとしています。

対処法（両方を組み合わせてください）:
1. **リリース間で以前のハッシュ付きチャンクをオンラインに維持する:** `omnitron --json fleet publish-assets`（または `carryPreviousBuildForward` / `publishLocalAssets`。詳細は [イミュータブルな静的アセットプール](./omnitron/releases.md#immutable-static-asset-pools) を参照）を使用して、以前のビルドのアセットをホストのイミュータブルな静的アセットプールへ引き継ぎ、存在しないアセットに対しては SPA の HTML フォールバックではなく `Cache-Control: no-store` を付けた実際の `404` を返してください。
2. **ブラウザー側でクリーンに復旧する:** Prism の `useUpdateMonitor` / `isChunkLoadError`（またはグローバルな `error` / `unhandledrejection` リスナー）を使用して、アクティブなバンドルが置き換わった際にセッションごとに 1 回だけページをリロードしてください。

### ホストの Ingress が `recoveryPending` で停止する、または世代の競合が発生する {#host-ingress-recovery-pending}

中断された `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover`、または `remove` によって永続的な公開ジャーナルが残っているか、apply を実行する前に別のオペレーターがホストの Ingress 世代を進めています。

- まず状態を確認します: `omnitron --json infra ingress status`（`generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- クラッシュやリロード失敗後に `recoveryPending` が true の場合は、デプロイを再試行する前に `omnitron --json infra ingress recover` でジャーナルを明示的に調整してください。
- 世代の競合が発生した場合は、ステータスを再読み取りし、新しい `expectedGeneration` で `infra ingress validate` を再実行して、ご自身の `(project, stack, app)` オーナーマニフェストのみを適用してください。[ホスト所有のパブリック Ingress](./omnitron/infrastructure.md#host-owned-public-ingress) を参照してください。

### 中断後にバックエンドのアップグレードやローカルゲートウェイのリロードがブロックされる {#backend-upgrade-recovery}

- 候補バックエンドが証明書の公開後に失敗した場合や、`unconfirmed` 保留状態で終了した場合は、`omnitron backend installation --recovery` および `omnitron backend recover <checkpoint> --certified-candidate --check`（または `omnitron backend recover --current-state --check`）で復旧プランを確認し、一致するレビューダイジェスト（`--review <digest>`）のみを適用してください。[バックエンドのハンドオフ](./omnitron/backend-handoff.md) を参照してください。
- ローカルの Docker 再起動によってゲートウェイのアップストリーム配線が壊れた場合は、`omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` で検証およびリロードしてください。

### 開発時の起動で Redis が "ECONNREFUSED" になる {#redis-econnrefused-on-dev-boot}

インフラストラクチャコンテナが起動していません。次のいずれかを実行してください。

- `omnitron up`（インフラを自動プロビジョニングします）。
- `omnitron infra up`（インフラのみを起動します）。
- `omnitron infra status`（エイリアス `ps`）で確認してください。

### データベースマイグレーションがロックされている {#database-migration-locked}

ランナーがマイグレーションロックを取得できませんでした。すでに進行中のデプロイを確認し、同じデータベースに対するマイグレーション状況を確認してください。PostgreSQL では、`pg_locks` がアドバイザリロックの保持者を、`pg_stat_activity` がそのセッションを特定します。セッションレベルのアドバイザリロックは、保持している接続が終了すると解放されます。`pg_advisory_unlock_all()` は、それを呼び出したセッションにのみ影響します。

実行中のマイグレーションが完了するのを待つか、所有しているデプロイの復旧手順を使用してください。保持者が完了したら、再試行する前にマイグレーション履歴とチェックサムを検証してください。[Omnitron マイグレーション](./omnitron/migrations.md) · [PostgreSQL アドバイザリロック](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

ヘルスエンドポイントが `health.timeout`（デフォルト 5 秒）よりも長くかかっています。

原因:
- プローブが実際の DB クエリを実行している（キャッシュされたヘルスサマリーを使用すべきです）。
- 1 つのインジケーターがハングしている（`omnitron health-check <app>` を実行してプローブごとの詳細レポートを取得し、遅いインジケーターを特定してください）。

対処法: ヘルス結果を事前キャッシュし、インジケーターごとのタイムアウトを設定してください。

### サインインしたばかりなのに "JWT expired" と表示される {#jwt-expired-but-i-just-signed-in}

検証側の時刻を発行サービスと照合し、トークンの有効期限（expiry）および有効開始時刻（start-of-validity）クレームを設定されたスキュー許容値（skew tolerance）と比較してください。トークンはアプリケーションの信頼できるツール内に保持してください。まず時刻のずれ（clock drift）を修正し、その後にアクセストークンの有効期間とリフレッシュ処理を見直してください。[トークンの発行とローテーション](./auth/token-issuance.md)

### CLI コマンドが何も返さない {#cli-command-returns-nothing}

生の出力を見るには `--json` を使用してください。ほとんどのコマンドは、表示する内容がない場合に出力を抑制します。

```bash
omnitron --json status
```

### 無関係なテストでプルリクエストの CI が失敗する {#pull-request-fails-ci-on-unrelated-test}

テスト間で共有されている状態がないか確認してください。よくある原因は以下のとおりです。
- `vi.useFakeTimers()` がリストアされておらず、次のテストに漏れ出している。
- シングルトンのモック状態が残っている（`beforeEach` で `vi.clearAllMocks()` を実行してください）。
- ロールバックされないテストによって DB の行が残っている。
- `tmp/` 以外のファイルシステムへの書き込み。

失敗しているテストを単独で実行してください: `vitest run path/to/file.test.ts -t 'test name'`。

## 次に確認すべきドキュメント {#where-to-look-next}

上記の質問で解決しなかった場合は、以下を確認してください。

| 症状 | ページ |
| --- | --- |
| モジュール固有の問題 | 各モジュールのページ → 「アンチパターン」セクション |
| RPC / ワイヤの問題 | [Netron トランスポート](./frontend/netron/transports.md) + [エラー](./frontend/netron/errors.md) |
| 認証の問題 | [Auth & RBAC](./omnitron/auth-rbac.md) |
| デーモンが起動しない | [デーモン](./omnitron/daemon.md) |
| テストの問題 | [テスト](./testing/index.md) |
| 低速 / 高 CPU | [可観測性](./omnitron/observability.md) |
| インフラストラクチャ（Postgres/Redis） | [インフラストラクチャ](./omnitron/infrastructure.md) |
| コンポーネントの表示がおかしい | [Prism コンポーネント](./frontend/prism/components.md) |
| 修正に貢献したい | [コントリビュート](./community/contributing.md) |

## 関連項目 {#see-also}

- [比較](./comparison.md) — 「なぜこのスタックなのか」の背景
- [ベストプラクティス](./omnitron/best-practices.md) — 上記の問題のほとんどを防ぐパターン
- [アーキテクチャ](./foundations/architecture.md) — 各レイヤーの構成方法
