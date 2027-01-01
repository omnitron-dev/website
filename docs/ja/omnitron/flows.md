---
id: "ja/omnitron/flows"
slug: "/ja/docs/omnitron/flows"
title: "イベントフロー"
description: "ホストを監視し、判断ロジックをモデル化して、通知、レビュー済みメンテナンスタスク、または Studio メンバーへの作業をディスパッチします。"
locale: "ja"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# イベントフロー {#event-flows}

フローは、ワークスペースを所有するコントローラー上で観測結果を判断へと変換します。管理者は **Flows** でフローを作成できます。Studio のリードも同じグラフをチームルームで提案できます。どちらも同じコンポーネントカタログ、バリデーター、サンプルイベントプレビューを備えた同一のエディターで開きます。

:::info{title="インタラクティブプレビュー"}
ホスト上でフローを有効化する前に、以下のディスクモニターでサンプルイベントを試してみてください。
:::

公開エントリーポイント `@omnitron-dev/omnitron/flows` は、エディターで使用されるグラフ型、バリデーション、レジストリ、およびプレビュー評価器を公開しています。プレビューでは通過ノードと提案されるエフェクトが計算されます。有効化すると、コントローラーにそれらの配信が認可されます。[API インデックス](../reference/api-index.mdx)

## ディスク容量モニターの構築 {#disk-space}

ディスク容量テンプレートから始めます。コントローラー上のボリュームを選択し、間隔を設定して、下限しきい値とそれより高い復旧しきい値を入力します。デフォルトの出力では、容量が少なくなったときにローカル通知を 1 件記録し、復旧時にもう 1 件記録します。

以下の記録された例では、10 GiB 未満で低容量状態に入り、12 GiB で復旧します。観測結果を順に移動して、いつアクションが実行されるかを確認してください。これらのサンプルは Omnitron のフローエンジンによって評価されたものです。

<DiskFlowTrace hydrate="visible" locale="ja" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

ソースを選択し、サンプルイベントを入力して、ハイライト表示された接続を確認します。プレビューには、各宛先に到達するデータとエフェクトの一覧が表示されます。ドラフトを保存し、ターゲットワークスペースを確認して、レビュー済みのリビジョンを有効化します。コントローラーは後続の観測結果と配信をローカル履歴に記録します。プロジェクトのオペレーターはチーム提案をプレビューし、**Submit for administrator review** を使用してこのコントローラーの管理者に定義を共有できます。ドラフトの表示先と対象にできるアクションは、プロジェクトとスタックによって決まります。オペレーターはそのリビジョンに対するレシートを受け取ります。プライベートルーム、プロバイダーの会話、およびコネクターはチーム側に保持されます。管理者はターゲットワークスペースで送信されたドラフトを開き、有効化の前にレビューを行います。

## アクションの選択 {#actions}

| コンポーネント | 結果 |
| --- | --- |
| Local notification | フローのワークスペースにオペレーターが確認できる通知を記録します。 |
| Assign a Studio task | 設定された割り当てを指定のチームおよびメンバーに送信します。この配信により、結果として生成されるターンが特定されます。 |
| Request pipeline review | 管理者が検査できるように、選択されたパイプラインリビジョンを準備します。 |
| Run approved release pipeline | 制限されたローカルリリースステップを使用して、固定されたプロジェクトメンテナンスパイプラインを開始します。ディスク読み取り値や受信メッセージがコマンドパラメーターになることはありません。 |

クリーンアップを自動化するには、まず自身が所有するデータを把握しているプロジェクトメンテナンスタスクを公開して認定（qualify）します。そのローカルリリースパイプラインとリビジョンを low ブランチにバインドします。同じ容量不足の区間中に 2 回目のシグナルが発生しても、インシデントは開いたまま維持されます。次のクリーンアップは、復旧後に再び低下したときに実行対象となります。管理者はフローを一時停止し、個々の配信を検査できます。[パイプラインの実行とリカバリー](./automation.md)

## イベントソースの接続 {#sources}

手動ソースはテスト入力を受け付けます。受信イベントソースはイベントタイプを選択します。認証済みの Netron クライアントは特定のアクティベーションに対してイベントを送信し、コントローラーはワークスペース内のライブスタックライフサイクルイベントを監視できます。オフラインのコントローラーはローカルブロードキャストを受信できません。受け入れ前のバックプレッシャーはコントローラーによって報告されます。ディスクソースは、コントローラーの OS アカウント権限で利用可能なファイルシステムのバイト数を読み取ります。

イベントは、そのソースノード、タイプ、および名前付きの値を識別します。出力に到達するデータを制限するには **Select fields** を使用します。各ブランチは独立して動作できます。コントローラーは処理されたイベント、条件、および配信 ID をまとめてコミットします。同じ送信済みイベントを繰り返すと、元のレシートが返されます。同じ ID のまま内容を変更すると競合が発生します。

## 1 台のコントローラーからのメッシュ監視 {#mesh}

ディスクソースとして **Enrolled node** を選択します。フリートレジストリからノードと、そのデーモンが報告する正確なマウントを選択します。リビジョンにはノード識別子、管理エンドポイント、および承認済み SSH ホストキーがバインドされます。最新の認証済み読み取り値によって、ノード ID、マウント、および利用可能バイト数がグラフに渡されます。フローを有効化したコントローラーが、しきい値、通知、および配信レシートを所有します。

切断されたピア、見つからないマウント、または変更されたホストキーはソースエラーとして表示されます。有効なサンプルが到着するまで、以前のしきい値状態が維持されます。登録の置き換えや信頼された ID の変更には新しいレビューが必要です。同じコントローラー上の複数のフローは、サンプリングパス中にピアスナップショットを共有します。Linux ピアでは、`mesh.disk@1` は固定された `OmnitronInfra.inspectHostServices` を通じて `/` を計測し（`/` マウントにアンカーされた `/etc/os-release` を検証）、ルート以外のマウントは軽量な `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` 経由で読み取ります。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

保存済みフローで **Recent events** を開くと、**Sampling interrupted** および **Sampling resumed** を確認できます。最初の観測失敗でギャップが開きます。失敗が繰り返されると、そのギャップは開いたままになります。間隔をスキップした後にコントローラーが再起動した場合、履歴には逃したデッドラインも記録されます。次の有効な計測値が判断の根拠となります。ギャップ内の過去の値は不明となります。

ネットワーク分断中もクリーンアップを継続する必要がある場合は、ディスクモニターとその認定済みクリーンアップパイプラインをボリューム自身のコントローラー上に配置してください。一元的な監視を行う場合は、ソースとして登録済みピアを選択し、通知をオペレーターのコントローラー上に保持します。フリートデプロイとリカバリーには、それぞれターゲット固有のレシートがあります。各 Studio ルームとフロージャーナルには 1 つの所有コントローラーが存在します。[ノードとフリートのアーキテクチャ](./architecture.md)

2 台目のコントローラーに手動通知フローを所有させるには、ローカルレビュー用に非アクティブなドラフトを送信します。送信先の管理者がそれを有効化するかどうかを選択します。[別のコントローラーへのフロー送信](./studio.md#peer-flow-review)

## コントローラーの拡張 {#components}

各コンポーネントはバージョン、フィールド、および出力ポートを宣言します。開発者は、`$OMNITRON_HOME/flow-components.json` に上限付きの JSON コンポーネントパック（デーモンアカウントが所有し、グループおよびその他のユーザーの書き込み権限がないこと、最大 `64` コンポーネント）をインストールし、コントローラーの起動時に読み込むことができます。

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

組み込みのフィールド変換とオプションの最終判断を組み合わせます。作成されたコンポーネントは人間用のエディターとリードの MCP カタログに表示されます。そのフィンガープリントは、レビュー対象となるフローリビジョンの一部を構成します。

たとえば、上記の **Disk reserve** コンポーネントは `freeBytes` を選択し、オペレーターが定義した下限値と復旧値によるしきい値を適用します。どのプロジェクトでも同じ **low** ポートと **recovered** ポートを公開します。不正な形式のパックは診断メッセージを生成しますが、組み込みコンポーネントは引き続き利用可能です。バージョン管理されたレジストリは、`@omnitron-dev/omnitron/flows` を通じてカスタムホストからも利用できます。

RPC 経由では、`OmnitronFlows` は Studio の提案をプロジェクト管理者に引き渡すための `submitProposal({ project, threadId, proposalId })`、カーソルページネーション対応の `list`、および `OmnitronAlerts` と連携してユーザーごとの既読レシートを同期するための `markNotificationsRead`（`notifications` 上の `inboxFor` を使用）を公開しています。コントローラーを古い sealed リリースにロールバックする際は、アクティブなフロー転送や新しいジャーナルレコードがターゲットランタイムと互換性があることを事前に確認してください。[Studio チームとの協業](./studio.md#team-room)

## プログラマティックフロー API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

デーモンを起動せずに `@omnitron-dev/omnitron/flows` を使用して、オフラインでフローの検証、コンパイル、プレビューを行えます（グラフは最大 `maxFlowNodes` = `64` 個の非巡回ノードと `128` 本のエッジをサポートしています）。

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| エクスポート | 役割 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 標準の 4 ノード構成ディスクモニターを構築します（`host.disk@1` → `logic.threshold@1` → 2 つの `output.notify@1` ブランチ） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 構造、ノード上限（`maxFlowNodes = 64`）、非巡回性、およびコンポーネントごとのフィールドスキーマを検証します |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 隣接インデックスを一度コンパイルするか、`{ state, visited, traversed, effects }` を返す単発のプレビューを実行します |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | イベントの ID およびスカラーデータの上限（最大 32 キー、16 KiB）を検証し、予約済みのデーモンイベントタイプ（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`）を確認します |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | バージョン管理されたカスタムコンポーネント（`name@version`）を登録し、利用可能なノード記述子（`FlowNodeDescriptor`）を検査します |
