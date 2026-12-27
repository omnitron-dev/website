---
sidebar_position: 1
id: "id/frontend/prism/index"
slug: "/id/docs/frontend/prism"
title: "Ikhtisar"
description: "Sistem desain untuk frontend React produksi — MUI v9 + Prism."
locale: "id"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> adalah sistem desain. Komponen siap pakai yang
mengikuti tema dan blok UI lengkap untuk membangun frontend React
produksi — dibangun di atas **MUI v9** + **React 19**, terintegrasi
dengan **react-hook-form + zod**, dan langsung siap untuk **Vite /
Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Untuk React Server Components, tempatkan provider dan komponen Prism
interaktif pada batas klien (*client boundary*). Titik masuk UI yang
dipublikasikan mendeklarasikan `"use client"`. Impor `@omnitron-dev/prism/http`
secara langsung untuk panggilan HTTP sisi server.

:::tip{title="Idiom React 19 + MUI v9"}
Prism menggunakan pola terbaru dari kedua proyek *upstream* tersebut:

- **Tanpa `forwardRef`** — React 19 meneruskan `ref` melalui props
  secara langsung, sehingga setiap komponen menerima `ref` sebagai prop biasa.
- **API `slotProps`** — pengganti v9 untuk keluarga
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}` yang lama.
- **`<Grid>` terpadu dengan `size={{ xs, sm, md }}`** — singkatan
  `<Grid item xs={...}>` dari v1 sudah tidak ada.
- **Kelas posisi untuk kontrol berkelompok** —
  `ToggleButtonGroup` dan `ButtonGroup` menandai elemen anak dengan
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

Pilih tingkat yang sesuai dengan kebutuhan Anda:

- [**Blok**](./blocks.md) — salin `<DashboardBlock>`, isi
  slotnya, dan luncurkan layar.
- [**Tata Letak**](./layouts.md) — kelola perutean sendiri; gunakan
  `<DashboardLayout>` sebagai kerangka.
- [**Komponen**](./components.md) — susun dari `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palet, tipografi, bayangan,
  kepadatan, mode gelap.
- [**Formulir**](./forms.md) — formulir berbasis skema dengan `<Field>` +
  `SchemaProvider`.
- [**Katalog hooks**](./hooks-catalog.md) — seluruh 48 React hook.
- [**Peta**](./maps.md) — peta MapLibre *self-hosted*, penanda,
  pemilih titik, dan lapisan cakupan.

## Ekspor subpath {#subpath-exports}

Subpath publik adalah ekspor paket eksplisit dengan deklarasi JavaScript dan
TypeScript yang sesuai. Misalnya, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart`, dan `./components/map` tersedia.
Direktori sumber saja tidak menciptakan jalur impor publik; tidak ada
ekspor komponen *wildcard*.

Impor bernama dari root atau `./components` membuang modul komponen yang tidak
digunakan. Mengimpor `Card` tidak akan menyertakan editor, peta, atau mesin
grafik. Pilih subpath publik ketika hal itu membuat batas *lazy-loading* rute
lebih jelas. Editor, peta, dokumen riset, dan pemilih emoji sebaiknya dimuat
bersama rute yang menggunakannya.

Impor entri `styles.css` yang terdokumentasi secara eksplisit untuk komponen yang
memerlukan CSS; gaya ini tetap memiliki efek samping dan bertahan dalam optimasi
produksi. Registrasi lokal kalender tetap berada di komponennya. CI membangun
konsumen dari arsip paket sebenarnya dan memverifikasi penghapusan dependensi
yang tidak terpakai serta pelestarian dependensi kalender, peta, dan stylesheet.
Jalankan `pnpm check:packages` setelah build workspace untuk mengulangi pemeriksaan
ini. Ukur chunk aplikasi akhir secara terpisah: ukurannya bergantung pada
komponen yang dipilih, dependensi peer, dan batas rute.


| Subpath | Apa yang diekspor |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Impor bernama di seluruh API publik; modul yang tidak terpakai dibuang |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, bayangan, preset |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, primitif konteks |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Impor bernama dari katalog komponen |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Peta MapLibre, penanda, lapisan, dan pencarian tempat |
| `@omnitron-dev/prism/components/editor` | `<Editor>` saja, sebagai chunk tersendiri |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` saja — dataset-nya berukuran ~80 kB gz |
| `@omnitron-dev/prism/forms` | Helper formulir berbasis skema |
| `@omnitron-dev/prism/hooks` | 48 React hook |
| `@omnitron-dev/prism/state` | Factory store berbasis Zustand |
| `@omnitron-dev/prism/accessibility` | Provider dan kontrol simulasi penglihatan |
| `@omnitron-dev/prism/netron` | Binding autentikasi/UI Netron yang sudah terpasang |
| `@omnitron-dev/prism/http` | Helper fetcher HTTP |
| `@omnitron-dev/prism/cli` | Helper CLI (digunakan oleh biner `prism`) |

Tree-shaking bekerja di setiap subpath — impor cakupan terkecil
yang dibutuhkan bundler Anda.

## Pengaturan minimum {#minimum-wiring}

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
untuk menerimanya. Komponen ini membaca settings store (yang persisten,
sehingga pilihan pengguna tetap bertahan setelah muat ulang), menggunakan
`defaultSettings` untuk nilai yang belum diatur, menentukan `mode: 'system'`
berdasarkan preferensi OS, dan memanggil `createPrismTheme()` dengan
hasilnya. Konsol Omnitron menyediakan `mode`, `preset`, dan `direction`
melalui antarmuka pengaturan ini.

`defaultSettings` menerima `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily`, dan
`navLayout`. Untuk penyesuaian tingkat MUI, gunakan `themeOverrides`, yang
digabungkan ke dalam tema yang dihasilkan; `config` membawa konfigurasi
non-tema. `createPrismTheme()` diekspor untuk membangun tema di luar
provider (pohon MUI mandiri, pengujian snapshot), bukan untuk
dimasukkan kembali ke dalamnya.

Selain tema, provider menyiapkan `ThemeProvider` milik MUI,
`CssBaseline`, host snackbar, registri ikon, dan konteks lokalisasi
(`dateAdapterLocale`, `dateLocaleText`).

Untuk aplikasi yang lebih kompleks, gunakan `<ProviderStack>` untuk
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

Prism menyertakan factory store berbasis Zustand (sudah dilengkapi
Immer + DevTools + persistensi localStorage opsional). Gunakan
`createPrismStore` untuk state umum dan `createPersistedStore`
untuk state persisten dengan migrasi berbasis versi:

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

Ketika Anda menaikkan `version`, state persisten dari versi sebelumnya
dijalankan melalui `migrate` sebelum diterapkan. (Lihat juga
helper pengaturan berversi di `@omnitron-dev/prism/state`.)

## Aksesibilitas {#accessibility}

`@omnitron-dev/prism/accessibility` mengekspor simulasi penglihatan melalui
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS`, dan
`getVisionModeStyles`. Lihat [Aksesibilitas](./accessibility.md) untuk
daftar API yang sebenarnya serta alur kerja verifikasi tingkat aplikasi.

## Integrasi Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding autentikasi + UI siap pakai untuk aplikasi yang berkomunikasi
dengan backend Titan melalui Netron:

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

Untuk penyiapan multi-backend:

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

Binding tersebut mengekspor ulang hook `@omnitron-dev/netron-react` —
lihat [netron/react](../netron/react.md) untuk referensi hook
lengkap.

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

- **Pilih lapisan terkecil.** [`<DashboardBlock>`](./blocks.md)
  lebih cepat daripada menyusunnya dari 12 komponen, tetapi membatasi
  Anda pada API prop-nya. Beralihlah ke [`<DashboardLayout>`](./layouts.md)
  + komponen ketika Anda memerlukan fleksibilitas.
- **Satu `<PrismProvider>` per aplikasi.** Beberapa provider menghasilkan
  host snackbar duplikat dan konteks tema yang membingungkan.
- **Gunakan titik masuk yang dideklarasikan.** Periksa [indeks API](../../reference/api-index.mdx);
  jalur per komponen sembarangan tidak dipublikasikan.
- **Gunakan formulir berbasis skema.** [`<Field>` +
  `SchemaProvider`](./forms.md) menghasilkan UX yang konsisten tanpa
  boilerplate per kolom.
- **Tampilkan kesalahan formulir dengan `<FormAlert>` secara inline**;
  gunakan toast (`<Snackbar>`) khusus untuk peristiwa latar belakang sementara.
- **Gunakan `createPrismStore` / `createPersistedStore` dibanding
  Zustand mentah** untuk state apa pun yang persisten — helper pengaturan
  berversi menangani migrasi.

### Panduan lanjutan {#further-guides}

- [State dan persistensi](./state.md) — store, hidrasi, dan migrasi.
- [Klien HTTP](./http.md) — permintaan REST, pembatalan, dan interceptor.
- [CLI komponen](./cli.md) — salin dan pelihara kode sumber komponen lokal.
- [Indeks API](../../reference/api-index.mdx) — setiap ekspor publik yang dideklarasikan.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — 50+ widget dengan
  props + contoh
- [Blok](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Tata letak](./layouts.md) — tiga kerangka aplikasi
- [Tema](./theme.md) — palet, tipografi, mode gelap
- [Formulir](./forms.md) — pola formulir berbasis skema
- [Katalog hooks](./hooks-catalog.md) — React hook
- [netron-browser](../netron/browser.md) — klien RPC
- [netron-react](../netron/react.md) — React hook untuk RPC
- [Ikhtisar frontend](../overview.md) — gambaran tiga paket
