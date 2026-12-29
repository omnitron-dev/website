---
sidebar_position: 4
id: "tr/frontend/prism/layouts"
slug: "/tr/docs/frontend/prism/layouts"
title: "Düzenler"
description: "DashboardLayout, üç kimlik doğrulama düzeni ve temel düzen yapı taşları."
locale: "tr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Düzenler {#layouts}

Düzenler (layouts), sayfa kabuğu (page-shell) bileşenleridir — dış çerçeveyi (kenar çubuğu,
üst bilgi, alt bilgi) yönetirler ve rota içeriğinizi (genellikle bir
react-router `<Outlet />` bileşeni) ilgili alana yerleştirirler.

Her şey **tek bir** alt yol olan `@omnitron-dev/prism/layouts` altında yer alır.
`/layouts/dashboard`, `/layouts/auth` veya `/layouts/core` şeklinde derin
içe aktarımlar (deep imports) **yoktur** — paket `exports` eşlemesi yalnızca
`./layouts` yolunu tanımlar, bu nedenle derin içe aktarımlar çözümlenmez.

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
| ------------ | -------- |
| `DashboardLayout` | Tam uygulama kabuğu — kenar menüsü (`sidenav`) / üst menü (`topnav`) / birleşik (`combo`) + üst bilgi + içerik |
| `DashboardContent` | Pano `<main>` alanı içinde kullanılmak üzere dolgulu içerik sarmalayıcısı |
| `PanelLayout` / `SidebarToggle` | Bağımsız daraltma durumuna ve paylaşılan bir kenar denetimine sahip iç içe gezinme |
| `Sidenav` / `MobileSidenav` | Masaüstü / mobil kenar çubuğu (`DashboardLayout` tarafından render edilir) |
| `AuthCenteredLayout` | Ortalanmış kartlı kimlik doğrulama kabuğu (giriş yap / kayıt ol / şifre sıfırlama) |
| `AuthSplitLayout` | Bölünmüş ekranlı kimlik doğrulama kabuğu (görsel + form) |
| `AuthSimpleLayout` | Minimal kimlik doğrulama/hata/bakım kabuğu |
| `LayoutProvider` | Düzen yapılandırmasını ve gezinme durumunu tutan bağlam (context) sağlayıcısı |
| `LayoutSection` / `MainSection` | Özel kabuklar için yapısal temel bileşenler |
| `HeaderSection` / `HeaderToolbar` | Yuva (slot) tabanlı yapışkan üst bilgi |
| `UserMenu` | Üst bilginin `rightArea` alanı için avatar tetikleyicili hesap açılır menüsü |
| `LayoutGlobalStyles` | Global düzen CSS değişkeni yardımcısı (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav`, `'topnav'` ve `'combo'` modları için `DashboardLayout` tarafından
render edilen dahili bir bileşendir ve `@omnitron-dev/prism/layouts` içinden dışa aktarılmaz.)

Tek bir `<AuthLayout>` bileşeni **yoktur** (yalnızca `AuthLayoutProps` / `AuthLayoutVariant`
_türleri_ vardır) ve `<CoreLayout>` bileşeni de **yoktur** — minimal kabuk
`LayoutSection` + `HeaderSection` bileşenlerinden oluşturulur veya doğrudan `AuthSimpleLayout` kullanılır.

## `<PanelLayout>` ile ikincil gezinme {#secondary-navigation-with-panellayout}

Tek bir uygulama `DashboardLayout` bileşeni kullanın ve derlem içerikleri,
belge gezinmesi, grafik dizinleri veya yönetim araçları için bunun içine
`PanelLayout` yerleştirin. Her panel bağımsız olarak daraltılabilir. Bir panel
daraltıldığında veya mobil çekmecesi açıldığında ana düzenleyici (editor)
bağlı (mounted) kalır. Aynı bileşeni ve durumunu koruyarak kompakt bir gezinme
sağlamak için paneli bir fonksiyon olarak render edin. Düz bir React düğümü
daraltıldığında bağlı kalır ancak gizlenir. Mobil çekmeceler açılışlar arasında
gövdelerini korur.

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
`useLocation().key` değerini geçebilir. Masaüstü tercihini sıfırlamaz. Uygulama
kenar çubuğu ve her bir iç içe panel türü için ayrı `persistKey` değerleri kullanın.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (zorunlu) | İkincil gezinme içeriği |
| `title` | `string` | — (zorunlu) | Panel başlığı ve mobil çekmece başlığı |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (zorunlu) | Erişilebilir denetim etiketleri |
| `children` | `ReactNode` | — (zorunlu) | Ana çalışma alanı içeriği |
| `defaultCollapsed` | `boolean` | `false` | Masaüstünde başlangıç daraltma durumu |
| `persistKey` | `string` | — | İsteğe bağlı ayar deposu kalıcılık anahtarı |
| `navigationKey` | `string \| number` | — | Değiştiğinde mobil çekmeceyi kapatır |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Genişletilmiş ve kompakt ray genişlikleri (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Grafik gibi gömülü yüzeyler için geçersiz kılma |
| `layoutQuery` | `Breakpoint` | `'md'` | Kalıcı ray ile mobil çekmece arasındaki masaüstü kırılma noktası |
| `offset` | `number` | `88` | Yapışkan üst boşluk değeri (px) |
| `sx` | `SxProps<Theme>` | — | Dış kapsayıcı stilleri |

`DocSidebar`; `compact` modunu, tam araç ipucu/erişilebilirlik etiketlerini,
etkin hedef kimliğini ve isteğe bağlı öğe `shortLabel` değerlerini destekler.
Girdi durumunu korumak önemli olduğunda yardımcı arama denetimlerini DOM'dan
kaldırmak (unmount) yerine gizleyin. Pano ve iç içe paneller `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) bileşenini ve temalı `Scrollbar`
bileşenini paylaşır; kaydırma çubuğu stillendirmesi Prism'in CSS tabanı (baseline)
üzerinden iç içe taşma bölgelerine de uygulanır. Hassas işaretçilerde (fine pointer),
kaydırma tutamaçları düzeni değiştirmeden bölge içinde üzerine gelindiğinde
veya klavye odağı alındığında görünür olur. Dokunmatik giriş yerel denetimleri
görünür tutar; zorunlu renkler (forced-colors) modu yerel renkleri ve boyutları korur.

Yerel MUI denetimlerini ve depolama hatası yedeklemesi dahil olmak üzere
paylaşılan Prism ayar deposunu kullanır. Mobil kırılma noktası geçildiğinde
panel gövdesi yeniden bağlanabilir (remount); kalıcı taslakları ve arama
durumunu kapsayan özelliğe (owning feature) taşıyın.

`DashboardLayout.labels`; gezinmeyi açma/kapama, daraltma/genişletme, ana
bölüm (landmark) ve atlama bağlantısı (skip link) metinlerini yerelleştirir.
`slotProps.main.id` ve `className`, uygulamanın odak ve parça (fragment)
gezinmesiyle bütünleşir. Mobil çekmecesi gerçek yönlendirici gezinmesinde
kapanır; daraltılmış hedefler erişilebilir adları ve `aria-current` değerlerini
korur. Genel bir web sitesi ile bir çalışma alanı, tam uygulamayı sınırlı bir
pazarlama kapsayıcısının içine yerleştirmek yerine ayrı kabuklar render etmelidir.

## `<DashboardLayout>` {#dashboardlayout}

Yönetici / operatör konsolu kabuğu. Alt bileşenlerini bir
[`LayoutProvider`](#layoutprovider) içine sarar ve `initialConfig.navigationMenuType`
değerine göre (varsayılan olarak `'sidenav'`) bir üst bilgi (header) ile
birlikte bir yan gezinme menüsü (sidenav), bir üst gezinme çubuğu (topnav) veya her ikisini birden oluşturur.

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

Terminaller, düzenleyiciler ve altyapı konsolları için `contentMode="workspace"` ayarını yapın. Kabuk `100dvh` yüksekliğini kullanır, üst ve alt bilgisini kullanılabilir yükseklik içinde tutar ve ana bölgeye `minHeight: 0` ile gizli taşma (`overflow: hidden`) uygular. Alt bileşenler `minHeight: 0` ve `minWidth: 0` ile flex boyutlandırması kullanmalıdır; kaydırmayı ise sorumluluğu taşıyan panele ekleyin. Aynı kabuk içinde sıradan sayfaları kaydırmak için `slotProps={{ main: { sx: { overflowY: 'auto' } } }}` kullanın. Varsayılan `document` modu diğer uygulamalar için normal sayfa kaydırmasını korur.

### Prop'lar {#props}

| Prop | Tip | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `children` | `ReactNode` | — | Sayfa içeriği (`<Outlet />` bileşeniniz) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Belge akışı veya kaydırmayı panellerin yönettiği viewport ile sınırlı bir kabuk |
| `navData` | `LayoutNavData` | — | Gezinme ağacı — `LayoutNavSection[]` (aşağıya bakın) |
| `headerSlots` | `HeaderSlots` | — | Slot başına üst bilgi içeriği (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Masaüstü yan menüsünde ve mobil çekmece (drawer) üst bilgisinde gösterilen logo (üst bilgi çubuğunda logo göstermek için `headerSlots.leftArea` geçin) |
| `compactLogo` | `ReactNode` | — | Daraltılmış / mini gezinme şeritlerinde gösterilen kompakt logo |
| `labels` | `Partial<DashboardLabels>` | — | Kabuk gezinme denetimleri için yerelleştirilmiş erişilebilir etiketler |
| `footer` | `ReactNode` | — | Ana sütunun en altında oluşturulur |
| `sidenavFooter` | `ReactNode` | — | Yan menünün (sidenav) içine sabitlenmiş alt bilgi içeriği |
| `layoutQuery` | `Breakpoint` | `'lg'` | Masaüstü yan menüsünün gösterileceği ve mobil çekmecenin / menü düğmesinin gizleneceği kesme noktası (ve üzeri) |
| `initialConfig` | `Partial<LayoutConfig>` | — | Başlangıç yerleşim yapılandırması (gezinme tipi, yan menü varyantı, gezinme rengi, …) |
| `persistKey` | `string` | — | Ayarlandığında, yan menünün daraltılma durumu bu anahtar altında `localStorage` içine kaydedilir. Yerleşim başına benzersiz bir anahtar kullanın (örn. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` doğrudan `HeaderSection` bileşenine iletilir; `main` ise `{ id, className, sx, disablePadding, maxWidth }` alanlarını kabul eder |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` adında bir prop **yoktur**. Üst bilgi `headerSlots`
üzerinden oluşturulur, logo `logo` üzerinden geçirilir ve gezinme `navData`
kullanır. `navData` verisini `DashboardLayout` bileşenine geçmeden önce
rol/izin görünürlüğüne göre önceden filtreleyin (varsayılan `Sidenav` / `Topnav`
öğeleri `allowedRoles` veya `allowedPermissions` alanlarını otomatik olarak
değerlendirmez; bkz. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobil menü düğmesi otomatiktir"}
Bir yan menü (sidenav) etkin olduğunda `DashboardLayout`, `layoutQuery`
kesme noktasının altında üst bilginin `leftArea` alanına otomatik olarak
bir hamburger `<IconButton>` ekler (mobil çekmeceyi açıp kapatır). Bunu
kendiniz eklemeniz gerekmez — `headerSlots.leftArea` içine geçtiğiniz her
şey bu düğmeden **sonra** oluşturulur.
:::

### `LayoutNavData` {#layoutnavdata}

Gezinme yapısı, her biri isteğe bağlı bir alt başlık ve öğe listesi içeren
**bölümler (sections)** listesidir:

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

Kenar çubuğu ve üst gezinme, geçerli yol adı (pathname) için ilgili bölümü vurgular. Prism 0.4.15 itibarıyla, dahili bir bağlantı bir filtre veya parça (fragment) taşıyabilir ve yine de bölümünü etkin olarak işaretleyebilir. Örneğin, `/projects/reports/apps?stack=dev` adresine giden bir bağlantı, `/projects/reports/apps/dev/api` sayfasında da vurgulanmış olarak kalır.

- **Tam eşleşme (Exact match)**, sorgu dizesi, parça (fragment) ve sondaki eğik çizgi kaldırıldıktan sonra yol segmentlerini karşılaştırır.
- **`deepMatch`**, varsayılan olarak alt yolları da eşleştirir. Bir alt bölümü açtığınızda vurgunun oraya taşınması için çalışma alanı genel bakışında `deepMatch: false` kullanın.
- **`selectionPrefix`**, alternatif bir URL için birebir (literal) bir ön ek ekler. `/communities` adresindeki bir girdi, `/c/opensource` üzerinde etkin kalmak için `selectionPrefix: '/c/'` kullanabilir. Sondaki eğik çizgi bu ön eki `/calendar` yolundan ayırır.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ve `external` alanları
`v0.4.43` sürümünde `LayoutNavItem` üzerindeki tip düzeyinde meta veri alanlarıdır:
yerleşik `Sidenav`, `MobileSidenav` ve `Topnav` öğe oluşturucuları düz (flat) öğeler
oluşturur ve `children` alanını genişletmez, `allowedRoles`/`allowedPermissions`
alanlarını değerlendirmez ya da `badge`/`external` özniteliklerini otomatik olarak
oluşturmaz. `navData` verisini `DashboardLayout` bileşenine geçmeden önce kullanıcının
rollerine/izinlerine göre önceden filtreleyin veya iç içe genişletilebilir gruplara
ihtiyaç duyduğunuzda `renderNavItem` ve `useNavActive(pathname).isNestedActive` ile
özel bir `Sidenav` oluşturun.

### Davranış {#behaviour}

- **Gezinme tipi** — `initialConfig.navigationMenuType` ayarı `'sidenav'`
  (varsayılan), `'topnav'` veya `'combo'` (her ikisi) seçeneklerinden birini belirler.
  Sidenav ve combo `Sidenav` + `MobileSidenav` bileşenlerini; topnav ve combo ise
  `Topnav` çubuğunu oluşturur.
- **Yan menü varyantları** — `initialConfig.sidenavVariant` değeri `'default'`,
  `'mini'` veya `'stacked'` olabilir; genişlikler `DRAWER_WIDTHS` üzerinden gelir
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). `v0.4.43` sürümünde `'stacked'` yalnızca çekmece
  genişliğini ayarlar (iki sütunlu ikincil bir şerit oluşturmaz).
- **Duyarlılık (Responsive)** — `layoutQuery` ve üzerinde masaüstü `Sidenav`
  görünür ve ana içerik çekmece genişliği kadar kaydırılır; bu noktanın altında
  ise kenar çubuğu, üst bilgiye eklenen menü düğmesiyle açılıp kapatılan bir
  `MobileSidenav` çekmecesine dönüşür. `MobileSidenav` kesme noktalarını `useTheme()`
  üzerinden çözer (hem özel bir temayla hem de varsayılan MUI temasıyla çalışır),
  görünüm alanı `layoutQuery` genişliğine ulaştığında veya `prefers-reduced-motion`
  etkin olduğunda `transitionDuration: 0` ile kapanır (modal odak tuzağını ve gövde
  kaydırma kilidini anında serbest bırakır) ve mobil rota değişikliklerinde normal
  şekilde kapanır.
- **Daraltma kalıcılığı** — daraltma durumunu değiştirmek, ayarı `persistKey` altında
  ayarlar deposuna (settings store) kaydeder (ve bileşen bağlandığında geri yükler).
  `persistKey` olmadan daraltma durumu yalnızca bellekte tutulur.
- **Erişilebilirlik** — `#main-content` hedefine giden bir `SkipLink`, bir
  `role="main"` işaretçisi (landmark) ve üst bilgi / gezinme için ARIA etiketleri
  oluşturur.

### `DashboardContent` {#dashboardcontent}

Pano `<main>` alanı içinde oluşturulan içerik için isteğe bağlı dolgulu (padded)
sarmalayıcı (`slotProps.main` geçmediğinizde kullanışlıdır):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tip | Varsayılan |
| ---- | --- | ---------- |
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

`ComponentDensity` değeri `'compact' | 'standard' | 'comfortable'` şeklindedir.
Tablolar, listeler ve formlar tema boşluk (spacing) belirteçleri aracılığıyla
buna uyum sağlar.

## Kimlik doğrulama yerleşimleri {#auth-layouts}

Üç kimlik doğrulama (auth) kabuğu vardır. `AuthSplitLayout` ve `AuthSimpleLayout`
ortak bir yardım bağlantısı üst bilgisini (`showHelp`, `helpUrl`, `helpText`,
`settingsButton`) paylaşırken, `AuthCenteredLayout` yalnızca isteğe bağlı bir köşe
logosu ve ortalanmış bir kart oluşturur. Hiçbiri `LayoutProvider` gerektirmez.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Hafif bir gradyan üzerinde kart içinde ortalanmış form — oturum açma /
kayıt olma / sıfırlama / doğrulama sayfaları için varsayılan yerleşimdir.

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

| Prop | Tip | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Tamamlayıcı bileşen: `AuthCenteredContent` — kendi ortalanmış kabuğunuzu
oluşturmak için bağımsız bir kart sarmalayıcısı (`children`, `maxWidth = 420`, `sx`).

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

| Prop | Tip | Varsayılan |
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

İllüstrasyon bölmesi `md` kesme noktasının altında gizlenir; form bu durumda
tam genişliği kaplar. Tamamlayıcılar olan `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) ve `AuthSplitContent`
(`children` / `maxWidth` / `sx`), özel bir bölünmüş düzen kurmanıza olanak tanır.

### `<AuthSimpleLayout>` {#authsimplelayout}

Yalnızca yardım bağlantılı bir üst bilgi içeren minimalist kabuk — hata
sayfaları (404 / 500), bakım sayfaları veya kompakt kimlik doğrulama formları için.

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

| Prop | Tip | Varsayılan |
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
bir `<Container maxWidth={maxWidth}>` bileşenini doldurur. Tamamlayıcı: Yalnızca
kompakt sarmalayıcı için `SimpleCompactContent` (`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` sizin yerinize bir `LayoutProvider` bağlar. Bunu yalnızca
temel yapı taşlarından (primitives) özel bir pano tarzı kabuk oluşturduğunuzda
ve yerleşim yapılandırması + gezinme durumuna erişmeniz gerektiğinde doğrudan kullanın.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tip | Varsayılan |
| ---- | --- | ---------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` şu alanları tutar: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` ve `compactLayout`.

### Hook'lar {#hooks}

| Hook | Dönüş Değeri |
| ---- | ------------ |
| `useLayoutContext()` | Tam bağlam: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Bir `LayoutProvider` dışında hata fırlatır. |
| `useLayoutConfig()` | Yalnızca geçerli `LayoutConfig` nesnesi. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'` için `true`. |
| `useTopnavVisible()` | `'topnav'` / `'combo'` için `true`. |
| `useNavActive(pathname)` | Verilen bir yol adı (pathname) için `{ isItemActive, isNestedActive }` (yönlendiricinizden `useLocation().pathname` değerini geçin). |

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

## Temel ilkeller (özel kabuklar) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Hazır kabuklardan hiçbiri uygun olmadığında, kendi kabuğunuzu temel
ilkellerden oluşturun. Bir `<CoreLayout>` yoktur — `LayoutSection` kök
kapsayıcıdır, `HeaderSection` yuvalı üst başlıktır ve `MainSection` ise
dolgulu bir `<main>` bileşenidir.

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
| `sidebarSection` | `ReactNode` | Mevcut olduğunda bir flex kenar çubuğu+ana satır render eder |
| `footerSection` | `ReactNode` | Ana sütunun alt kısmında render edilir |
| `children` | `ReactNode` | Ana içerik |
| `cssVars` | `Record<string, string \| number>` | Düzen CSS değişkenlerini geçersiz kılar |
| `sx` | `SxProps<Theme>` | — |

`MainSection` yalnızca `children` + `sx` alır (dolgulu `<main>` flex sütunu).

### `HeaderSection` {#headersection}

Kaydırma bulanıklığı/yükselti efektine sahip, yapışkan (sticky) ve yuva tabanlı bir `AppBar`.
Kontrol paneli ve bölünmüş/basit kimlik doğrulama düzenleri tarafından dahili olarak kullanılır;
tek başına da kullanılabilir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | yuva başına `SxProps` + `container` + `toolbar` | — | Her bir yuvayı, kapsayıcıyı veya araç çubuğunu stillendirin |
| `disableSticky` | `boolean` | `false` | `position="static"` kullanır |
| `disableOffset` | `boolean` | `false` | Kaydırma bulanıklığı arka plan katmanını devre dışı bırakır |
| `disableElevation` | `boolean` | `false` | Kaydırma gölgesini devre dışı bırakır |
| `containerized` | `boolean` | `false` | Araç çubuğunu maksimum genişlikli bir `Container` içine sarar |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` etkin olduğunda kapsayıcı genişliği |
| `sx` | `SxProps<Theme>` | — | — |

Eşlik eden `HeaderToolbar` (`children` / `sx`), `AppBar` sarmalayıcısı
olmayan yalın araç çubuğudur.

### `UserMenu` {#usermenu}

Üst başlığın `rightArea` alanı için tasarlanmış, avatar tetiklemeli hesap açılır menüsü.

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

Her bir `UserMenuItem`, `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` yapısındadır.

## Tek bir uygulamada düzenleri bir arada kullanma {#mixing-layouts-in-one-app}

Düzenler yalnızca rota öğesi sarmalayıcılarıdır — geri kalanını react-router 7 halleder.
`@omnitron-dev/prism/auth` (veya `@omnitron-dev/prism/blocks`) içinden `AuthGuard` ve `GuestGuard`
kullanırken kendi `useAuth` hook'unuzu geçirin; bunun yerine bağlama bağlı korumaları
`@omnitron-dev/netron-react/auth` içinden içe aktarırsanız `useAuth`, `<AuthProvider>`'dan
otomatik olarak okunur:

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

(`ConsoleShell`, bu sayfanın üst kısmında gösterilen `DashboardLayout` sarmalayıcısıdır;
eşleşen alt rotalar için `<Outlet />` render eder.)

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — genellikle düzenlerin içinde yer alan bileşik yapılar
- [Bileşen kataloğu](./components.md) — özel düzenlerde kullanılan bileşenler
- [Tema](./theme.md) — yoğunluk / boşluk token'ları
