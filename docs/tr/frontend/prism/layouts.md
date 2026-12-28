---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Yerleşimler"
description: "DashboardLayout + üç kimlik doğrulama yerleşimi + temel yerleşim yapı taşları."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Yerleşimler {#layouts}

Yerleşimler sayfa kabuğu (page-shell) bileşenleridir — dış çerçeveyi (kenar çubuğu, üst bilgi, alt bilgi) yönetir ve rota içeriğinizi (genellikle bir react-router `<Outlet />` bileşeni) ilgili alana yerleştirirler.

Her şey **tek bir** alt yol olan `@omnitron-dev/prism/layouts` altında bulunur.
`/layouts/dashboard`, `/layouts/auth` veya `/layouts/core` gibi derin içe aktarımlar (deep import) **yoktur** — paketin `exports` haritası yalnızca `./layouts` yolunu tanımlar, bu nedenle derin içe aktarımlar çözümlenmez.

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

| Dışa Aktarım | Açıklama |
| ------ | ---------- |
| `DashboardLayout` | Tam uygulama kabuğu — yan gezinme / üst gezinme / birleşik gezinme + üst bilgi + içerik |
| `DashboardContent` | Pano `<main>` alanı içinde kullanılmak üzere dolgulu (padded) içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından render edilir) |
| `AuthCenteredLayout` | Kart merkezli kimlik doğrulama kabuğu (oturum açma / kayıt olma / parola sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekranlı kimlik doğrulama kabuğu (görsel + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama / hata / bakım kabuğu |
| `LayoutProvider` | Yerleşim yapılandırmasını ve gezinme durumunu tutan bağlam sağlayıcısı (context provider) |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal temel bileşenler |
| `HeaderSection` / `HeaderToolbar` | Yuva (slot) tabanlı yapışkan üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` alanı için avatar tetikleyicili hesap açılır menüsü |

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca bir
`AuthLayoutProps` / `AuthLayoutVariant` _türü_ vardır) ve
`<CoreLayout>` da **yoktur** — minimal kabuk `LayoutSection` +
`HeaderSection` bileşenlerinden oluşturulur veya doğrudan `AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Tek bir uygulama `DashboardLayout` bileşeni kullanın ve korpus içerikleri,
belge gezinmesi, grafik dizinleri veya yönetim araçları için bunun içine
`PanelLayout` yerleştirin. Her panel bağımsız olarak daraltılabilir. Bir panel
daraltıldığında veya mobil çekmecesi açıldığında ana düzenleyici mount edilmiş
olarak kalır. Aynı bileşeni ve durumunu koruyarak kompakt gezinme sağlamak
için paneli bir fonksiyon olarak render edin. Düz bir React düğümü (node),
daraltıldığında gizlense bile mount edilmiş olarak kalır. Mobil çekmeceler
açılışlar arasında gövdelerini korur.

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
uygulamalar `useLocation().key` değerini geçebilir. Masaüstü tercihini
sıfırlamaz. Uygulama kenar çubuğu ve her iç içe panel türü için farklı
`persistKey` değerleri kullanın. Varsayılan masaüstü kesme noktası (breakpoint)
`md`, genişletilmiş genişlik 264 px ve yapışkan (sticky) kaydırma mesafesi
88 px'dir. Kompakt şerit (rail) 64 px genişliğindedir. Yüksekliği her iki
modda da aynıdır: varsayılan olarak `calc(100dvh - (offset + 24px))`. Grafik
gibi gömülü yüzeyler için `height` değerini; gerektiğinde de `collapsedWidth`,
`layoutQuery`, `width`, `offset` ve `sx` değerlerini geçersiz kılın. `DocSidebar`,
`compact` modunu, tam ipucu/erişilebilirlik etiketlerini, etkin hedef kimliğini
ve isteğe bağlı öğe `shortLabel` değerlerini destekler. Girdi durumlarını
korumak önemli olduğunda yardımcı arama denetimlerini unmount etmek yerine
gizleyin. Pano ve iç içe paneller `SidebarToggle` bileşenini ve temalı
`Scrollbar` bileşenini paylaşır; kaydırma çubuğu stilleri Prism'in CSS
temeli aracılığıyla iç içe taşma (overflow) bölgelerine de uygulanır. Hassas
işaretçilerde (fine pointer), kaydırma çubuğu tutamaçları bölge üzerinde
fareyle gezinildiğinde veya klavyeyle odaklanıldığında yerleşimi değiştirmeden
görünür hale gelir. Dokunmatik giriş yerel denetimleri görünür tutar; zorunlu
renkler (forced-colors) modu yerel renkleri ve boyutları korur.

Depolama hatası geri dönüşü (storage-failure fallback) dahil olmak üzere yerel
MUI denetimlerini ve paylaşılan Prism ayarlar deposunu kullanır. Mobil kesme
noktası geçildiğinde panel gövdesi yeniden mount edilebilir; kalıcı taslakları
ve arama durumunu sahip olan özelliğe (owning feature) taşıyın.

`DashboardLayout.labels`, gezinmeyi açma/kapama, daraltma/genişletme, ana
bölge işareti (main landmark) ve atlama bağlantısını (skip link) yerelleştirir.
`slotProps.main.id` ve `className`, uygulamanın odak ve parça (fragment)
gezinmesiyle bütünleşir. Mobil çekmecesi gerçek yönlendirici gezinmesinde
kapanır; daraltılmış hedefler erişilebilir adları ve `aria-current`
değerlerini korur. Herkese açık bir web sitesi ile bir çalışma alanı, tam
uygulamayı sınırlandırılmış bir pazarlama kapsayıcısının içine yerleştirmek
yerine ayrı kabuklar render etmelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğu. Alt öğelerini bir
[`LayoutProvider`](#layoutprovider) içine sarar ve `initialConfig.navigationMenuType`
(varsayılan olarak `'sidenav'`) tarafından yönlendirilen şekilde bir üst bilgi
ile birlikte bir yan gezinme, bir üst gezinme veya her ikisini birden render eder.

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

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"` ayarını yapın. Kabuk `100dvh` kullanır, üst bilgisini ve alt bilgisini kullanılabilir yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (hidden overflow) verir. Alt öğeler `minHeight: 0` ve `minWidth: 0` ile esnek boyutlandırma (flex sizing) kullanmalıdır; kaydırmayı ise buna sahip olan panelin üzerine koyun. Aynı kabuk içinde sıradan sayfaları kaydırmak için `slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan `document` modu, diğer uygulamalar için normal sayfa kaydırmasını korur.

### Proplar {#props}

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı veya kaydırmayı panellerin yönettiği görünüm alanı (viewport) sınırlı kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Yuva başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Yan gezinmede (ve mobil üst bilginin sol yuvasında) gösterilen logo |
| `compactLogo` | `ReactNode` | — | Daraltılmış / mini gezinme şeritlerinde gösterilen kompakt logo |
| `labels` | `Partial<DashboardLabels>` | — | Kabuk gezinme denetimleri için yerelleştirilmiş erişilebilir etiketler |
| `footer` | `ReactNode` | — | Ana sütunun altında render edilir |
| `sidenavFooter` | `ReactNode` | — | Yan gezinmenin içine sabitlenen alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü yan gezinmenin görüneceği ve mobil çekmece/menü düğmesinin gizleneceği kesme noktası (bu nokta ve üzerinde) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç yerleşim yapılandırması (gezinme türü, yan gezinme varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, yan gezinmenin daraltılmış durumu bu anahtar altında `localStorage` içine kaydedilir. Her yerleşim için benzersiz bir anahtar kullanın (örn. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`, `HeaderSection` bileşenine iletilir; `main`, `{ id, className, sx, disablePadding, maxWidth }` kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` adında proplar **yoktur**. Üst bilgi
`headerSlots` aracılığıyla oluşturulur; logo `logo` üzerinden geçilir;
gezinme `navData` kullanır ve gezinme öğelerinin görünürlüğü öğe bazında
`allowedRoles` / `allowedPermissions` ile ifade edilir (bkz. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir yan gezinme etkin olduğunda `DashboardLayout`, `layoutQuery` altında
üst bilginin `leftArea` alanına bir hamburger `<IconButton>` ekler (bu düğme
mobil çekmeceyi açıp kapatır). Bunu kendiniz eklemenize gerek yoktur —
`headerSlots.leftArea` içinde geçtiğiniz her şey bunun **ardından** render edilir.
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

Kenar çubuğu ve üst gezinme, geçerli yol adı (pathname) için ilgili bölümü vurgular. Prism 0.4.15'ten itibaren dahili bir bağlantı bir filtre veya parça (fragment) taşıyabilir ve yine de bölümünü etkin olarak işaretleyebilir. Örneğin `/projects/reports/apps?stack=dev` bağlantısı `/projects/reports/apps/dev/api` üzerinde vurgulu kalır.

- **Tam eşleşme (Exact match)** sorguyu, parçayı ve sondaki eğik çizgiyi kaldırdıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`** varsayılan olarak alt yolları da eşleştirir. Bir alt bölümü açtığınızda vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`** alternatif bir URL için düz metin (literal) bir önek ekler. `/communities` adresindeki bir girdi, `/c/opensource` üzerinde etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu öneki `/calendar` yolundan ayırır.

`children` içeren öğeler satır içi genişletilebilir gruplar olarak render edilir;
alt öğelerinden biri etkin olduğunda üst öğe vurgulu kalır.

### Davranış {#behaviour}

- **Gezinme türü** — `initialConfig.navigationMenuType`; `'sidenav'`
  (varsayılan), `'topnav'` veya `'combo'` (her ikisi) seçeneklerini belirler.
  Sidenav ve combo `Sidenav` + `MobileSidenav` bileşenlerini; topnav ve combo
  ise `Topnav` çubuğunu render eder.
- **Yan gezinme varyantları** — `initialConfig.sidenavVariant`; `'default'`,
  `'mini'` veya `'stacked'` değerlerini alır; genişlikler `DRAWER_WIDTHS`
  sabitinden gelir (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`).
- **Duyarlılık (Responsive)** — `layoutQuery` ve üzerinde masaüstü `Sidenav`
  görünür ve ana içerik çekmece genişliği kadar kaydırılır; altında ise kenar
  çubuğu, üst bilgiye eklenen menü düğmesiyle açılıp kapatılan bir `MobileSidenav`
  çekmecesine dönüşür. `MobileSidenav`, kesme noktalarını `useTheme()` üzerinden
  çözümler (özel bir temayla veya varsayılan MUI temasıyla çalışır) ve görünüm
  alanı `layoutQuery` genişliğine ulaştığında ya da rota değiştiğinde açık
  olan çekmeceyi hemen kapatır (`transitionDuration: 0`, modal odak tuzağını
  ve gövde kaydırma kilidini serbest bırakarak).
- **Daraltma kalıcılığı** — daraltma durumunu değiştirmek `persistKey` altında
  ayarlar deposuna kaydedilir (ve mount sırasında geri yüklenir). `persistKey`
  olmadan daraltma yalnızca bellek içinde tutulur.
- **Erişilebilirlik** — `#main-content` hedefine giden bir `SkipLink`, bir
  `role="main"` bölge işareti ve üst bilgi / gezinme için ARIA etiketleri render eder.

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

### Yerleşim yoğunluğu {#layout-density}

Yoğunluk bir yerleşim prop'u değil, Prism'in ayarlar deposundaki bir ayardır —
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
oluşur. Tablolar, listeler ve formlar buna tema boşluk belirteçleri (spacing
tokens) aracılığıyla yanıt verir.

## Kimlik doğrulama düzenleri {#auth-layouts}

Üç adet kimlik doğrulama kabuğu (auth shell) bulunur. Bunlar ortak bir yardım bağlantısı üstbilgisi desenini paylaşır ancak formun çerçevelenme biçiminde farklılık gösterir. Hiçbiri `LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir gradyan üzerinde kart merkezli form — oturum açma, kayıt olma, parola sıfırlama ve doğrulama ekranları için varsayılandır.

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

Tamamlayıcı bileşen: `AuthCenteredContent` — kendi ortalanmış kabuğunuzu oluşturmak için tek başına kullanılabilen kart sarmalayıcısı (`children`, `maxWidth = 420`, `sx`).

### `<AuthSplitLayout>` {#authsplitlayout}

Bölünmüş ekran: solda markalı illüstrasyon bölmesi (`md` kırılma noktasının altında gizlenir), sağda form yer alır. Üstbilgide yerleşik bir yardım bağlantısı içerir.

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

İllüstrasyon bölmesi `md` kırılma noktasının altında gizlenir; bu durumda form tüm genişliği kaplar. Tamamlayıcı bileşenler olan `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) ve `AuthSplitContent` (`children` / `maxWidth` / `sx`), özel bir bölünmüş düzen kurmanıza olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca bir yardım bağlantısı üstbilgisine sahip minimal kabuk — hata sayfaları (404 / 500), bakım sayfaları veya kompakt kimlik doğrulama formları için uygundur.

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

`compact` etkinleştirildiğinde içerik `448px` genişliğinde bir sütunda ortalanır; aksi halde `<Container maxWidth={maxWidth}>` alanını doldurur. Tamamlayıcı bileşen: yalnızca kompakt sarmalayıcı için `SimpleCompactContent` (`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` sizin yerinize bir `LayoutProvider` bağlar. Bunu yalnızca çekirdek yapı taşlarından özel bir kontrol paneli benzeri kabuk oluştururken ve düzen yapılandırması ile gezinme durumuna erişmeniz gerektiğinde doğrudan kullanın.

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

| Hook | Dönüş Değeri |
| ---- | ------------ |
| `useLayoutContext()` | Tam bağlam: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Bir `LayoutProvider` dışında çağrıldığında hata fırlatır. |
| `useLayoutConfig()` | Yalnızca mevcut `LayoutConfig`. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` için `true`. |
| `useTopnavVisible()` | `'topnav'` / `'combo'` için `true`. |
| `useNavActive(pathname)` | Belirtilen `pathname` için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` değerini geçin). |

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

## Çekirdek yapı taşları (özel kabuklar) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Hazır kabukların hiçbiri ihtiyacınızı karşılamadığında, çekirdek yapı taşlarından kendi düzeninizi oluşturun. `<CoreLayout>` diye bir bileşen yoktur — `LayoutSection` kök kapsayıcı, `HeaderSection` slot tabanlı üstbilgi ve `MainSection` iç boşluklu (padded) bir `<main>` öğesidir.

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
| `sidebarSection` | `ReactNode` | Mevcut olduğunda esnek (flex) kenar çubuğu + ana satır render eder |
| `footerSection` | `ReactNode` | Ana sütunun en altında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` + `sx` alır (iç boşluklu `<main>` esnek sütun).

### `HeaderSection` {#headersection}

Kaydırmada bulanıklaştırma/yükseltme (scroll blur/elevation) efektine sahip, yapışkan (sticky) ve slot tabanlı bir `AppBar`. Dashboard düzenleri ile bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır; tek başına da kullanılabilir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | slot başına `SxProps` + `container` | — | Her slotu stillendirir |
| `disableSticky` | `boolean` | `false` | `position="static"` kullanır |
| `disableOffset` | `boolean` | `false` | Kaydırma bulanıklaştırma arka plan katmanını devre dışı bırakır |
| `disableElevation` | `boolean` | `false` | Kaydırma gölgesini devre dışı bırakır |
| `containerized` | `boolean` | `false` | Araç çubuğunu maksimum genişlikli bir `Container` içine sarar |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` etkinken kapsayıcı genişliği |
| `sx` | `SxProps<Theme>` | — | — |

Tamamlayıcı `HeaderToolbar` (`children` / `sx`), `AppBar` sarmalayıcısı olmadan yalın araç çubuğunu sağlar.

### `UserMenu` {#usermenu}

Üstbilginin `rightArea` alanı için tasarlanmış, avatar ile tetiklenen hesap açılır menüsü.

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

Her `UserMenuItem` nesnesi `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` biçimindedir.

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

(`ConsoleShell`, bu sayfanın en üstünde gösterilen `DashboardLayout` sarmalayıcısıdır; eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — düzenlerin içinde sıkça yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk token'ları
