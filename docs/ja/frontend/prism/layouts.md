---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3つの認証レイアウト、およびコアレイアウトプリミティブ。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "86c094e39a148a6f"
---

# レイアウト {#layouts}

レイアウトはページシェルコンポーネントであり、クローム（サイドバー、ヘッダー、フッター）を管理し、ルートコンテンツ（通常は react-router の `<Outlet />`）をスロットに配置します。

すべてが**単一**のサブパス `@omnitron-dev/prism/layouts` 配下に配置されています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` のようなディープインポートは**ありません** — パッケージの `exports` マップでは `./layouts` のみが宣言されているため、ディープインポートは解決されません。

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
| `DashboardLayout` | フルアプリシェル — sidenav / topnav / combo + ヘッダー + コンテンツ |
| `DashboardContent` | ダッシュボードの `<main>` 内で使用するパディング付きコンテンツラッパー |
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共有エッジコントロールを持つネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイル用サイドバー（`DashboardLayout` によりレンダリングされます） |
| `AuthCenteredLayout` | カード中央配置の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 画面分割型の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小構成の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル向けの構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 用アバタートリガー付きアカウントドロップダウン |
| `LayoutGlobalStyles` | グローバルレイアウト CSS 変数ヘルパー（`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`） |

（`Topnav` は `'topnav'` および `'combo'` モード時に `DashboardLayout` によってレンダリングされる内部コンポーネントであり、`@omnitron-dev/prism/layouts` からはエクスポートされません。）

単一の `<AuthLayout>` コンポーネントは**存在せず**（`AuthLayoutProps` / `AuthLayoutVariant` という_型_のみが存在します）、`<CoreLayout>` も**存在しません** — 最小構成のシェルは `LayoutSection` + `HeaderSection` で構成するか、`AuthSimpleLayout` を使用します。

## <PanelLayout> を使ったセカンダリナビゲーション {#secondary-navigation-with-panellayout}

アプリケーションには 1 つの `DashboardLayout` を使用し、コーパスの目次、ドキュメントナビゲーション、グラフインデックス、管理ツールなどのためにその内側に `PanelLayout` を配置します。各パネルは独立して折りたたむことができます。パネルが折りたたまれたり、モバイルドロワーが開いたりしても、メインエディターはマウントされたままになります。同じコンポーネントとその状態を維持しながらコンパクトなナビゲーションを提供するには、パネルを関数としてレンダリングします。通常の React ノードは、折りたたまれた状態でもマウントされたまま非表示になります。モバイルドロワーは開閉の間もその本体を保持します。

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

`PanelLayout` はルーターを必要としません。`navigationKey` は、ホスト側で選択が変更された後にモバイルドロワーを閉じます。ルートベースのアプリケーションでは `useLocation().key` を渡すことができます。これによりデスクトップ側の設定がリセットされることはありません。アプリケーションのサイドバーと各種類のネストされたパネルには、それぞれ異なる `persistKey` 値を使用してください。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (必須) | セカンダリナビゲーションのコンテンツ |
| `title` | `string` | — (必須) | パネルヘッダーおよびモバイルドロワーのタイトル |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (必須) | アクセシビリティ用のコントロールラベル |
| `children` | `ReactNode` | — (必須) | メインワークスペースのコンテンツ |
| `defaultCollapsed` | `boolean` | `false` | デスクトップでの初期折りたたみ状態 |
| `persistKey` | `string` | — | オプションの設定ストア永続化キー |
| `navigationKey` | `string` | — | 変更時にモバイルドロワーを閉じます |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展開時およびコンパクトレールの幅（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | グラフなどの埋め込みサーフェス向けの上書き設定 |
| `layoutQuery` | `Breakpoint` | `'md'` | 常時表示レールとモバイルドロワーを切り替えるデスクトップブレークポイント |
| `offset` | `number` | `88` | スティッキー上部オフセット（px） |
| `sx` | `SxProps<Theme>` | — | 外側コンテナのスタイル |

`DocSidebar` は `compact`、完全なツールチップおよびアクセシビリティラベル、アクティブな遷移先の識別、およびオプションの項目 `shortLabel` 値をサポートしています。入力状態の保持が重要な場合は、補助検索コントロールをアンマウントするのではなく非表示にしてください。ダッシュボードとネストされたパネルは、`SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）およびテーマ対応の `Scrollbar` を共有します。スクロールバーのスタイリングは、Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。高精度ポインター（マウスなど）では、レイアウトを変更することなく、領域内のホバーまたはキーボードフォーカス時にスクロールバーのサムが表示されます。タッチ入力ではネイティブのコントロールが表示されたままになり、強制カラー（forced-colors）モードではネイティブの色とサイズが維持されます。

ストレージ障害時のフォールバックを含め、ネイティブの MUI コントロールと共有の Prism 設定ストアを使用します。モバイルブレークポイントを跨ぐとパネル本体が再マウントされる場合があるため、永続化が必要な下書きや検索状態は所有する機能側へリフトアップしてください。

`DashboardLayout.labels` は、ナビゲーションの開閉、折りたたみ/展開、メインランドマーク、およびスキップリンクをローカライズします。`slotProps.main.id` と `className` は、アプリケーションのフォーカス管理およびフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーターナビゲーション時に閉じ、折りたたまれた遷移先項目もアクセシブルな名前と `aria-current` 値を保持します。公開ウェブサイトとワークスペースでは、アプリケーション全体を制限されたマーケティング用コンテナ内に配置するのではなく、別々のシェルをレンダリングする必要があります。

## `<DashboardLayout>` {#dashboardlayout}

管理者およびオペレーター向けのコンソールシェルです。子要素を[`LayoutProvider`](#layoutprovider)でラップし、ヘッダーに加えてサイドナビ、トップナビ、またはその両方をレンダリングします（`initialConfig.navigationMenuType` によって制御され、デフォルトは `'sidenav'` です）。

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

ターミナル、エディター、インフラコンソールなどの用途では、`contentMode="workspace"` を設定してください。このシェルは `100dvh` を使用し、利用可能な高さの中にヘッダーとフッターを収め、メイン領域に `minHeight: 0` と非表示のオーバーフローを設定します。子要素には `minHeight: 0` および `minWidth: 0` を指定したフレックスサイジングを使用し、スクロールを担当するパネル側にスクロールを設定してください。同じシェル内で通常のページをスクロールさせるには、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードでは、他のアプリケーション向けに通常のページスクロールが維持されます。

### プロパティ {#props}

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（`<Outlet />` など） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、またはパネル側でスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（後述） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | デスクトップ版サイドナビおよびモバイルドロワーのヘッダー内に表示されるロゴ（上部ヘッダーバーにロゴを表示する場合は `headerSlots.leftArea` を渡してください） |
| `compactLogo` | `ReactNode` | — | 折りたたまれた状態／ミニナビゲーションレールに表示されるコンパクトロゴ |
| `labels` | `Partial<DashboardLabels>` | — | シェルのナビゲーションコントロール用ローカライズ済みアクセシビリティラベル |
| `footer` | `ReactNode` | — | メインカラムの下部にレンダリングされる要素 |
| `sidenavFooter` | `ReactNode` | — | サイドナビ内の下部に固定されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | デスクトップ版サイドナビが表示され、モバイルドロワー／メニューボタンが非表示になるブレークポイント（この値以上で切り替わります） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初期レイアウト設定（ナビタイプ、サイドナビバリアント、ナビカラーなど） |
| `persistKey` | `string` | — | 設定すると、サイドナビの折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキーを使用してください（例: `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送されます。`main` は `{ id, className, sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` という prop は**ありません**。ヘッダーは
`headerSlots` を通じて構成し、ロゴは `logo` 経由で渡し、ナビゲーションには `navData` を使用します。
`DashboardLayout` に渡す前に、ロールや権限による表示制御のために `navData` を事前にフィルタリングしてください（デフォルトの `Sidenav` / `Topnav` アイテムは `allowedRoles` や `allowedPermissions` を自動では評価しません。詳細は[`LayoutNavItem`](#layoutnavitem)を参照してください）。

:::note{title="モバイルメニューボタンは自動で追加されます"}
サイドナビが有効な場合、`DashboardLayout` は `layoutQuery` 未満の幅でヘッダーの `leftArea` にハンバーガー型の `<IconButton>` を挿入します（モバイルドロワーの開閉を切り替えます）。ご自身で追加する必要はありません — `headerSlots.leftArea` に渡した要素はその**後ろ**にレンダリングされます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**のリストで構成され、各セクションには任意のサブヘッダーとアイテムのリストが含まれます。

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

サイドバーおよびトップナビゲーションは、現在のパス名に対応するセクションをハイライトします。Prism 0.4.15 以降では、内部リンクにフィルターやフラグメントが含まれていても、そのセクションをアクティブとしてマークできます。たとえば、`/projects/reports/apps?stack=dev` へのリンクは、`/projects/reports/apps/dev/api` 上でもハイライトされたままになります。

- **完全一致（Exact match）**: クエリ、フラグメント、および末尾のスラッシュを除いた後のパスセグメントを比較します。
- **`deepMatch`**: デフォルトでは子パスにも一致します。ワークスペースの概要ページなどで子セクションを開いたときにハイライトを移動させたい場合は、`deepMatch: false` を使用してください。
- **`selectionPrefix`**: 代替 URL 用のリテラルプレフィックスを追加します。`/communities` のエントリに `selectionPrefix: '/c/'` を指定すると、`/c/opensource` 上でもアクティブ状態が維持されます。末尾のスラッシュにより、このプレフィックスは `/calendar` と区別されます。
- **`current`**（`'page' | 'location' | false`）: ルーターによって解決された選択状態で組み込みのパスマッチングを上書きし、`Sidenav`、`MobileSidenav`、および `Topnav` 全体で一貫して（かつ `aria-current` を設定して）動作させることができます。
- **`LayoutNavSection.collapsible: true`**: `Sidenav` および `MobileSidenav` において、`subheader` を宣言している非アクティブな複数アイテムのセクションを折りたたみます（開閉状態は `LayoutContext` で共有されます）。アクティブなセクション、単一アイテムのセクション、およびアイコンのみのコンパクトレールは展開されたままになります。

`v0.4.47` において、`children`、`allowedRoles`、`allowedPermissions`、`badge`、および `external` は `LayoutNavItem` 上の型レベルのメタデータフィールドです。組み込みの `Sidenav`、`MobileSidenav`、および `Topnav` のアイテムレンダラーはフラットなアイテムをレンダリングするため、`children` の展開、`allowedRoles`/`allowedPermissions` の評価、または `badge`/`external` 属性のレンダリングを自動では**行いません**。`DashboardLayout` に渡す前にユーザーのロール／権限で `navData` を事前にフィルタリングするか、ネストされた展開可能なグループが必要な場合は `renderNavItem` と `useNavActive(pathname).isNestedActive` を使用してカスタムの `Sidenav` を構築してください。

### 動作仕様 {#behaviour}

- **ナビゲーションタイプ** — `initialConfig.navigationMenuType` により `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。`sidenav` と `combo` は `Sidenav` + `MobileSidenav` をレンダリングし、`topnav` と `combo` は `Topnav` バーをレンダリングします。
- **サイドナビのバリアント** — `initialConfig.sidenavVariant` には `'default'`、`'mini'`、または `'stacked'` を指定でき、幅は `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）から取得されます。`v0.4.47` では、`'stacked'` はドロワーの幅のみを調整します（2 カラムのセカンダリレールはレンダリングしません）。
- **レスポンシブ** — `layoutQuery` 以上ではデスクトップ版 `Sidenav` が表示され、メインコンテンツはドロワーの幅分だけオフセットされます。それ未満の幅では、サイドバーは挿入されたヘッダーのメニューボタンで切り替える `MobileSidenav` ドロワーになります。`MobileSidenav` は `useTheme()` を通じてブレークポイントを解決するため（カスタムテーマまたはデフォルトの MUI テーマのどちらでも動作します）、ビューポートが `layoutQuery` まで広がった場合や `prefers-reduced-motion` が有効な場合は `transitionDuration: 0` で閉じ（モーダルのフォーカストラップとボディのスクロールロックを即座に解除します）、モバイルでのルート変更時には通常どおり閉じます。
- **折りたたみ状態の永続化** — 折りたたみを切り替えると、設定ストアの `persistKey` 配下に保存されます（マウント時に復元されます）。`persistKey` を指定しない場合、折りたたみ状態はメモリ内のみに保持されます。
- **アクセシビリティ** — `#main-content` への `SkipLink`、`role="main"` ランドマーク、およびヘッダー／ナビゲーション用の ARIA ラベルをレンダリングします。

### `DashboardContent` {#dashboardcontent}

ダッシュボードの `<main>` 内にレンダリングされるコンテンツ用のオプションのパディング付きラッパーです（`slotProps.main` を渡さない場合に便利です）。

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

密度はレイアウトの prop ではなく、Prism の設定ストア上の設定値です — `useSettingsStore` を使用して読み書きします。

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

`ComponentDensity` は `'compact' | 'standard' | 'comfortable'` です。テーブル、リスト、およびフォームはテーマのスペーシングトークンを通じてこの値に応答します。

## 認証レイアウト {#auth-layouts}

認証シェルは 3 種類あります。`AuthSplitLayout` と `AuthSimpleLayout` はヘルプリンク付きヘッダー（`showHelp`、`helpUrl`、`helpText`、`settingsButton`）を共有しますが、`AuthCenteredLayout` は任意のコーナーロゴと中央配置されたカードのみをレンダリングします。いずれも `LayoutProvider` は不要です。

### `<AuthCenteredLayout>` {#authcenteredlayout}

ほのかなグラデーション背景上にカードを中央配置したフォームです — サインイン／サインアップ／リセット／確認画面のデフォルトとして使用されます。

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

コンパニオンコンポーネント: `AuthCenteredContent` — 独自の中央配置シェルを構成するためのスタンドアロンカードラッパー（`children`、`maxWidth = 420`、`sx`）です。

### `<AuthSplitLayout>` {#authsplitlayout}

分割画面レイアウトです。左側にブランドイラストペイン（`md` 未満では非表示）、右側にフォームを配置します。ヘッダーには組み込みのヘルプリンクが含まれます。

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

イラストペインは `md` ブレークポイント未満では非表示になり、フォームが全幅を占めます。コンパニオンコンポーネントの `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）および `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使用すると、カスタムの分割レイアウトを組み立てることができます。

### `<AuthSimpleLayout>` {#authsimplelayout}

ヘルプリンク付きヘッダーのみを備えた最小構成のシェルです — エラーページ（404 / 500）、メンテナンスページ、またはコンパクトな認証フォーム向けです。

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

`compact` を指定すると、コンテンツは `448px` のカラム内に中央配置されます。それ以外の場合は `<Container maxWidth={maxWidth}>` 内に展開されます。コンパニオンコンポーネント: コンパクトラッパー単体用の `SimpleCompactContent`（`children` / `sx`）があります。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は内部で `LayoutProvider` を自動的にマウントします。プリミティブからカスタムのダッシュボード風シェルを構築し、レイアウト設定とナビゲーション状態にアクセスする必要がある場合のみ、これを直接使用してください。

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

`LayoutConfig` には、`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth`、および `compactLayout` が含まれます。

### フック {#hooks}

| フック | 戻り値 |
| ---- | ------- |
| `useLayoutContext()` | 完全なコンテキスト（`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`）。`LayoutProvider` の外部で呼び出すとエラーをスローします。 |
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

組み込み済みのシェルがいずれも適さない場合は、コアプリミティブを組み合わせて独自のシェルを構成できます。`<CoreLayout>` は存在せず、`LayoutSection` がルートコンテナ（`children` 用にすでに `<Box component="main">` をレンダリングします）となり、`HeaderSection` がスロットベースのヘッダーとなります。`MainSection` もパディング付きの `<Box component="main">` をレンダリングするため、`<LayoutSection>` の内側に `<MainSection>` をネストするのではなく（`<main>` ランドマークがネストされてしまうため）、`LayoutSection` の外側で代替のスタンドアロン `<main>` ランドマークとして使用してください。

```tsx
import {
  LayoutSection,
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
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| プロパティ | 型 | 備考 |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 上部にレンダリングされます |
| `sidebarSection` | `ReactNode` | 指定された場合、flex のサイドバー＋メイン行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウト用 CSS 変数を上書きします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` flex カラム）。

### `HeaderSection` {#headersection}

スクロール時のブラー／エレベーション効果を備えた、スティッキーでスロットベースの `AppBar` です。ダッシュボードレイアウトおよびスプリット／シンプル認証レイアウトの内部で使用されており、単体でも利用できます。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` + `toolbar` | — | 各スロット、コンテナ、またはツールバーのスタイルを指定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロールブラー背景レイヤーを無効にします |
| `disableElevation` | `boolean` | `false` | スクロールのシャドウを無効にします |
| `containerized` | `boolean` | `false` | ツールバーを最大幅の `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` 有効時のコンテナ幅です |
| `sx` | `SxProps<Theme>` | — | — |

対になる `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーのない素のツールバーです。

### `UserMenu` {#usermenu}

ヘッダーの `rightArea` 向けに設計された、アバターをトリガーとするアカウントドロップダウンです。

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

各 `UserMenuItem` の型は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` です。

## 1 つのアプリでのレイアウトの混在 {#mixing-layouts-in-one-app}

レイアウトは単なるルート要素のラッパーであり、残りは react-router 7 が処理します。`@omnitron-dev/prism/auth`（または `@omnitron-dev/prism/blocks`）から `AuthGuard` と `GuestGuard` を使用する場合は、ご自身の `useAuth` フックを渡してください。代わりに `@omnitron-dev/netron-react/auth` からコンテキスト連携済みのガードをインポートする場合は、`useAuth` は `<AuthProvider>` から自動的に読み取られます。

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

（`ConsoleShell` はこのページの先頭で示した `DashboardLayout` ラッパーであり、一致した子ルートに対して `<Outlet />` をレンダリングします。）

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — レイアウトの内部に配置されることが多い複合コンポーネント
- [コンポーネントカタログ](./components.md) — カスタムレイアウトで使用されるコンポーネント
- [テーマ](./theme.md) — 密度／スペーシングトークン
