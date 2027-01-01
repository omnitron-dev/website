---
id: "ja/omnitron/flows"
slug: "/ja/docs/omnitron/flows"
title: "イベントフロー"
description: "ホストを監視し、判断ロジックをモデル化して、通知、レビュー済みのメンテナンスタスク、またはStudioメンバーへの作業をディスパッチします。"
locale: "ja"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# イベントフロー {#event-flows}

フローは、ワークスペースを所有するコントローラー上で観測結果を判断へと変換します。管理者は **Flows** でフローを作成できます。Studioのリードも、チームルームで同じグラフを提案できます。どちらも同じエディターで開き、同じコンポーネントカタログ、バリデーター、およびサンプルイベントプレビューを使用します。

:::info{title="インタラクティブプレビュー"}
ホスト上でフローを有効化する前に、以下のディスクモニターをサンプルイベントでお試しください。
:::

パブリックエントリーポイント `@omnitron-dev/omnitron/flows` は、エディターで使用されるグラフ型、バリデーション、レジストリ、およびプレビュー評価器を公開しています。プレビューでは通過ノードと提案されたエフェクトが計算され、有効化によってコントローラーにそれらの配信権限が付与されます。[APIインデックス](../reference/api-index.mdx)

## ディスク容量モニターの構築 {#disk-space}

ディスク容量テンプレートから始めます。コントローラー上のボリュームを選択し、間隔を設定して、低下しきい値とそれより高い復旧しきい値を入力します。デフォルトの出力では、空き容量が低下したときにローカル通知を1件記録し、復旧時にもう1件記録します。

以下の記録された例では、10 GiB未満で低下状態に入り、12 GiBで復旧します。観測結果を順に移動して、どのタイミングでアクションが必要になるか確認してください。これらのサンプルはOmnitronのフローエンジンによって評価されたものです。

<DiskFlowTrace hydrate="visible" locale="ja" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

ソースを選択し、サンプルイベントを入力して、ハイライト表示された接続を確認します。プレビューには、各宛先に到達するデータとエフェクトの一覧が表示されます。下書きを保存し、対象ワークスペースを確認して、レビュー済みのリビジョンを有効化します。その後、コントローラーは観測結果と配信をローカル履歴に記録します。プロジェクトオペレーターはチームの提案をプレビューし、**Submit for administrator review** を使用してその定義をこのコントローラーの管理者と共有できます。プロジェクトとスタックによって、下書きの表示先と対象にできるアクションが決まります。オペレーターはそのリビジョンのレシートを受け取ります。プライベートルーム、プロバイダーとの会話、およびコネクターはチーム側に保持されます。管理者は対象ワークスペースで提出された下書きを開き、有効化する前にレビューします。

## アクションの選択 {#actions}

| コンポーネント | 結果 |
| --- | --- |
| Local notification | フローのワークスペースにオペレーターが確認できる通知を記録します。 |
| Assign a Studio task | 設定された割り当てを指定のチームおよびメンバーに送信します。配信によって生成されたターンが識別されます。 |
| Request pipeline review | 選択されたパイプラインリビジョンを管理者が検査できるよう準備します。 |
| Run approved release pipeline | 制限されたローカルリリースステップを使用して、固定されたプロジェクトメンテナンスパイプラインを開始します。ディスク読み取り値や受信メッセージがコマンドパラメーターになることはありません。 |

クリーンアップを自動化するには、まず自身が所有するデータを把握しているプロジェクトメンテナンスタスクを公開して検証（qualify）します。そのローカルリリースパイプラインとリビジョンを低下ブランチにバインドします。同じ容量低下期間中に2回目のシグナルが発生しても、インシデントはオープン状態のまま維持されます。次のクリーンアップは、復旧後に再び低下したときに実行対象となります。管理者はフローを一時停止し、個々の配信を検査できます。[パイプラインの実行と復旧](./automation.md)

## イベントソースの接続 {#sources}

手動ソースはテスト入力を受け付けます。受信イベントソースはイベントタイプを選択します。認証済みのNetronクライアントは特定のアクティベーションにイベントを送信し、コントローラーはワークスペース内のライブスタックライフサイクルイベントを監視できます。オフラインのコントローラーはローカルブロードキャストを受信できません。アドミッション前のバックプレッシャーはコントローラーによって報告されます。ディスクソースは、コントローラーのOSアカウント権限で利用可能なファイルシステムのバイト数を読み取ります。

イベントは、ソースノード、タイプ、および名前付きの値を識別します。出力に到達するデータを制限するには **Select fields** を使用します。各ブランチは独立して動作できます。コントローラーは処理済みイベント、条件、および配信IDをまとめてコミットします。送信済みの同じイベントを繰り返し送信すると、元のレシートが返されます。同じIDのまま内容を変更すると競合が発生します。

## 1つのコントローラーからメッシュを監視する {#mesh}

ディスクソースとして **Enrolled node** を選択します。フリートレジストリからノードを選択し、そのデーモンが報告する正確なマウントを指定します。リビジョンにはノード識別子、管理エンドポイント、および承認済みSSHホスト鍵がバインドされます。最新の認証済み読み取り値によって、ノードID、マウント、および利用可能バイト数がグラフに渡されます。フローを有効化したコントローラーが、そのしきい値、通知、および配信レシートを所有します。

切断されたピア、見つからないマウント、または変更されたホスト鍵はソースエラーとして表示されます。有効なサンプルが到着するまで、以前のしきい値状態がそのまま維持されます。登録の置き換えや信頼されたIDの変更には新しいレビューが必要です。同じコントローラー上の複数のフローは、サンプリングパス中にピアスナップショットを共有します。Linuxピアでは、`mesh.disk@1` は固定された `OmnitronInfra.inspectHostServices` を通じて `/` を計測し（`/` マウントに固定された `/etc/os-release` を検証します）、ルート以外のマウントは軽量な `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` を介して読み取ります。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

保存されたフローで **Recent events** を開くと、**Sampling interrupted** および **Sampling resumed** を確認できます。最初の観測失敗でギャップが開き、失敗が続くとそのギャップが開いたまま維持されます。コントローラーが間隔をスキップした後に再起動すると、履歴には見逃されたデッドラインも記録されます。次の有効な計測値が判断の根拠となり、ギャップ期間内の履歴値は不明となります。

ネットワーク分断時にもクリーンアップを継続する必要がある場合は、ボリューム自身のコントローラー上にディスクモニターと検証済みのクリーンアップパイプラインを配置してください。一元的な監視を行う場合は、ソースとして登録済みピアを選択し、通知はオペレーターのコントローラー側に保持します。フリートデプロイと復旧にはそれぞれターゲット固有のレシートがあります。各Studioルームとフロージャーナルは1つの所有コントローラーを持ちます。[ノードとフリートのアーキテクチャ](./architecture.md)

別のコントローラーに手動通知フローを所有させるには、ローカルレビュー用に非アクティブな下書きを送信します。送信先の管理者が有効化するかどうかを選択します。[別のコントローラーにフローを送信する](./studio.md#peer-flow-review)

## コントローラーの拡張 {#components}

各コンポーネントはバージョン、フィールド、および出力ポートを宣言します。開発者は制限付きのJSONコンポーネントパックを `$OMNITRON_HOME/flow-components.json` にインストールし（デーモンアカウントが所有し、グループおよびその他のユーザーの書き込み権限がないこと、最大 `64` コンポーネント）、コントローラー起動時に読み込むことができます。

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

組み込みのフィールド変換とオプションの最終判断を組み合わせます。結果として作成されたコンポーネントは、ユーザー向けエディターとリードのMCPカタログの両方に表示されます。そのフィンガープリントは、レビュー済みフローリビジョンの構成要素となります。

たとえば、上記の **Disk reserve** コンポーネントは `freeBytes` を選択し、オペレーターが定義した下限値および復旧値によるしきい値を適用します。すべてのプロジェクトで同じ **low** ポートと **recovered** ポートを公開します。不正な形式のパックは診断メッセージを出力しますが、組み込みコンポーネントは引き続き利用できます。バージョン管理されたレジストリは、`@omnitron-dev/omnitron/flows` を通じてカスタムホストからも利用可能です。

RPC経由では、`OmnitronFlows` がStudioの提案をプロジェクト管理者に引き渡すための `submitProposal({ project, threadId, proposalId })`、カーソルページネーション対応の `list`、および `OmnitronAlerts` と連携してユーザーごとの既読レシートを同期するための `markNotificationsRead`（`notifications` の `inboxFor` と併用）を公開しています。コントローラーを古いシール済みリリースにロールバックする場合は、まずアクティブなフロー転送と新しいジャーナルレコードがターゲットランタイムと互換性があることを確認してください。[Studioチームとの連携](./studio.md#team-room)

## プログラマティックフローAPI — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows` を使用すると、デーモンを起動せずにオフラインでフローのバリデーション、コンパイル、およびプレビューを実行できます（グラフは最大 `maxFlowNodes` = `64` 個の非巡回ノードと `128` 本のエッジをサポートします）。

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 標準の4ノードディスクモニター（`host.disk@1` → `logic.threshold@1` → 2つの `output.notify@1` ブランチ）を構築します |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 構造、ノード数上限（`maxFlowNodes = 64`）、非巡回性、およびコンポーネントごとのフィールドスキーマを検証します |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 隣接インデックスを一度だけコンパイルするか、`{ state, visited, traversed, effects }` を返す単発のプレビューを実行します |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | イベントIDおよびスカラーデータの上限（最大32キー、16 KiB）を検証し、予約済みデーモンイベントタイプ（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`）をチェックします |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | バージョン管理されたカスタムコンポーネント（`name@version`）を登録し、利用可能なノード記述子（`FlowNodeDescriptor`）を検査します |
