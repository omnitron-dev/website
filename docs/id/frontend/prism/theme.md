---
sidebar_position: 7
id: "id/frontend/prism/theme"
slug: "/id/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, bayangan, mode gelap, preset."
locale: "id"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Tema {#theme}

Tema Prism merupakan tema MUI v9 beserta ekstensinya (bayangan kustom, token kerapatan, preset merek, serta penimpaan warna primer saat runtime). Factory-nya adalah `createPrismTheme` — fungsi ini membangun tema MUI yang lengkap dari sekumpulan kecil opsi tingkat tinggi.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> Sebagian besar aplikasi tidak pernah memanggil `createPrismTheme` secara langsung — `<PrismProvider>` membangun tema tersebut dari store pengaturan untuk Anda. Gunakan factory ini saat Anda membutuhkan tema di luar React (SSR, Storybook, pengujian).

## Palet {#palette}

`createPrismTheme` tidak menerima objek `palette` MUI mentah. Sebaliknya, Anda memilih `preset` dan (secara opsional) `primaryColor`, lalu Prism akan membangun palet lengkap — termasuk skema warna terang/gelap dan varian channel — untuk Anda. `theme.palette` yang dihasilkan adalah palet MUI standar:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Untuk mengatur warna merek, berikan `primaryColor: '#7c4dff'` — Prism menurunkan nuansa terang/gelap serta teks kontras secara otomatis. Untuk kustomisasi lebih mendalam, teruskan opsi MUI mentah melalui opsi `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token warna semantik {#semantic-colour-tokens}

Hindari kode heksadesimal di dalam kode aplikasi — gunakan token tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Hal ini menjaga mode gelap tetap bekerja secara otomatis dan memungkinkan Anda mengganti tampilan tanpa menyentuh kode komponen.

### Permukaan status yang mudah dibaca {#readable-status-surfaces}

Alert standar dan soft, chip soft, serta label soft berbagi satu kebijakan kontras yang sama. Prism membandingkan nada warna semantik terhadap isian translusennya yang dikompositkan di atas `background.paper`, lalu memilih nada dengan kontras minimal 4,5:1 jika tersedia. Mekanisme ini mempertahankan token warna dan menghasilkan kedua aturan skema, sehingga prefiks variabel CSS kustom dan peralihan terang/gelap secara langsung tetap berfungsi. Hal ini juga mencakup `Alert` dan `Chip` MUI yang digunakan langsung di bawah `PrismProvider` atau `createPrismTheme`.

Palet kustom dapat menggunakan peran tonal MUI biasa atau skala gelap terbalik milik Prism. Jika tidak ada nada yang disediakan dapat dibaca dengan baik, atau suatu warna hanya dapat diselesaikan oleh browser, Prism menggunakan `text.primary`. Label terbalik menggunakan fallback permukaan putih dan teks abu-abu dari tema. Warna yang diselesaikan browser, latar belakang induk kustom, dan penimpaan `sx` aplikasi tetap memerlukan pemeriksaan kontras pada UI akhir; perhitungannya mengasumsikan `background.paper` yang buram di bawah isian translusen.

`color` pada alert menimpa tampilannya; `severity` tetap menentukan makna dan ikonnya. Sebagai contoh, `<Alert severity="warning" color="error">` menggunakan palet error dengan ikon warning. Gunakan teks selain warna untuk menjelaskan status.

## Tipografi {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Terapkan melalui `<Typography>` atau `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spasi {#spacing}

`spacing: 8` berarti `theme.spacing(N) === 8 × N` piksel. Singkatan `sx` menafsirkan angka dalam satuan spasi:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvensi: gunakan satuan spasi (`p: 2`) bukan nilai piksel (`p: '16px'`) — menjaga ritme tata letak tetap konsisten dan mudah disesuaikan.

## Bentuk & bayangan {#shape--shadows}

Atur radius dasar melalui opsi `borderRadius` (angka dalam px) — `createPrismTheme({ borderRadius: 8 })`. Nilai tersebut muncul sebagai `theme.shape.borderRadius` pada tema MUI yang dihasilkan. Bayangan dibuat secara otomatis untuk Anda:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Gunakan `<Paper elevation={N}>` untuk `shadows`; gunakan `boxShadow: 'customShadows.z4'` melalui `sx` untuk varian kustom.

## Mode gelap {#dark-mode}

Prism mengompilasi kedua skema warna MUI. Komponen menggunakan variabel CSS untuk warna dan `theme.applyStyles('dark', styles)` untuk aturan khusus skema; komponen sebaiknya tidak memilih gaya yang dirender menggunakan `theme.palette.mode`.

`PrismProvider` mendukung tiga model kepemilikan eksplisit:

| Pemilik | Konfigurasi provider | Memperbarui preferensi |
| --- | --- | --- |
| Pengaturan aplikasi | Tanpa prop mode | `usePrismContext().setMode()` atau store pengaturan |
| Komponen induk | `mode` dan `onModeChange` | Induk memperbarui prop terkontrol |
| Preferensi situs web | `modeStorageKey` dan `defaultMode` opsional | `usePrismContext().setMode()`; MUI bawaan menyimpan dan menyinkronkannya |

Jangan menggabungkan `mode` dengan `modeStorageKey`. Pemilihan terkontrol tidak pernah menulis ke store pengaturan Prism global. Preferensinya berupa `light`, `dark`, atau `system`; `theme.palette.mode` adalah palet yang telah diselesaikan. `toggleMode()` memilih palet terselesaikan yang berlawanan, sedangkan `setMode('system')` memulihkan pelacakan sistem operasi.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Pratinjau perubahan sebelum menyimpan {#preview-before-saving}

Prism 0.4.13 menambahkan prop `appearance` ke `PrismProvider`. Gunakan prop ini untuk formulir saat pengguna ingin melihat perubahan warna, kontras, preset, atau ukuran font sebelum memilih **Save**. Simpan draf di dalam formulir. Teruskan hanya bidang yang sedang dipratinjau, dan teruskan `mode` secara terpisah saat mempratinjau mode terang atau gelap. **Cancel** menghapus draf dan memulihkan tampilan yang tersimpan. Memuat ulang halaman juga membuang draf.

Untuk menyimpan preferensi jarak jauh, tunggu server menerima draf tersebut, lalu terapkan nilai yang telah dikonfirmasi dengan `useSettingsStore.getState().updateSettings(values)`. Jika penyimpanan gagal, pertahankan draf agar tersedia untuk dicoba lagi. `mode` terkontrol dan `appearance` keduanya tersedia di paket Prism 0.4.13 yang dipublikasikan. [Implementasi provider](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Pencegahan flash tema yang salah (SSR) {#flash-of-wrong-theme-prevention-ssr}

Paket Prism 0.4.12 yang dipublikasikan menyertakan `PrismThemeScript` maupun `modeStorageKey`.

Gunakan konfigurasi provider yang sama di layout server dan pohon klien. Render `PrismThemeScript` sebelum konten yang terlihat. Komponen ini menggunakan `InitColorSchemeScript` milik MUI dan selektor aktual milik provider; jangan menambahkan bootstrap situs, listener penyimpanan, atau palet CSS terpisah.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Kedua palet sudah ada di dalam HTML statis. Skrip awal berukuran kecil memilih preferensi yang tersimpan sebelum React dimuat. Nilai bawaan `system` yang eksplisit juga memancarkan fallback media CSS bagi pembaca tanpa JavaScript atau akses penyimpanan. Preferensi terang/gelap yang eksplisit dan mode paksa lebih diprioritaskan. Skrip ini menerima `nonce` CSP; saat dirender di luar provider, teruskan `attribute` yang sesuai.

Pada renderer pengumpul seperti Lumen, Prism juga menyediakan aturan kanvas berprioritas rendah untuk selektor kelas atau atribut data standar. Dengan latar belakang palet literal, browser dapat menggambar mode yang tersimpan sebelum CSS eksternal tiba. Latar belakang yang dinyatakan sebagai variabel CSS tetap membutuhkan definisinya. Izinkan nonce yang sama pada kebijakan skrip dan gaya. Gaya milik situs itu sendiri tetap menjadi prioritas utama.

Untuk memverifikasi lukisan pertama (first paint), pilih Dark pada sistem yang menggunakan Light, tunda pemuatan CSS eksternal, lalu muat ulang. Periksa latar belakang dokumen sebelum modul klien pertama dijalankan. Ulangi dengan preferensi terbalik dan dengan opsi System dipilih.

Untuk palet aplikasi, teruskan `themeOverrides={({ mode }) => ({ palette: ... })}`. Factory mengevaluasi callback tersebut untuk **kedua** mode konkret, tidak pernah `system`. Jaga agar tipografi umum dan definisi komponen tidak bergantung pada mode callback tersebut. Gaya komponen menggunakan `theme.vars` dan `theme.applyStyles()` sehingga markup awal di server dan klien tetap stabil.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palet yang telah disetel sebelumnya untuk berbagai estetika umum. Pilih salah satunya berdasarkan nama melalui opsi `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset yang tersedia (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Setiap preset menyediakan pasangan palet terang dan gelap. Identitas visualnya tidak menggantikan mode yang dipilih. Pilih sebuah preset, lalu lapisi `primaryColor`, `borderRadius`, dan `density` di atasnya.

## Kerapatan {#density}

Tiga tingkat kerapatan menyesuaikan spasi + tipografi + ukuran kontrol:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabel, daftar, formulir, dan dialog merespons secara otomatis. Berguna untuk antarmuka admin yang padat informasi.

## Mixin {#mixins}

Helper gaya yang dapat digunakan ulang (sebagian besar berupa fungsi yang mengembalikan `CSSObject` untuk disebarkan ke dalam `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin bawaan (kunci pada objek `mixins`):

| Mixin | Efek |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Isian teks gradien |
| `bgGradient({ direction, colors, ... })` | Latar belakang gradien linear |
| `bgBlur({ blur, color })` | Blur latar belakang (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Batas gradien |
| `maxLine({ lines, lineHeight })` | Pemotongan multi-baris dengan elipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar bertema bawaan; muncul saat hover/fokus pada pointer presisi |
| `hideScrollX` / `hideScrollY` | Kontainer dengan scrollbar tersembunyi (objek) |

(Helper scrollbar/elipsis mandiri juga diekspor berdasarkan nama: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Penimpaan tema komponen {#components-theme-overrides}

Teruskan penimpaan komponen MUI mentah melalui opsi `overrides`:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Berguna untuk menegakkan konvensi di seluruh proyek (misalnya, "semua tombol bertipe contained, tanpa huruf kapital semua").

## Ekspor variabel CSS {#css-variables-export}

Untuk komponen dan CSS di sekitar provider Prism, gunakan variabel yang dipancarkan oleh MUI, seperti `var(--prism-palette-primary-main)`. Variabel tersebut mengikuti skema warna aktif dan prefiks yang dikonfigurasi tanpa generator tema lain.

`generateCssVariables(theme, config)` memproyeksikan satu palet yang telah diselesaikan ke dalam kamus variabel terpisah untuk konsumen non-MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Hasilnya berupa objek, bukan string stylesheet. Di browser, API ini juga memasang proyeksi tersebut ke dalam dokumen. API ini tidak menyediakan skema SSR berpasangan ataupun menggantikan `PrismThemeScript`; jangan menjalankannya sebagai pemilik mode kedua di samping provider.

## Anti-pola {#anti-patterns}

- **Kode warna heksadesimal hard-coded di dalam komponen.** Gunakan `theme.palette.X` / `sx={{ color: 'primary.main' }}` agar mode gelap + pergantian tema tetap bekerja.
- **`px` di mana-mana.** Gunakan satuan spasi; gunakan `rem` relatif untuk tipografi.
- **Banyak `<ThemeProvider>` dalam pohon komponen.** Pewarisan menjadi membingungkan dan menimbulkan duplikasi host snackbar.
- **`styled()` per komponen untuk warna sekali pakai.** Utamakan `sx` untuk penggunaan sekali pakai; gunakan `styled()` untuk pola yang berulang.
- **Pemilik mode yang saling bersaing.** Pilih store pengaturan, induk terkontrol, atau persistensi situs web bawaan; jangan menambahkan listener penyimpanan/media per situs.
- **Selektor saudara `:not(:first-of-type)` / `:nth-of-type` di dalam `styleOverrides`.** MUI v9 menghapus pola of-type lama dan beralih ke kelas posisi eksplisit (`firstButton` / `middleButton` / `lastButton` pada `ToggleButtonGroup`, dan penanda serupa pada komponen berkelompok lainnya). Bentuk of-type diam-diam gagal saat konsumen menambahkan elemen pembungkus atau fragmen; posisi anak (`:first-child` / `:last-child` / `:nth-child`) adalah pengganti umum saat tidak ada kelas posisi yang tersedia.
- **Pembungkus `forwardRef` di dalam kode komponen.** React 19 meneruskan `ref` melalui props secara otomatis — cukup deklarasikan `ref?: Ref<HTMLElement>` pada antarmuka props dan gunakan secara langsung. Tanpa `forwardRef`, tanpa tindak lanjut `displayName`.

## Keluarga ikon aplikasi {#application-icon-families}

`PrismIconProvider` dari `@omnitron-dev/prism/icons` menyediakan sekumpulan ikon semantik untuk layout, editor, grafik, dan slot MUI, termasuk portal. Prop `icons`-nya menerima `PrismIconSet` parsial; slot yang kosong mempertahankan ikon induk atau ikon bawaan paket. Gunakan `Record<PrismIconName, PrismIconComponent>` untuk cakupan waktu kompilasi pada setiap slot, dan `prismIconNames` untuk mendaftar semuanya. Komponen yang diberikan menerima `SvgIconProps`, meneruskan ref SVG, dan mempertahankan semantik aksesibilitas MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikasi menyediakan dan melisensikan karya seninya sendiri. Provider tidak mengambil ikon dari jaringan atau mengganti DOM yang sudah dirender. Slot MUI tingkat komponen dan prop ikon eksplisit memiliki prioritas lebih tinggi; provider bersarang mewarisi kumpulan ikon dari provider luar.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang diberi tema melalui token ini
- [Layout](./layouts.md) — `<DashboardLayout>` membaca pengaturan kerapatan
- [Katalog hooks](./hooks-catalog.md) — `useSettingsStore`, hook yang sadar tema
- [Dokumentasi theming MUI v9](https://mui.com/material-ui/customization/theming/) — fondasi yang mendasarinya
