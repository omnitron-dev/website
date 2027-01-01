---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desainnya. Komponen yang sudah
dirangkai sebelumnya dan peka terhadap tema serta seluruh blok UI untuk membangun
frontend React produksi — dibangun di atas **MUI v9** + **React 19**,
terintegrasi dengan **react-hook-form + zod**, siap digunakan langsung untuk
**Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, tempatkan provider dan komponen Prism interaktif
di batas klien. Titik masuk UI yang dipublikasikan mendeklarasikan `"use client"`.
Titik masuk netral-server tanpa `"use client"` (dan tanpa dependensi runtime
React atau MUI) mencakup `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor`, dan
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua upstream:

- **Tanpa `forwardRef`** — React 19 meneruskan `ref` melalui props
  secara langsung, sehingga setiap komponen menerima `ref` sebagai prop biasa.
- **API `slotProps`** — pengganti v9 untuk keluarga prop lama
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — penulisan singkat
  `<Grid item xs={...}>` dari v1 sudah tidak ada.
- **Kelas posisi untuk kontrol berkelompok** —
  `ToggleButtonGroup` dan `ButtonGroup` menandai anak-anaknya dengan
  `firstButton` / `middleButton` / `lastButton`; penimpaan tema
  menargetkan kelas-kelas tersebut alih-alih selektor saudara
  `:not(:first-of-type)` yang sudah usang.

Lihat [Komponen → Refs (React 19)](./components.md#refs-react-19)
dan [Komponen → Prop slot MUI v9](./components.md#mui-v9-slot-props)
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

Pilih tingkatan yang sesuai dengan kebutuhan Anda:

- [**Blok**](./blocks.md) — salin `<DashboardBlock>`, isi
  slot-nya, rilis satu layar.
- [**Tata letak**](./layouts.md) — kelola perutean sendiri; gunakan
  `<DashboardLayout>` sebagai kerangka.
- [**Komponen**](./components.md) — rangkai dari `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palet, tipografi, bayangan,
  kepadatan, mode gelap.
- [**Formulir**](./forms.md) — formulir sadar-skema dengan `<Field>` +
  `SchemaProvider`.
- [**Katalog hook**](./hooks-catalog.md) — seluruh 55 hook React.
- [**Peta**](./maps.md) — peta MapLibre yang di-host sendiri, penanda,
  pemilih titik, dan lapisan cakupan.

## Ekspor subpath {#subpath-exports}

Subpath publik adalah ekspor paket eksplisit dengan deklarasi JavaScript dan
TypeScript yang sesuai. Sebagai contoh, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart`, dan `./components/map` tersedia.
Direktori sumber saja tidak membuat jalur impor publik; tidak ada
ekspor komponen wildcard.

Impor bernama dari root atau `./components` membuang modul komponen yang tidak digunakan.
Mengimpor `Card` tidak akan menyertakan editor, peta, atau mesin grafik. Pilih
subpath publik saat hal itu membuat batas lazy-loading rute menjadi lebih jelas. Editor,
peta, dokumen riset, dan pemilih emoji sebaiknya dimuat bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang membutuhkan CSS;
gaya ini tetap memiliki efek samping dan bertahan dari optimasi produksi, sementara
deklarasi `.d.ts` yang dipublikasikan menghapus impor CSS efek samping internal dan
mempertahankan augmentasi tipe store Immer milik Zustand. Pendaftaran lokal kalender tetap bersama komponennya. CI membangun konsumen dari
arsip paket yang sebenarnya dan memverifikasi baik penghapusan dependensi yang tidak digunakan maupun
pemertahanan dependensi kalender, peta, dan stylesheet. Jalankan
`pnpm check:packages` setelah build workspace (atau `pnpm -F @omnitron-dev/prism run test:dist`
untuk memeriksa titik masuk hasil build, impor statis, dan anggaran byte secara langsung).
Ukur chunk aplikasi akhir secara terpisah: ukurannya bergantung pada komponen,
peer, dan batas rute yang dipilih.


| Subpath | Apa yang diekspor |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak digunakan dibuang |
| `@omnitron-dev/prism/ui` | Primitif MUI v9 terkurasi (118 ekspor), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, dan `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palet, tipografi, bayangan, preset, utilitas warna, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Penimpaan tema merek Omnitron bersama (`omnitronTheme`), token, dan `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon`, dan 45+ ikon semantik |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (menerima `muiLocale`), `<ProviderStack>`, kombinator provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` LTR tetap, `<PrismThemeScript>`, `createPrismSsrThemeScope`, dan `usePrismContext` tanpa membundel `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen (ditambah 38 subpath per komponen di bawah `/components/*` — lihat [Katalog komponen](./components.md#opt-in-component-imports) — dan 5 subpath `styles.css` berefek samping untuk `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` tanpa pemilih tanggal/waktu atau bundel editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre (dimuat secara malas dengan PMTiles saat mount), penanda, lapisan (`MapSource`, `MapLayer`, `MapPopup`, `useMap`), dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` dengan blok kode berpenyorotan sintaksis, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` dengan blok kode polos yang dapat diedit — menghilangkan tata bahasa lowlight dan pemilih bahasa |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` hanya-baca dan `registerTipTapNode` tanpa dependensi editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` perender Markdown + HTML tersanitasi tanpa tata bahasa penyorotan sintaksis |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` perender glif tanpa katalog pencarian pemilih emoji |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset-nya berukuran ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` tanpa bilah alat filter lengkap atau barrel ikon |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pil status mandiri |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` netral-server (tanpa `"use client"`, tanpa React atau MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitas pemformatan desimal dan jumlah koin netral-server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper formulir sadar-skema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Semua 55 hook React |
| `@omnitron-dev/prism/state` | Pabrik store berbasis Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan |
| `@omnitron-dev/prism/netron` | Netron RPC terpadu, tipe pembacaan terbatas (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard autentikasi, UI koneksi (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transpor token, dan hook |
| `@omnitron-dev/prism/http` | Helper pengambil HTTP netral-server (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (digunakan oleh biner `prism`) |

Tree-shaking bekerja pada setiap subpath — impor cakupan terkecil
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

`<PrismProvider>` membangun temanya sendiri — Anda tidak perlu memanggil
`createPrismTheme()` lalu menyerahkannya, dan tidak ada prop `theme`
untuk menerimanya. Komponen ini membaca store pengaturan (dipersistensikan, sehingga
pilihan pengguna tetap bertahan setelah muat ulang), beralih ke
`defaultSettings` untuk apa pun yang belum diatur, menyelesaikan `mode: 'system'`
berdasarkan preferensi OS, dan memanggil `createPrismTheme()` dengan
hasilnya. Konsol Omnitron memasok `mode`, `preset`, dan
`direction` melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily`, dan
`navLayout`. Untuk penyesuaian tingkat MUI, gunakan `themeOverrides`, yang
digabungkan ke tema yang dihasilkan; `config` membawa konfigurasi non-tema.
`createPrismTheme()` diekspor untuk membangun
tema di luar provider (pohon MUI mandiri, pengujian snapshot),
bukan untuk dimasukkan kembali ke dalamnya.

Selain tema, provider ini menyiapkan `CacheProvider` Emotion,
`ThemeProvider` MUI, `PrismContext`, `LocalizationProvider` dayjs
(`dateAdapterLocale`, `dateLocaleText`), gaya global filter penglihatan, dan
`CssBaseline`. Komponen ini **tidak** memasang `<SnackbarProvider>` atau
`<PrismIconProvider>` — pasang `<SnackbarProvider>` secara eksplisit saat memanggil
`useSnackbar()`, dan `<PrismIconProvider>` saat menimpa keluarga ikon
semantik.

Untuk aplikasi yang lebih kompleks, gunakan `<ProviderStack>` (atau `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` dari `@omnitron-dev/prism/core`) untuk menyusun beberapa
provider secara rapi:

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

Prism menyertakan pabrik store berbasis Zustand (Immer + DevTools +
persistensi localStorage opsional bawaan). Gunakan
`createPrismStore` untuk state umum dan `createPersistedStore`
untuk state yang dipersistensikan dengan migrasi sadar-versi:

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

Untuk preferensi yang dipersistensikan dengan migrasi, teruskan `version`
beserta callback `migrate` melalui opsi persist:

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

Saat Anda menaikkan `version`, state yang dipersistensikan dari versi lama
akan dijalankan melalui `migrate` sebelum digunakan. (Lihat juga
helper pengaturan berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan
`getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk
permukaan API sebenarnya dan alur kerja verifikasi tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding autentikasi + UI yang sudah terhubung sebelumnya untuk aplikasi yang berkomunikasi dengan backend Titan melalui Netron:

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

Untuk konfigurasi multi-backend:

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

Titik masuk `@omnitron-dev/prism/netron` juga mengekspor ulang komponen UI status koneksi dan otorisasi (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transport token klien (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware error autentikasi (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (dengan `SensitiveQueryOptions`), serta seluruh hook `@omnitron-dev/netron-react` — lihat [netron/react](../netron/react.md) untuk referensi hook selengkapnya.

## CLI — biner `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI menggunakan templat dari `templates/` (disertakan bersama paket) serta skema di `registry.json` untuk metadata komponen yang tersedia.

## Praktik terbaik {#best-practices}

- **Pilih lapisan terkecil.** [`<DashboardBlock>`](./blocks.md) lebih cepat dibandingkan menyusunnya dari 12 komponen, tetapi membatasi Anda pada API prop-nya. Beralihlah ke [`<DashboardLayout>`](./layouts.md) + komponen ketika Anda membutuhkan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Beberapa provider sekaligus akan menciptakan konteks tema yang saling bertentangan dan menduplikasi aturan `CssBaseline`.
- **Gunakan titik masuk yang dideklarasikan.** Periksa [Indeks API](../../reference/api-index.mdx); jalur per komponen secara sembarangan tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa boilerplate per bidang.
- **Tampilkan error formulir secara inline dengan `<FormAlert>`**; khususkan toast (`<Snackbar>`) untuk kejadian latar belakang yang bersifat sementara.
- **Gunakan `createPrismStore` / `createPersistedStore` dibandingkan Zustand mentah** untuk setiap state yang bersifat persisten — helper pengaturan berversi akan menangani migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI komponen](./cli.md) — menyalin dan memelihara kode sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget lengkap dengan prop + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata letak](./layouts.md) — tiga kerangka aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir yang memahami skema
- [Katalog hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — hook React untuk RPC
- [Ikhtisar frontend](../overview.md) — gambaran tiga paket
