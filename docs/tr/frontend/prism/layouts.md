---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Yerleşimler"
description: "DashboardLayout, üç kimlik doğrulama yerleşimi ve temel yerleşim yapı taşları."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Yerleşimler {#layouts}

Yerleşimler sayfa kabuğu (page-shell) bileşenleridir — çerçeve öğelerini (kenar çubuğu, üst bilgi, alt bilgi) yönetir ve rota içeriğinizi (genellikle bir react-router `<Outlet />` bileşenini) ilgili alana yerleştirirler.

Her şey **tek** bir alt yol altında toplanmıştır: `@omnitron-dev/prism/layouts`. `/layouts/dashboard`, `/layouts/auth` veya `/layouts/core` gibi derin içe aktarmalar **yoktur** — paket `exports` haritası yalnızca `./layouts` yolunu tanımlar, bu nedenle derin içe aktarmalar çözümlenmez.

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

| Dışa Aktarım | Nedir |
| ------------ | ----- |
| `DashboardLayout` | Kenar çubuğu / üst menü / karma menü + üst bilgi + içerikten oluşan tam uygulama kabuğu |
| `DashboardContent` | Pano `<main>` alanı içinde kullanılmak üzere dolgulu içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan bir kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından render edilir) |
| `AuthCenteredLayout` | Kart ortalı kimlik doğrulama kabuğu (giriş / kayıt / sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekranlı kimlik doğrulama kabuğu (illüstrasyon + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama / hata / bakım kabuğu |
| `LayoutProvider` | Yerleşim yapılandırmasını ve gezinme durumunu tutan bağlam sağlayıcısı |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal temel bileşenler |
| `HeaderSection` / `HeaderToolbar` | Yuva (slot) tabanlı yapışkan üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` alanı için avatar tetikleyicili hesap açılır menüsü |

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca bir `AuthLayoutProps` / `AuthLayoutVariant` _türü_ vardır) ve `<CoreLayout>` da **yoktur** — minimal kabuk `LayoutSection` + `HeaderSection` ile oluşturulur veya doğrudan `AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Uygulama genelinde tek bir `DashboardLayout` kullanın ve külliyat içerikleri, belge gezinmesi, grafik dizinleri veya yönetim araçları için bunun içine `PanelLayout` yerleştirin. Her panel bağımsız olarak daraltılabilir. Bir panel daraltıldığında veya mobil çekmecesi açıldığında ana düzenleyici mount edilmiş halde kalır. Aynı bileşeni ve durumunu koruyarak kompakt gezinme sağlamak için paneli bir fonksiyon olarak render edin. Düz bir React düğümü daraltıldığında mount edilmiş halde kalır ancak gizlenir. Mobil çekmeceler açılışlar arasında gövdelerini korur.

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

`PanelLayout` bir router gerektirmez. `navigationKey`, ana bileşen seçimi değiştirdikten sonra mobil çekmeceyi kapatır; rota tabanlı uygulamalar `useLocation().key` değerini geçebilir. Bu işlem masaüstü tercihini sıfırlamaz. Uygulama kenar çubuğu ve her bir iç içe panel türü için farklı `persistKey` değerleri kullanın. Varsayılan masaüstü kırılma noktası `md`, genişletilmiş genişlik 264 px ve yapışkan kaydırma mesafesi (sticky offset) 88 px'dir. Kompakt şerit 64 px genişliğindedir. Yüksekliği her iki modda da aynıdır: varsayılan olarak `calc(100dvh - (offset + 24px))`. Grafik gibi gömülü yüzeyler için `height` değerini; gerektiğinde de `collapsedWidth`, `layoutQuery`, `width`, `offset` ve `sx` prop'larını geçersiz kılın. `DocSidebar`; `compact` modunu, tam ipucu/erişilebilirlik etiketlerini, etkin hedef kimliğini ve isteğe bağlı öğe `shortLabel` değerlerini destekler. Giriş durumunu korumak önemli olduğunda yardımcı arama denetimlerini unmount etmek yerine gizleyin. Pano ve iç içe paneller `SidebarToggle` bileşenini ve temalı `Scrollbar` bileşenini paylaşır; kaydırma çubuğu stilleri Prism'in CSS taban çizgisi aracılığıyla iç içe taşma bölgelerine de uygulanır. Hassas işaretçi (fine pointer) cihazlarda kaydırma tutamaçları, yerleşimi değiştirmeden bölge içinde fareyle üzerine gelindiğinde veya klavye odağı alındığında görünür olur. Dokunmatik giriş yerel denetimleri görünür tutar; forced-colors modu yerel renkleri ve boyutları korur.

Depolama hatası yedek mekanizması dahil olmak üzere yerel MUI denetimlerini ve paylaşılan Prism ayar deposunu kullanır. Mobil kırılma noktası geçildiğinde panel gövdesi yeniden mount edilebilir; kalıcı taslakları ve arama durumunu sahip olan özellik bileşenine taşıyın.

`DashboardLayout.labels`; gezinmeyi açma/kapama, daraltma/genişletme, ana işaretçi (main landmark) ve içeriğe atlama bağlantısı metinlerini yerelleştirir. `slotProps.main.id` ve `className`, uygulamanın odak ve parça (fragment) gezinmesiyle bütünleşir. Mobil çekmecesi yalnızca gerçek router gezinmesi gerçekleştiğinde kapanır; daraltılmış hedefler erişilebilir adlarını ve `aria-current` değerlerini korur. Herkese açık bir web sitesi ve bir çalışma alanı, uygulamanın tamamını sınırlı bir pazarlama kapsayıcısının içine yerleştirmek yerine ayrı kabuklar render etmelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğu. Alt bileşenlerini bir [`LayoutProvider`](#layoutprovider) ile sarmalar ve `initialConfig.navigationMenuType` ayarına göre (varsayılan `'sidenav'`) bir üst bilgiye ek olarak bir kenar menüsü, bir üst menü veya her ikisini birden render eder.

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

### Sınırlı çalışma alanları {#bounded-workspaces}

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"` ayarlayın. Kabuk `100dvh` kullanır, üst ve alt bilgisini kullanılabilir yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (overflow) uygular. Alt bileşenler `minHeight: 0` ve `minWidth: 0` ile flex boyutlandırma kullanmalıdır; kaydırmayı ise kaydırmanın ait olduğu panele yerleştirin. Aynı kabuk içinde sıradan sayfaları kaydırmak için `slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan `document` modu diğer uygulamalar için normal sayfa kaydırmasını korur.

### Prop'lar {#props}

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı veya panellerinin kendi kaydırmasını yönettiği görünüm alanıyla sınırlı kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Yuva başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Kenar menüsünde (ve mobil üst bilginin sol yuvasında) gösterilen logo |
| `footer` | `ReactNode` | — | Ana sütunun alt kısmında render edilir |
| `sidenavFooter` | `ReactNode` | — | Kenar menüsünün içine sabitlenen alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü kenar menüsünün göründüğü ve mobil çekmece/menü düğmesinin gizlendiği kırılma noktası (ve üzeri) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç yerleşim yapılandırması (gezinme türü, kenar menüsü varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, kenar menüsünün daraltılma durumu bu anahtar altında `localStorage` içine kaydedilir. Yerleşim başına benzersiz bir anahtar kullanın (ör. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`, `HeaderSection` bileşenine iletilir; `main` ise `{ sx, disablePadding, maxWidth }` kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` prop'ları **yoktur**. Üst bilgi `headerSlots` üzerinden oluşturulur; logo `logo` üzerinden verilir; gezinme `navData` kullanır ve gezinme öğesi görünürlüğü öğe bazında `allowedRoles` / `allowedPermissions` ile belirtilir (bkz. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir kenar menüsü etkinken `DashboardLayout`, `layoutQuery` altındaki ekranlarda üst bilginin `leftArea` alanına otomatik olarak bir hamburger `<IconButton>` ekler (bu düğme mobil çekmeceyi açıp kapatır). Kendiniz bir düğme eklemenize gerek yoktur — `headerSlots.leftArea` içine geçirdiğiniz her şey bundan **sonra** render edilir.
:::

### `LayoutNavData` {#layoutnavdata}

Gezinme, her biri isteğe bağlı bir alt başlığa ve bir öğe listesine sahip **bölümler** listesidir:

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

Kenar çubuğu ve üst gezinme, geçerli yol adına (pathname) karşılık gelen bölümü vurgular. Prism 0.4.15 sürümünden itibaren, bir iç bağlantı bir filtre veya parça (fragment) taşısa bile bölümünü etkin olarak işaretleyebilir. Örneğin, `/projects/reports/apps?stack=dev` bağlantısı `/projects/reports/apps/dev/api` yolunda da vurgulanmaya devam eder.

- **Tam eşleşme**, sorgu dizesi, parça (fragment) ve sondaki eğik çizgi kaldırıldıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`**, varsayılan olarak alt yolları da eşleştirir. Bir alt bölüm açıldığında vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`**, alternatif bir URL için birebir ön ek ekler. `/communities` konumundaki bir giriş `/c/opensource` yolunda etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu ön eki `/calendar` yolundan ayırır.

`children` içeren öğeler satır içi genişletilebilir gruplar olarak render edilir; alt öğelerinden biri etkinken üst öğe vurgulanmaya devam eder.

### Davranış {#behaviour}

- **Gezinme türü** — `initialConfig.navigationMenuType` ayarı `'sidenav'` (varsayılan), `'topnav'` veya `'combo'` (her ikisi) seçeneklerinden birini belirler. Sidenav ve combo modları `Sidenav` + `MobileSidenav` bileşenlerini; topnav ve combo modları ise `Topnav` çubuğunu render eder.
- **Kenar menüsü varyantları** — `initialConfig.sidenavVariant` değeri `'default'`, `'mini'` veya `'stacked'` olabilir; genişlikler `DRAWER_WIDTHS` sabitinden gelir (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Duyarlı (Responsive) davranış** — `layoutQuery` ve üzerinde masaüstü `Sidenav` görünür ve ana içerik çekmece genişliği kadar kaydırılır; bunun altında kenar çubuğu, eklenen üst bilgi menü düğmesiyle açılıp kapanan bir `MobileSidenav` çekmecesine dönüşür.
- **Daraltma kalıcılığı** — daraltma durumunu değiştirmek, `persistKey` altında ayar deposuna kaydedilir (ve mount sırasında geri yüklenir). `persistKey` olmadan daraltma yalnızca bellek içinde tutulur.
- **Erişilebilirlik** — `#main-content` hedefine giden bir `SkipLink`, bir `role="main"` işaretçisi (landmark) ve üst bilgi / gezinme için ARIA etiketleri render eder.

### `DashboardContent` {#dashboardcontent}

Pano `<main>` alanı içinde render edilen içerik için isteğe bağlı dolgulu sarmalayıcı (`slotProps.main` geçirmediğiniz durumlarda kullanışlıdır):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Yerleşim yoğunluğu {#layout-density}

Yoğunluk bir yerleşim prop'u değil, Prism'in ayar deposundaki bir ayardır — `useSettingsStore` ile okuyup yazabilirsiniz:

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

`ComponentDensity` türü `'compact' | 'standard' | 'comfortable'` değerlerini alır. Tablolar, listeler ve formlar tema boşluk belirteçleri (spacing tokens) aracılığıyla buna uyum sağlar.

## Kimlik doğrulama yerleşimleri {#auth-layouts}

Üç adet kimlik doğrulama kabuğu vardır. Yardım bağlantılı bir üst bilgi kalıbını paylaşırlar ancak formun çerçevelenme biçimi açısından farklılık gösterirler. Hiçbiri `LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir renk geçişi üzerinde kart ortalı form — giriş / kayıt / parola sıfırlama / doğrulama sayfaları için varsayılan seçenek.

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

Yardımcı bileşen: `AuthCenteredContent` — kendi ortalanmış kabuğunuzu oluşturmak için tek başına kullanılabilen kart sarmalayıcısı (`children`, `maxWidth = 420`, `sx`).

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

İllüstrasyon bölmesi `md` kırılma noktasının altında gizlenir; form bu durumda tam genişliği kaplar. Yardımcı bileşenler olan `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) ve `AuthSplitContent` (`children` / `maxWidth` / `sx`), özel bir bölünmüş ekran kurgulamanıza olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca yardım bağlantılı bir üst bilgiye sahip minimal kabuk — hata sayfaları (404 / 500), bakım sayfaları veya kompakt kimlik doğrulama formları için.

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

`compact` etkinleştirildiğinde içerik `448px` genişliğinde bir sütunda ortalanır; aksi takdirde bir `<Container maxWidth={maxWidth}>` bileşenini doldurur. Yardımcı bileşen: yalnızca kompakt sarmalayıcı için `SimpleCompactContent` (`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`, sizin için bir `LayoutProvider` bağlar. Yalnızca temel yapı taşlarından özel bir pano tarzı kabuk oluşturduğunuzda ve düzen yapılandırması ile gezinme durumuna erişmeniz gerektiğinde doğrudan kullanın.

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

`LayoutConfig` şunları içerir: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` ve `compactLayout`.

### Hook'lar {#hooks}

| Hook | Döndürdüğü |
| ---- | ----------- |
| `useLayoutContext()` | Tam bağlam: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Bir `LayoutProvider` dışında hata fırlatır. |
| `useLayoutConfig()` | Yalnızca geçerli `LayoutConfig`. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` için `true`. |
| `useTopnavVisible()` | `'topnav'` / `'combo'` için `true`. |
| `useNavActive(pathname)` | Belirli bir pathname için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` değerini geçin). |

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

Hazır kabukların hiçbiri uygun olmadığında, temel yapı taşlarından kendi kabuğunuzu oluşturun. Bir `<CoreLayout>` yoktur — `LayoutSection` kök kapsayıcıdır, `HeaderSection` slot tabanlı üst bilgidir ve `MainSection` iç boşluklu bir `<main>` öğesidir.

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
| `sidebarSection` | `ReactNode` | Mevcut olduğunda esnek bir kenar çubuğu + ana içerik satırı render eder |
| `footerSection` | `ReactNode` | Ana sütunun en altında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` + `sx` alır (iç boşluklu `<main>` esnek sütunu).

### `HeaderSection` {#headersection}

Kaydırma bulanıklığı/yükselti efektine sahip, yapışkan, slot tabanlı bir `AppBar`. Pano ve bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır; tek başına da kullanılabilir.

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

Tamamlayıcı `HeaderToolbar` (`children` / `sx`), `AppBar` sarmalayıcısı olmayan yalın araç çubuğudur.

### `UserMenu` {#usermenu}

Üst bilginin `rightArea` bölümü için tasarlanmış, avatar tetikleyicili hesap açılır menüsü.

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

## Tek bir uygulamada düzenleri bir arada kullanma {#mixing-layouts-in-one-app}

Düzenler yalnızca rota öğesi sarmalayıcılarıdır — geri kalanını react-router 7 halleder:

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

(`ConsoleShell`, bu sayfanın başında gösterilen `DashboardLayout` sarmalayıcısıdır; eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bkz. {#see-also}

- [Bloklar](./blocks.md) — genellikle düzenlerin içinde yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk belirteçleri
