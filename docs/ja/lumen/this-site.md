---
id: "ja/lumen/this-site"
slug: "/ja/docs/lumen/this-site"
title: "このマニュアルの構築方法"
description: "omnitron.dev がページ、ローカル検索、Markdown エクスポートをどのようにビルド、検証、公開しているかを紹介します。"
locale: "ja"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# このマニュアルの構築方法 {#how-this-manual-is-built}

このリポジトリでは Lumen の標準的な CLI を使用しています。レイアウトには、Lumen のナビゲーションコンポーネントと、Omnitron Console で使われている共通の Prism アイデンティティを採用しています。

## ビルドの仕組み {#the-build-path}

1. ネイティブの Xec `build` タスクが Lumen を実行し、出力されたルートを検証します。`lumen.config.ts` では、ドキュメントおよびページディレクトリ、SSR レイアウト、共有アイランドレジストリ、クライアントエントリを宣言しています。
2. Lumen はコーパスを解析し、公開ルートを解決して、内部リンクやアンカーをチェックします。
3. 公開向けの投影（パブリックオーディエンスプロジェクション）により、HTML、検索インデックス、Markdown エクスポートが生成されます。
4. 登録済みの React サンプルは、遅延読み込みモジュールを含め、ビルド時にページコンテキストとともにレンダリングされます。Vite が宣言されたクライアントエントリをバンドルし、`LumenShell` は対話的なコンポーネントへの置き換えが完了するまで静的プレビューを表示し続けます。
5. 完了した世代は、インベントリ全体の書き込みが終わった後に前回の出力を置き換えます。コンテンツチェックに失敗した場合は、前回の世代がそのまま保持されます。

この静的マニュアルの閲覧や検索にアプリケーション RPC は必要ありません。

ビルド、チェック、プレビュー、開発、コーパスエクスポートの各コマンドは、`import.meta.glob` や raw ソースインポートを含め、すべて同じ実行可能なプロジェクトグラフを読み込みます。プログラムから統合する場合は `withLumenProject(root, async ({ config, build }) => { ... })` を使用し、そのコールバックが返る前に処理を完了させます。

Vite は信頼された設定、レイアウト、レンダラーをまとめてコンパイルします。ローカルコンポーネントとインポートされたパッケージは、プロジェクトの React ピア依存関係を共有します。Lumen はビルドおよびプレビューの起動中、遅延インポートを含めてコンパイル済みサーバーモジュールをメモリ上に保持します。これにより JavaScript チャンクごとのディスク書き込みを省けます。ただし、公開ファイル、インベントリ、プレビュースナップショットには引き続きディスク容量が必要です。

ブラウザ向けリソースは `clientEntry`、`stylesheets`、`publicDir` を通じて取り込まれます。サーバーレイアウトや登録済みサンプルからインポートされた CSS（相対参照されるフォントや画像を含む）は、同じ検証済みの出力世代に含まれます。コンパイラは遅延モジュール境界を保持するため、無関係な静的プレビューのビルド中に遅延ブラウザコンポーネントが評価されることはありません。サーバー側 JavaScript からのリソース URL インポートにはインラインアセットまたは明示的な公開 URL が必要であり、出力ファイルが競合する場合はビルドが失敗します。

### ブラウザが使用するフォントのプリロード {#client-asset-url}

クライアントのスタイルシートが `./book.woff2` を参照しており、そのファイルがレイアウトモジュールの隣に配置されているとします。クライアントビルドでは、コンテンツハッシュ付きの名前にリネームされる場合があります。サーバーレイアウトでは `clientAssetUrl` を呼び出して出力先の URL を取得し、プリロードとスタイルシートが同じファイルをリクエストするようにします。

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

このルックアップによって新しいファイルが出力されることはありません。返される URL にはデプロイメントプレフィックスがすでに含まれています。バイナリがインライン化されている場合、ソースが複数の出力にマッピングされる場合、ファイルが見つからない場合、またはクライアントにビルドメタデータがない場合はプリロードを省略してください。ブラウザのネットワークパネルで `woff2` でフィルタし、初回アクセス時にプリロードと CSS が同じリクエストを共有していることを確認できます。

同じアセットディレクトリ内の同一のサーバーおよびクライアントスタイルシートについては、Lumen は両方の位置で 1 つの URL を再利用できます。両方のリンクを維持することで CSS のカスケードが保たれます。ディレクトリが異なる場合は相対 URL の解決結果が変わる可能性があるため、それらのリソースは分離されたままになります。

また、Lumen はページのレンダリング中に Prism の[テーマ初期化処理](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)と[サイドバー位置調整](../frontend/prism/components.md#sidebar-position)も収集します。どちらも別途サイトスクリプトを用意する必要はありません。

### 完全な世代の置き換え {#replace-generation}

公開処理では、前回の出力を移動する前に小さなリカバリジャーナルを永続化します。処理が中断された場合、次回のビルドまたはサーブ時に所有権とファイルハッシュが検証され、完全な新しい世代を保持するか、完全な前回の世代を復元するかが判断されます。`lumen serve` はシャットダウンまで検証済みのスナップショットを保持するため、後のビルドをプレビューするには再起動してください。リビルド中に、別の開発サーバーを可変の出力ディレクトリに向けないでください。これはローカルの macOS または Linux ファイルシステム上での復元可能なディレクトリ置き換えであり、リネーム時のごくわずかな隙間が存在します。Windows での公開はサポートされていません。

## インタラクティブな要素 {#what-is-interactive}

- ヘッダーから Lumen のローカル検索ダイアログを開けます。
- 通常の Prism サンプルは、初期プレビューとソースコードが静的 HTML に含まれています。ハンドラーの準備が整うとコントロールが有効になります。即時実行型のサンプルは、非同期読み込みが Lumen の外側境界まで到達しても完全な静的プレビューを保持し、ローディングプレースホルダーに置き換えることはありません。ブラウザ専用ライブラリを必要とするサンプルでは、ビルド時に黙って失敗するのではなく、明示的に **Load example** ボタンを提供します。
- [Lumen アーキテクチャエクスプローラー](./architecture.md#explore-the-pipeline)では、同じ Prism サンプルレジストリを使用して、再現可能なコンパイラ／コーパス出力と実際のローカル React インタラクションを表示します。
- API インデックスでは、生成された公開シンボルをパッケージ、インポートパス、種類でフィルタリングできます。
- オーサリングガイドでは、制限付きの QuickJS ワーカー内で編集可能な JavaScript を実行し、実際のブラウザエンジンで Mermaid ダイアグラムを描画します。
- 型注釈や数式組版はビルド時に生成され、JavaScript なしでも読める状態を保ちます。
- テーマメニューでは Light、Dark、System を選択できます。選択されたモードは記憶され、System は OS の設定変更に追従します。共通カラートークンはクライアントのマウント前に適用され、ライブテーマ更新は PrismProvider が担います。
- ヘッダーマークはホバーまたはキーボードフォーカス時に展開し、その後元に戻ります。視差効果を減らす設定が有効な場合は静止したままになります。
- API インベントリは、そのアイランドがページ上に存在する場合にのみ取得されます。
- アクティブなセクション表示は、デスクトップとモバイルの両方でドキュメントのスクロールに追従します。パンくずリストは公開されている親ページへリンクします。狭い画面では **On this page** からセクションリンクと Markdown エクスポートを開けます。セクションがないページでは **Page options** が表示されます。
- 前へ（Previous）と次へ（Next）は、左メニューの閲覧順序に従います。リンクがカテゴリの境界を越える場合、方向行に遷移先のカテゴリ名が表示されます。
- ナビゲーションとページコンテンツは、通常のリンクおよび静的 HTML のまま維持されます。テーマと検索のコントロールはクライアントハンドラーの準備が整った後に有効になりますが、ドキュメントとナビゲーション自体は JavaScript がなくても利用できます。

API インベントリは、公開パッケージのマニフェストと TypeScript の再エクスポートから生成されます。各エントリポイントにガイドが存在することはチェックしますが、すべての挙動に完全なサンプルがあることまでを証明するものではありません。

## 人とツールのためのページ {#a-page-for-people-and-tools}

このセクションのインタラクティブな閲覧形式タブおよび直接 Markdown ミラーリンクには、Lumen 0.4.8 以降が必要です。

オーサリングガイドの形式を選択してください。3 つのリンクはすべて静的ドキュメントの一部です。矢印キーでタブを切り替えたり、Home キーおよび End キーで先頭や末尾に移動したりできます。

:::tabs{label="公開閲覧形式"}
:::tab{label="HTML" value="html"}
ダイアグラムとプレイグラウンドを試すには、[オーサリングガイド](./authoring.md)をご利用ください。
:::
:::tab{label="Markdown" value="markdown"}
テキストやコードを再利用するには、[Markdown 版のオーサリングガイド](/ja/docs/lumen/authoring.md)をお読みください。
:::
:::tab{label="エージェントインデックス" value="agents"}
公開ドキュメントは[エージェントインデックス](https://omnitron.dev/llms.txt)から探せます。
:::
:::

以下の Markdown によってこのグループが生成されます。1 ページ内の複数のグループで同じ選択を連動させたい場合は、共通の `syncKey` を追加し、対応する選択肢に同じ `value` を指定してください。

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## 公開リンクの維持 {#preserving-public-links}

移行処理では、以前にビルドされたサイトのルートとアンカーのインベントリを `migration/url-contract.json` に記録します。検証では、新しい出力をそのコントラクトと比較し、フラグメントターゲットを含めて出力 HTML 内の内部リンクをチェックします。コンテンツを変更する際は、外部から参照される有用なアンカーを維持するか、レビュー済みの明示的なリダイレクトを提供する必要があります。

### レイアウト、検索、移行用パッケージ {#layout-search-and-migration-packages}

このサイトは、`@omnitron-dev/lumen-ui` を使ってページシェルとローカル検索を構成し、`@omnitron-dev/lumen-migrate` によって Docusaurus とのルート整合性を維持しています。

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

既存の Docusaurus コーパスをアトミックなステージングで変換し、ルートとアンカーの完全な一致を検証するには、コマンドラインから `@omnitron-dev/lumen-migrate` を実行します。

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## インタラクティブガイドの仕組み {#interactive-guides}

[HTTP ウォークスルー](../getting-started/quickstart.md#inside-the-call)では、公開済み SDK からキャプチャした 2 つの呼び出しを使用しています。どちらも同じローカルの Titan サービスに送信され、クライアントが要求するバージョンのみが異なります。ライブ API がなくても、ページ上でリクエスト、応答、および一致する識別子を表示できます。

[スタックコマンドビルダー](../omnitron/cli.md#inspect-one-stack)は、名前や読み取り専用オプションをブラウザ上で整形します。Lumen はサーバー側でサンプルをレンダリングし、ユーザーがその箇所に到達した時点でコントロールを有効化します。レイアウトには、共通の Prism パレット、見出しナビゲーション、コピーコントロールが使われています。共通の SSR スタイルはビルドごとに 1 回フィンガープリントが付与されます。通常のコード一覧では余分な行ラッパーを省略し、注釈付きサンプルではそれを保持します。

## ソースと配布 {#source-and-distribution}

Web サイトとフレームワークは別々のリポジトリで管理されています。読者はアカウントなしで HTML、Markdown、エージェントインデックスを利用できます。Pages のビルドでは、[Omnitron レジストリ](../getting-started/package-registry.md)から匿名でパッケージをダウンロードします。パッケージマネージャーのアーカイブをロックファイルと照合して検証し、ロックされたパッケージのバージョンを OSV でチェックします。検証を通過した静的出力のみが Pages にデプロイされます。

CI は Web サイトのロックファイルからリリース済みの Lumen および Prism バージョンをインストールし、`src/data/api-index.json` に記録されている正確な Omni コミットに対してドキュメントを検証します。そのコミットにはより新しいプラットフォーム API が含まれる場合がありますが、Web サイトをプッシュする前に GitHub 上で利用可能になっている必要があります。API インデックスでも宣言リンクに同じリビジョンが使用されます。ローカルでのソースチェックが成功しても、CI がそれを取得できることの証明にはなりません。

開発チェックアウトには通常の Omnitron SDK ワークフローを使用し、配布にはリリース済みパッケージバージョンを使用してください。未公開の SDK 候補は明示的に適格性確認（qualification）を行う必要があり、ローカルの依存関係リンクは再現可能なレジストリインストールの証拠にはなりません。ライブサンプルはロックされたレンダラーで動作する必要があります。

プロジェクトのワークフローについては[コントリビューションガイド](../community/contributing.md)を、サポート対象バージョンについては[互換性](../reference/compatibility.md)を参照してください。


## 関連項目 {#see-also}

- [Lumen アーキテクチャ](./architecture.md)
- [動作するショーケース](./showcase.md)
- [技術比較](./comparison.md)
- [オーサリング](./authoring.md)
