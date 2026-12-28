---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desain. Komponen yang telah dikomposisi sebelumnya,
sadar-tema (*theme-aware*), dan seluruh blok UI untuk membangun
frontend React produksi — dibangun di atas **MUI v9** + **React 19**,
terintegrasi dengan **react-hook-form + zod**, siap untuk **Vite /
Next / Remix** secara langsung.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, tempatkan provider dan komponen Prism interaktif pada
batas klien (*client boundary*). Titik masuk UI yang dipublikasikan mendeklarasikan `"use client"`.
Impor `@omnitron-dev/prism/http` secara langsung untuk panggilan HTTP sisi server.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua *upstream*:

- **Tanpa `forwardRef`** — React 19 meneruskan `ref` melalui props
  secara langsung, sehingga setiap komponen menerima `ref` sebagai prop biasa.
- **API `slotProps`** — pengganti v9 untuk keluarga
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}` yang lama.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — singkatan
  `<Grid item xs={...}>` pada v1 sudah tidak ada.
- **Kelas posisi untuk kontrol yang dikelompokkan** —
  `ToggleButtonGroup` dan `ButtonGroup` menandai anak-anaknya dengan
  `firstButton` / `middleButton` / `lastButton`; penimpaan tema
  menargetkan kelas-kelas tersebut alih-alih selektor saudara
  `:not(:first-of-type)` yang sudah usang.

Lihat [Komponen → Refs (React 19)](./components.md#refs-react-19)
dan [Komponen → Prop slot MUI v9](./components.md#mui-v9-slot-props)
untuk panduan cepat migrasi di sisi konsumen.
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

Pilih level yang sesuai dengan kebutuhan Anda:

- [**Blok**](./blocks.md) — salin `<DashboardBlock>`, isi
  slotnya, dan luncurkan layar.
- [**Tata Letak**](./layouts.md) — kelola perutean sendiri; gunakan
  `<DashboardLayout>` sebagai kerangka (*shell*).
- [**Komponen**](./components.md) — rakit dari `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palet, tipografi, bayangan,
  kepadatan, mode gelap.
- [**Formulir**](./forms.md) — formulir sadar-skema dengan `<Field>` +
  `SchemaProvider`.
- [**Katalog Hooks**](./hooks-catalog.md) — seluruh 55 React hooks.
- [**Peta**](./maps.md) — peta MapLibre *self-hosted*, penanda,
  pemilih titik, dan lapisan cakupan.

## Ekspor subjalur {#subpath-exports}

Subjalur (*subpath*) publik merupakan ekspor paket eksplisit dengan deklarasi JavaScript dan
TypeScript yang sesuai. Misalnya, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart`, dan `./components/map` tersedia.
Direktori sumber saja tidak menciptakan jalur impor publik; tidak ada
ekspor komponen *wildcard*.

Impor bernama (*named imports*) dari root atau `./components` membuang modul komponen yang tidak digunakan.
Mengimpor `Card` tidak akan menyertakan editor, peta, atau mesin grafik. Pilih
subjalur publik apabila hal tersebut membuat batas *lazy-loading* rute lebih jelas. Editor,
peta, dokumen riset, dan pemilih emoji sebaiknya dimuat bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang membutuhkan CSS;
gaya ini tetap memiliki efek samping (*side-effectful*) dan bertahan melalui optimasi produksi. Registrasi
lokal kalender tetap bersama komponennya. CI membangun konsumen dari arsip
paket yang sebenarnya dan memverifikasi baik penghapusan dependensi yang tidak terpakai maupun pemertahanan
dependensi kalender, peta, dan stylesheet. Jalankan `pnpm check:packages` setelah
build workspace untuk mengulangi pemeriksaan ini. Ukur chunk aplikasi akhir secara terpisah:
ukurannya bergantung pada komponen yang dipilih, *peer dependencies*, dan batas rute.


| Subjalur | Apa yang diekspor |
| ------- | --------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak digunakan dibuang |
| `@omnitron-dev/prism/ui` | Primitif MUI v9 terkurasi, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, dan `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, bayangan, preset, utilitas warna |
| `@omnitron-dev/prism/identity` | Penimpaan tema merek Omnitron bersama (`omnitronTheme`), token, dan `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon`, dan 45+ ikon semantik |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinator provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pembantu ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen (ditambah 30 subjalur per komponen di bawah `/components/*` — lihat [Katalog komponen](./components.md#opt-in-component-imports) — dan subjalur `styles.css` dengan efek samping untuk `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre, penanda, lapisan (`MapSource`, `MapLayer`, `MapPopup`, `useMap`), dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` saja, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset berukuran ~80 kB gz |
| `@omnitron-dev/prism/forms` | Pembantu formulir sadar-skema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Seluruh 55 React hooks |
| `@omnitron-dev/prism/state` | Pabrik store berbasis Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan |
| `@omnitron-dev/prism/netron` | Netron RPC terpadu, penjaga autentikasi (*auth guards*), UI koneksi (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transpor token, dan hooks |
| `@omnitron-dev/prism/http` | Pembantu pengambil HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Pembantu CLI (digunakan oleh biner `prism`) |

*Tree-shaking* berfungsi pada setiap subjalur — impor cakupan terkecil
yang dibutuhkan oleh *bundler* Anda.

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

`<PrismProvider>` membangun temanya sendiri — Anda tidak memanggil
`createPrismTheme()` lalu menyerahkannya, dan tidak ada prop `theme`
untuk menerimanya. Komponen ini membaca store pengaturan (yang bersifat persisten, sehingga
pilihan pengguna tetap bertahan setelah *reload*), kembali ke
`defaultSettings` untuk hal yang belum diatur, menyelesaikan `mode: 'system'`
berdasarkan preferensi OS, lalu memanggil `createPrismTheme()` dengan
hasilnya. Konsol Omnitron memasok `mode`, `preset`, dan
`direction` melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily`, dan
`navLayout`. Untuk penyesuaian tingkat MUI gunakan `themeOverrides`, yang
digabungkan ke dalam tema yang dihasilkan; `config` membawa konfigurasi
non-tema. `createPrismTheme()` diekspor untuk membangun
tema di luar provider (pohon MUI mandiri, pengujian
snapshot), bukan untuk dimasukkan kembali ke dalamnya.

Selain tema, provider menyiapkan `CacheProvider` dari Emotion,
`ThemeProvider` dari MUI, `PrismContext`, `LocalizationProvider` dari dayjs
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
persistensi localStorage opsional yang sudah terpasang). Gunakan
`createPrismStore` untuk state umum dan `createPersistedStore`
untuk state persisten dengan migrasi sadar-versi:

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

Saat Anda menaikkan `version`, state persisten dari versi sebelumnya
dijalankan melalui `migrate` sebelum diadopsi. (Lihat juga
pembantu pengaturan berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan
`getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk
permukaan API yang sebenarnya dan alur kerja verifikasi tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Pengikatan autentikasi + UI yang telah terhubung sebelumnya (*pre-wired*) untuk aplikasi yang berkomunikasi dengan backend Titan
melalui Netron:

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

Titik masuk `@omnitron-dev/prism/netron` juga mengekspor ulang komponen UI status koneksi
dan otorisasi (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transpor token klien (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware error autentikasi (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), serta seluruh hooks `@omnitron-dev/netron-react` — lihat
[netron/react](../netron/react.md) untuk referensi hooks lengkap.

## CLI — biner `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI menggunakan templat dari `templates/` (yang dikirimkan bersama
paket) ditambah skema di `registry.json` untuk metadata
komponen yang tersedia.

## Praktik terbaik {#best-practices}

- **Pilih lapisan terkecil.** [`<DashboardBlock>`](./blocks.md)
  lebih cepat daripada menyusunnya dari 12 komponen, tetapi membatasi
  Anda pada API prop-nya. Turunlah ke [`<DashboardLayout>`](./layouts.md)
  + komponen saat Anda membutuhkan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Beberapa provider menciptakan
  konteks tema yang saling bertentangan dan menggandakan aturan `CssBaseline`.
- **Gunakan titik masuk yang dideklarasikan.** Periksa [indeks API](../../reference/api-index.mdx);
  jalur per komponen sembarangan tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa
  boilerplate per kolom.
- **Tampilkan error formulir secara inline dengan `<FormAlert>`**; gunakan
  toast (`<Snackbar>`) khusus untuk peristiwa latar belakang sementara.
- **`createPrismStore` / `createPersistedStore` dibandingkan
  Zustand mentah** untuk setiap state yang bersifat persisten — pembantu pengaturan berversi
  menangani migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI komponen](./cli.md) — menyalin dan memelihara kode sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget beserta
  props + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata Letak](./layouts.md) — tiga kerangka (*shell*) aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir sadar-skema
- [Katalog Hooks](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — React hooks untuk RPC
- [Ikhtisar Frontend](../overview.md) — gambaran tiga paket
