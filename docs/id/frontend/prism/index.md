---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desain (*design system*). Komponen siap pakai yang sadar-tema (*theme-aware*) dan seluruh blok UI untuk membangun frontend React produksi — dibangun di atas **MUI v9** + **React 19**, terintegrasi dengan **react-hook-form + zod**, dan siap digunakan langsung untuk **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, letakkan provider dan komponen Prism interaktif di batas klien (*client boundary*). Titik masuk (*entry point*) UI yang dipublikasikan mendeklarasikan `"use client"`. Titik masuk yang netral terhadap server tanpa `"use client"` (dan tanpa dependensi runtime React atau MUI) mencakup `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor`, dan `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua upstream tersebut:

- **Tanpa `forwardRef`** — React 19 merutekan `ref` melalui props secara langsung, sehingga setiap komponen menerima `ref` sebagai prop normal.
- **API `slotProps`** — pengganti v9 untuk keluarga `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` yang lama.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — singkatan `<Grid item xs={...}>` dari v1 sudah dihapus.
- **Kelas posisi untuk kontrol berkelompok** — `ToggleButtonGroup` dan `ButtonGroup` menandai elemen anak dengan `firstButton` / `middleButton` / `lastButton`; override tema menargetkan kelas-kelas tersebut alih-alih selektor saudara `:not(:first-of-type)` yang sudah usang.

Lihat [Komponen → Refs (React 19)](./components.md#refs-react-19)
dan [Komponen → MUI v9 slot props](./components.md#mui-v9-slot-props)
untuk contekan migrasi di sisi konsumen.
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

- [**Blok**](./blocks.md) — salin `<DashboardBlock>`, isi slot-nya, langsung rilis satu layar.
- [**Tata letak**](./layouts.md) — kelola perutean sendiri; gunakan `<DashboardLayout>` sebagai kerangka utama (*shell*).
- [**Komponen**](./components.md) — rakit dari `<Card>` / `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palet, tipografi, bayangan, kepadatan (*density*), mode gelap.
- [**Formulir**](./forms.md) — formulir berbasis skema dengan `<Field>` + `SchemaProvider`.
- [**Katalog hook**](./hooks-catalog.md) — seluruh 55 React hook.
- [**Peta**](./maps.md) — peta MapLibre yang di-host sendiri, penanda (*marker*), pemilih titik (*point picker*), dan lapisan cakupan (*coverage layer*).

## Ekspor subpath {#subpath-exports}

Subpath publik merupakan ekspor paket eksplisit dengan deklarasi JavaScript dan TypeScript yang sesuai. Misalnya, `./components/card`, `./components/table`, `./components/tabs`, `./components/chart`, dan `./components/map` tersedia. Direktori sumber saja tidak membuat jalur impor publik; tidak ada ekspor komponen wildcard.

Impor bernama (*named import*) dari root atau `./components` akan membuang modul komponen yang tidak digunakan. Mengimpor `Card` tidak akan menyertakan mesin editor, peta, atau grafik. Pilih subpath publik jika hal itu membuat batas *lazy-loading* suatu rute menjadi lebih jelas. Editor, peta, dokumen riset, dan pemilih emoji sebaiknya dimuat bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang membutuhkan CSS; gaya ini tetap bersifat *side-effectful* dan bertahan dalam optimasi produksi, sementara deklarasi `.d.ts` yang dipublikasikan menghapus impor CSS *side-effect* internal dan mempertahankan augmentasi tipe store Immer milik Zustand. Registrasi lokal kalender tetap berada bersama komponennya. CI membangun konsumen dari arsip paket yang sebenarnya dan memverifikasi penghapusan dependensi yang tidak digunakan sekaligus pelestarian dependensi kalender, peta, dan stylesheet. Jalankan `pnpm check:packages` setelah build workspace (atau `pnpm -F @omnitron-dev/prism run test:dist` untuk memeriksa langsung titik masuk hasil build, impor statis, dan anggaran byte). Ukur chunk aplikasi akhir secara terpisah: ukurannya bergantung pada komponen yang dipilih, peer dependency, dan batas rute.


| Subpath | Yang diekspor |
| ------- | ------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak digunakan akan dibuang |
| `@omnitron-dev/prism/ui` | Primitif MUI v9 terkurasi, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, serta `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, bayangan, preset, utilitas warna, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Override tema merek Omnitron bersama (`omnitronTheme`), token, dan `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon`, dan 45+ ikon semantik |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinator provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` LTR tetap, `<PrismThemeScript>`, `createPrismSsrThemeScope`, dan `usePrismContext` tanpa membundel `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen (ditambah 37 subpath per-komponen di bawah `/components/*` — lihat [Katalog komponen](./components.md#opt-in-component-imports) — dan 5 subpath `styles.css` yang *side-effectful* untuk `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre (*lazy-loaded* dengan PMTiles saat mount), penanda, lapisan (`MapSource`, `MapLayer`, `MapPopup`, `useMap`), dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` dengan blok kode bersorotan sintaks, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` dengan blok kode polos yang dapat diedit — menghilangkan grammar lowlight dan pemilih bahasa |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` hanya-baca dan `registerTipTapNode` tanpa dependensi editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` perender Markdown + HTML tersanitasi tanpa grammar sorotan sintaks |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` perender glif tanpa katalog pencarian pemilih emoji |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset-nya berukuran ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` tanpa bilah alat filter lengkap atau barrel ikon |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pil status mandiri |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` yang netral terhadap server (tanpa `"use client"`, tanpa React atau MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitas pemformatan desimal dan jumlah koin yang netral terhadap server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper formulir berbasis skema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Seluruh 55 React hook |
| `@omnitron-dev/prism/state` | Factory store berbasis Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan (*vision simulation*) |
| `@omnitron-dev/prism/netron` | Netron RPC terpadu, tipe pembacaan terbatas (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard autentikasi, UI koneksi (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transport token, dan hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher yang netral terhadap server (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (digunakan oleh bin `prism`) |

*Tree-shaking* bekerja di setiap subpath — impor cakupan terkecil
yang dibutuhkan bundler Anda.

## Konfigurasi minimum {#minimum-wiring}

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

`<PrismProvider>` membangun temanya sendiri — Anda tidak memanggil `createPrismTheme()` lalu menyerahkannya, dan tidak ada prop `theme` untuk menerimanya. Provider ini membaca store pengaturan (bersifat persisten, sehingga pilihan pengguna tetap bertahan setelah muat ulang halaman), kembali ke `defaultSettings` untuk nilai apa pun yang belum diatur, menyelesaikan `mode: 'system'` berdasarkan preferensi OS, lalu memanggil `createPrismTheme()` dengan hasilnya. Konsol Omnitron menyediakan `mode`, `preset`, dan `direction` melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily`, dan `navLayout`. Untuk penyesuaian tingkat MUI gunakan `themeOverrides`, yang digabungkan ke dalam tema yang dihasilkan; `config` membawa konfigurasi non-tema. `createPrismTheme()` diekspor untuk membangun tema di luar provider (pohon MUI mandiri, pengujian snapshot), bukan untuk dimasukkan kembali ke dalamnya.

Selain tema, provider menyiapkan `CacheProvider` dari Emotion, `ThemeProvider` dari MUI, `PrismContext`, `LocalizationProvider` untuk dayjs (`dateAdapterLocale`, `dateLocaleText`), gaya global filter penglihatan (*vision-filter*), dan `CssBaseline`. Provider ini **tidak** memasang `<SnackbarProvider>` atau `<PrismIconProvider>` — pasang `<SnackbarProvider>` secara eksplisit saat memanggil `useSnackbar()`, dan `<PrismIconProvider>` saat menimpa keluarga ikon semantik.

Untuk aplikasi yang lebih kompleks, gunakan `<ProviderStack>` (atau `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` dari `@omnitron-dev/prism/core`) guna menyusun beberapa provider secara rapi:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Manajemen state — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism menyertakan factory store berbasis Zustand (Immer + DevTools + persistensi localStorage opsional yang sudah terpasang). Gunakan `createPrismStore` untuk state umum dan `createPersistedStore` untuk state persisten dengan migrasi sadar-versi (*version-aware*):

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

Untuk preferensi persisten dengan migrasi, teruskan `version`
beserta callback `migrate` melalui opsi persistensi:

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

Saat Anda menaikkan `version`, state persisten dari versi yang lebih lama akan dijalankan melalui `migrate` sebelum diterapkan. (Lihat juga helper pengaturan berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan `getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk permukaan API yang sebenarnya dan alur kerja verifikasi tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding autentikasi + UI siap pakai untuk aplikasi yang berkomunikasi dengan backend Titan melalui Netron:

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

Titik masuk `@omnitron-dev/prism/netron` juga mengekspor ulang komponen UI status koneksi dan otorisasi (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transport token klien (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware galat autentikasi (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (dengan `SensitiveQueryOptions`), serta seluruh hook `@omnitron-dev/netron-react` — lihat [netron/react](../netron/react.md) untuk referensi hook lengkap.

## CLI — biner `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI menggunakan templat dari `templates/` (disertakan bersama
paket) ditambah skema di `registry.json` untuk metadata
komponen yang tersedia.

## Praktik terbaik {#best-practices}

- **Pilih lapisan terkecil.** [`<DashboardBlock>`](./blocks.md)
  lebih cepat daripada menyusunnya dari 12 komponen, tetapi membatasi
  Anda pada API prop-nya. Turun ke [`<DashboardLayout>`](./layouts.md)
  + komponen ketika Anda membutuhkan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Beberapa provider membuat
  konteks tema yang saling bertentangan dan aturan `CssBaseline` yang duplikat.
- **Gunakan entry point yang dideklarasikan.** Lihat [indeks API](../../reference/api-index.mdx);
  jalur per komponen yang sembarang tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa
  boilerplate per field.
- **Tampilkan error formulir secara inline dengan `<FormAlert>`**; gunakan
  toast (`<Snackbar>`) khusus untuk event latar belakang yang bersifat sementara.
- **`createPrismStore` / `createPersistedStore` dibandingkan
  Zustand mentah** untuk state apa pun yang persisten — helper pengaturan
  berversi menangani migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI komponen](./cli.md) — menyalin dan memelihara sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget dengan
  prop + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata letak](./layouts.md) — tiga shell aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir yang memahami skema
- [Katalog hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — hook React untuk RPC
- [Ikhtisar frontend](../overview.md) — gambaran tiga paket
