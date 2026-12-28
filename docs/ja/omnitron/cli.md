---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで承認される内容を確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルビルド、設定、マイグレーションの各コマンドは CLI プロセス内で実行され、アプリケーションマイグレーションはデーモンが起動していなくても実行できます。

お使いの環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開済みパッケージに含まれるものよりも新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用のチェックから始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | リモートリクエストであっても、CLI バージョンはコマンドを実行しているマシンのものになります。 |
| ノード全体が更新されたか？ | backend、owner、guardian の各行でパッケージと Git コミットを比較してください。バックエンドのハンドオフにより、他のロールが以前のビルドのまま残る場合があります。 |
| 観測データは最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間（age）、およびオーナーエポックを確認してください。 |
| 稼働中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルを広げて、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュ（-）は、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルス状態とリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンラインのプロセスでも、依存関係の待機中である場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証跡の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールとアプリケーション世代を確認してください。

## 単一のスタックを調査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのみをフォーマットします。入力した名前はブラウザ内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、最初にスナップショットを取得し、同じプロセスに対して正常な観測が 2 回行われるのを待ちます。`reports` と `dev` はお使いのプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測の合間に置換プロセスがオンラインになる可能性があるためです。CLI はリリース、起動、インフラストラクチャの証跡とともに、各プロセスの世代、PID、再起動回数を確認します。ID が変化した場合は、新たな 2 回の観測ペアが開始されます。タイムアウトした場合、スタックは変更されません。

前提条件が欠けている場合は、起動を決定する前に[予定されている変更を確認](#stack-management)してください。リモート転送の場合は、操作内容を[デプロイ記録](#trace-a-deployment)と比較してください。[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON を出力し、スピナーやスタイリングを抑制します |
| `--version` | CLI バージョンを表示します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、stdout に 1 つの `{ "ok": true, "data": ... }` 結果を返し、エラー時は stderr に `{ "ok": false, "error": ... }` を出力します。マシン向け出力は明示的なアクションコントラクトです。非対応のコマンドは、**アクションを読み込んだり実行したりする前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` を返します。操作を実行してから出力についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、エイリアスにも適用されます。

JSON 対応として宣言されたコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` および `outcome: "unknown"` が報告されます。この場合、操作自体は完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは出力を検証し、終了前に stdout と stderr をフラッシュするため、大規模なログエクスポートを別プロセスへパイプしても欠損しません。JSON 結果と終了ステータスの両方を確認してください。

## コマンドインデックス {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断** | `doctor`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップの依存関係宣言をプライベート SQLite に明示的にキャプチャします。admin 権限が必要で、制限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer 権限でも引き続き利用可能です。アプリケーションや依存関係のリビルド後にリフレッシュを実行し、`project topology` または `topology show` でソース取得時刻やカバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、以前のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology show <project> <stack>` は、設定済み、望ましい（desired）、および観測された（observed）配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受理します。受理によって実行可能な設定が変更されたり、マイグレーションが実行されたりすることはありません。[トポロジーのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定を選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビュー、`up --to NAME` はプレフィックスの選択、`down --steps N` はサフィックスのロールバックを行います。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。直接的な `up` および `down` の実行にはスタンドアロンインストールが必要です。クラスター構成のコントローラースキーマを変更する場合は、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置換 {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行（resident execution）をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置換します。`backend abort <checkpoint>` はリタイア前に準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中バックエンドを横取り（プリエンプト）することを拒否しますが、起動選択の公開が中断された場合には検証済みの後継を調停できます。パブリックなバックエンド API が利用できない状態で中断された有効化を読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を一切行いません。復元された準備済みソースが準備完了証明書（ready certificate）を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールの場合、チェックポイント引数やその他のリカバリーフラグと組み合わせずに、`omnitron --json backend recover --certified-source --check` を実行して証明済みレコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して同一リリースでの継続を認可します。検査によって誤ってリカバリーが実行されるのを防ぐため、位置引数のチェックポイントと一緒に `--review` を渡すと拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みのリリースを有効化せずに永続ストレージへコピーします。`omnitron backend installation --json` は、その起動選択と未完了の有効化を報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナー（execution owner）が停止している間のみ、インストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択を確定し、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは選択された CLI に追従しつつ、リカバリー用の個別の管理ブートストラップを保持します。以前の更新によってランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりはせず、未完了の有効化がある場合は拒否されます。通常のヘルプやバージョンの呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返さずにプライベートな選択を読み取りますが、バックエンドの起動や遷移時には引き続き封印済みランタイム全体が検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、そのインスタンスに対して候補の CLI を実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

この結果により、現在のリリース、提案されたリリース、およびマイグレーションのスコープが特定されます。このチェックはアプリケーションがオンラインの間にも実行できます。選択処理では、バックエンドとオーナーが停止した後にインストールロックの下で同じチェックが繰り返されます。クラスターコーディネーションが無効化された独立監視下のワーカーは、両リリースにおける完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールは、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、別途データ遷移が必要です。コールド選択のチェックに成功しても、稼働中のオーナーとの互換性が保証されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用時には、ジャーナルリビジョンを通じてそれらの所有済み試行のみをキャンセルできます。候補はリタイア前に引き続き凍結チェックポイントを検証します。レビューによってリカバリー証明書が公開されるわけではありません。不明な結果や新しいバックアップ試行は遷移をブロックします。スタンドアロンのアップグレードはそのコマンド内で新しいアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスの場合、`omnitron backend guardian prepare <sealed-runtime>` はプライベートな遷移プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーおよびアプリケーションプロセスを保持したまま、そのプランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は共有マイグレーションロックの下でそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用済みの同じ拡張を修正後の候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、その 2 つの封印済みリリース間のアップグレードまたはロールバックに対して、その厳密な適用済みプランを要求します。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張後にコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードのマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションの適用も新しい拡張の承認も行いません。実際の選択には引き続きバックエンドとオーナーの停止が必要です。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。ドレインや委譲を行う前にオーナーが宣言したライフサイクル契約を検証し、非互換なオーナーの場合は計画的なオーナー遷移が必要になります。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリー {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが稼働したまま残る場合があります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート時の異常終了レシートがあると起動が拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保持し、ノード固有のドレインおよびロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートなリカバリープランを封印します。非 Node プロセスを含め、クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID をカンマ区切りのリストとして指定してください。このプランには、プロセスのライフタイム、ホストのブート、構成されたサービス、コントローラージャーナル、および異常終了したオーナーのレシートがバインドされます。Linux では構成された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、および保持されたプロセスグループが記録されます。このコマンドはプライベートなプラン／シールレコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送信したりはしません。変更されたプランや古い未封印のプランは、新たに準備し直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナーのアイデンティティが終了していること、構成された両方のサービスが停止していること、観測された所有権グループが空であること、記録されたすべてのライフタイムが消滅していること、およびカーネル上に実行ソケットが存在しないことが必要です。観測結果が不明または不完全である場合や、構成、ジャーナル、ブートセッション、またはプランが変更されている場合、リカバリーは拒否されます。古いオーナーソケットであることが証明されたもののみが削除されます。元の異常終了レシートはアーカイブされ、正常なシャットダウンであったかのように書き換えられることはありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されずにすでにデタッチされ親プロセスが変更されたプロセスを確実に発見することはできません。独立して記録された子孫プロセスを含めてドレインを監査し、プロセス名検索の結果が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` のテキストは同じカーネルが稼働を続けていてもドリフトする可能性があるため、タイムスタンプの変化は再起動の証明にはなりません。異常終了を示すレガシーレシートは、テキストが異なっていても明示的な調停が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま現在の UUID をバインドします。起動時刻テキストに基づく古いプランは再準備する必要があります。真に正常なレガシーレシートは引き続き通常起動の対象となります。レガシーまたは不正な形式のログライターアイデンティティは、その PID が生存している間は未確認（unconfirmed）のままとなり、診断情報によって不確実性が説明され、ネイティブでの終了が確認された後にのみリカバリーが進行します。

互換性のある代替オーナーは、アプリケーションを起動する前に、カーネルロックの下で確認応答（acknowledgment）を一度だけ消費します。Linux では `flock`、macOS ではネイティブの `lockf` が使用されます。Node はヘルパーの終了後もロックされたファイルディスクリプターを保持し、プロセスが終了するとロックファイルを削除したり古い PID を信頼したりすることなくロックが解放されます。また、最終的な確認応答の公開が失敗した場合でも、永続的な消費レコードによってリプレイが防止されます。これらのプライベートレコードは偶発的な競合や中断されたリカバリーから保護するためのものであり、同じファイルシステム UID を持つ別のプロセスに対する認証（attestation）ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリー契約を持たない古いランタイムは、代替ランタイムが真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に無条件で旧バイナリへロールバックできると保証しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回遷移、およびリカバリー](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update`
は、ローカルスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリプランを記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 プランを再確認し、1 回適用します |
| `omnitron runtime update status [digest]` | 永続的なレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作を停止、開始、または再実行することなく、完全に観測されたサービング候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update reserve <directory>` | ビルド前にローカルクリーンアップロック下で一時ビルドワークスペースを登録します |
| `omnitron runtime update discard <directory>` | 不要になった登録済みの一時ビルドワークスペースを解放して削除します |

`omnitron --json runtime update` の実行中に標準エラー出力（stderr）へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープに変更がない場合は、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。
エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデータが各フェーズに入った最初の時刻が記録されます。
検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、およびリカバリ制限を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧表示されたアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` を検査し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態でサービスを提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は使用前にローカルで検証され、再ビルド、アーカイブコピー、または CI リクエストは行われません。選択されたアーティファクトが無効な場合、別のビルドへ静かにフォールバックするのではなく検証が失敗します。準備処理によってランタイムが有効化されることはありません。

**Omnitron 0.4.13 以降:** ホスト準備は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されるとその証明は無効になり、古いバイト列を復元しても証明を復活させることはできません。新しいプロセスまたは別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 によって検証のスキップが許可されることはありません。

パッケージングでは最大 4 つの独立したパッケージを同時にコピーします。インストールでは最大 16 個の通常ファイルを同時にフラッシュし、その後、配下のエントリに続いてディレクトリをフラッシュします。各フェーズは受け入れた I/O の完了を待ってから失敗を返し、インストールは検証と永続化が成功した後にのみ公開されます。これらの上限は、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく直列処理を削減します。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備されたプランを返します。一時ビルドディレクトリは別プロセスによって回収されます。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録された各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みのランタイムと更新レシートは、クリーンアップ中も引き続き利用可能です。

準備処理は、実行中の作業に対して読み取り専用です。そのプランには、更新の適用によってキャンセルされる可能性のある、ローカル所有の正確なバックアップ試行が明記されます。リストア、不明な結果、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックします。これらがキャンセル成功として扱われることはありません。

準備されたアプリケーションのヘルス状態は、最終検証まで受け入れの最低基準として維持されます。`apply` の際、より悪化したヘルス状態はアドミッションやプロセス変更の前に拒否され、レビュー済みプランがより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは維持されます。アプリケーション世代、設定、ロール、インフラストラクチャを含むその他の変更には、引き続き既存のチェックが必要です。これによりワーカーローテーションが以前のプランと互換性を持つようになるわけではありません。[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベート再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしてもプランは無効になりません。設定、起動順序、環境、リリース選択、およびオーナー/インベントリ識別子は引き続き拘束されます。

最終受け入れでは、ロール、アプリケーション、ヘルス、ソースウォッチ、保持された起動定義、Console、およびネイティブコンテナを単一の 15 分の期限内で観測します。明示的に保留中の起動または準備完了の観測は、その制限時間内に収束できます。インテントの変更または外部所有権は即座に拒否されます。読み取りの欠落または観測の期限切れが発生すると、正常である可能性のある候補を自動的に退役させることなく `recovery-required` が記録されます。レシートを検査して完全なサービング状態を調停するか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` を含むビルドの CLI は、期限切れとなった制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` がそのステージ、理由、および報告された PID を識別します。オフラインで更新を検査すると、同じ理由が `receipt.error` に表示されます。`console` 観測は保留中の Console 公開を識別できます。`applications` 観測は、新しいプロセス世代を待機しているアプリケーションの名前を示すことができます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を伴うプランは、現在の Console とアプリケーションがサービスを提供している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドはプランと一致している必要があります。レシートは、割り当ての開始時刻と完了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合して調停されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナがまだ Console の名前とポートを所有している状態で、launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによってリカバリがブロックされることもあります。オペレーター支援によるリカバリをスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。サービング識別子が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` を含むビルドのコーディネーターは、スーパーバイズされたシャットダウンの後にどのコンテナがパブリック名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID によって解放します。Docker が応答を失った場合、リカバリは同じ退役レシートを使用してその ID を観測します。パブリック名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻が保持されます。

アドミッション時に、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行せずに観測されます。その後、コントローラーはプロセスを停止する前に、新しいリカバリ証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。サービングコントローラーは、このアドミッションコントラクトに対して `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に保存済みスケジュールが再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには、更新ダイジェスト/フェーズ、または証拠が欠落しているか無効な場合の `unconfirmed` 理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解放して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解放の確認応答が失われると、レシートに `draining` が残ります。そのフェーズをリカバリすると、アプリケーションを停止したり復元したりすることなく、同じプランのアドミッションのみが解放されます。`omnitron backend status` は引き続きすべてのアクティビティとリカバリブロッカーを報告します。

ロールバック先のバックエンドも、すべてのスタックに保存済みの正確なインフラストラクチャ保持レビューがすでにある場合を除き、レビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、この機能は以前のランタイムには追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行がレビューおよび有効化された後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランでそれらの再起動がカバーされ、オーナーのロールバック用にアップグレード済みバックエンドが維持されます。そのスコープとリカバリコントラクトについては、[バックエンドの引き継ぎ](./backend-handoff.md)を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になります。これは実行または有効化のための永続的な認可ではありません。

## デプロイをトレースする {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および送信先（recipient）を照合してください。転送の完了は配信が確認されたことを示すにすぎません。ウィンドウを閉じる前に、各世代の起動とヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者（issuer）および固定されたプロジェクトとフレームワークのコミットに対応する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含めて保存済みの定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止状態の PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行結果を使用します。次に `omnitron stack rehearse-migrations <project> <stack> <release>` により、そのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の切り戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、切り戻し先リリース、プローブコミット、および QA ノードに紐づけられた定義を生成します。その QA ステップでは、固定された検証器（verifier）と入力を用いて `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、対象がこのリリースを受け入れられるかどうかを報告します。何かを停止する前にブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

最初に `omnitron pipeline reconcile <runId>` で元の実行を検査してください。リコンシリエーションはレシート（receipt）を読み取ります。応答がないという事実だけでは、受信側がすでに処理を実行したかどうかを判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動せずに実行中のアプリケーションが確認されます。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止操作と一致させてください。
- 中断されたローカル更新については、`omnitron runtime update resume-apps <digest> <project> <stack>` により、前提条件の失敗後にスキップされたアプリケーションをプレビューできます。`--review` を指定する前に、提案されたリストを検証してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターとともに `omnitron fleet rollout inspect-stage-fence <node>` を使用してください。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を検証してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上でレビュー済みのリースのみを無効化（retire）してください。内部的な `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション                       | 効果                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` への明示的なパス                 |
| `-p, --project <name>`       | 初期プロジェクト名（デフォルト: CWD から自動検出）  |
| `-f, --foreground`           | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra`                 | Docker インフラストラクチャのプロビジョニングをスキップ               |
| `--no-watch`                 | デーモン全体でファイル監視を無効化                     |
| `--master`                   | 初回実行時: クラスターのマスターとして構成          |
| `--slave [host:port]`        | 初回実行時: スレーブとして構成（マスターアドレスは任意指定） |
| `--webapp` / `--no-webapp`   | コンソール UI の自動起動を切り替え                     |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンライフサイクルに返されます。プロセスは初期化後も RPC の提供を継続し、Titan がシャットダウンを処理します。すでにデーモンが実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナを正常に停止します。グローバルな `--json` をサポートし、シャットダウンに失敗した場合やデーモンに到達できない場合は非ゼロで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、設定されたビルダー容量、実行中およびキュー待ちのジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` をサポートします。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで登録済みの 1 つの `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` をサポートします。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗、最後のエラーを含め、ID で指定した単一のビルドジョブを読み取ります。ジョブが確定するまでフェーズ遷移を監視するには `--follow` を渡します。`--json` をサポートします。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットを妨げることなく、キュー待ちまたは実行中のビルドジョブを ID 指定で 1 件キャンセルします。`--json` をサポートします。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

コンソールのデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ受け入れ判定を読み取ります。`--json` をサポートし、拒否された場合は非ゼロで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同じオーナーおよび保持されたコンテナ上でのアプリケーション再起動をレビューします |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマへの書き込みに適格とされた切り戻しリリースをレビューします |
| `--recovery-run <uuid>` | リカバリリリースに対するネイティブ適格性確認の実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加的マイグレーションに対する監視対象アプリケーションおよび初回書き込み受け入れを検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み込みします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを示し、非ゼロはデーモンが停止しているか到達不能であることを示します。`--json` をサポートします。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションの正常なドレインは行われないため、その後で実行中のプロセスとオーナーのレシートを検査してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。常駐（resident）モードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションを実行し続けます。結合（coupled）モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンに障害が発生するとアプリケーションが中断される可能性があります。OS による監視とアプリケーション監視は、それぞれ異なる責務を持ちます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS 監視を登録します。常駐モードでは停止済みのバックエンドとオーナーが必要です |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナーおよびバックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントがチェック済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容 |

準備（prepare）では、デフォルトで両方のロールに選択されたシール済みランタイムが割り当てられます。`--owner-runtime` を指定すると、すでにインストールおよび検証済みの別のオーナーを完全な SHA-256 ハッシュで選択できます。そのネイティブ実行可能ファイルと宣言されたケーパビリティは、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウンの後、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止状態で `service install --prepare` を繰り返し実行します。保存されたプランは、引き続き同一のインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境（現在のシェルには存在しないシークレットを含む）はそのまま保持されます。保存されたレコードが無効な場合、準備は拒否されます。インストール処理はランタイム操作ロックのもとで厳格なロール一致を維持し、停止済みプロセスと静止状態のネイティブサービスを要求します。PID が存在しないだけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーのケーパビリティの自動アップグレードは行われません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ (`--scope user\|system`) | 書き込まれるファイル |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（マスターのデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |
| Linux | `system`（スレーブのデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` は従来の意味をそのまま維持します。正常な `omnitron down` は終了コード 0 で終了し停止したままになりますが、クラッシュや `SIGKILL` は異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` の機能は失われません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ 1 つのデーモンコードパス）。このエントリーポイントは単一インスタンスの PID ガードを保持しているため、両方が同時にバインドされることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストが更新されます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージインストールは再度解決されます。CLI および RPC は、オンラインであることが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備する |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` は監視対象のローカルアプリケーションの更新を有効にし、`--reuse-only <digest>` は再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を続けます。単発実行の場合は `--no-watch` を追加してください。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックの場合は、SDK 出力と現在のオーナー世代を記録された更新レシートと比較します。グローバルの `--json` をサポートします。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中に保持する場合は `--check` を省略してください。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認済みの起動を確定する場合は `--check` を省略してください。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーを停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを使用して、レビュー済みのフリーズ済みレジストリ SDK 移行を復元または準備します |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持された SDK バイトと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者による選択はマシンローカルです。
ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイル所有権が検証された保持済みの移行と、停止中のソースアプリケーションが必要です。`--stack` を指定すると、指定したローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていない無関係な編集や出力の上書きは拒否されます。リカバリはバイトとバインディングを復元しますが、アプリケーションを再起動したり、その準備完了を保証したりするわけではありません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであると報告します。ソースや依存関係が変更された場合、ビルドが不完全な場合、またはチェックポイントが古い場合は、`sdk dev` で再ビルドする必要があります。検査によってアプリケーションのインストール、ビルド、または再起動が行われることはありません。

SDK の監視は、ファイルシステムの監視に Xec Loader を使用します。Omnitron 0.4.9 以降、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更によってビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない監視ルートや無制限の監視ルートは、明示的なエラーを発生させます。アトミック保存は検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係が再ビルドのループをトリガーすることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
[ローカル SDK 開発とレジストリデプロイメント](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録する |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示する |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` は古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology` (オプションのプロジェクト、`--stack <name>`) | 設定された依存関係とカバレッジ警告を表示します。グローバルの `--json` をサポートします |
| `omnitron project list` (エイリアス `proj list`) | 登録済みプロジェクトを一覧表示する |
| `omnitron project remove <name>` | 登録を解除する（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、インフラストラクチャ要件を報告する |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（典型的な値: `dev`、`staging`、`prod`）のことです。スタックは、デプロイメントおよびインフラストラクチャの適用範囲をプロジェクト内のアプリのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | 全プロジェクトのすべてのスタック（`-p, --project` でフィルタ可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` カンマ区切りのアプリ名または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータス（およびオプションのリモートデプロイ確認待機）を表示します |
| `omnitron stack progress <project> [stack]` | スタック、ノード、およびアプリごとの最新のリモート転送観測（操作 ID やリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用前提条件チェックおよび予定されている変更を表示します |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [保持されたコンテナの観測情報](#revalidate-local)の管理者向けプレビューまたは確認を行います。アプリケーションは停止中または実行中の状態をそのまま維持します。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ実行中のローカル作業ツリースタックにおいて、[ローカルゲートウェイ Lua リロード](#reload-local-gateway)の管理者向けプレビューまたは確認を行います（`--revalidate` は Docker 再起動後のチェックを実行します）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定済みストアから不足しているリリースを取得し、ターゲットの受け入れ条件（admission）をチェックして、ローカルまたはリモートスタック上にアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定したリリースは永続的なローカル選択となり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みのクラスター停止に含まれるノード上で、保持されているリリースを再開します。部分的または未確認の結果の場合は非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではボリュームを保持しつつアプリケーションとコンテナを停止します。`--keep-infrastructure` を追加すると、コンテナと所有権を保持したままアプリケーションを停止します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、自動的なアプリケーション再開も無効化され、選択されたリリースが保持されます。バックエンドまたはオーナーの再起動を行っても自動的には再起動しないため、明示的に `stack start` を実行してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシート（receipt）を共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取るのではなく準備段階でブロックされます。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの、観測された世代（generation）が変化している場合、管理者は実行中のバックエンド上で証跡をレビューできます。これには、自身のインフラストラクチャを所有する登録済みのローカルスタック、保持された割り当て（allocation）、および既存の保持起動承認（preserve startup approval）が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確認を実行するかどうかを決定する前に、`data.launch` を確認します。

| 変更内容 | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が依然として一致している | `unchanged` | 保存された起動承認は最新の状態のまま維持されます。 |
| ネイティブの観測情報のみが異なる | `renew` | Omnitron はその観測情報を使用して承認を更新します。 |
| 新しい証跡から以前の起動を再現できない | `separate-review-required` | モニタリングは新しい観測情報を受け取ります。保存された起動情報は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナの置き換えや、オーナー・設定・Ingress バインディングの変更がある場合は確認がブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、またはマイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、実行中かつ独立して所有されたローカル作業ツリースタックにおいて、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューではローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびマウント済みの実ファイルが `--to` と一致することを検証したうえで、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証し、`operation: "reload"`（または以前に確認されたリロードがモニターの調整のみを待っている場合は `"adopt"`）とともに 64 文字の SHA-256 `digest` を返します。`--review <digest>` で確認します:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty 設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` にプライベートな意図レシート（intent receipt）を記録し、`HUP` シグナルを 1 回送信して、同じマスタープロセス配下での置換ワーカーの起動を待機し、`launch` が `renew` の場合にのみ保存された起動承認を更新します。確認中に RPC 応答確認が失われた場合、CLI は `outcome: "unknown"` を返して非ゼロで終了し、自動リトライは行いません。次の操作を行う前にスタックを確認し、再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止と併せて `--retained-stop <uuid>` を使用してください（アクティブなインフラストラクチャモニターが稼働していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` において `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` には小文字の v4 UUID を指定する必要があります。保持されているすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットと停止 UUID を維持してください。プレビューおよび確認では `savedStart: null` および `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままとなります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを承認するものではありません。

### 保持されたインフラストラクチャでの再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を検査してください:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストを使用してその正確な起動を実行します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースの受け入れ条件（admission）およびネイティブインフラストラクチャの証跡を再チェックします。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再度のレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これを暗黙的に調整（reconciliation）へ置き換えることはできません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については、[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前や環境変更後は、以下を実行します:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したことを意味し（予定された作成やダウンロードが含まれる場合があります）、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。プロビジョニングやマイグレーションは一切実行されません。

ローカル Docker のチェックには、宣言されたコンテナ所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全な状態のままとなるため、`infra inspect` および `node check` で補完的な証跡を確認してください。プロジェクト設定はデーモンが読み込んでいる設定が使用されるため、プロジェクト設定ファイルを編集した後は設定をリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立される内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイメント宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り先（recipient）のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け取り先での短命なパッシブインストールを承認します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り先のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け取り先をレビューします。返されたダイジェストを `--review` に渡すと、その配置（placement）が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置決定により移行先が特定されます。起動後はランタイムのヘルス状態およびアプリケーションデータを検証してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。登録状態を確認するには `omnitron watch status <app>`、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に向けて登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の**すべて**のアプリに対して動作します。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果のアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定されたアプリを起動します。フリート全体の起動では、停止中のデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定された監視対象アプリケーションの子プロセスを1つずつリロードします。クラシックアプリケーションは再起動されます。現在の一括コマンドでは完全な再起動が呼び出されます。 |

リクエストを1つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2つのスタックで共有されている短い名前の場合、オペレーターは完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start および restart は一致するプロジェクトとスタックからの宣言を受け入れます。名前を指定した start がデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、構成されたスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージが表示された場合や接続が切断された場合は、闇雲に再試行せず、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御しますが、有効化されたスタックにおけるアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動やブート復旧によって、そのアプリケーションが再び起動されることがあります。停止レシートの成功を、代替のためにポートやワークロードIDが利用可能なままであることの保証として使用しないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟アプリケーションをアクティブなままにして1つのアプリケーションだけを除外する手段の代替にはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)が低レベルのフェンスを提供していますが、公開されているアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリごとに1行、次にトポロジプロセスごとに1行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決されたエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き込みます。既存の設定を上書きするには、確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースのフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き込みます。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話的な置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジの1つのエントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、その行にはそれらの PID の1つが表示されるため、稼働中のワーカー数（`transform (worker) ×2` など）も併せて出力されます。その数がトポロジの宣言からずれている場合は、黄色で `×1/2` のように表示され、`doctor` も同じずれを検出項目として報告します。

`RST` は、その行の再起動回数を計測する対象がない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しており、プールはスーパーバイザーの子プロセスではないため、プールの行については追跡されていないというのが正確な状態になります。`0` にすると、「一度も再起動されていない」と「計測されていない」の区別がつかなくなってしまいます。

`UPTIME` は、アプリの稼働時間ではなく、その行に表示されている PID のプロセスの稼働時間です。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスの場合、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗を確認するには `snapshot.unanswered` を確認してください。終了コード 1 は、利用不可、古い読み取り値、部分的な読み取り値、またはホストクロックが進みすぎていることを示します。その場合でも、JSON には成功したすべての計測値が含まれます。

スタックの起動も、その結果を JSON で公開します。`outcome: "confirmed"` になるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインであり、インフラやノードが欠落していないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままになります。リクエストを繰り返す前に、スタックおよびデプロイ履歴を確認してください。

## モニタリング {#monitoring}

レジデントモードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から追跡表示します。`[app]` を省略すると、デーモン自身のログを読み取ります。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーム表示します |
| `-n, --lines <N>` | 直近 N 件のエントリを表示します（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定します。完全一致させるには `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動フォールバック） |
| `--node <name-or-id>` | 登録済みの1つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルには決してフォールバックしません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください。

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は相互に排他的です。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを証明するものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのリアルタイムな状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによるデーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示するには `[app]` を省略します。`--json` をサポートしており、全体のステータスが degraded または unhealthy の場合はゼロ以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計された待機状態とテーブルカウンターを検査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` は `metrics`、`logs`、または `both` を受け付けます。`--review` および `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり `--dry-run` と組み合わせたりすることはできません。重複した `--scope`、`--review`、または `--receipt` フラグおよび余分な位置引数は拒否されます。リセットを実行すると、同期されたコピーを含め、コントローラーの PostgreSQL データベース（`public.metrics_samples` および/または `public.logs`）内にあるすべてのアプリケーションの該当履歴が永久に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま保持されます。リセット後にキュー内のエントリや新しいエントリが表示される場合があります。

2分以内に同じセッションおよびスコープで `--review <uuid>` を用いて一度確認を行ってください。開始前の検証失敗では `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し `{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションから報告されたヘルス、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 であることによって、失敗したアプリケーションチェックが上書きされることはありません。アプリ名を指定しない場合は、すべてのローカルアプリケーションおよび宣言されたスタックインフラストラクチャが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向けモードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個別のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナーおよび登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナーを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言された1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数である必要があります。固定プールは 1 から構成された `maxInstances`（最大値が構成されていない場合は宣言サイズ）までを受け付けます。自動プールは宣言された初期サイズを最小値として維持し、構成された最大値（省略された場合は初期サイズの4倍）を使用します。

これにより、再起動するまでのランタイムメンバーシップが変更されます。アプリケーション設定は書き換えられないため、再起動すると宣言サイズが復元され、自動スケーリングも引き続き有効です。結果には選択したプールの観測された数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を1パスで検査し、特定した問題の根拠と修復用のコマンドを報告します。

スキーマが欠落したデーモンであってもRPCには問題なく応答してしまうため、このコマンドはデーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出結果の `id` は対象領域から始まるため、この表は出力で使用されるリストと一致しています。

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスの集約状態 |
| `app` | 管理対象アプリとそのサブプロセス、申告されたポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量およびLinux RAIDまたはNVMeの健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、健全性、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ／肥大化（最古の行の経過時間や `omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、またそのプロキシがデーモンに到達できるか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージではないが反復が支配的な状況、行の重複保存、無制限にリトライされている操作 |
| `alerts` | 評価式が絶対に発火しない有効化済みアラートルール |
| `metrics` | CPUまたはメモリの読み取り値がそもそも届いているか |
| `project` | 登録済み全プロジェクトの設定（デーモンからではなくファイルから直接読み込み） |
| `auth` | 認証情報なしで応答するRPCメソッド、およびデーモンがこのホスト外部から到達可能かどうか |
| `doctor` | それ自体が失敗したチェック（検査の抜け漏れがサイレントにならないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（後述） |

重要度 `error` の検出結果が1つでもある場合、終了コードは `1` になるため、CIゲートとして機能します。

**「問題なし」の意味。** 実行できなかったチェックは、実行して何も検出されなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できない場合は5つのチェックが、デーモンが応答しない場合は7つのチェックが連動して停止します。このセクションがなければ、サイレントな検査漏れとクリーンな結果が同じように表示されてしまい、運用者を正反対の判断へ導いてしまいます。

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

`ok` は「何も検出されなかった」ことを意味し、`complete` は「すべて検査された」ことを意味します。`ok` だけを読むゲートでは、健全なインストールと未検査のインストールを見分けることができません。

検出結果には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告するはずだった `id`、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておくと役立ちます。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトディレクトリで `omnitron up` が失敗した際に表示されるはずだった内容そのものです。数時間前に読み込んだ設定を保持しているデーモンではファイルがその後編集されたかどうか分からないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron inspect <app>` {#omnitron-inspect-app}

公開されているサービス、メモリ内訳、保留中のリクエストなど、アプリの詳細な診断を行います。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ／サービスの代わりにライブのDI依存関係グラフを描画 |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルト `mermaid`） |
| `--focus <token>` | グラフを1つのトークンとその閉包に限定 |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルト `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリのRPCメソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数はJSONに見える場合はJSONとして、それ以外の場合は文字列として解析されます。

### `omnitron env <app>` {#omnitron-env-app}

（プロジェクト、スタック、アプリごとのオーバーライドをマージした後の）アプリケーションの解決済み環境変数を、デフォルトでシークレット値を伏字にして表示します。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で、同じ[ロールおよびプロセスチェック](#check-a-running-node)を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除 |
| `omnitron remote list` | 登録済みリモートを一覧表示 |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測結果、およびアプリケーションプロセスを検査 |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体の集約メトリクス |

登録済みのLinuxシステムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定済み権限、理由、リース鮮度、エポック、および受信者フェンシングされた操作を表示。`--json` に対応 |
| `omnitron cluster step-down` | 管理者として現在のリースを解放 |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存 |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取り |
| `omnitron secret list` | すべてのキーを一覧表示（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除 |

デーモンは暗号化されたエンベロープを自身のSQLite状態ストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否されたRPC書き込みがファイルの直接変更へフォールバックすることはありません。

ターミナルでエコーなしで入力するには値を省略し、あるいは標準入力から安全なソース経由で渡してください。入力は64 KiBまでに制限され、末尾のLFまたはCRLFが1つ取り除かれます。空の入力および位置引数と `--stdin` の競合は拒否されます。位置引数での値指定は互換性のために残されていますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が意図された場合のみ使用してください。

参照はプロジェクト設定内に保持してください（例：`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照を使うことで、値を受け取るアプリケーションを限定できます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に記述しないでください。保存時暗号化を行っても、ボールトのパスフレーズ、状態バックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、XecのSSH標準入力チャネルを通じて解決済み設定とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作をフェンシングします。アプリケーションがコントローラーから独立して再起動できるよう、ノード設定はプライベートファイル（0600）として実体化されます。そのホストの管理者はこれを読み取ることができます。マイグレーション出力には共通の診断用伏字処理（redactor）が使われますが、アプリケーション自身もシークレット値を出力しないよう注意する必要があります。失敗または中断されたマイグレーションは自動的にリトライされないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイメント {#deployment}

### プロジェクトデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイメントパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対してチェックされます — [デプロイレシートの検証](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

`omnitron stack start <project> <stack> --release <id>` を使って、ビルド済みリリースを直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合は、以前のIDを指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックのピン留め](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` と `omnitron rollback` は維持された拒否コマンド（retained refusals）です。以前のアプリ単位のパスでは、要求されたバージョンのインストールも以前のアーティファクトの復元もできなかったため、これらはアプリケーションを変更せずに非ゼロで終了します。対応するRPCミューテーションも同様に、データベースやプロセスの変更前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

配布や起動を行わずにアプリケーションアーティファクトをビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべてのTorコンテナに対するTor hidden-service onionアドレスを表示するか、単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルの `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に基づいてプロビジョニングされるインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動 |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、ボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してローカルコンテナまたはリモートノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1つまたはすべてのインフラサービスのログを表示 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックのPostgreSQLシェルを開くか、SQLを1回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックのRedisシェルを開くか、選択したデータベースでRedisコマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタックオーナー（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係順にワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナを再作成します。 |

直接のインフラストラクチャ変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナをプロビジョニングまたは削除してください。登録済みノードにはクラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接のコンテナ操作では所有権を検証し、削除前に観測されたDocker IDを使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みのリビジョンを置き換えます |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 実行せずに、安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを取得し、一度だけ開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了済みの処理を再実行せず、レビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい処理をディスパッチせずに、リモートの起動レシートを検査します |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルをリクエストし、所有している実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` が必要です。パラメーターはソースの置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行では、status コマンドの終了コードが 0 以外になります。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップします。引数なしの場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックの Onion ID を取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、およびバケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモンで[スケジュール対象からのデータベース除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は、手動バックアップのみが利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` は、引き続き選択されたデータベースを取得します。

リソースバックアップには、明示的なプロジェクトとスタックを指定してください。アプリケーションの書き込みプロセスが停止している間に保持されているインフラストラクチャは、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変 ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。リストアは別のスタックを選択するのではなく、利用できない元の場所へのリストアを拒否します。元のメタデータを持たないレガシーアーカイブには、適格なローカルターゲットがちょうど1つ必要です。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI クライアントと Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、未宣言のバケットインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象としており、リモートデーモンには自動的に接続しません。MinIO バケットのインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限付きの同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用の認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイト列のみを保持し、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、およびタグは保持しません。full パスはサービスを跨ぐアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、書き込みプロセスを静止（quiesce）してください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、書き込みプロセスを再開する前にリストア先をリコンサイルしてください。

データベースダンプは専用のステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一の期限を適用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアあたり 30 分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容とそれを格納するディレクトリが同期（fsync）されます。公開またはインデックス登録を確認できない場合、完成した出力先ファイルは保持され、エラーメッセージにそのファイルと不確実な状態が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同一の ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合、後で再試行できるようにソースが保持されます。これはインデックスを保護するものであり、アーカイブからアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、0 以外の CLI 終了ステータスを返します。リストアとスケジュールの変更には、肯定的な確認応答が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを表示します。以前に失敗したスケジュール済みパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよび最新の結果と並んで有効なデータベース転送バジェットを報告します。`--json` も同じ診断データを返します。バジェットを超過した操作は失敗となり、部分的なバックアップとして成功扱いになることはありません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーやタイムアウトが発生しても、すでにターゲットに適用されたステートメントはロールバックされません（リストアは単一のトランザクションではありません）。再度リストアするか別の方法で復旧するかを判断する前に、書き込みプロセスを停止したままリストア先を調査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止した証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには別の制限が適用されます。データベースごとの個別設定と、コンテナ内 exec の確実な終了検証は実装されていません。

### 1つの操作の検査とリコンサイル {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用するため、CLI 独自のジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルとリコンサイルには、管理者権限と、検査した時点の正確なリビジョンが必要です。古いリビジョンの場合は、新しいリビジョンを取得してアクションをやり直すことなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行の停止を要求し、制限時間内の確認を待機します。リコンサイルの成功によって **failed** のバックアップが返される場合がありますが、これはアーカイブが作成されたことではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、0 以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSON エラー内に完全なレシートが含まれます。未レビューの試行はリソースの占有（claim）を保持したままになります。どちらのコマンドも、作成が確認応答されていない場合に不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れのデータベース転送に `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。対処する前に `state` を確認してください。`failed` レシートは実行が終了したことを確認するものです。`unknown` レシートは、期限が経過し、実行にまだリコンサイルが必要であることを意味します。操作 UUID により、レシートと転送フェーズおよびアーカイブのバイト数を含むデーモン診断情報が関連付けられます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、対応するスケジュール済みパスまたはデーモンエラーを確認してください。

### 不明状態のバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキューターのリコンサイルによってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止したとは主張せずに新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証済みのアクター、理由、タイムスタンプ、およびレビュー済みリビジョンを元のレシートに記録します。その状態は `unknown` のままであり、完了の証拠や認定済みのアーカイブは存在しません。既存のアーカイブと未解決のステージングファイルはそのまま残ります。古い操作 ID を再実行することはできません。**新しい**バックアップ ID はそのデータベースを取得できますが、ネイティブのリコンサイルによって古い実行の停止または不在が確認されるまで、そのリソースに対するリストアやその他の変更操作は引き続きブロックされます。コントローラーは、まだその試行を所有している間、またはランタイムのハンドオフを準備している間はレビューを拒否します。`backup operations` はレビュー済みの unknown 試行を引き続き表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認するものです。応答が中断された場合は、新しいリビジョンで同じ判断を繰り返すのではなく、元のレシートを確認してください。キャンセルとリコンサイルには、それぞれ独自の結果チェックが維持されます。

この RPC より前のバージョンのコントローラーに対しては、`--offline` が同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証拠があること、および選択されたランタイムがバックアップレビューをサポートしていることが必要です。このコマンド自体はサービスを**停止しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応したコントローラーであれば、通常のオンラインコマンドでは停止は不要です。

レビューが記録されると、ランタイム選択、バックエンドの置き換え、およびリカバリは、その履歴とリストア制限を保持できないコントローラーを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを維持する必要があります。これは欠落した実行レシートを修復するものではなく、アドミッション上の判断です。

スケジュールはデーモンの再起動を跨いで永続化されますが、デーモンの停止中は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受付が一時停止され、ハンドオフが中止されると永続化されたスケジュールが再有効化されます。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作に対するフェンシングも行われます。アーカイブの削除は非同期であるため、大きなファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、ファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を確認してください。インデックスに未完了のクリーンアップが残っている一方で、ファイルはすでに存在しない場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケーリングします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイのために、物理マシンまたは仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態です。`--json` は `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略した場合は全ノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリートの自動化には `omnitron --json node list` を使用します。各ノードには、完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーにまだ観測記録がないことを意味します。同じコマンドは古いコントローラーに対しても動作します。

生の node-check 結果を解釈するブラウザーおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key** が表示されます。ノードのホスト、ポート、または SSH アカウントを変更するには、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧のために保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミットが完了した後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答に失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリのない古いノードは no-op として応答します。欠損のある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドは暗黙的に SSH コードを実行しません。[過去のリコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の LF/CRLF が 1 つ取り除かれますが、スペースは保持されます。入力は 64 KiB に制限されます。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に属します。そのため、既存の鍵認証ノードでは、`--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（Console UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナーを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナーの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます（必要に応じて、自動起動を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモンに対して単一の Console ライフサイクルを提供します。起動（start）は、稼働中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーを使用します。ステータス確認（status）と停止（stop）は Docker を独立して検査するため、バックエンドに障害が発生しても Console の停止が妨げられることはありません。アクティブなレビュー済みランタイムアップデートは、そのレシートが終端状態に達するまで Console の変更を予約します。これらのローカルライフサイクル操作では、macOS/Linux ネイティブのロック機構を使用します。

5 つのコマンドはすべてグローバルな `--json` をサポートしています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムのブラウザーランチャーの完了を待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえば、デーモンが存在しない場合）、`"unknown"`（コンテナー操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したが、システムブラウザーを開くなどの後続のステップが失敗した場合）が区別されます。`applied` 結果はロールバックされません。再試行する前に `omnitron --json webapp status` で確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラー、ゲートまたはブロッカーの失敗） |
| `2`  | デーモン到達不能、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` チェックサム不一致、または不完全な `stack diagnose` / `release status` の証跡 |
| `3`  | 認可に失敗しました |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分です。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能なチェックを行うために jq にパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目しているパターンに絞ってログを追跡（follow）します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を指定している点に注意してください。
- **`up` の前に `omnitron status`** — すでに稼働しているものを確認することで、誤った二重起動を防ぎます。
- エージェントワークフローでの **`omnitron --json`** — スタイル付きの出力は安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

最後に記録されたデプロイメントと並べて、現在のスタック状態、ノードの到達可能性、およびアプリケーション数を確認するには、`omnitron release status <project>` を使用します。`--json` にも同じ証跡が含まれます。終了コード `2` は、未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」ものとして扱ってはなりません。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在稼働中であることを示すものではありません。

`omnitron release status <project> --inspect-installed` を指定すると、各スタックに保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用の検査が追加されます。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドは引き続き表示されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストール済みまたはロード済みのすべてのコードを証明するものではありません。この操作は閲覧者（viewer）も利用可能であり、ノード、アーカイブ、および時間の制限を受けます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成し、生成されたパスワードをボールトに保存します。`--show` と `--census` はアカウントを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツールの実装はプロジェクト側で提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きロックを設定し、`off` は解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定したアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールド済み Linux ビルドを取り込みます。同一のインポートではイミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` をサポートしています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して認定（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードの認定完了後にプランを送信します。`--wait` は認定またはアクティベーションの完了まで待機します。べき等な送信を行うには `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。完了まで追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 結果が不確かな状態について現在のノードの証跡と照合します（より新しいシールド済みコミットと照合する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）でリリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングに対する双方向 Ed25519 + X25519 承認のためのローカル Unix ソケット・カストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状況を検査します。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがクリーンでない場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトのシークレットを生成します。`--bytes` は 16〜1024 を指定でき（デフォルトは 32）、`--encoding` は base64、base64url、または hex を指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | RPC パスワードと bitcoind 認証値のペアを生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクターとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報に関する設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` で絞り込めます。次ページを読み込むには `--before-id <entry-id>` を使用してください（2 つのカーソルオプションは併用しないでください）。`--limit` は 1〜500 を指定でき、デフォルトは 50 です。 |

アカウントのクリーンアップモードはプロジェクト側のツールに属します。`--leftovers` は棚卸し（census）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、棚卸し結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が含まれます。CLI と Console では、プランを適用する前にそれらの ID、リビジョン、およびリソースが表示されます。完了したアーカイブはそのまま利用可能です。終了した試行をキャンセルする必要はありませんが、変更された試行や新しく進行中の試行には再度のレビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作で生成されたレシートを使用してください。復旧は新規リリースや任意のファイルをデプロイするためのコマンドではありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作では、コンペア・アンド・スワップ（compare-and-swap）チェックに `expectedGeneration` を使用するため、古いプランによって新しいオーナー状態が上書きされることはありません。

- `omnitron --json infra ingress configure <host.json>` — 1 回限りのイミュータブルなホストプロキシ設定
- `omnitron --json infra ingress status` — 設定済み世代・観測済み世代、`ownerRevisions`、および `recoveryPending` を読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングと実際の `nginx -t` 実行（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認応答（`preparedOwnerRevision` および初期レガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、および `expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、シーケンス 1 の初期レガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルを調整

マニフェストスキーマおよび引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

計画的なメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約ポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に検証と適用を行ってください。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返しますが、他のオーナーのルートはそのまま維持されます。`infra ingress restore` 用に、前の世代とメンテナンス用のオーナーリビジョンを保持してください。プライベートなレディネスチェックに合格した後にのみトラフィックを開放してください。Ingress の復元はルーティングのみを変更し、アプリケーションプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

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

パスワード入力、アカウントのページネーション、およびアトミックなロール変更については、[Console アクセス](./access.md) を参照してください。独立して検証されたホストピン、セッションの所有権、および `Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録情報に署名します。署名済みの公開登録情報を書き出すには `--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンから取得した有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更およびセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストのフィンガープリントを検査または明示的に信頼 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有するターミナルを終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対応の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` をサポートしており、整合性チェック付きの更新操作では観測済みの `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` でアーカイブファイルまたは復元先フォルダーを明示的に選択できます。`archive-formats --node <source> --to-node <destination>` はノードペアをプローブします。フラグ、使用例、所有権、制限、および復旧については、[ファイルワークスペース](./files.md) を参照してください。

スタックの停止／ステータス JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認扱いとなり、必要なすべてのノードが停止を確認応答するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` と `down` が実際に行う処理
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI での対応機能
