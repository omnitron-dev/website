---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Düzenler"
description: "DashboardLayout + üç kimlik doğrulama düzeni + çekirdek düzen temel bileşenleri."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Düzenler {#layouts}

Düzenler (layouts), sayfa kabuğu bileşenleridir — dış çerçeveyi (kenar çubuğu,
üst bilgi, alt bilgi) yönetir ve rota içeriğinizi (genellikle bir
react-router `<Outlet />` bileşeni) ilgili alana yerleştirir.

Her şey **tek bir** alt yol altında bulunur: `@omnitron-dev/prism/layouts`.
`/layouts/dashboard`, `/layouts/auth` veya `/layouts/core` gibi derin içe aktarma
yolları **yoktur** — paket `exports` haritası yalnızca `./layouts` yolunu
tanımladığından derin içe aktarmalar çözümlenmez.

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

| Dışa Aktarım | Ne İşe Yarar |
| ------ | ---------- |
| `DashboardLayout` | Tam uygulama kabuğu — kenar çubuğu / üst gezinme çubuğu / birleşik yapı + üst bilgi + içerik |
| `DashboardContent` | Pano `<main>` alanı içinde kullanılmak üzere dolgulu (padded) içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan bir kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından render edilir) |
| `AuthCenteredLayout` | Kart merkezli kimlik doğrulama kabuğu (oturum açma / kayıt olma / sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekranlı kimlik doğrulama kabuğu (görsel + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama / hata / bakım kabuğu |
| `LayoutProvider` | Düzen yapılandırmasını ve gezinme durumunu tutan context sağlayıcısı |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal temel bileşenler |
| `HeaderSection` / `HeaderToolbar` | Yuva (slot) tabanlı yapışkan (sticky) üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` yuvası için avatar tetikleyicili hesap açılır menüsü |

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca `AuthLayoutProps` /
`AuthLayoutVariant` _türleri_ vardır) ve `<CoreLayout>` da **yoktur** —
minimal kabuk, `LayoutSection` + `HeaderSection` bileşenlerinden oluşturulur
veya doğrudan `AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Tek bir uygulama `DashboardLayout` bileşeni kullanın ve içine korpus içerikleri,
belge gezinmesi, grafik dizinleri veya yönetim araçları için `PanelLayout`
yerleştirin. Her panel bağımsız olarak daraltılabilir. Bir panel daraltıldığında
veya mobil çekmecesi açıldığında ana düzenleyici bağlı (mounted) kalmaya devam
eder. Aynı bileşeni ve durumunu koruyarak kompakt bir gezinme sunmak için
paneli bir işlev olarak render edin. Düz bir React düğümü (node) daraltıldığında
bağlı kalır ancak gizlenir. Mobil çekmeceler açılışlar arasında gövdelerini korur.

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

`PanelLayout` bir yönlendirici (router) gerektirmez. `navigationKey`, ana
bileşen seçimi değiştirdikten sonra mobil çekmeceyi kapatır; rota tabanlı
uygulamalar `useLocation().key` değerini geçebilir. Bu işlem masaüstü
tercihini sıfırlamaz. Uygulama kenar çubuğu ve her bir iç içe panel türü için
farklı `persistKey` değerleri kullanın. Varsayılan masaüstü kırılma noktası
`md`, genişletilmiş genişlik 264 px ve yapışkan kaydırma (sticky offset) değeri
88 px'tir. Kompakt şerit (compact rail) 64 px genişliğindedir. Yüksekliği her
iki modda da aynıdır: varsayılan olarak `calc(100dvh - (offset + 24px))`. Grafik
gibi gömülü yüzeyler için `height` değerini; gerektiğinde de `collapsedWidth`,
`layoutQuery`, `width`, `offset` ve `sx` özelliklerini geçersiz kılın.
`DocSidebar`; `compact` modunu, tam araç ipucu/erişilebilirlik etiketlerini,
etkin hedef kimliğini ve isteğe bağlı öğe `shortLabel` değerlerini destekler.
Girdi durumunu korumak önemli olduğunda yardımcı arama denetimlerini DOM'dan
kaldırmak (unmount) yerine gizleyin. Pano ve iç içe paneller `SidebarToggle` ile
temalı `Scrollbar` bileşenlerini paylaşır; kaydırma çubuğu stilleri Prism'in CSS
temeli (baseline) aracılığıyla iç içe taşma (overflow) bölgelerine de uygulanır.
Hassas işaretçide (fine pointer), kaydırma çubuğu başparmakları bölge içinde
üzerine gelindiğinde veya klavye odağı alındığında düzeni değiştirmeden görünür.
Dokunmatik giriş yerel denetimleri görünür tutar; zorunlu renkler
(forced-colors) modu ise yerel renkleri ve boyutları korur.

Yerel MUI denetimlerini ve depolama hatası geri dönüşü (fallback) dahil olmak
üzere paylaşılan Prism ayar deposunu kullanır. Mobil kırılma noktası
geçildiğinde panel gövdesi yeniden bağlanabilir (remount); kalıcı taslakları ve
arama durumunu sahip olan özelliğe (feature) taşıyın.

`DashboardLayout.labels`; gezinmeyi açma/kapatma, daraltma/genişletme, ana
bölge (main landmark) ve atlama bağlantısı (skip link) metinlerini yerelleştirir.
`slotProps.main.id` ve `className`, uygulamanın odak ve parça (fragment)
gezinmesiyle entegre olur. Mobil çekmece gerçek bir yönlendirici gezinmesinde
kapanır; daraltılmış hedefler erişilebilir adlarını ve `aria-current`
değerlerini korur. Tam uygulamayı sınırlandırılmış bir pazarlama kapsayıcısının
içine yerleştirmek yerine, herkese açık bir web sitesi ve çalışma alanı için
ayrı kabuklar render edilmelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğudur. Alt öğelerini bir
[`LayoutProvider`](#layoutprovider) içine sarar ve `initialConfig.navigationMenuType`
(varsayılan olarak `'sidenav'`) ayarına bağlı olarak bir üst bilginin yanında
bir kenar çubuğu, bir üst gezinme çubuğu veya her ikisini birden render eder.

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

### Sınırlandırılmış çalışma alanları {#bounded-workspaces}

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"`
olarak ayarlayın. Kabuk `100dvh` kullanır, üst ve alt bilgisini kullanılabilir
yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (hidden
overflow) verir. Alt öğeler `minHeight: 0` ve `minWidth: 0` ile esnek (flex)
boyutlandırma kullanmalıdır; kaydırmayı kaydırmanın sahibi olan panele koyun.
Aynı kabuk içinde sıradan sayfaları kaydırmak için
`slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan
`document` modu diğer uygulamalar için normal sayfa kaydırmasını korur.

### Proplar {#props}

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı ya da kaydırmayı panellerinin yönettiği, görünüm alanıyla (viewport) sınırlandırılmış bir kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Yuva başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Kenar çubuğunda (ve mobil üst bilginin sol yuvasında) gösterilen logo |
| `footer` | `ReactNode` | — | Ana sütunun en altında render edilir |
| `sidenavFooter` | `ReactNode` | — | Kenar çubuğunun içine sabitlenmiş alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü kenar çubuğunun göründüğü ve mobil çekmecenin/menü düğmesinin gizlendiği kırılma noktası (ve üzeri) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç düzen yapılandırması (gezinme türü, kenar çubuğu varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, kenar çubuğu daraltma durumu bu anahtar altında `localStorage` içinde kalıcı olarak saklanır. Her düzen için benzersiz bir anahtar kullanın (örn. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` doğrudan `HeaderSection` bileşenine iletilir; `main` ise `{ sx, disablePadding, maxWidth }` kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` /
`defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`
propları **yoktur**. Üst bilgi `headerSlots` aracılığıyla oluşturulur; logo
`logo` üzerinden verilir; gezinme `navData` kullanır ve gezinme öğesi
görünürlüğü öğe bazında `allowedRoles` / `allowedPermissions` ile ifade
edilir (bkz. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir kenar çubuğu etkin olduğunda, `DashboardLayout`, `layoutQuery` altında
üst bilginin `leftArea` yuvasına otomatik olarak bir hamburger `<IconButton>`
ekler (mobil çekmeceyi açıp kapatır). Bunu kendiniz eklemenize gerek yoktur —
`headerSlots.leftArea` içine geçtiğiniz her şey ondan **sonra** render edilir.
:::

### `LayoutNavData` {#layoutnavdata}

Gezinme, her biri isteğe bağlı bir alt başlığa ve bir öğe listesine sahip
**bölümlerden** oluşan bir listedir:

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

Kenar çubuğu ve üst gezinme, geçerli yol adı (pathname) için ilgili bölümü
vurgular. Prism 0.4.15 sürümünden itibaren, bir dahili bağlantı bir filtre veya
parça (fragment) taşıyabilir ve yine de bölümünü etkin olarak işaretleyebilir.
Örneğin, `/projects/reports/apps?stack=dev` bağlantısı
`/projects/reports/apps/dev/api` yolunda vurgulu kalır.

- **Tam eşleşme (Exact match)**, sorguyu, parçayı ve sondaki eğik çizgiyi kaldırdıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`** varsayılan olarak alt yolları da eşleştirir. Bir alt bölümü açtığınızda vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`**, alternatif bir URL için birebir (literal) bir önek ekler. `/communities` adresindeki bir girdi, `/c/opensource` üzerinde etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu öneki `/calendar` yolundan ayırt eder.

`children` içeren öğeler satır içi genişletilebilir gruplar olarak render
edilir; alt öğelerinden biri etkin olduğunda üst öğe vurgulu kalır.

### Davranış {#behaviour}

- **Gezinme türü** — `initialConfig.navigationMenuType` ayarı `'sidenav'`
  (varsayılan), `'topnav'` veya `'combo'` (her ikisi) seçeneklerinden birini
  seçer. Sidenav ve combo, `Sidenav` + `MobileSidenav` bileşenlerini; topnav
  ve combo ise `Topnav` çubuğunu render eder.
- **Kenar çubuğu varyantları** — `initialConfig.sidenavVariant` değeri
  `'default'`, `'mini'` veya `'stacked'` olabilir; genişlikler `DRAWER_WIDTHS`
  sabitinden gelir (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`).
- **Duyarlı (Responsive) davranış** — `layoutQuery` ve üzerinde masaüstü
  `Sidenav` gösterilir ve ana içerik çekmece genişliği kadar kaydırılır;
  altında ise kenar çubuğu, eklenen üst bilgi menü düğmesiyle açılıp kapanan bir
  `MobileSidenav` çekmecesine dönüşür. `MobileSidenav`, kırılma noktalarını
  `useTheme()` üzerinden çözümler (hem özel bir temayla hem de varsayılan MUI
  temasıyla çalışır) ve görünüm alanı `layoutQuery` genişliğine çıktığında ya da
  rota değiştiğinde açık olan çekmeceyi anında kapatır (`transitionDuration: 0`,
  modal odak tuzağını ve gövde kaydırma kilidini serbest bırakarak).
- **Daraltma kalıcılığı** — Daraltma durumunu değiştirmek, bunu `persistKey`
  altındaki ayar deposuna kaydeder (ve bileşen bağlandığında geri yükler).
  `persistKey` olmadan daraltma durumu yalnızca bellekte tutulur.
- **Erişilebilirlik** — `#main-content` hedefine giden bir `SkipLink`, bir
  `role="main"` bölgesi (landmark) ve üst bilgi / gezinme için ARIA etiketleri
  render eder.

### `DashboardContent` {#dashboardcontent}

Pano `<main>` alanı içinde render edilen içerik için isteğe bağlı dolgulu
sarmalayıcı (`slotProps.main` geçmediğinizde kullanışlıdır):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tür | Varsayılan |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Düzen yoğunluğu {#layout-density}

Yoğunluk bir düzen prop'u değil, Prism'in ayar deposundaki bir ayardır —
`useSettingsStore` ile okuyup yazabilirsiniz:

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

`ComponentDensity` türü `'compact' | 'standard' | 'comfortable'` değerlerinden
oluşur. Tablolar, listeler ve formlar tema boşluk belirteçleri (spacing
tokens) aracılığıyla bu ayara yanıt verir.

## Kimlik doğrulama düzenleri {#auth-layouts}

Üç adet kimlik doğrulama kabuğu bulunur. Yardım bağlantılı üst bilgi kalıbını paylaşırlar ancak formun çerçevelenme biçimi bakımından farklılık gösterirler. Hiçbiri `LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir gradyan üzerinde kart merkezli form — oturum açma / kayıt olma / sıfırlama / doğrulama için varsayılandır.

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

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Eşlik eden bileşen: `AuthCenteredContent` — kendi ortalanmış kabuğunuzu oluşturmak için tek başına kullanılabilen bir kart sarmalayıcısı (`children`, `maxWidth = 420`, `sx`).

### `<AuthSplitLayout>` {#authsplitlayout}

Bölünmüş ekran: solda markalı illüstrasyon bölmesi (`md` altında gizlenir), sağda form. Üst bilgide yerleşik bir yardım bağlantısı içerir.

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

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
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

İllüstrasyon bölmesi `md` kırılma noktasının altında gizlenir; form bu durumda tam genişliği kaplar. Eşlik eden `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) ve `AuthSplitContent` (`children` / `maxWidth` / `sx`) bileşenleri özel bir bölünmüş düzen oluşturmanıza olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca yardım bağlantılı bir üst bilgi içeren minimal kabuk — hata sayfaları (404 / 500), bakım sayfaları veya kompakt kimlik doğrulama formları için.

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

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

`compact` ile içerik `448px` genişliğinde bir sütunda ortalanır; aksi durumda bir `<Container maxWidth={maxWidth}>` bileşenini doldurur. Eşlik eden bileşen: yalnızca kompakt sarmalayıcı için `SimpleCompactContent` (`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`, sizin yerinize bir `LayoutProvider` bağlar. Doğrudan yalnızca temel yapı taşlarından özel bir kontrol paneli tarzı kabuk oluşturduğunuzda ve düzen yapılandırması ile gezinme durumuna erişmeniz gerektiğinde kullanın.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` şunları tutar: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` ve `compactLayout`.

### Hook'lar {#hooks}

| Hook | Döndürdüğü |
| ---- | ---------- |
| `useLayoutContext()` | Tam bağlam: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Bir `LayoutProvider` dışında çağrıldığında hata fırlatır. |
| `useLayoutConfig()` | Yalnızca geçerli `LayoutConfig`. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` için `true`. |
| `useTopnavVisible()` | `'topnav'` / `'combo'` için `true`. |
| `useNavActive(pathname)` | Verilen bir pathname için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` değerini geçin). |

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

## Temel yapı taşları (özel kabuklar) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Önceden oluşturulmuş kabukların hiçbiri uymadığında, kendi kabuğunuzu temel yapı taşlarından oluşturun. Bir `<CoreLayout>` yoktur — `LayoutSection` kök kapsayıcıdır, `HeaderSection` slot tabanlı üst bilgidir ve `MainSection` dolgulu bir `<main>` öğesidir.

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

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `headerSection` | `ReactNode` | En üstte render edilir |
| `sidebarSection` | `ReactNode` | Mevcut olduğunda esnek bir kenar çubuğu+ana içerik satırı render eder |
| `footerSection` | `ReactNode` | Ana sütunun en altında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` + `sx` alır (dolgulu `<main>` esnek sütun).

### `HeaderSection` {#headersection}

Kaydırma bulanıklığı/yükseltme efektine sahip yapışkan, slot tabanlı bir `AppBar`. Kontrol paneli ve bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır; tek başına da kullanılabilir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | slot başına `SxProps` + `container` | — | Her slotu stillendirin |
| `disableSticky` | `boolean` | `false` | `position="static"` kullanın |
| `disableOffset` | `boolean` | `false` | Kaydırma bulanıklığı arka plan katmanını devre dışı bırakın |
| `disableElevation` | `boolean` | `false` | Kaydırma gölgesini devre dışı bırakın |
| `containerized` | `boolean` | `false` | Araç çubuğunu maksimum genişlikli bir `Container` içine sarın |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` etkin olduğunda kapsayıcı genişliği |
| `sx` | `SxProps<Theme>` | — | — |

Eşlik eden `HeaderToolbar` (`children` / `sx`), `AppBar` sarmalayıcısı olmayan yalın araç çubuğudur.

### `UserMenu` {#usermenu}

Üst bilginin `rightArea` alanı için tasarlanmış, avatar tetiklemeli hesap açılır menüsü.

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

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (zorunlu) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Her `UserMenuItem` şu yapıdadır: `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Tek uygulamada düzenleri bir arada kullanma {#mixing-layouts-in-one-app}

Düzenler yalnızca rota öğesi sarmalayıcılarıdır — gerisini react-router 7 halleder:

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

(`ConsoleShell`, bu sayfanın en üstünde gösterilen `DashboardLayout` sarmalayıcısıdır; eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — düzenlerin içinde sıklıkla yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk belirteçleri
