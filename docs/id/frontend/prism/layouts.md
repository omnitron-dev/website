---
sidebar_position: 4
id: "id/frontend/prism/layouts"
slug: "/id/docs/frontend/prism/layouts"
title: "Tata Letak"
description: "DashboardLayout + tiga tata letak autentikasi + primitif tata letak inti."
locale: "id"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Tata Letak {#layouts}

Tata letak (*layout*) adalah komponen kerangka halaman (*page-shell*) — komponen ini mengelola bagian bingkai antarmuka (*sidebar*, *header*, *footer*) dan menyisipkan konten rute Anda (biasanya berupa `<Outlet />` dari react-router).

Semuanya berada di bawah **satu** subjalur (*subpath*), yaitu `@omnitron-dev/prism/layouts`. **Tidak ada** impor mendalam (*deep import*) `/layouts/dashboard`, `/layouts/auth`, atau `/layouts/core` — peta `exports` paket hanya mendeklarasikan `./layouts`, sehingga impor mendalam tidak akan teresolusi.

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

| Ekspor | Deskripsi |
| ------ | --------- |
| `DashboardLayout` | Kerangka aplikasi lengkap — sidenav / topnav / combo + header + konten |
| `DashboardContent` | Pembungkus konten dengan *padding* untuk digunakan di dalam `<main>` dasbor |
| `PanelLayout` / `SidebarToggle` | Navigasi bersarang dengan status ciut (*collapse*) independen dan kontrol tepi bersama |
| `Sidenav` / `MobileSidenav` | Sidebar desktop / seluler (dirender oleh `DashboardLayout`) |
| `AuthCenteredLayout` | Kerangka autentikasi kartu terpusat (masuk / daftar / atur ulang) |
| `AuthSplitLayout` | Kerangka autentikasi layar terbagi (ilustrasi + formulir) |
| `AuthSimpleLayout` | Kerangka autentikasi/galat/pemeliharaan minimal |
| `LayoutProvider` | Penyedia konteks yang menyimpan konfigurasi tata letak + status navigasi |
| `LayoutSection` / `MainSection` | Primitif struktural untuk kerangka kustom |
| `HeaderSection` / `HeaderToolbar` | Header lekat (*sticky*) berbasis slot |
| `UserMenu` | Dropdown akun dengan pemicu avatar untuk `rightArea` pada header |
| `LayoutGlobalStyles` | Pembantu variabel CSS tata letak global (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` adalah komponen internal yang dirender oleh `DashboardLayout` untuk mode `'topnav'` dan `'combo'`, dan tidak diekspor dari `@omnitron-dev/prism/layouts`.)

**Tidak ada** komponen `<AuthLayout>` tunggal (hanya ada *type* `AuthLayoutProps` / `AuthLayoutVariant`), dan **tidak ada** `<CoreLayout>` — kerangka minimal disusun dari `LayoutSection` + `HeaderSection`, atau Anda dapat menggunakan `AuthSimpleLayout`.

## Navigasi sekunder dengan `<PanelLayout>` {#secondary-navigation-with-panellayout}

Gunakan satu `DashboardLayout` aplikasi dan tempatkan `PanelLayout` di dalamnya untuk konten korpus, navigasi dokumen, indeks grafik, atau alat administrasi. Setiap panel dapat diciutkan (*collapse*) secara independen. Editor utama tetap terpasang (*mounted*) saat panel diciutkan atau *drawer* selulernya terbuka. Render panel sebagai fungsi untuk menyediakan navigasi ringkas sambil tetap mempertahankan komponen yang sama beserta statusnya. Node React biasa tetap terpasang tetapi disembunyikan saat diciutkan. *Drawer* seluler mempertahankan isinya di antara pembukaan.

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

`PanelLayout` tidak memerlukan router. `navigationKey` menutup *drawer* seluler setelah host mengubah pilihan; aplikasi berbasis rute dapat meneruskan `useLocation().key`. Properti ini tidak mengatur ulang preferensi desktop. Gunakan nilai `persistKey` yang berbeda untuk sidebar aplikasi dan setiap jenis panel bersarang.

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (wajib) | Konten navigasi sekunder |
| `title` | `string` | — (wajib) | Judul header panel dan *drawer* seluler |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (wajib) | Label kontrol yang aksesibel |
| `children` | `ReactNode` | — (wajib) | Konten ruang kerja utama |
| `defaultCollapsed` | `boolean` | `false` | Status ciut awal pada desktop |
| `persistKey` | `string` | — | Kunci persistensi *settings-store* opsional |
| `navigationKey` | `string \| number` | — | Menutup *drawer* seluler saat nilainya berubah |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Lebar rel saat diperluas dan saat ringkas (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Penimpaan untuk permukaan tersemat seperti grafik |
| `layoutQuery` | `Breakpoint` | `'md'` | *Breakpoint* desktop untuk rel persisten vs *drawer* seluler |
| `offset` | `number` | `88` | Jarak atas lekat (*sticky top offset*) (px) |
| `sx` | `SxProps<Theme>` | — | Gaya untuk kontainer terluar |

`DocSidebar` mendukung `compact`, label *tooltip*/aksesibilitas lengkap, identitas tujuan aktif, dan nilai `shortLabel` item opsional. Sembunyikan kontrol pencarian tambahan alih-alih melepasnya (*unmount*) jika mempertahankan status inputnya penting. Dasbor dan panel bersarang berbagi `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) dan `Scrollbar` bertema; penataan gaya *scrollbar* juga berlaku untuk wilayah *overflow* bersarang melalui *CSS baseline* Prism. Pada penunjuk presisi (*fine pointer*), *thumb* akan muncul saat diarahkan kursor (*hover*) atau fokus papan ketik di dalam wilayah tersebut tanpa mengubah tata letak. Input sentuh menjaga kontrol bawaan tetap terlihat; mode *forced-colors* menjaga warna dan dimensi bawaan.

Komponen ini menggunakan kontrol MUI bawaan dan penyimpanan pengaturan (*settings store*) Prism bersama, termasuk mekanisme cadangan saat penyimpanan gagal (*storage-failure fallback*). Badan panel dapat dipasang ulang (*remount*) saat melewati *breakpoint* seluler; angkat draf yang tahan lama dan status pencarian ke fitur pemiliknya.

`DashboardLayout.labels` melokalkan pembukaan/penutupan navigasi, ciut/perluas (*collapse/expand*), *landmark* utama, dan tautan lompat (*skip link*). `slotProps.main.id` dan `className` terintegrasi dengan fokus dan navigasi fragmen aplikasi. *Drawer* selulernya menutup pada navigasi router yang sebenarnya; tujuan yang diciutkan tetap mempertahankan nama yang aksesibel dan nilai `aria-current`. Situs web publik dan ruang kerja sebaiknya merender kerangka yang terpisah, alih-alih menempatkan aplikasi lengkap di dalam kontainer pemasaran yang dibatasi.

## `<DashboardLayout>` {#dashboardlayout}

Shell konsol admin / operator. Komponen ini membungkus children-nya di dalam
[`LayoutProvider`](#layoutprovider) dan merender header ditambah
sidenav, topnav, atau keduanya — yang dikendalikan oleh `initialConfig.navigationMenuType`
(`'sidenav'` secara default).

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

### Ruang kerja terbatas {#bounded-workspaces}

Untuk terminal, editor, dan konsol infrastruktur, atur `contentMode="workspace"`. Shell menggunakan `100dvh`, menjaga header dan footer tetap berada dalam tinggi yang tersedia, serta memberikan `minHeight: 0` dan overflow tersembunyi pada area utama. Children harus menggunakan pengaturan ukuran flex dengan `minHeight: 0` dan `minWidth: 0`; tempatkan pengguliran pada panel yang memilikinya. Untuk menggulir halaman biasa di dalam shell yang sama, gunakan `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Mode `document` default mempertahankan pengguliran halaman normal untuk aplikasi lainnya.

### Properti {#props}

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `children` | `ReactNode` | — | Konten halaman (`<Outlet />` Anda) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Alur dokumen, atau shell terbatas viewport yang panel-panelnya mengatur pengguliran sendiri |
| `navData` | `LayoutNavData` | — | Pohon navigasi — `LayoutNavSection[]` (lihat di bawah) |
| `headerSlots` | `HeaderSlots` | — | Konten header per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo yang ditampilkan di sidenav desktop dan di dalam header drawer seluler (teruskan `headerSlots.leftArea` untuk menampilkan logo di bilah header atas) |
| `compactLogo` | `ReactNode` | — | Logo ringkas yang ditampilkan pada rail navigasi yang diciutkan / mini |
| `labels` | `Partial<DashboardLabels>` | — | Label aksesibilitas yang dilokalkan untuk kontrol navigasi shell |
| `footer` | `ReactNode` | — | Dirender di bagian bawah kolom utama |
| `sidenavFooter` | `ReactNode` | — | Konten footer yang disematkan di dalam sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint di mana/di atasnya sidenav desktop tampil dan drawer/tombol menu seluler disembunyikan |
| `initialConfig` | `Partial<LayoutConfig>` | — | Konfigurasi tata letak awal (jenis navigasi, varian sidenav, warna navigasi, …) |
| `persistKey` | `string` | — | Saat diatur, status penciutan sidenav disimpan ke `localStorage` di bawah kunci ini. Gunakan kunci unik per tata letak (misalnya `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` diteruskan ke `HeaderSection`; `main` menerima `{ id, className, sx, disablePadding, maxWidth }` |

**Tidak ada** prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Header disusun melalui `headerSlots`,
logo dimasukkan melalui `logo`, dan navigasi menggunakan `navData`.
Lakukan pra-penyaringan `navData` untuk visibilitas peran/izin sebelum meneruskannya ke
`DashboardLayout` (item `Sidenav` / `Topnav` default tidak mengevaluasi
`allowedRoles` atau `allowedPermissions` secara otomatis; lihat
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Tombol menu seluler bersifat otomatis"}
Saat sidenav aktif, `DashboardLayout` menyisipkan `<IconButton>` hamburger
ke dalam `leftArea` header di bawah `layoutQuery` (tombol ini
membuka/menutup drawer seluler). Anda tidak perlu menambahkannya sendiri —
apa pun yang Anda teruskan di `headerSlots.leftArea` akan dirender **setelahnya**.
:::

### `LayoutNavData` {#layoutnavdata}

Navigasi berupa daftar **bagian (section)**, masing-masing dengan subheader opsional
dan daftar item:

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

Sidebar dan navigasi atas menyorot bagian untuk pathname saat ini. Sejak Prism 0.4.15, tautan internal dapat membawa filter atau fragmen dan tetap menandai bagiannya sebagai aktif. Misalnya, tautan ke `/projects/reports/apps?stack=dev` tetap disorot di `/projects/reports/apps/dev/api`.

- **Pencocokan persis (Exact match)** membandingkan segmen path setelah menghapus query, fragmen, dan garis miring penutup.
- **`deepMatch`** juga mencocokkan path turunan secara default. Gunakan `deepMatch: false` pada ringkasan ruang kerja sehingga membuka bagian turunan akan memindahkan sorotan ke sana.
- **`selectionPrefix`** menambahkan awalan literal untuk URL alternatif. Entri di `/communities` dapat menggunakan `selectionPrefix: '/c/'` agar tetap aktif di `/c/opensource`. Garis miring terakhir membedakan awalan ini dari `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, dan `external` adalah
field metadata tingkat tipe pada `LayoutNavItem` di `v0.4.43`: perender
item bawaan `Sidenav`, `MobileSidenav`, dan `Topnav` merender item datar dan
**tidak** memperluas `children`, mengevaluasi `allowedRoles`/`allowedPermissions`, atau
merender atribut `badge`/`external` secara otomatis. Lakukan pra-penyaringan `navData` berdasarkan
peran/izin pengguna sebelum meneruskannya ke `DashboardLayout`, atau buat
`Sidenav` kustom dengan `renderNavItem` dan `useNavActive(pathname).isNestedActive`
saat Anda memerlukan grup bersarang yang dapat diperluas.

### Perilaku {#behaviour}

- **Jenis navigasi** — `initialConfig.navigationMenuType` memilih
  `'sidenav'` (default), `'topnav'`, atau `'combo'` (keduanya). Sidenav dan
  combo merender `Sidenav` + `MobileSidenav`; topnav dan combo merender
  bilah `Topnav`.
- **Varian sidenav** — `initialConfig.sidenavVariant` bernilai `'default'`,
  `'mini'`, atau `'stacked'`; lebar berasal dari `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Di `v0.4.43`, `'stacked'` hanya menyesuaikan lebar drawer
  (tidak merender rail sekunder dua kolom).
- **Responsif** — pada/di atas `layoutQuery` `Sidenav` desktop tampil
  dan konten utama digeser sebesar lebar drawer; di bawahnya,
  sidebar menjadi drawer `MobileSidenav` yang dibuka/ditutup oleh
  tombol menu header yang disisipkan. `MobileSidenav` menyelesaikan breakpoint melalui
  `useTheme()` (bekerja dengan tema kustom maupun tema MUI
  default), menutup dengan `transitionDuration: 0` (segera melepaskan
  perangkap fokus modal dan penguncian gulir body) saat viewport melebar ke
  `layoutQuery` atau `prefers-reduced-motion` aktif, dan menutup secara normal
  pada perubahan rute seluler.
- **Persistensi penciutan** — mengubah status penciutan menyimpannya ke store pengaturan
  di bawah `persistKey` (dan dipulihkan saat mount). Tanpa
  `persistKey`, penciutan hanya tersimpan di memori.
- **Aksesibilitas** — merender `SkipLink` ke `#main-content`,
  landmark `role="main"`, dan label ARIA untuk header / navigasi.

### `DashboardContent` {#dashboardcontent}

Pembungkus opsional dengan padding untuk konten yang dirender di dalam `<main>` dasbor
(berguna saat Anda tidak meneruskan `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Kepadatan tata letak {#layout-density}

Kepadatan adalah pengaturan pada store pengaturan Prism, bukan prop tata letak —
baca/tulis menggunakan `useSettingsStore`:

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

`ComponentDensity` bernilai `'compact' | 'standard' | 'comfortable'`. Tabel,
daftar, dan formulir meresponsnya melalui token spasi tema.

## Tata letak autentikasi {#auth-layouts}

Terdapat tiga shell autentikasi. `AuthSplitLayout` dan `AuthSimpleLayout` berbagi
header tautan bantuan (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), sedangkan
`AuthCenteredLayout` hanya merender logo sudut opsional dan kartu di tengah.
Tidak satu pun dari mereka memerlukan `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulir berpusat pada kartu di atas gradien halus — default untuk masuk /
daftar / atur ulang / verifikasi.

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

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Pendamping: `AuthCenteredContent` — pembungkus kartu mandiri
(`children`, `maxWidth = 420`, `sx`) untuk menyusun shell terpusat Anda sendiri.

### `<AuthSplitLayout>` {#authsplitlayout}

Layar terpisah: panel ilustrasi bermerek di sebelah kiri (disembunyikan di bawah `md`),
formulir di sebelah kanan. Menyertakan tautan bantuan bawaan di header.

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

| Prop | Tipe | Default |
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

Panel ilustrasi disembunyikan di bawah breakpoint `md`; formulir
kemudian mengambil lebar penuh. Pendamping `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) dan `AuthSplitContent`
(`children` / `maxWidth` / `sx`) memungkinkan Anda merakit tata letak terpisah kustom.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimal hanya dengan header tautan bantuan — untuk halaman kesalahan (404 /
500), halaman pemeliharaan, atau formulir autentikasi ringkas.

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

| Prop | Tipe | Default |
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

Dengan `compact`, konten dipusatkan dalam kolom `448px`; jika tidak, konten
mengisi `<Container maxWidth={maxWidth}>`. Pendamping:
`SimpleCompactContent` (`children` / `sx`) untuk pembungkus ringkas saja.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` me-mount `LayoutProvider` untuk Anda. Gunakan secara langsung
hanya saat Anda membangun shell bergaya dasbor kustom dari primitif
dan memerlukan akses ke konfigurasi tata letak + status navigasi.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` menyimpan: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, dan `compactLayout`.

### Hook {#hooks}

| Hook | Mengembalikan |
| ---- | ------------- |
| `useLayoutContext()` | Konteks lengkap: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Melempar error di luar `LayoutProvider`. |
| `useLayoutConfig()` | Hanya `LayoutConfig` saat ini. |
| `useSidenavVisible()` | `true` untuk `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` untuk `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` untuk pathname tertentu (teruskan `useLocation().pathname` dari router Anda). |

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

## Primitif inti (shell kustom) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="id" />

Jika tidak ada shell bawaan yang sesuai, susun shell Anda sendiri dari primitif
inti. Tidak ada `<CoreLayout>` — `LayoutSection` adalah kontainer akar,
`HeaderSection` adalah header berbasis slot, dan `MainSection` adalah
`<main>` dengan padding.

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

| Prop | Tipe | Catatan |
| ---- | ---- | ------- |
| `headerSection` | `ReactNode` | Dirender di bagian atas |
| `sidebarSection` | `ReactNode` | Merender baris flex sidebar+main jika ada |
| `footerSection` | `ReactNode` | Dirender di bagian bawah kolom utama |
| `children` | `ReactNode` | Konten utama |
| `cssVars` | `Record<string, string \| number>` | Menimpa variabel CSS tata letak |
| `sx` | `SxProps<Theme>` | — |

`MainSection` hanya menerima `children` + `sx` (kolom flex `<main>` dengan padding).

### `HeaderSection` {#headersection}

`AppBar` sticky berbasis slot dengan efek blur/elevasi saat digulir. Digunakan
secara internal oleh tata letak dasbor serta tata letak autentikasi
terpisah/sederhana; dapat digunakan secara mandiri.

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` + `toolbar` | — | Mengatur gaya setiap slot, kontainer, atau toolbar |
| `disableSticky` | `boolean` | `false` | Menggunakan `position="static"` |
| `disableOffset` | `boolean` | `false` | Menonaktifkan lapisan latar belakang blur saat digulir |
| `disableElevation` | `boolean` | `false` | Menonaktifkan bayangan saat digulir |
| `containerized` | `boolean` | `false` | Membungkus toolbar dalam `Container` dengan lebar maksimum |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Lebar kontainer saat `containerized` aktif |
| `sx` | `SxProps<Theme>` | — | — |

Pendampingnya, `HeaderToolbar` (`children` / `sx`), adalah toolbar polos
tanpa pembungkus `AppBar`.

### `UserMenu` {#usermenu}

Dropdown akun yang dipicu avatar, dirancang untuk `rightArea` pada header.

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

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (wajib) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Setiap `UserMenuItem` berbentuk `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Menggabungkan tata letak dalam satu aplikasi {#mixing-layouts-in-one-app}

Tata letak hanyalah pembungkus elemen rute — react-router 7 menangani sisanya.
Saat menggunakan `AuthGuard` dan `GuestGuard` dari `@omnitron-dev/prism/auth` (atau
`@omnitron-dev/prism/blocks`), teruskan hook `useAuth` Anda; jika Anda mengimpor
guard yang terhubung ke konteks dari `@omnitron-dev/netron-react/auth`, `useAuth`
dibaca dari `<AuthProvider>` secara otomatis:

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

(`ConsoleShell` adalah pembungkus `DashboardLayout` yang ditampilkan di bagian atas
halaman ini; komponen ini merender `<Outlet />` untuk rute anak yang cocok.)

## Lihat juga {#see-also}

- [Blok](./blocks.md) — komposit yang sering ditempatkan di dalam tata letak
- [Katalog komponen](./components.md) — komponen yang digunakan dalam tata letak kustom
- [Tema](./theme.md) — token kepadatan / jarak
