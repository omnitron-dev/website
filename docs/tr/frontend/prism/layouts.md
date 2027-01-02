---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Düzenler"
description: "DashboardLayout + üç kimlik doğrulama düzeni + çekirdek düzen yapı taşları."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "9fbc833a814d1296"
---

# Düzenler {#layouts}

Düzenler sayfa kabuğu bileşenleridir — çerçeveyi (kenar çubuğu, üst bilgi,
alt bilgi) yönetir ve rota içeriğinizi (genellikle bir
react-router `<Outlet />`) yerleştirir.

Her şey **tek** bir alt yol altında toplanmıştır: `@omnitron-dev/prism/layouts`.
`/layouts/dashboard`, `/layouts/auth` veya
`/layouts/core` şeklinde derin içe aktarımlar **yoktur** — paketin `exports` eşlemesi yalnızca
`./layouts` tanımlar, bu nedenle derin içe aktarımlar çözümlenmez.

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

| Dışa Aktarım | Ne işe yarar |
| ------------ | ------------ |
| `DashboardLayout` | Tam uygulama kabuğu — kenar gezinme / üst gezinme / karma + üst bilgi + içerik |
| `DashboardContent` | Pano `<main>` alanı içinde kullanılmak üzere iç boşluklu içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından işlenir) |
| `AuthCenteredLayout` | Kart merkezli kimlik doğrulama kabuğu (giriş / kayıt / sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekranlı kimlik doğrulama kabuğu (görsel + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama / hata / bakım kabuğu |
| `LayoutProvider` | Düzen yapılandırmasını ve gezinme durumunu tutan bağlam sağlayıcısı |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal temel bileşenler |
| `HeaderSection` / `HeaderToolbar` | Yuva tabanlı yapışkan üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` alanı için avatar tetiklemeli hesap açılır menüsü |
| `LayoutGlobalStyles` | Genel düzen CSS değişkeni yardımcısı (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav`, `'topnav'` ve `'combo'` modları için `DashboardLayout` tarafından işlenen
dahili bir bileşendir ve `@omnitron-dev/prism/layouts` üzerinden dışa aktarılmaz.)

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca bir
`AuthLayoutProps` / `AuthLayoutVariant` _türü_ vardır) ve
`<CoreLayout>` **yoktur** — minimal kabuk `LayoutSection` +
`HeaderSection` bileşenlerinden oluşturulur veya doğrudan `AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Tek bir uygulama `DashboardLayout` bileşeni kullanın ve korpus içerikleri,
belge gezinmesi, grafik dizinleri veya yönetim araçları için içine `PanelLayout` yerleştirin.
Her panel bağımsız olarak daraltılabilir. Bir panel daraltıldığında veya mobil
çekmecesi açıldığında ana düzenleyici bağlı (mounted) kalır. Aynı bileşeni ve durumunu
koruyarak kompakt bir gezinme sunmak için paneli bir fonksiyon olarak işleyin.
Düz bir React düğümü daraltıldığında bağlı kalır ancak gizlenir. Mobil çekmeceler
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

`PanelLayout` bir yönlendirici (router) gerektirmez. `navigationKey`, ana bileşen
seçimi değiştirdikten sonra mobil çekmeceyi kapatır; rota tabanlı uygulamalar
`useLocation().key` değerini geçebilir. Masaüstü tercihini sıfırlamaz. Uygulama
kenar çubuğu ve her bir iç içe panel türü için farklı `persistKey` değerleri kullanın.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (zorunlu) | İkincil gezinme içeriği |
| `title` | `string` | — (zorunlu) | Panel üst bilgisi ve mobil çekmece başlığı |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (zorunlu) | Erişilebilir denetim etiketleri |
| `children` | `ReactNode` | — (zorunlu) | Ana çalışma alanı içeriği |
| `defaultCollapsed` | `boolean` | `false` | Masaüstünde başlangıç daraltılma durumu |
| `persistKey` | `string` | — | İsteğe bağlı ayar deposu kalıcılık anahtarı |
| `navigationKey` | `string` | — | Değiştiğinde mobil çekmeceyi kapatır |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Genişletilmiş ve kompakt şerit genişlikleri (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Grafik gibi gömülü yüzeyler için geçersiz kılma |
| `layoutQuery` | `Breakpoint` | `'md'` | Kalıcı şerit ile mobil çekmece arasındaki masaüstü kırılma noktası |
| `offset` | `number` | `88` | Yapışkan üst boşluk değeri (px) |
| `sx` | `SxProps<Theme>` | — | Dış kapsayıcı stilleri |

`DocSidebar`; `compact` modunu, tam ipucu/erişilebilirlik etiketlerini,
etkin hedef kimliğini ve isteğe bağlı öğe `shortLabel` değerlerini destekler.
Giriş durumunun korunması önemli olduğunda yardımcı arama denetimlerini
kaldırmak (unmount) yerine gizleyin. Pano ve iç içe paneller `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) ile temalı `Scrollbar` bileşenini paylaşır;
kaydırma çubuğu stillendirmesi Prism'in CSS taban çizgisi aracılığıyla iç içe taşma
bölgelerine de uygulanır. Hassas işaretçilerde (fine pointer) kaydırma tutamaçları,
düzeni değiştirmeden bölge içinde üzerine gelindiğinde veya klavye odağı alındığında
görünür olur. Dokunmatik giriş yerleşik denetimleri görünür tutar; zorunlu renkler
(forced-colors) modu ise yerel renkleri ve boyutları korur.

Depolama hatası yedeklemesi dahil olmak üzere yerel MUI denetimlerini ve
paylaşılan Prism ayar deposunu kullanır. Mobil kırılma noktası geçildiğinde panel gövdesi
yeniden bağlanabilir (remount); kalıcı taslakları ve arama durumunu sahip olan özelliğe taşıyın.

`DashboardLayout.labels`; gezinmeyi açma/kapatma, daraltma/genişletme, ana işaret
noktası (landmark) ve atlama bağlantısı metinlerini yerelleştirir. `slotProps.main.id` ve
`className`, uygulamanın odak ve parça (fragment) gezinmesiyle bütünleşir. Mobil çekmecesi
gerçek yönlendirici gezinmesi gerçekleştiğinde kapanır; daraltılmış hedefler erişilebilir
adları ve `aria-current` değerlerini korur. Herkese açık bir web sitesi ve bir çalışma alanı,
tam uygulamayı sınırlı bir pazarlama kapsayıcısının içine yerleştirmek yerine ayrı
kabuklar işlemelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğudur. Alt öğelerini bir
[`LayoutProvider`](#layoutprovider) içine sarar ve bir üst bilginin yanında
`initialConfig.navigationMenuType` (varsayılan olarak `'sidenav'`) tarafından
belirlenen bir yan gezinme çubuğu (sidenav), üst gezinme çubuğu (topnav) veya
her ikisini birden render eder.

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

### Sınırlı çalışma alanları {#bounded-workspaces}

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"` ayarlayın. Kabuk `100dvh` kullanır, üst ve alt bilgisini kullanılabilir yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (hidden overflow) verir. Alt öğeler `minHeight: 0` ve `minWidth: 0` ile flex boyutlandırması kullanmalıdır; kaydırmayı (scrolling) sahibi olan panele koyun. Aynı kabuk içinde sıradan sayfaları kaydırmak için `slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan `document` modu, diğer uygulamalar için normal sayfa kaydırmasını korur.

### Prop'lar {#props}

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı ya da panellerinin kaydırmayı kendi yönettiği viewport ile sınırlı kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Slot başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Masaüstü sidenav'da ve mobil çekmece (drawer) üst bilgisinin içinde gösterilen logo (üst bilgi çubuğunda logo göstermek için `headerSlots.leftArea` geçirin) |
| `compactLogo` | `ReactNode` | — | Daraltılmış / mini gezinme raylarında gösterilen kompakt logo |
| `labels` | `Partial<DashboardLabels>` | — | Kabuk gezinme denetimleri için yerelleştirilmiş erişilebilir etiketler |
| `footer` | `ReactNode` | — | Ana sütunun en altında render edilir |
| `sidenavFooter` | `ReactNode` | — | Sidenav içinde sabitlenmiş alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü sidenav'ın göründüğü ve mobil çekmece/menü düğmesinin gizlendiği kırılma noktası (ve üzeri) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç yerleşim yapılandırması (gezinme türü, sidenav varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, sidenav daraltılma durumu bu anahtar altında `localStorage` içinde kalıcı olarak saklanır. Her yerleşim için benzersiz bir anahtar kullanın (ör. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`, `HeaderSection` bileşenine iletilir; `main`, `{ id, className, sx, disablePadding, maxWidth }` kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` /
`defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`
prop'ları **yoktur**. Üst bilgi `headerSlots` üzerinden oluşturulur, logo
`logo` üzerinden verilir ve gezinme `navData` kullanır. `DashboardLayout`
bileşenine geçirmeden önce `navData` verisini rol/izin görünürlüğüne göre
önceden filtreleyin (varsayılan `Sidenav` / `Topnav` öğeleri `allowedRoles`
veya `allowedPermissions` alanlarını otomatik olarak değerlendirmez; bkz.
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir sidenav etkinken `DashboardLayout`, `layoutQuery` altındaki ekranlarda
üst bilginin `leftArea` alanına bir hamburger `<IconButton>` ekler (mobil
çekmeceyi açıp kapatır). Bunu kendiniz eklemenize gerek yoktur —
`headerSlots.leftArea` içinde geçirdiğiniz her şey bunun **ardından** render
edilir.
:::

### `LayoutNavData` {#layoutnavdata}

Gezinme, her biri isteğe bağlı bir alt başlık (`subheader`) ve öğe listesi
içeren **bölümlerden** oluşur:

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

Kenar çubuğu ve üst gezinme, geçerli yol adı (pathname) için ilgili bölümü vurgular. Prism 0.4.15'ten itibaren bir dahili bağlantı filtre veya fragment taşıyabilir ve yine de kendi bölümünü etkin olarak işaretleyebilir. Örneğin, `/projects/reports/apps?stack=dev` bağlantısı `/projects/reports/apps/dev/api` üzerinde vurgulu kalır.

- **Tam eşleşme (Exact match)**, sorgu (query), fragment ve sondaki eğik çizgi kaldırıldıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`**, varsayılan olarak alt yolları da eşleştirir. Bir alt bölüm açıldığında vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`**, alternatif bir URL için bire bir (literal) bir önek ekler. `/communities` adresindeki bir girdi, `/c/opensource` üzerinde etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu öneki `/calendar` yolundan ayırır.
- **`current`** (`'page' | 'location' | false`), yönlendirici (router) tarafından çözümlenen seçimin yerleşik yol eşleşmesini geçersiz kılmasına (ve `aria-current` ayarlamasına) `Sidenav`, `MobileSidenav` ve `Topnav` genelinde tutarlı biçimde olanak tanır.
- **`LayoutNavSection.collapsible: true`**, `Sidenav` ve `MobileSidenav` içinde bir `subheader` tanımlayan etkin olmayan çok öğeli bölümleri katlar (açıklık durumunu `LayoutContext` içinde paylaşır); etkin bölüm, tek öğeli bölümler ve yalnızca simge içeren kompakt ray açık kalır.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ve `external` alanları
`v0.4.48` sürümünde `LayoutNavItem` üzerinde tür düzeyinde meta veri
alanlarıdır: yerleşik `Sidenav`, `MobileSidenav` ve `Topnav` öğe render
edicileri düz öğeler render eder ve `children` alanını genişletmez,
`allowedRoles`/`allowedPermissions` alanlarını değerlendirmez veya
`badge`/`external` özniteliklerini otomatik olarak render **etmez**.
`DashboardLayout` bileşenine geçirmeden önce `navData` verisini kullanıcının
rollerine/izinlerine göre önceden filtreleyin ya da iç içe genişletilebilir
gruplara ihtiyaç duyduğunuzda `renderNavItem` ve `useNavActive(pathname).isNestedActive`
ile özel bir `Sidenav` oluşturun.

### Davranış {#behaviour}

- **Gezinme türü** — `initialConfig.navigationMenuType`, `'sidenav'`
  (varsayılan), `'topnav'` veya `'combo'` (her ikisi) seçeneklerinden birini
  seçer. `sidenav` ve `combo` modları `Sidenav` + `MobileSidenav` render eder;
  `topnav` ve `combo` modları `Topnav` çubuğunu render eder.
- **Sidenav varyantları** — `initialConfig.sidenavVariant` değeri `'default'`,
  `'mini'` veya `'stacked'` olabilir; genişlikler `DRAWER_WIDTHS` içinden
  gelir (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). `v0.4.48` sürümünde `'stacked'` yalnızca çekmece
  genişliğini ayarlar (iki sütunlu ikincil bir ray render etmez).
- **Duyarlı (Responsive)** — `layoutQuery` ve üzerinde masaüstü `Sidenav`
  görünür ve ana içerik çekmece genişliği kadar kaydırılır; bunun altında
  kenar çubuğu, eklenen üst bilgi menü düğmesiyle açılıp kapanan bir
  `MobileSidenav` çekmecesine dönüşür. `MobileSidenav`, kırılma noktalarını
  `useTheme()` üzerinden çözümler (ister özel bir temayla ister varsayılan MUI
  temasıyla çalışır); viewport `layoutQuery` genişliğine çıktığında veya
  `prefers-reduced-motion` etkin olduğunda `transitionDuration: 0` ile
  kapanır (modal odak tuzağını ve gövde kaydırma kilidini hemen serbest
  bırakır) ve mobil rota değişikliklerinde normal şekilde kapanır.
- **Daraltma kalıcılığı** — daraltma durumunun değiştirilmesi `persistKey`
  altında ayarlar deposuna kalıcı olarak kaydedilir (ve mount sırasında geri
  yüklenir). `persistKey` olmadan daraltma yalnızca bellek içinde tutulur.
- **Erişilebilirlik** — `#main-content` hedefine giden bir `SkipLink`, bir
  `role="main"` işaretçisi (landmark) ve üst bilgi / gezinme için ARIA
  etiketleri render eder.

### `DashboardContent` {#dashboardcontent}

Pano `<main>` öğesi içinde render edilen içerik için isteğe bağlı dolgulu
sarmalayıcıdır (`slotProps.main` geçirmediğinizde kullanışlıdır):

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

Yoğunluk, bir yerleşim prop'u değil, Prism ayarlar deposundaki bir ayardır —
`useSettingsStore` ile okuyup yazın:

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

`ComponentDensity` değerleri `'compact' | 'standard' | 'comfortable'` şeklindedir.
Tablolar, listeler ve formlar tema boşluk belirteçleri (spacing tokens)
aracılığıyla buna yanıt verir.

## Kimlik doğrulama yerleşimleri {#auth-layouts}

Üç adet kimlik doğrulama (auth) kabuğu vardır. `AuthSplitLayout` ve
`AuthSimpleLayout` bir yardım bağlantısı üst bilgisini (`showHelp`, `helpUrl`,
`helpText`, `settingsButton`) paylaşırken, `AuthCenteredLayout` yalnızca
isteğe bağlı bir köşe logosu ve ortalanmış bir kart render eder. Hiçbiri bir
`LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir degrade üzerinde karta ortalanmış form — oturum açma / kayıt olma /
sıfırlama / doğrulama için varsayılandır.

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

Eşlik eden bileşen: `AuthCenteredContent` — kendi ortalanmış kabuğunuzu
oluşturmak için tek başına kullanılabilen bir kart sarmalayıcısı (`children`,
`maxWidth = 420`, `sx`).

### `<AuthSplitLayout>` {#authsplitlayout}

Bölünmüş ekran: solda markalı illüstrasyon bölmesi (`md` altında gizlenir),
sağda form. Üst bilgide yerleşik bir yardım bağlantısı içerir.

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

İllüstrasyon bölmesi `md` kırılma noktasının altında gizlenir; ardından form
tam genişliği kaplar. Eşlik eden `AuthSplitIllustration` (`title` / `subtitle`
/ `illustration` / `sx`) ve `AuthSplitContent` (`children` / `maxWidth` / `sx`)
bileşenleri özel bir bölünmüş yerleşim birleştirmenize olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca bir yardım bağlantısı üst bilgisine sahip minimalist kabuk — hata
sayfaları (404 / 500), bakım sayfaları veya kompakt kimlik doğrulama formları
içindir.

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

`compact` etkinken içerik `448px` genişliğinde bir sütunda ortalanır; aksi
halde bir `<Container maxWidth={maxWidth}>` öğesini doldurur. Eşlik eden
bileşen: yalnızca kompakt sarmalayıcı için `SimpleCompactContent` (`children` /
`sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` sizin için bir `LayoutProvider` bağlar (mount eder). Bunu
doğrudan yalnızca temel yapı taşlarından pano benzeri özel bir kabuk
oluşturduğunuzda ve yerleşim yapılandırması + gezinme durumuna erişmeniz
gerektiğinde kullanın.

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

`LayoutConfig` şunları tutar: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` ve `compactLayout`.

### Hook'lar {#hooks}

| Hook | Dönüş Değeri |
| ---- | ------------ |
| `useLayoutContext()` | Tam bağlam: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Bir `LayoutProvider` dışında hata fırlatır. |
| `useLayoutConfig()` | Yalnızca geçerli `LayoutConfig`. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` için `true`. |
| `useTopnavVisible()` | `'topnav'` / `'combo'` için `true`. |
| `useNavActive(pathname)` | Belirli bir yol adı (pathname) için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` geçirin). |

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

Önceden hazırlanmış kabukların hiçbiri ihtiyacınızı karşılamadığında, temel yapı taşlarından kendi kabuğunuzu oluşturabilirsiniz. `<CoreLayout>` diye bir bileşen yoktur — kök kapsayıcı `LayoutSection` bileşenidir (`children` içeriği için zaten `<Box component="main">` render eder) ve slot tabanlı üst bilgi bileşeni `HeaderSection` olarak sunulur. `MainSection` da dolgu (padding) uygulanmış bir `<Box component="main">` render eder; bu nedenle `<MainSection>` bileşenini `<LayoutSection>` içine yerleştirmek yerine (aksi halde iç içe `<main>` landmark öğeleri oluşur), `LayoutSection` dışında bağımsız bir alternatif `<main>` landmark öğesi olarak kullanın.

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

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `headerSection` | `ReactNode` | Üst kısımda render edilir |
| `sidebarSection` | `ReactNode` | Mevcut olduğunda esnek (flex) bir kenar çubuğu + ana içerik satırı render eder |
| `footerSection` | `ReactNode` | Ana sütunun alt kısmında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` ve `sx` alır (dolgulu `<main>` esnek sütunu).

### `HeaderSection` {#headersection}

Kaydırma sırasında bulanıklaştırma/yükselti (elevation) efekti sunan, yapışkan (sticky) ve slot tabanlı bir `AppBar` bileşenidir. Pano (dashboard) ile bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır; tek başına da kullanılabilir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | her slot için `SxProps` + `container` + `toolbar` | — | Her slotu, kapsayıcıyı (`container`) veya araç çubuğunu (`toolbar`) stillendirin |
| `disableSticky` | `boolean` | `false` | `position="static"` kullanır |
| `disableOffset` | `boolean` | `false` | Kaydırma bulanıklığı arka plan katmanını devre dışı bırakır |
| `disableElevation` | `boolean` | `false` | Kaydırma gölgesini devre dışı bırakır |
| `containerized` | `boolean` | `false` | Araç çubuğunu maksimum genişlikli bir `Container` içine sarar |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` etkin olduğunda kapsayıcı genişliği |
| `sx` | `SxProps<Theme>` | — | — |

Tamamlayıcı `HeaderToolbar` (`children` / `sx`) bileşeni, `AppBar` sarmalayıcısı olmadan yalın araç çubuğunu sağlar.

### `UserMenu` {#usermenu}

Üst bilginin `rightArea` alanı için tasarlanmış, avatar ile tetiklenen hesap açılır menüsüdür.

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Her `UserMenuItem` nesnesi `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` yapısındadır.

## Tek bir uygulamada farklı düzenleri birleştirme {#mixing-layouts-in-one-app}

Düzenler yalnızca rota elemanı (route-element) sarmalayıcılarıdır — geri kalanını react-router 7 halleder. `@omnitron-dev/prism/auth` (veya `@omnitron-dev/prism/blocks`) paketinden `AuthGuard` ve `GuestGuard` kullanırken kendi `useAuth` hook'unuzu geçirin; bunun yerine `@omnitron-dev/netron-react/auth` paketinden bağlama (context) bağlı koruyucuları içe aktarırsanız, `useAuth` otomatik olarak `<AuthProvider>` üzerinden okunur:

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

(`ConsoleShell`, bu sayfanın başında gösterilen `DashboardLayout` sarmalayıcısıdır; eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bkz. {#see-also}

- [Bloklar](./blocks.md) — düzenlerin içinde sıkça yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk (spacing) belirteçleri
