---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3種類の認証レイアウト、およびコアレイアウトプリミティブについて説明します。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# レイアウト {#layouts}

レイアウトはページシェルのコンポーネントであり、クローム（サイドバー、ヘッダー、フッター）を管理し、ルートコンテンツ（通常は react-router の `<Outlet />`）を配置します。

すべては**単一の**サブパス `@omnitron-dev/prism/layouts` 配下に配置されています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` のような深いインポートは**存在しません**。パッケージの `exports` マップでは `./layouts` のみが宣言されているため、深いインポートは解決されません。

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
| `DashboardLayout` | 完全なアプリシェル — サイドナビ / トップナビ / コンボ + ヘッダー + コンテンツ |
| `DashboardContent` | ダッシュボードの `<main>` 内で使用するパディング付きコンテンツラッパー |
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共有エッジコントロールを持つネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイル用サイドバー（`DashboardLayout` によりレンダリングされます） |
| `AuthCenteredLayout` | カード中央配置の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 画面分割型の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小限の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル向けの構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 向けアバタートリガー付きアカウントドロップダウン |

単一の `<AuthLayout>` コンポーネントは**存在せず**（`AuthLayoutProps` / `AuthLayoutVariant` という*型*のみが存在します）、`<CoreLayout>` も**存在しません**。最小限のシェルは `LayoutSection` + `HeaderSection` を組み合わせて構成するか、`AuthSimpleLayout` を利用します。

## `<PanelLayout>` によるセカンダリナビゲーション {#secondary-navigation-with-panellayout}

アプリケーション全体で 1 つの `DashboardLayout` を使用し、コーパスの目次、ドキュメントナビゲーション、グラフインデックス、管理ツールなどのためにその内部に `PanelLayout` を配置します。各パネルは独立して折りたたむことができます。パネルが折りたたまれたり、モバイルドロワーが開いたりしても、メインエディターはマウントされたままになります。パネルを関数としてレンダリングすると、同じコンポーネントとその状態を保持したままコンパクトなナビゲーションを提供できます。通常の React ノードは、折りたたみ時にもマウントされたまま非表示になります。モバイルドロワーは開閉の間も本体を保持します。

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

`PanelLayout` はルーターを必要としません。`navigationKey` はホストが選択を変更した後にモバイルドロワーを閉じます。ルートベースのアプリケーションでは `useLocation().key` を渡すことができます。デスクトップ側の設定はリセットされません。アプリケーションのサイドバーと各種類のネストされたパネルには、それぞれ異なる `persistKey` 値を使用してください。デフォルトのデスクトップブレークポイントは `md`、展開時の幅は 264 px、スティッキーオフセットは 88 px です。コンパクトレールの幅は 64 px です。高さはどちらのモードでも同一で、デフォルトは `calc(100dvh - (offset + 24px))` です。グラフなどの埋め込みサーフェスでは `height` を上書きし、必要に応じて `collapsedWidth`、`layoutQuery`、`width`、`offset`、`sx` も上書きしてください。`DocSidebar` は `compact`、完全なツールチップおよびアクセシビリティラベル、アクティブな遷移先 ID、およびオプションの項目 `shortLabel` 値をサポートしています。入力状態を保持することが重要な場合は、補助的な検索コントロールをアンマウントするのではなく非表示にしてください。ダッシュボードとネストされたパネルは `SidebarToggle` とテーマ対応の `Scrollbar` を共有しており、スクロールバーのスタイリングは Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。高精度ポインター（マウスなど）では、領域内でのホバーまたはキーボードフォーカス時にレイアウトを変更せずにサムが表示されます。タッチ入力ではネイティブコントロールが表示されたままになり、強制カラーモード（forced-colors mode）ではネイティブの色とサイズが維持されます。

これはネイティブの MUI コントロールと共有の Prism 設定ストア（ストレージ障害時のフォールバックを含む）を使用します。モバイルブレークポイントを跨ぐとパネル本体が再マウントされる場合があるため、永続的な下書きや検索状態は所有側の機能へリフトアップしてください。

`DashboardLayout.labels` はナビゲーションの開閉、折りたたみ・展開、メインランドマーク、およびスキップリンクをローカライズします。`slotProps.main.id` および `className` は、アプリケーションのフォーカス制御およびフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーターナビゲーション時に閉じ、折りたたまれた遷移先でもアクセシブルな名前と `aria-current` 値が保持されます。公開ウェブサイトとワークスペースでは、アプリケーション全体を境界付きのマーケティング用コンテナ内に配置するのではなく、別々のシェルをレンダリングしてください。

## `<DashboardLayout>` {#dashboardlayout}

管理 / オペレーターコンソール用のシェルです。子要素を [`LayoutProvider`](#layoutprovider) でラップし、ヘッダーに加えてサイドナビ、トップナビ、またはその両方をレンダリングします。どれを表示するかは `initialConfig.navigationMenuType`（デフォルトは `'sidenav'`）によって制御されます。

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

ターミナル、エディター、インフラストラクチャコンソールなどでは `contentMode="workspace"` を設定してください。このシェルは `100dvh` を使用し、利用可能な高さ内にヘッダーとフッターを収め、メイン領域には `minHeight: 0` と非表示のオーバーフローを設定します。子要素には `minHeight: 0` と `minWidth: 0` を伴うフレックスサイジングを使用し、スクロールは担当するパネル側に配置してください。同じシェル内で通常のページをスクロールさせるには、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードは、他のアプリケーション向けに通常のページスクロールを維持します。

### プロパティ {#props}

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（`<Outlet />` など） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、またはパネル側でスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（下記参照） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | サイドナビに表示されるロゴ（およびモバイルヘッダー左スロットのロゴ） |
| `compactLogo` | `ReactNode` | — | 折りたたみ時 / ミニナビゲーションレールに表示されるコンパクトロゴ |
| `labels` | `Partial<DashboardLabels>` | — | シェルのナビゲーションコントロール用のローカライズされたアクセシブルラベル |
| `footer` | `ReactNode` | — | メインカラムの最下部にレンダリングされます |
| `sidenavFooter` | `ReactNode` | — | サイドナビ内部に固定されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | デスクトップ用サイドナビが表示され、モバイルドロワー / メニューボタンが非表示になるブレークポイント |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初期レイアウト設定（ナビゲーション種別、サイドナビバリアント、ナビゲーションカラーなど） |
| `persistKey` | `string` | — | 設定すると、サイドナビの折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキーを使用してください（例: `'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送されます。`main` は `{ id, className, sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` といった Prop は**存在しません**。ヘッダーは `headerSlots` で構成し、ロゴは `logo` で渡し、ナビゲーションは `navData` を使用します。ナビゲーション項目の表示制御は、各項目ごとに `allowedRoles` / `allowedPermissions` で指定します（[`LayoutNavItem`](#layoutnavitem) を参照）。

:::note{title="モバイルメニューボタンは自動挿入されます"}
サイドナビが有効な場合、`DashboardLayout` は `layoutQuery` 未満の幅でヘッダーの `leftArea` にハンバーガー `<IconButton>` を自動挿入します（モバイルドロワーを切り替えます）。ご自身で追加する必要はありません。`headerSlots.leftArea` に渡した要素はすべてその**後ろ**にレンダリングされます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**のリストであり、各セクションには任意のサブヘッダーと項目のリストが含まれます。

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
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
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

サイドバーとトップナビゲーションは、現在のパス名に対応するセクションをハイライトします。Prism 0.4.15 以降では、内部リンクにフィルターやフラグメントを含めても、そのセクションをアクティブとしてマークできます。たとえば、`/projects/reports/apps?stack=dev` へのリンクは、`/projects/reports/apps/dev/api` でもハイライトされたままになります。

- **完全一致**では、クエリ、フラグメント、および末尾のスラッシュを除いたパスセグメントを比較します。
- **`deepMatch`** はデフォルトで子パスにも一致します。子セクションを開いたときにハイライトをそちらへ移動させたい場合は、ワークスペースの概要項目で `deepMatch: false` を使用してください。
- **`selectionPrefix`** は代替 URL 用のリテラルプレフィックスを追加します。`/communities` の項目で `selectionPrefix: '/c/'` を指定すると、`/c/opensource` でもアクティブ状態が維持されます。末尾のスラッシュによって、このプレフィックスは `/calendar` と区別されます。

`children` を持つ項目はインライン展開可能なグループとしてレンダリングされ、配下の子孫のいずれかがアクティブな間は親もハイライトされたままになります。

### 動作 {#behaviour}

- **ナビゲーション種別** — `initialConfig.navigationMenuType` により `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。`sidenav` と `combo` は `Sidenav` + `MobileSidenav` をレンダリングし、`topnav` と `combo` は `Topnav` バーをレンダリングします。
- **サイドナビのバリアント** — `initialConfig.sidenavVariant` には `'default'`、`'mini'`、または `'stacked'` を指定します。幅は `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）から取得されます。
- **レスポンシブ対応** — `layoutQuery` 以上ではデスクトップの `Sidenav` が表示され、メインコンテンツはドロワーの幅分オフセットされます。それ未満では、サイドバーはヘッダーに挿入されたメニューボタンで切り替える `MobileSidenav` ドロワーになります。`MobileSidenav` は `useTheme()` を通じてブレークポイントを解決するため（カスタムテーマとデフォルト MUI テーマのどちらでも動作します）、ビューポートが `layoutQuery` まで広がったときやルートが変更されたときに、開いているドロワーを即座に閉じます（`transitionDuration: 0` とし、モーダルのフォーカストラップとボディのスクロールロックを解除します）。
- **折りたたみ状態の永続化** — 折りたたみを切り替えると、その状態が `persistKey` の下で設定ストアに永続化され、マウント時に復元されます。`persistKey` が指定されていない場合、折りたたみ状態はメモリ内にのみ保持されます。
- **アクセシビリティ** — `#main-content` への `SkipLink`、`role="main"` ランドマーク、およびヘッダー / ナビゲーション用の ARIA ラベルをレンダリングします。

### `DashboardContent` {#dashboardcontent}

ダッシュボードの `<main>` 内にレンダリングされるコンテンツ向けの、オプションのパディング付きラッパーです（`slotProps.main` を渡さない場合に便利です）。

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### レイアウト密度 {#layout-density}

密度（density）はレイアウトの Prop ではなく Prism の設定ストア上の設定値であり、`useSettingsStore` を使って読み書きします。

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

認証シェルは3種類あります。ヘルプリンク付きヘッダーのパターンを共有していますが、フォームの枠組みの配置方法が異なります。いずれも `LayoutProvider` は不要です。

### `<AuthCenteredLayout>` {#authcenteredlayout}

控えめなグラデーション背景の上に配置されたカード中央揃えフォームです。サインイン / サインアップ / リセット / 確認画面のデフォルトとして使用されます。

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
| ---------- | -- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

コンパニオン: `AuthCenteredContent` — 独自の中央揃えシェルを構成するためのスタンドアロンのカードラッパー（`children`、`maxWidth = 420`、`sx`）です。

### `<AuthSplitLayout>` {#authsplitlayout}

分割画面レイアウトです。左側にブランドイラストペイン（`md` 未満では非表示）、右側にフォームを配置します。ヘッダーにヘルプリンクが組み込まれています。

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
| ---------- | -- | ---------- |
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

イラストペインは `md` ブレークポイント未満では非表示になり、フォームが全幅で表示されます。コンパニオンの `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）および `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使用すると、カスタムの分割レイアウトを組み立てることができます。

### `<AuthSimpleLayout>` {#authsimplelayout}

ヘルプリンク付きのヘッダーのみを備えた最小限のシェルです。エラーページ（404 / 500）、メンテナンスページ、またはコンパクトな認証フォーム向けです。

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
| ---------- | -- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

`compact` を指定するとコンテンツが `448px` のカラム内に中央揃えで配置され、それ以外の場合は `<Container maxWidth={maxWidth}>` 全体に表示されます。コンパニオン: コンパクトラッパー単体用の `SimpleCompactContent`（`children` / `sx`）です。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は内部で `LayoutProvider` をマウントします。プリミティブからカスタムのダッシュボード風シェルを構築し、レイアウト設定とナビゲーション状態へアクセスする必要がある場合のみ直接使用してください。

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| プロパティ | 型 | デフォルト |
| ---------- | -- | ---------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` は以下を保持します: `navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth`、`compactLayout`。

### フック {#hooks}

| フック | 戻り値 |
| ------ | ------ |
| `useLayoutContext()` | 完全なコンテキスト: `config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。`LayoutProvider` の外部で呼び出すとエラーをスローします。 |
| `useLayoutConfig()` | 現在の `LayoutConfig` のみ。 |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` の場合に `true`。 |
| `useTopnavVisible()` | `'topnav'` / `'combo'` の場合に `true`。 |
| `useNavActive(pathname)` | 指定されたパス名に対する `{ isItemActive, isNestedActive }`（ルーターから `useLocation().pathname` を渡します）。 |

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

組み込みのシェルがいずれも要件に合わない場合は、コアプリミティブから独自のシェルを構成します。`<CoreLayout>` は存在せず、`LayoutSection` がルートコンテナ、`HeaderSection` がスロット付きヘッダー、`MainSection` がパディング付きの `<main>` となります。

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
| ---------- | -- | ---- |
| `headerSection` | `ReactNode` | 上部にレンダリングされます |
| `sidebarSection` | `ReactNode` | 指定された場合、flex のサイドバー + メイン行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウトの CSS 変数を上書きします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` flex カラム）。

### `HeaderSection` {#headersection}

スクロール時のぼかし・エレベーション効果を備えた、スティッキーなスロットベースの `AppBar` です。ダッシュボードレイアウトおよび分割・シンプル認証レイアウトで内部的に使用されており、単体でも利用できます。

| プロパティ | 型 | デフォルト | 備考 |
| ---------- | -- | ---------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` | — | 各スロットをスタイル設定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロールぼかし背景レイヤーを無効化します |
| `disableElevation` | `boolean` | `false` | スクロールシャドウを無効化します |
| `containerized` | `boolean` | `false` | ツールバーを最大幅の `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` 有効時のコンテナ幅 |
| `sx` | `SxProps<Theme>` | — | — |

コンパニオンの `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーなしの素のツールバーです。

### `UserMenu` {#usermenu}

ヘッダーの `rightArea` 向けに設計された、アバタートリガー型のアカウントドロップダウンです。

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
| ---------- | -- | ---------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必須） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

各 `UserMenuItem` は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` の形式です。

## 1つのアプリ内でのレイアウトの併用 {#mixing-layouts-in-one-app}

レイアウトは単なるルート要素のラッパーであり、残りは react-router 7 が処理します:

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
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
- [テーマ](./theme.md) — 密度・スペーシングトークン
