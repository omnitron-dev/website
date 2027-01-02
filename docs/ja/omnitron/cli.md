---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、該当する運用ガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一バイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

お使いの環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を実行してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドでは、公開済みパッケージに含まれるものより新しいコントローラーが必要です。

## 稼働中ノードの確認 {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` の部分は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか | リモートリクエストであっても、CLI バージョンはコマンドを実行しているマシン側のものが表示されます。 |
| ノード全体が更新されたか | 各 backend、owner、guardian 行のパッケージと Git コミットを比較してください。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残る場合があります。 |
| 観測データは最新か | プロセス状態を解釈する前に、**Owner RPC**、観測データの経過時間（age）、および owner epoch を確認してください。 |
| 稼働中のアプリに PID がないのはなぜか | グループには複数のプロセスが含まれる場合があります。ターミナルの表示幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュ記号（`-`）は、その行に PID が提供されていないことを意味します。 |
| アプリはリクエストを処理できる状態か | ヘルス状態とリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンラインのプロセスであっても、依存関係の待機中である場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証跡が欠落しているものとして扱ってください。自動化の場合は、`omnitron --json remote status edge` を実行し、返却されるロールおよびアプリケーション世代（generation）を確認してください。

## 単一スタックの検査 {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドの整形のみを行います。入力した名前はブラウザ内に留まります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、その後同じプロセスに対する正常な観測を 2 回待機します。`reports` と `dev` はお使いのプロジェクトおよびスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測の合間に置き換え後のプロセスがオンラインになることがあるためです。CLI は各プロセスの世代（generation）、PID、再起動回数に加え、リリース、起動、インフラストラクチャの証跡を確認します。ID（identity）が変化した場合は、新たな 2 回の観測ペアが開始されます。タイムアウトしてもスタックには変更が加えられません。

前提条件が不足している場合は、起動を決定する前に[予定された変更を確認](#stack-management)してください。リモート転送の場合は、操作内容を[デプロイ記録](#trace-a-deployment)と比較してください。また、[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON 出力。スピナーや装飾を抑制します |
| `--version` | CLI バージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` に対応するコマンドは、標準出力に `{ "ok": true, "data": ... }` 形式の結果を 1 つ返します。エラーの場合は標準エラー出力に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。非対応のコマンドは**アクションの読み込みや実行を行う前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` を返します。操作を実行してから出力形式についてエラーを出すようなことはしません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも同様に適用されます。

JSON 対応と宣言されたコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` および `outcome: "unknown"` を報告します。このとき操作は完了している可能性があるため、再試行する前に状態を確認してください。有限実行のコマンドは終了前に出力を検証し、標準出力と標準エラー出力をすべてフラッシュするため、大規模なログエクスポートを別プロセスへパイプしても欠損なく完了します。JSON の結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視（watch）** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list`（エイリアス `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジーワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動することなく、プライベート SQLite にブートストラップ依存関係宣言を明示的にキャプチャします。このコマンドには admin 権限が必要で、制限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer 権限でも引き続き利用できます。アプリケーションまたは依存関係のリビルド後に更新（refresh）を実行し、`project topology` または `topology show` でソース／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補リリースの宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は前回のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックに宣言された `capacity` ポリシーを設定済み・準備完了済み・計画済みのレプリカ数と比較し、必要に応じて対象となる追加分をトポロジードラフトへステージングします。

`omnitron topology show <project> <stack>` は設定済み、望ましい（desired）、および観測された（observed）配置を読み取ります。`export` はポータブルな JSON を出力し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを承認します。承認しても実行可能な設定は変更されず、マイグレーションも実行されません。[トポロジーのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` で設定を選択し、`--daemon` でデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。`up` および `down` を直接実行するにはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置換 {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行（resident execution）に対応しているかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置換します。`backend abort <checkpoint>` は、引退（retirement）前に準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中のバックエンドへのプリエンプトを拒否します。起動選択の公開が中断された場合には、検証済みの後継を調整できます。公開バックエンド API が利用できない状態での中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` は制御権の付与、レシートの書き込み、またはバックエンドの起動を決して行いません。レビュー済みの復旧（`--review <sha256>`）を実行するには、明示的なモードが必要です。`--certified-source`（チェックポイントなし。復元された準備済みソースが ready 証明書を発行した後に `unconfirmed` 保留状態で終了した、マネージド macOS ユーザーインストール向け）、`--current-state`（チェックポイントなし）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` の両方が必要）のいずれかを指定します。検査によって誤って復旧が実行されるのを防ぐため、`--certified-candidate` なしで位置引数の `<checkpoint>` のみを渡して `--review` を指定すると拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みのリリースをアクティベーションなしで永続ストレージにコピーします。`omnitron backend installation [--recovery] --json` は、その起動選択、未完了のアクティベーション、および（`--recovery` 指定時は）復旧レコードを報告します。`omnitron backend select <sha256>` は、バックエンドおよび実行オーナーが停止している間に限り、インストール済みのリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これにより準備完了後に選択がコミットされ、ロールバックが保持されます。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは選択された CLI に追従しつつ、復旧用の独立した管理ブートストラップを保持します。以前の更新によってランチャーが古いリリースのままになっている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したりサービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションがある場合は拒否されます。通常のヘルプ呼び出しやバージョン呼び出しは、バックエンドアーティファクトの完全なアドミッションを繰り返すことなくプライベート選択を読み取ります。バックエンドの起動および移行では、引き続き封印されたランタイム全体の検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、インスタンスに対してその CLI を実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果には、現在および提案されたリリースと移行範囲が示されます。JSON 出力には、直接コールド A→C 置換がサポートされている場合の `directPairRestartProtocol: 1` と、オーナースイッチ前に新しい配信またはレシート確認を必要とするユーザーサービスコントローラー管理アプリ向けの `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）も含まれます。このチェックはアプリケーションがオンラインの間に実行できます。選択では、バックエンドとオーナーが停止した後に、インストールロックの下でチェックが再度実行されます。クラスターコーディネーションが無効化された独立監視下のワーカーは、両方のリリースで完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールでは、両方のレジストリを比較します。ワーカーのマイグレーションが変更されている場合は、別途データ移行が必要です。コールド選択チェックに成功しても、ライブオーナーとの互換性が証明されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン上で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時には、ジャーナルリビジョンを通じてそれらの所有済み試行のみをキャンセルできます。候補は引退前に凍結チェックポイントを引き続き検証します。レビューによって復旧証明書が発行されることはありません。不明な結果や新しいバックアップ試行がある場合、移行はブロックされます。スタンドアロンのアップグレードではそのコマンド内で新しいアドミッションが取得されます。個別の `--check` は検査であり、永続的な承認ではありません。フリートおよび local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` によってプライベートな移行プランが記録されます。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーおよびアプリケーションプロセスを保持したまま、そのプランを検証または適用・再開します。既存のバックエンドリリースは、更新されたガーディアン配下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックの下でそのプランを適用または再開します。ロールバック後は、`prepare <sealed-runtime> --from-plan <applied-plan>` によって同じ適用済み拡張が修正版候補にバインドされ、元のランタイムと正確なデータベース履歴がチェックされます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つの封印されたリリース間でのアップグレードまたはロールバックにその正確な適用済みプランが必要です。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を許可します。これにより、公開済みのプライベートレシート、元の封印されたリリース、実際のデータベース、および完全なマイグレーション履歴がチェックされます。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用することも、新しい拡張を承認することもありません。実際の選択には、引き続きバックエンドおよびオーナーの停止が必要です。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。これにより、ドレインまたは委任の前にオーナーの宣言済みライフサイクルコントラクトがチェックされます。互換性のないオーナーの場合は、計画的なオーナー移行が必要です。バックエンドが `execution.ownerCapabilities` を報告する場合、`backend status --json` にはそれが含まれます。

### 実行オーナーのクラッシュ後の復旧 {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが稼働したまま残ることがあります。新しいオーナーはそのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保持し、ノード固有のドレインおよびロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートな復旧プランが封印されます。クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫の PID を、非 Node プロセスも含めてカンマ区切りリストで指定してください。このプランには、プロセスのライフタイム、ホストブート、設定されたサービス、コントローラージャーナル、および異常終了オーナーレシートがバインドされます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、および保持されているプロセスグループが記録されます。このコマンドはプライベートなプラン／シールレコードのみを書き込みます。SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送信したりはしません。変更されたプランやレガシーの未封印プランには、新しい準備が必要です。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が停止していること、設定された両方のサービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが終了していること、および実行ソケットがカーネルから消滅していることが求められます。不明または不完全な観測、あるいは変更された設定、ジャーナル、ブートセッション、プランがある場合、復旧は拒否されます。古いオーナーソケットであることが証明されたもののみ削除できます。元の異常終了レシートはアーカイブされ、クリーンシャットダウンを示すように書き換えられることは決してありません。

macOS では、この証明は指定された ID、観測された子孫、および保持されているプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されなかった、すでにデタッチおよび再ペアレント化されたプロセスを確実に検出することはできません。独立して記録された子孫を含め、ドレインを監査してください。プロセス名検索が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもドリフトする可能性があり、タイムスタンプの変化は再起動を証明するものではありません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調整（reconciliation）が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま、現在の UUID をバインドします。ブート時刻テキストに基づく古いプランは再度準備する必要があります。真にクリーンなレガシーレシートは、引き続き通常の起動対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は未確認（unconfirmed）のままとなり、診断情報でその不確実性が説明され、ネイティブレベルでの終了が確認された後にのみ復旧が続行されます。

互換性のある置換オーナーは、アプリケーションを起動する前に、カーネルロックの下で承認を一度だけ消費します。Linux では `flock` を使用し、macOS ではネイティブの `lockf` を使用します。Node はヘルパーの終了後もロックされたファイルディスクリプタを保持し、プロセスが終了するとロックファイルの削除や古い PID への依存なしにそれが解放されます。永続的な消費レコードにより、最終的な承認の公開に失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合や中断された復旧から保護するものであり、同一ファイルシステム UID を持つ別プロセスに対するアテステーションではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。この復旧コントラクトを持たない古いランタイムは、置換側が真にクリーンなシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に、古いバイナリへの無条件ロールバックを約束しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、および復旧](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update` は、ローカルスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、封止されたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を再確認し、1 回のみ適用します |
| `omnitron runtime update status [digest]` | 永続化されたレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れを解除するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | ランタイム更新後に延期されたアプリケーションを、記録された計画ダイジェストと照合してプレビューまたは再開します |
| `omnitron runtime update reserve` | 実行中のサービスを停止せずに、候補となる Console コンテナを事前割り当てします |
| `omnitron runtime update discard` | このインスタンスによって記録された未使用の Console コンテナ予約を解放します |

`omnitron --json runtime update` の実行中に改行区切りの進捗イベントを stderr に出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用します（変更がない場合は、先行する `--dry-run` の検証済みインストールランタイムと一致する準備済み計画を再利用します）。再利用可能なローカルビルドで追加のコンパイラ環境変数を許可リストに登録するには、`OMNITRON_DEV_BUILD_ENV` を設定します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している間や候補が利用できない場合でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストします。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧上の制約を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` を確認し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサに対して検証済みランタイムを再利用します。チェックアウトに変更がある場合は新しい準備が必要です。開発用チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、再ビルド、アーカイブのコピー、または CI リクエストを行わずに、使用前にローカルで検証されます。選択された無効なアーティファクトは、別のビルドへ暗黙的にフォールバックするのではなく検証に失敗します。準備処理はランタイムを有効化しません。

**Omnitron 0.4.13 以降:** ホストの準備処理は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されるとその証明は無効になり、古いバイト列を復元しても復活できません。新しいプロセスまたは別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけでは、検証のスキップが許可されることはありません。

パッケージングは最大 4 つの独立したパッケージをまとめてコピーします。インストールは最大 16 個の通常ファイルをまとめてフラッシュし、その配下の要素の後にディレクトリをフラッシュします。各フェーズは、受け入れた I/O の完了を待ってから失敗を返し、インストールは検証と永続化が成功した後にのみ公開されます。これらの上限により、バックアップ、稼働状態、またはロールバックの受け入れ条件を変更することなく直列処理が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、`local-stage` は封止されたランタイムがインストールされるとすぐにインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、およびエラーを確認するには `pnpm exec xec update local-cleanup --status` を実行します。また、`$OMNITRON_HOME/runtime/releases/` 配下の参照されていないインストール済みランタイムを検査して廃止するには、`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` を実行します（最新の 5 バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker からの参照は保護されます）。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。クリーンなローカルコミットは `.runtime-build.lock` 配下の検証済みかつ固定された `node_modules` ツリーを再利用し、ビルド領域のチェックは macOS ディスクイメージのバッキングボリュームを自動的に検出します（1/64 容量下限は 1–8 GiB の範囲に制限されており、`OMNITRON_DEV_CACHE_RESERVE_MIB` で引き上げられます）。補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`（Linux systemd とユーザーマネージャ `kind: 'user'` ポリシーの両方をサポート）、`xec update host-auto`、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`（受け入れられた直接インストール後に古い `pending: 'prepare'` ジャーナルエントリを廃止します。不確実な apply に対しては使用しません）、`xec update fetch <commit> ... --baseline-catalog <file>`（アーカイブのダウンロードをリーダーロックから分離します）、および `xec host-operator <commit> ... --user-pair`（検証済みユーザーマネージャアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録します）も含まれます。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みランタイムと更新レシートは、クリーンアップ中も継続して利用できます。

準備処理は、実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされ得る、ローカルで所有されている正確なバックアップ試行が明記されます。復元、不明な結果、およびローカル所有権が確認されていない操作は引き続き受け入れをブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性は、最終検証を通じて受け入れの最低基準となります。`apply` 時には、悪化した健全性は受け入れやプロセス変更の前に拒否され、レビュー済みの計画がより弱いベースラインで置き換えられることはありません。改善のみの場合はダイジェストが維持されます。アプリケーション世代、設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューは、保持されているプロジェクトチェックアウトのゲートウェイ世代を検証し、拒否理由に型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）を付与するため、不健全または未検証のピアサービスはゲートウェイ自体とは区別して報告されます。これによりワーカーのローテーションが以前の計画と互換性を持つようになるわけではありません。[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベート再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。設定、起動順序、環境、リリース選択、および所有者／インベントリ識別子は引き続き拘束されます。

最終受け入れでは、ロール、アプリケーション、健全性、ソース監視、保持された起動定義、Console、およびネイティブコンテナを単一の 15 分間の期限内で観測します。明示的に保留中の起動または準備完了の観測は、その制限時間内に確定できます。インテントの変更や外部所有権がある場合は即座に拒否されます。読み取りの欠損または観測の期限切れが発生した場合は、健全である可能性のある候補を自動的に廃止することなく `recovery-required` を記録します。レシートを検査して完全な稼働状態を照合（reconcile）するか、復旧をリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` を含む CLI ビルドでは、期限切れとなった制限時間が `details.timeoutMs` に報告されます。サブシステムが保留中の観測を提供した場合、`details.lastObservation` がそのステージ、理由、および報告された PID を特定します。更新をオフラインで検査すると、同じ理由が `receipt.error` にも表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。レシートは、割り当ての開始時刻と終了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナがまだ Console の名前とポートを所有している間に、launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによって復旧がブロックされる場合もあります。オペレータ支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。稼働中の識別子が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、監視付きシャットダウンの後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの前任コンテナをその完全な Docker ID によって解放します。Docker が応答を失った場合、リカバリーは同じリタイアメントレシートを使用してその ID を観測します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻が保持されます。

アドミッション時に、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は、再実行されることなくそのまま観測されます。その後、コントローラーはプロセスを停止する前に、新しいリカバリー証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要になります。サービス提供中のコントローラーは、このアドミッション契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいでも維持されます。新しいコントローラーは、スケジュールを復元してバックアップの実行を許可する前に、同じネイティブ更新レシートを読み取ります。CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に保存済みスケジュールが再開されます。保持されている間、スコープ限定の単一オブザーバーが 1 秒後にレシートを再確認します。未知のバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` はこの一時停止を報告します。その JSON の `admission` フィールドには、更新ダイジェストとフェーズ、または証跡が欠落しているかもしくは無効な場合の `unconfirmed` 理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解放確認応答が失われると、レシートに `draining` が残ります。このフェーズをリカバリーすると、アプリケーションを停止したり復元したりすることなく、同じプランのアドミッションのみが解放されます。`omnitron backend status` は、すべてのアクティビティとリカバリーブロッカーを引き続き報告します。

すべてのスタックに完全に一致する保存済みのインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みスタックブートをサポートしている必要があります。新しい候補をインストールしても、この機能は以前のランタイムには追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` を使用してバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランでそれらの再起動をカバーしつつ、オーナーのロールバック用にアップグレード済みバックエンドを保持します。そのスコープとリカバリー契約については、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になります。これは実行または有効化に対する永続的な認可ではありません。

## デプロイメントを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信者を照合します。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者および固定されたプロジェクトとフレームワークのコミットに対応する Pipeline 定義を書き込みます。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリーコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO コピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` が、そのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の復帰テスト | `omnitron stack plan-recovery <project> <stack> <release>` は、復帰リリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、そのブロッカーを確認してください。 |

### 失われた応答をリカバリーする {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を検査します。リコンシリエーションはレシートを読み取ります。応答が欠落しているだけでは、受信者がすでに行動したかどうかは判断できません。

- 選択したリリースについては、`omnitron stack confirm-start <project> <stack>` で**稼働中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動せずに稼働中のアプリケーションを確認できます。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止と一致させてください。
- 中断されたローカル更新については、`omnitron runtime update resume-apps <digest> <project> <stack>` で、前提条件の失敗後にスキップされたアプリケーションをプレビューできます。`--review` を指定する前に、提案されたリストを検証してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版の `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を検証してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上でレビュー済みのリースのみをリタイアさせてください。内部ステップの `omnitron fleet retain-bundles` はマネージドワークフローに属しています。実行記録とともにそのレシートを保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | `omnitron.config.ts` の明示的なパスを指定します |
| `-p, --project <name>` | 初期プロジェクト名を指定します（デフォルト: 現在の作業ディレクトリから自動検出） |
| `-f, --foreground` | 端末またはスーパーバイザーに接続した状態でデーモンを実行します |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップします |
| `--no-watch` | デーモン全体でファイル監視を無効にします |
| `--master` | 初回実行時: クラスター内のマスターとして構成します |
| `--slave [host:port]` | 初回実行時: スレーブとして構成します（マスターアドレスは省略可能） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替えます |

フォアグラウンド起動では、CLI の終了ハンドラーではなくデーモンのライフサイクルに制御が戻ります。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` を実行するとその状態が報告され、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、インフラストラクチャコンテナーを正常に停止します。グローバルの `--json` オプションに対応しており、シャットダウンに失敗した場合やデーモンに接続できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、構成されたビルダーのキャパシティ、実行中およびキュー内のジョブ、共有ストアへの公開のサポート状況を確認します。CI やパイプラインゲート向けに `--json` に対応しています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。必要に応じて、登録済みの特定の `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` に対応しています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ID を指定して単一のビルドジョブのゲート、進捗状況、最新のエラーなどを読み取ります。`--follow` を渡すと、ジョブが完了するまでフェーズの遷移を監視できます。`--json` に対応しています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、ID を指定してキュー内または実行中のビルドジョブを 1 件キャンセルします。`--json` に対応しています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ許可判定を読み取ります。`--json` に対応しており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同じオーナーおよび保持されたコンテナー上でのアプリケーション再起動を審査します |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受け入れ側で独立したアプリケーション 1 つ（起動依存関係やマイグレーションなし）を追加することを審査します |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーションの拡張からの復帰を審査します（得られた審査結果は `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 正確に準備された置換元を再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みに認定された復帰リリースを審査します |
| `--recovery-run <uuid>` | リカバリーリリースのネイティブ認定実行 ID を指定します |
| `--recovery-probe <commit>` | 認定されたアプリケーションリカバリープローブの完全な Git コミットを指定します |
| `--first-write` | 加算的マイグレーションに対する監視対象アプリケーションと初回書き込み許可を確認します |
| `--verify-run <uuid>` | 初回書き込みの確認中に、クローズ済みのネイティブ物理コピーを再読み込みします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケットで応答するかどうかを調査します。終了コード `0` は到達可能であることを意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` に対応しています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションの正常なドレインは実行されないため、実行後に実行中のプロセスとオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションを実行し続けます。カップルドモードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視は、それぞれ別の責務を持ちます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS による監視を登録します。レジデントモードでは、バックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナーおよびバックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアンおよびバックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、確認済みの監視レコードを公開し、前のレコードを保持します |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアを審査、インストール、または起動します。インストールと起動には正確な審査が必要です |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります |
| `omnitron service system-transition <operation>` | 審査済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）を監視します。互換性のない拒否された直接オペレーターを置き換える場合、`--recovery-review` は先行する `prepared.json` の SHA-256 も受け付けます |
| `omnitron service user-operator <operation> --review <digest>` | アクティブな Fleet リースの下で、認定済みの非アクティブな Linux ユーザーマネージャーオペレーター（`inbox`、`place`、`inspect`）を受信または検査します |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 変更を発行せずに、アクティブな Fleet リースの下で Linux ユーザーマネージャーの提案を準備します |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 登録済みホスト上で検証済みオペレーターと Fleet ユーザープランをバインドします（または保持されている承認を検査します） |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | アクティブな Fleet リースの下で、承認済みの正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または監視（`observe`）します（非公開の `omnitron service user-pair-maintenance --selector <hex>` ワーカーが審査済みのゲートウェイホールドを処理します） |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信遷移中にレガシーなパッシブステージングフェンスを検査またはリカバリーします |
| `omnitron service recover-installation` | 中断された OS サービスインストールを検査またはリカバリーします |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を確認します |

準備処理では、デフォルトで両方のロールが選択されたシールドランタイムに設定されます。`--owner-runtime` は、完全な SHA-256 を指定して、すでにインストールおよび検証済みの別のオーナーを選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。審査済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールを審査するには、停止中に `service install --prepare` を繰り返し実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、現在のシェルに存在しないシークレットを含め、検証済みのプライベート環境はそのまま保持されます。無効な保存済みレコードでは準備が拒否されます。インストール処理はランタイム操作ロックの下で厳格なロール一致を維持し、停止したプロセスと休止状態のネイティブサービスを要求します（PID が存在しないだけでは不十分です）。サービスの停止、フォールバックの選択、古いオーナーの機能の自動アップグレードは行われません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ (`--scope user\|system`) | 書き込まれる内容 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（マスターのデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |
| Linux | `system`（スレーブのデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われるため**、`up` と `down` の意味は変わりません。正常な `omnitron down` は終了コード 0 で終了して停止したままになりますが、クラッシュまたは `SIGKILL` による異常終了では再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` が使えなくなるわけではありません。

カップルドモードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ単一のデーモンコードパス）。そして、このエントリーポイントが単一インスタンスの PID ガードを保持するため、両方が同時にバインドされることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージインストールは再度解決されます。CLI と RPC はオンラインが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると監視対象のローカルアプリケーションのリフレッシュが有効になり、`--reuse-only <digest>` を指定すると再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカルワーキングツリーを起動して監視を継続します。単発実行にする場合は `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックについては、その SDK 出力と現在のオーナー世代を記録されたリフレッシュレシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリメタデータ、チェックアウトのリビジョン／ツリー、ロックファイル／入力、解決された SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに触れることなく、変更されていない承認済みレジストリ SDK 上で、新規の `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を 1 件確定します。リポジトリのオブジェクト形式に一致する小文字の完全な SHA-1（40 桁の 16 進数）または SHA-256（64 桁の 16 進数）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択でリカバリスナップショットが必要かどうかを確認します。コンシューマーが稼働中に保持する場合は `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定する場合は `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーを停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を承認し、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを用いて、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。以前の SDK レシートがない初回移行時には、`plan.before.rollbackPatch` 配下にロールバック用のコミット済み `@omnitron-dev/prism` パッチを 1 つ正確に保持できます。異なる pnpm を固定しているピアのローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください）。 |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持された SDK のバイト列と依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択状態はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` を実行するには、ファイル所有権が検証された保持済みの移行状態と、ソースアプリケーションが停止していることが必要です。`--stack` を指定すると、指定されたローカルスタックも確認します。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイト列とバインディングを復元するだけで、アプリケーションを再起動したり準備完了を保証したりはしません。作業を再開する前に `sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、ビルドが最新であると報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` による再ビルドが必要です。検査コマンドがアプリケーションのインストール、ビルド、再起動を行うことはありません。

確定済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` が物理 `root` に解決され、稼働中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって付与された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択・リカバリ・調整・移行を許可したりすることはなく、中断されたプラン、ロールバック、通常の停止／起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行では完了した通常ファイル数、シンボリックリンク数、論理 MiB 数が最大 2 秒に 1 回（および `verify` 時に 1 回）報告されます。

SDK の監視にはファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降では、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo 入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない、または範囲が制限されていない監視ルートは明示的なエラーになります。アトミックセーブは検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係が再ビルドループを引き起こすことはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
詳細は [ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments) を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md) を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` を指定すると古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（任意の project、`--stack <name>`） | 設定済みの依存関係とカバレッジ警告を表示します。グローバルの `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（代表的な値: `dev`、`staging`、`prod`）です。スタックは、デプロイおよびインフラストラクチャの対象をプロジェクト内のアプリのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトにまたがる全スタックの一覧を表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルトは `local`。`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルトは `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイの確認待機も可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測（操作 ID および該当する場合はリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックおよび予定されている変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [保持されたコンテナ観測](#revalidate-local)に対する管理者向けプレビューまたは確認を実行します（`--checkout-restart` は、チェックアウトゲートウェイ再起動復旧より前の旧ローカルバックエンドとの橋渡しを行います）。アプリケーションの停止・実行状態は検出時のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ実行中のローカル作業ツリースタック上で、[ローカルゲートウェイの Lua リロード](#reload-local-gateway)の管理者向けプレビューまたは確認を実行します（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定したリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` 指定時は、`--add-application` / `--return-expansion` によって単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止しているローカルスタックを登録済みのソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止状態にあるノード上で、保持されているリリースを再開します。部分的または未確認の結果の場合は非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。`--keep-infrastructure` を追加すると、コンテナと所有権を保持したままアプリケーションのみを停止します。実行時は同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効になり、選択されたリリースが保持されます。バックエンドやオーナーが再起動されても自動的には起動しないため、明示的に `stack start` を実行してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受けるのではなく準備をブロックします。詳細は[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後 {#revalidate-local}

同じコンテナが再びヘルシーな状態になったものの、観測された世代（generation）が変更された場合、管理者は実行中のバックエンド上で証拠をレビューできます。これには、自身のインフラストラクチャを所有する登録済みローカルスタック、保持された割り当て（retained allocation）、および既存の preserve 起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確認を実行するかどうかを決める前に `data.launch` を確認してください。

| 何が変更されたか | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存されている起動承認はそのまま最新の状態として維持されます。 |
| ネイティブ観測のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しい証拠から前回の起動を再現できない | `separate-review-required` | モニタリングは新しい観測結果を受け取ります。保存されている起動状態は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で確認してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換わっている場合や、オーナー、設定、イングレスバインディングが変更されている場合は確認がブロックされます。どちらの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールをリロードする {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、実行中かつ独立所有のローカル作業ツリースタック上では、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびライブでマウントされているファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、64 文字の SHA-256 `digest` とともに `operation: "reload"`（または、以前確認されたリロードがモニターの調整のみを待っている場合は `"adopt"`）を返します。`--review <digest>` で確認します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty 設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して同じマスター配下でワーカーが置き換わるのを待機し、`launch` が `renew` の場合にのみ保存済みの起動承認を更新します。確認中に RPC 確認応答（acknowledgement）が失われた場合、CLI は `outcome: "unknown"` で非ゼロ終了し、自動リトライは行いません。別の操作を行う前に、スタックを確認して再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止に対して `--retained-stop <uuid>` を使用します（アクティブなインフラストラクチャモニターが動作していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認と明示的な `--review <digest>` が必要になり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` は小文字の v4 UUID である必要があります。保持されているすべてのコンテナ ID、起動時刻、Lua ハッシュを確認してください。`--review <digest>` を追加する際も、同じコミットおよび停止 UUID を維持してください。プレビューと確認は `savedStart: null` および `launch: "separate-review-required"` を報告します。アプリケーションは停止したままになります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを認可するものではありません。

### インフラストラクチャを保持したまま再起動する {#restart-with-preserved-infrastructure}

保持されているリリースについては、実行前に保持起動（preservation start）を検査してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストをその正確な起動に使用します。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースアドミッションとネイティブインフラストラクチャの証拠が再チェックされます。プロビジョニング、セットアップ、マイグレーション、静的アセットのアップロード、環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストール済みパスの変更により以前のダイジェストが無効になる場合があり、その場合は新しいレビューが必要になります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動が、暗黙的にそれを調整（reconciliation）へ置き換えることはできません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動の前、または環境を変更した後は、次を実行します。

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（予定されている作成またはダウンロードがある場合を含む）を意味し、`1` はブロッカーが見つかったことを意味し、`2` は証拠が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーション起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなり、`infra inspect` と `node check` が補完的な証拠を提供します。プロジェクト設定はデーモンが読み込んでいる設定であるため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立・検証する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側に対するパブリックなホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明し、Linux 受け取り側での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すと、その配置が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置の決定によって移動先が特定されます。起動後にランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は 1 つのアプリケーションに対するソース監視を制御します。登録状況を確認するには `omnitron watch status <app>`（存在する場合は `Source build <state> · attempt <N> · accepted <N|none>` を出力）、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合、管理対象となっている**すべて**のアプリに対して実行されます。

`start`、`stop`、`restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果としてのアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定したアプリを起動します。フリート全体の起動では、停止中のデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止後に起動します |
| `omnitron reload [app]` | 指定したブートストラップアプリケーションの監視対象子プロセスを順次リロードします。最初の子プロセスの失敗、ID の変更、または 30 秒のヘルスタイムアウトで停止します。クラシックアプリケーションは再起動されます。現在の一括コマンドはフルリスタートを呼び出します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションでは、プロジェクトのリロード後も含め、登録済みの起動定義が使用されます。2 つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが存在しない場合、start および restart は一致するプロジェクトおよびスタックからの宣言を受け付けます。名前付きの起動でデーモンに接続できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモン利用不可のメッセージが表示された場合や接続が切断された場合は、闇雲に再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前付きの `stop` は現在のプロセスグループを制御しますが、有効化されたスタック内でアプリケーションの除外を永続化する**ものではありません**。その後のスタック起動やブートリカバリーによって、そのアプリケーションが再び起動される可能性があります。停止レシートが成功したからといって、ポートやワークロード ID が置き換え用に利用可能なまま維持される保証にはならないため注意してください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、同じスタック内の他のアプリケーションが稼働している状態で 1 つのアプリケーションだけを除外する代替手段ではありません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリごとに 1 行、続いてトポロジープロセスごとに 1 行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き出します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き出します。 |

上書きプロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話形式で置き換えるには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録手順のウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス トポロジーの 1 エントリであり、そのうちの 2 つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言するもの）は複数のプロセスを実行し、行にはそのうちの 1 つの PID が出力されるため、稼働中のワーカー数もあわせて `transform (worker) ×2` のように表示されます。その数がトポロジーの宣言値から乖離している場合は黄色で `×1/2` と表示され、`doctor` も同じ乖離を検出項目として報告します。

その行の再起動回数を計測する仕組みがない場合、`RST` には `0` ではなく `-` が表示されます。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子プロセスではないため、プールの行では「追跡されていない」という正確な状態を示しています。`0` にすると「一度も再起動されていない」と「計測されていない」の区別がつかなくなってしまいます。

`UPTIME` はアプリ全体の稼働時間ではなく、その行に PID が表示されているプロセスの稼働時間です。1 週間稼働しているアプリ配下で 1 時間前に再起動された子プロセスには、1 時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ有界コレクターを使用します。名前付きノードには認証済みメッシュ経由でクエリが送信されます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗を確認するには `snapshot.unanswered` を調べてください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも、成功したすべての計測値は JSON に含まれます。

スタックの起動結果も JSON で公開されます。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、欠落しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままになります。リクエストを繰り返す前に、スタックおよびデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュリカバリー、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示（tail）します。デーモン自身のログを読むには `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミングします |
| `-n, --lines <N>` | 最新の N 件のエントリを表示します（デフォルトは `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重要度を指定します。完全一致には `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動的にフォールバックします） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースコミットの状態を表示します |
| `--node <name-or-id>` | 登録済みの 1 つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境の診断には完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は同時に指定できません。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを示すものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブ状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。`q` を押すと終了します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによるデーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示するには `[app]` を省略します。`--json` をサポートし、全体のステータスが degraded または unhealthy の場合は 0 以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計された待機時間、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ／スキャン数を調査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は、CLI または Console でメトリクスと運用ログを別々にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` は `metrics`、`logs`、または `both` を受け付けます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせることや `--dry-run` と併用することはできません。重複した `--scope`、`--review`、`--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、同期されたコピーを含め、コントローラーの PostgreSQL データベース（`public.metrics_samples` および／または `public.logs`）にあるすべてのアプリケーションの該当履歴が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま維持されます。リセット後にキュー済みのエントリや新しいエントリが表示される場合があります。

2 分以内に同じセッションおよびスコープで `--review <uuid>` を指定して 1 回確認を行ってください。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。その場合はリセットを再実行するのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告したヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 の応答をもって、失敗したアプリケーションチェックを上書きすることはできません。アプリ名を指定しない場合は、すべてのローカルアプリケーションおよび宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向け出力モードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナおよび登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナを検出します。既存のフリートを取り込む際に役立ちます。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションで宣言された 1 つのプロセスプールのサイズを変更します。プロセス名の指定は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントには正の安全な整数を指定する必要があります。固定プールは 1 から設定された `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを受け付けます。自動プールは宣言された初期サイズを最小値として保持し、設定された最大値、または省略時は初期サイズの 4 倍を使用します。

この操作は再起動するまでの間、ランタイムのメンバーシップを変更します。アプリケーション設定を書き換えることはなく、再起動すると宣言されたサイズが復元され、自動スケーリングは有効なまま維持されます。結果には選択したプールの観測されたカウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を 1 回のパスで検査し、問題を特定する根拠と修正するためのコマンドを報告します。

スキーマが失われたデーモンであっても RPC にはまったく問題なく応答するため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出結果の `id` は発生元の領域名で始まるため、この表は出力で使用されるリストと同一です。

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集約しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および申告されたポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量と Linux RAID または NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)も参照してください。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ/MinIO の容量余裕（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、保留中のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ/肥大化（最古の行の経過時間と、`omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビューを案内するガイダンスを含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、またそのプロキシがデーモンに到達できるか |
| `logs` | その日のエラーの大半を占める単一メッセージ、単一メッセージではないものの繰り返しが支配的な状況、二重に保存された行、上限なくリトライされている操作 |
| `alerts` | 式が発火し得ない有効なアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているかどうか |
| `project` | 登録済み全プロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホストの外部からデーモンへ到達可能かどうか |
| `doctor` | 検査自体の失敗により実行できなかった項目（検査漏れが決してサイレントにならないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読形式の出力（下記参照） |
| `--volumes-only` | オンデマンドでマウント済みボリュームを検査（ソケットのフィンガープリント、デバイス、ファイルシステム ID でグループ化し、`capacityVaries` を検出） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存済みの `--volumes-only` JSON スナップショットと比較 |

いずれかの検出結果の重大度が `error` である場合、終了コードは `1` になるため、CI ゲートとして機能します。

**「問題が見つかりませんでした（no problems found）」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達不可能なデータベースは 5 つのチェックを巻き込んで停止させ、応答しないデーモンは 7 つのチェックを停止させます。このセクションがなければ、サイレントな検査漏れとクリーンな結果が同じように出力されてしまい、運用者を正反対の方向へ導いてしまいます。

`--json` では、同じ区別が 2 つのフィールドで表されます。

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` は「何も見つからなかった」、`complete` は「すべてを確認した」ことを表します。`ok` のみを読み取るゲートでは、健全なインストール環境と未検査の環境を区別できません。

検出結果には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告したはずの `id`、またはチェックが複数を報告する場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておく価値があります。デーモンは、アプリなしで起動するのではなく、読み込めない設定に対しては起動を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに表示される内容を事前に知らせるものです。このチェックは、数時間前に読み込んだ設定を保持しているデーモンに問い合わせるのではなくファイルを直接読み取るため、その後にファイルが編集された場合も検出できます。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージバッチ予約用のインスタンスローカルなファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` でシード可能です）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象とするには `--native` を追加します。仮想ルートが設定されたマネージドマスターデーモンでは、これらのルートにより[コントローラーメトリクスの予約保護](./observability.md#virtual-host-reserve-protection)も有効になります。[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリケーションの詳細な診断情報（公開されているサービス、メモリ内訳、保留中のリクエスト）を表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリやサービスの代わりにライブの DI 依存関係グラフを描画 |
| `--format <mermaid\|dot\|json>` | グラフ形式（デフォルト: `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定 |
| `--direction <ancestors\|descendants\|both>` | 閉包の方向（デフォルト: `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリケーションの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、アプリ単位のオーバーライドをマージした後の値）を表示します。デフォルトではシークレット値は伏せ字になります。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示（`admin` のみ、`OmnitronDaemon.revealEnv` を呼び出し監査証跡にエントリを記録） |

## リモートデーモン {#remote-daemons}

ローカルノードでもリモートノードでも、同じ[ロールとプロセスの確認](#check-a-running-node)を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除 |
| `omnitron remote list` | 登録済みリモートの一覧を表示 |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID で、実行中のロール、オーナー観測結果、アプリケーションプロセスを検査（`--health` を渡すと、境界付き失敗コードを含む現在のデーモン/アプリのヘルスを含めます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス |
| `omnitron fleet metrics` | フリート全体の集約メトリクス |
| `omnitron fleet list` | ハートビート鮮度とアクティブな配置保留（placement-hold）リビジョン付きでフリートメンバーを一覧表示 |
| `omnitron fleet drain <member-id> [--apply]` | 正確なエンドポイントに対する配置保留をプレビュー（デフォルト）または設定。実行中のプロセスは稼働したまま維持 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーが最新のハートビート（`<= 30s`）と一致するリビジョンを持つ場合に、配置保留をプレビューまたは解除 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマーク（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | ピン留めされたリクエストおよびレシートのバイト列に対して、以前に公開されたローカル静的アセットプールを検証 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに直接の Linux システム遷移を観測 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム遷移を駆動または検査（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）。`observe-external` では、未試行の schema-5 プラン上で独立して完了した直接インストールを照合するため、ホストの受理済み `runtime update status --journal` レシートダイジェストから得た `--review <sha256>` が必要 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 有効化せずに、レビュー済みの Linux ユーザーマネージャーオペレーターアーカイブを配置または検査 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 登録済みの Linux ユーザーマネージャーを観測し、別途承認用のプランを返す |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | レビュー済みのユーザーマネージャープランを適用せずに、登録済みの受信者へ配信 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 承認済みの正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または観測（`observe`） |

登録済みの Linux システムについては、[配信と遷移](./cluster.md#linux-system-delivery)の手順に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定した権限、理由、リース鮮度、エポック、および受信者フェンシングされた操作を表示。`--json` に対応 |
| `omnitron cluster step-down` | 管理者として現在のリースを解放 |

クラスター操作には、デーモン設定で `cluster.enabled: true` が設定されている必要があります。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示の端末入力または標準入力を使用してシークレットを保存 |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取り |
| `omnitron secret list` | すべてのキーを一覧表示（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [境界付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1 つのボールト JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`）をアトミックに実体化またはローテーション |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続し、ボールトの読み取りを 1 回実行して、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、および `:` は拒否）を検証し、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みをシリアライズし、ファイルと親ディレクトリを `fsync` してから、`health.netrc` を所定の位置にアトミックにリネームします。シンボリックリンク、ハードリンク、管理外のファイル、不正なモード/UID、または 4096 バイトを超えるサイズは拒否されます。中断されたライターは `.{name}.pending` を残し、運用者が終了を確認してステージングをクリアするまで新しい同期をブロックします。ファイルを直接バインドするのではなく、親ディレクトリを読み取り専用でコンテナにマウントしてください。

デーモンは SQLite 状態ストア内に暗号化エンベロープを保存します。従来の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがフォールバックしてファイルを直接変更することはありません。

端末でエコーバックなしに入力する場合は値を省略するか、標準入力上の安全なソースから渡してください。入力は 64 KiB に制限されており、末尾の 1 つの LF または CRLF は削除されます。空の入力や、位置引数と `--stdin` の競合する指定は拒否されます。位置引数での値指定も互換性のため残されていますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が意図された場面でのみ使用してください。

プロジェクト設定には参照を記述してください（例: `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照により、どのアプリケーションが値を受け取るかを制限できます。ソースファイル、フロントエンドバンドル、またはコマンド引数に認証情報を含めないでください。保存時の暗号化を行っても、ボールトのパスフレーズ、状態のバックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを介して解決済み設定とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作をフェンシングします。ノード設定はプライベートファイル（0600）に実体化されるため、アプリケーションはコントローラーから独立して再起動できます。そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力には共通の診断用リダクターが使用されますが、アプリケーション自体もシークレット値を出力しないように注意する必要があります。失敗または中断されたマイグレーションは自動的にリトライされないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に照合して確認されます — [デプロイレシートの検証](./releases.md#deployment-target)を参照）、またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

ビルド済みリリースは、`omnitron stack start <project> <stack> --release <id>` を使って直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否コマンドとして残されています。従来のアプリ単位のパスでは、要求されたバージョンのインストールも以前のアーティファクトの復元も行えなかったため、アプリケーションを変更せずにゼロ以外のステータスで終了します。対応する RPC ミューテーションも同様に、データベースやプロセスを変更する前にリクエストを拒否します。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

配布や起動を行わずにアプリケーションのアーティファクトをビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor Hidden Service の onion アドレスを表示します。`[project]` と `[stack]` を指定して単一の対象に絞り込むことも可能です。グローバルオプション `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に基づいてプロビジョニングされたインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナを削除し、ボリュームは保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]` (エイリアス `infra ps`) | このホストを検査するか、登録済みスタックを解決してローカルコンテナまたはリモートのノード単位の観測結果を表示します。[インベントリの読み方](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 単一またはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。このコマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定した場合、登録済みスタック所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。プログラムごとの台帳を伴う準備済みローカルリリースのマイグレーションには `--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を指定しない場合は、ワークスペースの `pnpm run migrate` スクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナを再作成します。 |

インフラストラクチャの直接変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、コンテナのプロビジョニングや削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済み（enrolled）ノードでは、クラスターライフサイクルプロトコルによるアドミッションが必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 単一の定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みリビジョンを置換します |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 実行せずに、安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回取得（claim）して開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了済みの作業を再実行せずに、レビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずに、リモートの起動レシートを検査します |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の完了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメータはデータとして扱われ、ソースの置換にはなりません。失敗、キャンセル、または中断された実行では、status コマンドがゼロ以外の終了コードを返します。定義、制限事項、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンIDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、バケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュール設定します |
| `omnitron backup schedules` | 設定されたスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で[スケジュール済みデータベースの除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は手動バックアップのみ利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動での `omnitron backup create catalog/dev/cache` は、引き続き選択されたデータベースを取得します。

リソースのバックアップには、プロジェクトとスタックを明示的に指定してください。アプリケーションのライターが停止している間も保持されているインフラストラクチャは、引き続き指定可能です。デーモンはコンテナの所有権を検証し、そのイミュータブルな ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。リストアは、別のスタックを選択するのではなく、利用できない元の場所（オリジン）を拒否します。オリジンメタデータのないレガシーアーカイブでは、適格なローカルターゲットが厳密に1つだけ存在する必要があります。レガシーのオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI と Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットのインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象とし、リモートデーモンへ自動的に通信することはありません。MinIO バケットのインベントリは、スタックの宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベート認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイト列を保持するものであり、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。フルパスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、ライターを静止（クワイエス）してください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残します。また、既存のバケットを必要とします。リストアが中断された場合は、ライターを再開する前に復元先を調整してください。

データベースダンプは、プライベートなステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一の期限を設定します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアあたり30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従い、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。ファイル内容およびそれを含むディレクトリは、公開の成功が確認応答される前に同期されます。公開またはインデックス登録を確認できない場合、完了した出力先は保持され、エラーにはそのファイルと不確実な状態が明記されます。操作を再実行する前に、そのパスとバックアップインデックスを検査してください。

過去の `.meta.json` レコードは、SQLite インデックスが同一の識別子とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合は、後の再試行のために元のファイルが保持されます。これはインデックスを保護するためのものであり、アーカイブがそのアプリケーションのデータをリストアできることを検証するものではありません。

リクエストの失敗、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアおよびスケジュールの変更には、肯定的な確認応答が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを表示します。以前に失敗したスケジュールパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新の結果とあわせて、有効なデータベース転送バジェットと `databaseFreshness`（`source: 'postgres-index'` として、インベントリ登録済みのローカル PostgreSQL データベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `unreachableStacks` と `inventoryIncomplete` を含む。これらは `omnitron backup list` にも含まれます）を報告します。`--json` を指定すると同じ診断データが返されます。バジェットの期限切れは失敗した操作として扱われ、部分的なバックアップの成功になることは決してありません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックすることはありません。リストアは単一のトランザクションではないためです。再度リストアするか別の方法で復旧するかを決定する前に、ライターを停止したままにし、復元先を検査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了したと主張するのではなく、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送および Tor アーカイブには個別の制限があります。データベースごとのオーバーライドおよび検証済みのコンテナ内 exec 終了は実装されていません。

### 単一操作の検査と調整 {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用しており、個別の CLI ジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルおよび調整には、管理者権限と検査されたものと完全に一致するリビジョンが必要です。古いリビジョンを指定した場合は、新しいリビジョンを取得してアクションを再実行することなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの確認応答を待機します。調整が成功しても **failed**（失敗）のバックアップが返される場合があります。これはアーカイブが作成されたことではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSON エラー内に完全なレシートが含まれます。レビューされていない試行はリソースのクレームを保持します。どちらのコマンドも、不完全なアーカイブを昇格させたり、作成が確認応答されていないコンテナ ID を捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れとなったデータベース転送にコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対応を行う前にその `state` を確認してください。`failed` レシートは実行が終了したことを確定します。`unknown` レシートは期限が経過し、実行がまだ調整を必要としていることを意味します。操作 UUID は、レシートを転送フェーズおよびアーカイブバイト数を含むデーモン診断に紐付けます。以前のビルドでは、レシートが `BACKUP_FAILED` のみを報告する場合、対応するスケジュールパスまたはデーモンエラーを参照してください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキューターの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功、失敗、または停止したと主張することなく、新しいバックアップを許可できます：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビューされたリビジョンを元のレシートに記録します。その状態は `unknown` のままとなり、完了の証拠や認定済みアーカイブは存在しません。既存のアーカイブおよび未解決のステージングファイルはそのまま残ります。古い操作 ID を再実行することはできません。**新しい**バックアップ ID はそのデータベースをクレームできますが、ネイティブの調整によって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアやその他の影響操作はブロックされたままになります。コントローラーは、その試行をまだ所有している間やランタイムのハンドオフを準備している間はレビューを拒否します。`backup operations` はレビュー済みの不明な試行を引き続き表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認するものです。応答が中断された場合は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを検査してください。キャンセルと調整には、それぞれ独自の結果チェックが保持されます。

この RPC より前のコントローラーの場合、`--offline` は同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべてのマネージドサービスが停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。この経路を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応したコントローラーでは、通常のオンラインコマンドにシャットダウンは不要です。

レビューが一度記録されると、ランタイム選択、バックエンド置換、およびリカバリは、その履歴とリストア制限を保持できないコントローラーを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻ったとしても、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッション判断であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動後も保持されますが、デーモンが停止している間は実行されません。実行中の取得、リストア、およびスケジュールされた保持処理は、バックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再有効化されます。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（排他制御）されます。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を検査してください。インデックスに未完了のクリーンアップが保持されたまま、ファイルがすでに存在しない場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケーリングします |

## ノード（インフラマシン） {#nodes-infrastructure-machines}

フリート運用およびリモートデプロイ用に物理マシンや仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合も実行していない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状況を表示します。`--json` は `data.nodes` 内に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略した場合は全ノードが対象） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに登録して検証します。管理者権限が必要です。 |

フリートの自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測結果を取得していないことを意味します。このコマンドは古いバージョンのコントローラーに対しても同じように動作します。

生の node-check 結果を解釈するブラウザおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これによりすべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key**（保存済みの鍵を保持）と表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧用に元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠損しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明（proof）を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を指定できます。1 ページには最大 256 エントリかつ最大 2 MiB が含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用してください。確認応答（acknowledgement）に失敗した後は、同じカーソルで再試行します。完了済みの修復を繰り返し実行しても新しいサンプルは作成されません。

ソースがリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリのない古いノードは no-op として応答します。ギャップがある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを用意してください。このコマンドが暗黙的に SSH コードを実行することはありません。[履歴リコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` フラグ {#omnitron-node-add-flags}

| フラグ | 必須 | デフォルト |
| ---- | -------- | ------- |
| `--name <name>` | はい | — |
| `--host <host>` | はい | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（または `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 非表示のターミナルプロンプト、またはパイプからの読み取り |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み取られ、末尾の 1 つの LF/CRLF のみが削除され、スペースは保持されます。入力は最大 64 KiB に制限されています。シークレットがコマンドライン引数として渡されることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に属するものとして扱われます。したがって、既存の鍵認証ノードでは、`--ssh-auth key` を繰り返し指定しなくても鍵のパスフレーズを受け取ることができます。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます（必要に応じて自動起動設定を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモンに対して統一された 1 つの Console ライフサイクルを提供しています。start はサービング中のデーモンのローカル管理者ソケット、設定されたポート、および公開ポリシーを使用します。status と stop は Docker を独立して検査するため、バックエンドが失敗していても Console の停止が妨げられることはありません。レビュー済みのランタイムアップデートがアクティブな間は、そのレシートが終了状態に達するまで Console の変更が保留されます。これらのローカルライフサイクル操作には、macOS/Linux のネイティブロックが使用されます。

5 つのコマンドすべてがグローバルの `--json` をサポートしています。build の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、および `autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムのブラウザランチャーを待機し、`browserOpened` と Console を先に起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したが、システムブラウザを開くなどの後続ステップが失敗した場合）を区別します。applied という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースを再インデックス化します |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対するクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモン到達不可、認可/RPC エラー、設定エラー、ゲート失敗またはブロッカー） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` での `OmnitronCluster` 利用不可、または `stack diagnose` / `release status` の不完全なエビデンス |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプトによる各種チェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — ホットなパターンに絞り込んでフォロー表示します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数にはクォートされた JSON 文字列を使用している点に注意してください。
- **`up` 前の `omnitron status`** — すでに何が稼働しているかを確認することで、意図しない二重起動を防ぎます。
- エージェントワークフローでの **`omnitron --json`** — スタイル付き出力は安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアの転送および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイと並べて、現在のスタック状態、ノード到達性、およびアプリケーション数を確認できます。`--json` でも同じエビデンスが返されます。終了コード `2` は、未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」と解釈してはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在稼働中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。これによりアプリケーションが再起動されたり、起動エビデンスが変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドも可視化されたままになります。JSON ではこれらの結果が、検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストール済みまたはロード済みのすべてのコードの証明にはなりません。この操作は viewer 権限で利用でき、ノード数、アーカイブ数、および時間制限によって境界付けられています。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作および主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成し、生成されたパスワードをボールトに保存します。`--show` および `--census` は確認を行います。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` で期限付きロックを設定し、`off` で解除します。レビュー済みのユーザーペアメンテナンス操作（`review`、`hold`、`verify`、`release`）を行う場合は、`--json` とともに `--user-hold <hex>` を指定します（`--minutes` は指定不可）。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で、指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールド済み Linux ビルドを受け入れます。同一のインポートでは不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存し、適格性検証を開始します。`--stage` は一致するカタログビルドを配信します。`--apply` は全ノードの検証完了後にプランを送信します。`--wait` は検証またはアクティベーションの進行を追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプラン（`Selection revision at preflight <N>` / `preflightSelectionRevision` を含む）および各サーバーの結果を読み取ります。進行を追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（より新しいシールド済みコミットに対して整合させる場合は `--superseded-by` を使用します）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 登録済み Linux システムへの配信、レシーバー受け入れ、およびパッシブなステージフェンス復旧のためのコマンド群です。[Linux システム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux ユーザーマネージャーペアの配信、プランバインディング、および単発の常駐プロセス引き継ぎ用コマンド群です。[Linux システム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）で、リリースをまたいで不変の静的アセットプールを保持します。[不変の静的アセットプール](./releases.md#immutable-static-asset-pools) を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングに対する双方向 Ed25519 + X25519 承認のためのローカル Unix ソケット管理ワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings) を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状況を確認します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドおよびインストールします。まずは `--dry-run` から始めてください。`--keep` で保持するバージョン数を制御します。作業ツリーに変更がある場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16〜1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに調査します。省略可能で複数回指定できるセレクターとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報に関する設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更履歴を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けるには `--before-id <entry-id>` を使用してください（2 つのカーソルオプションを併用しないでください）。`--limit` は 1〜500（デフォルト 50）を指定できます。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` は調査（census）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、調査結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が含まれます。プランを適用する前に、CLI と Console でそれらの ID、リビジョン、およびリソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行はキャンセル不要ですが、変更された試行や新たに開始されたアクティブな試行には再レビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリートの復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースや任意のファイルをデプロイするためのコマンドではありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作では、古いプランがより新しいオーナー状態を上書きできないよう、コンペア・アンド・スワップチェックに `expectedGeneration` を使用します。

- `omnitron --json infra ingress configure <host.json>` — 初回のみのイミュータブルなホストプロキシのセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測済みのジェネレーション、`ownerRevisions`、ならびに `recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングおよび実際の `nginx -t` 検証（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認（`preparedOwnerRevision` および初回のレガシー `takeover` に対応）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、シーケンス 1 の初回レガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開またはテイクオーバージャーナルの整合性を修復

マニフェストスキーマおよびテイクオーバーの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

計画されたメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に、検証と適用を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` に備えて、直前のジェネレーションとメンテナンス中のオーナーリビジョンを保持しておいてください。トラフィックの再開は、プライベートなレディネスチェックが通過した後に行ってください。Ingress の復元によって変更されるのはルーティングのみであり、アプリケーションプロセスやデータは変更されません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで維持されます。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は、Console と同じサービスおよびポリシーを使用します。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

パスワード入力、アカウントのページネーション、およびアトミックなロール変更については、[Console アクセス](./access.md) を参照してください。独立して検証されたホストピン、セッション所有権、および `Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録情報に署名します。署名済みの公開登録情報を書き出すには `--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンにおける有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウント一覧 |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更およびセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストのフィンガープリントの確認または明示的な信頼設定 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | 現在の呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有しているターミナルを閉じる |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対象の Console ファイルサービスを共有しています。`roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` などのコマンドを含みます。すべて `--json` に対応しており、検証付きのミューテーションには観測済みの `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` でアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` でノードペアの対応形式を調査できます。フラグ、使用例、所有権、制限事項、および復旧については、[ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認扱いとなり、必要なすべてのノードが停止を確認応答するまで CLI は異常終了します。リトライ、既存のアロケーションバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` の実際の動作
- [サービスリファレンス](./services-reference.md) — 各 CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI による同等機能
