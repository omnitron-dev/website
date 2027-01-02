---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで承認される内容を確認して、対応する運用ガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、およびマイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

お使いの環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を実行してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx)に準拠しています。一部のコマンドでは、公開済みパッケージに含まれるものよりも新しいコントローラーが必要になる場合があります。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧から選択した名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認すべき箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | CLI バージョンは、リモートリクエストの場合であってもコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | backend、owner、guardian の各行にあるパッケージと Git コミットを比較してください。backend のハンドオフにより、他のロールが以前のビルドのまま残る場合があります。 |
| 観測結果は最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間、およびオーナーエポックを確認してください。 |
| 実行中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルの表示幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ハイフン（`-`）は、その行に PID が提供されなかったことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンライン状態のプロセスであっても、依存関係の待機中である場合があります。 |

古いピアでは、バージョンや子プロセスが省略されることがあります。`not reported` は証跡の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールおよびアプリケーション世代を検査してください。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` で取得した名前を入力してください。このビルダーは読み取り専用コマンドのフォーマットのみを行い、入力した名前はブラウザ外に送信されません。生成されたコマンドは、対象となるコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、次に同じプロセスに対する 2 回の正常な観測を待機します。`reports` と `dev` は、ご自身のプロジェクト名とスタック名に変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測と観測の合間に代替プロセスがオンラインになることがあるためです。CLI は各プロセスの世代、PID、再起動回数に加えて、リリース、起動、およびインフラストラクチャの証跡を確認します。ID が変化すると、新しい 2 回一組の観測が開始されます。タイムアウトした場合、スタックは変更されません。

前提条件が不足している場合は、起動を決定する前に[計画された変更を検査](#stack-management)してください。リモート転送の場合は、操作内容を[デプロイメント記録](#trace-a-deployment)と比較してください。また、[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON を出力し、スピナーや装飾を抑制します |
| `--version` | CLI バージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、標準出力に `{ "ok": true, "data": ... }` という単一の結果を返し、エラー時には標準エラー出力に `{ "ok": false, "error": ... }` を返します。機械可読出力は明示的なアクション契約です。非対応のコマンドは**アクションの読み込みや実行の前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` で終了します。つまり、操作を実行したあとで出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されているコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。この場合、操作自体は完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは出力を検証し、終了前に標準出力と標準エラー出力をフラッシュするため、大量のログを別のプロセスにパイプで渡した場合でも出力が欠損することはありません。JSON の結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリース承認** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリのライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイのステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイメント** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web アプリ** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジーワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動することなく、プライベート SQLite にブートストラップ依存関係宣言を明示的に取得します。このコマンドには管理者権限が必要で、制限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーション単位のエラーを返します。グラフの読み取りは閲覧者権限でも利用可能です。アプリケーションや依存関係を再ビルドした後に更新を実行し、`project topology` または `topology show` でソースや取得時刻、カバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、前のリリースが稼働している間にそれらを取得できます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックに宣言された `capacity` ポリシーを、設定済み・準備完了・計画済みのレプリカ数と比較し、オプションで対象となる追加分をトポロジードラフトにステージングします。

`omnitron topology show <project> <stack>` は、設定済み、目標（desired）、および観測済み（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受け入れます。受け入れを行っても、実行可能な設定の変更やマイグレーションの実行は行われません。[トポロジーのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` で設定ファイルを選択し、`--daemon` でデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は、整合性が不明または不一致の場合に終了コード `2` で終了します。直接の `up` および `down` にはスタンドアロン構成のインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置換 {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合は、常駐モードのバックエンドのみを置換します。`backend abort <checkpoint>` は退役前の準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中のバックエンドを強制的に置き換えることを拒否します。起動選択の公開が中断された場合には、検証済みの後継を調停できます。パブリックバックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡してください。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を一切行いません。レビュー済みの復旧（`--review <sha256>`）を実行するには、明示的なモードが必要です。`--certified-source`（チェックポイント不要。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストール向け）、`--current-state`（チェックポイント不要）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` の両方を必要とします）のいずれかを指定します。検査によって誤って復旧が実行されるのを防ぐため、`--certified-candidate` なしで位置引数の `<checkpoint>` のみに `--review` を渡すと拒否されます。

`omnitron backend install <sealed-runtime>` は、アクティベーションを行わずに検証済みリリースを永続ストレージへコピーします（管理用レシーバーインストールでは `receiverRetentionProtocol: 1` を出力し、コピー前の予約チェックがコピー前に拒否した場合は `kind: 'runtime-copy-refused'` を含む `RuntimeCopyRefused` JSON を出力します）。`omnitron backend installation [--recovery] --json` は、起動選択、未完了のアクティベーション、および（`--recovery` 指定時は）復旧レコードを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間に限り、インストール済みのリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。固定のランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、復旧用の独立した管理ブートストラップを保持しつつ、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロック下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションがある場合は拒否します。通常のヘルプやバージョン呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返すことなくプライベート選択を読み取りますが、バックエンドの起動および移行時には引き続きシールドランタイム全体の検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールし、そのインスタンスに対して候補の CLI を実行してください。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

結果には、現在および提案されたリリースとマイグレーション範囲が示されます。`--check-return <selected-sha256>`（`--schema-plan` とは併用不可）を渡すと、1回の読み取り専用検査（`returnCheck`）で、デプロイ用と戻り用の両ランタイム、双方向マイグレーション、およびライブのコールドスタートインフラストラクチャプレビューが検証されます。また、その JSON では、直接的なコールド A→C 置換がサポートされている場合に `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に新しい配信またはレシート確認を必要とするユーザーサービスコントローラー管理下のアプリに対して `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）が報告されます。このチェックはアプリケーションがオンラインのまま実行できます。選択処理では、バックエンドとオーナーが停止した後、インストールロック下でこれらのチェックが再度実行されます。クラスター協調が無効化された独立管理下のワーカーは、両リリース間で SQLite マイグレーションレジストリ全体を比較します。コントローラー、登録済みワーカー、および確認された管理ロールを持たないインストールは、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、ライブオーナーとの互換性が保証されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー済みのコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用処理では、ジャーナルリビジョンを通じて、それらの所有された試行のみをキャンセルできます。候補は退役前に引き続き凍結されたチェックポイントを検証します。レビューによって復旧証明書が公開されることはありません。不明な結果や新しいバックアップ試行が存在する場合、移行はブロックされます。スタンドアロンのアップグレードはそのコマンド内で新たなアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` がプライベートの移行プランを記録します。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーおよびアプリケーションプロセスを維持したまま、そのプランを検証または適用／再開します。既存のバックエンドリリースは、更新されたガーディアン配下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` は、マスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロック下でそのプランを適用または再開します。ロールバック後は、`prepare <sealed-runtime> --from-plan <applied-plan>` により、元のランタイムと正確なデータベース履歴を確認した上で、同じ適用済み拡張を修正済みの候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、2つのシールドリリース間でのアップグレードまたはロールバックにおいて、その正確な適用済みプランを要求します。レガシーブリッジ、定義の変更、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張後のコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元のシールドリリース、実際のデータベース、および完全なマイグレーション履歴をチェックします。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションの適用や新しい拡張の承認は行いません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。これにより、ドレインや委任を行う前にオーナーが宣言したライフサイクルコントラクトが確認されます。互換性のないオーナーの場合は、計画的なオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後の復旧 {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動処理は同一ブート内の異常終了レシートを拒否します。生存しているアプリケーションを停止する前に、クラッシュの証跡を保全し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートの復旧プランが封印（シール）されます。クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID を、Node 以外のプロセスも含めてカンマ区切りのリストとして指定してください。このプランには、プロセスのライフタイム、ホストブート、設定されたサービス、コントローラージャーナル、および異常終了したオーナーのレシートがバインドされます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートのプラン／シールレコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりすることはありません。変更されたプランやレガシーな未封印プランでは、新たに準備を行う必要があります。

別途承認されたドレインの完了後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナーの識別子が終了していること、設定された両方のサービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルからなくなっていることが求められます。不明または不完全な観測結果がある場合、あるいは設定、ジャーナル、ブートセッション、またはプランが変更されている場合、復旧は拒否されます。古いオーナーソケットであることが証明されたもののみ削除できます。元の異常終了レシートはアーカイブされ、正常なシャットダウンであったかのように書き換えられることはありません。

macOS では、この証明は指定された識別子、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する格納機構がないため、そのコホートに一度も記録されずにすでにデタッチおよび再親付け（reparent）されたプロセスは確実に発見できません。独立して記録された子孫プロセスも含めてドレインを監査し、プロセス名検索が空であることを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けている間にもずれることがあるため、タイムスタンプが変化しても再起動の証明にはなりません。異常終了したレガシーレシートは、そのテキストが異なっていても明示的な調停が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま現在の UUID をバインドします。起動時刻テキストに基づく古いプランは再度準備する必要があります。真に正常なレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライター識別子は、その PID が生存している間は未確認のままとなります。診断情報でその不確実性が説明され、ネイティブの終了が確認された後にのみ復旧が進行します。

互換性のある置換オーナーは、アプリケーションを起動する前に、カーネルロック下で承認（acknowledgment）を一度だけ消費します。Linux では `flock`、macOS ではネイティブの `lockf` を使用します。ヘルパーが終了した後も Node はロックされたファイル記述子を保持し、プロセスが終了するとロックファイルの削除や古い PID への依存なしにロックが解放されます。また、永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合や中断された復旧から保護するためのものであり、同じファイルシステム UID を持つ別プロセスに対する証明（アテステーション）ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。この復旧コントラクトを持たない古いランタイムは、置換側が真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナークラッシュ後に無条件の旧バイナリロールバックを保証しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、および復旧](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update` は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリプランを記録します |
| `omnitron runtime update apply <digest>` | その厳密な SHA-256 プランを再確認して 1 回適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作を停止、開始、またはリプレイせずに、完全に観測された稼働中の候補を受理します |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 記録されたプランダイジェストに対して、ランタイム更新後に延期されたアプリケーションをプレビューまたは再開します |
| `omnitron runtime update reserve <directory>` | 実行中のサービスを停止せずに、候補の Console コンテナを事前割り当てします |
| `omnitron runtime update discard <directory>` | このインスタンスによって記録された未使用の Console コンテナ予約を解放します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウト内で開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の認定済みコミットをプレビューまたは適用します（何も変更されていない場合は、先行する `--dry-run` で検証・インストールされたランタイムと一致する準備済みプランを再利用します）。再利用可能なローカルビルドで追加のコンパイラ環境変数を許可リストに登録するには、`OMNITRON_DEV_BUILD_ENV` を設定します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能ファイルパスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件（readiness conditions）、およびリカバリの制限事項を確認してください。`pnpm exec xec update local-sync --review <digest>` が移行を実行し、一覧表示されたアプリケーションを再起動する場合があります。応答が中断された場合は、`pnpm exec xec update local-sync --status` で確認してください。不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。チェックアウトに変更がある場合は新しい準備が必要です。開発チェックアウトでは、その厳密なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は使用前にローカルで検証され、再ビルド、アーカイブコピー、CI リクエストは行われません。選択されたアーティファクトが無効な場合は、別のビルドへ静かにフォールバックするのではなく検証が失敗します。準備段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備処理は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子、パーミッション、所有権、および変更時刻（change time）を確認します。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になり、元のバイト列を復元しても証明は復活しません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけでは、検証のスキップは決して許可されません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その配下の子孫の後にディレクトリをフラッシュします。各フェーズは、失敗を返す前に受理された I/O の完了を待機し、インストールは検証と永続性が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく直列処理が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、`local-stage` はシールされたランタイムがインストールされるとすぐにインストールレシートを返します。`local-sync` はレビュー用に準備されたプランを返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、エラー、および `$OMNITRON_HOME/runtime/accepted-cleanup.json` からの `automatic` 受理後クリーンアップワーカーのステータス（`queued | started | deferred | complete`。`xec update local-sync --status` および `xec update local-auto --status` では `cleanup` としても表示されます。自動廃止では、受理されたオーナー引き継ぎが途切れていない連鎖にわたる場合にのみ `runtime/local-updates/` 内の不要なロール参照を解放します）を確認するには `pnpm exec xec update local-cleanup --status` を実行します。また、`$OMNITRON_HOME/runtime/releases/` 配下の参照されていないインストール済みランタイムを検査して廃止するには、`pnpm exec xec update local-cleanup --installed --status` または `--review <sha256>` を実行します（最新の 5 バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker 参照は保護されます）。中断後に再開するには `pnpm exec xec update local-cleanup` を実行します。クリーンなローカルコミットでは、`.runtime-build.lock` 配下の検証済みで凍結された `node_modules` ツリーが再利用されます（独立した `pnpm exec` チェックアウト間で動作し、厳格なネストされた `verifyDepsBeforeRun=error` の下で単一の追加サブパスエクスポート向けにシール済みワークスペースリンクを再利用し、リンク欠落や外部ハードリンクがある場合はペイロード読み取り前にフェイルファストし、macOS ではストア書き込み順に APFS クローンを読み取ります）。また、ビルド空き容量チェックは macOS のディスクイメージバッキングボリュームを自動的に検出します（1–8 GiB の範囲に制限された 1/64 容量下限を引き上げるには、`OMNITRON_DEV_CACHE_RESERVE_MIB` を使用します）。補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`（Linux の systemd とユーザーマネージャー `kind: 'user'` ポリシーの両方をサポート）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（独立した検証済みオペレーターを介して未確認の直接準備をシールします）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（受理された直接インストールまたは検証済みの履歴再配置の後に、古い `pending: 'prepare'` ジャーナルエントリを廃止します。不確実な適用には決して使用しません）、`xec update fetch <commit> ... --baseline-catalog <file>`（アーカイブダウンロードとリーダーロックを分離します）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`（割り当てられた Linux ディスク使用量を測定する読み取り専用 Pipeline を生成します）、`xec host-operator <commit> ... --user-pair`（`$OMNITRON_HOME/user-pair-operators/<review>` 配下に検証済みユーザーマネージャーアーカイブを登録します）、および `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（中断された GitHub リリース準備を制限付きレンジダウンロードで再開します）も含まれます。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みランタイムと更新レシートは、クリーンアップ全体を通じて引き続き利用可能です。

準備処理は、実行中の作業に対して読み取り専用です。そのプランには、更新の適用によってキャンセルされる可能性のある、ローカル所有の正確なバックアップ試行が明記されます。リストア、結果不明の操作、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックし、キャンセル成功として扱われることは決してありません。

準備されたアプリケーションの健全性（ヘルス）は、最終検証を通じて受理の最低基準（acceptance floor）となります。`apply` 時には、より悪化した健全性はアドミッションやプロセス変更の前に拒否され、レビュー済みプランがより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは維持されます。アプリケーション世代、構成、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューは、保持されたプロジェクトチェックアウトのゲートウェイ世代を検証し、拒否理由に型付き `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）を付与するため、不健全または未検証のピアサービスはゲートウェイ自体とは区別して報告されます（また、変更されていないライブ割り当て上の `probe-pending` は起動後の観測期限内に収束できます）。これによりワーカーのローテーションが以前のプランと互換性を持つようになるわけではありません。[実装と有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしてもプランは無効化されません。構成、起動順序、環境、リリース選択、およびオーナー／インベントリ識別子は引き続きバインドされたままとなります。

最終受理では、ロール、アプリケーション、健全性、ソース監視、保持された起動定義、Console、およびネイティブコンテナを単一の 15 分の期限内で観測します。明示的に保留中の起動またはレディネス観測は、そのバジェット内に収束できます。インテントの変更や外部所有権がある場合は即座に拒否されます。読み取りの失敗または観測期限切れの場合は、健全な可能性のある候補を自動的に廃止することなく `recovery-required` を記録します。レシートを検査して完全な稼働状態をリコンサイル（調整）するか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった時間予算を `details.timeoutMs` に報告します。サブシステムから保留中の観測情報が提供された場合、`details.lastObservation` がそのステージ、理由、および報告された PID を特定します。アップデートをオフラインで確認する際、同じ理由が `receipt.error` に表示されます。`console` の観測情報は保留中の Console パブリケーションを特定でき、`applications` の観測情報は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みのダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つプランは現在の Console およびアプリケーションがサービスを提供している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、構成、およびマウントされたビルドはプランと一致している必要があります。レシートには、割り当ての開始時刻と完了時刻が `consoleAllocation.target` に記録されます。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker の応答は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが Console の名前とポートを依然として保持したまま、launchd がサービスの停止を完了する場合があります。その場合、アップデートは `The canonical Console belongs to another allocation` と報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによってリカバリーがブロックされることもあります。オペレーター支援によるリカバリーをスケジュールする前に、`plan.consolePublication.containerId` の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを確認してください。サービス提供側の識別情報が確立されるまで、既存のコンテナとその構成を保持してください。

`d1068168` でビルドされたコーディネーターは、監視付きシャットダウンの後にどのコンテナがパブリック名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID によって解放します。Docker が応答を失った場合、リカバリーは同じリタイアメントレシートを使用してその ID を観測します。パブリック名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

アドミッション時に、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行せずに観測されます。その後、コントローラーはいずれのプロセスも停止する前に、新しいリカバリー証明書と変更されていない再起動インテントを要求します。新しいバックアップの試行またはアクティブなリビジョンの変更があった場合は、新たなレビューが必要になります。サービス提供中のコントローラーは、このアドミッション契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ処理を許可する前に、同じネイティブアップデートレシートを読み取ります。CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に、保存されたスケジュールが再開されます。保持されている間、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。未知のバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` はこの一時停止を報告します。その JSON の `admission` フィールドには、アップデートダイジェスト／フェーズ、あるいは証跡が欠落または無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、アップデートは自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解除の確認応答が失われると、レシートに `draining` が残ります。そのフェーズをリカバリーすると、アプリケーションを停止または復元することなく、同じプランのアドミッションのみが解除されます。`omnitron backend status` は引き続きすべてのアクティビティとリカバリーブロッカーを報告します。

すべてのスタックに保存済みの厳密なインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みのスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行がレビューされアクティブ化された後、再び `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランでそれらの再起動が対象となり、オーナーのロールバック用にアップグレード済みのバックエンドが維持されます。そのスコープとリカバリー契約については、[バックエンドの引き継ぎ](./backend-handoff.md)を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は検証済みファイルシステムスナップショット（`RuntimeArtifact`）に対して `assertUnchanged()` チェックを返し、ダイジェスト検証と最終的なシングルパス鮮度チェックの間で実行されるオプションの `readDetails` コールバックを受け取ります。スナップショットが変更されると証明は無効になります。これは実行またはアクティブ化のための永続的な認可ではありません。

## デプロイメントの追跡 {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作にリリース ID と受信者を照合してください。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択された発行者および固定されたプロジェクトとフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリーコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みアプリレジストリを実行します。 |
| 書き込み後の戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、戻し先リリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前にブロッカーを確認してください。 |

### 失われた応答のリカバリー {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` を使用して元の実行を検査します。調整はレシートを読み取ります。応答が欠落しているだけでは、受信者がすでに行動を完了したかどうかは判断できません。

- 選択されたリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションが確認されます。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止と一致させてください。
- 中断されたローカルアップデートについては、`omnitron runtime update resume-apps <digest> <project> <stack>` が、前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールの検査 {#inspect-an-interrupted-installation}

中断されたパッシブステージには、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測情報を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみをリタイアさせてください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたはその上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| ---------- | ---- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト：CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時：クラスターの master として構成 |
| `--slave [host:port]` | 初回実行時：slave として構成；master アドレスは任意 |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、CLI の終了ハンドラーではなくデーモンのライフサイクルに制御を返します。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナをグレースフルに停止します。テキスト出力のみを行い（開始前に `--json` および `OMNITRON_OUTPUT=json` を終了コード `2` で拒否します）、シャットダウンに失敗した場合やデーモンに到達できない場合は非ゼロで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、構成されたビルダーのキャパシティ、実行中およびキュー内のジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` をサポートします。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。必要に応じて登録済みの 1 つの `[project]` に絞り込めます。エージェントや CI クライアント向けに `--json` をサポートします。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ID を指定して単一のビルドジョブ（ゲート、進捗、最後のエラーを含む）を読み取ります。ジョブが完了するまでフェーズの遷移を監視するには `--follow` を渡します。`--json` をサポートします。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー内または実行中のビルドジョブ 1 件を ID 指定でキャンセルします。`--json` をサポートします。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

コンソールのデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ許可判定を読み取ります。`--json` をサポートし、拒否された場合は非ゼロで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：同じオーナーと保持されたコンテナ上でのアプリケーション再起動をレビュー |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受信側で 1 つの独立したアプリケーション（起動依存関係やマイグレーションなし）を追加する操作をレビュー |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーション拡張からの復帰をレビュー（結果のレビューは `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認 |
| `--recovery-release <id>` | マイグレーション済みスキーマへの書き込みが認定された復帰リリースをレビュー |
| `--recovery-run <uuid>` | リカバリリリースのネイティブ認定実行 ID |
| `--recovery-probe <commit>` | 認定されたアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加マイグレーションに対する監視対象アプリケーションおよび初回書き込み許可を検査 |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取り |

### `omnitron ping` {#omnitron-ping}

デーモンがソケットで応答するかをプローブします。終了コード `0` は到達可能、非ゼロはデーモンが停止しているか到達不能であることを意味します。テキスト出力のみを行い（`--json` および `OMNITRON_OUTPUT=json` は終了コード `2` で拒否されます）、構造化された生存確認には `omnitron --json status` または `omnitron --json health` を使用してください。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションのグレースフルなドレインは実行されないため、後で実行中のプロセスとオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、オーナーがアプリケーションを実行し続け、独立したガーディアンがバックエンドを監視します。カップルドモードでは、デーモンがアプリケーションプロセスも所有するため、デーモンに障害が発生するとアプリケーションも中断する可能性があります。OS による監視とアプリケーション監視はそれぞれ異なる責務を持ちます。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron service install` | OS による監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択したガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが検証済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）を監視します。`--recovery-review` は、互換性がなく拒否された直接オペレーターを置き換える際に先行する `prepared.json` の SHA-256 も受け付けます（隠しコマンドの `omnitron service system-seal` は未確認の直接準備を確定します）。 |
| `omnitron service receiver-completion --request <base64url>` | アップロードを再実行することなく、独立したインスペクター経由で保持された検証済みソースから未解決のパッシブレシーバーインストールを完了します。 |
| `omnitron service receiver-retention --request <base64url>` | 通常の後続インストール後に、以前のパッシブレシーバーステージから検証済みの重複した `source/` と `runtime.tgz` のみを破棄します。 |
| `omnitron service user-enrollment --request <input>` | 読み取り専用の Linux ユーザーマネージャー登録検査（`--json` 必須；リースチャレンジや変更は発行しません）。 |
| `omnitron service user-operator <operation> --review <digest>` | アクティブな Fleet リースの下で、認定済みの非アクティブな Linux ユーザーマネージャーオペレーターを受け取るか検査します（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 変更を発行することなく、アクティブな Fleet リースの下で Linux ユーザーマネージャーの提案を準備します。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 登録済みホスト上で検証済みオペレーターと Fleet ユーザープランをバインドします（または保持された承認を検査します）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | アクティブな Fleet リースの下で、承認された正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または監視（`observe`）します（隠しワーカー `omnitron service user-pair-maintenance --selector <hex>` がレビュー済みのゲートウェイ保留を処理します）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信遷移中にレガシーなパッシブステージングフェンスを検査または復旧します |
| `omnitron service recover-installation` | 中断された OS サービスインストールを検査または復旧します |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を確認します |

準備処理では、デフォルトで両方のロールが選択された確定済みランタイムに設定されます。`--owner-runtime` は、すでにインストールおよび検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを指定してインストールしてください。異なるインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境は、現在のシェルに存在しないシークレットを含めて正確に保持されます。無効な保存レコードがあると準備は拒否されます。インストールではランタイム操作ロックの下で厳密なロール一致が維持され、プロセスの停止とネイティブサービスの休止状態が必要です。PID が存在しないだけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行いません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれるファイル |
| ---------------- | ---------------------------------- | -------------------- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味はこれまでどおり維持されます。グレースフルな `omnitron down` は終了コード 0 で終了し停止したままになりますが、クラッシュまたは `SIGKILL` の場合は異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` が使えなくなるわけではありません。

カップルドモードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js`（2 つのランチャーを持つ 1 つのデーモンコードパス）を実行し、そのエントリーポイントが単一インスタンスの PID ガードを保持するため、両者が同時にバインドすることは決してありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストが更新されます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージインストールが再解決されます。CLI および RPC は、オンラインであることが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると監視対象のローカルアプリケーションの更新が有効になり、`--reuse-only <digest>` を指定すると再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカルワーキングツリーを起動して監視を継続します。1 回のみの実行には `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックに対しては、SDK 出力と現在のオーナー世代を記録された更新レシートと比較します。`--explain` はオーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン/ツリー、ロックファイル/入力、解決された SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルオプション `--json` をサポートします。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに影響を与えずに、変更されていない承認済みレジストリ SDK 上での 1 回の新しい `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を確認します。リポジトリのオブジェクト形式に一致する、完全な小文字の SHA-1（16 進数 40 文字）または SHA-256（16 進数 64 文字）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中のまま保持するには `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認済みの起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で、現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを使用して、レビュー済みのフリーズされたレジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。事前の SDK レシートがない初回移行では、`plan.before.rollbackPatch` の下にコミット済みの正確な `@omnitron-dev/prism` パッチを 1 つロールバック用に保持できます。異なる pnpm を固定しているピアローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください） |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイト列と依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイル所有権が検証された保持済みの移行状態と、ソースアプリケーションが停止していることが必要です。`--stack` を指定すると、指定されたローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていなかった出力や、無関係な編集の上書きは拒否されます。リカバリはバイト列とバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであると報告します。ソースや依存関係が変更された場合、ビルドが不完全な場合、または古いチェックポイントである場合は、`sdk dev` で再ビルドする必要があります。検査によってアプリケーションのインストール、ビルド、または再起動が行われることはありません。

確認済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、承認された一連の `local-sync` ランタイムアップデートによって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` が物理的な `root` に解決され、サービス中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、照合、移行を認可したりすることはありません。また、中止されたプラン、ロールバック、通常の stop/start、`preservationRenewal`、または変更されたチェックアウトによって発行されることはありません。SDK の保持中、進捗行は完了した通常ファイル数、シンボリックリンク数、および論理 MiB を最大で 2 秒に 1 回（および `verify` 時に 1 回）報告します。

SDK の監視にはファイルシステムの監視に Xec Loader を使用します。Omnitron 0.4.9 以降、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない、または範囲外の監視ルートは明示的なエラーを発生させます。アトミックセーブは検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待ちます。
[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` は古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（プロジェクトは省略可、`--stack <name>`） | 設定された依存関係とカバレッジ警告を表示します。グローバルオプション `--json` をサポートします |
| `omnitron project list`（エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*とは、プロジェクト内の名前付き環境（代表例: `dev`、`staging`、`prod`）です。スタックは、プロジェクト内のアプリのサブセットに対してデプロイとインフラストラクチャの適用範囲を限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトにまたがる全スタックの一覧を表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイ確認の待機も可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、およびアプリごとの最新のリモート転送観測結果（操作 ID および該当する場合はリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前に読み取り専用の前提条件チェックと計画された変更を確認します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理者による[保持済みコンテナの観測結果](#revalidate-local)のプレビューまたは確定を行います（`--checkout-restart` は、チェックアウトゲートウェイの再起動リカバリ導入前のローカルバックエンドを橋渡しします）。アプリケーションは、検出されたときの停止または実行中の状態のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | コンテナが保持された実行中のローカルワーキングツリースタック上で、管理者による[ローカルゲートウェイの Lua リロード](#reload-local-gateway)のプレビューまたは確定を行います（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定済みストアから不足しているリリースを取得し、ターゲットの受け入れ条件を確認して、ローカルまたはリモートスタック上にアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` を指定した場合、`--add-application` / `--return-expansion` によって単一アプリケーションの拡張を適用または差し戻します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、そのリリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確定済みクラスター停止内のノード上で、保持されたリリースを再開します。部分的または未確定の結果となった場合は 0 以外で終了します。各ノードの詳細は `--json` 出力で確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではアプリケーションとコンテナを停止し、ボリュームを保持します。`--keep-infrastructure` を追加すると、コンテナと所有権を保持したままアプリケーションのみを停止します。実行時も同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイム詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効になり、選択済みのリリースが保持されます。バックエンドまたはオーナーを再起動しても自動的には再起動しないため、明示的に `stack start` を実行してください。どちらの停止モードも同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードでは、破壊的なフォールバックを受け取る代わりに準備処理がブロックされます。[確定済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後の対応 {#revalidate-local}

同じコンテナが再び正常になったものの、観測された世代が変化した場合、管理者は実行中のバックエンド上でその証跡をレビューできます。これには、自身のインフラストラクチャを所有する登録済みローカルスタック、保持された割り当て、および既存の保持起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確定するかどうかを判断する前に、`data.launch` を確認してください。

| 変更内容 | `data.launch` | 確定時の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存済みの起動承認が現行のまま維持されます。 |
| ネイティブ観測結果のみが異なる | `renew` | Omnitron がその観測結果を使用して承認を更新します。 |
| 新しい証跡から前回の起動を再現できない | `separate-review-required` | 監視システムが新しい観測結果を受け取ります。保存済みの起動承認は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確定するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換わっている場合や、オーナー、設定、または Ingress バインディングが変更されている場合は、確定がブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールをリロードする {#reload-local-gateway}

ゲートウェイコンテナが保持され、独立して所有されている実行中のローカルワーキングツリースタックでは、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD・Git インデックス・ライブマウントされたファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、64 文字の SHA-256 `digest` とともに `operation: "reload"`（以前に確定されたリロードがモニターの整合待ちであるだけの場合は `"adopt"`）を返します。`--review <digest>` を指定して確定します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信し、同じマスタープロセス配下で置き換えワーカーの起動を待機して、`launch` が `renew` の場合にのみ保存済みの起動承認を更新します。確定中に RPC の確認応答が失われた場合、CLI は `outcome: "unknown"` を返して 0 以外で終了し、自動リトライは行いません。次の操作を行う前に、スタックとプレビューを再度確認してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止と組み合わせて `--retained-stop <uuid>` を使用してください（アクティブなインフラストラクチャモニターが動作していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` において `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互排他であり、`--retained-stop` は小文字の v4 UUID でなければなりません。保持されたすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際も、同じコミットと停止 UUID を維持してください。プレビューおよび確定では `savedStart: null` および `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままになります。ゲートウェイのレシートは、SDK、バックアップ、またはデータベースマイグレーションを認可するものではありません。

### インフラストラクチャを保持したまま再起動する {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動を検査します。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストをその同一の起動に指定します。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースの受け入れ条件とネイティブインフラストラクチャの証跡が再チェックされます。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムまたはインストールパスの変更により以前のダイジェストが無効になり、再度のレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これを暗黙的にリコンサイル（reconciliation）へ置き換えることはできません。明示的な `--infrastructure reconcile` は、個別にレビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動の前、または環境を変更した後には次を実行します。

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したことを意味し、作成やダウンロードが計画されている場合があります。`1` はブロッカーが見つかったことを意味し、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックが成功しても、データベースマイグレーションやアプリケーションの起動が保証されるわけではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナ所有権、仕様の変更、ヘルス、イメージおよび名前付きボリュームの利用可能性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト設定はデーモンが読み込んでいる設定であるため、プロジェクト設定ファイルを編集した後は再読み込みしてください。

### 停止中のスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側に対するパブリックなホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け取り側での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止中スタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すことで、その配置が記録されます（確定すると `stack confirm-start --journal-run <ids...>` で起動します）。 |

配置の決定によって移動先が特定されます。起動後はランタイムのヘルスとアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリケーションのライフサイクル {#app-lifecycle}

`omnitron watch` は、1 つのアプリケーションに対するソース監視を制御します。登録状態を確認するには `omnitron watch status <app>`（存在する場合は `Source build <state> · attempt <N> · accepted <N|none>` を出力）、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理されている**すべて**のアプリに対して実行されます。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果としてのアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定したアプリを起動します。フリート全体を対象とした起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定した bootstrap アプリケーションの監視対象の子プロセスを順次リロードし、最初の子プロセスの失敗、ID 変更、または 30 秒のヘルスチェックタイムアウトで停止します。クラシックアプリケーションは再起動します。現在の一括コマンドは完全な再起動を実行します。 |

`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用すると、リクエストを 1 つのプロセスグループに限定できます。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録された起動定義を使用します。2 つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全な名前を選択する必要があります。登録されたハンドルが存在しない場合、`start` と `restart` は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前を指定した起動でデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、構成済みのスタックも起動できます。管理されているすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージや接続の切断が発生した場合は、闇雲にリトライせず、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御します。有効なスタック内でアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動やブート時のリカバリーによって、そのアプリケーションが再び起動される可能性があります。停止が成功したというレシートを、ポートやワークロード ID が置き換え用に空いたままになる保証として扱わないでください。`stack stop` は**スタック全体**に対する永続的なインテントを記録します。兄弟アプリケーションをアクティブに保ったまま 1 つのアプリケーションを除外する用途の代わりにはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクル API ではその保証はまだ公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに 1 行、続けてトポロジープロセスごとに 1 行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決されたエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを作成します。既存の設定を上書きするには、確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を作成します。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定を保持したまま終了ステータス `130` で終了します。非対話的に置き換えるには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)向けの独立した機能を選択できます。既存のワークスペースについては、[登録手順](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジーの 1 つのエントリであり、そのうちの 2 つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの 1 つの PID が出力されるため、稼働中のワーカー数も `transform (worker) ×2` のように表示されます。その数がトポロジーの宣言値から乖離している場合は黄色で `×1/2` のように表示され、`doctor` も同じ乖離を検出結果として報告します。

`RST` は、その行の再起動回数をカウントする対象がない場合に `0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しており、プールはスーパーバイザーの子ではないため、プール行については追跡されていないことを示すのが正確な表現となります。`0` にしてしまうと、「一度も再起動していない」状態と「カウントされていない」状態が見分けられなくなるためです。

`UPTIME` は、その行に PID が表示されているプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1 週間稼働しているアプリの下で 1 時間前に再起動した子プロセスの場合、1 時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前付きのノードは、認証済みメッシュ経由でクエリされます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクター単位の障害については `snapshot.unanswered` を確認してください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であるか、ホストの時計が進みすぎていることを示します。その場合でも、JSON には成功したすべての測定値が含まれます。

スタックの起動でも結果が JSON で公開されます。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままとなります。リクエストを繰り返す前に、スタックおよびデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスが使用されます。準備、クラッシュリカバリー、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。`[app]` を省略すると、デーモン自身のログを読み取ります。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーム表示します |
| `-n, --lines <N>` | 最新の N 件のエントリを表示します（デフォルトは `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定します。完全一致させる場合は `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルターします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動的にフォールバックします） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースコミットの状態を表示します |
| `--node <name-or-id>` | 登録済みの 1 つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境での診断には、完全なアプリケーションハンドルを使用してください。

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は同時に指定できません。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを示すものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブ状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づく、デーモンおよびアプリケーションの複合ヘルスレポートです。`[app]` を省略するとデーモン全体のサマリーを表示します。`--json` をサポートしており、全体のステータスが degraded または unhealthy の場合は 0 以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットを表示します。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルコントロールプレーンの PostgreSQL プロファイルを使用して、集計待機時間、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ／スキャン回数を調査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console で、メトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` と `--receipt` には小文字の UUID v4 が必要であり、互いに組み合わせたり `--dry-run` と組み合わせたりすることはできません。重複した `--scope`、`--review`、`--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` および／または `public.logs`）内のすべてのアプリケーションに関する該当履歴が（同期されたコピーも含めて）完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま残ります。リセット後にキュー内のエントリや新しいエントリが表示される場合があります。

同じセッションとスコープ内で 2 分以内に `--review <uuid>` を指定して 1 回確認してください。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確認レスポンスが失われた場合、CLI は終了ステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告したヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが生存していることや HTTP 200 を返すことだけでは、失敗したアプリケーションチェックを上書きできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには、`omnitron --json health-check [app]` を使用します。人間向け出力モードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合に終了ステータス 1 で終了します。JSON 出力には個別のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナーと登録済み SSH ホストをスキャンし、レジストリにまだ追跡されていない Omnitron 管理のプロセスやコンテナーを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中の bootstrap アプリケーションで宣言されている 1 つのプロセスプールのサイズを変更します。プロセス名の指定は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数である必要があります。固定プールでは、1 から設定された `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを指定できます。自動プールでは、宣言された初期サイズが最小値として維持され、設定された最大値（省略された場合は初期サイズの 4 倍）が使用されます。

これにより、再起動するまでのランタイムメンバーシップが変更されます。アプリケーション設定自体は書き換えられず、再起動すると宣言されたサイズに戻り、自動スケーリングも引き続き有効です。結果には、選択したプールの観測カウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測値、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、リトライする前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を1パスで検査し、問題を特定する根拠とそれを修復するコマンドを報告します。

デーモン経由ではなくデータベースを直接読み取ります。スキーマが失われた状態のデーモンでも、RPC には問題なく応答してしまうためです。

**検査対象。** 検出された各項目の `id` は発生元の領域名で始まるため、以下の表は出力で使用されるリストと一致しています。

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集計しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および宣言しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量、および Linux RAID または NVMe の健全性。[ストレージアラートの確認](./diagnostics.md#host-storage-health)を参照してください。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ/MinIO の容量マージンおよびジョブポリシーの網羅状況（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、スタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、保留中のマイグレーション、`public.logs` および `public.metrics_samples` のテーブルサイズ/肥大化（最古の行の経過時間および `omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているかどうか、またそのプロキシがデーモンに到達できるかどうか |
| `logs` | 1つのメッセージがその日のエラーの大半を占めている状況、単一メッセージではないものの繰り返しが大半を占めている状況、行の二重保存、無制限にリトライされている操作 |
| `alerts` | 条件式が絶対に発火しない有効なアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているかどうか |
| `project` | 登録済み全プロジェクトの設定（デーモンではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびデーモンがこのホスト外から到達可能かどうか |
| `doctor` | チェック自体の失敗（検査の抜け漏れがサイレントにならないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力を返します（下記参照） |
| `--volumes-only` | マウントされたボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出します） |
| `--compare-volumes <file>` | 現在のマウントボリュームの観測結果を、保存済みの `--volumes-only` JSON スナップショットと比較します |
| `--storage-job <file>` | ローカルの `StorageJobPolicy` JSON（`<= 128 KiB`、呼び出し元所有、リンクおよびグループ/その他への書き込み権限なし、`--compare-volumes` とは排他）を、領域を予約したり書き込みを検証したりせずに `OmnitronInfra.observeStorage()` と照合してチェックします（`data.jobCoverage`、`writeVerified: false`、網羅が不完全な場合は `infra.storage-job` を検出） |

重要度が `error` の項目が1つでも検出された場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題なし」が意味すること。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できなければ5つのチェックが実行不能になり、デーモンが応答しなければ7つのチェックが実行不能になります。このセクションがなければ、サイレントな検査漏れとクリーンな結果が同じように表示されてしまい、運用者を正反対の判断に導くことになります。

`--json` では、同じ区別が次の2つのフィールドで表されます。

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

`ok` は「何も見つからなかった」こと、`complete` は「すべてを検査した」ことを意味します。`ok` だけを参照するゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` エントリには、そのチェックが報告するはずだった `id`、または1つのチェックが複数の結果を報告する場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておく価値があります。デーモンは読み込めない設定に対して、アプリなしで起動するのではなく起動自体を拒否するため、この検出結果はそのプロジェクトのディレクトリで `omnitron up` が失敗したときに得られる情報と同じものになります。このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。数時間前に読み込んだ設定を保持しているデーモンには、その後にファイルが編集されたかどうかが分からないためです。

### `omnitron storage roots` {#omnitron-storage-roots}

任意のコントローラーストレージの一括予約に使用するインスタンスローカルのファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシード可能です）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象にする場合は `--native` を追加します。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートによって[コントローラーメトリクスのリザーブ保護](./observability.md#virtual-host-reserve-protection)も有効になります。[ストレージルートと一括予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

公開されているサービス、メモリの内訳、保留中のリクエストなど、アプリの詳細な診断を行います。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリやサービスの代わりに、ライブの DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフの形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを指定したトークンとその閉包のみに制限します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON 形式に見える場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、アプリごとのオーバーライドをマージした後）を表示します。シークレット値はデフォルトで伏字になります。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で同じ[ロールおよびプロセスチェック](#check-a-running-node)を使用できます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポートは `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みのリモートを一覧表示します |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナー観測結果、アプリケーションプロセスを検査します（`--health` を渡すと、制限付き失敗コードを含む現在のデーモン/アプリのヘルス情報も含めます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集計・操作を行います。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータスを表示します |
| `omnitron fleet health` | フリート全体のヘルス状態を表示します |
| `omnitron fleet metrics` | フリート全体の集計メトリクスを表示します |
| `omnitron fleet list` | ハートビートの鮮度およびアクティブな配置保留（placement-hold）リビジョンとともにフリートメンバーを一覧表示します |
| `omnitron fleet drain <member-id> [--apply]` | 指定したエンドポイントに対する配置保留をプレビュー（デフォルト）または設定します。実行中のプロセスは稼働したままになります |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが最新（`<= 30s`）でリビジョンが一致している場合に、配置保留をプレビューまたは解除します |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマークします（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 以前に公開されたローカル静的アセットプールを、ピン留めされたリクエストおよびレシートのバイト列と照合して検証します |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、Linux システムの直接遷移と保存済みのロールバックブートプレビューを観測します |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システムの遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）を実行または検査します。`observe-external` では、未試行の schema-5 プラン上で独立して完了した直接インストールを照合するために、ホストの受け入れ済み `runtime update status --journal` レシートダイジェストの `--review <sha256>` が必要です |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 置換を開始せずに、独立して検証されたオペレーター経由で未確認の Linux 直接準備をシールします |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 独立したインストール済みインスペクターを使用して、未解決のパッシブレシーバーのインストールを完了または検査します |
| `omnitron fleet rollout user-enrollment <file>` | `userDeploymentPolicy` を構築する前に、登録済みの Linux ユーザーマネージャーを読み取り専用で検査します |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 有効化を行わずに、レビュー済みの Linux ユーザーマネージャーオペレーターアーカイブを配置または検査します |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 登録済みの Linux ユーザーマネージャーを観測し、別途承認するためのプランを返します |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | レビュー済みのユーザーマネージャープランを、適用せずに登録済みレシーバーへ配信します |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 承認済みの正確なユーザーマネージャーコマンドを1回実行（`execute`）または観測（`observe`）します |

登録済みの Linux システムについては、[配信と遷移](./cluster.md#linux-system-delivery)の手順に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定された権限、理由、リースの鮮度、エポック、およびレシーバーフェンス付き操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作を行うには、デーモン設定で `cluster.enabled: true` を設定する必要があります。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または stdin を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けに明示的に stdin から入力します |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [制限付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1 つの Vault JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`）をアトミックに実体化またはローテーションします |

`secret sync-probe-netrc` は、選択されたアクティブなローカルコントローラーに接続し、Vault の読み取りを 1 回実行します。そして `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、`:` は拒否）を検証し、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルと親ディレクトリを `fsync` してから、`health.netrc` を所定の位置へアトミックにリネームします。シンボリックリンク、ハードリンク、管理対象外のファイル、不正なモードや UID、4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合は `.{name}.pending` が残り、運用者が終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドするのではなく、親ディレクトリを読み取り専用でコンテナにマウントしてください。

デーモンは暗号化されたエンベロープを SQLite 状態ストアに保存します。従来の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンが Vault への書き込みを所有しており、拒否された RPC 書き込みがファイルを直接変更するフォールバックを行うことはありません。

値を省略すると、ターミナル上でエコーなしに入力できます。または stdin から安全なソース経由で渡すこともできます。入力の上限は 64 KiB で、末尾の LF または CRLF は 1 つだけ除去されます。空の入力や、位置引数と `--stdin` の競合する指定は拒否されます。位置引数での値指定は互換性のため残されていますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が必要な場合にのみ使用してください。

参照は、たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のようにプロジェクト設定内に記述してください。参照を使用することで、どのアプリケーションがその値を受け取るかを制限できます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に記述しないでください。保存時の暗号化を行っていても、Vault のパスフレーズ、状態のバックアップ、およびホストアカウントの保護は引き続き必要です。

リモートデプロイメントでは、認証情報をコマンド引数に埋め込むのではなく、Xec の SSH stdin チャネルを通じて解決済みの設定とマイグレーション環境を送信します。これらの操作も引き続き既存のデプロイメントリースによってフェンス保護されます。ノード設定はプライベートファイル (0600) に実体化されるため、アプリケーションはコントローラーから独立して再起動できます。なお、そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力には共通の診断用リダクターが使用されますが、アプリケーション自体もシークレット値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的に再試行されません。再実行するかどうかを判断する前に、台帳を確認してください。

## デプロイメント {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みのシングルステップデプロイメントパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対して検証されます — [デプロイメントレシートの検証](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

ビルド済みリリースを `omnitron stack start <project> <stack> --release <id>` で直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合は、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` と `omnitron rollback` は拒否コマンドとして維持されています。従来のアプリ単位のパスでは、要求されたバージョンのインストールも以前のアーティファクトの復元もできなかったため、アプリケーションを変更せずに非ゼロの終了コードで終了します。対応する RPC ミューテーションも、データベースやプロセスを変更する前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを、配布や起動を行わずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor Hidden Service の onion アドレスを表示するか、特定の `[project]` および `[stack]` に絞り込んで表示します。グローバルオプションの `--json` に対応しています。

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
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、ボリュームは保持します。レガシーな `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してローカルコンテナまたはリモートノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録されたスタック所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。プログラムごとの台帳を伴う準備済みローカルリリースマイグレーションには `--release <id> --ledger <file>` を追加してください。スタンドアロンエコシステムで `--stack` を指定しない場合は、ワークスペースの `pnpm run migrate` スクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有されているコンテナを再作成します。 |

直接的なインフラストラクチャの変更には、スタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナをプロビジョニングまたは削除してください。登録済みノードには、クラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義と現在のリビジョンを確認します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きすることなくレビュー済みリビジョンを置き換えます |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 実行せずに、安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけクレームして開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了済みの作業を再実行せずに、レビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずに、リモート起動レシートを確認します |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、保持された出力、および任意のシェルレシート検証結果を確認します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の完了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはデータであり、ソースの置換文字列ではありません。失敗、キャンセル、および中断された実行では、status コマンドの終了コードが非ゼロになります。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのOnion IDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言されたMinIOバケット、Torキー、およびデーモン状態を巡回して取得します |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へ復元します |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモンで [スケジュール済みデータベースの除外](./configuration.md#scheduled-database-exclusions) を設定します。`omnitron backup schedules` は手動バックアップのみが可能なデータベースを特定します。そのJSON出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` は、引き続き選択されたデータベースを取得します。

リソースのバックアップには、プロジェクトとスタックを明示的に指定してください。アプリケーションの書き込み側（writer）が停止している間に保持されたインフラストラクチャも、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変IDを使用します。アーカイブインデックスにはプロジェクト、スタック、バケットが記録されます。復元時は別のスタックを選択するのではなく、利用できない元の場所（オリジン）を拒否します。オリジンメタデータを持たないレガシーアーカイブでは、適格なローカルターゲットがちょうど1つだけ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成および復元には管理者権限が必要です。CLIクライアントとConsoleクライアントは `OmnitronBackups` Netronコントラクトを共有します。`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットの一覧や失敗を含め、各ターゲットを独立して報告します。受信側のデーモン上でプロビジョニングされたリソースを対象とし、リモートデーモンへは自動的に連絡しません。MinIOバケットの一覧は、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベート認証情報ディレクトリを所有し、認証情報がホストコマンドの引数に現れることはありません。スナップショットは転送およびアーカイブ検証が完了した後にのみ公開されます。コピー中のインベントリの変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。フルパスはサービス横断でのアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、書き込み側を静止（quiesce）させてください。復元はアーカイブされたキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。復元が中断された場合は、書き込み側を再開する前に復元先の状態を調整してください。

データベースダンプは、プライベートなステージングファイルと、ローカルプロセス・圧縮・ファイル書き込み・公開に対する単一の期限を使用します。デフォルトのデータベース転送バジェットはダンプまたは復元あたり30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy) の説明に従って各デーモンで設定してください。出力先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容と格納ディレクトリが同期されます。公開またはインデックス登録を確認できない場合は、完了済みの出力先ファイルが保持され、エラーにそのファイルと不確実性の内容が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLiteインデックスが同じIDとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがそのアプリケーションのデータを復元できるかどうかを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、0以外のCLI終了ステータスを返します。復元およびスケジュールの変更操作には肯定的な確認応答（positive acknowledgement）が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを表示します。以前に失敗したスケジュール済みパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新の結果と並べて、有効なデータベース転送バジェットと `databaseFreshness`（`source: 'postgres-index'` として、インベントリ登録済みのローカルPostgreSQLデータベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `unreachableStacks` と `inventoryIncomplete` も含み、これらは `omnitron backup list` にも含まれます）を報告します。`--json` も同じ診断データを返します。バジェットが期限切れになった場合は失敗した操作となり、部分的な成功バックアップになることはありません。PostgreSQLの復元は個人の `psql` スタートアップファイルを無視し、最初のSQLエラーで停止します。SQLエラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックしません。つまり、復元は単一のトランザクションではありません。再度復元するか別の方法で復旧するかを決定する前に、書き込み側を停止したまま出力先を確認してください。

ローカルのDockerクライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各PostgreSQLダンプまたは復元に適用されます。S3転送およびTorアーカイブには別の制限があります。データベースごとの上書き設定および検証済みのコンテナ内exec終了処理は実装されていません。

### 1つの操作の検査と調整 {#backup-operation-recovery}

**Omnitron 0.4.13から利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用し、個別のCLIジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよび復元の試行を一覧表示します。完全なUUIDを指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルと調整には管理者権限と検査時点の正確なリビジョンが必要です。古いリビジョンを指定した場合は、新しいリビジョンを取得してアクションをやり直すことなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプや復元を繰り返すことはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの確認応答を待機します。調整が成功しても **failed** のバックアップが返される場合があります。これはアーカイブが作成されたのではなく、停止した実行が確認されたことを意味します。未完了または不明な結果の場合は、0以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSONエラー内に完全なレシートを含めます。未レビューの試行はリソースの占有（claim）を保持します。どちらのコマンドも、作成が確認されていない不完全なアーカイブを昇格させたり、コンテナIDを捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れとなったデータベース転送にはコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対処する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確定します。`unknown` レシートは期限が経過し、実行の調整がまだ必要であることを意味します。操作UUIDは、転送フェーズおよびアーカイブバイト数を含むデーモン診断情報とレシートを関連付けます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、対応するスケジュール済みパスまたはデーモンエラーを確認してください。

### 状態不明バックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13から利用可能です。** エグゼキュータの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功した・失敗した・停止したのいずれをも主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビュー済みリビジョンを元のレシートに記録します。状態は `unknown` のままであり、完了の証拠や認定済みアーカイブはありません。既存のアーカイブおよび未解決のステージングファイルはそのまま残ります。古い操作IDを再実行することはできません。**新しい**バックアップIDはそのデータベースの占有を取得できますが、そのリソースに対する復元やその他の副作用は、ネイティブの調整によって古い実行が停止済みまたは不在であることが確認されるまでブロックされたままになります。コントローラが依然としてその試行を所有している間、またはランタイムのハンドオフを準備している間は、レビューを拒否します。`backup operations` は引き続きレビュー済みの不明な試行を表示します。

終了ステータス0は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを確認してください。キャンセルと調整には、それぞれ独自の結果チェックが維持されます。

このRPCより前のコントローラに対しては、`--offline` が同じ操作ジャーナルを使用します。これには、すべての管理対象サービスが通常のライフサイクルを通じて停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。この経路を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラでの通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイム選択、バックエンド置換、およびリカバリは、その履歴と復元制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを維持する必要があります。これは受入判定（admission decision）であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。実行中の取得、復元、およびスケジュール済み保持処理はバックエンドのハンドオフをブロックします。準備処理はスケジュールの受け入れを一時停止し、中断されたハンドオフは永続化されたスケジュールを再び有効化します。

Omnitron 0.4.9では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（排他制御）されます。アーカイブの削除は非同期で行われるため、大きなファイルの削除によってRPCやハートビートが停止することはありません。1つのアーカイブに対する復元と削除は直列化され、独立したアーカイブ同士は独立したまま維持されます。削除は、そのファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告されたIDを確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイルがすでに存在しない場合があります。一覧表示が暗黙的にその削除を完了させることはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Podを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイのために物理マシン / 仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list` (エイリアス `ls`) | 登録済みノードと最後に観測された接続状況を表示します。`--json` を指定すると `data.nodes` 内に完全な ID が返されます。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>` (エイリアス `rm`) | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略時は全ノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 未検証の履歴メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用します。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測を行っていないことを意味します。同じコマンドは旧バージョンのコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザーおよび CLI ツールは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key** と表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧のために保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明を受理します。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を指定できます。1 ページには最大 256 エントリ、2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を使用し、`--after`、`--through`、`--epoch` で処理を再開できます。確認応答（acknowledgement）が失敗した場合は、同じカーソルで再試行してください。完了した修復を繰り返し実行しても、新しいサンプルは作成されません。

ソースは照合プロトコルをサポートしている必要があります。未検証エントリがない旧バージョンのノードは no-op として応答します。欠損のある旧バージョンのノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドは暗黙的に SSH コードを実行することはありません。[履歴照合](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` フラグ {#omnitron-node-add-flags}

| フラグ | 必須 | デフォルト |
| ---- | -------- | ------- |
| `--name <name>` | はい | — |
| `--host <host>` | はい | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（または `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 非表示のターミナルプロンプト、またはパイプからの読み込み |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` を使用すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み込まれ、末尾の 1 つの LF/CRLF が削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に属します。そのため、既存の鍵認証ノードは `--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` を指定すると、このインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます（必要に応じて自動起動設定を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモン向けに単一の Console ライフサイクルを提供しています。起動時には、稼働中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーが使用されます。ステータス確認と停止は Docker を独立して検査するため、バックエンドに障害が発生しても Console の停止が妨げられることはありません。レビュー済みのランタイムアップデートがアクティブな間は、そのレシートが終了状態に達するまで Console の変更が予約（ロック）されます。これらのローカルライフサイクル操作では、macOS/Linux ネイティブのロック機構が使用されます。

5 つのコマンドはすべてグローバルな `--json` に対応しています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。起動時は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、停止時は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。開く操作（open）ではシステムのブラウザーランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（例: デーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したものの、システムブラウザーを開くなどの後続ステップが失敗した場合）を区別します。applied という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` で確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント用の MCP stdio サーバーを起動します |
| `omnitron kb index [--full]` | ナレッジベースのインデックスを再作成します（`v0.4.48` では `--watch` もパーサーに受理されますが、単発の再インデックスを実行して終了します） |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモン到達不能、認可/RPC エラー、設定エラー、ゲート失敗またはブロッカー） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` での `OmnitronCluster` 利用不可、または不完全な `stack diagnose` / `release status` の証跡 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — あらゆるスクリプト可能なチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目しているパターンに絞ってフォローします。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を渡している点に注意してください。
- **`up` の前に `omnitron status`** — すでに実行中のものを確認することで、意図しない二重起動を防ぎます。
- エージェントワークフローでは **`omnitron --json`** を使用 — スタイル付きの出力は安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` はプロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイと並べて、現在のスタック状態、ノードの到達可能性、およびアプリケーション数を確認できます。`--json` でも同じ証跡が返されます。終了コード `2` は現在のリリース ID が未報告である場合を含め、不完全な応答を示しており、「何もデプロイされていない」という意味として扱ってはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを保証するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。アプリケーションを再起動したり、起動証跡を変更したりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドも可視化されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストールまたはロードされたすべてのコードの証明にはなりません。この操作は閲覧者（viewer）も利用可能であり、ノード、アーカイブ、および時間の制限によって制約されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードをボールトに保存し、`--show` および `--census` はその状態を確認します。`--remove` にはアカウントIDが必要です。ロールモデルとツールの実装はプロジェクト側で提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを直接照会します（コンテナの環境変数を読み取らずに、トランスポート、データチャネル、コマンド、JSONの各エラーを区別します）。`on --minutes 15` は期限付きロックを設定し、`off` はロックを解除します（停止中のゲートウェイとコンテナ検査の失敗を分離して扱います）。レビュー済みのユーザーペアによるメンテナンスアクション `review`、`hold`、`verify`、`release` を実行する場合は、`--user-hold <hex>` と `--json` を指定します（`--minutes` の指定は不可であり、スタックの選択済みリモートリリースおよび登録済み受信者に厳密に固定されます）。 |
| `omnitron remote restart <alias> <app>` | 登録済みリモートデーモン上の指定したアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールド済みLinuxビルドを取り込みます。同一のインポートでは、イミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Nodeバージョン、およびダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` は全ノードの検証完了後にプランを送信します。`--wait` は検証または有効化の完了まで待機します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を、計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプラン（`Selection revision at preflight <N>` / `preflightSelectionRevision` を含む）と各サーバーの結果を読み取ります。進行を追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（新しいシールド済みコミットに対して照合する場合は `--superseded-by` を使用してください）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 登録済みLinuxシステムの配信、受信側の取り込み・完了、準備のシーリング、およびパッシブなステージフェンス復旧を行うコマンド群です。[Linuxシステム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linuxユーザーマネージャーの読み取り専用登録、ペア配信、プランのバインディング、および1回限りの常駐ハンドオフを行うコマンド群です。[Linuxシステム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノード上またはローカル（`--local`）で、リリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools) を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーなインフラストラクチャバインディングに対する双方向Ed25519 + X25519承認のための、ローカルUnixソケットによるカストディアンワークフローです。[保持されるインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings) を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされたAgent StudioプロバイダーCLIとアダプターの準備状況を検査します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上にOmnitronをビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` で保持するバージョン数を制御します。ダーティな作業ツリーがある場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトのシークレットを生成します。`--bytes` は16〜1024（デフォルト32）、`--encoding` はbase64、base64url、またはhexを指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなるRPCパスワードとbitcoind認証値を生成します。`--user-key` および `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクターとして `--unit`、`--path`、`--snap`、`--config` を使用できます。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` で絞り込めます。ページの続きを取得するには `--before-id <entry-id>` を使用してください（2つのカーソルオプションは併用できません）。`--limit` は1〜500（デフォルト50）を指定できます。 |

アカウントのクリーンアップモードはプロジェクトのツールに属しています。`--leftovers` はセンサス（棚卸し）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、センサス結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が含まれます。プランを適用する前に、CLIおよびConsoleにそれらのID、リビジョン、リソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行はキャンセルする必要はありませんが、変更された試行や新たにアクティブになった試行には再レビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧およびホストIngress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルの有効化を復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースでも、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有のIngressを管理します。マニフェスト駆動の操作では、コンペア・アンド・スワップ（CAS）チェックに `expectedGeneration` を使用するため、古いプランが新しいオーナー状態を上書きすることはありません。

- `omnitron --json infra ingress configure <host.json>` — イミュータブルなホストプロキシの初回セットアップ
- `omnitron --json infra ingress status` — 設定済み世代および観測済み世代、`ownerRevisions`、`recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用のアドミッションチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングおよび実際の `nginx -t` 実行（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開およびループバック確認応答（`preparedOwnerRevision` および初回のレガシー `takeover` に対応）
- `omnitron --json infra ingress remove <manifest.json>` — 1つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して1つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 他のテナントが参加する前に、初期シーケンス1のレガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルの照合・復旧

マニフェストスキーマおよび引き継ぎの前提条件については、[ホスト所有のパブリックIngress](./infrastructure.md#host-owned-public-ingress) を参照してください。

計画されたメンテナンスウィンドウを設ける場合は、オーナーのドメイン、TLS、および予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を設定します。サービスや静的マウントを変更する前に検証と適用を行ってください。HTTPSでは `503`、`Retry-After: 60`、`Cache-Control: no-store` が返され、他のオーナーのルートはそのまま維持されます。`infra ingress restore` に備えて、以前の世代とメンテナンス時のオーナーリビジョンを保持してください。プライベートでのレディネスチェックに合格した後にのみトラフィックを再開してください。Ingressの復元はルーティングのみを変更し、アプリケーションプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動後も維持されます。

## Consoleアクセスおよび対話型SSH {#console-access-and-interactive-ssh}

`omnitron access` および `omnitron terminal` は、Consoleと同じサービスとポリシーを使用します。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については、[Consoleアクセス](./access.md) を参照してください。独立して検証されたホストピン、セッション所有権、`Ctrl+]` による切断については、[SSHワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録に署名します。公開用の署名済み登録を書き出すには、`--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中デーモンから取得した有効なRPC権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更およびセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼設定 |
| `omnitron node ssh` | Xec経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションの一覧表示 |
| `omnitron terminal close` | 所有するターミナルの終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対応のConsoleファイルサービスを共有しています。利用可能なコマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` があります。すべて `--json` に対応しており、整合性チェック付きの更新操作では観測済みの `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によりアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` によりノードペアの対応形式を調査できます。フラグ、使用例、所有権、制限事項、および復旧については、[ファイルワークスペース](./files.md) を参照してください。

スタックの停止およびステータスのJSONには、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまでCLIはエラー終了します。再試行、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` と `down` の実際の動作
- [サービスリファレンス](./services-reference.md) — すべてのCLIコマンドが対象とするRPCサーフェス
- [Console](./console.md) — GUIにおける同等の機能
