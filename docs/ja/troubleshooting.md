---
sidebar_position: 4
id: "ja/troubleshooting"
slug: "/ja/docs/troubleshooting"
title: "FAQ とトラブルシューティング"
description: "スタック全体でよく寄せられる質問とつまずきやすいポイント。"
locale: "ja"
canonicalId: "troubleshooting"
canonicalSha256: "fcb1599f71089c66"
---

# FAQ とトラブルシューティング {#faq-troubleshooting}

`E401`、パッケージバージョンの欠落、ロックファイルの整合性、または最小リリース経過期間エラーについては、まず[レジストリ診断](./getting-started/package-registry.md#troubleshooting)を参照してください。

最も頻繁に発生する質問とエラーをまとめています。モジュールごとのページにはそれぞれ「アンチパターン」セクションがありますが、このページではスタック全体に共通する内容を扱います。

## よくある質問（FAQ） {#faq}

### なぜデコレータを使用するのですか？ {#why-decorators}

Titan は TypeScript のデコレータからサービス、モジュール、およびインジェクションの宣言を読み取ります。公開されている設定では、`experimentalDecorators` と `emitDecoratorMetadata` を有効にし、ブートストラップ前に `reflect-metadata` をインポートしてください。実行時には明示的なトークンによってインターフェースが識別されます。[クイックスタート](./getting-started/quickstart.md) · [依存性注入](./titan/di/overview.md)

### なぜカスタム DI コンテナ（Nexus）を採用しているのですか？ {#why-a-custom-di-container-nexus}

Nexus は Titan 内部のプロバイダーを管理します。トークンは解決対象を識別し、プロバイダーはその構築方法を定義し、スコープはインスタンスの生存期間を制御します。たとえば、データベースプールはアプリケーションのライフタイム全体にわたって生存させ、リクエストコンテキストは 1 回の呼び出しに紐づけることができます。[プロバイダー宣言](./titan/di/providers.md) · [スコープ](./titan/di/scopes.md)

### なぜ通信プロトコルに JSON ではなく MessagePack を使用するのですか？ {#why-messagepack-over-json-for-the-wire}

Netron のバイナリプロトコルでは MessagePack を使用します。単純な数値、文字列、オブジェクト、または配列以外の値を扱う場合、通信の両端で拡張型について合意している必要があります。Titan は `Date`、`Map`、`BigInt` などの値に対するコーデックを登録しています。エンコード後のサイズは実際のメッセージ内容によって異なります。[ワイヤ型と拡張コード](./titan/netron/serialization.md)

### なぜアプリごとのサイドカーではなく 1 つのデーモンなのですか？ {#why-one-daemon-not-per-app-sidecars}

各ノードは、登録されたアプリケーションに対して 1 つのコントロールプレーンを公開します。CLI および Console は Netron を使用してステータスの読み取りやライフサイクル操作のリクエストを行います。常駐実行では、owner がアプリケーションプロセスを保持し、guardian がバックエンドを監視します。これにより、バックエンドの置き換え時にも実行中のアプリケーションを維持できます。[図解ノードアーキテクチャ](./omnitron/architecture.md) · [バックエンドの置き換え](./omnitron/backend-handoff.md)

### なぜモノレポ構成なのですか？ {#why-monorepo}

ワークスペース構成により、メンテナーはサービスのコントラクト、そのクライアント、およびテストをまとめて変更できます。別々のリポジトリにあるアプリケーションの場合は、共有型をパッケージとして公開することもできます。いずれの構成であっても、クライアントとサーバーを独立してデプロイする場合は互換性計画が必要です。[ワークスペース構成](./foundations/monorepo.md)

### Titan は本番環境で利用できますか？ {#is-titan-production-ready}

アプリケーションが依存する実行パスを評価してください。代表的な負荷条件のもとで、起動、グレースフルシャットダウン、依存関係の障害、マイグレーション、および復旧を検証してください。準備状況ガイドには確認項目の一覧があり、互換性ページにはサポート対象のランタイムが記載されています。[本番運用の準備](./deployment/production-readiness.md) · [互換性](./reference/compatibility.md)

### 特定のモジュールがないのはなぜですか？ {#why-isnt-there-x-module}

[モジュールマップ](./titan/modules/module-map.mdx)には、公開されているインテグレーションとその責務が一覧表示されています。アプリケーション固有の機能については、そのプロバイダー、依存関係、およびライフサイクルを Titan モジュールとして宣言してください。[モジュールの作成](./titan/modules-system/authoring-modules.md)

### Bun や Deno は使用できますか？ {#can-i-use-bun-or-deno}

Omnitron デーモンは Node.js 上で動作します。一部のライブラリパッケージでは、選定された API について Bun および Deno でのテストも実施しています。アプリケーションがインポートするパッケージとランタイムの組み合わせを確認してください。[クロスランタイム対応範囲](./testing/cross-runtime.md) · [互換性](./reference/compatibility.md)

### 価格とライセンス体系はどうなっていますか？ {#how-does-pricing--licensing-work}

公開されている Omnitron リポジトリは MIT ライセンスのもとで提供されています。コードの使用および配布条件はこのライセンスに従います。ホスティング、ドメイン、および有効化する外部サービスにかかる費用は別途必要です。[ライセンス](https://github.com/omnitron-dev/omni/blob/v0.4.39/LICENSE)

### このスタックを使用すべきでないのはどのような場合ですか？ {#when-should-i-not-use-this-stack}

プロジェクトに必要なパッケージだけを選択してください。Lumen は通常の Web ホストへ静的サイトを公開できます。Xec は単一の自動化処理を独立して実行できます。ブラウザーは React を使わずに `netron-browser` を介して Netron を呼び出せます。スーパーバイザーは、プロセスやインフラストラクチャのための永続的なコントロールプレーンが必要な場合に適しています。[Lumen のユースケース](./lumen/use-cases.md) · [プロジェクトスターター](./omnitron/projects.md#choose-a-project) · [互換性](./reference/compatibility.md)

## トラブルシューティング {#troubleshooting}

### "Cannot resolve token X" エラー {#cannot-resolve-token-x}

コンテナがトークン `X` のプロバイダーを見つけられませんでした。主な原因は以下のとおりです。

| 原因 | 対処法 |
| ---- | ------ |
| モジュールがインポートされていない | 親モジュールの `imports: [...]` に追加します |
| プロバイダーが不足している | `providers: [...]` に `{provide: TOKEN, useClass: ...}` を追加します |
| 循環依存 | 依存関係パスを調査し、共有プロバイダーを切り出すか明示的な境界を導入します |
| `@omnitron-dev/titan` が 2 バージョンインストールされている | `pnpm why @omnitron-dev/titan` を実行します — 解決されるバージョンが 1 つだけ報告される必要があります |
| モジュール参照の誤り（例: サービスが `Bar` にあるのにアプリ `Foo` をインポートしている） | `app.resolve(TOKEN)` でイントロスペクションを行い、宣言元をたどります |

### "Container class identity mismatch" エラー {#container-class-identity-mismatch}

Omnitron の module-worker モードでアプリを起動するときにこのエラーが表示されます。

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因: アプリがデーモンとは異なる `@omnitron-dev/titan` バージョンを固定しているか、**あるいは**ワークスペース内に並列の `node_modules` が存在し、解決結果が異なっています。

対処法: `pnpm dedupe` を実行してから `pnpm why @omnitron-dev/titan` を確認してください。解決されるバージョンが 1 つだけになる必要があります。そうならない場合は、パッケージ間の peer-dependency の範囲を揃えてください。

### アプリは起動するが、最初のリクエストでハングする {#app-boots-but-first-request-hangs}

重いサービスがまだ初期化されていない可能性が高いです。`afterCreate` で先行ロード（eager-load）してください。

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

詳細は[ベストプラクティス / 重いサービスの先行ロード](./omnitron/best-practices.md#eager-loading-heavy-services)を参照してください。

### 開発中にウォッチャーが絶えず発火する {#watcher-fires-constantly-in-dev}

まずどのウォッチャーかを確認してください。Bootstrap アプリケーションは esbuild のインポートグラフを使用し、コマンドベースのアプリケーションはファイルシステムウォッチャーを使用します。テストファイル、依存関係、および生成された出力ディレクトリ（`node_modules`、`dist`、`.turbo`、`coverage`、`.next` など）は、デフォルトでファイルシステムウォッチャーの監視対象から除外されます。

追加の除外指定は glob 式ではなく**パスセグメント**で指定します。

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` のような指定はしないでください。一致するセグメントになりません。ログで変更されたパスを確認し、Bootstrap アプリケーションの外部パッケージから生成された出力を監視するのではなく、冗長なウォッチャーを削除してください。[共有ワークスペース開発](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)を参照してください。

### Bootstrap 定義の読み込み中にソースワークスペースパッケージが失敗する {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

ソースをエクスポートするパッケージが TypeScript としてのみ存在する兄弟の `.js` モジュールをインポートしている場合、通常の Node 読み込みでは不十分です。定義リーダーは、アプリケーションバンドラーと同じポリシーでそのワークスペースグラフをコンパイルする必要があります。デコレーターやパラメータープロパティにもコンパイルが必要であり、単にインポート拡張子を変更するだけではこの契約は解決されません。

`omnitron backend status` でアクティブなオーナーおよびバックエンドを確認してください。バックエンドのハンドオフでは、オーナーが読み込んでいるコードが保持されます。ワークロードを開始する前に、正確なオーナーランタイムに対して開発ソースパスを検証してください。オーナーの置き換えが必要な場合は、具体的な一時停止およびロールバック計画を用意した上で実施してください。バックエンドのソース監視が有効であると主張しながら、ソースディレクトリに JavaScript ファイルをコピーしたり、固定リリースに差し替えたりしないでください。

### "Daemon already running" エラー {#daemon-already-running}

`omnitron backend status` と `omnitron status` を実行して、提供中のバックエンド、そのオーナー、および実行中のアプリケーションを特定してください。再起動後は、プロセス識別子だけでは所有権を判断できません。中断されたランタイム更新については、`omnitron runtime update status` で保存されたプランを確認してください。そのレシートにサポートされている復旧アクションが記載されています。[デーモンライフサイクル](./omnitron/daemon.md) · [ランタイム更新](./omnitron/cli.md#local-runtime-updates)

### ハートビート / ディスカバリのフラッピング {#heartbeat--discovery-flapping}

消失を報告したレイヤーを特定してください。`omnitron node check` は登録済みノード接続をテストします。Titan Discovery を使用するアプリケーションは、独自のレジストリ内でハートビートと TTL を管理します。しきい値を変更する前に、実際のハートビート間隔、レジストリのレイテンシ、および設定された TTL を比較してください。[Discovery TTL チューニング](./titan/modules/discovery.mdx#ttl-tuning-guide)

### "broken anchor" でビルドが失敗する {#build-fails-with-broken-anchor}

Lumen の Markdown リンクでは、見出しから生成された見出しアンカー ID が使用されます。見出しが `## Some long heading` であるのに `#someAnchor` へリンクしている場合、正しいアンカーは `#some-long-heading` になります。

対処法: 自動生成されるスラッグに合わせてください。ビルドを実行すると、警告に解決されたパスが表示されます。

### React コンポーネントが頻繁に再レンダリングされる {#react-component-re-renders-too-often}

まずブラウザーの Network パネルを使って、React のレンダリングとネットワークリクエストを区別してください。Netron React はサービス、メソッド、およびシリアライズされた引数からキャッシュキーを導出します。同じ値を含む新しく割り当てられた配列であっても、同じクエリを識別できます。

リクエストが繰り返される場合は、キー、コンポーネントの再マウント、`staleTime`、無効化（invalidation）、および再フェッチ設定を確認してください。キーとリクエスト回数が安定している場合は、React プロファイラーを使用して、変更されたステートや親のレンダリングを特定してください。[クエリキャッシュと再フェッチオプション](./frontend/netron/caching.md#cache-key)

### サーバー変更後の TypeScript エラー "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

呼び出し元の引数および戻り値の型と、新しいサービス宣言を比較してください。意図されたコントラクトに合わせてコンシューマーとそのテストを更新してください。クライアントとサーバーを別々にデプロイする場合は、新しい形状を必須にする前に互換性のある移行期間を設けてください。[サービスコントラクト](./titan/netron/services.md)

### ミドルウェアでの "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

再帰的なミドルウェアが原因です。通常は `next()` を呼び出したミドルウェアが同じミドルウェアに再入しています（ガードの忘れや無限リトライなど）。

対処法: リトライ回数に上限を設け、1 回の呼び出しにつき `next()` がちょうど 1 回だけ呼ばれるようにしてください。

### デプロイ後に Web アプリで ChunkLoadError が表示される {#webapp-shows-chunkloaderror-after-deploy}

ユーザーのブラウザーにキャッシュされた古い HTML が、削除済みの JS チャンクを取得しようとしています。

対処法: アプリシェル（例: グローバルな `error` / `unhandledrejection` リスナーや React Error Boundary）で `ChunkLoadError` をキャッチし、セッションごとに 1 回ページをリロードして、ブラウザーが新しい HTML とチャンクマニフェストを取得できるようにしてください。

### 開発起動時の Redis "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

インフラストラクチャコンテナが起動していません。次のいずれかを実行してください。

- `omnitron up`（インフラを自動プロビジョニングします）。
- `omnitron infra up`（インフラのみ起動します）。
- `omnitron infra status`（エイリアス `ps`）で確認します。

### データベースマイグレーションがロックされている {#database-migration-locked}

ランナーがマイグレーションロックを取得できませんでした。すでに進行中のデプロイメントを確認し、同じデータベースに対するマイグレーションステータスを調査してください。PostgreSQL では、`pg_locks` でアドバイザリロックの保持者を特定でき、`pg_stat_activity` でそのセッションを特定できます。セッションレベルのアドバイザリロックは、保持している接続が終了すると解放されます。`pg_advisory_unlock_all()` は、それを呼び出したセッションにのみ影響します。

実行中のマイグレーションが完了するのを待つか、所有しているデプロイメントの復旧手順を使用してください。保持者が終了したら、再試行する前にマイグレーション履歴とチェックサムを確認してください。[Omnitron マイグレーション](./omnitron/migrations.md) · [PostgreSQL アドバイザリロック](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" エラー {#health-probe-times-out}

ヘルスエンドポイントが `health.timeout`（デフォルト 5 秒）よりも長くかかっています。

原因:
- プローブが実際の DB クエリを実行している — キャッシュされたヘルスサマリーを使用する必要があります。
- 1 つのインジケーターがハングしている — `omnitron health-check <app>` を実行してプローブごとの詳細レポートを取得し、遅いインジケーターを特定してください。

対処法: ヘルス結果を事前キャッシュし、インジケーターごとのタイムアウトを設定してください。

### サインインした直後なのに "JWT expired" になる {#jwt-expired-but-i-just-signed-in}

検証側の時刻を発行サービスと照合し、トークンの有効期限（expiry）および有効開始時刻（start-of-validity）のクレームを設定されたスキュー許容量と比較してください。トークンはアプリケーションの信頼できるツール内に保持してください。まず時刻のずれ（クロックドリフト）を修正し、その後アクセストークンの有効期間とリフレッシュ処理を見直してください。[トークンの発行とローテーション](./auth/token-issuance.md)

### CLI コマンドが何も返さない {#cli-command-returns-nothing}

生の出力を確認するには `--json` を使用してください。ほとんどのコマンドは、表示するものがなければ出力を抑制します。

```bash
omnitron --json status
```

### プルリクエストの CI が無関係なテストで失敗する {#pull-request-fails-ci-on-unrelated-test}

テスト間で共有されている状態がないか確認してください。よくある原因は以下のとおりです。
- `vi.useFakeTimers()` がリストアされていない — 次のテストに漏れ出します。
- シングルトンのモック状態 — `beforeEach` で `vi.clearAllMocks()` を呼び出してください。
- ロールバックされないテストから残された DB 行。
- `tmp/` 以外のファイルシステムへの書き込み。

失敗しているテストを単独で実行します: `vitest run path/to/file.test.ts -t 'test name'`。

## 次に参照すべきページ {#where-to-look-next}

上記の質問で解決しない場合は、以下を参照してください。

| 症状 | ページ |
| ---- | ------ |
| モジュール固有の問題 | 各モジュールのページ →「Anti-patterns」セクション |
| RPC / ワイヤの問題 | [Netron トランスポート](./frontend/netron/transports.md) + [エラー](./frontend/netron/errors.md) |
| 認証の問題 | [Auth & RBAC](./omnitron/auth-rbac.md) |
| デーモンが起動しない | [デーモン](./omnitron/daemon.md) |
| テストの問題 | [テスト](./testing/index.md) |
| 処理が遅い / CPU 使用率が高い | [可観測性](./omnitron/observability.md) |
| インフラストラクチャ（Postgres/Redis） | [インフラストラクチャ](./omnitron/infrastructure.md) |
| コンポーネントの描画がおかしい | [Prism コンポーネント](./frontend/prism/components.md) |
| 修正をコントリビュートしたい | [コントリビューション](./community/contributing.md) |

## 関連項目 {#see-also}

- [比較](./comparison.md) — 「なぜこのスタックなのか」の背景
- [ベストプラクティス](./omnitron/best-practices.md) — 上記の問題のほとんどを防ぐパターン
- [アーキテクチャ](./foundations/architecture.md) — 各レイヤーの構成方法
