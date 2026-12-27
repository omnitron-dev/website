---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで承認される内容を確認して、対応する運用者ガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルでのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

インストールされている環境でオプションを確認するには `omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドは、公開済みパッケージに含まれるものより新しいコントローラーを必要とします。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| リクエストを発行したコードはどれか？ | リモートリクエストであっても、CLI のバージョンはコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | 各 backend、owner、guardian 行のパッケージと Git コミットを比較します。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測結果は最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間（age）、および owner エポックを確認してください。 |
| 稼働中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれる場合があります。ターミナルの幅を広げてインデントされたプロセス行を読み、名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルス状態とリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンライン状態のプロセスでも、依存関係の待機中である場合があります。 |

古いピアでは、バージョンや子プロセスが省略される場合があります。`not reported` は証跡の欠落として扱ってください。自動化の場合は `omnitron --json remote status edge` を実行し、返されたロールとアプリケーション世代を確認してください。

## 1 つのスタックを検査する {#inspect-one-stack}

確認項目を選択し、`omnitron stack list` から得た名前を入力してください。このビルダーは読み取り専用コマンドのみを整形します。入力した名前はブラウザ内に留まります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、最初にスナップショットを取得し、その後同じプロセスについて 2 回の正常な観測を待ちます。`reports` と `dev` は、お使いのプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待つのですか？** 観測の間に置き換えプロセスがオンラインになることがあるためです。CLI はリリース、起動、インフラストラクチャの証跡とともに、各プロセスの世代、PID、再起動回数を確認します。ID が変化すると、新しい 2 回の観測ペアが開始されます。タイムアウトしてもスタックは変更されません。

前提条件が不足している場合は、起動を判断する前に [計画された変更を確認](#stack-management) してください。リモート転送の場合は、操作内容を [デプロイメント記録](#trace-a-deployment) と比較してください。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope) することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON 出力。スピナーや装飾を抑制します |
| `--version` | CLI バージョンを表示します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは stdout に `{ "ok": true, "data": ... }` の結果を 1 つ返し、エラー時は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。未対応のコマンドは、**アクションを読み込みまたは実行する前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` を返します。操作を実行してから出力についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応として宣言されたコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。操作は完了している可能性があるため、再試行する前に状態を確認してください。有限実行コマンドは出力を検証し、終了前に stdout と stderr をすべてフラッシュ（drain）するため、大規模なログエクスポートを別プロセスへパイプしても完全な状態が保たれます。JSON の結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **コントローラービルド** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **リリース承認** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **トポロジ** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **アプリライフサイクル** | `start`, `stop`, `restart`, `reload` |
| **情報** | `list`（エイリアス `ls`）, `status`, `config`, `init` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **スケーリング** | `scale` |
| **診断** | `doctor`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **デプロイメント** | `deploy app`, `deploy build`, `rollback` |
| **インフラストラクチャ** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **パイプライン** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **バックアップ** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセス** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web アプリ** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップ依存関係宣言をプライベート SQLite に明示的にキャプチャします。admin 権限が必要で、上限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer 権限でも引き続き利用できます。アプリケーションまたは依存関係の再ビルド後にリフレッシュを実行し、`project topology` または `topology show` でソース時刻／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、以前のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack) を参照してください。

`omnitron topology show <project> <stack>` は、設定済み（configured）、望ましい（desired）、および観測済み（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受諾します。受諾によって実行可能な設定が変更されたり、マイグレーションが実行されたりすることはありません。[トポロジのレビュー、権限、および制限](./topology.md) を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定を選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。整合性が不明または不一致の場合、`verify` は終了コード 2 で終了します。直接的な `up` および `down` にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーション設定とリカバリ](./migrations.md) を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補およびロールバックアーティファクトを検証します。`--check` なしの場合、常駐モードのバックエンドのみを置き換えます。
`backend abort <checkpoint>` は、退役前に準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中のバックエンドをプリエンプトすることを拒否します。起動選択の公開が中断された場合、検証済みの後継を調停できます。パブリックバックエンド API が利用できない間に中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を指定します。`--check` は制御権を付与したり、レシートを書き込んだり、バックエンドを起動したりすることは決してありません。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールの場合は、`omnitron --json backend recover --certified-source --check` を実行して認定レコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して、チェックポイント引数やその他のリカバリフラグと組み合わせることなく同一リリースの続行を承認してください。位置指定のチェックポイントとともに `--review` を渡すと拒否されるため、検査によって誤ってリカバリが実行されることはありません。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベーションなしで永続ストレージにコピーします。`omnitron backend installation --json` は、起動選択と未完了のアクティベーションを報告します。`omnitron backend select <sha256>` は、バックエンドおよび実行オーナーが停止している間にのみインストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリ用の独立した管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートでランチャーが古いリリースのまま残った場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションは拒否されます。通常のヘルプおよびバージョン呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返すことなくプライベート選択を読み取ります。バックエンドの起動と遷移では、引き続き完全なシールドランタイムが検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、インスタンスに対してその CLI を実行します。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果には、現在および提案されたリリースとマイグレーション範囲が示されます。このチェックはアプリケーションがオンラインのまま実行できます。選択（selection）では、バックエンドとオーナーが停止した後、インストールロックの下で同じチェックを繰り返します。クラスターコーディネーションが無効化された独立監視ワーカーは、両リリースで完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および証明されたマネージドロールを持たないインストールは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、ライブオーナーとの互換性は保証されません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン上で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用では、ジャーナルリビジョンを通じて所有されているそれらの試行のみをキャンセルできます。候補は退役前に凍結されたチェックポイントを引き続き検証します。レビューはリカバリ証明書を発行しません。不明な結果や新しいバックアップ試行がある場合は、遷移がブロックされます。スタンドアロンアップグレードではそのコマンド内で新たにアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベート遷移プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーおよびアプリケーションプロセスを保持したまま、プランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更に対するプランを保存します。`omnitron backend schema apply <plan>` は共有マイグレーションロックの下でそれを適用または再開します。ロールバック後は、`prepare <sealed-runtime> --from-plan <applied-plan>` が元のランタイムと正確なデータベース履歴を確認しながら、すでに適用された同じ拡張を修正済み候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、2 つのシールドリリース間のアップグレードまたはロールバックに対して、その適用済みプランの正確な一致を要求します。レガシーブリッジ、定義の変更、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を承認します。プライベートに公開されたレシート、元のシールドリリース、実際のデータベース、および完全なマイグレーション履歴をチェックします。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。ドレインや委譲を行う前にオーナーが宣言したライフサイクルコントラクトをチェックし、互換性のないオーナーの場合は計画的なオーナー移行が必要になります。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーの異常終了により、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。クラッシュの証拠を保全し、生存しているアプリケーションを停止する前にノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートリカバリプランをシールします。クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫 PID を（非 Node プロセスを含め）カンマ区切りリストで指定してください。プランには、プロセスのライフタイム、ホストブート、構成済みサービス、コントローラージャーナル、および異常終了オーナーレシートがバインドされます。Linux では構成済みの cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、および保持されているプロセスグループが記録されます。このコマンドはプライベートなプラン/シールレコードのみを書き込みます。SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランやレガシーの未シールプランには、新たな準備が必要です。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が終了していること、構成された両方のサービスが停止していること、観測された所有権グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルに存在しないことが必要です。不明または不完全な観測結果、構成・ジャーナル・ブートセッション・プランの変更がある場合はリカバリが拒否されます。古いオーナーソケットであることが証明されたもののみ削除できます。元の異常終了レシートはアーカイブされ、正常なシャットダウンを装うように書き換えられることはありません。

macOS では、この証明は指定された ID、観測された子孫、および保持されているプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されずにすでにデタッチおよびリペアレントされたプロセスは確実に発見できません。独立して記録された子孫を含め、ドレインを監査してください。プロセス名検索が空であることを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは、同じカーネルが稼働し続けていてもずれることがあり、タイムスタンプが変わったからといって再起動の証明にはなりません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調停が必要です。新しいプランは、元の完全なレシートとそのハッシュを保持したまま、現在の UUID をバインドします。起動時刻テキストに基づく古いプランは再度準備する必要があります。真にクリーンなレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は未確認のままとなります。診断メッセージで不確実性が説明され、ネイティブのプロセス終了が確立された後にのみリカバリが進行します。

互換性のある後継オーナーは、アプリケーションを起動する前に、カーネルロックの下で承認（acknowledgment）を 1 回消費します。Linux は `flock` を使用し、macOS はネイティブの `lockf` を使用します。Node はヘルパーの終了後もロックされたファイル記述子を保持し、プロセスが終了するとロックファイルを削除したり古い PID を信頼したりすることなく解放されます。永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは、偶発的な競合や中断されたリカバリから保護するためのものであり、同じファイルシステム UID を持つ別のプロセスに対するアテステーションではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証拠が必要になります。このリカバリコントラクトを持たない古いランタイムは、後継が真にクリーンなシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に無条件で古いバイナリへロールバックできると保証しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回遷移、およびリカバリ](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行可能ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を再確認し、一度だけ適用します |
| `omnitron runtime update status [digest]` | 永続化されたレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補もチェックします。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測されたサービング中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れを解放するか、プロセス移行後に以前のインストールを復元して検査します |

ローカル更新中の進行状況を確認するには、`omnitron runtime update status` を実行します。
エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。
検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

更新を準備するには、クリーンな Omnitron チェックアウトから Xec を実行します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備状態の条件、および復旧の制限事項を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、リストされたアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` を確認し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態を提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は、同じコミットおよびネイティブ Node プロデューサに対して検証済みのランタイムを再利用します。チェックアウトが変更された場合は新しい準備が必要です。開発用チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、再ビルド、アーカイブコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。選択されたアーティファクトが無効な場合、別のビルドへ暗黙的にフォールバックするのではなく検証に失敗します。準備フェーズではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの ID、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になります。古いバイト列を復元しても証明を復活させることはできません。新しいプロセスまたは別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけでは、検証をスキップする根拠にはなりません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その後、子孫の完了後にディレクトリをフラッシュします。各フェーズは、失敗を返す前に受け入れた I/O の完了を待機し、検証および永続化が成功した後にのみインストールを公開します。これらの上限により、バックアップ、ライブ状態、またはロールバックの受け入れ条件を変更することなく、直列処理の作業量を削減できます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスによって回収されます。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの ID とビルドロックを確認します。インストールされたランタイムと更新レシートは、クリーンアップ中も利用可能な状態を保ちます。

準備フェーズは、実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている正確なバックアップ試行が明記されます。復元処理、結果が不明な処理、およびローカル所有権が確認されていない操作は、引き続き受け入れをブロックします。これらが正常にキャンセルされたものとして扱われることはありません。

準備されたアプリケーションのヘルス状態は、最終検証まで受け入れの最低基準として維持されます。`apply` 時には、ヘルス状態の悪化は受け入れやプロセス変更の前に拒否され、レビュー済みの計画がより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは維持されます。アプリケーション世代、構成、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。これによりワーカーのローテーションが以前の計画と互換性を持つようになるわけではありません。[実装と有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。構成、起動順序、環境、リリース選択、およびオーナー/インベントリ ID は引き続きバインドされたままになります。

最終的な受け入れでは、ロール、アプリケーション、ヘルス、ソース監視、保持された起動定義、Console、およびネイティブコンテナを、15 分の単一期限内に観測します。明示的に保留中の起動または準備完了の観測は、その制限時間内に収束させることができます。インテントの変更や外部所有権が検出された場合は即座に拒否されます。読み取りの欠落や観測の期限切れが発生した場合は、正常である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを検査して完全なサービング状態を調停するか、復旧をリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` にそのステージ、理由、および報告された PID が示されます。更新をオフラインで検査すると、同じ理由が `receipt.error` に表示されます。`console` の観測では、保留中の Console 公開を特定できます。`applications` の観測では、新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は、現在の Console とアプリケーションがサービング中である間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、構成、およびマウントされたビルドは計画と一致している必要があります。レシートは、割り当ての開始時刻と完了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラは同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker の応答は、記録された ID と照合して調停されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが依然として Console の名前とポートを所有している間に、launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによって復旧がブロックされることもあります。オペレーター支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。サービング中の ID が確立されるまで、既存のコンテナとその構成を保持してください。

`d1068168` でビルドされたコーディネータは、監視下のシャットダウン後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。Docker が応答を失った場合、復旧処理は同じ退役レシートを使用してその ID を観測します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認する場合、最初に準備完了となった時刻が保持されます。

受け入れ時、コントローラは新しいバックアップを一時停止し、計画にリストされている未完了の試行をキャンセルできます。すでに終了した試行は、再実行することなく観測されます。その後、コントローラはプロセスを停止する前に、新しい復旧証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。サービング中のコントローラは、この受け入れ契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラは、スケジュールを復元してバックアップの影響を受け入れる前に、同じネイティブ更新レシートを読み取ります。保存されたスケジュールは、CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには、更新ダイジェスト/フェーズ、または証拠が欠落しているかもしくは無効な場合の `unconfirmed` 理由が含まれます。

シャットダウン前に受け入れが失敗した場合、更新は自身の一時停止を解放して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解放の確認応答が失われると、レシートには `draining` が残ります。そのフェーズの復旧では、アプリケーションを停止または復元することなく、同じ計画の受け入れのみを解放します。`omnitron backend status` は、引き続きすべてのアクティビティと復旧ブロッカーを報告します。

すべてのスタックがすでに正確な保存済みインフラストラクチャ保持レビューを持っていない限り、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画でそれらの再起動をカバーし、オーナーのロールバック用にアップグレードされたバックエンドを維持します。そのスコープと復旧契約については、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証器は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact` または `inspectRuntimeArtifact` をインポートします。後者は、検証済みのファイルシステムスナップショットに対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になり、実行や有効化のための永続的な認可とはなりません。

## デプロイをトレースする {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。リリース ID と受信先を、追跡している操作と照合します。転送の完了は配信が確認されたにすぎません。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者、および固定されたプロジェクトとフレームワークのコミットに対する Pipeline 定義を書き込みます。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済みの定義を読み取ります。出力は非公開に保ってください。実行状態の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録されたノード上の停止中の PostgreSQL および MinIO コピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行結果を使用します。次に、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の戻りをテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、戻りリリース、プローブコミット、および QA ノードに紐づく定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、そのブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を検査します。調整（reconciliation）はレシートを読み取ります。応答が欠落しているだけでは、受信側がすでに処理を実行したかどうかは判別できません。

- 選択したリリースについて、**実行中の世代を確認する**には `omnitron stack confirm-start <project> <stack>` を使用します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションを確認します。
- 完全な停止について、**元の操作を確認する**には `omnitron stack confirm-stop <project> <stack>` を使用します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止と一致させてください。
- 中断されたローカル更新の場合、`omnitron runtime update resume-apps <digest> <project> <stack>` は前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターとともに `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル対応コマンドである `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を検証してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上でレビュー済みのリースのみを廃止してください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは任意の親ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション                   | 効果                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` への明示的なパス                 |
| `-p, --project <name>`       | 初期プロジェクト名（デフォルト: CWD から自動検出）    |
| `-f, --foreground`           | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra`                 | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch`                 | デーモン全体でファイル監視を無効化                    |
| `--master`                   | 初回実行: クラスターのマスターとして設定              |
| `--slave [host:port]`        | 初回実行: スレーブとして設定。オプションでマスターアドレスを指定 |
| `--webapp` / `--no-webapp`   | コンソール UI の自動起動を切り替え                    |

フォアグラウンドでの起動は、CLI の終了ハンドラーではなく、デーモンのライフサイクルに制御を返します。プロセスは初期化後も RPC の提供を継続し、Titan がそのシャットダウンを処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — すべてのプロジェクト、スタック、およびインフラストラクチャコンテナをグレースフルに停止します。

### `omnitron release preflight` {#omnitron-release-preflight}

ツールの利用可否、設定されたビルダーのキャパシティ、実行中およびキュー内のジョブ、共有ストア公開のサポート状況を検査します。パイプライン内では `--json` を使用してください。

### `omnitron release builds` {#omnitron-release-builds}

コントローラージョブを一覧表示します（オプションで 1 つのプロジェクトに絞り込み可能）。エージェントや CI クライアントでは `--json` を使用してください。

### `omnitron release job` {#omnitron-release-job}

ID を指定して単一のジョブを読み取ります。完了するまでフェーズを監視するには `--follow` を使用してください。

### `omnitron release stop-build` {#omnitron-release-stop-build}

指定されたキュー内または実行中のジョブをキャンセルします。他のプロジェクトのスロットは維持されます。

### `omnitron stack check-release` {#omnitron-stack-check-release}

指定されたプロジェクト、スタック、およびリリース ID の受け入れ可否を確認します。これは Console のデプロイダイアログと同じ読み取り専用メソッドを使用します。拒否された場合はゼロ以外の終了ステータスを返します。

### `omnitron ping` {#omnitron-ping}

デーモンが稼働しているかどうかをプローブします。終了コード `0` = 稼働中、ゼロ以外 = 停止中です。

### `omnitron kill` {#omnitron-kill}

デーモンプロセスを強制終了します。`down` が応答しない場合にのみ使用してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションを実行し続けます。結合モードでは、デーモンがアプリケーションプロセスも所有するため、その障害によってアプリケーションが中断される可能性があります。OS 監視とアプリケーション監視はそれぞれ異なる責務を持ちます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS 監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択したガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントがチェック済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service uninstall` | 監視下のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を確認します |

準備処理では、デフォルトで両方のロールが選択されたシールドランタイムに設定されます。`--owner-runtime` は、すでにインストールされ検証済みの別のオーナーをその完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを使用してインストールしてください。停止中に `service install --prepare` を繰り返すことで、インストール済みの異なるロールをレビューできます。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境（現在のシェルに存在しないシークレットを含む）はそのまま保持されます。無効な保存レコードでは準備が拒否されます。インストール時は、ランタイム操作ロックの下で厳格なロールの一致が維持され、プロセスが停止し、ネイティブサービスが静止状態であることが要求されます。PID が欠落しているだけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行われません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | 書き込まれる内容 |
| -------- | --------------- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` の LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` の systemd ユーザーユニット |

**再起動はクラッシュ時のみ**行われるため、`up` と `down` の意味は従来どおり変わりません。グレースフルな `omnitron down` は終了コード 0 で終了し停止したままになりますが、クラッシュまたは `SIGKILL` では異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` の動作が失われることはありません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ単一のデーモンコードパス）。そのエントリーポイントが単一インスタンスの PID ガードを保持しているため、両方が同時にバインドされることはありません。

## 開発用 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、
起動前に既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージインストールは再解決されます。CLI および RPC はオンラインが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動または進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると、監視対象のローカルアプリケーションの更新が有効になります |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みインフラストラクチャ上で停止中のローカルワーキングツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力および現在のオーナー世代を記録された更新レシートと比較します。グローバル `--json` に対応しています。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中に保持するには `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して確認します。承認済みの起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止している状態で現在のファイルをレビューします。`--review <digest>` はレビュー済み状態を受け入れ、以前の不確定な試行を履歴に残します。 |
| `omnitron sdk registry` | 固定されたレジストリインストールを復元します |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイトと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。
ウォッチャーは `sdk dev` のフォアグラウンドで実行されます。選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイル所有権が検証された保持済みトランジションと、停止中のソースアプリケーションが必要です。`--stack` を指定すると、指定されたローカルスタックも確認します。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトとバインディングを復元しますが、アプリケーションの再起動や準備完了の証明は行いません。作業を再開する前に、`sdk status` とレビュー済みスタックの状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係が変更された場合、ビルドが不完全な場合、またはチェックポイントが古い場合は、`sdk dev` で再ビルドする必要があります。検査によってアプリケーションのインストール、ビルド、再起動が行われることはありません。

SDK の監視には、ファイルシステム監視のために Xec Loader を使用します。Omnitron 0.4.9 以降では、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従います。変更にビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない監視ルートや無制限の監視ルートは明示的なエラーを発生させます。アトミック保存が検出され、変更は結合され、ビルド中に行われた編集はビルド後に処理されます。生成された出力やインストール済みの依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待ちます。
[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成および安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有されている設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。任意の `--registration` により古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（任意のプロジェクト、`--stack <name>`） | 設定された依存関係とカバレッジ警告を表示します。グローバル `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録済みプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、インフラストラクチャ要件を報告します |

エイリアス：`omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*とは、プロジェクト内の名前付き環境（一般的な値: `dev`、`staging`、`prod`）です。スタックは、デプロイメントとインフラストラクチャの適用範囲を、プロジェクト内のアプリケーションのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトにわたる全スタック（`-p, --project` でフィルタリング） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` カンマ区切りの名前または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除 |
| `omnitron stack status <project> <stack>` | スタック内のアプリごとのステータス |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測（操作 ID および任意のリリース ID を含む） |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと予定された変更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [保持されたコンテナの観測](#revalidate-local)の管理者プレビューまたは確認。アプリケーションは検出された状態（停止中または実行中）のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | 保持されたコンテナを持つ実行中のローカルワーキングツリースタックにおける[ローカルゲートウェイ Lua リロード](#reload-local-gateway)の管理者プレビューまたは確認。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 構成されたストアから不足しているリリースを取得し、ターゲットの受け入れを確認し、ローカルスタック上にアーカイブをステージング |
| `omnitron stack start <project> <stack> [--release <id>]` | スタックを起動。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止したローカルスタックを登録済みソースから起動し、リリース選択をクリア。リリース専用スタックはこのオプションを拒否します。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止状態にあるノード上で保持されたリリースを再開。部分的または未確認の結果は非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | `--dry-run` で各ターゲットを検査。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションを停止するには `--keep-infrastructure` を追加します。実行には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイム詳細（コンテナ、ポート）を表示 |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効になり、選択されたリリースが保持されます。バックエンドやオーナーを再起動しても再び起動することはないため、明示的に `stack start` を使用してください。両方の停止モードは、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取る代わりに準備をブロックします。[確認済みスタック停止](./projects.md#confirmed-stack-stops)をご参照ください。

### ローカル Docker 再起動後の対応 {#revalidate-local}

同じコンテナが再び正常になったものの観測された世代が変更された場合、管理者は実行中のバックエンド上で証跡をレビューできます。これには、自身のインフラストラクチャを所有する登録済みのローカルスタック、保持された割り当て、および既存の保持起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更点を比較してください。確認するかどうかを決める前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が引き続き一致する | `unchanged` | 保存された起動承認は最新のまま維持されます。 |
| ネイティブ観測のみが異なる | `renew` | Omnitron はその観測を使用して承認を更新します。 |
| 新しい証跡から前回の起動を再現できない | `separate-review-required` | 監視は新しい観測を受け取ります。保存された起動は変更されません。 |

起動に独自のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナの置き換えや、オーナー、構成、Ingress バインディングの変更があると確認はブロックされます。どちらの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ実行中の独立所有ローカルワーキングツリースタックでは、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された既存の単一 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびマウントされているライブファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証した上で、`operation: "reload"`（または以前に確認されたリロードがモニターの調整のみを待っている場合は `"adopt"`）と 64 文字の SHA-256 `digest` を返します。`--review <digest>` で確認します:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty 構成をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して、同じマスター配下の代替ワーカーを待機し、`launch` が `renew` の場合にのみ保存された起動承認を更新します。確認中に RPC 確認応答が失われた場合、CLI は `outcome: "unknown"` とともに非ゼロで終了し、自動再試行を行いません。別のアクションを実行する前に、スタックを検査して再度プレビューしてください。

### 保持されたインフラストラクチャでの再起動 {#restart-with-preserved-infrastructure}

保持されたリリースの場合、実行前に保持起動を検査します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストを使用してその正確な起動を実行します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースの受け入れとネイティブインフラストラクチャの証跡を再確認します。プロビジョニング、セットアップ、マイグレーション、静的アップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更によって以前のダイジェストが無効になり、新たなレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動では、これを暗黙的に調整（reconciliation）へ置き換えることはできません。明示的な `--infrastructure reconcile` は、個別にレビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)をご参照ください。

初回起動前、または環境を変更した後は次を実行します:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（予定された作成/ダウンロードを伴う場合があります）、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様の変更、健全性、イメージと名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト構成はデーモンが読み込んだ構成であるため、プロジェクト構成ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイメント宣言を取得します。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受信先に対するパブリックホスト構成とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート構成を証明（attest）し、Linux 受信先での短寿命のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受信先のチケットを使用して、レビュー済みのホスト構成をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack>` | 停止したスタックのリリースと受信先をレビューします。返されたダイジェストを `--review` に渡すと、その配置が記録されます。 |

配置の決定によって移動先が特定されます。起動後にランタイムの健全性とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリケーションライフサイクル {#app-lifecycle}

`omnitron watch` は 1 つのアプリケーションのソース観測を制御します。登録状況を確認するには `omnitron watch status <app>`、プロセス実行中に保留するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け付けます。アプリを指定しない場合は、管理されている**すべて**のアプリに対して実行されます。

0.4.9 では、`start`、`stop`、`restart` はテキスト出力を使用します。これらはアクションを開始する前に `--json` と `OMNITRON_OUTPUT=json` を拒否します。結果としてのアプリケーション状態を構造化して観測するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを介して指定したアプリを起動。フリート全体の起動では、停止しているデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定された監視対象アプリケーションを一度に 1 つの子プロセスずつリロード。クラシックアプリケーションは再起動します。現在の一括コマンドは完全な再起動を呼び出します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2 つのスタックで共有されている短縮名の場合は、オペレーターが完全な名前を選択する必要があります。登録済みのハンドルがない場合、start と restart は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前付きの start がデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、構成済みのスタックも起動できます。管理されているすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。start と stop は、接続失敗を非ゼロの終了コードで報告します。0.4.9 では、restart はデーモンが利用不可であることを報告した後に終了コード 0 を返す場合があるため、その終了コードだけに頼らず観測されたアプリケーション状態を確認してください。リクエストの送信後に接続が切れた場合は、再試行する前に `omnitron list` を確認してください。明示的なデーモンのシャットダウンには `omnitron down` を使用します。

名前付きの `stop` は現在のプロセスグループを制御するものであり、有効なスタック内でアプリケーションの除外を永続化するものでは**ありません**。その後のスタック起動やブートリカバリーによって、そのアプリケーションが再び起動されることがあります。停止レシートが成功したからといって、代替用にポートやワークロード ID が利用可能なまま維持される保証として扱わないでください。`stack stop` は**スタック全体**に対する永続的なインテントを記録するものであり、同じスタック内の他のアプリケーションをアクティブにしたまま 1 つのアプリケーションだけを除外する代替手段にはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、パブリックなアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに1行、その後にトポロジプロセスごとに1行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決されたエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを作成します。既存の設定を上書きするには、確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用に空のアプリケーションおよびスタック設定を作成します。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジの1つのエントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行しており、行にはそのうちの1つの PID が出力されるため、稼働中のワーカー数もあわせて出力されます（例：`transform (worker) ×2`）。その数がトポロジの宣言から乖離している場合は、黄色で `×1/2` のように表示されます。`doctor` も同じ乖離を検出項目として報告します。

`RST` は、その行の再起動回数をカウントするものがない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しており、プールはスーパーバイザーの子プロセスではないため、プール行に対する正確な表現は「追跡対象外」となります。`0` にしてしまうと、「一度も再起動していない」と「カウントされていない」の区別がつかなくなるためです。

`UPTIME` は、その行に PID が表示されているプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスの場合、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは Console の **System** と同じ境界付きコレクターを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗を確認するには `snapshot.unanswered` を参照してください。終了コード 1 は、読み取り不能、古いデータ、部分的な読み取り、またはホストクロックが進みすぎていることを示します。その場合でも、JSON には成功したすべての計測値が含まれます。

スタックの起動でも結果が JSON で公開されます。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままになります。リクエストを再試行する前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーおよびバックエンドのガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。`[app]` を省略すると、デーモン自身のログを読み取ります。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーム表示します |
| `-n, --lines <N>` | 最新の N 件のエントリを表示します（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重要度を指定します。完全一致させる場合は `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動フォールバックします） |
| `--node <name-or-id>` | 登録済みのリモートノード1台からレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください。

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は同時に指定できません。ローカルマシンを対象とする場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを意味するわけではありません。

### `omnitron monit` {#omnitron-monit}

ライブ TUI ダッシュボード — プロセスごとの CPU / RSS / 再起動回数をリアルタイムで表示するターミナルアプリです。`q` で終了します。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによる複合ヘルスレポートを表示します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU / メモリ / レイテンシ / RPC カウンターのスナップショットを表示します。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告したヘルス状態、宣言された readiness、および HTTP/TCP の可用性を確認します。プロセスが稼働中であることや HTTP 200 が返ることは、失敗したアプリケーションチェックを上書きできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには、`omnitron --json health-check [app]` を使用してください。人間向け出力モードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

既知のホスト上の Docker + SSH をスキャンし、まだレジストリに登録されていない Omnitron 管理対象プロセスを検出します。既存のフリートを移行する際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言された1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションやシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数である必要があります。固定プールでは 1 から設定済みの `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを指定できます。自動プールでは宣言された初期サイズを最小値として保持し、設定済みの最大値（省略時は初期サイズの4倍）を使用します。

これにより、再起動するまでの実行時メンバーシップが変更されます。アプリケーション設定自体は書き換えられないため、再起動すると宣言されたサイズに戻り、自動スケーリングは引き続き有効のままになります。結果には選択したプールの観測数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を1パスで検査し、問題を特定する根拠と修正コマンドとともに報告します。

スキーマが欠落しているデーモンであっても RPC には問題なく応答してしまうため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出項目の `id` は発生元の領域名で始まるため、この表は出力で使われるリストと一致しています。

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集約しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、およびアプリが主張するポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量、および Linux RAID や NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラコンテナ、そのヘルス状態、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、保留中のマイグレーション、および単に大きいだけでなく肥大化しているテーブル |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | Console が配信されているか、またそのプロキシがデーモンに到達できるか |
| `logs` | 1日のエラーの大半を占める単一メッセージ、単一メッセージではないものの繰り返しが多くを占める状態、行の二重保存、無制限にリトライされている操作 |
| `alerts` | 式が絶対に発火しない有効なアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているかどうか |
| `project` | デーモンからではなくファイルから読み取った、すべての登録済みプロジェクトの設定 |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | ギャップが見落とされないよう、チェック自体が失敗した項目 |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（下記参照） |

いずれかの検出項目の重要度が `error` の場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題は見つかりませんでした」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達不能なデータベースがあると5つのチェックが連鎖的に実行不能になり、応答しないデーモンがあると7つのチェックが実行不能になります。このセクションがなければ、サイレントな欠落とクリーンな結果が同じように表示されてしまい、運用者を逆の判断へ導いてしまいます。

`--json` では、同じ区別が2つのフィールドで表されます。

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

`ok` は「何も見つからなかった」ことを示し、`complete` は「すべて検査した」ことを示します。`ok` だけを見るゲートでは、健全なインストール状態と未検査の状態を区別できません。

検出項目には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告するはずだった `id`、または複数の項目を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に把握しておく価値があります。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出項目は該当プロジェクトのディレクトリで `omnitron up` が失敗した際に伝えられる内容と同じものになります。何時間も前に読み込んだ設定を保持しているデーモンでは、その後ファイルが編集されたかどうかを判別できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断 — 公開されているサービス、メモリ内訳、保留中のリクエストを表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ/サービスの代わりにライブ DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルト `mermaid`） |
| `--focus <token>` | グラフを1つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルト `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

（プロジェクト / スタック / アプリごとのオーバーライドをマージした後の）アプリの解決済み環境変数を表示します。

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で、同じ[ロールとプロセスの確認](#check-a-running-node)を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みリモートを一覧表示します |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測結果、およびアプリケーションプロセスを検査します |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータスを表示します |
| `omnitron fleet health` | フリート全体のヘルス状態を表示します |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクスを表示します |

登録された Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確認された権限、理由、リースの鮮度、エポック、および受信者フェンスされた操作を表示します。`--json` をサポートしています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示の端末入力または stdin を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な stdin 入力です |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |

デーモンは SQLite 状態ストア内に暗号化エンベロープを保存します。従来の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイル変更にフォールバックすることはありません。

値を省略すると端末上でエコーバックなしに入力でき、あるいは stdin 経由で安全なソースから供給することもできます。入力は 64 KiB に制限されており、末尾の 1 つの LF または CRLF は削除されます。空の入力や、位置引数と `--stdin` の競合する指定は拒否されます。位置引数での値の指定は互換性のために残されていますが、シェル履歴やプロセス引数によって露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が想定されている場合にのみ使用してください。

参照はプロジェクト設定（たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` など）に保持してください。参照により、どのアプリケーションがその値を受け取るかを制限できます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に含めないでください。保存時の暗号化を行っても、ボールトのパスフレーズ、状態バックアップ、およびホストアカウントを保護する必要がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH stdin チャネルを通じて解決済みの設定とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作を保護します。ノード設定はプライベートファイル（0600）として実体化されるため、アプリケーションはコントローラから独立して再起動できますが、そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断用リダクタが使用されますが、アプリケーション自体もシークレット値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的に再試行されません。再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### スタックのデプロイとロールバック {#stack-deployment-and-rollback}

ビルド済みのリリースをデプロイするには、`omnitron stack start <project> <stack> --release <id>` を実行します。以前のリリースに戻す場合も、レビュー済みの以前の ID を指定して同じワークフローを使用します。アドミッション、該当する転送チェック、およびレディネスは引き続き適用されます。ローカルスタックの準備、制御された切り替え、およびロールバックについては、[ローカルスタックを固定する](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` と `omnitron rollback` は拒否コマンドとして残されており、アプリケーションを変更せずにゼロ以外の終了コードで終了します。以前のアプリ単位のパスでは現在のコードを再起動することはできましたが、指定されたバージョンのインストールや以前のアーティファクトの復元はできませんでした。対応する RPC ミューテーションも同様に、データベースやプロセスを変更する前に拒否されます。履歴レコードで戦略ラベルが受け入れられていても、ローリング、ブルーグリーン、またはカナリアロールアウトが意味されるわけではありません。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

配信や起動を行わずにアプリケーションアーティファクトをビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

実行中のスタックに対する Tor hidden service の onion アドレスを表示します。トップレベルコマンドであり、フラグはありません。

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされたインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、そのボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録されたスタックを解決してローカルコンテナまたはリモートのノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--dry-run]` | スタンドアロンエコシステムで、選択したアプリケーションをパッケージのマイグレーションスクリプトに解決し、各パッケージを依存関係順に 1 回ずつ実行します。`--dry-run` でパッケージをプレビューします。スクリプトが失敗するとシーケンスは停止し、該当するアプリケーションが特定されます。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナを再作成します。 |

インフラストラクチャの直接変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナをプロビジョニングまたは削除してください。登録済みノードにはクラスタライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します。 |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みのリビジョンを置き換えます |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output]` | ステップ、試行、ステータス、および必要に応じて保持された出力を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` が必要です。パラメータはソースの置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行では、ステータスコマンドの終了コードがゼロ以外になります。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンIDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言されたMinIOバケット、Torキー、およびデーモン状態を巡回して取得します |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行時刻を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモンで[スケジュール済みデータベースの除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は手動バックアップのみ可能なデータベースを識別します。JSON出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` を実行した場合は、引き続き選択されたデータベースが取得されます。

リソースのバックアップには、明示的なプロジェクトとスタックを指定してください。アプリケーションのライターが停止している間に保持されているインフラストラクチャは、引き続き指定可能です。デーモンはコンテナの所有権を検証し、そのイミュータブルなIDを使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。リストアでは、別のスタックを選択する代わりに、利用できない元の場所を拒否します。元のメタデータを持たないレガシーアーカイブでは、対象となるローカルターゲットが厳密に1つだけ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLIおよびConsoleクライアントは `OmnitronBackups` Netronコントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットの一覧や失敗を含め、各ターゲットを独立して報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象としており、リモートのデーモンへ自動的に問い合わせることはありません。MinIOのバケット一覧はスタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケット名を指定できます。

オブジェクトの内容は、同時実行数が制限された共有バックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベートな認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。`full` パスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、ライターを静止させてください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残します。また、既存のバケットが必要です。リストアが中断された場合は、ライターを再開する前にリストア先の整合性を調整（リコンサイル）してください。

データベースダンプは、プライベートなステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一の期限（デッドライン）を適用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。出力先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容と親ディレクトリが同期されます。公開またはインデックス作成を確認できない場合、完了した出力先ファイルは保持され、エラーにはそのファイル名と不確実な状態であることが示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLiteインデックスが同じIDとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、0以外のCLI終了ステータスを返します。リストアおよびスケジュールの変更には肯定的な確認応答が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを表示します。以前に失敗したスケジュールパスは、それ自体は成功したステータスクエリ内でも警告として残ります。

`omnitron backup schedules` は、スケジュールとその最新の結果の横に、有効なデータベース転送バジェットを表示します。`--json` も同じ診断データを返します。バジェットを超過した操作は失敗となり、部分的なバックアップが成功とみなされることは決してありません。PostgreSQLのリストアは、個人の `psql` スタートアップファイルを無視し、最初のSQLエラーで停止します。SQLエラーやタイムアウトが発生しても、ターゲットに適用済みのステートメントはロールバックされません。リストアは単一のトランザクションではないためです。再びリストアするか別の方法で復旧するかを決定する前に、ライターを停止したままリストア先を調査してください。

ローカルのDockerクライアントが終了したことは、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットは、このデーモン上の各PostgreSQLダンプまたはリストアに適用されます。S3転送およびTorアーカイブには個別の制限があります。データベースごとの上書き設定や、検証済みのコンテナ内exec終了機能は実装されていません。

### 1つの操作を検査およびリコンサイルする {#backup-operation-recovery}

**Omnitron 0.4.13以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用するため、CLI専用のジョブレジストリは別途存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は、未完了のバックアップおよびリストアの試行を一覧表示します。完全なUUIDを指定すると、終了履歴を含むその試行の詳細を読み取ります。検査は読み取り専用です。キャンセルおよびリコンサイルには管理者権限と、検査時に確認した正確なリビジョンが必要です。古いリビジョンを指定した場合は、新しいリビジョンを取得してアクションを再実行することなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、制限時間内で確認を待機します。リコンサイルが成功しても、バックアップが **failed**（失敗）として返されることがあります。これは、実行の停止が確認されたことを意味しており、アーカイブが作成されたことを意味するものではありません。未完了または不明な結果の場合は、0以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSONエラー内に完全なレシートを含めます。未レビューの試行はリソースの占有（claim）を保持したままになります。どちらのコマンドも、作成が確認応答されていない不完全なアーカイブを昇格させたり、コンテナIDを捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れのデータベース転送にはコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対応する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確定します。`unknown` レシートは、期限が経過し、実行のリコンサイルが依然として必要であることを意味します。操作UUIDは、レシートを転送フェーズおよびアーカイブのバイト数を含むデーモン診断情報と紐付けます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、一致するスケジュールパスまたはデーモンエラーを確認してください。

### 不明なバックアップをレビューする {#backup-unknown-review}

**Omnitron 0.4.13以降で利用可能です。** エグゼキュータのリコンサイルによってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功、失敗、または停止したと主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビュー済みのリビジョンを元のレシートに記録します。状態は `unknown` のままであり、完了の証拠や認定済みのアーカイブはありません。既存のアーカイブおよび未解決のステージングファイルはそのまま残ります。古い操作IDは再実行できません。**新しい** バックアップIDがそのデータベースを占有できるようになりますが、ネイティブのリコンサイルによって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアやその他の影響を与える操作はブロックされたままになります。コントローラが依然としてその試行を所有している間、またはランタイムハンドオフを準備している間は、レビューは拒否されます。`backup operations` には、レビュー済みの不明な試行も引き続き表示されます。

終了ステータス0は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで判断を繰り返すのではなく、元のレシートを検査してください。キャンセルおよびリコンサイルは、それぞれ独自の結果チェックを保持します。

このRPCより前のコントローラに対しては、`--offline` が同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンなシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止 **しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラ上での通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイム選択、バックエンドの置き換え、および復旧処理は、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッション上の判断であり、欠落した実行レシートを修復するものではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再び有効になります。

Omnitron 0.4.9では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（排他保護）されます。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によってRPCやハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したまま保たれます。削除は、ファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告されたIDを検査してください。ファイルがすでに存在しない一方で、インデックスに未完了のクリーンアップが保持されている場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Podを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイ用に物理マシンや仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが動作しているかどうかを問わない SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みのノードと最後に観測された接続状況を表示します。`--json` を指定すると `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続確認を行います（省略時は全ノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者専用） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みワーカー 1 台から[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用します。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測結果を取得していないことを意味します。同じコマンドは古いバージョンのコントローラーに対しても動作します。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。インライン鍵が設定されているノードの読み取りまたは編集時には **Keep stored key** と表示されます。ノードのホスト、ポート、または SSH アカウントを変更するには、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報はリカバリ用に保持され、コントローラーは移行保留中であることを報告します。

`node reconcile` は `--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠損しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明（proof）を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。`after`、`through`、`epoch` を引き継いで再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答（acknowledgement）が失敗した場合は、同じカーソルで再試行してください。完了した修復を繰り返しても、新しいサンプルは作成されません。

ソースは照合（reconciliation）プロトコルをサポートしている必要があります。未検証のエントリがない古いノードは no-op として応答します。欠損がある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[履歴照合](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の LF/CRLF 1 つが除去されますが、スペースは保持されます。入力の上限は 64 KiB です。シークレットをコマンドライン引数として渡すことはできません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に紐づきます。そのため、既存の鍵認証ノードに鍵のパスフレーズを渡す際、`--ssh-auth key` を再度指定する必要はありません。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` を指定すると、このインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます。必要に応じて、自動起動の設定を変更せずに一時的に起動します |

Omnitron 0.4.13 では、CLI とデーモンに対して統一された 1 つの Console ライフサイクルを提供しています。起動時には、稼働中デーモンのローカル管理者ソケットと、構成されたポートおよび公開ポリシーが使用されます。ステータス確認と停止は Docker を独立して検査するため、バックエンドに障害が発生していても Console を停止できます。レビュー済みのアクティブなランタイムアップデートが進行中の場合、そのレシートが終端状態に達するまで Console の変更は保留されます。これらのローカルライフサイクル操作は、ネイティブの macOS/Linux ロックを使用します。

5 つのコマンドはすべてグローバルな `--json` をサポートしています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。起動時には観測された `running`、`healthy`、`port`、`url`、`autoStart` が報告され、停止時には `stopped` と `autoStart` が報告されます。`autoStart` が null の場合は、更新対象となる保存済みデーモン設定が存在しなかったことを意味します。open コマンドはシステムのブラウザランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーは、`outcome: "not-started"`（例：デーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console アクションは完了したものの、システムブラウザを開くなどの後続ステップが失敗した場合）を区別します。applied の結果はロールバックされません。再試行する前に `omnitron --json webapp status` で状態を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースを再インデックスします |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対するクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラーなど） |
| `2`  | デーモンに到達不能 |
| `3`  | 認可エラー |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能なチェックのために `jq` へパイプします。
- **`omnitron logs my-app -f --grep error`** — 頻出パターンに絞ってログをリアルタイム追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符で囲んだ JSON 文字列を指定している点に注意してください。
- **`up` の前に `omnitron status`** — すでに何が実行されているかを事前確認することで、誤った二重起動を防ぎます。
- **エージェントワークフローでの `omnitron --json`** — スタイル付きの出力は安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` はプロジェクトおよびランタイムのコミットからアーティファクトをビルドし、検証します。ビルド、アテステーション、アーティファクトストアの転送、保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイと並べて現在のスタック状態、ノードの到達可能性、アプリケーション数を確認できます。`--json` でも同じ証跡が返されます。終了コード `2` は現在のリリース ID が未報告である場合など、不完全な応答を示しており、「何もデプロイされていない」という意味として扱ってはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在稼働中であることを保証するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、改変、曖昧な一致、利用不能なノードバックエンドは引き続き可視化されます。JSON ではこれらの結果を `installed` に保持し、検証済みの起動レシートや監査履歴とは分離します。ブートストラップの一致は部分的な確認にすぎず、インストールまたはロードされたすべてのコードを証明するものではありません。この操作はビューアー権限でも利用でき、ノード、アーカイブ、時間の制限によって境界が設けられています。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成し、生成されたパスワードをボールトに保存します。`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツールの実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` で期限付きロックを設定し、`off` で解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールドされた Linux ビルドを取り込みます。同一のインポートでは不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` をサポートします。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して適格性確認（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格となった後にプランを送信します。`--wait` は適格性確認またはアクティベーションを追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンドアップデートを計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id>` | 不確実な結果を現在のノードの証跡と照合して確認します。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがダーティな場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16–1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアになった RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | 変更を加えずにリモートホストのサービスを検査します。オプションで繰り返し指定可能なセレクタとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けるには `--before-id <entry-id>` を使用してください。2 つのカーソルオプションは併用しないでください。`--limit` は 1–500（デフォルト 50）を受け付けます。 |

アカウントクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサス（実態調査）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除をリクエストします。クリーンアップを適用する前に、センサス結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が公開されます。CLI と Console では、プランを適用する前にそれらの ID、リビジョン、およびリソースが表示されます。完了したアーカイブは引き続き利用可能です。終了した試行はキャンセル不要ですが、変更された試行や新しく開始されたアクティブな試行には再レビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作で生成されたレシートを使用してください。復旧は新規リリースではなく、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有の Ingress を管理します。`status` は設定済み世代と観測済み世代を読み取り、`recover` は中断された公開処理を復旧します。マニフェスト駆動の操作では、compare-and-swap チェックに期待される世代を使用するため、古い計画がより新しいオーナー状態を上書きすることはありません。利用可能な操作については `omnitron infra ingress --help` を参照し、対象のホストとオーナーに属する JSON マニフェストを指定してください。

計画的なメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に検証と適用を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` 用に、以前の世代とメンテナンス中のオーナーリビジョンを保持してください。トラフィックの再開は、非公開のレディネスチェックが通過した後にのみ行ってください。Ingress の復元はルーティングを変更するものであり、アプリケーションプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動を跨いで持続します。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` および `omnitron terminal` は、Console と同じサービスおよびポリシーを使用します。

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

パスワード入力、アカウントのページネーション、およびアトミックなロール変更については、[Console アクセス](./access.md)を参照してください。独立して検証されるホストピン、セッションの所有権、および `Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md)を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録情報に署名します。`--key-file` と `--output` を指定して、公開署名済み登録情報を書き出します。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンから取得した有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウント一覧 |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | compare-and-swap によるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストのフィンガープリントを検査または明示的に信頼 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有するターミナルを終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対象の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、および `upload-abort` があります。すべて `--json` に対応しており、整合性チェック付きの更新操作では観測済みの `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によってアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` でノードペアを調査できます。フラグ、使用例、所有権、制限、および復旧については、[ファイルワークスペース](./files.md)を参照してください。

スタックの stop/status JSON には、ノードごとの確認結果を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまで CLI は異常終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に何を行うか
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — 同等の機能を提供する GUI
