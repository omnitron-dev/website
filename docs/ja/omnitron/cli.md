---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで承認される内容を確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` を介して Netron RPC を使用します。ローカルのビルド、設定、およびマイグレーションの各コマンドは CLI プロセス内で実行されます。アプリケーションのマイグレーションは、デーモンが起動していなくても実行できます。

お使いの環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドでは、公開済みパッケージに含まれるものより新しいコントローラーが必要になります。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用のチェックから始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認する箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | リモートリクエストであっても、CLI バージョンはコマンドを実行しているマシンのものになります。 |
| ノード全体が更新されたか？ | backend、owner、guardian の各行にあるパッケージと Git コミットを比較します。バックエンドのハンドオフにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測データは最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測データの経過時間（age）、および owner epoch を確認します。 |
| 実行中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれる場合があります。ターミナルの幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスとリリースの確認には `omnitron stack status <project> <stack>` を使用します。オンラインのプロセスであっても、依存関係の待機中である場合があります。 |

古いピアでは、バージョンや子プロセスが省略される場合があります。`not reported` は証跡が欠落しているものとして扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールとアプリケーション世代（generation）を検査してください。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から得た名前を入力してください。このビルダーは読み取り専用コマンドのみを整形します。名前はお使いのブラウザ内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、その後同じプロセスが正常（healthy）であることを 2 回観測するまで待機します。`reports` と `dev` は、お使いのプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測の間に代替プロセスがオンラインになる可能性があるためです。CLI は、リリース、起動、およびインフラストラクチャの証跡とともに、各プロセスの世代（generation）、PID、および再起動回数をチェックします。ID が変化すると、新しい 2 回の観測ペアが開始されます。タイムアウトした場合、スタックは変更されずにそのまま残ります。

前提条件が不足している場合は、起動を決定する前に [計画された変更を検査](#stack-management) してください。リモート転送の場合は、その操作を [デプロイメント記録](#trace-a-deployment) と比較します。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope) することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON を出力し、スピナーや装飾を抑制します |
| `--version` | CLI バージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、標準出力に `{ "ok": true, "data": ... }` という単一の結果を返します。エラー時は標準エラー出力に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクションコントラクトです。非対応のコマンドは、**アクションを読み込んだり実行したりする前に**、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` でフラグを拒否します。操作を実行してから出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されているコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。その操作は完了している可能性があるため、再試行する前に状態を確認してください。有限（finite）コマンドは出力を検証し、終了前に標準出力と標準エラー出力をフラッシュ（drain）するため、大きなログエクスポートを別プロセスへパイプしても欠損しません。JSON の結果と終了ステータスの両方を確認してください。

## コマンドインデックス {#command-index}

| グループ | コマンド |
| --- | --- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **コントローラービルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list`（エイリアス `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイメント** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジーワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずに、ブートストラップ時の依存関係宣言をプライベート SQLite に明示的に取得します。admin 権限が必要であり、上限が設定された別個のリーダープロセスを使用して、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer 権限でも引き続き利用できます。アプリケーションまたは依存関係の再ビルド後にリフレッシュを実行し、`project topology` または `topology show` でソース／取得時刻およびカバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補（candidate）の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、前のリリースが稼働している間にそれらを取得できます。[ローカルリリース準備](./releases.md#pin-a-local-stack) を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックで宣言された `capacity` ポリシーを設定済み、準備完了、および計画済みのレプリカ数と比較し、オプションで適格な追加分をトポロジードラフトにステージングします。

`omnitron topology show <project> <stack>` は、設定済み、理想（desired）、および観測（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを承認します。承認しても実行可能な設定の変更やマイグレーションの実行は行われません。[トポロジーのレビュー、権限、および制限](./topology.md) を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定ファイルを選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。直接の `up` および `down` にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md) を参照してください。

## バックエンドの置換 {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補およびロールバック用アーティファクトを検証します。`--check` なしでは、常駐モードのバックエンドのみを置換します。
`backend abort <checkpoint>` は、退役前の準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中バックエンドをプリエンプトすることを拒否し、起動選択の公開が中断された場合に検証済みの後継バックエンドを調整できます。
パブリックなバックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` が制御権を付与したり、レシートを書き込んだり、バックエンドを起動したりすることはありません。
復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールについては、`omnitron --json backend recover --certified-source --check` を実行して認定済みレコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して同一リリースの継続を承認します（この際、チェックポイント引数やその他のリカバリーフラグと組み合わせないでください）。検査時に誤ってリカバリーが実行されるのを防ぐため、位置引数のチェックポイントとともに `--review` を渡すと拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みのリリースをアクティベーションせずに永続ストレージへコピーします。`omnitron backend installation --json` は、起動選択と未完了のアクティベーションを報告します。`omnitron backend select <sha256>` は、バックエンドおよび実行オーナーが停止している間にのみ、インストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリー用の独立した管理ブートストラップを保持しつつ、選択された CLI に追従します。以前のアップデートでランチャーが古いリリースのまま残ってしまった場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロック下でランチャーがアトミックに更新されます。このコマンドは別のバックエンドを選択したり、サービスやアプリケーションを再起動したりせず、未完了のアクティベーションがある場合は拒否します。通常のヘルプやバージョン呼び出しは、バックエンドアーティファクトの完全なアドミッションを繰り返さずにプライベートな選択情報を読み取ります。バックエンドの起動および移行では、引き続き完全なシールドランタイムが検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、インスタンスに対してその CLI を実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果には、現在および提案されたリリースとマイグレーション範囲が示されます。また、その JSON には、直接的なコールド A→C 置換がサポートされている場合は `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に新しい配信またはレシート確認を必要とするユーザーサービス・コントローラー管理アプリ向けには `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）が報告されます。この確認はアプリケーションがオンラインの間に実行できます。実際の選択時には、バックエンドとオーナーが停止した後、インストールロック下でこれらの確認が再度実行されます。クラスター協調が無効化された独立監視下のワーカーは、両リリース間で完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および証明されたマネージドロールを持たないインストールでは、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択のチェックが成功しても、ライブオーナーとの互換性が確立されたことにはなりません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン上で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー済みのコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時には、ジャーナルリビジョンを通じてそれらの所有された試行のみをキャンセルできます。候補は退役前に引き続き凍結されたチェックポイントを検証します。レビューによってリカバリー証明書が公開されることはありません。不明な結果や新しいバックアップ試行は移行をブロックします。スタンドアロンのアップグレードでは、そのコマンド内で新たなアドミッションが行われます。個別の `--check` は検査であり、永続的な承認ではありません。Fleet プランおよび local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスの場合、`omnitron backend guardian prepare <sealed-runtime>` はプライベートな移行プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーおよびアプリケーションプロセスを保持したままそのプランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロック下でそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用済みの同じ拡張を修正された候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つのシールドリリース間でのアップグレードまたはロールバックに、その正確に適用されたプランが必要となります。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張後のコールド選択を許可します。これは、プライベートな公開済みレシート、元のシールドリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のまま残っている場合は拒否されることがあります。

`backend upgrade --check` には候補側の CLI を使用してください。ドレインまたは委譲を行う前に、オーナーが宣言したライフサイクルコントラクトを検証します。互換性のないオーナーの場合は、計画的なオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリー {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートがあると起動が拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保全し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートなリカバリープランがシールされます。クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID（非 Node プロセスを含む）をカンマ区切りのリストとして指定してください。プランには、プロセスのライフタイム、ホストブート、設定済みサービス、コントローラージャーナル、および異常終了オーナーレシートがバインドされます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートなプラン／シールレコードのみを書き込みます。SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送信したりはしません。変更されたプランやレガシーな未シールのプランでは、新しく準備をやり直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が終了していること、設定された両方のサービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、およびカーネル上に実行ソケットが存在しないことが必要です。不明または不完全な観測結果がある場合、あるいは設定、ジャーナル、ブートセッション、またはプランが変更されている場合は、リカバリーが拒否されます。古いことが証明されたオーナーソケットのみを削除できます。元の異常終了レシートはアーカイブされ、正常シャットダウンであったかのように書き換えられることはありません。

macOS では、この証明は指定された ID、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザー環境には cgroup に相当する封じ込め機構がないため、そのコホートに記録されたことのない、すでにデタッチおよび再親化されたプロセスを確実に検出することはできません。独立して記録された子孫プロセスも含めてドレインを監査し、プロセス名検索の結果が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けている間にもドリフトする可能性があるため、タイムスタンプの変化は再起動の証明にはなりません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調整が必要です。新しいプランでは、元の完全なレシートとそのハッシュを保持しつつ、現在の UUID をバインドします。ブート時刻テキストに基づく古いプランは、再度準備し直す必要があります。真にクリーンなレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は未確認のままとなり、診断情報で不確実性が説明され、ネイティブレベルでの終了が確認された後にのみリカバリーが進行します。

互換性のある置換オーナーは、アプリケーションを起動する前に、カーネルロック下で承認を 1 回だけ消費します。Linux では `flock` を使用し、macOS ではネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイルディスクリプターを保持し、プロセスが終了すると、ロックファイルを削除したり古い PID を信頼したりすることなくロックが解放されます。また、永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは、偶発的な競合や中断されたリカバリーから保護するためのものであり、同じファイルシステム UID を持つ別プロセスに対するアテステーションではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリーコントラクトを持たない古いランタイムは、置換後のランタイムが真にクリーンなシャットダウンを完了した後にのみ復元できます。別のオーナークラッシュ後に、古いバイナリへの無条件のロールバックを保証しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、およびリカバリー](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update`
は、ローカルの監視機能、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、封印されたファイル、リンク、実行権限ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を1回限り再確認して適用します |
| `omnitron runtime update status [digest]` | 永続的なレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 停止、起動、または操作の再実行を行うことなく、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された許可を解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update reserve <directory>` | ビルド前に、ローカルクリーンアップロックの下に一時ビルドワークスペースを登録します |
| `omnitron runtime update discard <directory>` | 不要になった登録済みの一時ビルドワークスペースを解放して削除します |

`omnitron --json runtime update` の実行中に `OMNITRON_UPDATE_PROGRESS=1` を設定すると、
標準エラー出力に改行区切りの進捗イベントが出力されます。クリーンな Omnitron チェックアウトにおける
開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` で現在のレシートを確認でき、
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて
次の適格なコミットをプレビューまたは適用できます。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。
エージェントは、デーモンが停止している場合や候補が利用できない場合でも、
`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。
検証済みの実行可能ファイルパスを確認するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧の制限事項を確認してください。
`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを
再起動する場合があります。中断された応答の後は `pnpm exec xec update local-sync --status` を確認し、
不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、
`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。
復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。
キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node
プロデューサーに対して検証済みランタイムを再利用します。変更されたチェックアウトには新しい準備が必要です。
開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対して
完了したローカルリリースビルドも検出します。バイト列は、再ビルド、アーカイブのコピー、または CI リクエストを
行うことなく、使用前にローカルで検証されます。選択されたアーティファクトが無効な場合は、別のビルドへ暗黙的に
フォールバックするのではなく検証が失敗します。準備段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホスト側の準備は、検証済みターゲットのプロセスローカルな
ファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの
識別子、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが
変更されるとその証明は無効になり、古いバイト列を復元しても証明を復活させることはできません。
新しいプロセスまたは別のコピーは独立して検証を行います。シリアル化されたパスと SHA-256 だけで
検証のスキップが許可されることはありません。

パッケージングでは、最大4つの独立したパッケージをまとめてコピーします。インストールでは、
最大16個の通常ファイルをまとめてフラッシュし、その配下のすべての要素の後にディレクトリをフラッシュします。
各フェーズはエラーを返す前に許可された I/O の完了を待機し、インストールは検証と永続化が成功した後にのみ
公開されます。これらの上限により、バックアップ、稼働中状態、またはロールバックの許可を変更することなく
直列処理が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、`local-stage` は封印されたランタイムが
インストールされるとすぐにインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。
一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は同じ `OMNITRON_DEV_CACHE` を維持してください。

登録済みの各ワークスペース、その最後の削除試行、およびエラーを確認するには
`pnpm exec xec update local-cleanup --status` を実行し、`$OMNITRON_HOME/runtime/releases/` 配下の
参照されていないインストール済みランタイムを検査して廃止するには
`pnpm exec xec update local-cleanup --installed --status` または `--review <sha256>` を実行します
（最新5バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker の参照は保護されます）。
中断後に再開するには `pnpm exec xec update local-cleanup` を実行してください。クリーンなローカルコミットは
`.runtime-build.lock` 配下の検証済みのフリーズされた `node_modules` ツリーを再利用し、ビルド領域チェックは
macOS のディスクイメージのバッキングボリュームを自動的に検出します（`OMNITRON_DEV_CACHE_RESERVE_MIB` を使用して、
1–8 GiB の範囲にクランプされた 1/64 容量の下限を引き上げることができます）。
補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、
`xec update deploy`、および `xec update host-auto` も含まれます。ワーカーは削除前にディレクトリの
識別子とビルドロックを確認します。インストール済みランタイムと更新レシートはクリーンアップ中も引き続き利用可能です。

準備処理は、実行中の作業に対して読み取り専用です。その計画には、更新を適用することでキャンセルされる可能性のある、
ローカル所有の正確なバックアップ試行が明記されます。復元、結果不明の操作、およびローカル所有権が確認されていない操作は
引き続き許可をブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性は、最終検証まで受け入れの最低基準（acceptance floor）として維持されます。
`apply` 時に健全性が悪化している場合は、許可やプロセス変更の前に拒否され、レビュー済みの計画がより弱い
ベースラインに置き換えられることはありません。改善のみであればダイジェストは維持されます。アプリケーション世代、
設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。
コールドスタートのインフラストラクチャプレビューは、保持されているプロジェクトチェックアウトのゲートウェイ世代を
検証し、拒否理由に型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`peer-unverified`、`peer-unhealthy`）を付与するため、不健全または未検証のピアサービスはゲートウェイ自体とは
区別して報告されます。これにより、ワーカーのローテーションが以前の計画と互換性を持つようになるわけではありません。
[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、その完全な整合性ダイジェストを保持します。再起動インテントの比較では
プロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。
設定、起動順序、環境、リリース選択、およびオーナー／インベントリの識別子は引き続き束縛されたままとなります。

最終受け入れでは、1つの15分間の期限内でロール、アプリケーション、健全性、ソースウォッチ、保持された起動定義、
Console、およびネイティブコンテナを観測します。明示的に保留中の起動または準備完了の観測は、その時間枠内に
完了する可能性があります。インテントの変更または外部所有権が検出された場合は即座に拒否されます。読み取りの欠落または
観測の期限切れが発生した場合は、健全である可能性のある候補を自動的に廃止することなく `recovery-required` を
記録します。レシートを検査して完全な稼働状態を照合するか、復旧をリクエストしてください。どちらの操作も
不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった時間枠を `details.timeoutMs` に報告します。
サブシステムが保留中の観測を提供した場合、`details.lastObservation` はそのステージ、理由、および
報告された PID を識別します。更新をオフラインで検査すると、同じ理由が `receipt.error` にも表示されます。
`console` の観測は保留中の Console 公開を識別でき、`applications` の観測は新しいプロセス世代を
待機しているアプリケーションを特定できます。

レビュー済みのダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、
`consolePublication` を持つ計画は現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを
割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。
レシートには、割り当ての開始時刻と終了時刻が `consoleAllocation.target` に記録されます。古い Console が
アドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。
Docker の応答が失われた場合は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが依然として Console の名前とポートを
所有している間に、launchd がサービスの停止を完了することがあります。その場合、更新は
`The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。
このビルドでは同じエラーが復旧をブロックすることもあります。オペレーター支援による復旧をスケジュールする前に、
`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されている
ビルドを検査してください。稼働中の識別子が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、監視付きシャットダウン後にどのコンテナが公開名を保持しているかを
検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。
Docker が応答を失った場合、復旧処理は同じ廃止レシートを使用してその ID を観測します。公開名に別のコンテナが
存在する場合は操作がブロックされます。準備完了の割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

許可時に、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。
すでに完了した試行は、再実行されることなく観測されます。その後、コントローラーはいずれのプロセスも停止する前に、
新しい復旧証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行またはアクティブな
リビジョンの変更があった場合は、新しいレビューが必要です。稼働中のコントローラーは、この許可コントラクトのために
`runtimeRestartAdmissionProtocol: 1` を公開します。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元して
バックアップ効果を許可する前に、同じネイティブ更新レシートを読み取ります。CLI の応答が失われた場合でも、
`accepted`、`rolled-back`、または `aborted` が永続化された後に保存済みスケジュールが再開されます。
保持されている間、単一のスコープ付きオブザーバーが1秒後にレシートを再確認します。未知のバックアップ要求を
クリアしたり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` は
一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト／フェーズ、または証拠が欠落しているかもしくは
無効な場合の `unconfirmed` 理由が含まれます。

シャットダウン前に許可が失敗した場合、更新は自身の一時停止を解除して `aborted` を記録します。アプリケーションは
ロールバック再起動なしで継続します。解除の承認が失われた場合は、レシートに `draining` が残ります。そのフェーズを
復旧する場合、アプリケーションを停止または復元することなく、同じ計画の許可のみを解除します。
`omnitron backend status` は、引き続きすべてのアクティビティと復旧ブロッカーを報告します。

すべてのスタックがすでに保存済みの正確なインフラストラクチャ保持レビューを持っていない限り、ロールバックバックエンドも
レビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能が
追加されるわけではありません。古いインストールの場合は、まず
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。
その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーと
アプリケーションが保持され、後続のローカル計画でそれらの再起動がカバーされ、オーナーのロールバック用にアップグレードされた
バックエンドが保持されます。そのスコープと復旧コントラクトについては、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、
`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または
`runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みファイルシステムスナップショット
（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になり、
これは実行または有効化のための永続的な許可ではありません。

## デプロイメントのトレース {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信先を照合してください。転送の完了は配信が確認されたことを示すにすぎません。ウィンドウを閉じる前に、各ジェネレーションの起動とヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含め、保存された定義を読み取ります。出力は非公開に保ってください。実行状態の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止された PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証の実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後のロールバックのテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、ロールバック先リリース、プローブコミット、および QA ノードに紐づけられた定義を生成します。その QA ステップでは、固定された検証ツールと入力を用いて `omnitron pipeline qualify-recovery` が実行されます。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、ブロッカーを確認してください。 |

### 失われた応答の回復 {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` を使用して元の実行を検査します。リコンシリエーションはレシートを読み取ります。応答がないという事実だけでは、受信先がすでに処理を実行したかどうかは判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中のジェネレーションを確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションがチェックされます。
- 完全停止について、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止操作と一致させてください。
- 中断されたローカル更新について、`omnitron runtime update resume-apps <digest> <project> <stack>` は、前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールの検査 {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格な検査権限で `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版の `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を検証してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上で、レビュー済みのリースのみを廃止してください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは任意の親ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーに接続してデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスター内の master として構成 |
| `--slave [host:port]` | 初回実行時: slave として構成（任意の master アドレスを指定可能） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、制御が CLI の終了ハンドラーではなくデーモンライフサイクルに返されます。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナをグレースフルに停止します。グローバルの `--json` に対応しており、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可能性、設定されたビルダーのキャパシティ、実行中およびキュー内のジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` に対応しています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで、登録済みの特定の `[project]` に絞り込むことも可能です。エージェントや CI クライアント向けに `--json` に対応しています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ID を指定して単一のビルドジョブを、ゲート、進捗、および最後のエラーを含めて読み取ります。`--follow` を渡すと、ジョブが完了するまでフェーズの遷移を監視できます。`--json` に対応しています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー内または実行中の単一のビルドジョブを ID でキャンセルします。`--json` に対応しています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックに対するデプロイメントのアドミッション判定を読み取ります。`--json` に対応しており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一オーナーおよび保持されたコンテナ上でのアプリケーション再起動をレビュー |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受信先に対して独立したアプリケーション（起動依存関係やマイグレーションなし）を 1 つ追加する操作をレビュー |
| `--return-expansion <digest>` | `--infrastructure preserve` および `--deployment-review` と併用し、単一アプリケーション拡張からのロールバックをレビュー |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認 |
| `--recovery-release <id>` | マイグレーション済みスキーマ上での書き込みに適格とされたロールバック先リリースをレビュー |
| `--recovery-run <uuid>` | リカバリリリースのネイティブ適格性確認の実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加型マイグレーションに対する監視対象アプリケーションおよび初回書き込みのアドミッションを検査 |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取り |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを示し、0 以外はデーモンが停止しているか到達不能であることを示します。`--json` に対応しています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。グレースフルなアプリケーションのドレインは行われないため、実行後は実行中のプロセスとオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。resident モードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションの実行を維持します。coupled モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーション監視では責務が分離されています。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS による監視を登録します。resident モードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、検証済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペアの移行（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）を監視します。非互換で拒否された直接オペレーターを置き換える際、`--recovery-review` は先行する `prepared.json` の SHA-256 も受け付けます。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を表示します |

準備処理では、デフォルトで両方のロールに選択されたシール済みランタイムが使用されます。`--owner-runtime` は、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言されたケーパビリティは、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは依然として同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、検証済みのプライベート環境（現在のシェルには存在しないシークレットを含む）はそのまま正確に保持されます。無効な保存レコードがある場合は準備が拒否されます。インストールではランタイム操作ロックの下で厳格なロール照合が維持され、プロセスが停止していることとネイティブサービスが静止状態にあることが要求されます（PID が存在しないだけでは不十分です）。サービスの停止、フォールバックの選択、古いオーナーのケーパビリティの自動アップグレードは行われません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれる内容 |
| --- | --- | --- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（resident モードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（resident モードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（resident モードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（resident モードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味合いは変わりません。グレースフルな `omnitron down` は終了コード 0 で終了して停止したままになりますが、クラッシュや `SIGKILL` では異常終了となり、再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` が使えなくなるわけではありません。

coupled モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ単一のデーモンコードパス）。このエントリーポイントは単一インスタンス用の PID ガードを保持しているため、両方が同時にバインドされることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストが更新されます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージインストールが再解決されます。CLI および RPC は、オンライン状態が確認されたアプリケーションに対してのみ成功を報告します。失敗した起動や進行中の起動は、再試行する前に状態を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると、監視対象のローカルアプリケーションの更新が有効になります。`--reuse-only <digest>` を指定すると、再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みインフラストラクチャ上で停止中のローカル作業ツリーを起動して、監視を継続します。1 回限りの実行にする場合は `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力と現在のオーナー世代を記録された更新レシートと比較します。`--explain` を指定すると、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン/ツリー、ロックファイル/入力、解決済み SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに影響を与えずに、変更されていない承認済みレジストリ SDK 上での 1 回の新規 `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を確認します。リポジトリのオブジェクト形式に一致する、小文字の完全な SHA-1（40 桁の 16 進数）または SHA-256（64 桁の 16 進数）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発選択でリカバリスナップショットが必要かどうかを確認します。コンシューマーが稼働中に保持する場合は `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認済みの起動を確定する場合は `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` を指定すると、レビュー済みの状態を受け入れ、以前の不確実な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを伴う、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。以前の SDK レシートがない初回移行時には、`plan.before.rollbackPatch` 配下にロールバック用としてコミット済みの厳密な `@omnitron-dev/prism` パッチを 1 つ保持できます。異なる pnpm バージョンを固定しているピアローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください）。 |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイトデータと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイルの所有権が検証された保持済みの移行と、停止済みのソースアプリケーションが必要です。`--stack` を指定すると、指定されたローカルスタックもチェックされます。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトデータとバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` で再ビルドする必要があります。検査コマンドがアプリケーションをインストール、ビルド、または再起動することはありません。

確認済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、一連の承認済み `local-sync` ランタイムアップデートによって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` がその物理 `root` に解決され、実行中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択・リカバリ・リコンシリエーション・移行を認可したりすることはありません。また、中止されたプラン、ロールバック、通常の停止/起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行では完了した通常ファイル数、シンボリックリンク数、および論理 MiB が最大 2 秒に 1 回（および `verify` 時に 1 回）報告されます。

SDK の監視には、ファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降では、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更によってビルドが必要かどうかは Turbo 入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない監視ルートや無制限の監視ルートは明示的なエラーになります。アトミックセーブは検出され、変更は結合（コアレス）され、ビルド中に行われた編集はビルド後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待ちます。
詳細は[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成および安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` を指定すると、古い名前空間が保持されます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（プロジェクトは省略可能、`--stack <name>`） | 設定された依存関係とカバレッジの警告を表示します。グローバルの `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、インフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック（stack）*とは、プロジェクト内の名前付き環境（一般的な値: `dev`、`staging`、`prod`）のことです。スタックは、デプロイおよびインフラストラクチャの適用範囲をプロジェクト内の一部アプリに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]` (エイリアス `stacks list`) | すべてのプロジェクトにまたがる全スタックの一覧を表示します（`-p, --project` でフィルタリング可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`。`-a, --apps` はカンマ区切りの名前または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイの確認待機も可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測結果（操作 ID および任意のリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前に読み取り専用の前提条件チェックと予定された変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理者による[保持済みコンテナ観測結果](#revalidate-local)のプレビューまたは確定を行います（`--checkout-restart` はチェックアウトゲートウェイの再起動復旧より前の旧ローカルバックエンドとの橋渡しを行います）。アプリケーションの停止状態や稼働状態は検出時のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | コンテナを保持した稼働中のローカルワーキングツリースタック上で、管理者による[ローカルゲートウェイ Lua リロード](#reload-local-gateway)のプレビューまたは確定を行います（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定済みストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的なリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` 指定時は、`--add-application` / `--return-expansion` により単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択を解除します。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確定済みクラスター停止内のノード上で、保持されているリリースを再開します。部分的または未確定の結果では非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではアプリケーションとコンテナを停止し、ボリュームを保持します。コンテナと所有権を保持したままアプリケーションを停止するには `--keep-infrastructure` を追加します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効化され、選択されたリリースが保持されます。バックエンドやオーナーの再起動を行っても自動では再起動されません。明示的に `stack start` を使用してください。両方の停止モードは、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取る代わりに準備段階でブロックされます。[確定済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの観測された世代（generation）が変化した場合、管理者は稼働中のバックエンド上で証跡をレビューできます。これには、自身のインフラストラクチャを所有する登録済みローカルスタック、保持された割り当て、および既存の保持（preserve）起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更点を比較してください。確定するかどうかを判断する前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確定時の効果 |
| --- | --- | --- |
| 承認内容が引き続き一致している | `unchanged` | 保存済みの起動承認が最新のまま維持されます。 |
| ネイティブ観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新（renew）します。 |
| 新しい証跡から以前の起動を再現できない | `separate-review-required` | 監視システムが新しい観測結果を受け取ります。保存済みの起動承認は変更されません。 |

起動時に独自のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確定するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナの置き換えや、オーナー、設定、または Ingress バインディングの変更があると確定はブロックされます。どちらのステップでも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールをリロードする {#reload-local-gateway}

独立して所有され稼働中のローカルワーキングツリースタックにおいてゲートウェイコンテナが保持されている場合、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD・Git インデックス・ライブマウントされたファイルが `--to` と一致することを確認し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、64 文字の SHA-256 `digest` とともに `operation: "reload"`（以前に確定されたリロードがモニターの調整待ちのみである場合は `"adopt"`）を返します。`--review <digest>` で確定します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して同じマスター配下の新しいワーカープロセスへの置き換わりを待機し、`launch` が `renew` の場合にのみ保存済みの起動承認を更新します。確定中に RPC の応答確認（acknowledgement）が失われた場合、CLI は `outcome: "unknown"` で非ゼロ終了し、自動リトライは行いません。次の操作を行う前に、スタックを検査して再度プレビューを実行してください。

無効化（disabled）されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止に対して `--retained-stop <uuid>` を使用します（アクティブなインフラストラクチャモニターが稼働していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認と明示的な `--review <digest>` が必要になり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` は小文字の v4 UUID である必要があります。保持されているすべてのコンテナ ID、起動時刻、Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットと停止 UUID を維持してください。プレビューおよび確定では、`savedStart: null` および `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままになります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを承認するものではありません。

### 保持されたインフラストラクチャでの再起動 {#restart-with-preserved-infrastructure}

保持されているリリースの場合、実行前に保持起動（preservation start）を検査してください:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストを使用してその正確な起動を実行します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースのアドミッションとネイティブインフラストラクチャの証跡を再チェックします。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再レビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の start や自動起動（autostart）によって、暗黙のうちに調整（reconciliation）へ置き換えることはできません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、マイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前または環境を変更した後は次を実行します:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（予定された作成やダウンロードがある場合も含む）を意味し、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックが成功しても、データベースマイグレーションやアプリケーションの起動が保証されるわけではありません。プロビジョニングやマイグレーションは一切実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト設定はデーモンが読み込んでいる設定が使用されるため、プロジェクト設定ファイルを編集した後は設定をリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立される内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側（recipient）の公開ホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け取り側での短命なパッシブインストールを承認します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止中のスタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すとその配置（placement）が記録されます（確定すると `stack confirm-start --journal-run <ids...>` で起動します）。 |

配置の決定（placement decision）により移動先が特定されます。起動後はランタイムの健全性とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。登録状況を確認するには `omnitron watch status <app>`（存在する場合、`Source build <state> · attempt <N> · accepted <N|none>` を出力します）、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の**すべて**のアプリに対して実行されます。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化された形式で観測するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを介して指定したアプリを起動します。フリート全体の起動では、停止中のデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定した bootstrap アプリケーションの監視対象子プロセスを順次リロードし、最初の子プロセス障害、ID の変更、または 30 秒のヘルスチェックタイムアウトが発生した時点で停止します。クラシックアプリケーションは再起動します。現在の一括コマンドはフルリスタートを実行します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2 つのスタックで共有されている短縮名の場合は、運用者が完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start および restart は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前指定の start がデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには、`omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージが表示されたり接続が切断されたりした場合は、盲目的に再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには、`omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御しますが、有効なスタック内でのアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動やブートリカバリによって、そのアプリケーションが再び起動する可能性があります。停止の成功レシートを、ポートやワークロード ID が代替用に確保され続けるという保証として扱わないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟アプリケーションをアクティブにしたまま 1 つのアプリケーションだけを除外する代替手段にはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルはまだその保証を公開していません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに 1 行、続いてトポロジプロセスごとに 1 行を表示 |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決されたエコシステム設定を出力 |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き出します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言および設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き出します。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話的な置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` により、新しい[プロジェクトスターター](./projects.md#choose-a-project)向けの独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行は、アプリのプロセストポロジの 1 つのエントリであり、そのうちの 2 つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの 1 つの PID が出力されるため、稼働中のワーカー数もあわせて `transform (worker) ×2` のように出力されます。その数がトポロジの宣言から乖離している場合は黄色の `×1/2` として表示され、`doctor` も同じ乖離を検出結果として報告します。

その行の再起動回数をカウントする仕組みがない場合、`RST` には `0` ではなく `-` が表示されます。スーパーバイザーは子ごとに再起動回数を保持しますが、プールはスーパーバイザーの子ではないため、プール行では追跡されていないというのが正確な状態です。`0` にすると「一度も再起動していない」と「カウントされていない」の区別がつかなくなってしまいます。

`UPTIME` はアプリ全体の稼働時間ではなく、その行に出力されている PID のプロセスの稼働時間です。1 週間稼働しているアプリ配下で 1 時間前に再起動した子プロセスは、1 時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクタを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON には、ターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクタ単位の失敗については `snapshot.unanswered` を確認してください。終了コード 1 は、読み取り値が利用不可、古い、もしくは部分的であること、またはホストの時刻が進みすぎていることを示します。その場合でも、JSON には成功したすべての計測値が含まれます。

スタック起動もその結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、欠落しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままとなります。リクエストを再実行する前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスおよびバックエンドガーディアンサービスを使用します。準備、クラッシュリカバリ、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から追跡表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示 |
| `-n, --lines <N>` | 直近 N 件のエントリを表示（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` に対する最小重大度。完全一致には `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリング |
| `--file` | ログファイルから読み取り（デーモンがオフラインの場合は自動フォールバック） |
| `--node <name-or-id>` | 登録済みの 1 つのリモートノードからレプリケートされたレコードを読み取り。ローカルファイルには一切フォールバックしません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください。

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は相互に排他的です。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことの証明にはなりません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのリアルタイムな状態、CPU、RSS メモリ、および再起動回数を表示する対話型のターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づく、デーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示するには `[app]` を省略します。`--json` に対応しており、全体ステータスが degraded または unhealthy の場合は 0 以外で終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認結果（`storage.status`）のスナップショットです。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計ウェイト、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` インデックスのサイズ/スキャン数を検査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` および `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり `--dry-run` と組み合わせたりすることはできません。また、重複する `--scope`、`--review`、または `--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` および/または `public.logs`）内にあるすべてのアプリケーションの該当履歴（同期コピーを含む）が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま残ります。リセット後にキュー済みのエントリや新しいエントリが現れる場合があります。

2 分以内に、同じセッションおよびスコープで `--review <uuid>` を指定して 1 度確認を行います。開始前の検証失敗時は `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 が返ることをもって、失敗したアプリケーションチェックを上書きすることはできません。アプリ名を省略すると、すべてのローカルアプリケーションおよび宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには、`omnitron --json health-check [app]` を使用します。人間向けモードと JSON モードのいずれも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナと登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスおよびコンテナを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中の bootstrap アプリケーションで、宣言された 1 つのプロセスプールのサイズを変更します。プロセス名の指定は必須であり、クラシックアプリケーションやシングルトンプロセスはサイズ変更できません。数は正の安全な整数である必要があります。固定プールは 1 から設定された `maxInstances`（最大値が未設定の場合は宣言サイズ）までを受け付けます。自動プールは、宣言された初期サイズを最小値として維持し、設定された最大値、または省略時は初期サイズの 4 倍を上限として使用します。

これにより、再起動までの間ランタイムのメンバーシップが変更されます。アプリケーション設定を書き換えることはなく、再起動すると宣言サイズに戻り、自動スケーリングも有効なまま維持されます。結果には、選択されたプールの観測された数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信されたリクエストがタイムアウトしたか結果が不明な場合は、再試行する前にそのプールを検査してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにはこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を一度に検査し、問題を特定する根拠とそれを修正するコマンドを報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答できるため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象:** すべての検出結果の `id` は対象領域から始まるため、この表は出力で使用されるリストと同じものです。

| 領域 | 検査内容 |
| ---- | -------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集約しているか |
| `app` | 管理対象アプリとそのサブプロセス、および宣言されたポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスのファイルシステムの空き容量、および Linux RAID または NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ/MinIO の容量マージン（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ/肥大化（最古の行の経過時間や `omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、またそのプロキシがデーモンに到達できるか |
| `logs` | その日のエラーの大半を占める単一メッセージ、単一メッセージではないが反復が大半を占める状態、二重保存された行、無制限にリトライされている操作 |
| `alerts` | 式が決して発火しない有効なアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているか |
| `project` | デーモンからではなくファイルから直接読み取った、登録済み全プロジェクトの設定 |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | チェック自体が失敗した場合の報告（見落としがサイレントにならないようにするため） |

| オプション | 効果 |
| ---------- | ---- |
| `--json` | 機械可読な出力（下記参照） |
| `--volumes-only` | マウントされたボリュームをオンデマンドで検査します（ソケットのフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出します） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存済みの `--volumes-only` JSON スナップショットと比較します |

重要度が `error` の検出結果がある場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題なし」が意味するもの:** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できない場合は 5 つのチェックが、デーモンが応答しない場合は 7 つのチェックが連鎖して実行できなくなります。このセクションがなければ、サイレントな見落としとクリーンな結果が同じように出力されてしまい、運用者を逆の方向へ導いてしまいます。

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

`ok` は「問題が見つからなかった」ことを、`complete` は「すべてを検査した」ことを表します。`ok` のみを参照するゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告するはずだった ID、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておくと役立ちます。デーモンは読み込めない設定に対してアプリゼロの状態で起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに伝えられるはずの内容を示しています。数時間前に読み込んだ設定を保持しているデーモンでは、その後ファイルが編集されたかどうかを判別できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージ一括予約用に、インスタンスローカルのファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` でシード可能です）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象とするには `--native` を追加します。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートにより[コントローラーメトリクスのリザーブ保護](./observability.md#virtual-host-reserve-protection)も有効になります。[ストレージルートと一括予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

公開されているサービス、メモリ内訳、保留中のリクエストなど、アプリの詳細な診断情報を表示します。

| オプション | 効果 |
| ---------- | ---- |
| `--graph` | メモリやサービスの代わりに、ライブの DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルトは `mermaid`） |
| `--focus <token>` | 1 つのトークンとその閉包（closure）にグラフを限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は、JSON として解釈できる場合は JSON として解析され、それ以外は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

プロジェクト、スタック、およびアプリごとのオーバーライドをマージした後の、アプリケーションの解決済み環境変数を表示します（デフォルトではシークレット値は伏せられます）。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` のみ。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で同じ[ロールとプロセスの確認](#check-a-running-node)を使用します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みリモートを一覧表示します |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナーの観測結果、およびアプリケーションプロセスを検査します（`--health` を渡すと、境界付き失敗コード付きの現在のデーモン/アプリ健全性も含まれます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron fleet status` | フリート全体のステータスを表示します |
| `omnitron fleet health` | フリート全体の健全性を表示します |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクスを表示します |
| `omnitron fleet list` | ハートビートの鮮度およびアクティブな配置保留（placement-hold）リビジョンとともにフリートメンバーを一覧表示します |
| `omnitron fleet drain <member-id> [--apply]` | 正確なエンドポイントに対する配置保留をプレビュー（デフォルト）または設定します。実行中のプロセスは稼働し続けます |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが新しく（`<= 30s`）かつリビジョンが一致する場合に、配置保留をプレビューまたは解除します |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマークします（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 固定されたリクエストおよびレシートのバイト列と照合し、以前公開されたローカルの静的アセットプールを検証します |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、直接的な Linux システム遷移を観測します |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム遷移を実行または検査します（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

登録済みの Linux システムについては、[配信と遷移](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron cluster status` | 確定した権限、理由、リースの鮮度、エポック、および受信者でフェンシングされた操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` が設定されている必要があります。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力指定です |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [境界付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、単一の Vault JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600` ファイル）をアトミックに実体化またはローテーションします |

`secret sync-probe-netrc` は、選択されたアクティブなローカルコントローラーに接続して Vault の読み取りを 1 回行い、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証トークン（`user` 内の `"`、`#`、`\`、および `:` は拒否）を検証し、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルと親ディレクトリを `fsync` してから、`health.netrc` を所定の位置へアトミックにリネームします。シンボリックリンク、ハードリンク、管理外ファイル、不正なパーミッション（モード）/UID、または 4096 バイトを超えるサイズは拒否されます。中断された書き込みがある場合は `.{name}.pending` が残り、運用者が終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドマウントするのではなく、親ディレクトリをコンテナに読み取り専用でマウントしてください。

デーモンは SQLite 状態ストア内に暗号化エンベロープを保存します。以前の `~/.omnitron/secrets.enc` はレガシーの移行元です。実行中のデーモンが Vault への書き込みを所有します。拒否された RPC 書き込みが、そのファイルを直接変更する処理にフォールバックすることはありません。

ターミナルでエコーなしで入力する場合は値を省略するか、標準入力上の安全なソースから供給してください。入力は 64 KiB に制限され、末尾の LF または CRLF が 1 つ削除されます。空の入力や、位置引数と `--stdin` の両方を指定するような競合するソースは拒否されます。位置引数による値の指定も引き続き互換性がありますが、シェル履歴やプロセス引数によって露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が意図された場面でのみ使用してください。

参照はプロジェクト設定内に保持してください（例：`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照を使うことで、どのアプリケーションが値を受け取るかを制限できます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に含めないでください。保存時の暗号化を行っても、Vault のパスフレーズ、状態のバックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済み設定とマイグレーション環境を送信します。既存のデプロイリースによって、これらの操作に対するフェンシングは引き続き維持されます。ノード設定は非公開ファイル（0600）に実体化されるため、アプリケーションはコントローラーから独立して再起動できます。そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力には共通の診断リダクターが使用されますが、アプリケーション側でもシークレット値自体を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的にリトライされません。再実行するかどうかを判断する前に、台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対して検証されます — [デプロイメントレシートの検証](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

`omnitron stack start <project> <stack> --release <id>` を使用して、ビルド済みリリースを直接デプロイまたはロールバックすることもできます。以前のリリースに戻す場合も、以前の ID を使用して同じレビュー済みワークフローを実行します。ローカルスタックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否動作を維持するために残されており、アプリケーションを変更せずに非ゼロの終了コードで終了します。これは、従来のアプリ単位のパスでは要求されたバージョンのインストールも以前のアーティファクトの復元もできなかったためです。対応する RPC ミューテーションも、データベースやプロセスを変更する前に同様に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションアーティファクトを配信または起動せずにビルドします。ソースコミット、マニフェスト、ゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナーの Tor Hidden Service のオニオンアドレスを表示するか、特定の `[project]` および `[stack]` に絞り込んで表示します。グローバルオプション `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされるインフラストラクチャコンテナー（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 動作 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナーを削除し、そのボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナーまたはリモートのノードごとの観測情報を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定した場合、登録済みスタックオーナー（`OmnitronProject`）を通じてマイグレーションをレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）します。プログラムごとのレジャーを含む準備済みローカルリリースマイグレーションには `--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係の順序でワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナーを再作成します。 |

インフラストラクチャの直接的な変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナーをプロビジョニングまたは削除してください。登録済みノードでは、クラスターライフサイクルプロトコルによるアドミッションが必要です。直接的なコンテナー操作では所有権を検証し、削除前に観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 動作 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、並行編集を上書きせずにレビュー済みリビジョンを置換します |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけクレームして開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずにレビュー済みチェックポイントを続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモート起動レシートを検査します |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルをリクエストし、所有されている実行の完了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはデータであり、ソース置換ではありません。失敗、キャンセル、および中断された実行では、status コマンドが非ゼロの終了コードを返します。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしでローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのOnion IDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言されたMinIOバケット、Tor鍵、およびデーモンの状態を対象として実行します |
| `omnitron backup list` | バックアップをID、スタック、ターゲット、およびバケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから1つのローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で[スケジュールされたデータベースの除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は手動バックアップのみ利用可能なデータベースを識別します。そのJSON出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動で `omnitron backup create catalog/dev/cache` を実行した場合は、引き続き選択したデータベースを取得します。

リソースバックアップには、明示的なプロジェクトとスタックを指定してください。アプリケーションの書き込みプロセスが停止している間に保持されたインフラストラクチャも引き続き指定可能です。デーモンはコンテナの所有権を検証し、その不変のIDを使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録され、リストア時は別のスタックを選択するのではなく、利用できないオリジンを拒否します。オリジンメタデータのないレガシーアーカイブでは、適格なローカルターゲットがちょうど1つだけ存在する必要があります。レガシーのオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLIとConsoleクライアントは `OmnitronBackups` Netronコントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象としており、リモートデーモンへ自動的に連絡することはありません。MinIOバケットインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作はプライベートな認証情報ディレクトリを所有し、ホストコマンド引数に認証情報が現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイト列を保持するものであり、S3のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。フルパスはサービス間でのアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、書き込みプロセスを静止（quiesce）してください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、書き込みプロセスを再開する前にリストア先の整合性を確認・調整してください。

データベースダンプは、プライベートなステージングファイルと、ローカルプロセス、圧縮、ファイル書き込み、および公開に対する単一の期限（デッドライン）を使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアあたり30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。ファイル内容とそれを格納するディレクトリは、公開成功が通知される前に同期（シンク）されます。公開またはインデックス作成を確認できない場合、完了した出力先ファイルは保持され、エラーにはファイル名と不確実な状態が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLiteインデックスが同じIDとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースファイルが保持されます。これはインデックスを保護するためのものであり、アーカイブからアプリケーションのデータをリストアできることを検証するものではありません。

リクエストの失敗、部分的な取得、および空の取得パスは、ゼロ以外のCLI終了ステータスを返します。リストアおよびスケジュールの変更には明示的な確認応答（positive acknowledgement）が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを引き続き表示します。以前に失敗したスケジュールパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールとその最新の結果に加えて、有効なデータベース転送バジェットおよび `databaseFreshness`（`source: 'postgres-index'` であり、インベントリ化されたローカルPostgreSQLデータベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `omnitron backup list` にも含まれる `unreachableStacks` と `inventoryIncomplete` を含む）を報告します。`--json` も同じ診断データを返します。バジェットが期限切れになった場合は失敗した操作となり、部分的なバックアップが成功とみなされることはありません。PostgreSQLのリストアは個人の `psql` スタートアップファイルを無視し、最初のSQLエラーで停止します。SQLエラーやタイムアウトが発生しても、すでにターゲットに適用されたステートメントはロールバックされません。リストアは単一のトランザクションではないためです。書き込みプロセスを停止したままにし、再度リストアするか別の方法で復旧するかを判断する前に、リストア先を確認してください。

ローカルのDockerクライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップとして報告します。データベースバジェットはこのデーモン上の各PostgreSQLダンプまたはリストアに適用され、S3転送とTorアーカイブには別の制限があります。データベース単位の上書き設定や、検証済みのコンテナ内exec終了処理は実装されていません。

### 単一操作の検査と調整 {#backup-operation-recovery}

**Omnitron 0.4.13以降で利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用するため、個別のCLIジョブレジストリはありません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全なUUIDを指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルと調整（reconciliation）には管理者権限と、検査したときと完全に一致するリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションを再試行することなく失敗します。

`reconcile` は同じ実行を観測するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行の停止を要求し、制限時間内の確認を待機します。調整が成功すると、**failed**（失敗）のバックアップが返されることがあります。これは実行が停止したことが確認されたという意味であり、アーカイブが作成されたという意味ではありません。未完了または不明な結果は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSONエラー内に完全なレシートを含みます。未レビューの試行はリソースの占有（claim）を保持します。どちらのコマンドも、不完全なアーカイブを昇格させたり、作成が承認されていないコンテナIDを捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れになったデータベース転送にコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対応する前に `state` を確認してください。`failed` レシートは実行が終了したことを確認します。`unknown` レシートは、期限が経過したものの実行の調整がまだ必要であることを意味します。操作UUIDは、転送フェーズとアーカイブのバイト数を含むデーモン診断情報とレシートを紐付けます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、一致するスケジュールパスまたはデーモンエラーを確認してください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13以降で利用可能です。** エグゼキュータの調整によってデータベースバックアップの結果を特定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止したと主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビューされたリビジョンを元のレシートに記録します。その状態は `unknown` のままとなり、完了の証拠や認定されたアーカイブは存在しません。既存のアーカイブや未解決のステージングファイルはそのまま残ります。古い操作IDを再実行することはできません。**新しい**バックアップIDはそのデータベースの占有（claim）を取得できますが、ネイティブの調整によって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアおよびその他の作用はブロックされたままになります。コントローラがその試行を依然として所有している間、またはランタイムのハンドオフを準備している間は、レビューは拒否されます。`backup operations` は引き続きレビュー済みの不明な試行を表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された場合は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを確認してください。キャンセルおよび調整は、それぞれ独自の結果チェックを保持しています。

このRPCより前のコントローラでは、`--offline` は同じ操作ジャーナルを使用します。これには、すべてのマネージドサービスが通常のライフサイクルを通じて停止されていること、記録された所有者の正常なシャットダウンとネイティブプロセスの証跡があること、および選択されたランタイムがバックアップレビューをサポートしていることが必要です。このコマンド自体はサービスを停止**しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応しているコントローラでは、通常のオンラインコマンドにシャットダウンは不要です。

一度レビューが記録されると、ランタイム選択、バックエンドの置換、およびリカバリは、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを保持する必要があります。これはアドミッション上の決定であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理は、バックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再び有効化されます。

Omnitron 0.4.9では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（排他制御）されます。アーカイブの削除は非同期で行われるため、大きなファイルの削除によってRPCやハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ承認されます。失敗した場合は、再試行する前に報告されたIDを確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイル自体はすでに存在しない可能性があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | KubernetesのPodを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラマシン） {#nodes-infrastructure-machines}

フリート運用やリモートデプロイのために物理マシン／仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが動作している場合も動作していない場合もある SSH 接続対象です。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態を表示します。`--json` は `data.nodes` 内に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続確認を行います（省略時はすべてのノードが対象） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者専用） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリートの自動化には `omnitron --json node list` を使用します。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーにまだ観測結果がないことを意味します。このコマンドは古いコントローラーに対しても同様に動作します。

生の node-check 結果を解釈するブラウザーおよび CLI ツールは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。すべての観測結果を `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類するため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key** が表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧用に保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明（proof）を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を指定できます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を、`--after`、`--through`、`--epoch` を使って再開します。確認応答（acknowledgement）に失敗した場合は、同じカーソルで再試行してください。完了した修復を繰り返しても、新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。ギャップがある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[履歴のリコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` のフラグ {#omnitron-node-add-flags}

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み取られ、末尾の 1 つの LF/CRLF が除去されますが、スペースは保持されます。入力は最大 64 KiB に制限されています。シークレットがコマンドライン引数として渡されることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録済みの認証方式に属します。そのため、既存の鍵認証ノードでは `--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動して自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナーを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止して自動起動を無効にします |
| `omnitron webapp status` | コンテナーの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます。必要に応じて自動起動を変更せずに一時起動します |

Omnitron 0.4.13 では、CLI とデーモンに対して統一された 1 つの Console ライフサイクルが提供されます。起動（start）には、稼働中デーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーが使用されます。状態確認（status）と停止（stop）は Docker を独立して検査するため、バックエンドに障害が発生しても Console の停止が妨げられることはありません。レビュー済みのランタイム更新が実行中の場合、そのレシートが終了状態に達するまで Console の変更は保留されます。これらのローカルライフサイクル操作には、macOS/Linux ネイティブのロックが使用されます。

5 つのコマンドはすべてグローバルの `--json` をサポートしています。build の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムのブラウザーランチャーを待機し、`browserOpened` と事前に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナー操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したものの、システムブラウザーを開くなどの後続ステップが失敗した場合）を区別します。applied の結果はロールバックされません。再試行する前に `omnitron --json webapp status` を確認してください。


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
| `1`  | 一般的な失敗（RPC エラー、設定エラー、ゲート失敗、またはブロッカー） |
| `2`  | デーモン到達不可、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` チェックサム不一致、または不完全な `stack diagnose` / `release status` エビデンス |
| `3`  | 認可失敗 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — jq にパイプして、スクリプト可能な任意のチェックを実行できます。
- **`omnitron logs my-app -f --grep error`** — 注目しているパターンに絞り込んでログを追跡（follow）できます。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数としてクォートされた JSON 文字列を指定している点に注意してください。
- **`up` の前に `omnitron status`** — すでに実行中のものを確認することで、意図しない二重起動を防止できます。
- エージェントワークフローでの **`omnitron --json`** — スタイル付きの出力は安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイと並べて、現在のスタック状態、ノードへの到達可能性、およびアプリケーション数を確認できます。`--json` も同じエビデンスを返します。終了コード `2` は、現在のリリース識別子が未報告である場合を含め、応答が不完全であることを示します。「何もデプロイされていない」ものとして扱ってはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在稼働中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックに保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用の検査を追加します。アプリケーションを再起動したり、起動エビデンスを変更したりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが特定され、変更、曖昧な一致、および利用できないノードバックエンドもそのまま表示されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストールまたはロードされたすべてのコードを証明するものではありません。この操作は viewer 権限で利用でき、ノード数、アーカイブ数、および時間の制限を受けます。

## 追加の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードを Vault に保存し、`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツールの実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きロックを設定し、`off` はロックを解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で、指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールドされた Linux ビルドを登録します。同一のインポートでは不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` をサポートします。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存し、適格性検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格性検証を通過した後にプランを送信します。`--wait` は適格性検証またはアクティベーションを追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（より新しいシールド済みコミットと照合する場合は `--superseded-by` を使用してください）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）で、リリースをまたいで不変の静的アセットプールを保持します。[不変の静的アセットプール](./releases.md#immutable-static-asset-pools) を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングの双方向 Ed25519 + X25519 承認を行うための、ローカル Unix ソケット・カストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings) を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状況を検査します。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上に Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがダーティな場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずに Vault シークレットを生成します。`--bytes` は 16〜1024 を受け付け、デフォルトは 32 です。`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずに Vault キー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクター: `--unit`、`--path`、`--snap`、`--config`。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングします。ページの続きを取得するには `--before-id <entry-id>` を使用してください。2 つのカーソルオプションは併用しないでください。`--limit` は 1〜500 を受け付け、デフォルトは 50 です。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサス（全数調査）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除をリクエストします。クリーンアップを適用する前に、センサス結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が公開されます。CLI および Console は、プランを適用する前にそれらの ID、リビジョン、およびリソースを表示します。完了したアーカイブは引き続き利用可能です。完了済みの試行はキャンセル不要ですが、変更された試行や新しくアクティブになった試行には再レビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリートリカバリとホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当の操作によって生成されたレシートを使用してください。リカバリは新規リリースではなく、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作では比較・スワップ（compare-and-swap）チェックに `expectedGeneration` を使用するため、古いプランが新しいオーナー状態を上書きすることはありません。

- `omnitron --json infra ingress configure <host.json>` — 1 回限りの不変ホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測済みのジェネレーション、`ownerRevisions`、`recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用のアドミッションチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不変ステージング + 実際の `nginx -t`（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開 + ループバック確認応答（`preparedOwnerRevision` および初期レガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、初期シーケンス 1 のレガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルの調整

マニフェストスキーマと引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

制御されたメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持し、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を使用してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートはそのまま維持されます。`infra ingress restore` のために、以前のジェネレーションとメンテナンスオーナーリビジョンを保持してください。プライベートなレディネスチェックに合格した後にのみトラフィックを開放してください。Ingress の復元によって変更されるのはルーティングであり、アプリケーションプロセスやデータではありません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は、Console と同じサービスとポリシーを使用します。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については、[Console アクセス](./access.md) を参照してください。独立して検証されたホストピン、セッションの所有権、`Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録に署名します。公開署名済み登録を書き出すには `--key-file` と `--output` を指定してください。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンからの有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードを使用してアカウントを作成 |
| `omnitron access role` | 比較・スワップ（compare-and-swap）によるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼設定 |
| `omnitron node ssh` | Xec を介した対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有しているターミナルを閉じる |

## ファイルワークスペース {#file-workspace}

`omnitron files` は監査対象の Console ファイルサービスを共有します。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` をサポートし、チェック付きの変更操作には観測された `--version` を使用します。1 つのディレクトリに対して、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` はアーカイブファイルまたは復元されたフォルダーを明示的に選択します。`archive-formats --node <source> --to-node <destination>` はノードペアをプローブします。フラグ、使用例、所有権、制限事項、およびリカバリについては、[ファイルワークスペース](./files.md) を参照してください。

スタックの停止／ステータス JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認となり、必要なすべてのノードが停止を確認応答するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に行う処理
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI における同等の機能
