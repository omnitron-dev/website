---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3種類の認証レイアウト、およびコアレイアウトプリミティブについて説明します。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# レイアウト {#layouts}

レイアウトはページシェルコンポーネントであり、外枠（サイドバー、ヘッダー、フッター）を管理し、ルートコンテンツ（通常は react-router の `<Outlet />`）を差し込む役割を持ちます。

すべては**単一の**サブパス `@omnitron-dev/prism/layouts` 配下にまとめられています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` といった深いインポートパスは**存在しません**。パッケージの `exports` マップでは `./layouts` のみが宣言されているため、深いインポートは解決されません。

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
| `DashboardLayout` | 完全なアプリケーションシェル（サイドナビ / トップナビ / コンボ + ヘッダー + コンテンツ） |
| `DashboardContent` | ダッシュボードの `<main>` 内で使用するパディング付きコンテンツラッパー |
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共有エッジコントロールを備えたネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイル用サイドバー（`DashboardLayout` によってレンダリングされます） |
| `AuthCenteredLayout` | カード中央配置型の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 画面分割型の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小構成の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル向けの構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 用アバタートリガー付きアカウントドロップダウン |

単一の `<AuthLayout>` コンポーネントは**存在せず**（あるのは `AuthLayoutProps` / `AuthLayoutVariant` の*型*のみです）、`<CoreLayout>` も**存在しません**。最小構成のシェルは `LayoutSection` + `HeaderSection` で組み立てるか、`AuthSimpleLayout` を使用してください。

## `<PanelLayout>` によるセカンダリナビゲーション {#secondary-navigation-with-panellayout}

アプリケーション全体には 1 つの `DashboardLayout` を使用し、コーパスの目次、ドキュメントナビゲーション、グラフインデックス、または管理ツール向けにはその内側に `PanelLayout` を配置してください。各パネルは独立して折りたたむことができます。パネルを折りたたんだりモバイルドロワーを開いたりしても、メインエディタはマウントされたまま維持されます。同じコンポーネントとその状態を保持したままコンパクトナビゲーションを提供したい場合は、パネルを関数としてレンダリングしてください。通常の React ノードは、折りたたまれた状態でもマウントされたまま非表示になります。モバイルドロワーは開閉の間もその本体を維持します。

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

`PanelLayout` はルーターを必要としません。`navigationKey` はホスト側で選択が変更された後にモバイルドロワーを閉じます。ルートベースのアプリケーションでは `useLocation().key` を渡すことができます。デスクトップ側の設定はリセットされません。アプリケーションのサイドバーと各種類のネストされたパネルには、それぞれ異なる `persistKey` 値を使用してください。デフォルトのデスクトップブレークポイントは `md`、展開時の幅は 264 px、スティッキーオフセットは 88 px です。コンパクトレールの幅は 64 px です。高さはどちらのモードでも同一で、デフォルトは `calc(100dvh - (offset + 24px))` です。グラフなどの埋め込みサーフェス向けには `height` を上書きし、必要に応じて `collapsedWidth`、`layoutQuery`、`width`、`offset`、`sx` を調整してください。`DocSidebar` は `compact`、完全なツールチップ/アクセシビリティラベル、アクティブな遷移先の識別、およびオプションの項目ごとの `shortLabel` 値をサポートしています。入力状態を維持することが重要な場合は、補助的な検索コントロールをアンマウントするのではなく非表示にしてください。ダッシュボードとネストされたパネルは `SidebarToggle` とテーマ設定された `Scrollbar` を共有しており、スクロールバーのスタイリングは Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。精密ポインター環境では、領域内のホバーまたはキーボードフォーカス時にレイアウトを変更することなくつまみ（thumb）が表示されます。タッチ入力ではネイティブコントロールが表示されたままとなり、forced-colors モードではネイティブの色と寸法が維持されます。

このコンポーネントはネイティブの MUI コントロールと共有の Prism 設定ストア（ストレージ障害時のフォールバックを含む）を使用します。モバイルブレークポイントをまたぐ際にパネル本体が再マウントされる場合があるため、永続化が必要な下書きや検索状態は所有元の機能側へリフトアップしてください。

`DashboardLayout.labels` はナビゲーションの開閉、折りたたみ/展開、メインランドマーク、スキップリンクをローカライズします。`slotProps.main.id` と `className` はアプリケーションのフォーカス管理やフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーター遷移時に閉じ、折りたたまれた遷移先でもアクセシブルな名前と `aria-current` 値が保持されます。公開ウェブサイトとワークスペースでは、アプリケーション全体を境界付きのマーケティング用コンテナ内に配置するのではなく、別々のシェルをレンダリングしてください。

## `<DashboardLayout>` {#dashboardlayout}

管理者 / オペレーターコンソール用のシェルです。子要素を [`LayoutProvider`](#layoutprovider) でラップし、`initialConfig.navigationMenuType`（デフォルトは `'sidenav'`）に応じてヘッダーに加えてサイドナビ、トップナビ、またはその両方をレンダリングします。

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

ターミナル、エディタ、インフラストラクチャコンソールでは `contentMode="workspace"` を設定してください。このシェルは `100dvh` を使用し、利用可能な高さの中にヘッダーとフッターを収め、メイン領域には `minHeight: 0` と非表示のオーバーフロー（hidden overflow）を設定します。子要素では `minHeight: 0` および `minWidth: 0` を伴う flex サイジングを使用し、スクロールはそれを所有するパネル側に配置してください。同じシェル内で通常のページをスクロールするには、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードは、他のアプリケーション向けに通常のページスクロールを維持します。

### プロパティ {#props}

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（`<Outlet />` など） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、または各パネルがスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（下記参照） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | サイドナビ（およびモバイルヘッダーの左スロット）に表示されるロゴ |
| `footer` | `ReactNode` | — | メインカラムの下部にレンダリングされるコンテンツ |
| `sidenavFooter` | `ReactNode` | — | サイドナビ内部に固定されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | デスクトップ用サイドナビが表示され、モバイル用ドロワー/メニューボタンが非表示になるブレークポイント |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初期レイアウト設定（ナビゲーション種別、サイドナビバリアント、ナビゲーションカラーなど） |
| `persistKey` | `string` | — | 指定すると、サイドナビの折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキー（例: `'main'`、`'admin'`）を使用してください |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送され、`main` は `{ sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` といったプロパティは**ありません**。ヘッダーは `headerSlots` で構成し、ロゴは `logo` で渡し、ナビゲーションには `navData` を使用します。また、ナビゲーション項目の表示制御は項目ごとに `allowedRoles` / `allowedPermissions` で指定します（[`LayoutNavItem`](#layoutnavitem) を参照してください）。

:::note{title="モバイルメニューボタンは自動的に追加されます"}
サイドナビが有効な場合、`DashboardLayout` は `layoutQuery` 未満の幅でヘッダーの `leftArea` にハンバーガー `<IconButton>` を自動的に挿入します（モバイルドロワーを切り替えます）。ご自身で追加する必要はありません。`headerSlots.leftArea` に渡した要素はその**後ろ**にレンダリングされます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**のリストであり、各セクションにはオプションのサブヘッダーと項目のリストが含まれます。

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

サイドバーとトップナビゲーションは、現在のパス名に対応するセクションをハイライト表示します。Prism 0.4.15 以降では、内部リンクにフィルターやフラグメントが含まれていてもそのセクションをアクティブとしてマークできます。たとえば、`/projects/reports/apps?stack=dev` へのリンクは、`/projects/reports/apps/dev/api` 上でもハイライトされたままになります。

- **完全一致（Exact match）** は、クエリ、フラグメント、および末尾のスラッシュを除去した後のパスセグメントを比較します。
- **`deepMatch`** は、デフォルトで子パスにも一致します。子セクションを開いたときにハイライトをそちらへ移動させたい場合は、ワークスペースの概要項目で `deepMatch: false` を使用してください。
- **`selectionPrefix`** は、別 URL 向けのリテラルプレフィックスを追加します。`/communities` のエントリに `selectionPrefix: '/c/'` を指定すると、`/c/opensource` 上でもアクティブ状態が維持されます。末尾のスラッシュによって、このプレフィックスが `/calendar` と区別されます。

`children` を持つ項目はインラインで展開可能なグループとしてレンダリングされ、いずれかの子孫がアクティブな間は親項目もハイライトされたままになります。

### 動作 {#behaviour}

- **ナビゲーション種別** — `initialConfig.navigationMenuType` により `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。sidenav および combo では `Sidenav` + `MobileSidenav` がレンダリングされ、topnav および combo では `Topnav` バーがレンダリングされます。
- **サイドナビのバリアント** — `initialConfig.sidenavVariant` は `'default'`、`'mini'`、または `'stacked'` を指定でき、幅は `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）から取得されます。
- **レスポンシブ** — `layoutQuery` 以上ではデスクトップ用 `Sidenav` が表示され、メインコンテンツはドロワーの幅分オフセットされます。それ未満ではサイドバーが `MobileSidenav` ドロワーになり、自動挿入されたヘッダーのメニューボタンで切り替えます。
- **折りたたみ状態の永続化** — 折りたたみを切り替えると、その状態が `persistKey` の下で設定ストアに永続化されます（マウント時に復元されます）。`persistKey` を指定しない場合、折りたたみ状態はメモリ内のみに保持されます。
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

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### レイアウト密度 {#layout-density}

密度（density）はレイアウトのプロパティではなく Prism の設定ストア上の設定項目であり、`useSettingsStore` を使って読み書きします。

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

`ComponentDensity` は `'compact' | 'standard' | 'comfortable'` です。テーブル、リスト、フォームはテーマのスペーシングトークンを介してこの設定に応答します。

## 認証レイアウト {#auth-layouts}

認証シェルは 3 種類あります。ヘルプリンク付きヘッダーのパターンは共通していますが、フォームのフレーミング方法が異なります。いずれも `LayoutProvider` を必要としません。

### `<AuthCenteredLayout>` {#authcenteredlayout}

ほのかなグラデーション上にカードを中央配置するフォームであり、サインイン / サインアップ / パスワードリセット / 認証確認のデフォルトです。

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

コンパニオンコンポーネントとして `AuthCenteredContent` があり、独自の中央配置シェルを構成するためのスタンドアロンカードラッパー（`children`、`maxWidth = 420`、`sx`）として利用できます。

### `<AuthSplitLayout>` {#authsplitlayout}

画面分割レイアウトです。左側にブランドイラストペイン（`md` 未満では非表示）、右側にフォームを配置します。ヘッダーに組み込みのヘルプリンクが含まれます。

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

`md` ブレークポイント未満ではイラストペインが非表示になり、フォームが全幅に表示されます。コンパニオンの `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）および `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使うことで、カスタムの分割レイアウトを組み立てられます。

### `<AuthSimpleLayout>` {#authsimplelayout}

ヘルプリンク付きヘッダーのみを備えた最小構成のシェルであり、エラーページ（404 / 500）、メンテナンスページ、またはコンパクトな認証フォーム向けです。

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

`compact` を指定するとコンテンツは `448px` 幅のカラムに中央配置され、指定しない場合は `<Container maxWidth={maxWidth}>` いっぱいに広がります。コンパクトラッパー単体向けのコンパニオンコンポーネントとして `SimpleCompactContent`（`children` / `sx`）が用意されています。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は `LayoutProvider` を自動でマウントします。プリミティブから
カスタムのダッシュボード風シェルを構築し、レイアウト設定やナビゲーション状態に
アクセスする必要がある場合にのみ直接使用してください。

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

`LayoutConfig` には次の項目が保持されます：`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、
`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、
`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、
`drawerOpen`、`drawerWidth`、`compactLayout`。

### フック {#hooks}

| フック | 戻り値 |
| ---- | ------- |
| `useLayoutContext()` | 完全なコンテキスト：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。`LayoutProvider` の外で呼び出すとエラーを送出します。 |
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

組み込みのシェルがいずれも要件に合わない場合は、コアプリミティブから独自のシェルを
構成します。`<CoreLayout>` というコンポーネントはなく、`LayoutSection` がルート
コンテナ、`HeaderSection` がスロット付きヘッダー、`MainSection` がパディング付きの
`<main>` となります。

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
| `sidebarSection` | `ReactNode` | 指定された場合、サイドバーとメインのフレックス行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウトの CSS 変数を上書きします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` フレックスカラム）。

### `HeaderSection` {#headersection}

スクロール時のぼかし・エレベーション効果を備えた、スティッキーでスロットベースの `AppBar` です。
ダッシュボードおよびスプリット/シンプル認証レイアウトで内部的に使用されており、単体でも
利用できます。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` | — | 各スロットのスタイルを設定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロール時のぼかし背景レイヤーを無効にします |
| `disableElevation` | `boolean` | `false` | スクロール時のシャドウを無効にします |
| `containerized` | `boolean` | `false` | ツールバーを最大幅付きの `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` が有効な場合のコンテナ幅 |
| `sx` | `SxProps<Theme>` | — | — |

関連コンポーネントの `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーなしの
シンプルなツールバーです。

### `UserMenu` {#usermenu}

ヘッダーの `rightArea` 向けに設計された、アバタートリガーのアカウントドロップダウンです。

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

各 `UserMenuItem` は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` の形式です。

## 1つのアプリでレイアウトを組み合わせる {#mixing-layouts-in-one-app}

レイアウトは単なるルート要素のラッパーであり、残りは react-router 7 が処理します：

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

（`ConsoleShell` はこのページの先頭で示した `DashboardLayout` ラッパーであり、
一致した子ルートに対して `<Outlet />` をレンダリングします。）

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — レイアウト内でよく使用される複合コンポーネント
- [コンポーネントカタログ](./components.md) — カスタムレイアウトで使用されるコンポーネント
- [テーマ](./theme.md) — 密度 / スペーシングトークン
