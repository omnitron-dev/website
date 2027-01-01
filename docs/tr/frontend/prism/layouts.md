---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Düzenler"
description: "DashboardLayout + üç kimlik doğrulama düzeni + temel düzen ilkelleri."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# Düzenler {#layouts}

Düzenler (layout'lar) sayfa kabuğu bileşenleridir — dış çerçeveyi (kenar çubuğu,
üst bilgi, alt bilgi) yönetir ve rota içeriğinizi (genellikle bir
react-router `<Outlet />`) içine yerleştirir.

Her şey **tek bir** alt yol altında, `@omnitron-dev/prism/layouts` içinde yer alır.
`/layouts/dashboard`, `/layouts/auth` veya `/layouts/core` gibi derin içe aktarımlar
**yoktur** — paketin `exports` eşlemesi yalnızca `./layouts` bildirir, bu nedenle
derin içe aktarımlar çözümlenmez.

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
| `DashboardLayout` | Tam uygulama kabuğu — yan gezinme / üst gezinme / karma + üst bilgi + içerik |
| `DashboardContent` | Pano `<main>` içinde kullanım için dolgulu içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından işlenir) |
| `AuthCenteredLayout` | Kart ortalı kimlik doğrulama kabuğu (giriş / kayıt / sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekran kimlik doğrulama kabuğu (illüstrasyon + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama/hata/bakım kabuğu |
| `LayoutProvider` | Düzen yapılandırmasını ve gezinme durumunu tutan bağlam sağlayıcısı |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal ilkeller |
| `HeaderSection` / `HeaderToolbar` | Yuva tabanlı sabit üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` alanı için avatar tetikleyicili hesap açılır menüsü |
| `LayoutGlobalStyles` | Genel düzen CSS değişken yardımcısı (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav`, `'topnav'` ve `'combo'` modları için `DashboardLayout` tarafından
işlenen dahili bir bileşendir ve `@omnitron-dev/prism/layouts` altından dışa aktarılmaz.)

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca `AuthLayoutProps` /
`AuthLayoutVariant` _türü_ vardır) ve `<CoreLayout>` da **yoktur** — minimal
kabuk `LayoutSection` + `HeaderSection` ile oluşturulur veya doğrudan
`AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Tek bir uygulama `DashboardLayout` bileşeni kullanın ve içine külliyat
içerikleri, belge gezinmesi, grafik dizinleri veya yönetim araçları için
`PanelLayout` yerleştirin. Her panel bağımsız olarak daraltılabilir. Bir panel
daraltıldığında veya mobil çekmecesi açıldığında ana düzenleyici bağlı (mounted)
kalır. Aynı bileşeni ve durumunu koruyarak kompakt gezinme sağlamak için paneli
bir fonksiyon olarak işleyin. Düz bir React düğümü daraltıldığında bağlı kalır
ancak gizlenir. Mobil çekmeceler açılışlar arasında gövdesini korur.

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

`PanelLayout` bir yönlendirici (router) gerektirmez. `navigationKey`, barındırıcı
seçimi değiştirdikten sonra mobil çekmeceyi kapatır; rota tabanlı uygulamalar
`useLocation().key` değerini geçebilir. Bu değer masaüstü tercihini sıfırlamaz.
Uygulama kenar çubuğu ve her bir iç içe panel türü için farklı `persistKey`
değerleri kullanın.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (zorunlu) | İkincil gezinme içeriği |
| `title` | `string` | — (zorunlu) | Panel başlığı ve mobil çekmece başlığı |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (zorunlu) | Erişilebilir denetim etiketleri |
| `children` | `ReactNode` | — (zorunlu) | Ana çalışma alanı içeriği |
| `defaultCollapsed` | `boolean` | `false` | Masaüstünde başlangıç daraltılma durumu |
| `persistKey` | `string` | — | İsteğe bağlı ayar deposu kalıcılık anahtarı |
| `navigationKey` | `string \| number` | — | Değiştiğinde mobil çekmeceyi kapatır |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Genişletilmiş ve kompakt ray genişlikleri (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Grafik gibi gömülü yüzeyler için geçersiz kılma |
| `layoutQuery` | `Breakpoint` | `'md'` | Kalıcı ray ile mobil çekmece arasındaki masaüstü kırılma noktası |
| `offset` | `number` | `88` | Sabit üst boşluk (px) |
| `sx` | `SxProps<Theme>` | — | Dış kapsayıcı için stiller |

`DocSidebar`; `compact` modunu, tam araç ipucu/erişilebilirlik etiketlerini,
etkin hedef kimliğini ve isteğe bağlı öğe `shortLabel` değerlerini destekler.
Girdi durumunu korumak önemli olduğunda yardımcı arama denetimlerini bağını
kesmek (unmount) yerine gizleyin. Pano ve iç içe paneller `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) ile temalı `Scrollbar`
bileşenini paylaşır; kaydırma çubuğu stillendirmesi Prism'in CSS taban çizgisi
üzerinden iç içe taşma bölgelerine de uygulanır. Hassas işaretçilerde (fine
pointer), kaydırma tutamaçları düzeni değiştirmeden bölge içinde üzerine
gelindiğinde veya klavye odağı alındığında görünür olur. Dokunmatik giriş
yerel denetimleri görünür tutar; zorunlu renkler (forced-colors) modu ise
yerel renkleri ve boyutları korur.

Depolama hatası yedeklemesi de dahil olmak üzere yerel MUI denetimlerini ve
paylaşılan Prism ayar deposunu kullanır. Mobil kırılma noktası geçilirken panel
gövdesi yeniden bağlanabilir (remount); kalıcı taslakları ve arama durumunu
ilgili özelliğin (feature) üst katmanına taşıyın.

`DashboardLayout.labels` gezinmeyi açma/kapama, daraltma/genişletme, ana
bölge (landmark) ve atlama bağlantısı metinlerini yerelleştirir.
`slotProps.main.id` ve `className` uygulamanın odak ve parça (fragment)
gezinmesiyle bütünleşir. Mobil çekmecesi gerçek yönlendirici gezinmesinde
kapanır; daraltılmış hedefler erişilebilir adlarını ve `aria-current`
değerlerini korur. Herkese açık bir web sitesi ve bir çalışma alanı, tam
uygulamayı sınırlı bir pazarlama kapsayıcısının içine yerleştirmek yerine
ayrı kabuklar işlemelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğu. Alt bileşenlerini bir
[`LayoutProvider`](#layoutprovider) içine sarar ve
`initialConfig.navigationMenuType` ayarına göre (varsayılan olarak `'sidenav'`)
bir üst bilgi ile birlikte bir yan gezinme çubuğu (sidenav), bir üst gezinme çubuğu (topnav) ya da her ikisini birden oluşturur.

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

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"` ayarlayın. Kabuk `100dvh` yüksekliğini kullanır, üst bilgiyi ve alt bilgiyi kullanılabilir yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (hidden overflow) verir. Alt bileşenler `minHeight: 0` ve `minWidth: 0` ile esnek boyutlandırma kullanmalıdır; kaydırmayı ise sorumluluğu üstlenen panele verin. Aynı kabuk içinde sıradan sayfaları kaydırmak için `slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan `document` modu, diğer uygulamalar için normal sayfa kaydırma davranışını korur.

### Prop'lar {#props}

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı veya panellerin kaydırmayı kendi üstlendiği görünüm alanıyla sınırlı kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Yuva başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Masaüstü yan gezinme çubuğunda ve mobil çekmece üst bilgisinin içinde gösterilen logo (üst bilgi çubuğunda logo göstermek için `headerSlots.leftArea` geçin) |
| `compactLogo` | `ReactNode` | — | Daraltılmış / mini gezinme şeritlerinde gösterilen kompakt logo |
| `labels` | `Partial<DashboardLabels>` | — | Kabuk gezinme denetimleri için yerelleştirilmiş erişilebilir etiketler |
| `footer` | `ReactNode` | — | Ana sütunun altında oluşturulur |
| `sidenavFooter` | `ReactNode` | — | Yan gezinme çubuğunun içine sabitlenmiş alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü yan gezinme çubuğunun gösterildiği ve mobil çekmece/menü düğmesinin gizlendiği kesme noktası (ve üzeri) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç düzeni yapılandırması (gezinme türü, yan çubuk varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, yan gezinme çubuğunun daraltılmış durumu bu anahtar altında `localStorage` içine kaydedilir. Her düzen için benzersiz bir anahtar kullanın (örn. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`, `HeaderSection` bileşenine iletilir; `main`, `{ id, className, sx, disablePadding, maxWidth }` alanlarını kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` prop'ları **yoktur**. Üst bilgi `headerSlots`
üzerinden oluşturulur, logo `logo` üzerinden geçirilir ve gezinme `navData`
kullanır. `navData` verisini `DashboardLayout` bileşenine geçmeden önce
rol/izin görünürlüğüne göre önceden filtreleyin (varsayılan `Sidenav` / `Topnav`
öğeleri `allowedRoles` veya `allowedPermissions` alanlarını otomatik olarak
değerlendirmez; bkz. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir yan gezinme çubuğu etkinken, `DashboardLayout` `layoutQuery` altındaki
ekranlarda üst bilginin `leftArea` alanına bir hamburger `<IconButton>`
ekler (bu düğme mobil çekmeceyi açıp kapatır). Bunu kendiniz eklemenize
gerek yoktur — `headerSlots.leftArea` içinde geçirdiğiniz her şey bu
düğmeden **sonra** oluşturulur.
:::

### `LayoutNavData` {#layoutnavdata}

Gezinme, her biri isteğe bağlı bir alt başlık ve bir öğe listesi içeren
**bölümlerin** bir listesidir:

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

Kenar çubuğu ve üst gezinme çubuğu, geçerli yol adı (`pathname`) için ilgili bölümü vurgular. Prism 0.4.15 itibarıyla bir dahili bağlantı, filtre veya parça (`fragment`) taşıyabilir ve yine de bölümünü etkin olarak işaretleyebilir. Örneğin, `/projects/reports/apps?stack=dev` bağlantısı `/projects/reports/apps/dev/api` yolunda da vurgulanmış kalır.

- **Tam eşleşme**, sorgu, parça ve sondaki eğik çizgi kaldırıldıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`**, varsayılan olarak alt yolları da eşleştirir. Bir alt bölüm açıldığında vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`**, alternatif bir URL için düz bir önek ekler. `/communities` konumundaki bir girdi, `/c/opensource` üzerinde etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu öneki `/calendar` yolundan ayırt eder.
- **`current`** (`'page' | 'location' | false`), yönlendirici tarafından çözümlenen seçimin yerleşik yol eşleştirmesini geçersiz kılmasına (ve `aria-current` ayarlamasına) `Sidenav`, `MobileSidenav` ve `Topnav` genelinde tutarlı şekilde olanak tanır.
- **`LayoutNavSection.collapsible: true`**, `Sidenav` ve `MobileSidenav` içinde bir `subheader` bildiren etkin olmayan çok öğeli bölümleri katlar (açık durumunu `LayoutContext` içinde paylaşır); etkin bölüm, tek öğeli bölümler ve kompakt yalnızca simgeli şerit açık kalır.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ve `external`,
`v0.4.46` sürümünde `LayoutNavItem` üzerindeki tür düzeyindeki meta veri
alanlarıdır: yerleşik `Sidenav`, `MobileSidenav` ve `Topnav` öğe oluşturucuları
düz öğeler oluşturur ve `children` alanını **genişletmez**,
`allowedRoles`/`allowedPermissions` alanlarını değerlendirmez veya
`badge`/`external` özniteliklerini otomatik olarak oluşturmaz. `navData` verisini
`DashboardLayout` bileşenine geçmeden önce kullanıcının rollerine/izinlerine
göre önceden filtreleyin ya da iç içe genişletilebilir gruplara ihtiyaç
duyduğunuzda `renderNavItem` ve `useNavActive(pathname).isNestedActive` ile
özel bir `Sidenav` oluşturun.

### Davranış {#behaviour}

- **Gezinme türü** — `initialConfig.navigationMenuType` seçeneği
  `'sidenav'` (varsayılan), `'topnav'` veya `'combo'` (her ikisi) değerlerinden
  birini seçer. Sidenav ve combo `Sidenav` + `MobileSidenav` bileşenlerini
  oluşturur; topnav ve combo ise `Topnav` çubuğunu oluşturur.
- **Yan gezinme çubuğu varyantları** — `initialConfig.sidenavVariant`,
  `'default'`, `'mini'` veya `'stacked'` değerlerini alır; genişlikler
  `DRAWER_WIDTHS` içinden gelir (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). `v0.4.46` sürümünde `'stacked'` yalnızca çekmece
  genişliğini ayarlar (iki sütunlu ikincil bir şerit oluşturmaz).
- **Duyarlılık** — `layoutQuery` ve üzerinde masaüstü `Sidenav` görünür
  ve ana içerik çekmece genişliği kadar kaydırılır; bunun altında ise
  kenar çubuğu, üst bilgiye eklenen menü düğmesiyle açılıp kapatılan bir
  `MobileSidenav` çekmecesine dönüşür. `MobileSidenav`, kesme noktalarını
  `useTheme()` üzerinden çözümler (hem özel bir temayla hem de varsayılan MUI
  temasıyla çalışır), görünüm alanı `layoutQuery` değerine genişlediğinde
  veya `prefers-reduced-motion` etkin olduğunda `transitionDuration: 0` ile
  kapanır (modal odak tuzağını ve gövde kaydırma kilidini hemen serbest
  bırakır) ve mobil rota değişikliklerinde normal şekilde kapanır.
- **Daraltma kalıcılığı** — Daraltma durumunu değiştirmek, bunu ayarlar
  deposuna `persistKey` altında kaydeder (ve bileşen bağlandığında geri
  yüklenir). `persistKey` olmadan daraltma yalnızca bellek içinde tutulur.
- **Erişilebilirlik** — `#main-content` öğesine giden bir `SkipLink`, bir
  `role="main"` işaret noktası ve üst bilgi / gezinme için ARIA etiketleri oluşturur.

### `DashboardContent` {#dashboardcontent}

Pano `<main>` öğesi içinde oluşturulan içerik için isteğe bağlı dolgulu
sarmalayıcı (`slotProps.main` geçmediğinizde kullanışlıdır):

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

### Düzen yoğunluğu {#layout-density}

Yoğunluk, bir düzen prop'u değil Prism'in ayarlar deposundaki bir ayardır —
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

`ComponentDensity` değeri `'compact' | 'standard' | 'comfortable'` türündedir. Tablolar,
listeler ve formlar tema boşluk belirteçleri aracılığıyla buna yanıt verir.

## Kimlik doğrulama düzenleri {#auth-layouts}

Üç kimlik doğrulama kabuğu vardır. `AuthSplitLayout` ve `AuthSimpleLayout` bir
yardım bağlantısı üst bilgisini (`showHelp`, `helpUrl`, `helpText`, `settingsButton`)
paylaşırken, `AuthCenteredLayout` yalnızca isteğe bağlı bir köşe logosu ve
ortalanmış bir kart oluşturur. Hiçbiri bir `LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir gradyan üzerinde kart içinde ortalanmış form — oturum açma /
kaydolma / parola sıfırlama / doğrulama için varsayılan düzendir.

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
oluşturmak için tek başına kullanılabilen bir kart sarmalayıcısı (`children`, `maxWidth = 420`, `sx`).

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

İllüstrasyon bölmesi `md` kesme noktasının altında gizlenir; form
bu durumda tam genişliği kaplar. Eşlik eden `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) ve `AuthSplitContent`
(`children` / `maxWidth` / `sx`) bileşenleri özel bir bölünmüş düzen
oluşturmanıza olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca yardım bağlantısı üst bilgisine sahip minimalist kabuk — hata sayfaları (404 /
500), bakım sayfaları veya kompakt kimlik doğrulama formları için.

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

`compact` ile içerik `448px` genişliğinde bir sütunda ortalanır; aksi durumda
`<Container maxWidth={maxWidth}>` bileşenini doldurur. Eşlik eden bileşen:
yalnızca kompakt sarmalayıcı için `SimpleCompactContent` (`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`, sizin yerinize bir `LayoutProvider` bağlar. Bunu yalnızca
temel yapı taşlarından özel bir pano tarzı kabuk oluşturduğunuzda ve
düzen yapılandırması ile gezinme durumuna erişmeniz gerektiğinde doğrudan kullanın.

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
| `useNavActive(pathname)` | Belirli bir yol adı için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` değerini geçin). |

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

Önceden oluşturulmuş kabukların hiçbiri uygun olmadığında, temel yapı taşlarından kendi kabuğunuzu oluşturun. Bir `<CoreLayout>` bileşeni yoktur — `LayoutSection` kök kapsayıcı, `HeaderSection` slot tabanlı üst bilgi ve `MainSection` ise dolgulu (padded) bir `<main>` bileşenidir.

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
| `headerSection` | `ReactNode` | Üst kısımda render edilir |
| `sidebarSection` | `ReactNode` | Mevcut olduğunda esnek (flex) bir kenar çubuğu+ana satır render eder |
| `footerSection` | `ReactNode` | Ana sütunun alt kısmında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` + `sx` alır (dolgulu `<main>` esnek sütun).

### `HeaderSection` {#headersection}

Kaydırmaya bağlı bulanıklaştırma/yükseltme efektine sahip, yapışkan (sticky), slot tabanlı bir `AppBar`. Dashboard ve bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır; tek başına da kullanılabilir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | slot başına `SxProps` + `container` + `toolbar` | — | Her slotu, kapsayıcıyı veya araç çubuğunu stillendirin |
| `disableSticky` | `boolean` | `false` | `position="static"` kullanın |
| `disableOffset` | `boolean` | `false` | Kaydırmada bulanıklaşan arka plan katmanını devre dışı bırakın |
| `disableElevation` | `boolean` | `false` | Kaydırma gölgesini devre dışı bırakın |
| `containerized` | `boolean` | `false` | Araç çubuğunu maksimum genişliğe sahip bir `Container` içine sarın |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` etkin olduğunda kapsayıcı genişliği |
| `sx` | `SxProps<Theme>` | — | — |

Yardımcı `HeaderToolbar` (`children` / `sx`) bileşeni, `AppBar` sarmalayıcısı olmadan yalın araç çubuğunu sağlar.

### `UserMenu` {#usermenu}

Üst bilginin `rightArea` alanı için tasarlanmış, avatarla tetiklenen hesap açılır menüsü.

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

Her bir `UserMenuItem` öğesi `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` şeklindedir.

## Tek bir uygulamada düzenleri bir arada kullanma {#mixing-layouts-in-one-app}

Düzenler yalnızca rota öğesi sarmalayıcılarıdır — gerisini react-router 7 halleder. `@omnitron-dev/prism/auth` (veya `@omnitron-dev/prism/blocks`) içinden `AuthGuard` ve `GuestGuard` kullanırken kendi `useAuth` kancanızı (hook) geçirin; bunun yerine bağlama bağlı (context-wired) korumaları `@omnitron-dev/netron-react/auth` içinden içe aktarırsanız `useAuth`, `<AuthProvider>` üzerinden otomatik olarak okunur:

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

(`ConsoleShell`, bu sayfanın üst kısmında gösterilen `DashboardLayout` sarmalayıcısıdır; eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — düzenlerin içinde sıklıkla yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk belirteçleri (tokens)
