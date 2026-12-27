---
id: "ja/lumen/this-site"
slug: "/ja/docs/lumen/this-site"
title: "このマニュアルの構築方法"
description: "omnitron.dev がページ、ローカル検索、Markdown エクスポートをどのようにビルド、検証、公開しているかを解説します。"
locale: "ja"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# このマニュアルの構築方法 {#how-this-manual-is-built}

このリポジトリでは Lumen の通常の CLI を使用しています。レイアウトには Lumen のナビゲーションコンポーネントと、Omnitron Console で使用されている共有の Prism アイデンティティを採用しています。

## ビルドの流れ {#the-build-path}

1. ネイティブの Xec `build` タスクが Lumen を実行し、生成されたルートを検証します。`lumen.config.ts` でドキュメントおよびページのディレクトリ、SSR レイアウト、共有アイランドレジストリ、クライアントエントリを宣言しています。
2. Lumen がコーパスを解析し、公開ルートを解決して、内部リンクとアンカーをチェックします。
3. パブリックオーディエンス向けプロジェクションが HTML、検索、および Markdown エクスポートを生成します。
4. 登録された React のサンプルは、遅延モジュールを含めてビルド時にページコンテキストとともにレンダリングされます。Vite が宣言されたクライアントエントリをバンドルし、`LumenShell` はインタラクティブな置き換えがコミットされるまで静的プレビューを表示したまま維持します。
5. 完了したジェネレーションは、完全なインベントリが書き込まれた後に以前の出力を置き換えます。コンテンツチェックに失敗した場合は、以前のジェネレーションが保持されます。

この静的マニュアルの閲覧や検索に、アプリケーション RPC は必要ありません。

build、check、preview、development、および corpus-export の各コマンドは、`import.meta.glob` や raw ソースインポートを含め、同じ実行可能プロジェクトグラフを読み込みます。プログラムによる統合では `withLumenProject(root, async ({ config, build }) => { ... })` を使用し、そのコールバックが戻る前に処理を完了させます。

Vite は信頼された設定、レイアウト、およびレンダラーをまとめてコンパイルします。ローカルコンポーネントとインポートされたパッケージは、プロジェクトの React ピア依存関係を共有します。Lumen はビルド時およびプレビュー起動時、遅延インポートを含めコンパイル済みサーバーモジュールをメモリ内に保持します。これにより JavaScript チャンクごとの書き込みが不要になります。公開ファイル、インベントリ、およびプレビュースナップショットには引き続きディスク容量が必要です。

ブラウザーリソースは `clientEntry`、`stylesheets`、または `publicDir` を通じて取り込まれます。サーバーレイアウトや登録されたサンプルからインポートされた CSS は、相対参照されるフォントや画像を含めて同じ検証済み出力ジェネレーションに含まれます。コンパイラは遅延モジュール境界を保持するため、遅延ロードされるブラウザーコンポーネントが無関係な静的プレビューのビルド中に評価されることはありません。リソース URL のサーバーサイド JavaScript インポートには、インラインアセットまたは明示的なパブリック URL が必要であり、出力ファイルが競合するとビルドは失敗します。

### ブラウザーが使用するフォントのプリロード {#client-asset-url}

クライアントスタイルシートが `./book.woff2` を参照しており、そのファイルがレイアウトモジュールの隣に配置されているとします。クライアントビルドでは、コンテンツハッシュを付与してファイル名が変更される場合があります。サーバーレイアウトで `clientAssetUrl` を使って出力 URL を取得することで、プリロードとスタイルシートが同じファイルをリクエストするようにできます。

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

このルックアップによって新しいファイルが出力されることはありません。返される URL にはすでにデプロイプレフィックスが含まれています。バイナリがインライン化されている場合、ソースが複数の出力にマッピングされている場合、ファイルが存在しない場合、またはクライアントにビルドメタデータがない場合は、プリロードを省略してください。ブラウザーのネットワークパネルで `woff2` でフィルタリングし、初回アクセス時にプリロードと CSS が同じリクエストを共有していることを確認できます。

同じアセットディレクトリにある同一のサーバー用・クライアント用スタイルシートに対しては、Lumen は両方の位置で 1 つの URL を再利用できます。両方のリンクを保持することで CSS のカスケードが維持されます。異なるディレクトリでは相対 URL の解決結果が変わる可能性があるため、それらのリソースは分離されたままになります。

Lumen はページのレンダリング中に Prism の[テーマ初期化処理](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)と[サイドバー位置調整](../frontend/prism/components.md#sidebar-position)も収集します。どちらも別途サイトスクリプトを用意する必要はありません。

### 完全なジェネレーションの置き換え {#replace-generation}

公開処理では、以前の出力を移動する前に小さなリカバリジャーナルを永続化します。処理が中断された場合、次回のビルドまたはサーブ時に所有権とファイルハッシュを検証したうえで、完全な新しいジェネレーションを保持するか、完全な以前のジェネレーションを復元します。`lumen serve` はシャットダウンまで検証済みのスナップショットを保持するため、後続のビルドをプレビューするには再起動してください。リビルド中は、別の開発サーバーを可変の出力ディレクトリに向けないでください。これはローカルの macOS または Linux ファイルシステム上でのリカバリ可能なディレクトリ置き換えであり、わずかなリネーム間隔が生じます。Windows での公開はサポートされていません。

## インタラクティブな機能 {#what-is-interactive}

- ヘッダーから Lumen のローカル検索ダイアログを開けます。
- 通常の Prism サンプルには、初期プレビューとソースが静的 HTML に含まれています。ハンドラーの準備が整うとコントロールが有効になります。即時実行サンプルでは、非同期読み込みが Lumen の外側境界まで到達しても完全な静的プレビューが保持され、ローディングプレースホルダーに置き換わることはありません。ブラウザー専用ライブラリを必要とするサンプルでは、ビルド時にサイレントに失敗するのではなく、明示的に **Load example** ボタンを提供します。
- [Lumen アーキテクチャエクスプローラー](./architecture.md#explore-the-pipeline)は、同じ Prism サンプルレジストリを使用して、再現可能なコンパイラ／コーパスの出力と実際のローカル React インタラクションを表示します。
- API インデックスでは、生成された公開シンボルをパッケージ、インポートパス、および種類でフィルタリングできます。
- オーサリングガイドでは、制限付きの QuickJS ワーカー内で編集可能な JavaScript を実行し、実際のブラウザーエンジンで Mermaid 図をレンダリングします。
- 型注釈と数式組版はビルド時に生成され、JavaScript がなくても判読可能です。
- テーマメニューでは Light、Dark、System を選択できます。選択したモードは記憶され、System は OS の設定変更に追従します。共有カラートークンはクライアントのマウント前に適用され、PrismProvider がライブでのテーマ更新を管理します。
- ヘッダーのマークはホバーまたはキーボードフォーカス時に展開し、その後元に戻ります。視差効果を減らす設定が有効な場合は静止したままになります。
- API インベントリは、そのアイランドがページに存在する場合にのみ取得されます。
- アクティブなセクションはデスクトップとモバイルの両方でドキュメントに追従します。パンくずリストは公開されている親ページへリンクしています。狭い画面では **On this page** からセクションリンクと Markdown エクスポートを開けます。セクションがないページでは **Page options** が表示されます。
- 「前へ」と「次へ」のナビゲーションは、左メニューの閲覧順序に従います。リンクがカテゴリの境界をまたぐ場合、方向を示す行に移動先のカテゴリ名が表示されます。
- ナビゲーションとページコンテンツは通常のリンクおよび静的 HTML のまま維持されます。テーマと検索のコントロールはクライアントハンドラーの準備が整ってから有効になり、ドキュメントとナビゲーション自体は JavaScript なしでも利用できます。

API インベントリは公開パッケージのマニフェストと TypeScript の再エクスポートから生成されます。各エントリポイントにガイドがあることは検証しますが、すべての挙動に対して完全なサンプルが存在することを保証するものではありません。

## 人にもツールにも扱いやすいページ {#a-page-for-people-and-tools}

このセクションのインタラクティブな閲覧形式タブおよび直接 Markdown ミラーリンクを使用するには、Lumen 0.4.8 以降が必要です。

オーサリングガイドの形式を選択してください。3 つのリンクはすべて静的ドキュメントの一部です。矢印キーでタブを切り替え、Home キーや End キーで先頭または末尾に移動できます。

:::tabs{label="公開閲覧形式"}
:::tab{label="HTML" value="html"}
図やプレイグラウンドを試すには[オーサリングガイド](./authoring.md)をご利用ください。
:::
:::tab{label="Markdown" value="markdown"}
テキストやコードを再利用するには [Markdown 形式のオーサリングガイド](/ja/docs/lumen/authoring.md)をご覧ください。
:::
:::tab{label="エージェントインデックス" value="agents"}
公開ドキュメントの一覧は[エージェントインデックス](https://omnitron.dev/llms.txt)から確認できます。
:::
:::

以下の Markdown からこのグループが生成されます。1 ページ内の複数のグループで同じ選択を連動させたい場合は、共通の `syncKey` を追加し、対応する選択肢に同じ `value` を指定してください。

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

## 公開リンクの保持 {#preserving-public-links}

移行プロセスでは、以前にビルドされたサイトのルートとアンカーのインベントリを `migration/url-contract.json` に記録します。検証処理では新しい出力をそのコントラクトと比較し、フラグメントターゲットを含めて出力 HTML 内の内部リンクをチェックします。コンテンツを変更する際は、外部から参照される有用なアンカーを維持するか、レビュー済みの明示的なリダイレクトを提供する必要があります。

### レイアウト、検索、移行パッケージ {#layout-search-and-migration-packages}

このサイトは `@omnitron-dev/lumen-ui` を用いてページシェルとローカル検索を構成し、`@omnitron-dev/lumen-migrate` によって Docusaurus とのルート互換性を維持しています。

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## インタラクティブガイドの仕組み {#interactive-guides}

[HTTP ウォークスルー](../getting-started/quickstart.md#inside-the-call)では、公開されている SDK からキャプチャした 2 つの呼び出しを使用しています。どちらも同じローカルの Titan サービスに送信され、クライアントが要求するバージョンだけが変わります。このページでは、ライブ API なしでリクエスト、レスポンス、および対応する識別子を表示できます。

[スタックコマンドビルダー](../omnitron/cli.md#inspect-one-stack)は、名前や読み取り専用オプションをブラウザー上でフォーマットします。Lumen がサーバー上でサンプルをレンダリングし、スクロールして到達した時点でコントロールを有効化します。レイアウトには共有の Prism パレット、見出しナビゲーション、コピーコントロールが使用されています。共通の SSR スタイルはビルドごとに 1 回フィンガープリントが付与されます。通常のコード一覧では余分な行ラッパーが省略され、注釈付きのサンプルでは保持されます。

## ソースと配布 {#source-and-distribution}

ウェブサイトとフレームワークは別々のリポジトリで管理されています。読者はアカウントなしで HTML、Markdown、およびエージェントインデックスを利用できます。Pages のビルドでは、[Omnitron レジストリ](../getting-started/package-registry.md)からパッケージを匿名でダウンロードします。パッケージマネージャーのアーカイブをロックファイルと照合して検証し、ロックされたパッケージバージョンを OSV でチェックします。検証を通過した静的出力のみが Pages に公開されます。

CI はウェブサイトのロックファイルからリリース済みの Lumen および Prism バージョンをインストールし、`src/data/api-index.json` に記録された正確な Omni コミットに対してドキュメントを検証します。そのコミットには新しいプラットフォーム API を含めることができますが、ウェブサイトをプッシュする前に GitHub 上で利用可能になっている必要があります。API インデックスは宣言リンクにも同じリビジョンを使用します。ローカルでのソースチェックが成功しても、CI がそれを取得できるとは限りません。

開発用チェックアウトには通常の Omnitron SDK ワークフローを使用し、配布にはリリース済みのパッケージバージョンを使用してください。未公開の SDK 候補は明示的に適格性確認を行う必要があり、ローカルの依存関係リンクは再現可能なレジストリインストールの根拠にはなりません。ライブサンプルはロックされたレンダラーで動作する必要があります。

プロジェクトのワークフローについては [コントリビューションガイド](../community/contributing.md) を、サポートされているバージョンについては [互換性](../reference/compatibility.md) を参照してください。

## 関連項目 {#see-also}

- [Lumen アーキテクチャ](./architecture.md)
- [動作ショーケース](./showcase.md)
- [技術的な比較](./comparison.md)
- [オーサリング](./authoring.md)
