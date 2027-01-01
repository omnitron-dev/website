---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が認可されるかを確認して、該当するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一バイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、およびマイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

インストール環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を実行してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドでは、公開済みパッケージに含まれるものより新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` を一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | リモートリクエストの場合でも、CLI バージョンはコマンドを実行しているマシン側のものです。 |
| ノード全体が更新されたか？ | backend、owner、guardian の各行にあるパッケージと Git コミットを比較します。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測結果は最新の状態か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間（age）、および owner epoch を確認してください。 |
| 実行中のアプリに PID が表示されないのはなぜか？ | 1 つのグループに複数のプロセスが含まれる場合があります。ターミナルの表示幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ハイフン（-）は、その行に PID が提供されなかったことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスとリリースの確認には `omnitron stack status <project> <stack>` を使用します。オンラインのプロセスであっても、依存関係の待機中である場合があります。 |

古いピアではバージョンや子プロセスが省略される場合があります。`not reported` は証拠が欠落しているものとして扱ってください。自動化の場合は `omnitron --json remote status edge` を実行し、返されたロールとアプリケーション世代を確認してください。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのフォーマットのみを行います。入力した名前はブラウザー内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、次に同じプロセスの正常な観測を 2 回待機します。`reports` と `dev` をご自身のプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測と観測の間に、代替プロセスがオンラインになる可能性があるためです。CLI は各プロセスの世代、PID、再起動回数に加え、リリース、起動、およびインフラストラクチャの証跡を確認します。ID に変化があった場合は、新しい 2 回の観測ペアがやり直されます。タイムアウトしてもスタックには一切変更を加えません。

前提条件が不足している場合は、起動を決定する前に [計画された変更を検査](#stack-management) してください。リモート転送の場合は、その操作を [デプロイメント記録](#trace-a-deployment) と比較します。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope) することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON 出力。スピナーと装飾を抑制します |
| `--version` | CLI バージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、stdout に 1 つの `{ "ok": true, "data": ... }` 結果を返します。エラー時は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。未対応のコマンドは、**アクションを読み込んだり実行したりする前に**終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` でフラグを拒否します。操作を実行してから出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されたコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` を報告します。操作が完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは終了前に出力を検証し、stdout と stderr をフラッシュするため、大規模なログエクスポートを別プロセスへパイプで渡しても完全なまま保たれます。JSON 結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイム更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイのステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイメント** | `deploy [project]`, `deploy build` |
| **インフラストラクチャとイングレス** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずに、プライベート SQLite へブートストラップ依存関係宣言を明示的にキャプチャします。この操作には admin 権限が必要で、制限付きの別リーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer 権限でも引き続き利用できます。アプリケーションまたは依存関係の再ビルド後にリフレッシュを実行し、`project topology` または `topology show` でソース／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、以前のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack) を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックで宣言された `capacity` ポリシーを設定済み、準備完了、および計画済みのレプリカと比較し、オプションで適格な追加分をトポロジードラフトへステージングします。

`omnitron topology show <project> <stack>` は、設定済み、目標（desired）、および観測された配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受理します。受理しても、実行可能な設定の変更やマイグレーションの実行は行われません。[トポロジーのレビュー、権限、および制限](./topology.md) を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定を選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを実行し、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。`up` および `down` を直接実行するにはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定と復旧](./migrations.md) を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合は、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は廃止前の準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中バックエンドへのプリエンプトを拒否し、起動時選択の公開が中断された場合に検証済みの後継を調停できます。公開バックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` が制御権の付与、レシートの書き込み、またはバックエンドの起動を行うことはありません。レビュー済みのリカバリ（`--review <sha256>`）を実行するには、明示的なモードが必要です。`--certified-source`（チェックポイントなし。復元された準備済みソースが ready 証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストール向け）、`--current-state`（チェックポイントなし）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` の両方を必要とします）のいずれかを指定します。`--certified-candidate` なしで位置引数の `<checkpoint>` のみに `--review` を渡すと拒否されるため、検査によって誤ってリカバリが実行されることはありません。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベートせずに永続ストレージへコピーします。`omnitron backend installation [--recovery] --json` は、その起動時選択、未完了のアクティベーション、および（`--recovery` 指定時は）リカバリレコードを報告します。`omnitron backend select <sha256>` は、バックエンドおよび実行オーナーが停止している間にのみ、インストール済みリリースを選択します。稼働中のインストールには `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリ用の独立した管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのままになっている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックのもとでランチャーがアトミックに更新されます。別のバックエンドの選択やサービス・アプリケーションの再起動は行わず、未完了のアクティベーションがある場合は拒否されます。通常のヘルプやバージョンの呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返すことなくプライベート選択が読み取られますが、バックエンドの起動および遷移時には引き続き完全なシーリング済みランタイムが検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールし、その CLI をインスタンスに対して実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果には、現在のリリースと提案されたリリース、およびマイグレーション範囲が示されます。その JSON では、直接コールド A→C 置き換えがサポートされている場合に `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に新しい配信またはレシート確認を必要とするユーザーサービス・コントローラー管理アプリケーション向けに `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）も報告されます。この確認はアプリケーションがオンラインの間に実行できます。選択時には、バックエンドとオーナーが停止した後、インストールロックのもとで同じチェックが再実行されます。クラスター協調が無効化された独立監視型ワーカーは、両リリース間で自身の完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および実証されたマネージドロールを持たないインストールは、両方のレジストリを比較します。ワーカーのマイグレーションが変更されている場合は、別途データ遷移が必要です。コールド選択チェックに成功しても、ライブオーナーとの互換性は保証されません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン上で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー済みのコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時には、ジャーナルリビジョンを通じてそれらの所有されている試行のみをキャンセルできます。候補は廃止前に引き続き凍結済みチェックポイントを検証します。レビューによってリカバリ証明書が公開されることはありません。不明な結果や新しいバックアップ試行は遷移をブロックします。スタンドアロンのアップグレードでは、そのコマンド内で新たなアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync のプランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスの場合、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` はプライベートな遷移プランを記録します。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーおよびアプリケーションプロセスを保持したまま、プランを検証または適用・再開します。既存のバックエンドリリースは、更新されたガーディアンのもとで復元されます。

`omnitron backend schema prepare <sealed-runtime>` は、マスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックのもとでプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は元のランタイムと正確なデータベース履歴を確認しながら、同じ適用済み拡張を修正後の候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、その 2 つのシーリング済みリリース間のアップグレードまたはロールバックにおいて、その適用済みプランの正確な一致を要求します。レガシーブリッジ、定義の変更、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張後にコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元のシーリング済みリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードのマイグレーションツリーを備えている必要があります。このコマンドはデータベースの検査のみを行い、マイグレーションの適用も新しい拡張の承認も行いません。実際の選択には、引き続きバックエンドおよびオーナーの停止が必要です。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。ドレインや委譲を行う前に、オーナーが宣言したライフサイクルコントラクトが検査されます。互換性のないオーナーの場合は、計画的なオーナー遷移が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。クラッシュの証拠を保全し、生存しているアプリケーションを停止する前に、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートなリカバリプランをシーリングします。非 Node プロセスを含め、記録されているクラッシュ前のすべてのアプリケーション、ワーカー、および子孫 PID をカンマ区切りリストで指定してください。このプランには、プロセスのライフタイム、ホストブート、設定済みサービス、コントローラージャーナル、および異常終了したオーナーのレシートがバインドされます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートなプランおよびシールレコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランやシーリングされていないレガシープランは、新たに準備し直す必要があります。

別途承認されたドレインの完了後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が終了していること、設定済みの両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルから取り除かれていることが要件となります。不明または不完全な観測結果がある場合、あるいは設定、ジャーナル、ブートセッション、またはプランが変更されている場合は、リカバリが拒否されます。古いオーナーのソケットであることが証明されたもののみ削除できます。元の異常終了レシートはアーカイブされ、正常シャットダウンを主張するように書き換えられることはありません。

macOS では、この証明は指定された ID、観測された子孫、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup 相当の封じ込め機構がないため、そのコホートに記録されたことのない、すでにデタッチおよび再親化されたプロセスを確実に検出することはできません。独立して記録された子孫を含めてドレインを監査し、プロセス名検索の結果が空であることを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けている間でもずれることがあり、タイムスタンプの変更は再起動の証明にはなりません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調停が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま、現在の UUID をバインドします。ブート時刻テキストに基づく古いプランは、再準備する必要があります。真にクリーンなレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は未確認のままとどまります。診断情報はその不確実性を説明し、ネイティブプロセスとしての終了が確認された後にのみリカバリが進行します。

互換性のある代替オーナーは、アプリケーションを起動する前に、カーネルロックのもとで承認を一度だけ消費します。Linux は `flock` を使用し、macOS はネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持し、プロセスが終了するとロックファイルの削除や古い PID への依存なしにロックが解放されます。また、永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合やリカバリの中断から保護するためのものであり、同じファイルシステム UID を持つ別のプロセスに対する認証（アテステーション）ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証拠が必要です。このリカバリコントラクトを持たない古いランタイムを復元できるのは、代替ランタイムが真にクリーンなシャットダウンを完了した後に限られます。別のオーナーのクラッシュ後に、古いバイナリへの無条件ロールバックが可能であると約束しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回遷移、およびリカバリ](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シール済みファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリ計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を再確認し、1 回適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、またはリプレイを行わずに、完全に観測されたサービング中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 記録された計画ダイジェストに対して、ランタイム更新後に延期されたアプリケーションのプレビューまたは再開を行います |
| `omnitron runtime update reserve` | 実行中のサービスを停止せずに、候補の Console コンテナーを事前割り当てします |
| `omnitron runtime update discard` | このインスタンスによって記録された未使用の Console コンテナー予約を解放します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープが変更されていない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデーターが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して、更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備状態（readiness）の条件、およびリカバリの制限事項を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` で状態を確認し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態でサービスを提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットおよびネイティブ Node プロデューサーに対する検証済みランタイムを再利用しますが、チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、別のビルド、アーカイブコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。選択された無効なアーティファクトは、別のビルドへ暗黙的にフォールバックするのではなく、検証に失敗します。準備（preparation）ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホスト側の準備処理では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの ID、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になり、古いバイト列を復元しても証明を復活させることはできません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証をスキップすることが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージが同時にコピーされます。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その後、配下の処理が終わってからディレクトリをフラッシュします。各フェーズでは、失敗を返す前に受け付けた I/O の完了を待機し、インストールは検証と永続性（durability）が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく、直列処理の負荷が軽減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シール済みランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別プロセスによって回収されます。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録済みの各ワークスペース、最後の削除試行、およびエラーを確認するには `pnpm exec xec update local-cleanup --status` を実行します。また、`$OMNITRON_HOME/runtime/releases/` 配下の参照されていないインストール済みランタイムを検査および廃止するには、`pnpm exec xec update local-cleanup --installed --status` または `--review <sha256>` を実行します（最新 5 バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker 参照は保護されます）。中断後に再開するには `pnpm exec xec update local-cleanup` を実行してください。クリーンなローカルコミットでは、`.runtime-build.lock` 下の検証済みで凍結された `node_modules` ツリーが再利用され、ビルド領域チェックは macOS のディスクイメージバッキングボリュームを自動的に検出します（1〜8 GiB の範囲にクランプされた 1/64 容量下限を引き上げるには `OMNITRON_DEV_CACHE_RESERVE_MIB` を使用します）。補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`、および `xec update host-auto` もあります。ワーカーは削除前にディレクトリの ID とビルドロックを確認します。インストール済みランタイムと更新レシートは、クリーンアップ中も引き続き利用可能です。

準備処理は実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカル所有の正確なバックアップ試行が明記されます。復元、不明な結果、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性は、最終検証を通じて受け入れの最低基準として維持されます。`apply` 時、より悪化した健全性はアドミッションやプロセス変更の前に拒否され、レビュー済みの計画がより弱いベースラインに置き換えられることはありません。健全性の改善のみであればダイジェストは維持されます。アプリケーション世代、設定、ロール、およびインフラストラクチャを含むその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューは、保持されているプロジェクトチェックアウトのゲートウェイ世代を検証し、拒否理由に型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）を付与するため、不健全または未検証のピアサービスはゲートウェイ自体とは区別して報告されます。これによりワーカーローテーションが以前の計画と互換性を持つわけではありません。[実装およびアクティベーションの境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効化されません。設定、起動順序、環境、リリース選択、およびオーナー／インベントリ ID は引き続きバインドされます。

最終受け入れでは、ロール、アプリケーション、健全性、ソースウォッチ、保持されている起動定義、Console、およびネイティブコンテナーを 1 つの 15 分間の期限内で監視します。明示的に保留中の起動または準備完了の観測は、その予算内で確定できます。インテントの変更や外部の所有権が検出された場合は即座に拒否されます。読み取りの欠損や観測の期限切れが発生した場合、健全な可能性のある候補を自動的に廃止することなく `recovery-required` を記録します。レシートを検査して完全なサービング状態を照合するか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった予算を `details.timeoutMs` に報告します。サブシステムが保留中の観測を返した場合、`details.lastObservation` がそのステージ、理由、および報告された PID を特定します。更新をオフラインで検査すると、`receipt.error` に同じ理由が表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は、現在の Console とアプリケーションがサービスを提供している間に新しい nginx コンテナーを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。レシートには、割り当てが開始および完了した時刻が `consoleAllocation.target` に記録されます。古い Console がアドレスを解放すると、コントローラーはその同じコンテナーを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナーが Console の名前とポートをまだ所有している間に、launchd がサービスの停止を完了することがあります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーがリカバリをブロックすることもあります。オペレーター支援によるリカバリをスケジュールする前に、`plan.consolePublication.containerId` の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。サービング ID が確立されるまで、既存のコンテナーとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、管理下でのシャットダウン後にどのコンテナーが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナーを完全な Docker ID によって解放します。Docker が応答を失った場合、リカバリは同じ廃止レシートを使用してその ID を観測します。公開名に別のコンテナーが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

アドミッション時、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。すでに完了した試行は、リプレイせずに観測のみを行います。その後、コントローラーはプロセスを停止する前に、新しいリカバリ証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。サービング中のコントローラーは、このアドミッション契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。保存されたスケジュールは、CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` は一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト／フェーズ、または証拠が欠落しているか無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解放して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解放の確認応答が失われた場合、レシートには `draining` が残ります。そのフェーズをリカバリすると、アプリケーションを停止または復元することなく、同じ計画のアドミッションのみが解放されます。`omnitron backend status` は、引き続きすべてのアクティビティとリカバリブロッカーを報告します。

すべてのスタックがすでに正確な保存済みインフラストラクチャ保持レビューを持っている場合を除き、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、この機能は以前のランタイムには追加されません。古いインストールでは、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画でそれらの再起動をカバーしつつ、オーナーのロールバック用にアップグレードされたバックエンドが保持されます。スコープとリカバリ契約については、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証機能では、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になり、これは実行や有効化のための永続的な認可ではありません。

## デプロイのトレース {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信側を照合してください。転送の完了は配信の確認に過ぎません。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行元と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 調査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の切り戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、切り戻しリリース、プローブコミット、および QA ノードに紐づけられた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、ブロッカーを確認してください。 |

### 失われた応答の復旧 {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を調査します。照合（reconciliation）はレシートを読み取ります。応答が欠落しているだけでは、受信側がすでに処理を実行したかどうかを判断することはできません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認します**。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションが確認されます。
- 完全停止の場合は、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認します**。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止操作と一致させてください。
- 中断されたローカル更新の場合は、`omnitron runtime update resume-apps <digest> <project> <stack>` で、前提条件の失敗後にスキップされたアプリケーションをプレビューできます。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールの調査 {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行してください。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみを失効させてください。内部的な `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | 端末またはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスターのマスターとして設定 |
| `--slave [host:port]` | 初回実行時: スレーブとして設定。マスターアドレスは省略可能 |
| `--webapp` / `--no-webapp` | Console UI の自動起動を切り替え |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンのライフサイクルに戻ります。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` を実行するとその状態が報告され、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナを正常に停止します。グローバルの `--json` をサポートしており、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可能性、設定されたビルダーのキャパシティ、実行中および待機中のジョブ、ならびに共有ストアへの公開サポートを調査します。CI やパイプラインゲート向けに `--json` をサポートしています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで登録済みの 1 つの `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` をサポートしています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗状況、最後のエラーを含め、指定した ID の単一ビルドジョブを読み取ります。ジョブが完了するまでフェーズの遷移を監視するには `--follow` を渡してください。`--json` をサポートしています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、待機中または実行中の 1 つのビルドジョブを ID 指定でキャンセルします。`--json` をサポートしています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ受け入れ判定を読み取ります。`--json` をサポートしており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一オーナーおよび保持されたコンテナ上でのアプリケーション再起動をレビューします |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受信側で独立したアプリケーション（起動依存関係やマイグレーションなし）を 1 つ追加する操作をレビューします |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーション拡張からの切り戻しをレビューします（生成されたレビューを `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 厳密に準備済みの置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みが適格とされた切り戻しリリースをレビューします |
| `--recovery-run <uuid>` | リカバリリリースのネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格なアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 加算的マイグレーションにおける監視対象アプリケーションおよび初回書き込み受け入れを調査します |
| `--verify-run <uuid>` | 初回書き込み調査時にネイティブのクローズ済み物理コピーを再読み込みします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能を意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` をサポートしています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションの正常なドレインは行われないため、その後、実行中のプロセスとオーナーレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。resident モードでは、オーナーがアプリケーションを実行し続け、独立した guardian がバックエンドを監視します。coupled モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンに障害が発生するとアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視にはそれぞれ異なる責務があります。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS 監視を登録します。resident モードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択された guardian/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、検証済みの監視レコードを公開し、以前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）を監視します。`--recovery-review` は、互換性のない拒否された直接オペレーターを置き換える際に、先行する `prepared.json` の SHA-256 も受け付けます。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信の遷移中にレガシーのパッシブステージングフェンスを調査または復旧します |
| `omnitron service recover-installation` | 中断された OS サービスインストールを調査または復旧します |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を表示します |

準備（preparation）では、デフォルトで両方のロールが選択された sealed runtime に設定されます。`--owner-runtime` は、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止中に `service install --prepare` を繰り返します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、現在のシェルには存在しないシークレットを含め、検証済みのプライベート環境はそのまま保持されます。無効な保存レコードがある場合、準備は拒否されます。インストールでは、ランタイム操作ロックの下で厳密なロール一致が維持され、停止したプロセスと静止状態のネイティブサービスが必要になります（PID が存在しないだけでは不十分です）。インストール処理は、サービスを停止したり、フォールバックを選択したり、古いオーナーの機能を自動的にアップグレードしたりしません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれる内容 |
| --- | --- | --- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（resident モードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（resident モードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（resident モードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（resident モードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われるため**、`up` と `down` の意味は従来どおり変わりません。正常な `omnitron down` は終了コード 0 で終了し、停止したままになります。一方、クラッシュまたは `SIGKILL` は異常終了となり、再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` の機能は失われません。

coupled モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ 1 つのデーモンコードパス）。そのエントリーポイントは単一インスタンスの PID ガードを保持しているため、両者が同時にバインドすることは決してありません。

## 開発用 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストが更新されます。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージインストールは再度解決されます。CLI および RPC はオンラインが確認されたアプリケーションに対してのみ成功を報告します。失敗した起動や進行中の起動は、再試行する前に確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックおよび配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` で監視中のローカルアプリケーションのリフレッシュを有効にし、`--reuse-only <digest>` で再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力および現在のオーナー世代を記録されたリフレッシュレシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン/ツリー、ロックファイル/入力、解決済み SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに触れることなく、変更されていない承認済みレジストリ SDK 上での新しい `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を 1 回確認します。リポジトリのオブジェクト形式に一致する小文字の完全な SHA-1（40 桁の 16 進数）または SHA-256（64 桁の 16 進数）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中にスナップショットを保持するには、`--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認済みの起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を承認し、それ以前の不確実な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを伴う、レビュー済みの固定レジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。以前の SDK レシートがない初回移行では、ロールバック用にコミット済みの正確な `@omnitron-dev/prism` パッチを 1 つ `plan.before.rollbackPatch` の下に保持できます。異なる pnpm を固定しているピアローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください） |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持された SDK バイトデータおよび依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行し続けるか、終了後に再開してください。

`recover` には、ファイル所有権が検証済みの保持された移行と、停止中のソースアプリケーションが必要です。`--stack` を指定すると、指定されたローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていない無関係な編集や出力の上書きは拒否されます。リカバリはバイトデータとバインディングを復元するだけであり、アプリケーションを再起動したり、その準備完了を保証したりするものではありません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであることを報告します。ソースや依存関係が変更された場合、ビルドが不完全な場合、またはチェックポイントが古い場合は、`sdk dev` で再ビルドする必要があります。検査コマンドがアプリケーションをインストール、ビルド、または再起動することはありません。

確認済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` がその物理的な `root` に解決され、提供中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付される読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、調整（reconciliation）、または移行を許可したりすることはありません。また、中止されたプラン、ロールバック、通常の停止/起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行は完了した通常ファイル数、シンボリックリンク数、および論理 MiB を最大で 2 秒に 1 回（および `verify` 時に 1 回）報告します。

SDK の監視には、ファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降、監視対象のディレクトリおよび共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo 入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない、または無制限の監視ルートを指定すると、明示的なエラーが発生します。アトミックセーブは検出され、変更は統合（coalesce）され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
詳細は、[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを 1 回登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成および安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを 1 回登録します |
| `omnitron project configuration list <project>` | 所有する設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` で古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology` (プロジェクト指定は任意、`--stack <name>`) | 設定済みの依存関係とカバレッジの警告を表示します。グローバルの `--json` に対応しています |
| `omnitron project list` (エイリアス `proj list`) | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（一般的な値: `dev`、`staging`、`prod`）です。スタックにより、デプロイおよびインフラの対象をプロジェクト内の一部アプリに限定できます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトの全スタックを表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`。`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（必要に応じてリモートデプロイの確認待機も行います） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、およびアプリごとの最新のリモート転送観測情報（操作 ID およびリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前段階チェックおよび予定されている変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理者による[保持されたコンテナ観測情報](#revalidate-local)のプレビューまたは確認を行います（`--checkout-restart` はチェックアウトゲートウェイの再起動復旧より前のローカルバックエンドとの互換性を橋渡しします）。アプリケーションの停止・稼働状態はそのまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | コンテナが保持された稼働中のローカルワーキングツリースタック上で、管理者による[ローカルゲートウェイの Lua リロード](#reload-local-gateway)のプレビューまたは確認を行います（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定済みのストアから不足しているリリースを取得し、ターゲットの受け入れ確認（アドミッションチェック）とローカルまたはリモートスタックへのアーカイブのステージングを行います |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。リリースを明示すると永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` 指定時は、`--add-application` / `--return-expansion` により単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止状態のノード上で、保持されたリリースを再開します。部分的または未確認の結果の場合は非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。`--keep-infrastructure` を追加すると、コンテナと所有権を保持したままアプリケーションのみを停止します。実行時も同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効化され、選択されたリリースが保持されます。バックエンドやオーナーが再起動してもアプリケーションは自動起動されないため、明示的に `stack start` を実行してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取る代わりに準備段階でブロックされます。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカルの Docker 再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの観測された世代（generation）が変化している場合、管理者は稼働中のバックエンド上でエビデンスをレビューできます。これには、自身のインフラを所有する登録済みローカルスタック、保持された割り当て、および既存の保持（preserve）起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確認を実行するか判断する前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確認時の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存されている起動承認が最新のまま維持されます。 |
| ネイティブの観測情報のみが異なる | `renew` | Omnitron はその観測情報を使用して承認を更新します。 |
| 新しいエビデンスから前回の起動を再現できない | `separate-review-required` | 監視システムが新しい観測情報を受け取ります。保存されている起動情報は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で確認してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換わっていたり、オーナー、設定、または Ingress バインディングが変更されていたりすると、確認はブロックされます。どちらのステップでも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールのリロード {#reload-local-gateway}

ゲートウェイコンテナが保持された、稼働中かつ独立所有のローカルワーキングツリースタックにおいて、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、異なる 2 つの 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューではローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびライブマウントされたファイルが `--to` と一致することを検証します。さらに 4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証した上で、`operation: "reload"`（以前確認されたリロードがモニターの調整（reconciliation）待ちのみである場合は `"adopt"`）と 64 文字の SHA-256 `digest` を返します。`--review <digest>` で確認します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty 設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して同じマスター配下の置換ワーカーを待機し、`launch` が `renew` の場合にのみ保存済みの起動承認を更新します。確認中に RPC 応答確認（acknowledgement）が失われた場合、CLI は `outcome: "unknown"` を伴って非ゼロで終了し、自動リトライは行いません。別の操作を行う前に、スタックを確認し、再度プレビューを実行してください。

無効化されたローカルスタックに対しては、現在完了している `--keep-infrastructure` 停止の UUID とともに `--retained-stop <uuid>` を使用します（アクティブなインフラモニターが稼働していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は排他的であり、`--retained-stop` には小文字の v4 UUID を指定する必要があります。保持されているすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際も、同じコミットと停止 UUID を維持してください。プレビューおよび確認では `savedStart: null` と `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままになります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを認可するものではありません。

### インフラを保持したまま再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を検査してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストをそのままの起動に使用してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースの受け入れ条件およびネイティブインフラのエビデンスを再確認します。プロビジョニング、セットアップ、マイグレーション、静的アセットのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再レビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に調整（reconciliation）へ置き換わることはありません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については、[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前や環境の変更後は、以下を実行してください。

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前段階チェックが合格したことを意味します（予定された作成・ダウンロードを伴う場合があります）。`1` はブロッカーが見つかったことを意味し、`2` はエビデンスが不完全であるかリクエストが失敗したことを意味します。前段階チェックが成功しても、データベースマイグレーションやアプリケーションの起動が保証されるわけではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker のチェックには、宣言されたコンテナ所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` と `node check` が補完的なエビデンスを提供します。プロジェクト設定とはデーモンが読み込んでいる設定を指すため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動 {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 認定済みビルドマシン上でポータブルなデプロイ宣言を取得します。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け入れ側（recipient）のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け入れ側での短時間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け入れ側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け入れ側をレビューします。返されたダイジェストを `--review` に渡すとその配置が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置決定により移動先が特定されます。起動後はランタイムのヘルス状態およびアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリケーションのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。`omnitron watch status <app>` で登録状態を確認し（登録がある場合は `Source build <state> · attempt <N> · accepted <N|none>` と出力されます）、`omnitron watch suspend <app>` でプロセス実行中に監視を一時停止し、`omnitron watch resume <app> <receipt>` で今後の変更に備えてその登録を復元します。

これらのコマンドは `[app]` 引数を受け取ります。アプリケーションを指定しない場合は、**すべて**の管理対象アプリケーションに対して実行されます。

`start`、`stop`、`restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果としてのアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定したアプリケーションを起動します。フリート全体の起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定したブートストラップアプリケーションの監視対象子プロセスを順次リロードし、最初の子プロセスの失敗、IDの変更、または30秒のヘルスタイムアウトで停止します。クラシックアプリケーションは再起動します。現在の一括コマンドでは完全な再起動が呼び出されます。 |

`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用すると、リクエストを1つのプロセスグループに限定できます。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録された起動定義を使用します。2つのスタックで共有されている短縮名の場合は、運用者が完全な名前を選択する必要があります。登録されたハンドルが見つからない場合、`start` と `restart` は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前を指定した `start` がデーモンに到達できない場合、エラーで終了します。`omnitron up` でデーモンを起動すると、設定されたスタックも起動できます。すべての管理対象アプリケーションを対象にするには `omnitron stop all` を使用してください。これらの操作には応答可能なデーモンが必要です。デーモン利用不可のメッセージが表示されたり接続が切れたりした後は、闇雲に再試行せず、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。明示的にデーモンをシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御するものであり、有効なスタックにアプリケーションの除外を永続化するものでは**ありません**。その後のスタック起動やブートリカバリーによって、そのアプリケーションが再び起動する可能性があります。停止レシートの成功を、代替プロセスのためにポートやワークロードIDが確保されたままになる保証として使用しないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟プロセスがアクティブなまま1つのアプリケーションだけを除外する代替手段ではありません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)がより低レベルのフェンスを提供しますが、パブリックなアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリケーションごとに1行、続けてトポロジープロセスごとに1行 |
| `omnitron status` | デーモン全体の概要（アプリケーション、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力 |
| `omnitron init [--force]` | 現在のディレクトリにスターターを作成します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を作成します。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話的な置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行は、アプリケーションのプロセストポロジーの1つのエントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの1つの PID が出力されるため、稼働中のワーカー数もあわせて出力されます（例: `transform (worker) ×2`）。その数がトポロジーの宣言とずれている場合は黄色で `×1/2` のように表示され、`doctor` も同じずれを検出結果として報告します。

`RST` は、その行の再起動回数をカウントするものがない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子プロセスではないため、プール行では追跡されていないことを正直に示しています。`0` にしてしまうと、「一度も再起動されていない」と「カウントされていない」の区別がつかなくなるためです。

`UPTIME` は、その行に出力されている PID のプロセスの稼働時間であり、アプリケーション全体の稼働時間ではありません。1週間稼働しているアプリケーション配下で1時間前に再起動した子プロセスは、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは Console の **System** と同じ境界付きコレクターを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗については `snapshot.unanswered` を確認してください。終了コード 1 は、利用不可、古い、または部分的な読み取り、あるいはホストクロックが進みすぎていることを示します。その場合でも JSON には成功したすべての計測値が含まれます。

スタックの起動でもその結果が JSON で公開されます。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートタイムアウトの場合は結果が未確定のままになります。リクエストを繰り返す前に、スタックおよびデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュリカバリー、システムスコープ、オーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示 |
| `-n, --lines <N>` | 末尾 N 件のエントリを表示（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重要度。完全一致には `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリング |
| `--file` | ログファイルから読み取り（デーモンがオフラインの場合は自動フォールバック） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースコミット状態を表示 |
| `--node <name-or-id>` | 登録済みの1つのリモートノードからレプリケート済みレコードを読み取り（ローカルファイルへはフォールバックしません） |

本番環境の診断には完全なアプリケーションハンドルを使用してください:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は同時に指定できません。ローカルマシンを対象にする場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことにはなりません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブ状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。`q` を押して終了します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターからの複合的なデーモンおよびアプリケーションのヘルスレポートです。デーモン全体のサマリーを取得する場合は `[app]` を省略します。`--json` をサポートし、全体ステータスが degraded または unhealthy の場合は 0 以外で終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシー、RPC カウンター、およびメトリクスストレージ確認（`storage.status`）のスナップショットです。`--json` をサポートします。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルコントロールプレーンの PostgreSQL プロファイルを使用して、集約待機時間、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` インデックスのサイズ/スキャンを検査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は、CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` は `metrics`、`logs`、または `both` を受け付けます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり、`--dry-run` と組み合わせたりすることはできません。重複する `--scope`、`--review`、`--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、同期されたコピーを含め、コントローラーの PostgreSQL データベース（`public.metrics_samples` および/または `public.logs`）内のすべてのアプリケーションからその履歴が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま残ります。リセット後に、キューに入っていたエントリや新しいエントリが現れる場合があります。

2分以内に同じセッションおよびスコープで `--review <uuid>` を使用して1回確認してください。開始前検証に失敗した場合は `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告したヘルス、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 を返すことで、失敗したアプリケーションチェックを上書きすることはできません。アプリケーション名を指定しない場合は、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには、`omnitron --json health-check [app]` を使用してください。ヒューマンモードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナーと登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナーを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションで宣言されている1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションやシングルトンプロセスはサイズ変更できません。カウントは正の安全整数（positive safe integer）である必要があります。固定プールでは、1 から設定された `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを指定できます。自動プールでは、宣言された初期サイズを最小値として維持し、設定された最大値（省略された場合は初期サイズの4倍）を使用します。

これは再起動までのランタイムメンバーシップを変更します。アプリケーション設定を書き換えるものではありません。再起動すると宣言されたサイズが復元され、自動スケーリングは有効なまま維持されます。結果には選択されたプールの観測数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。ディスパッチされたリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を一度で走査し、問題を特定する根拠とそれを修復するコマンドを報告します。

スキーマが欠落したデーモンであっても RPC には問題なく応答し続けるため、デーモンを経由せずデータベースを直接読み取ります。

**調査対象:** すべての検出結果の `id` は元の領域名から始まるため、以下の表は出力で使われる一覧と同じです。

| 領域 | 確認内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスの集約状態 |
| `app` | 管理対象のアプリとそのサブプロセス、およびアプリが申告しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスのファイルシステムの空き容量と Linux RAID または NVMe の健全性。[ストレージアラートの確認](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ／MinIO の容量余裕（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、保留中のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ／肥大化（最古の行の経過時間と `omnitron telemetry reset --scope <metrics\|logs> --dry-run` をプレビューする案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、またそのプロキシがデーモンに到達しているか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージではないが支配的な繰り返し、二重に保存された行、無制限にリトライされている操作 |
| `alerts` | 式が発火し得ない有効化されたアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているか |
| `project` | 登録済み全プロジェクトの設定（デーモンからではなくファイルから読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | 調査の欠落が見逃されないよう、チェック自体が失敗した項目 |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読形式での出力（下記参照） |
| `--volumes-only` | オンデマンドでマウント済みボリュームを検査（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存された `--volumes-only` の JSON スナップショットと比較 |

重大度が `error` の検出結果が 1 つでもある場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題が見つかりませんでした」の意味:** 実行できないチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達できないデータベースは 5 つのチェックを、応答しないデーモンは 7 つのチェックを道連れにして失敗させます。そのセクションがなければ、サイレントな調査漏れと正常な結果がまったく同じ出力になり、運用者を正反対の判断に導いてしまいます。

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

`ok` は「何も見つからなかった」ことを、`complete` は「すべてを確認した」ことを表します。`ok` のみを参照するゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` のエントリには、そのチェックが報告するはずだった id、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に把握しておく価値があります。デーモンは読み込めない設定に対して、アプリなしで起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトディレクトリで `omnitron up` が失敗した際に表示される内容に相当します。何時間も前に読み込んだ設定を保持しているデーモンでは、その後ファイルが編集されたことを検知できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージ一括予約用に、インスタンスローカルのファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` で初期値を設定可能）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

`--native` を追加すると、ネイティブのローカルホストを直接対象にできます。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートにより[コントローラーメトリクスのリザーブ保護](./observability.md#virtual-host-reserve-protection)も有効になります。詳しくは[ストレージルートと一括予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断（公開されているサービス、メモリの内訳、保留中のリクエスト）を行います。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリやサービスの代わりにライブ DI 依存関係グラフを描画 |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルト: `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定 |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルト: `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数が JSON 形式に見える場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、アプリごとのオーバーライドをマージした後）を表示します。シークレット値はデフォルトで伏字になります。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードのどちらにも、同じ[ロールとプロセスのチェック](#check-a-running-node)を使用できます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除 |
| `omnitron remote list` | 登録済みリモートの一覧を表示 |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナーの観測情報、アプリケーションプロセスを検査（`--health` を渡すと、制限付き失敗コードを含む現在のデーモン／アプリのヘルス情報を含めます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）を横断して集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクス |
| `omnitron fleet list` | ハートビートの鮮度と有効な配置保留リビジョンとともにフリートメンバーを一覧表示 |
| `omnitron fleet drain <member-id> [--apply]` | 完全一致エンドポイントに対する配置保留をプレビュー（デフォルト）または設定。実行中のプロセスは稼働したまま維持 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが最新（`<= 30s`）でリビジョンが一致する場合に、配置保留をプレビューまたは解除 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマーク（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | ピン留めされたリクエストおよびレシートのバイト列と照合し、以前公開されたローカル静的アセットプールを検証 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、直接的な Linux システム移行を観測 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム移行の実行または検査（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)の手順に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定された権限、理由、リースの鮮度、エポック、および受信者フェンシングされた操作を表示。`--json` に対応 |
| `omnitron cluster step-down` | 管理者として現在のリースを解放 |

クラスター操作を行うには、デーモン設定で `cluster.enabled: true` を有効にする必要があります。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存 |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力指定 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取り |
| `omnitron secret list` | すべてのキーを一覧表示（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [制限付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1 つの Vault JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600` ファイル）をアトミックに実体化またはローテーション |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続して Vault の読み取りを 1 回行い、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、および `:` は拒否）を検証します。その後、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルと親ディレクトリに対して `fsync` を実行したうえで、`health.netrc` を所定の位置へアトミックにリネームします。シンボリックリンク、ハードリンク、管理対象外ファイル、不正なパーミッション／UID、または 4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合、`.{name}.pending` が残存し、運用者が終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドするのではなく、親ディレクトリを読み取り専用でコンテナにマウントしてください。

デーモンは暗号化されたエンベロープを SQLite 状態ストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。Vault への書き込み権限は実行中のデーモンが所有します。拒否された RPC 書き込みがファイルを直接変更するフォールバックを行うことはありません。

値を省略するとターミナル上でエコーバックなしに入力でき、あるいは安全なソースから標準入力経由で渡すこともできます。入力は 64 KiB までに制限されており、末尾の LF または CRLF が 1 つ取り除かれます。空の入力や、位置引数と `--stdin` の競合する入力元は拒否されます。位置引数での値の指定は互換性のため引き続きサポートされますが、シェル履歴やプロセス引数から値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を表示するため、その出力が必要な場合にのみ使用してください。

たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のように、プロジェクト設定内には参照を記述してください。参照を用いることで、その値を受け取るアプリケーションを限定できます。ソースファイル、フロントエンドバンドル、コマンド引数に認証情報を含めないでください。保存時の暗号化を行っても、Vault のパスフレーズ、状態のバックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済みの設定とマイグレーション環境変数を送信します。既存のデプロイリースは引き続きこれらの操作をフェンシングします。ノード設定はプライベートファイル（0600）として実体化されるため、アプリケーションはコントローラーから独立して再起動できますが、そのホストの管理者はそのファイルを読み取ることができます。マイグレーション出力には共通の診断用伏字処理（リダクタ）が使用されますが、アプリケーション自体もシークレット値を出力しないよう注意する必要があります。失敗または中断されたマイグレーションは自動的にリトライされないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みのシングルステップデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` と照合してチェックされます — [デプロイレシートの検証](./releases.md#deployment-target)を参照してください）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

ビルド済みリリースを `omnitron stack start <project> <stack> --release <id>` で直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は、拒否用のコマンドとして残されています。以前のアプリ単位のパスでは、指定されたバージョンのインストールも以前のアーティファクトの復元もできなかったため、アプリケーションを変更せずにゼロ以外の終了コードで終了します。対応する RPC ミューテーションも、データベースやプロセスの変更前に同様に拒否します。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを配送や起動を行わずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナーの Tor Hidden Service Onion アドレスを表示します。または単一の `[project]` と `[stack]` に絞り込んで表示します。グローバルオプション `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされるインフラストラクチャコンテナー（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナーを削除し、ボリュームは保持します。レガシーな `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]` (エイリアス: `infra ps`) | このホストを検査するか、登録済みスタックを解決してローカルコンテナーまたはリモートのノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタック所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。プログラムごとの台帳を伴う準備済みローカルリリースマイグレーションには、`--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を指定しない場合は、ワークスペースの `pnpm run migrate` スクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナーを再作成します。 |

インフラストラクチャの直接的な変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナーをプロビジョニングまたは削除してください。登録済みノードはクラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナー操作では所有権を検証し、削除前に観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みリビジョンを置き換えます |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 安定したレビュー済みリクエストを実行せずに永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけクレームして開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了済みの作業を再実行せずに、レビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモート起動レシートを検査します |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルをリクエストし、所有する実行の完了を待機します |

すべてのパイプライン RPC メソッドには `admin` が必要です。パラメーターはデータであり、ソースの置換ではありません。失敗、キャンセル、および中断された実行では、ステータスコマンドがゼロ以外の終了コードを返します。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップします（引数なしの場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします） |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのOnionアイデンティティを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言されたMinIOバケット、Torキー、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された生成元（オリジン）へ復元します |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all`（すべてのデータベース）、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定されたスケジュール、最新の実行結果、および次回実行予定を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で [スケジュール済みデータベースの除外設定](./configuration.md#scheduled-database-exclusions) を設定してください。`omnitron backup schedules` は手動バックアップのみ利用可能なデータベースを識別します。そのJSON出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` を実行すれば、選択したデータベースは引き続き取得されます。

リソースバックアップには明示的なプロジェクトとスタックを指定してください。アプリケーションのライターが停止している間も保持されているインフラストラクチャは、引き続き指定可能です。デーモンはコンテナの所有権を検証し、そのイミュータブルなIDを使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。リストアは別のスタックを選択する代わりに、利用できないオリジンを拒否します。オリジンメタデータを持たないレガシーアーカイブでは、適格なローカルターゲットがちょうど1つだけ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成とリストアには管理者権限が必要です。CLIクライアントとConsoleクライアントは `OmnitronBackups` Netronコントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットインベントリや失敗を含め、各ターゲットを個別に報告します。対象となるのはリクエストを受信したデーモン上のプロビジョニング済みリソースであり、リモートデーモンへ自動的に問い合わせることはありません。MinIOバケットインベントリはスタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作はプライベートな認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは転送およびアーカイブ検証の完了後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗となります。

これらのオブジェクトアーカイブが保持するのは現在のバイトデータのみであり、S3のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。`full` パスはサービス横断のアトミックなスナップショットではありません。アプリケーションレベルの一貫性が必要な場合は、ライターを静止（クワイエス）させてください。リストアはアーカイブ済みのキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、ライターを再開する前に宛先をリコンサイル（整合確認）してください。

データベースダンプはプライベートなステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一のデッドラインを適用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy) の説明に従って各デーモン上で設定してください。宛先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が通知される前に、ファイル内容および格納ディレクトリの同期が行われます。公開またはインデックス作成を確認できない場合、完了した宛先ファイルは保持され、エラーにはファイル名と不確実な状態である旨が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLiteインデックスが同じアイデンティティとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合は、後で再試行できるようソースが保持されます。これはインデックスを保護するための仕組みであり、アーカイブがアプリケーションのデータを復元できるかどうかを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、ゼロ以外のCLI終了ステータスを返します。リストアおよびスケジュールの変更操作には肯定的な確認応答（ポジティブアクノレッジメント）が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを表示します。以前に失敗したスケジュール済みパスは、それ自体は成功したステータスクエリ内でも警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新結果と並べて、有効なデータベース転送バジェットと `databaseFreshness`（`source: 'postgres-index'`。インベントリ登録済みのローカルPostgreSQLデータベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `unreachableStacks` と `inventoryIncomplete` も含まれ、これらは `omnitron backup list` にも含まれます）を報告します。`--json` でも同じ診断データが返されます。バジェットの期限切れは失敗した操作として扱われ、成功した部分的バックアップになることはありません。PostgreSQLのリストアは個人の `psql` スタートアップファイルを無視し、最初のSQLエラーで停止します。SQLエラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックしません。リストアは単一のトランザクションではないためです。再度リストアするか別の方法で復旧するかを判断する前に、ライターを停止したまま宛先を検査してください。

ローカルのDockerクライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了を主張するのではなく、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各PostgreSQLダンプまたはリストアに適用されます。S3転送とTorアーカイブには個別の制限があります。データベースごとの個別上書きや、検証済みのコンテナ内exec終了処理は実装されていません。

### 単一操作の検査とリコンサイル {#backup-operation-recovery}

**Omnitron 0.4.13以降で利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用し、CLI独自のジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全なUUIDを指定すると、終了履歴を含むその試行を読み取ります。検査は読み取り専用です。キャンセルとリコンサイルには、管理者権限と、検査時に確認された正確なリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションをやり直すことなく失敗します。

`reconcile` は同じ実行を観測するものであり、ダンプやリストアを再実行することはありません。`cancel` はオーナーにその試行の停止を要求し、制限時間内の確認を待機します。リコンサイルが成功しても **failed** のバックアップが返されることがあります。これは実行の停止が確認されたことを意味するのであり、アーカイブが作成されたことを意味するものではありません。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSONエラー内に完全なレシートを含めます。レビューされていない試行はリソースのクレームを保持します。どちらのコマンドも、作成が確認応答されていない場合に不完全なアーカイブを昇格させたり、コンテナIDを捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れのデータベース転送には `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。対処する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確定します。`unknown` レシートはデッドラインが経過し、実行がまだリコンサイルを必要としていることを意味します。操作UUIDにより、レシートは転送フェーズおよびアーカイブバイト数を含むデーモン診断に紐付けられます。それより前のビルドでは、レシートが `BACKUP_FAILED` のみを報告する場合、対応するスケジュール済みパスまたはデーモンエラーを確認してください。

### 状態不明バックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13以降で利用可能です。** エグゼキュータのリコンサイルによってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止のいずれであったかを主張することなく新しいバックアップを許可できます：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証済みアクター、理由、タイムスタンプ、およびレビュー済みリビジョンを元のレシートに記録します。その状態は `unknown` のまま維持され、完了の証拠や認定済みアーカイブは存在しません。既存のアーカイブおよび未解決のステージングファイルはそのまま残ります。古い操作IDは再実行できません。**新しい** バックアップIDがそのデータベースをクレームすることはできますが、ネイティブなリコンサイルによって古い実行が停止済みまたは不在であることが確認されるまで、そのリソースに対するリストアおよびその他の作用はブロックされたままとなります。コントローラが依然としてその試行を所有している間、またはランタイムハンドオフを準備している間は、レビューを拒否します。`backup operations` はレビュー済みの不明な試行を引き続き表示します。

終了ステータス0は、レビューがコミットされたことのみを確認します。応答が中断された後は、より新しいリビジョンで決定をやり直すのではなく、元のレシートを検査してください。キャンセルおよびリコンサイルは、それぞれ独自の結果チェックを保持します。

このRPCより前のコントローラでは、`--offline` が同じ操作ジャーナルを使用します。これには、すべてのマネージドサービスが通常のライフサイクルを通じて停止されていること、記録されたオーナーがクリーンにシャットダウンされたことおよびネイティブプロセスの証拠があること、そして選択されたランタイムがバックアップレビューをサポートしていることが必要です。このコマンド自体はサービスを停止**しません**。このパスを実行する前にメンテナンスウィンドウとロールバックを準備してください。対応可能なコントローラであれば、通常のオンラインコマンドにシャットダウンは不要です。

一度レビューが記録されると、ランタイム選択、バックエンド置換、およびリカバリは、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行オーナーを以前のバージョンに戻す場合であっても、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッション（受け入れ）上の決定であり、欠落した実行レシートを修復するものではありません。

スケジュールはデーモンの再起動を跨いで永続化されますが、デーモンが停止している間は実行されません。実行中の取得、リストア、およびスケジュール済み保持処理はバックエンドハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、中止されたハンドオフは永続化されたスケジュールを再有効化します。

Omnitron 0.4.9では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（隔離制御）します。アーカイブの削除は非同期で行われるため、大きなファイルの削除によってRPCやハートビートが停止することはありません。単一アーカイブに対するリストアと削除は直列化され、独立したアーカイブ同士は独立したまま保たれます。削除は、そのファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告されたIDを確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイルはすでに存在しない可能性があります。一覧表示が暗黙的にその削除を完了させることはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetesポッドを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイのために、物理マシンや仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態です。`--json` を指定すると `data.nodes` に完全な ID が返されます。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続確認を行います（省略時は全ノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵の一覧を表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マークされたテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリートの自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーによる観測がまだ行われていないことを意味します。同じコマンドは古いバージョンのコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザーおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH のタイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリにファイル参照または暗号化された秘密鍵が保持されます。インライン鍵が設定されているノードを参照または編集すると、**保存済みのキーを保持**と表示されます。ノードのホスト、ポート、または SSH アカウントを変更するには、認証情報の明示的な選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧のために元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミットが完了した後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を指定できます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を引き継いで再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答に失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースは照合プロトコルをサポートしている必要があります。未検証エントリのない古いノードは no-op として応答します。欠損のある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[履歴データの照合](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の LF/CRLF が 1 つ削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数として渡されることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に属します。そのため、既存の鍵認証ノードでは `--ssh-auth key` を繰り返し指定しなくても鍵のパスフレーズを受け取ることができます。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | コンソールを起動して自動起動を有効にします。`-f, --force` は、このインスタンスが所有するコンテナーを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスのコンソールを停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナーの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | 自動起動の設定を変更せず、必要に応じてコンソールを一時的に起動して開きます |

Omnitron 0.4.13 では、CLI とデーモンに対して単一のコンソールライフサイクルを提供します。起動時には、稼働中デーモンのローカル管理者ソケットと、設定済みのポートおよび公開ポリシーが使用されます。ステータス確認と停止は Docker を独立して検査するため、バックエンドで障害が発生していてもコンソールを停止できます。レビュー済みのランタイムアップデートが進行中の場合、そのレシートが終了状態に達するまでコンソールの変更は保留されます。これらのローカルライフサイクル操作には、macOS/Linux のネイティブロックが使用されます。

5 つのコマンドはすべてグローバルの `--json` をサポートしています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。起動時は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、停止時は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新すべき保存済みデーモン設定が存在しなかったことを意味します。`open` はシステムのブラウザーランチャーを待機し、`browserOpened` と、先にコンソールを起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナー操作に失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（コンソール操作は完了したものの、システムブラウザーを開くなどの後続ステップに失敗した場合）を区別します。applied 状態はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | ナレッジベース（KB）インデックスの健全性と統計を表示します |
| `omnitron kb query <question>` | ナレッジベース（KB）に対するクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモン到達不可、認可/RPC エラー、設定エラー、ゲートまたはブロッカーの失敗） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` で `OmnitronCluster` が利用不可、または `stack diagnose` / `release status` のエビデンス不完全 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能なチェックを行うために `jq` にパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目しているパターンに絞ってログをリアルタイム追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数としてクォートされた JSON 文字列を渡している点に注意してください。
- **`up` の前に `omnitron status`** — すでに実行中のものを確認することで、誤った二重起動を防ぎます。
- **エージェントワークフローでは `omnitron --json`** — スタイル付きの出力は仕様が安定していないため、絶対にパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアへの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

現在のスタック状態、ノードの到達可能性、およびアプリケーション数を、最後に記録されたデプロイメントと並べて確認するには、`omnitron release status <project>` を使用してください。`--json` でも同じエビデンスが返されます。終了コード `2` は現在のリリース ID が未報告である場合など、回答が不完全であることを示しており、「何もデプロイされていない」と解釈してはなりません。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを保証するものではありません。

`omnitron release status <project> --inspect-installed` を指定すると、各スタックに保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用の検査が追加されます。これによりアプリケーションが再起動されたり、起動エビデンスが変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが特定され、変更、曖昧な一致、および利用できないノードバックエンドはそのまま可視化されます。JSON ではこれらの結果を `installed` に格納し、検証済みの起動レシートおよび監査履歴とは分離して保持します。一致するブートストラップは部分的な確認にすぎず、インストールまたはロードされたすべてのコードの証明にはなりません。この操作は閲覧者（viewer）も利用でき、ノード、アーカイブ、および時間の制限を受けます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードを Vault に保存します。`--show` および `--census` はそれを確認します。`--remove` にはアカウント ID が必要です。プロジェクトがそのロールモデルとツール実装を提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きのロックを設定し、`off` はロックを解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールドされた Linux ビルドを登録（admit）します。同一のインポートでは不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` をサポートします。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して適格性確認（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格となった後にプランを送信します。`--wait` は適格性確認またはアクティベーションを追跡します。べき等な送信には `--request-id <uuid>` を使用します。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用します。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合します（より新しいシールド済みコミットに対して調整する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 登録済み Linux システムの配信、レシーバー登録（admission）、およびパッシブなステージフェンス復旧コマンドです。[Linux システム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノード上またはローカル（`--local`）でリリースをまたいで不変の静的アセットプールを保持します。[不変の静的アセットプール](./releases.md#immutable-static-asset-pools) を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングの双方向 Ed25519 + X25519 承認を行うためのローカル Unix ソケット・カストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings) を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされている Agent Studio プロバイダー CLI とアダプターの準備状況を確認します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドおよびインストールします。まずは `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがダーティな場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずに Vault シークレットを生成します。`--bytes` は 16–1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずに Vault キー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` および `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストサービスを変更せずに検査します。任意の繰り返し可能なセレクター：`--unit`、`--path`、`--snap`、`--config`。認証情報に関する設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けるには `--before-id <entry-id>` を使用してください（2 つのカーソルオプションを併用しないでください）。`--limit` は 1–500（デフォルト 50）を受け付けます。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサス（棚卸し）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除をリクエストします。クリーンアップを適用する前に、センサス結果とプロジェクトポリシーを確認してください。

フリートプランのレシート（receipt）には、各ターゲットの `backupOperations` が公開されます。CLI と Console はプランを適用する前にそれらの ID、リビジョン、およびリソースを表示します。完了したアーカイブは引き続き利用可能です。終了した試行をキャンセルする必要はありませんが、変更された試行や新たに開始されたアクティブな試行には新しいレビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対してそのレシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースではなく、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（compare-and-swap）チェックに `expectedGeneration` を使用するため、古いプランがより新しいオーナー状態を上書きすることはありません：

- `omnitron --json infra ingress configure <host.json>` — 一度限りの不変なホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測された世代、`ownerRevisions`、`recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不変なステージングと実際の `nginx -t` の実行（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認応答（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーの削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用した 1 つのオーナーのロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前の、初期シーケンス 1 のレガシーオリジン引き継ぎのロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルの調整

マニフェストスキーマおよび引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

制御されたメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持し、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を使用してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` 用に、前の世代とメンテナンス時のオーナーリビジョンを保持しておいてください。プライベートなレディネスチェックが通った後にのみトラフィックを開放してください。Ingress の復元はルーティングを変更するものであり、アプリケーションのプロセスやデータを変更するものではありません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は Console と同じサービスおよびポリシーを使用します。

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
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録に署名します。公開署名済み登録を書き込むには `--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンから取得した有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更およびセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントを確認または明示的に信頼 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有しているターミナルを閉じる |

## ファイルワークスペース {#file-workspace}

`omnitron files` は監査済みの Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、および `upload-abort` があります。すべて `--json` をサポートしており、検証付きの変更（checked mutations）では観測された `--version` を使用します。単一のディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によってアーカイブファイルまたは復元されたフォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` によってノードペアをプローブできます。フラグ、例、所有権、制限、および復旧については、[ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に行う処理
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版の同等機能
