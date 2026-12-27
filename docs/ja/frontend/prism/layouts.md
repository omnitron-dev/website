---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3種類の認証レイアウト、およびコアレイアウトプリミティブ。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# レイアウト {#layouts}

レイアウトはページシェルとなるコンポーネントです。外枠（サイドバー、ヘッダー、フッター）を管理し、ルートコンテンツ（通常は react-router の `<Outlet />`）を内部に差し込みます。

すべての機能は**単一の**サブパス `@omnitron-dev/prism/layouts` 配下に配置されています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` のような深いインポートパスは**存在しません**。パッケージの `exports` マップでは `./layouts` のみが宣言されているため、深いインポートは解決されません。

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
| `DashboardLayout` | アプリ全体を構成するシェル（sidenav / topnav / combo + ヘッダー + コンテンツ） |
| `DashboardContent` | ダッシュボードの `<main>` 内で使用する余白付きコンテンツラッパー |
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共通のエッジコントロールを備えたネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイル向けサイドバー（`DashboardLayout` によって描画されます） |
| `AuthCenteredLayout` | カード中央配置型の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 画面分割型の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小構成の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル構築用の構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 向けにアバターをトリガーとするアカウントドロップダウン |

単一の `<AuthLayout>` コンポーネントは**存在しません**（`AuthLayoutProps` / `AuthLayoutVariant` という*型*のみが存在します）。また、`<CoreLayout>` も**存在しません**。最小構成のシェルは `LayoutSection` + `HeaderSection` で組み立てるか、`AuthSimpleLayout` を利用します。

## `<PanelLayout>` を使った補助ナビゲーション {#secondary-navigation-with-panellayout}

アプリケーションでは `DashboardLayout` を1つ使用し、コーパスの目次、ドキュメントナビゲーション、グラフインデックス、管理ツールなどの用途には、その内部に `PanelLayout` を配置してください。各パネルは独立して折りたたむことができます。パネルを折りたたんだりモバイルドロワーを開いたりしても、メインエディタはマウントされたまま維持されます。パネルを関数として描画すると、同じコンポーネントとその状態を維持したままコンパクトなナビゲーションを提供できます。通常の React ノードを渡した場合は、折りたたまれるとマウントされたまま非表示になります。モバイルドロワーは開閉の間も中身を保持します。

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

`PanelLayout` はルーターを必要としません。`navigationKey` はホスト側が選択を変更した後にモバイルドロワーを閉じるためのもので、ルートベースのアプリケーションでは `useLocation().key` を渡せます。この値によってデスクトップ側の設定がリセットされることはありません。アプリケーションのサイドバーと各種類のネストされたパネルには、それぞれ異なる `persistKey` の値を使用してください。デフォルトのデスクトップブレークポイントは `md`、展開時の幅は 264 px、スティッキーオフセットは 88 px です。コンパクトレールの幅は 64 px です。高さはどちらのモードでも同一で、デフォルトは `calc(100dvh - (offset + 24px))` です。グラフなどの埋め込みサーフェスでは `height` を上書きし、必要に応じて `collapsedWidth`、`layoutQuery`、`width`、`offset`、`sx` も調整してください。`DocSidebar` は `compact`、ツールチップおよびアクセシビリティ用の完全なラベル、アクティブな遷移先の識別子、およびオプションの項目 `shortLabel` 値をサポートしています。入力状態の保持が重要な補助検索コントロールについては、アンマウントするのではなく非表示にしてください。ダッシュボードとネストされたパネルは `SidebarToggle` とテーマ設定された `Scrollbar` を共有しており、スクロールバーのスタイリングは Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。高精度ポインタ環境では、領域内でのホバーまたはキーボードフォーカス時にレイアウトを変更することなくつまみ（thumb）が表示されます。タッチ入力ではネイティブのコントロールが表示されたままとなり、強制カラーモード（forced-colors mode）ではネイティブの色と寸法が維持されます。

`PanelLayout` はネイティブの MUI コントロールと、ストレージ障害時のフォールバックを含む共通の Prism 設定ストアを使用します。モバイルのブレークポイントをまたぐとパネル本体が再マウントされる場合があるため、永続的な下書きや検索状態は所有元の機能側へリフトアップしてください。

`DashboardLayout.labels` は、ナビゲーションの開閉、折りたたみ / 展開、メインランドマーク、およびスキップリンクのラベルをローカライズします。`slotProps.main.id` と `className` は、アプリケーションのフォーカス管理やフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーター遷移時に閉じられ、折りたたまれた遷移先項目でもアクセシブルネームと `aria-current` の値が保持されます。公開ウェブサイトとワークスペースでは、制限付きのマーケティングコンテナ内にアプリケーション全体を配置するのではなく、それぞれ別個のシェルを描画するようにしてください。

## `<DashboardLayout>` {#dashboardlayout}

管理コンソール / オペレーターコンソール用のシェルです。子要素を [`LayoutProvider`](#layoutprovider) でラップし、`initialConfig.navigationMenuType`（デフォルトは `'sidenav'`）に応じてヘッダーに加えて sidenav、topnav、またはその両方を描画します。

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

ターミナル、エディタ、インフラストラクチャコンソールなどでは、`contentMode="workspace"` を設定してください。このモードではシェルが `100dvh` を使用し、利用可能な高さの中にヘッダーとフッターを収め、メイン領域には `minHeight: 0` とオーバーフロー非表示を設定します。子要素には `minHeight: 0` および `minWidth: 0` を指定したフレックスサイジングを使用し、スクロールは担当するパネル側に配置してください。同じシェル内で通常のページをスクロールさせたい場合は、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードでは、他のアプリケーション向けに通常のページスクロールが維持されます。

### Props {#props}

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（通常は `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、またはパネル側でスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（下記参照） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | sidenav 内に表示されるロゴ（モバイルヘッダーの左スロットとしても使用されます） |
| `footer` | `ReactNode` | — | メインカラムの下部に描画されます |
| `sidenavFooter` | `ReactNode` | — | sidenav 内に固定配置されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | このブレークポイント以上でデスクトップ用 sidenav が表示され、モバイルドロワーおよびメニューボタンが非表示になります |
| `initialConfig` | `Partial<LayoutConfig>` | — | レイアウト設定の初期値（ナビゲーション種別、sidenav バリアント、ナビゲーションカラーなど） |
| `persistKey` | `string` | — | 設定すると、sidenav の折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキー（例: `'main'`、`'admin'`）を使用してください |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送されます。`main` は `{ sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` といった prop は**存在しません**。ヘッダーは `headerSlots` で構成し、ロゴは `logo` で渡し、ナビゲーションには `navData` を使用します。また、ナビゲーション項目の表示制御は項目ごとに `allowedRoles` / `allowedPermissions` で指定します（[`LayoutNavItem`](#layoutnavitem) を参照してください）。

:::note{title="モバイルメニューボタンは自動生成されます"}
sidenav が有効な場合、`DashboardLayout` は `layoutQuery` 未満の画面幅でヘッダーの `leftArea` にハンバーガー型の `<IconButton>` を自動的に挿入します（モバイルドロワーを開閉します）。ご自身でボタンを追加する必要はありません。`headerSlots.leftArea` に渡した要素はすべて、このボタンの**後ろ**に描画されます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**のリストで構成され、各セクションは任意のサブヘッダーと項目のリストを持ちます。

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

サイドバーとトップナビゲーションは、現在のパス名に対応するセクションをハイライト表示します。Prism 0.4.15 以降、内部リンクにフィルタやフラグメントが含まれていても、該当セクションをアクティブとしてマークできるようになりました。たとえば、`/projects/reports/apps?stack=dev` へのリンクは `/projects/reports/apps/dev/api` 上でもハイライトされたままになります。

- **完全一致（Exact match）** は、クエリ、フラグメント、および末尾のスラッシュを除去したうえでパスセグメントを比較します。
- **`deepMatch`** は、デフォルトで子パスにも一致します。ワークスペースの概要ページなどで、子セクションを開いた際にハイライトをそちらへ移動させたい場合は `deepMatch: false` を使用してください。
- **`selectionPrefix`** は、別 URL に対するリテラルのプレフィックスを追加します。`/communities` にある項目に `selectionPrefix: '/c/'` を指定すると、`/c/opensource` 上でもアクティブ状態が維持されます。末尾のスラッシュによって、このプレフィックスは `/calendar` と区別されます。

`children` を持つ項目はインラインで展開可能なグループとして描画され、配下の子孫のいずれかがアクティブな間は親項目もハイライトされたままになります。

### 動作仕様 {#behaviour}

- **ナビゲーション種別** — `initialConfig.navigationMenuType` により `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。`sidenav` と `combo` では `Sidenav` + `MobileSidenav` が描画され、`topnav` と `combo` では `Topnav` バーが描画されます。
- **Sidenav バリアント** — `initialConfig.sidenavVariant` には `'default'`、`'mini'`、または `'stacked'` を指定します。幅は `DRAWER_WIDTHS`（`full: 280`、`mini: 73`、`stackedExpanded: 300`、`stackedCollapsed: 72`）から取得されます。
- **レスポンシブ** — `layoutQuery` 以上ではデスクトップ用 `Sidenav` が表示され、メインコンテンツはドロワー幅の分だけオフセットされます。それ未満の幅では、サイドバーは自動挿入されたヘッダーメニューボタンで切り替える `MobileSidenav` ドロワーになります。`MobileSidenav` は `useTheme()` を通じてブレークポイントを解決し（カスタムテーマとデフォルトの MUI テーマのどちらでも動作します）、ビューポートが `layoutQuery` 以上に広がったときやルートが変更されたときには、開いているドロワーを即座に閉じます（`transitionDuration: 0` でモーダルのフォーカストラップとボディのスクロールロックを解除します）。
- **折りたたみ状態の永続化** — 折りたたみを切り替えると `persistKey` をキーとして設定ストアに保存され、マウント時に復元されます。`persistKey` が指定されていない場合、折りたたみ状態はメモリ上にのみ保持されます。
- **アクセシビリティ** — `#main-content` への `SkipLink`、`role="main"` ランドマーク、およびヘッダー / ナビゲーション用の ARIA ラベルを描画します。

### `DashboardContent` {#dashboardcontent}

ダッシュボードの `<main>` 内に描画するコンテンツ向けのオプションの余白付きラッパーです（`slotProps.main` を渡さない場合に便利です）。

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

密度（Density）はレイアウトの prop ではなく Prism の設定ストア上の設定値であり、`useSettingsStore` を使用して読み書きします。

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

認証用のシェルは3つあります。いずれもヘルプリンク付きのヘッダーパターンを共有していますが、フォームのフレーミング方法が異なります。いずれも `LayoutProvider` を必要としません。

### `<AuthCenteredLayout>` {#authcenteredlayout}

繊細なグラデーションの上に配置されたカード中央配置フォームです。サインイン / サインアップ / リセット / 検証（verify）のデフォルトとして使用されます。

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

コンパニオンコンポーネント：`AuthCenteredContent` — 独自の中央配置シェルを構成するためのスタンドアロンのカードラッパー（`children`、`maxWidth = 420`、`sx`）です。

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

イラストペインは `md` ブレークポイント未満では非表示になり、その場合フォームが全幅を占めます。コンパニオンコンポーネントである `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）と `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使用すると、カスタムの分割レイアウトを組み立てることができます。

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

`compact` を有効にすると、コンテンツは `448px` のカラム内に中央配置されます。それ以外の場合は `<Container maxWidth={maxWidth}>` 全体に広がります。コンパニオンコンポーネント：`SimpleCompactContent`（`children` / `sx`）は、コンパクトラッパー単体として使用できます。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は内部で `LayoutProvider` を自動的にマウントします。プリミティブからカスタムのダッシュボード風シェルを構築し、レイアウト設定やナビゲーション状態へアクセスする必要がある場合にのみ、直接使用してください。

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

`LayoutConfig` は、`navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth`、および `compactLayout` を保持します。

### フック {#hooks}

| フック | 戻り値 |
| ---- | ------- |
| `useLayoutContext()` | コンテキスト全体：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen`、`isNavItemActive`、`isNestedItemActive`。`LayoutProvider` の外で呼び出すとエラーをスローします。 |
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

構築済みのシェルのいずれも要件に合わない場合は、コアプリミティブから独自のシェルを構成できます。`<CoreLayout>` というコンポーネントはなく、`LayoutSection` がルートコンテナ、`HeaderSection` がスロットベースのヘッダー、`MainSection` がパディング付きの `<main>` になります。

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
| `sidebarSection` | `ReactNode` | 指定された場合、flex によるサイドバー＋メインの行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウトの CSS 変数をオーバーライドします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` flex カラム）。

### `HeaderSection` {#headersection}

スクロール時のブラー／エレベーション効果を備えた、スティッキーでスロットベースの `AppBar` です。ダッシュボードレイアウトや split / simple 認証レイアウトの内部で使用されており、単体でも利用できます。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` | — | 各スロットのスタイルを設定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロールブラーの背景レイヤーを無効にします |
| `disableElevation` | `boolean` | `false` | スクロール時のシャドウを無効にします |
| `containerized` | `boolean` | `false` | ツールバーを最大幅の `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` 有効時のコンテナ幅 |
| `sx` | `SxProps<Theme>` | — | — |

コンパニオンコンポーネントの `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーを持たない素のツールバーです。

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

各 `UserMenuItem` は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` の形式です。

## 1つのアプリでレイアウトを混在させる {#mixing-layouts-in-one-app}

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

（`ConsoleShell` はこのページの冒頭で示した `DashboardLayout` のラッパーで、一致した子ルートに対して `<Outlet />` をレンダリングします。）

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — レイアウトの内部に配置されることが多い複合コンポーネント
- [コンポーネントカタログ](./components.md) — カスタムレイアウトで使用されるコンポーネント
- [テーマ](./theme.md) — 密度（density）とスペーシングのトークン
