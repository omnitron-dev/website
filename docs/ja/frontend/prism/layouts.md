---
sidebar_position: 4
id: "ja/frontend/prism/layouts"
slug: "/ja/docs/frontend/prism/layouts"
title: "レイアウト"
description: "DashboardLayout、3種類の認証レイアウト、およびコアレイアウトプリミティブについて説明します。"
locale: "ja"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# レイアウト {#layouts}

レイアウトはページシェルコンポーネントであり、周辺領域（サイドバー、ヘッダー、フッター）を管理し、ルートコンテンツ（通常は react-router の `<Outlet />`）を差し込みます。

すべては **単一の** サブパス `@omnitron-dev/prism/layouts` 配下に配置されています。`/layouts/dashboard`、`/layouts/auth`、`/layouts/core` といったディープインポートは **ありません** — パッケージの `exports` マップでは `./layouts` のみが宣言されているため、ディープインポートは解決されません。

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
| `PanelLayout` / `SidebarToggle` | 独立した折りたたみ状態と共有エッジコントロールを備えたネストされたナビゲーション |
| `Sidenav` / `MobileSidenav` | デスクトップ / モバイル用サイドバー（`DashboardLayout` によってレンダリングされます） |
| `AuthCenteredLayout` | カード中央配置の認証シェル（サインイン / サインアップ / リセット） |
| `AuthSplitLayout` | 分割画面の認証シェル（イラスト + フォーム） |
| `AuthSimpleLayout` | 最小限の認証 / エラー / メンテナンス用シェル |
| `LayoutProvider` | レイアウト設定とナビゲーション状態を保持するコンテキストプロバイダー |
| `LayoutSection` / `MainSection` | カスタムシェル向けの構造プリミティブ |
| `HeaderSection` / `HeaderToolbar` | スロットベースのスティッキーヘッダー |
| `UserMenu` | ヘッダーの `rightArea` 用アバタートリガー型アカウントドロップダウン |
| `LayoutGlobalStyles` | グローバルレイアウト CSS 変数ヘルパー（`DRAWER_WIDTHS`、`HEADER_HEIGHTS`、`LAYOUT_CSS_VARS`、`DEFAULT_LAYOUT_CSS_VARS`、`defaultLayoutConfig`、`LayoutContext`、`getBaseLayoutCssVars`、`getNavColorCssVars`、`mergeLayoutCssVars`） |

（`Topnav` は `'topnav'` および `'combo'` モードで `DashboardLayout` によりレンダリングされる内部コンポーネントであり、`@omnitron-dev/prism/layouts` からはエクスポートされません。）

単一の `<AuthLayout>` コンポーネントは **ありません**（存在するのは `AuthLayoutProps` / `AuthLayoutVariant` _型_ のみです）。また、`<CoreLayout>` も **ありません** — 最小限のシェルは `LayoutSection` + `HeaderSection` で構成するか、`AuthSimpleLayout` を使用します。

## `<PanelLayout>` を使ったセカンダリナビゲーション {#secondary-navigation-with-panellayout}

アプリケーションでは単一の `DashboardLayout` を使用し、コーパスコンテンツ、ドキュメントナビゲーション、グラフインデックス、または管理ツール向けに、その内部へ `PanelLayout` を配置します。各パネルは独立して折りたたむことができます。パネルが折りたたまれた場合やモバイルドロワーが開いた場合でも、メインエディターはマウントされたままになります。同じコンポーネントとその状態を維持しながらコンパクトなナビゲーションを提供するには、パネルを関数としてレンダリングします。通常の React ノードは、折りたたみ時にもマウントされたまま非表示になります。モバイルドロワーは、開閉の間もその本体を保持します。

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

`PanelLayout` はルーターを必要としません。`navigationKey` は、ホスト側が選択を変更した後にモバイルドロワーを閉じます。ルートベースのアプリケーションでは `useLocation().key` を渡すことができます。デスクトップ側の設定はリセットされません。アプリケーションサイドバーと各種ネストパネルには、それぞれ異なる `persistKey` 値を使用してください。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | —（必須） | セカンダリナビゲーションのコンテンツ |
| `title` | `string` | —（必須） | パネルヘッダーおよびモバイルドロワーのタイトル |
| `labels` | `{ expand: string; collapse: string; close: string }` | —（必須） | アクセシブルなコントロールラベル |
| `children` | `ReactNode` | —（必須） | メインワークスペースのコンテンツ |
| `defaultCollapsed` | `boolean` | `false` | デスクトップにおける初期の折りたたみ状態 |
| `persistKey` | `string` | — | オプションの設定ストア永続化キー |
| `navigationKey` | `string \| number` | — | 変更時にモバイルドロワーを閉じるキー |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 展開時およびコンパクトレールの幅（px） |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | グラフなどの埋め込みサーフェス向けの上書き設定 |
| `layoutQuery` | `Breakpoint` | `'md'` | 常設レールとモバイルドロワーを切り替えるデスクトップブレークポイント |
| `offset` | `number` | `88` | スティッキー上端オフセット（px） |
| `sx` | `SxProps<Theme>` | — | 外側コンテナのスタイル |

`DocSidebar` は `compact`、完全なツールチップ／アクセシビリティラベル、アクティブな遷移先の識別、およびオプションの項目 `shortLabel` 値をサポートします。入力状態の保持が重要な場合は、補助検索コントロールをアンマウントするのではなく非表示にしてください。ダッシュボードとネストされたパネルは `SidebarToggle`（`collapsed`、`labels: { expand, collapse }`）およびテーマ対応の `Scrollbar` を共有します。スクロールバーのスタイリングは、Prism の CSS ベースラインを通じてネストされたオーバーフロー領域にも適用されます。精密ポインター環境では、レイアウトを変更せずに領域内のホバーまたはキーボードフォーカス時にスクロールつまみが表示されます。タッチ入力ではネイティブコントロールが常に表示され、forced-colors モードではネイティブの色と寸法が維持されます。

これはネイティブの MUI コントロールと、ストレージ障害時のフォールバックを含む共有の Prism 設定ストアを使用します。モバイルブレークポイントをまたぐとパネル本体が再マウントされる場合があるため、永続化が必要な下書きや検索状態は所有元の機能側へリフトアップしてください。

`DashboardLayout.labels` は、ナビゲーションの開閉、折りたたみ／展開、メインランドマーク、およびスキップリンクをローカライズします。`slotProps.main.id` と `className` は、アプリケーションのフォーカス制御およびフラグメントナビゲーションと連携します。モバイルドロワーは実際のルーター遷移時に閉じ、折りたたまれた遷移先項目もアクセシブルな名前と `aria-current` 値を保持します。公開ウェブサイトとワークスペースは、アプリケーション全体を制限されたマーケティング用コンテナ内に配置するのではなく、別々のシェルとしてレンダリングする必要があります。

## `<DashboardLayout>` {#dashboardlayout}

管理画面 / オペレーターコンソール用のシェルです。子要素を
[`LayoutProvider`](#layoutprovider) でラップし、`initialConfig.navigationMenuType`
（デフォルトは `'sidenav'`）に応じて、ヘッダーとサイドナビ（sidenav）、
トップナビ（topnav）、またはその両方を描画します。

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

ターミナル、エディター、インフラストラクチャコンソールでは、`contentMode="workspace"` を設定します。シェルは `100dvh` を使用し、利用可能な高さの中にヘッダーとフッターを収め、メイン領域には `minHeight: 0` と非表示のオーバーフロー（hidden overflow）を設定します。子要素には `minHeight: 0` および `minWidth: 0` とともにフレックスサイジングを使用し、スクロールは担当するパネル側に配置してください。同じシェル内で通常のページをスクロールさせるには、`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` を使用します。デフォルトの `document` モードでは、他のアプリケーション向けに通常のページスクロールが維持されます。

### プロパティ {#props}

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | ページコンテンツ（ご利用の `<Outlet />`） |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | ドキュメントフロー、または各パネルが独自にスクロールを管理するビューポート境界付きシェル |
| `navData` | `LayoutNavData` | — | ナビゲーションツリー — `LayoutNavSection[]`（下記参照） |
| `headerSlots` | `HeaderSlots` | — | スロットごとのヘッダーコンテンツ（`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`） |
| `logo` | `ReactNode` | — | デスクトップのサイドナビおよびモバイルドロワーヘッダー内に表示されるロゴ（トップヘッダーバーにロゴを表示するには `headerSlots.leftArea` に渡します） |
| `compactLogo` | `ReactNode` | — | 折りたたみ時 / ミニナビゲーションレールに表示されるコンパクトロゴ |
| `labels` | `Partial<DashboardLabels>` | — | シェルのナビゲーションコントロール用のローカライズされたアクセシビリティラベル |
| `footer` | `ReactNode` | — | メインカラムの下部に描画されます |
| `sidenavFooter` | `ReactNode` | — | サイドナビ内に固定されるフッターコンテンツ |
| `layoutQuery` | `Breakpoint` | `'lg'` | デスクトップのサイドナビが表示され、モバイルドロワー / メニューボタンが非表示になるブレークポイント（この値以上） |
| `initialConfig` | `Partial<LayoutConfig>` | — | 初期レイアウト設定（ナビゲーション種別、サイドナビバリアント、ナビゲーションカラーなど） |
| `persistKey` | `string` | — | 設定すると、サイドナビの折りたたみ状態がこのキーで `localStorage` に永続化されます。レイアウトごとに一意のキーを使用してください（例：`'main'`、`'admin'`） |
| `slotProps` | `{ header?, main? }` | — | `header` は `HeaderSection` に転送されます。`main` は `{ id, className, sx, disablePadding, maxWidth }` を受け取ります |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` というプロパティは**ありません**。ヘッダーは
`headerSlots` で構成し、ロゴは `logo` で渡し、ナビゲーションには `navData` を使用します。
`DashboardLayout` に渡す前に、ロール / 権限による表示制御のために `navData` を事前フィルタリングしてください（デフォルトの `Sidenav` / `Topnav` アイテムは `allowedRoles` や `allowedPermissions` を自動では評価しません。[`LayoutNavItem`](#layoutnavitem) を参照してください）。

:::note{title="モバイルメニューボタンは自動的に追加されます"}
サイドナビが有効な場合、`DashboardLayout` は `layoutQuery` 未満の幅でヘッダーの
`leftArea` にハンバーガー型の `<IconButton>` を挿入します（モバイルドロワーの開閉を行います）。
ご自身で追加する必要はありません。`headerSlots.leftArea` に渡したものはすべてその**後ろ**に描画されます。
:::

### `LayoutNavData` {#layoutnavdata}

ナビゲーションは**セクション**のリストであり、各セクションは任意のサブヘッダーとアイテムのリストを持ちます。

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

サイドバーおよびトップナビゲーションは、現在のパス名に一致するセクションをハイライト表示します。Prism 0.4.15 以降では、内部リンクにフィルターやフラグメントが含まれていても、そのセクションをアクティブとしてマークできます。たとえば、`/projects/reports/apps?stack=dev` へのリンクは、`/projects/reports/apps/dev/api` 上でもハイライトされたままになります。

- **完全一致（Exact match）** は、クエリ、フラグメント、および末尾のスラッシュを除去した後のパスセグメントを比較します。
- **`deepMatch`** は、デフォルトで子パスも一致対象とします。子セクションを開いたときにハイライトをそちらへ移動させたい場合は、ワークスペースの概要ページで `deepMatch: false` を使用してください。
- **`selectionPrefix`** は、代替 URL 用のリテラルプレフィックスを追加します。`/communities` にあるエントリで `selectionPrefix: '/c/'` を指定すると、`/c/opensource` 上でもアクティブ状態を維持できます。末尾のスラッシュにより、このプレフィックスは `/calendar` と区別されます。

`children`、`allowedRoles`、`allowedPermissions`、`badge`、および `external` は、
`v0.4.43` における `LayoutNavItem` の型レベルのメタデータフィールドです。組み込みの
`Sidenav`、`MobileSidenav`、および `Topnav` のアイテムレンダラーはフラットなアイテムを描画し、
`children` の展開、`allowedRoles`/`allowedPermissions` の評価、あるいは `badge`/`external`
属性の描画を自動では**行いません**。`DashboardLayout` に渡す前にユーザーのロール / 権限で
`navData` を事前フィルタリングするか、展開可能なネストグループが必要な場合は
`renderNavItem` と `useNavActive(pathname).isNestedActive` を使ってカスタムの `Sidenav` を構築してください。

### 動作 {#behaviour}

- **ナビゲーション種別** — `initialConfig.navigationMenuType` により
  `'sidenav'`（デフォルト）、`'topnav'`、または `'combo'`（両方）を選択します。`sidenav` と
  `combo` は `Sidenav` + `MobileSidenav` を描画し、`topnav` と `combo` は `Topnav` バーを描画します。
- **サイドナビのバリアント** — `initialConfig.sidenavVariant` は `'default'`、
  `'mini'`、または `'stacked'` を指定でき、幅は `DRAWER_WIDTHS`
  （`full: 280`、`mini: 73`、`stackedExpanded: 300`、
  `stackedCollapsed: 72`）から取得されます。`v0.4.43` では、`'stacked'` はドロワーの幅のみを調整します（2 カラムのセカンダリレールは描画しません）。
- **レスポンシブ** — `layoutQuery` 以上ではデスクトップの `Sidenav` が表示され、
  メインコンテンツはドロワーの幅だけオフセットされます。それ未満では、サイドバーは
  自動挿入されたヘッダーメニューボタンで切り替える `MobileSidenav` ドロワーになります。
  `MobileSidenav` は `useTheme()` を通じてブレークポイントを解決し（カスタムテーマとデフォルトの MUI テーマのどちらでも動作します）、ビューポートが `layoutQuery` 以上に広がった場合や `prefers-reduced-motion` が有効な場合は `transitionDuration: 0` で閉じ（モーダルのフォーカストラップとボディのスクロールロックを即座に解除します）、モバイルでのルート変更時は通常どおり閉じます。
- **折りたたみ状態の永続化** — 折りたたみの切り替えは `persistKey` の下で設定ストアに永続化されます（マウント時に復元されます）。`persistKey` を指定しない場合、折りたたみ状態はメモリ内のみに保持されます。
- **アクセシビリティ** — `#main-content` への `SkipLink`、`role="main"` ランドマーク、およびヘッダー / ナビゲーション用の ARIA ラベルを描画します。

### `DashboardContent` {#dashboardcontent}

ダッシュボードの `<main>` 内に描画されるコンテンツ用のオプションのパディング付きラッパーです（`slotProps.main` を渡さない場合に便利です）。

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

`ComponentDensity` は `'compact' | 'standard' | 'comfortable'` です。テーブル、リスト、およびフォームは、テーマのスペーシングトークンを通じてこの値に応答します。

## 認証レイアウト {#auth-layouts}

認証用シェルは 3 種類あります。`AuthSplitLayout` と `AuthSimpleLayout` はヘルプリンク付きヘッダー（`showHelp`、`helpUrl`、`helpText`、`settingsButton`）を共有しますが、`AuthCenteredLayout` はオプションのコーナーロゴと中央配置のカードのみを描画します。いずれも `LayoutProvider` は不要です。

### `<AuthCenteredLayout>` {#authcenteredlayout}

控えめなグラデーション背景上にカードを中央配置したフォームで、サインイン / サインアップ / リセット / 認証のデフォルトです。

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

コンパニオンコンポーネント：`AuthCenteredContent` — 独自の中央配置シェルを構成するためのスタンドアロンカードラッパー（`children`、`maxWidth = 420`、`sx`）です。

### `<AuthSplitLayout>` {#authsplitlayout}

左側にブランドイラストペイン（`md` 未満では非表示）、右側にフォームを配置した画面分割レイアウトです。ヘッダーに組み込みのヘルプリンクが含まれます。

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

`md` ブレークポイント未満ではイラストペインが非表示になり、フォームが全幅で表示されます。コンパニオンコンポーネントの `AuthSplitIllustration`（`title` / `subtitle` / `illustration` / `sx`）と `AuthSplitContent`（`children` / `maxWidth` / `sx`）を使用すると、カスタムの分割レイアウトを組み立てることができます。

### `<AuthSimpleLayout>` {#authsimplelayout}

ヘルプリンク付きヘッダーのみを備えた最小限のシェルで、エラーページ（404 / 500）、メンテナンスページ、またはコンパクトな認証フォーム向けです。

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

`compact` を指定するとコンテンツは `448px` 幅のカラムに中央配置され、指定しない場合は `<Container maxWidth={maxWidth}>` いっぱいに広がります。コンパニオンコンポーネント：コンパクトラッパー単体用の `SimpleCompactContent`（`children` / `sx`）。

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` は内部で `LayoutProvider` をマウントします。プリミティブからカスタムのダッシュボード風シェルを構築し、レイアウト設定やナビゲーション状態へアクセスする必要がある場合にのみ直接使用してください。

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

`LayoutConfig` には `navigationMenuType`（`'sidenav' \| 'topnav' \| 'combo'`）、`sidenavVariant`（`'default' \| 'mini' \| 'stacked'`）、`sidenavCollapsed`、`topnavVariant`、`navColor`（`'default' \| 'vibrant' \| 'integrate'`）、`drawerOpen`、`drawerWidth`、および `compactLayout` が保持されます。

### フック {#hooks}

| フック | 戻り値 |
| ---- | ------- |
| `useLayoutContext()` | コンテキスト全体：`config`、`isMobile`、`setConfig`、`toggleDrawer`、`toggleSidenavCollapse`、`setNavigationMenuType`、`setSidenavVariant`、`setNavColor`、`openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`、`isNavItemActive`、`isNestedItemActive`。`LayoutProvider` の外部で呼び出すとエラーをスローします。 |
| `useLayoutConfig()` | 現在の `LayoutConfig` のみ。 |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` の場合は `true`。 |
| `useTopnavVisible()` | `'topnav'` / `'combo'` の場合は `true`。 |
| `useNavActive(pathname)` | 指定されたパス名に対する `{ isItemActive, isNestedActive }`（ルーターの `useLocation().pathname` を渡します）。 |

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

既存のシェルがいずれも適さない場合は、コアプリミティブから独自のシェルを構成できます。`<CoreLayout>` は存在せず、`LayoutSection` がルートコンテナ、`HeaderSection` がスロットベースのヘッダー、`MainSection` がパディング付きの `<main>` となります。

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

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | 上部にレンダリングされます |
| `sidebarSection` | `ReactNode` | 指定されている場合、flex のサイドバー + メイン行をレンダリングします |
| `footerSection` | `ReactNode` | メインカラムの下部にレンダリングされます |
| `children` | `ReactNode` | メインコンテンツ |
| `cssVars` | `Record<string, string \| number>` | レイアウトの CSS 変数をオーバーライドします |
| `sx` | `SxProps<Theme>` | — |

`MainSection` は `children` と `sx` のみを受け取ります（パディング付きの `<main>` flex カラム）。

### `HeaderSection` {#headersection}

スクロール時のブラー／エレベーション効果を備えた、スティッキーなスロットベースの `AppBar` です。ダッシュボードレイアウトおよびスプリット／シンプル認証レイアウトの内部で使用されており、単体でも使用できます。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | スロットごとの `SxProps` + `container` + `toolbar` | — | 各スロット、コンテナ、またはツールバーのスタイルを指定します |
| `disableSticky` | `boolean` | `false` | `position="static"` を使用します |
| `disableOffset` | `boolean` | `false` | スクロールブラーの背景レイヤーを無効にします |
| `disableElevation` | `boolean` | `false` | スクロールのシャドウを無効にします |
| `containerized` | `boolean` | `false` | ツールバーを最大幅の `Container` でラップします |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` 有効時のコンテナ幅 |
| `sx` | `SxProps<Theme>` | — | — |

対になる `HeaderToolbar`（`children` / `sx`）は、`AppBar` ラッパーなしの素のツールバーです。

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

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | —（必須） |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

各 `UserMenuItem` は `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` です。

## 1 つのアプリでのレイアウトの混在 {#mixing-layouts-in-one-app}

レイアウトは単なるルート要素のラッパーであり、残りは react-router 7 が処理します。`@omnitron-dev/prism/auth`（または `@omnitron-dev/prism/blocks`）の `AuthGuard` と `GuestGuard` を使用する場合は、ご自身の `useAuth` フックを渡してください。代わりに `@omnitron-dev/netron-react/auth` からコンテキスト連携済みのガードをインポートする場合は、`useAuth` は `<AuthProvider>` から自動的に読み取られます。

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

（`ConsoleShell` はこのページの上部に示した `DashboardLayout` ラッパーであり、一致した子ルートに対して `<Outlet />` をレンダリングします。）

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — レイアウトの内部に配置されることが多い複合コンポーネント
- [コンポーネントカタログ](./components.md) — カスタムレイアウトで使用されるコンポーネント
- [テーマ](./theme.md) — 密度／スペーシングトークン
