---
id: "ja/omnitron/flows"
slug: "/ja/docs/omnitron/flows"
title: "イベントフロー"
description: "ホストを監視して判断をモデル化し、通知、レビュー済みメンテナンスタスク、または Studio メンバーへの作業をディスパッチします。"
locale: "ja"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# イベントフロー {#event-flows}

フローは、ワークスペースを所有するコントローラー上で観測結果を判断へと変換します。管理者は **Flows** でフローを作成できます。Studio のリードもチームルーム内で同じグラフを提案できます。どちらも同じエディター上で開き、同じコンポーネントカタログ、バリデーター、サンプルイベントプレビューを利用します。

:::info{title="インタラクティブプレビュー"}
ホスト上でフローを有効化する前に、下のディスクモニターでサンプルイベントを試してみてください。
:::

公開エントリーポイントである `@omnitron-dev/omnitron/flows` は、エディターで使用されるグラフ型、バリデーション、レジストリ、およびプレビュー評価器を公開しています。プレビューでは通過するノードと提案されるエフェクトを計算し、有効化によってコントローラーへの配信が許可されます。[API インデックス](../reference/api-index.mdx)

## ディスク容量モニターを作成する {#disk-space}

まずはディスク容量テンプレートから始めます。コントローラー上のボリュームを選択し、間隔を設定して、低下しきい値とそれより高い回復しきい値を入力します。デフォルトの出力では、空き容量が少なくなったときにローカル通知が記録され、回復時にもう一度通知が記録されます。

以下の記録された例では、10 GiB 未満で低下状態に入り、12 GiB で回復します。観測データを順に進めて、どのタイミングでアクションが必要になるかを確認してください。各サンプルは Omnitron のフローエンジンによって評価されたものです。

<DiskFlowTrace hydrate="visible" locale="ja" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

ソースを選択してサンプルイベントを入力し、強調表示された接続を確認します。プレビューには、各送信先に到達するデータとエフェクトの一覧が表示されます。下書きを保存し、対象ワークスペースを確認して、レビュー済みのリビジョンを有効化します。コントローラーは、以降の観測結果と配信をローカル履歴に記録します。プロジェクトオペレーターはチームの提案をプレビューし、**Submit for administrator review**（管理者レビュー用に送信）を使用してその定義をこのコントローラーの管理者と共有できます。プロジェクトとスタックによって、下書きがどこに表示され、どのアクションを対象にできるかが決まります。オペレーターはそのリビジョンの受領証（receipt）を受け取ります。プライベートルーム、プロバイダーの会話、およびコネクターはチーム側に保持されます。管理者は対象ワークスペースで提出された下書きを開き、有効化する前にレビューします。

## アクションを選択する {#actions}

| コンポーネント | 結果 |
| --- | --- |
| ローカル通知 | フローワークスペースにオペレーターが確認可能な通知を記録します。 |
| Studio タスクの割り当て | 設定された割り当てを指定のチームおよびメンバーに送信します。配信により、結果として生成されたターンが識別されます。 |
| パイプラインレビューのリクエスト | 管理者が検査できるように、選択されたパイプラインリビジョンを準備します。 |
| 承認済みリリースパイプラインの実行 | 境界付きのローカルリリースステップを使用して、固定されたプロジェクトメンテナンスパイプラインを開始します。ディスクの読み取り値や受信メッセージがコマンドパラメーターになることはありません。 |

クリーンアップを自動化するには、まず自身が所有するデータを把握しているプロジェクトメンテナンスタスクを公開して認定（qualify）します。そのローカルリリースパイプラインとリビジョンを low 分岐にバインドします。同じ空き容量不足の期間中に 2 回目のシグナルが発生しても、インシデントはオープンな状態のまま維持されます。次回のクリーンアップは、回復後に再度低下が発生した時点で対象になります。管理者はフローを一時停止し、個々の配信を確認できます。[パイプラインの実行とリカバリー](./automation.md)

## イベントソースを接続する {#sources}

手動ソースはテスト入力を受け付けます。受信イベントソースはイベントタイプを選択します。認証済みの Netron クライアントは特定のアクティベーションに対してイベントを送信し、コントローラーは自身のワークスペース内でライブのスタックライフサイクルイベントを観測できます。オフラインのコントローラーはローカルブロードキャストを取り逃します。アドミッション前のバックプレッシャーはコントローラーによって報告されます。ディスクソースは、コントローラーの OS アカウント権限で利用可能なファイルシステムのバイト数を読み取ります。

イベントは、送信元ノード、タイプ、および名前付きの値を識別します。**Select fields** を使用すると、出力に到達するデータを制限できます。各分岐は独立して動作できます。コントローラーは処理済みのイベント、条件、および配信 ID をまとめてコミットします。送信済みの同じイベントを繰り返すと元の受領証が返され、同じ ID のまま内容を変更すると競合が発生します。

## 1 台のコントローラーからメッシュを監視する {#mesh}

ディスクソースとして **Enrolled node** を選択します。フリートレジストリからノードを選択し、そのデーモンによって報告された正確なマウントを指定します。リビジョンにはノード識別子、管理エンドポイント、および承認済み SSH ホストキーがバインドされます。新しく認証された読み取り値により、ノード ID、マウント、および利用可能バイト数がグラフに渡されます。フローを有効化したコントローラーが、しきい値、通知、および配信受領証を所有します。

切断されたピア、見つからないマウント、または変更されたホストキーはソースエラーとして表示されます。有効なサンプルが到着するまで、以前のしきい値状態がそのまま維持されます。登録の置き換えや信頼済み ID の変更には新しいレビューが必要です。同じコントローラー上の複数のフローは、サンプリングパス中にピアスナップショットを共有します。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

保存されたフローの **Recent events** を開くと、**Sampling interrupted** と **Sampling resumed** を確認できます。最初の観測失敗でギャップが開き、失敗が続く間そのギャップは開いたままになります。インターバルをスキップした後にコントローラーが再起動した場合、履歴には見逃されたデッドラインも記録されます。次の有効な測定値によって判断が行われます。ギャップ内の履歴値は不明（unknown）となります。

ネットワーク分断中でもクリーンアップを継続する必要がある場合は、ディスクモニターと認定済みクリーンアップパイプラインをボリューム自身のコントローラー上に配置してください。中央から監視する場合は、登録済みピアをソースとして選択し、通知はオペレーターのコントローラー上に保持します。フリートのデプロイとリカバリーには、それぞれターゲット固有の受領証があります。各 Studio ルームおよびフロージャーナルには、1 つの所有コントローラーが存在します。[ノードおよびフリートアーキテクチャ](./architecture.md)

2 台目のコントローラーに手動通知フローを所有させるには、ローカルレビュー用の非アクティブな下書きをそのコントローラーへ送信します。送信先の管理者がそれを有効化するかどうかを選択します。[別のコントローラーにフローを送信する](./studio.md#peer-flow-review)

## コントローラーを拡張する {#components}

各コンポーネントは、自身のバージョン、フィールド、および出力ポートを宣言します。開発者は、`$OMNITRON_HOME/flow-components.json` に境界付きの JSON コンポーネントパック（デーモンアカウントが所有し、グループまたはその他の書き込み権限がないこと、最大 `64` コンポーネント）をインストールし、コントローラーの起動時に読み込むことができます。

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

組み込みのフィールド変換と、オプションの最終判断を組み合わせます。生成されたコンポーネントは、人間用エディターとリードの MCP カタログに表示されます。そのフィンガープリントは、レビュー済みフローのリビジョンに寄与します。

たとえば、上記の **Disk reserve** コンポーネントは `freeBytes` を選択し、オペレーターが定義した下限値と回復値を持つしきい値を適用します。このコンポーネントは、どのプロジェクトでも同じ **low** ポートと **recovered** ポートを公開します。不正な形式のパックは診断情報を生成しますが、組み込みコンポーネントは引き続き利用可能です。バージョン管理されたレジストリは、`@omnitron-dev/omnitron/flows` を通じてカスタムホストからも利用できます。

RPC 経由では、`OmnitronFlows` が Studio の提案をプロジェクト管理者に引き渡すための `submitProposal({ project, threadId, proposalId })`、カーソルページネーション対応の `list`、および `OmnitronAlerts` と連携してユーザーごとの既読受領証を同期するための `markNotificationsRead`（`notifications` 上の `inboxFor` を併用）を公開しています。コントローラーを古いシール済みリリースへロールバックする際は、アクティブなフロー転送と新しいジャーナルレコードがターゲットランタイムと互換性があることを事前に確認してください。[Studio チームと連携する](./studio.md#team-room)

## プログラム用フロー API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows` を使用すると、デーモンを起動せずにオフラインでフローを検証、コンパイル、およびプレビューできます（グラフは最大 `maxFlowNodes` = `64` 個の非巡回ノードと `128` 個のエッジをサポートします）。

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 標準の 4 ノード構成ディスクモニター（`host.disk@1` → `logic.threshold@1` → 2 つの `output.notify@1` 分岐）を構築します |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 構造、ノード数上限（`maxFlowNodes = 64`）、非巡回性、およびコンポーネントごとのフィールドスキーマを検証します |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 隣接インデックスを一度コンパイルするか、`{ state, visited, traversed, effects }` を返す単発のプレビューを実行します |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | イベント ID／スカラーデータの境界（最大 32 キー、16 KiB）を検証し、予約済みデーモンイベントタイプ（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`）を確認します |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | バージョン管理されたカスタムコンポーネント（`name@version`）を登録し、利用可能なノード記述子（`FlowNodeDescriptor`）を検査します |
