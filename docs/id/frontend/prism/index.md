---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desain. Komponen siap pakai yang peka terhadap tema dan keseluruhan blok UI untuk membangun frontend React produksi — dibangun di atas **MUI v9** + **React 19**, terintegrasi dengan **react-hook-form + zod**, siap digunakan untuk **Vite / Next / Remix** langsung tanpa konfigurasi rumit.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, tempatkan provider dan komponen Prism interaktif pada batas klien. Titik masuk UI yang dipublikasikan mendeklarasikan `"use client"`. Titik masuk yang netral terhadap server tanpa `"use client"` (dan tanpa dependensi runtime React atau MUI) mencakup `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor`, dan `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua upstream:

- **Tanpa `forwardRef`** — React 19 meneruskan `ref` secara langsung melalui props, sehingga setiap komponen menerima `ref` sebagai prop biasa.
- **API `slotProps`** — pengganti v9 untuk keluarga prop lama `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — penulisan singkat `<Grid item xs={...}>` dari v1 telah dihapus.
- **Kelas posisi untuk kontrol berkelompok** — `ToggleButtonGroup` dan `ButtonGroup` menandai elemen anak dengan `firstButton` / `middleButton` / `lastButton`; penimpaan tema menargetkan kelas-kelas tersebut alih-alih selektor saudara `:not(:first-of-type)` yang sudah usang.

Lihat [Komponen → Refs (React 19)](./components.md#refs-react-19) dan [Komponen → Slot props MUI v9](./components.md#mui-v9-slot-props) untuk panduan ringkas migrasi di sisi pengguna.
:::

## Tiga lapisan API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Pilih tingkat yang sesuai dengan kebutuhan Anda:

- [**Blocks**](./blocks.md) — salin `<DashboardBlock>`, isi slotnya, dan luncurkan satu layar.
- [**Layouts**](./layouts.md) — kelola perutean sendiri; gunakan `<DashboardLayout>` untuk kerangka antarmuka.
- [**Components**](./components.md) — rangkai dari `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — palet, tipografi, bayangan, kepadatan, mode gelap.
- [**Forms**](./forms.md) — formulir berbasis skema dengan `<Field>` + `SchemaProvider`.
- [**Katalog hooks**](./hooks-catalog.md) — seluruh 55 React hook.
- [**Maps**](./maps.md) — peta MapLibre yang di-host sendiri, penanda, pemilih titik, dan lapisan cakupan.

## Ekspor subpath {#subpath-exports}

Subpath publik adalah ekspor paket eksplisit dengan deklarasi JavaScript dan TypeScript yang sesuai. Misalnya, `./components/card`, `./components/table`, `./components/tabs`, `./components/chart`, dan `./components/map` tersedia. Direktori sumber itu sendiri tidak otomatis menciptakan jalur impor publik; tidak ada ekspor komponen wildcard.

Impor bernama dari root atau `./components` membuang modul komponen yang tidak digunakan. Mengimpor `Card` tidak akan menyertakan mesin editor, peta, maupun grafik. Pilih subpath publik jika hal tersebut memperjelas batas lazy-loading suatu rute. Editor, peta, dokumen riset, dan pemilih emoji sebaiknya dimuat bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang memerlukan CSS; gaya ini tetap bersifat side-effectful dan dipertahankan selama optimasi produksi, sementara deklarasi `.d.ts` yang dipublikasikan menghapus impor CSS efek samping internal dan mempertahankan augmentasi tipe store Immer milik Zustand. Registrasi lokal kalender tetap berada bersama komponennya. CI membangun konsumen dari arsip paket sebenarnya dan memverifikasi penghapusan dependensi yang tidak digunakan sekaligus pelestarian dependensi kalender, peta, dan stylesheet. Jalankan `pnpm check:packages` setelah build workspace (atau `pnpm -F @omnitron-dev/prism run test:dist` untuk memeriksa langsung titik masuk hasil build, impor statis, dan anggaran ukuran byte). Ukur chunk aplikasi akhir secara terpisah: ukurannya bergantung pada komponen yang dipilih, peer dependencies, dan batas rute.

| Subpath | Apa yang diekspor |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak digunakan akan dibuang |
| `@omnitron-dev/prism/ui` | Primitif MUI v9 terkurasi (118 ekspor), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, dan `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palet, tipografi, bayangan, preset, utilitas warna, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Penimpaan tema merek Omnitron bersama (`omnitronTheme`), token, dan `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon`, dan 45+ ikon semantik |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (menerima `muiLocale`), `<ProviderStack>`, kombinator provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pembantu ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` LTR tetap, `<PrismThemeScript>`, `createPrismSsrThemeScope`, dan `usePrismContext` tanpa membundel `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Tampilan autentikasi mandiri (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen (ditambah 38 subpath per komponen di bawah `/components/*` — lihat [Katalog komponen](./components.md#opt-in-component-imports) — dan 5 subpath `styles.css` yang bersifat side-effectful untuk `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` tanpa bundel pemilih tanggal/waktu atau editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre (dimuat secara lazy dengan PMTiles saat mount), penanda, lapisan (`MapSource`, `MapLayer`, `MapPopup`, `useMap`), dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` dengan blok kode berpenyorotan sintaks, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` dengan blok kode polos yang dapat diedit — menghilangkan tata bahasa lowlight dan pemilih bahasa |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` baca-saja dan `registerTipTapNode` tanpa dependensi editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` perender Markdown + HTML yang disanitasi tanpa tata bahasa penyorotan sintaks |
| `@omnitron-dev/prism/components/emoji` | Perender glif `<Emoji>` tanpa katalog pencarian pemilih emoji |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset-nya berukuran ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` tanpa bilah alat filter lengkap atau barrel ikon |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Pil status mandiri `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` yang netral terhadap server (tanpa `"use client"`, tanpa React atau MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitas pemformatan desimal dan jumlah koin yang netral terhadap server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Pembantu formulir berbasis skema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Seluruh 55 React hook |
| `@omnitron-dev/prism/state` | Pabrik store berbasis Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan |
| `@omnitron-dev/prism/netron` | Netron RPC terpadu, tipe pembacaan terbatas (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard autentikasi, UI koneksi (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transpor token, dan hooks |
| `@omnitron-dev/prism/http` | Pembantu pengambil HTTP yang netral terhadap server (`createHttpClient`, `http`; ditambah tipe `HttpClient`) |
| `@omnitron-dev/prism/cli` | Pembantu CLI (digunakan oleh biner `prism`) |

Tree-shaking bekerja pada setiap subpath — impor cakupan terkecil yang dibutuhkan bundler Anda.

## Pengkabelan minimum {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="id" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` membangun temanya sendiri — Anda tidak perlu memanggil `createPrismTheme()` dan meneruskannya, dan tidak ada prop `theme` untuk menerimanya. Provider ini membaca store pengaturan (bersifat persisten, sehingga pilihan pengguna tetap bertahan setelah muat ulang), menggunakan `defaultSettings` sebagai cadangan untuk hal yang belum diatur, menentukan `mode: 'system'` berdasarkan preferensi OS, dan memanggil `createPrismTheme()` dengan hasilnya. Konsol Omnitron memasok `mode`, `preset`, dan `direction` melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily`, dan `navLayout`. Untuk penyesuaian tingkat MUI, gunakan `themeOverrides`, yang digabungkan ke dalam tema yang dihasilkan; `config` membawa konfigurasi non-tema. `createPrismTheme()` diekspor untuk membangun tema di luar provider (pohon MUI mandiri, pengujian snapshot), bukan untuk dimasukkan kembali ke dalamnya.

Selain tema, provider ini menyiapkan `CacheProvider` dari Emotion, `ThemeProvider` dari MUI, `PrismContext`, `LocalizationProvider` dari dayjs (`dateAdapterLocale`, `dateLocaleText`), gaya global filter penglihatan, dan `CssBaseline`. Provider ini **tidak** me-mount `<SnackbarProvider>` atau `<PrismIconProvider>` — mount `<SnackbarProvider>` secara eksplisit saat memanggil `useSnackbar()`, dan `<PrismIconProvider>` saat menimpa keluarga ikon semantik.

Untuk aplikasi yang lebih kompleks, gunakan `<ProviderStack>` (atau `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` dari `@omnitron-dev/prism/core`) untuk menyusun beberapa provider secara rapi:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Manajemen state — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism menyertakan pabrik store berbasis Zustand (dengan Immer + DevTools + persistensi localStorage opsional yang sudah terpasang). Gunakan `createPrismStore` untuk state umum dan `createPersistedStore` untuk state persisten dengan migrasi berbasis versi:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Untuk preferensi persisten dengan migrasi, teruskan `version` beserta callback `migrate` melalui opsi persist:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Saat Anda menaikkan `version`, state persisten dari versi sebelumnya akan dijalankan melalui `migrate` sebelum diadopsi. (Lihat juga pembantu pengaturan berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan `getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk permukaan API yang sebenarnya dan alur kerja verifikasi tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding autentikasi + UI yang sudah dikonfigurasi sebelumnya untuk aplikasi
yang berkomunikasi dengan backend Titan melalui Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Untuk pengaturan multi-backend:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Titik masuk `@omnitron-dev/prism/netron` juga mengekspor ulang komponen UI
status koneksi dan otorisasi (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transpor token klien (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware kesalahan autentikasi (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), serta hook React `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` dengan `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — impor `useQueries`,
`LocalTokenStorage`, dan `MemoryTokenStorage` langsung dari `@omnitron-dev/netron-react`
atau `@omnitron-dev/netron-browser`). Lihat
[netron/react](../netron/react.md) untuk referensi hook lengkap.

## CLI — biner `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI menggunakan templat dari `templates/` (disertakan bersama
paket) serta skema di `registry.json` untuk metadata komponen
yang tersedia.

## Praktik terbaik {#best-practices}

- **Pilih lapisan terkecil.** Menggunakan [`<DashboardBlock>`](./blocks.md)
  lebih cepat daripada menyusunnya dari 12 komponen, tetapi membatasi
  Anda pada API prop-nya. Gunakan [`<DashboardLayout>`](./layouts.md)
  + komponen saat Anda membutuhkan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Beberapa provider akan menciptakan
  konteks tema yang saling bertentangan dan menggandakan aturan `CssBaseline`.
- **Gunakan titik masuk yang dideklarasikan.** Lihat [indeks API](../../reference/api-index.mdx);
  jalur per komponen secara acak tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa
  boilerplate per bidang.
- **Tampilkan kesalahan formulir dengan `<FormAlert>` secara inline**; cadangkan
  toast (`<Snackbar>`) untuk peristiwa latar belakang sementara.
- **Gunakan `createPrismStore` / `createPersistedStore` alih-alih Zustand
  mentah** untuk setiap state yang persisten — helper pengaturan berversi
  menangani migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI Komponen](./cli.md) — salin dan kelola sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget beserta
  prop + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata letak](./layouts.md) — tiga shell aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir berbasis skema
- [Katalog hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — hook React untuk RPC
- [Ringkasan frontend](../overview.md) — gambaran tiga paket
