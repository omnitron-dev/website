---
sidebar_position: 4
id: "id/frontend/prism/layouts"
slug: "/id/docs/frontend/prism/layouts"
title: "Tata Letak"
description: "DashboardLayout + tiga tata letak autentikasi + primitif tata letak inti."
locale: "id"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Tata Letak {#layouts}

Tata letak adalah komponen kerangka halaman — komponen ini mengelola bagian chrome (bilah sisi, header, footer) dan menyisipkan konten rute Anda (biasanya `<Outlet />` dari react-router).

Semuanya berada di bawah **satu** subpath tunggal, `@omnitron-dev/prism/layouts`. **Tidak ada** deep import `/layouts/dashboard`, `/layouts/auth`, atau `/layouts/core` — peta `exports` paket hanya mendeklarasikan `./layouts`, sehingga deep import tidak akan dapat di-resolve.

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
| `DashboardLayout` | Kerangka aplikasi lengkap — sidenav / topnav / kombo + header + konten |
| `DashboardContent` | Pembungkus konten dengan padding untuk digunakan di dalam `<main>` dasbor |
| `PanelLayout` / `SidebarToggle` | Navigasi bersarang dengan state ciutkan independen dan kontrol tepi bersama |
| `Sidenav` / `MobileSidenav` | Bilah sisi desktop / seluler (dirender oleh `DashboardLayout`) |
| `AuthCenteredLayout` | Kerangka autentikasi kartu terpusat (masuk / daftar / atur ulang) |
| `AuthSplitLayout` | Kerangka autentikasi layar terbagi (ilustrasi + formulir) |
| `AuthSimpleLayout` | Kerangka autentikasi/galat/pemeliharaan minimal |
| `LayoutProvider` | Penyedia konteks yang menyimpan konfigurasi tata letak + state navigasi |
| `LayoutSection` / `MainSection` | Primitif struktural untuk kerangka kustom |
| `HeaderSection` / `HeaderToolbar` | Header melekat berbasis slot |
| `UserMenu` | Dropdown akun dengan pemicu avatar untuk `rightArea` header |

**Tidak ada** komponen tunggal `<AuthLayout>` (hanya _tipe_ `AuthLayoutProps` / `AuthLayoutVariant`), dan **tidak ada** `<CoreLayout>` — kerangka minimal disusun dari `LayoutSection` + `HeaderSection`, atau Anda dapat menggunakan `AuthSimpleLayout`.

## Navigasi sekunder dengan `<PanelLayout>` {#secondary-navigation-with-panellayout}

Gunakan satu `DashboardLayout` aplikasi dan tempatkan `PanelLayout` di dalamnya untuk daftar isi korpus, navigasi dokumen, indeks grafik, atau alat administrasi. Setiap panel dapat diciutkan secara independen. Editor utama tetap terpasang (mounted) saat panel diciutkan atau laci selulernya dibuka. Render panel sebagai fungsi untuk menyediakan navigasi ringkas sambil mempertahankan komponen yang sama beserta state-nya. Node React biasa tetap terpasang tetapi tersembunyi saat diciutkan. Laci seluler mempertahankan isinya di antara pembukaan.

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

`PanelLayout` tidak memerlukan router. `navigationKey` menutup laci seluler setelah host mengubah pilihan; aplikasi berbasis rute dapat meneruskan `useLocation().key`. Ini tidak mengatur ulang preferensi desktop. Gunakan nilai `persistKey` yang berbeda untuk bilah sisi aplikasi dan setiap jenis panel bersarang. Breakpoint desktop bawaannya adalah `md`, lebar terbentang adalah 264 px, dan offset melekat adalah 88 px. Rel ringkasnya memiliki lebar 64 px. Tingginya identik pada kedua mode: secara bawaan `calc(100dvh - (offset + 24px))`. Timpa `height` untuk permukaan tersemat seperti grafik, serta `collapsedWidth`, `layoutQuery`, `width`, `offset`, dan `sx` sesuai kebutuhan. `DocSidebar` mendukung `compact`, label tooltip/aksesibilitas lengkap, identitas tujuan aktif, dan nilai `shortLabel` item opsional. Sembunyikan kontrol pencarian tambahan alih-alih melepasnya (unmount) ketika mempertahankan state inputnya penting. Dasbor dan panel bersarang berbagi `SidebarToggle` dan `Scrollbar` bertema; gaya bilah gulir juga berlaku pada wilayah overflow bersarang melalui CSS baseline Prism. Pada penunjuk presisi (fine pointer), thumb muncul saat di-hover atau saat fokus keyboard berada di dalam wilayah tanpa mengubah tata letak. Input sentuh menjaga kontrol bawaan tetap terlihat; mode forced-colors mempertahankan warna dan dimensi bawaan.

Komponen ini menggunakan kontrol MUI bawaan dan penyimpanan pengaturan Prism bersama, termasuk fallback kegagalan penyimpanannya. Isi panel dapat dipasang ulang (remount) saat melintasi breakpoint seluler; angkat draf yang persisten dan state pencarian ke fitur pemiliknya.

`DashboardLayout.labels` melokalkan pembukaan/penutupan navigasi, ciutkan/bentangkan, landmark utama, dan tautan lompat (skip link). `slotProps.main.id` dan `className` terintegrasi dengan navigasi fokus dan fragmen aplikasi. Laci selulernya menutup pada navigasi router yang sebenarnya; tujuan yang diciutkan mempertahankan nama yang dapat diakses dan nilai `aria-current`. Situs web publik dan ruang kerja harus merender kerangka terpisah, alih-alih menempatkan seluruh aplikasi di dalam kontainer pemasaran terbatas.

## `<DashboardLayout>` {#dashboardlayout}

Kerangka konsol admin / operator. Komponen ini membungkus turunannya di dalam [`LayoutProvider`](#layoutprovider) dan merender header beserta sidenav, topnav, atau keduanya — digerakkan oleh `initialConfig.navigationMenuType` (`'sidenav'` secara bawaan).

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

### Ruang kerja terbatas {#bounded-workspaces}

Untuk terminal, editor, dan konsol infrastruktur, atur `contentMode="workspace"`. Kerangka ini menggunakan `100dvh`, menjaga header dan footernya tetap berada dalam tinggi yang tersedia, serta memberi wilayah utama `minHeight: 0` dan overflow tersembunyi. Turunan harus menggunakan ukuran flex dengan `minHeight: 0` dan `minWidth: 0`; letakkan pengguliran pada panel yang memilikinya. Untuk menggulir halaman biasa di dalam kerangka yang sama, gunakan `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Mode `document` bawaan mempertahankan pengguliran halaman normal untuk aplikasi lainnya.

### Properti {#props}

| Properti | Tipe | Bawaan | Catatan |
| -------- | ---- | ------ | ------- |
| `children` | `ReactNode` | — | Konten halaman (`<Outlet />` Anda) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Alur dokumen, atau kerangka terbatas viewport yang panelnya mengelola pengguliran sendiri |
| `navData` | `LayoutNavData` | — | Pohon navigasi — `LayoutNavSection[]` (lihat di bawah) |
| `headerSlots` | `HeaderSlots` | — | Konten header per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo yang ditampilkan di sidenav (dan sebagai slot kiri header seluler) |
| `compactLogo` | `ReactNode` | — | Logo ringkas yang ditampilkan di rel navigasi diciutkan / mini |
| `labels` | `Partial<DashboardLabels>` | — | Label aksesibilitas terlokalisasi untuk kontrol navigasi kerangka |
| `footer` | `ReactNode` | — | Dirender di bagian bawah kolom utama |
| `sidenavFooter` | `ReactNode` | — | Konten footer yang disematkan di dalam sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint pada/di atas mana sidenav desktop tampil dan laci seluler/tombol menu bersembunyi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Konfigurasi tata letak awal (jenis navigasi, varian sidenav, warna navigasi, …) |
| `persistKey` | `string` | — | Saat diatur, state ciutkan sidenav bertahan di `localStorage` di bawah kunci ini. Gunakan kunci unik per tata letak (misalnya `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` diteruskan ke `HeaderSection`; `main` menerima `{ id, className, sx, disablePadding, maxWidth }` |

**Tidak ada** properti `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Header disusun melalui `headerSlots`; logo melalui `logo`; navigasi menggunakan `navData`; dan visibilitas item navigasi dinyatakan per item dengan `allowedRoles` / `allowedPermissions` (lihat [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Tombol menu seluler bersifat otomatis"}
Saat sidenav aktif, `DashboardLayout` menyuntikkan `<IconButton>` hamburger ke `leftArea` header di bawah `layoutQuery` (tombol ini membuka/menutup laci seluler). Anda tidak perlu menambahkannya sendiri — apa pun yang Anda teruskan di `headerSlots.leftArea` akan dirender **setelahnya**.
:::

### `LayoutNavData` {#layoutnavdata}

Navigasi berupa daftar **bagian (section)**, masing-masing dengan subheader opsional dan daftar item:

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

Bilah sisi dan navigasi atas menyorot bagian untuk pathname saat ini. Sejak Prism 0.4.15, tautan internal dapat membawa filter atau fragmen dan tetap menandai bagiannya sebagai aktif. Misalnya, tautan ke `/projects/reports/apps?stack=dev` tetap tersorot pada `/projects/reports/apps/dev/api`.

- **Exact match** membandingkan segmen jalur setelah menghapus query, fragmen, dan garis miring penutup (trailing slash).
- **`deepMatch`** juga mencocokkan jalur turunan secara bawaan. Gunakan `deepMatch: false` pada ikhtisar ruang kerja sehingga membuka bagian turunan akan memindahkan sorotan ke sana.
- **`selectionPrefix`** menambahkan prefiks literal untuk URL alternatif. Entri di `/communities` dapat menggunakan `selectionPrefix: '/c/'` agar tetap aktif di `/c/opensource`. Garis miring terakhir membedakan prefiks ini dari `/calendar`.

Item dengan `children` dirender sebagai grup yang dapat dibentangkan secara sebaris (inline); induk tetap tersorot ketika salah satu turunannya aktif.

### Perilaku {#behaviour}

- **Jenis navigasi** — `initialConfig.navigationMenuType` memilih `'sidenav'` (bawaan), `'topnav'`, atau `'combo'` (keduanya). Sidenav dan kombo merender `Sidenav` + `MobileSidenav`; topnav dan kombo merender bilah `Topnav`.
- **Varian sidenav** — `initialConfig.sidenavVariant` bernilai `'default'`, `'mini'`, atau `'stacked'`; lebarnya berasal dari `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsif** — pada/di atas `layoutQuery`, `Sidenav` desktop tampil dan konten utama digeser sebesar lebar laci; di bawahnya, bilah sisi menjadi laci `MobileSidenav` yang dibuka/ditutup oleh tombol menu header yang disuntikkan. `MobileSidenav` me-resolve breakpoint melalui `useTheme()` (berfungsi baik dengan tema kustom maupun tema MUI bawaan) dan segera menutup laci yang terbuka (`transitionDuration: 0`, melepaskan perangkap fokus modal dan penguncian gulir body) ketika viewport melebar ke `layoutQuery` atau rute berubah.
- **Persistensi ciutkan** — pengalihan status ciutkan disimpan ke penyimpanan pengaturan di bawah `persistKey` (dan dipulihkan saat mount). Tanpa `persistKey`, status ciutkan hanya berada di memori.
- **Aksesibilitas** — merender `SkipLink` ke `#main-content`, landmark `role="main"`, dan label ARIA untuk header / navigasi.

### `DashboardContent` {#dashboardcontent}

Pembungkus opsional dengan padding untuk konten yang dirender di dalam `<main>` dasbor (praktis saat Anda tidak meneruskan `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Properti | Tipe | Bawaan |
| -------- | ---- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Kepadatan tata letak {#layout-density}

Kepadatan adalah pengaturan pada penyimpanan pengaturan Prism, bukan properti tata letak — baca/tulis pengaturannya dengan `useSettingsStore`:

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

`ComponentDensity` bernilai `'compact' | 'standard' | 'comfortable'`. Tabel, daftar, dan formulir meresponsnya melalui token spasi tema.

## Tata letak autentikasi {#auth-layouts}

Terdapat tiga shell autentikasi. Ketiganya berbagi pola header tautan bantuan,
tetapi berbeda dalam cara formulir dibingkai. Tidak satu pun dari ketiganya memerlukan `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulir dalam kartu di tengah pada latar gradasi halus — bawaan untuk masuk /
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
kemudian mengambil lebar penuh. Komponen pendamping `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) dan `AuthSplitContent`
(`children` / `maxWidth` / `sx`) memungkinkan Anda merangkai tata letak terpisah kustom.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimal yang hanya memiliki header tautan bantuan — untuk halaman galat (404 /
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
`SimpleCompactContent` (`children` / `sx`) khusus untuk pembungkus ringkas.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` memasang `LayoutProvider` untuk Anda. Gunakan secara langsung
hanya ketika Anda membangun shell bergaya dasbor kustom dari primitif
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

### Hooks {#hooks}

| Hook | Nilai kembalian |
| ---- | --------------- |
| `useLayoutContext()` | Konteks lengkap: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Melempar galat di luar `LayoutProvider`. |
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
inti. Tidak ada `<CoreLayout>` — `LayoutSection` adalah kontainer
akar, `HeaderSection` adalah header berbasis slot, dan `MainSection` adalah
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
| `sidebarSection` | `ReactNode` | Merender baris flex sidebar+main jika tersedia |
| `footerSection` | `ReactNode` | Dirender di bagian bawah kolom utama |
| `children` | `ReactNode` | Konten utama |
| `cssVars` | `Record<string, string \| number>` | Menimpa variabel CSS tata letak |
| `sx` | `SxProps<Theme>` | — |

`MainSection` hanya menerima `children` + `sx` (kolom flex `<main>` dengan padding).

### `HeaderSection` {#headersection}

`AppBar` sticky berbasis slot dengan efek blur/elevasi saat digulir. Digunakan
secara internal oleh tata letak dasbor serta autentikasi terpisah/sederhana; dapat digunakan
secara mandiri.

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` | — | Mengatur gaya setiap slot |
| `disableSticky` | `boolean` | `false` | Gunakan `position="static"` |
| `disableOffset` | `boolean` | `false` | Nonaktifkan lapisan latar belakang blur saat digulir |
| `disableElevation` | `boolean` | `false` | Nonaktifkan bayangan saat digulir |
| `containerized` | `boolean` | `false` | Bungkus toolbar dalam `Container` berlebar maksimum |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Lebar kontainer saat `containerized` aktif |
| `sx` | `SxProps<Theme>` | — | — |

Pendamping `HeaderToolbar` (`children` / `sx`) adalah toolbar polos
tanpa pembungkus `AppBar`.

### `UserMenu` {#usermenu}

Dropdown akun yang dipicu avatar, dirancang untuk `rightArea` di header.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Setiap `UserMenuItem` berbentuk `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Menggabungkan tata letak dalam satu aplikasi {#mixing-layouts-in-one-app}

Tata letak hanyalah pembungkus elemen rute — react-router 7 menangani sisanya:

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

(`ConsoleShell` adalah pembungkus `DashboardLayout` yang ditampilkan di bagian atas
halaman ini; komponen ini merender `<Outlet />` untuk rute anak yang cocok.)

## Lihat juga {#see-also}

- [Blok](./blocks.md) — komposit yang sering ditempatkan di dalam tata letak
- [Katalog komponen](./components.md) — komponen yang digunakan dalam tata letak kustom
- [Tema](./theme.md) — token kepadatan / jarak
