---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desain. Komponen siap pakai yang
peka tema beserta seluruh blok UI untuk membangun frontend React produksi —
dibangun di atas **MUI v9** + **React 19**, terintegrasi dengan
**react-hook-form + zod**, dan siap digunakan untuk **Vite / Next / Remix**
secara langsung.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, letakkan provider dan komponen Prism interaktif
pada batas klien (*client boundary*). Titik masuk UI yang dipublikasikan
mendeklarasikan `"use client"`. Impor `@omnitron-dev/prism/http` secara
langsung untuk pemanggilan HTTP di sisi server.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua upstream tersebut:

- **Tanpa `forwardRef`** — React 19 meneruskan `ref` melalui props
  secara langsung, sehingga setiap komponen menerima `ref` sebagai prop biasa.
- **API `slotProps`** — pengganti v9 untuk keluarga prop lama
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — singkatan
  `<Grid item xs={...}>` dari v1 telah dihapus.
- **Kelas posisi untuk kontrol berkelompok** —
  `ToggleButtonGroup` dan `ButtonGroup` menandai anak-anaknya dengan
  `firstButton` / `middleButton` / `lastButton`; override tema
  menargetkan kelas-kelas tersebut alih-alih selektor sibling
  `:not(:first-of-type)` yang sudah usang.

Lihat [Komponen → Refs (React 19)](./components.md#refs-react-19)
dan [Komponen → Prop slot MUI v9](./components.md#mui-v9-slot-props)
untuk lembar contekan migrasi di sisi konsumen.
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

- [**Blok**](./blocks.md) — salin `<DashboardBlock>`, isi slot-slotnya, dan
  luncurkan satu layar penuh.
- [**Tata letak**](./layouts.md) — kelola perutean sendiri; gunakan
  `<DashboardLayout>` sebagai kerangka utama.
- [**Komponen**](./components.md) — rakit dari `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palet, tipografi, bayangan,
  kepadatan, mode gelap.
- [**Formulir**](./forms.md) — formulir berbasis skema dengan `<Field>` +
  `SchemaProvider`.
- [**Katalog hook**](./hooks-catalog.md) — seluruh 55 hook React.
- [**Peta**](./maps.md) — peta MapLibre mandiri, penanda,
  pemilih titik, dan lapisan cakupan.

## Ekspor subpath {#subpath-exports}

Subpath publik merupakan ekspor paket eksplisit dengan deklarasi JavaScript dan
TypeScript yang sesuai. Sebagai contoh, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart`, dan `./components/map` tersedia.
Direktori sumber itu sendiri tidak otomatis menciptakan jalur impor publik; tidak
ada ekspor komponen wildcard.

Impor bernama (*named imports*) dari root atau `./components` membuang modul
komponen yang tidak digunakan. Mengimpor `Card` tidak menyertakan editor, peta,
atau mesin grafik. Pilih subpath publik jika hal tersebut membuat batas
*lazy-loading* suatu rute menjadi lebih jelas. Editor, peta, dokumen riset, dan
pemilih emoji sebaiknya dimuat bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang
membutuhkan CSS; gaya ini tetap bersifat *side-effectful* dan bertahan melewati
optimasi produksi, sementara deklarasi `.d.ts` yang dipublikasikan menghapus
impor CSS *side-effect* internal dan mempertahankan augmentasi tipe store Immer
milik Zustand. Registrasi lokal kalender tetap berada bersama komponennya. CI
membangun konsumen dari arsip paket yang sebenarnya dan memverifikasi baik
penghapusan dependensi yang tidak terpakai maupun pelestarian dependensi
kalender, peta, dan stylesheet. Jalankan `pnpm check:packages` setelah build
workspace untuk mengulangi pemeriksaan ini. Ukur chunk aplikasi akhir secara
terpisah: ukurannya bergantung pada komponen yang dipilih, *peer dependencies*,
dan batas rute.


| Subpath | Apa yang diekspor |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak digunakan akan dibuang |
| `@omnitron-dev/prism/ui` | Primitif MUI v9 pilihan, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, dan `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, bayangan, preset, utilitas warna |
| `@omnitron-dev/prism/identity` | Override tema merek Omnitron bersama (`omnitronTheme`), token, dan `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon`, dan 45+ ikon semantik |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinator provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen (ditambah 30 subpath per-komponen di bawah `/components/*` — lihat [Katalog komponen](./components.md#opt-in-component-imports) — dan subpath `styles.css` yang bersifat *side-effectful* untuk `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre, penanda, lapisan (`MapSource`, `MapLayer`, `MapPopup`, `useMap`), dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` saja, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset-nya berukuran ~80 kB gz |
| `@omnitron-dev/prism/forms` | Helper formulir berbasis skema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Seluruh 55 hook React |
| `@omnitron-dev/prism/state` | Factory store berbasis Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan |
| `@omnitron-dev/prism/netron` | RPC Netron terpadu, tipe pembacaan terbatas (`QueryCapacityError`, `QueryLimits`), guard autentikasi, UI koneksi (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transport token, dan hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (digunakan oleh biner `prism`) |

Tree-shaking bekerja pada setiap subpath — impor cakupan terkecil yang
dibutuhkan oleh bundler Anda.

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
`createPrismTheme()` lalu menyerahkannya, dan tidak ada prop `theme` untuk
menerimanya. Provider ini membaca store pengaturan (yang dipersistensikan,
sehingga pilihan pengguna tetap bertahan setelah muat ulang), menggunakan
`defaultSettings` sebagai fallback untuk nilai yang belum diatur, menyelesaikan
`mode: 'system'` berdasarkan preferensi OS, lalu memanggil `createPrismTheme()`
dengan hasilnya. Konsol Omnitron memasok `mode`, `preset`, dan `direction`
melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily`, dan `navLayout`. Untuk penyesuaian di
tingkat MUI gunakan `themeOverrides`, yang digabungkan ke dalam tema yang
dihasilkan; `config` membawa konfigurasi non-tema. `createPrismTheme()` diekspor
untuk membangun tema di luar provider (pohon MUI mandiri, pengujian snapshot),
bukan untuk dimasukkan kembali ke dalamnya.

Selain tema, provider ini menyiapkan `CacheProvider` milik Emotion,
`ThemeProvider` milik MUI, `PrismContext`, `LocalizationProvider` dayjs
(`dateAdapterLocale`, `dateLocaleText`), gaya global filter penglihatan, dan
`CssBaseline`. Provider ini **tidak** memasang `<SnackbarProvider>` atau
`<PrismIconProvider>` — pasang `<SnackbarProvider>` secara eksplisit saat
memanggil `useSnackbar()`, dan `<PrismIconProvider>` saat mengganti keluarga
ikon semantik.

Untuk aplikasi yang lebih kompleks, gunakan `<ProviderStack>` (atau
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` dari `@omnitron-dev/prism/core`) guna
menyusun beberapa provider secara rapi:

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

Prism menyertakan factory store berbasis Zustand (dengan Immer + DevTools +
persistensi localStorage opsional yang sudah terpasang). Gunakan
`createPrismStore` untuk state umum dan `createPersistedStore` untuk state
persisten dengan migrasi berbasis versi:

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

Untuk preferensi persisten dengan migrasi, teruskan `version` beserta callback
`migrate` melalui opsi persist:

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

Saat Anda menaikkan `version`, state persisten dari versi yang lebih lama akan
dijalankan melalui `migrate` sebelum diterapkan. (Lihat juga helper pengaturan
berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan
`getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk
permukaan API yang tersedia serta alur kerja verifikasi di tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding autentikasi + UI siap pakai untuk aplikasi yang berkomunikasi dengan
backend Titan melalui Netron:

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

Titik masuk `@omnitron-dev/prism/netron` juga mengekspor ulang komponen UI
status koneksi dan otorisasi (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transport token klien (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware error autentikasi (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), serta seluruh hook `@omnitron-dev/netron-react` — lihat
[netron/react](../netron/react.md) untuk referensi hook selengkapnya.

## CLI — biner `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI menggunakan templat dari `templates/` (yang disertakan bersama paket)
ditambah skema di `registry.json` untuk metadata komponen yang tersedia.

## Praktik terbaik {#best-practices}

- **Pilih lapisan terkecil.** Menggunakan [`<DashboardBlock>`](./blocks.md)
  lebih cepat dibandingkan merakitnya dari 12 komponen, tetapi membatasi Anda
  pada API prop-nya. Turun ke [`<DashboardLayout>`](./layouts.md)
  + komponen ketika Anda membutuhkan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Banyak provider menciptakan konteks
  tema yang saling bertentangan dan menduplikasi aturan `CssBaseline`.
- **Gunakan titik masuk yang dideklarasikan.** Periksa [Indeks API](../../reference/api-index.mdx);
  jalur per-komponen sembarangan tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa
  boilerplate per field.
- **Tampilkan error formulir secara inline dengan `<FormAlert>`**; simpan
  toast (`<Snackbar>`) hanya untuk kejadian latar belakang yang bersifat sementara.
- **Gunakan `createPrismStore` / `createPersistedStore` dibanding Zustand mentah**
  untuk setiap state yang dipersistensikan — helper pengaturan berversi menangani
  proses migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI Komponen](./cli.md) — menyalin dan memelihara kode sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget beserta prop + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata letak](./layouts.md) — tiga kerangka aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir berbasis skema
- [Katalog hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — hook React untuk RPC
- [Ikhtisar frontend](../overview.md) — gambaran tiga paket
