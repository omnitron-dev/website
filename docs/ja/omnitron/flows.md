---
id: "ja/omnitron/flows"
slug: "/ja/docs/omnitron/flows"
title: "イベントフロー"
description: "ホストを監視し、判断をモデル化して、通知やレビュー済みのメンテナンスタスク、Studioメンバーへの作業をディスパッチします。"
locale: "ja"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# イベントフロー {#event-flows}

フローは、ワークスペースを所有するコントローラー上で観測結果を判断へと変換します。管理者は **Flows** でフローを作成できます。Studioリードはチームルームで同じグラフを提案できます。どちらも同じコンポーネントカタログ、バリデーター、サンプルイベントプレビューを備えた同じエディターで開きます。

:::info{title="インタラクティブプレビュー"}
ホスト上でフローを有効化する前に、下のディスクモニターをサンプルイベントで試してみてください。
:::

パブリックな `@omnitron-dev/omnitron/flows` エントリーポイントは、エディターで使用されるグラフ型、バリデーション、レジストリ、プレビュー評価器を公開しています。プレビューは通過したノードと提案されたエフェクトを計算します。有効化すると、コントローラーにそれらの配信が認可されます。[API インデックス](../reference/api-index.mdx)

## ディスク容量モニターを構築する {#disk-space}

まずディスク容量テンプレートから始めます。コントローラー上のボリュームを選択し、間隔を設定して、下限しきい値とそれより高い回復しきい値を入力します。デフォルトの出力では、空き容量が不足したときにローカル通知を1件記録し、回復したときにもう1件記録します。

以下の記録された例では、10 GiB未満で低容量状態に入り、12 GiBで回復します。各観測値を順に進めて、いつアクションが必要になるかを確認してください。これらのサンプルはOmnitronのフローエンジンによって評価されたものです。

<DiskFlowTrace hydrate="visible" locale="ja" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

ソースを選択し、サンプルイベントを入力して、ハイライトされた接続を確認します。プレビューには、各宛先に到達するデータとエフェクトが一覧表示されます。下書きを保存し、対象ワークスペースを確認して、レビュー済みのリビジョンを有効化します。コントローラーは後続の観測結果と配信をローカル履歴に記録します。プロジェクトオペレーターはチームの提案をプレビューし、**管理者レビュー用に送信** を使用して、このコントローラーの管理者に定義を共有できます。下書きが表示される場所と対象にできるアクションは、プロジェクトとスタックによって決まります。オペレーターはそのリビジョンのレシートを受け取ります。プライベートルーム、プロバイダーとの会話、コネクターはチーム内に留まります。管理者は対象ワークスペースで送信された下書きを開き、有効化する前にレビューします。

## アクションを選択する {#actions}

| コンポーネント | 結果 |
| --- | --- |
| ローカル通知 | フローワークスペース内にオペレーターが閲覧可能な通知を記録します。 |
| Studioタスクを割り当て | 設定された割り当てを特定のチームとメンバーに送信します。配信により、結果として生じるターンが識別されます。 |
| パイプラインレビューをリクエスト | 選択したパイプラインリビジョンを管理者が検査できるように準備します。 |
| 承認済みリリースパイプラインを実行 | 境界付けられたローカルリリースステップを使用して、固定されたプロジェクトメンテナンスパイプラインを開始します。ディスクの読み取り値や受信メッセージがコマンドパラメーターになることはありません。 |

クリーンアップを自動化するには、まず自身が所有するデータを把握しているプロジェクトメンテナンスタスクを公開して適格確認を行います。そのローカルリリースパイプラインとリビジョンを low ブランチにバインドします。同じ低容量期間中に2回目のシグナルが発生しても、インシデントはオープン状態のまま維持されます。回復後に再び容量が低下すると、次のクリーンアップが実行対象となります。管理者はフローを一時停止し、個々の配信を検査できます。[パイプラインの実行とリカバリー](./automation.md)

## イベントソースを接続する {#sources}

手動ソースはテスト入力を受け付けます。受信イベントソースはイベントタイプを選択します。認証済みのNetronクライアントは特定の有効化に対してイベントを送信し、コントローラーは自身のワークスペース内でライブのスタックライフサイクルイベントを監視できます。オフラインのコントローラーはローカルブロードキャストを受信できません。アドミッション前のバックプレッシャーはコントローラーによって報告されます。ディスクソースは、コントローラーのOSアカウント権限でファイルシステムの利用可能バイト数を読み取ります。

イベントは、ソースノード、タイプ、および名前付きの値を識別します。出力に到達するデータを制限するには、**フィールドを選択** を使用します。各ブランチは独立して動作できます。コントローラーは処理されたイベント、条件、および配信IDをまとめてコミットします。同じ送信イベントを再度送信すると、元のレシートが返されます。同じIDのまま内容を変更すると、コンフリクトが発生します。

## 1台のコントローラーからメッシュを監視する {#mesh}

ディスクソースとして **登録済みノード** を選択します。フリートレジストリからノードを選び、そのデーモンが報告した正確なマウントを指定します。リビジョンにはノード識別子、管理エンドポイント、承認済みSSHホスト鍵がバインドされます。新しく認証された読み取り値は、ノードID、マウント、利用可能バイト数をグラフに伝達します。フローを有効化したコントローラーが、そのしきい値、通知、配信レシートを所有します。

切断されたピア、見つからないマウント、または変更されたホスト鍵は、ソースエラーとして表示されます。有効なサンプルが到着するまで、以前のしきい値状態が維持されます。登録の置き換えや信頼されたIDの変更には、新しいレビューが必要です。同じコントローラー上の複数のフローは、サンプリングパス中にピアのスナップショットを共有します。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

保存されたフローで **最近のイベント** を開くと、**サンプリング中断** と **サンプリング再開** を確認できます。最初の観測失敗でギャップが開きます。失敗が繰り返されると、そのギャップは開いたままになります。間隔をスキップした後にコントローラーが再起動した場合、履歴には逃したデッドラインも記録されます。次の有効な測定値によって判断が行われます。ギャップ期間中の履歴値は不明となります。

ネットワーク分断が発生してもクリーンアップを継続する必要がある場合は、ボリューム自身のコントローラー上にディスクモニターと検証済みのクリーンアップパイプラインを配置してください。一元的な監視を行う場合は、ソースとして登録済みピアを選択し、通知をオペレーターのコントローラー上に保持します。フリートのデプロイとリカバリーには、それぞれターゲット固有のレシートがあります。各Studioルームとフロージャーナルには、1つの所有コントローラーが存在します。[ノードとフリートのアーキテクチャ](./architecture.md)

2台目のコントローラーに手動通知フローを所有させるには、ローカルレビュー用に非アクティブな下書きを送信します。宛先の管理者がそれを有効化するかどうかを選択します。[別のコントローラーにフローを送信する](./studio.md#peer-flow-review)

## コントローラーを拡張する {#components}

各コンポーネントは、バージョン、フィールド、および出力ポートを宣言します。開発者は、境界付けられたJSONコンポーネントパックを `$OMNITRON_HOME/flow-components.json` にインストールし、コントローラーの起動時に読み込むことができます。組み込みのフィールド変換とオプションの最終判断を組み合わせます。作成されたコンポーネントは、人間向けのエディターとリードのMCPカタログの両方に表示されます。そのフィンガープリントは、レビュー済みフローリビジョンの一部を構成します。

たとえば、**Disk reserve** コンポーネントは `freeBytes` を選択し、オペレーターが定義した下限値と回復値を用いたしきい値を適用できます。すべてのプロジェクトで同じ **low** ポートと **recovered** ポートを公開します。不正な形式のパックは診断メッセージを生成しますが、組み込みコンポーネントは引き続き利用可能です。バージョン管理されたレジストリは、`@omnitron-dev/omnitron/flows` を通じてカスタムホストからも利用できます。[Studioチームと連携する](./studio.md#team-room)

## プログラマティックフローAPI — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows` を使用すると、デーモンを起動せずにオフラインでフローの検証、コンパイル、プレビューを行えます（グラフは最大 `maxFlowNodes` = `64` 個の非巡回ノードと `128` 個のエッジをサポートします）：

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 構造、ノード上限（`maxFlowNodes = 64`）、非巡回性、およびコンポーネントごとのフィールドスキーマを検証します |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 隣接インデックスを1回コンパイルするか、`{ state, visited, traversed, effects }` を返す単発プレビューを実行します |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | イベントIDおよびスカラーデータの境界（最大32キー、16 KiB）を検証し、予約済みのデーモンイベントタイプ（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`）を確認します |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | バージョン管理されたカスタムコンポーネント（`name@version`）を登録し、利用可能なノード記述子（`FlowNodeDescriptor`）を検査します |
