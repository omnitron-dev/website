---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3種類の認証レイアウト、およびコアレイアウトプリミティブ。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# レイアウト {#layouts}

レイアウトはページシェルコンポーネントであり、クローム（サイドバー、ヘッダー、フッター）を所有し、ルートコンテンツ（通常は react-router の `<Outlet />`）をスロットに配置します。

すべては**単一の**サブパス `@omnitron-dev/prism/layouts` 配下にまとめられています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` といったディープインポートは**存在しません** — パッケージの `exports` マップでは `./layouts` のみが宣言されているため、ディープインポートは解決されません。

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| エクスポート | 概要 |
| ------ | ---------- |
| `DashboardLayout` | 完全なアプリシェル — sidenav / topnav / combo + ヘッダー + コンテンツ |
| `DashboardContent` | ダッシュボードの `<main>` 内で使用するパディング付きコンテンツラッパー |
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共有エッジコントロールを持つネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイルサイドバー（`DashboardLayout` によってレンダリングされます） |
| `AuthCenteredLayout` | カード中央配置の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 画面分割型の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小構成の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル向けの構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 用アバタートリガー付きアカウントドロップダウン |
| `LayoutGlobalStyles` | グローバルレイアウト CSS 変数ヘルパー（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` は `'topnav'` および `'combo'` モード時に `DashboardLayout` によってレンダリングされる内部コンポーネントであり、`@omnitron-dev/prism/layouts` からはエクスポートされません。）

単一の `<AuthLayout>` コンポーネントは**存在せず**（`AuthLayoutProps` / `AuthLayoutVariant` の_型_のみが存在します）、`<CoreLayout>` も**存在しません** — 最小構成のシェルは `LayoutSection` + `HeaderSection` を組み合わせて構成するか、`AuthSimpleLayout` を使用してください。

## `<PanelLayout>` によるセカンダリナビゲーション {#secondary-navigation-with-panellayout}

アプリケーションでは `DashboardLayout` を 1 つ使用し、コーパスの目次、ドキュメントナビゲーション、グラフインデックス、または管理ツール向けにその内部へ `PanelLayout` を配置します。各パネルは独立して折りたたむことができます。パネルが折りたたまれたりモバイルドロワーが開いたりしても、メインエディターはマウントされたまま維持されます。同じコンポーネントとその状態を保持したままコンパクトなナビゲーションを提供するには、パネルを関数としてレンダリングします。通常の React ノードは、折りたたまれた状態でもマウントされたまま非表示になります。モバイルドロワーは開閉の間も本体を保持します。

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` はルーターを必要としません。`navigationKey` はホストが選択を変更した後にモバイルドロワーを閉じます。ルートベースのアプリケーションでは `useLocation().key` を渡すことができます。これによりデスクトップ側の設定がリセットされることはありません。アプリケーションのサイドバーとネストされた各種類のパネルには、それぞれ異なる `persistKey` 値を使用してください。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必須） | セカンダリナビゲーションのコンテンツ |
| `title` | `string` | —（必須） | パネルヘッダーおよびモバイルドロワーのタイトル |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必須） | アクセシビリティ対応コントロールラベル |
| `children` | `ReactNode` | —（必須） | メインワークスペースのコンテンツ |
| `defaultCollapsed` | `boolean` | `false` | デスクトップでの初期折りたたみ状態 |
| `persistKey` | `string` | — | オプションの設定ストア永続化キー |
| `navigationKey` | `string \| number` | — | 変更時にモバイルドロワーを閉じます |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展開時およびコンパクトレール時の幅（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | グラフなどの埋め込みサーフェス向けの上書き指定 |
| `layoutQuery` | `Breakpoint` | `'md'` | 常駐レールとモバイルドロワーを切り替えるデスクトップブレークポイント |
| `offset` | `number` | `88` | スティッキー時の上部オフセット（px） |
| `sx` | `SxProps<Theme>` | — | 外側コンテナのスタイル |

`DocSidebar` は `compact`、完全なツールチップ / アクセシビリティラベル、アクティブな遷移先の識別、およびオプション項目の `shortLabel` 値をサポートしています。入力状態の保持が重要な場合は、補助検索コントロールをアンマウントせずに非表示にしてください。ダッシュボードとネストされたパネルは `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）およびテーマ設定された `Scrollbar` を共有します。スクロールバーのスタイリングは、Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。精密ポインター環境では、領域内でのホバーまたはキーボードフォーカス時にレイアウトを変えずにサムが表示されます。タッチ入力ではネイティブコントロールが表示されたままとなり、強制カラーモードではネイティブの色と寸法が維持されます。

ストレージ障害時のフォールバックを含め、ネイティブ MUI コントロールと共有の Prism 設定ストアを使用します。モバイルブレークポイントをまたぐとパネル本体が再マウントされる場合があるため、永続化したい下書きや検索状態は所有元の機能側へリフトアップしてください。

`DashboardLayout.labels` はナビゲーションの開閉、折りたたみ / 展開、メインランドマーク、およびスキップリンクをローカライズします。`slotProps.main.id` と `className` はアプリケーションのフォーカス管理やフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーターナビゲーション時に閉じ、折りたたまれた遷移先もアクセシブルな名前と `aria-current` 値を保持します。公開 Web サイトとワークスペースは、制限付きのマーケティングコンテナ内にアプリケーション全体を配置するのではなく、別々のシェルとしてレンダリングする必要があります。

## `<DashboardLayout>` {#dashboardlayout}

管理者およびオペレーター向けのコンソールシェルです。子要素を [`LayoutProvider`](#layoutprovider) でラップし、`initialConfig.navigationMenuType`（デフォルトは `'sidenav'`）に応じてヘッダーとサイドナビ、トップナビ、またはその両方を描画します。

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### 境界付きワークスペース {#bounded-workspaces}

ターミナル、エディター、インフラストラクチャコンソールなどでは `contentMode="workspace"` を設定してください。シェルは `100dvh` を使用し、利用可能な高さの中にヘッダーとフッターを収め、メイン領域には `minHeight: 0` と非表示のオーバーフロー（hidden overflow）を設定します。子要素には `minHeight: 0` と `minWidth: 0` を伴う flex サイジングを使用し、スクロールは各担当パネル側に設定してください。同じシェル内で通常のページをスクロールさせたい場合は、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードでは、他のアプリケーション向けに通常のページスクロールが維持されます。

### プロパティ {#props}

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（ご利用の `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、または各パネルがスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（下記参照） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | デスクトップ版サイドナビおよびモバイルドロワーヘッダー内に表示されるロゴ（上部ヘッダーバーにロゴを表示するには `headerSlots.leftArea` を渡してください） |
| `compactLogo` | `ReactNode` | — | 折りたたみ時やミニナビゲーションレールに表示されるコンパクトなロゴ |
| `labels` | `Partial<DashboardLabels>` | — | シェルのナビゲーションコントロール用のローカライズされたアクセシブルラベル |
| `footer` | `ReactNode` | — | メインカラムの下部に描画されます |
| `sidenavFooter` | `ReactNode` | — | サイドナビ内部に固定されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | デスクトップ版サイドナビが表示され、モバイルドロワー／メニューボタンが非表示になるブレークポイント |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初期レイアウト設定（ナビ種別、サイドナビのバリアント、ナビカラーなど） |
| `persistKey` | `string` | — | 設定すると、サイドナビの折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキー（例: `'main'`、`'admin'`）を使用してください |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送されます。`main` は `{ id, className, sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` /
`defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`
といったプロパティは**ありません**。ヘッダーは `headerSlots` で構成し、ロゴは `logo` で指定し、ナビゲーションには `navData` を使用します。
`DashboardLayout` に渡す前に、ロールや権限による表示制御で `navData` を事前にフィルタリングしてください（デフォルトの `Sidenav` / `Topnav` 項目は `allowedRoles` や `allowedPermissions` を自動評価しません。[`LayoutNavItem`](#layoutnavitem) を参照してください）。

:::note{title="モバイルメニューボタンは自動的に追加されます"}
サイドナビが有効な場合、`DashboardLayout` は `layoutQuery` 未満の幅でヘッダーの `leftArea` にハンバーガー `<IconButton>` を自動的に挿入します（モバイルドロワーを開閉します）。ご自身で追加する必要はありません — `headerSlots.leftArea` に渡した要素はその**後ろ**に描画されます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**の配列であり、各セクションには任意のサブヘッダーと項目のリストが含まれます。

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

サイドバーとトップナビゲーションは、現在のパス名に対応するセクションをハイライト表示します。Prism 0.4.15 からは、内部リンクにフィルターやフラグメントを含めても、そのセクションをアクティブとしてマークできるようになりました。たとえば、`/projects/reports/apps?stack=dev` へのリンクは、`/projects/reports/apps/dev/api` 上でもハイライトされたままになります。

- **完全一致（Exact match）** は、クエリ、フラグメント、および末尾のスラッシュを取り除いた後のパスセグメントを比較します。
- **`deepMatch`** は、デフォルトで子パスにも一致します。子セクションを開いたときにハイライトをそちらへ移動させたい場合は、ワークスペースの概要ページで `deepMatch: false` を使用してください。
- **`selectionPrefix`** は、代替 URL 用のリテラルプレフィックスを追加します。`/communities` にあるエントリで `selectionPrefix: '/c/'` を指定すると、`/c/opensource` 上でもアクティブ状態を維持できます。末尾のスラッシュにより、このプレフィックスは `/calendar` と区別されます。
- **`current`**（`'page' | 'location' | false`）を指定すると、ルーターで解決された選択状態によって組み込みのパスマッチングを上書きし（さらに `aria-current` を設定し）、`Sidenav`、`MobileSidenav`、`Topnav` 全体で一貫した動作を実現できます。
- **`LayoutNavSection.collapsible: true`** は、`Sidenav` と `MobileSidenav` において、`subheader` を宣言している非アクティブな複数項目セクションを折りたたみます（展開状態は `LayoutContext` で共有されます）。アクティブなセクション、単一項目のセクション、およびコンパクトなアイコン専用レールは展開されたままになります。

`v0.4.46` において、`children`、`allowedRoles`、`allowedPermissions`、`badge`、および `external` は `LayoutNavItem` の型レベルのメタデータフィールドです。組み込みの `Sidenav`、`MobileSidenav`、および `Topnav` の項目レンダラーはフラットな項目を描画するため、`children` の展開、`allowedRoles`/`allowedPermissions` の評価、または `badge`/`external` 属性の描画を自動的には**行いません**。`DashboardLayout` に渡す前にユーザーのロールや権限で `navData` を事前フィルタリングするか、展開可能なネストされたグループが必要な場合は `renderNavItem` と `useNavActive(pathname).isNestedActive` を用いてカスタムの `Sidenav` を構築してください。

### 動作 {#behaviour}

- **ナビゲーション種別** — `initialConfig.navigationMenuType` により `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。`sidenav` と `combo` は `Sidenav` + `MobileSidenav` を描画し、`topnav` と `combo` は `Topnav` バーを描画します。
- **サイドナビのバリアント** — `initialConfig.sidenavVariant` には `'default'`、`'mini'`、または `'stacked'` を指定でき、幅は `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）から取得されます。`v0.4.46` では、`'stacked'` はドロワーの幅のみを調整します（2 カラムのセカンダリレールは描画しません）。
- **レスポンシブ** — `layoutQuery` 以上の幅ではデスクトップ版の `Sidenav` が表示され、メインコンテンツはドロワーの幅だけオフセットされます。それ未満の幅では、サイドバーは自動挿入されたヘッダーのメニューボタンで開閉する `MobileSidenav` ドロワーになります。`MobileSidenav` は `useTheme()` を通じてブレークポイントを解決し（カスタムテーマでもデフォルトの MUI テーマでも動作します）、ビューポートが `layoutQuery` 以上に広がった場合や `prefers-reduced-motion` が有効な場合には `transitionDuration: 0` で閉じ（モーダルのフォーカストラップとボディのスクロールロックを即座に解除します）、モバイルでのルート変更時には通常どおり閉じます。
- **折りたたみ状態の永続化** — 折りたたみの切り替えは `persistKey` の下で設定ストアに永続化されます（マウント時に復元されます）。`persistKey` がない場合、折りたたみ状態はメモリ内のみに保持されます。
- **アクセシビリティ** — `#main-content` への `SkipLink`、`role="main"` ランドマーク、およびヘッダー／ナビゲーション用の ARIA ラベルを描画します。

### `DashboardContent` {#dashboardcontent}

ダッシュボードの `<main>` 内に描画されるコンテンツ向けの任意のパディング付きラッパーです（`slotProps.main` を渡さない場合に便利です）。

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### レイアウト密度 {#layout-density}

密度（Density）はレイアウトのプロパティではなく、Prism の設定ストア上の設定値です。`useSettingsStore` を使用して読み書きします。

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` は `'compact' | 'standard' | 'comfortable'` です。テーブル、リスト、フォームはテーマのスペーシングトークンを通じてこの設定に応答します。

## 認証レイアウト {#auth-layouts}

認証シェルは 3 種類あります。`AuthSplitLayout` と `AuthSimpleLayout` はヘルプリンク付きヘッダー（`showHelp`、`helpUrl`、`helpText`、`settingsButton`）を共有しますが、`AuthCenteredLayout` は任意のコーナーロゴと中央配置のカードのみを描画します。いずれも `LayoutProvider` を必要としません。

### `<AuthCenteredLayout>` {#authcenteredlayout}

控えめなグラデーション背景の上にカードを中央配置したフォームです。サインイン／サインアップ／リセット／認証画面のデフォルトです。

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

コンパニオン: `AuthCenteredContent` — 独自の中央配置シェルを構成するためのスタンドアロンのカードラッパー（`children`、`maxWidth = 420`、`sx`）です。

### `<AuthSplitLayout>` {#authsplitlayout}

分割画面レイアウトです。左側にブランドイラスト用のペイン（`md` 未満では非表示）、右側にフォームを配置します。ヘッダーには組み込みのヘルプリンクが含まれます。

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

イラストペインは `md` ブレークポイント未満では非表示になり、フォームが全幅を使用するようになります。コンパニオンである `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）および `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使うと、カスタムの分割レイアウトを組み立てることができます。

### `<AuthSimpleLayout>` {#authsimplelayout}

ヘルプリンク付きヘッダーのみを備えた最小限のシェルです。エラーページ（404 / 500）、メンテナンスページ、またはコンパクトな認証フォームに適しています。

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

`compact` を有効にするとコンテンツは `448px` のカラム内に中央配置され、無効な場合は `<Container maxWidth={maxWidth}>` を埋めるように表示されます。コンパニオン: コンパクトラッパー単体として使用できる `SimpleCompactContent`（`children` / `sx`）です。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は内部で `LayoutProvider` をマウントします。プリミティブからカスタムのダッシュボード風シェルを構築し、レイアウト設定やナビゲーション状態へアクセスする必要がある場合にのみ、これを直接使用してください。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` は `navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth`、および `compactLayout` を保持します。

### フック {#hooks}

| フック | 戻り値 |
| ---- | ------- |
| `useLayoutContext()` | コンテキスト全体: `config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。`LayoutProvider` の外部で呼び出すとエラーをスローします。 |
| `useLayoutConfig()` | 現在の `LayoutConfig` のみ。 |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` の場合に `true`。 |
| `useTopnavVisible()` | `'topnav'` / `'combo'` の場合に `true`。 |
| `useNavActive(pathname)` | 指定されたパス名に対する `{ isItemActive, isNestedActive }`（ルーターから `useLocation().pathname` を渡してください）。 |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## コアプリミティブ（カスタムシェル） {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

組み込みのシェルがいずれも適さない場合は、コアプリミティブを組み合わせて独自のシェルを構築できます。`<CoreLayout>` というコンポーネントは存在せず、`LayoutSection` がルートコンテナ、`HeaderSection` がスロットベースのヘッダー、`MainSection` がパディング付きの `<main>` となります。

```tsx
import {
  LayoutSection,
  MainSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| プロパティ | 型 | 備考 |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 上部にレンダリングされます |
| `sidebarSection` | `ReactNode` | 指定されている場合、flex のサイドバー + メイン行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウトの CSS 変数を上書きします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` flex カラムです）。

### `HeaderSection` {#headersection}

スクロール時のブラー／エレベーション効果を備えた、スティッキーでスロットベースの `AppBar` です。ダッシュボードレイアウトおよび Split / Simple 認証レイアウトの内部で使用されており、単体でも利用できます。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` + `toolbar` | — | 各スロット、コンテナ、またはツールバーのスタイルを指定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロールブラーの背景レイヤーを無効にします |
| `disableElevation` | `boolean` | `false` | スクロール時のシャドウを無効にします |
| `containerized` | `boolean` | `false` | ツールバーを最大幅の `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` が有効な場合のコンテナ幅 |
| `sx` | `SxProps<Theme>` | — | — |

関連コンポーネントの `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーなしのシンプルなツールバーです。

### `UserMenu` {#usermenu}

アバターをトリガーとするアカウントドロップダウンで、ヘッダーの `rightArea` 向けに設計されています。

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必須） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

各 `UserMenuItem` は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` の形式です。

## 1つのアプリ内でのレイアウトの組み合わせ {#mixing-layouts-in-one-app}

レイアウトは単なるルート要素のラッパーであり、残りは react-router 7 が処理します。`@omnitron-dev/prism/auth`（または `@omnitron-dev/prism/blocks`）の `AuthGuard` と `GuestGuard` を使用する場合は、ご自身の `useAuth` フックを渡してください。代わりに `@omnitron-dev/netron-react/auth` からコンテキスト接続済みのガードをインポートする場合は、`<AuthProvider>` から `useAuth` が自動的に読み取られます。

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

（`ConsoleShell` はこのページの冒頭で示した `DashboardLayout` ラッパーであり、一致した子ルートに対して `<Outlet />` をレンダリングします。）

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — レイアウト内に配置されることが多い複合コンポーネント
- [コンポーネントカタログ](./components.md) — カスタムレイアウトで使用されるコンポーネント
- [テーマ](./theme.md) — 密度／スペーシングトークン
