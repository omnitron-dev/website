---
sidebar_position: 7
id: "id/frontend/prism/theme"
slug: "/id/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, bayangan, mode gelap, preset."
locale: "id"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# Tema {#theme}

Tema Prism adalah tema MUI v9 + ekstensi (bayangan kustom,
token kepadatan, preset merek, override warna utama saat runtime). Factory-nya
adalah `createPrismTheme` — ia membangun tema MUI yang lengkap dari
sekumpulan kecil opsi tingkat tinggi.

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

> Sebagian besar aplikasi tidak pernah memanggil `createPrismTheme` secara langsung — `<PrismProvider>`
> membangun tema dari store pengaturan untuk Anda. Gunakan factory ini
> ketika Anda membutuhkan tema di luar React (SSR, Storybook, pengujian). Untuk menghindari
> bundling seluruh katalog `@mui/material/locale`, teruskan objek
> `Localization` MUI spesifik melalui `<PrismProvider muiLocale={enUS}>` (didukung di
> `@omnitron-dev/prism/core` maupun `/core/ltr`, defaultnya `enUS`) atau panggil
> `createPrismThemeWithLocale(locale, options)` dari `@omnitron-dev/prism/theme`
> (`createPrismTheme({ locale })` berbasis string mempertahankan registri locale lengkap).

## Palet {#palette}

`createPrismTheme` tidak menerima objek `palette` MUI mentah. Sebagai gantinya, Anda
memilih `preset` dan (secara opsional) `primaryColor`, lalu Prism membangun
palet lengkap — termasuk skema warna terang/gelap dan varian channel —
untuk Anda. `theme.palette` yang dihasilkan adalah palet MUI standar:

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

Untuk mengatur warna merek, teruskan `primaryColor: '#7c4dff'` — Prism menurunkan
nuansa terang/gelap serta teks kontrasnya. Untuk kustomisasi lebih mendalam, teruskan
opsi MUI mentah melalui opsi `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token warna semantik {#semantic-colour-tokens}

Hindari kode hex dalam kode aplikasi — gunakan token tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Hal ini membuat mode gelap tetap bekerja otomatis dan memungkinkan Anda mengganti tema tampilan
tanpa menyentuh kode komponen.

### Permukaan status yang mudah dibaca {#readable-status-surfaces}

Alert standar dan soft, chip soft, serta label soft berbagi satu kebijakan
kontras. Prism membandingkan nada warna semantik terhadap isi translusennya
yang dikomposisikan di atas `background.paper`, memilih nada dengan kontras minimal
4.5:1 bila tersedia. Prism mempertahankan token warna dan menghasilkan kedua
aturan skema, sehingga prefiks variabel CSS kustom dan peralihan terang/gelap langsung
tetap berfungsi. Hal ini juga mencakup `Alert` dan `Chip` MUI yang digunakan langsung di bawah
`PrismProvider` atau `createPrismTheme`.

Palet kustom dapat menggunakan peran tonal MUI biasa atau skala gelap terbalik
milik Prism. Ketika tidak ada nada yang disediakan yang cukup terbaca, atau suatu warna hanya
dapat diselesaikan oleh browser, Prism menggunakan `text.primary`. Label terbalik
menggunakan permukaan putih tema dan fallback teks abu-abu. Warna yang diselesaikan
browser, latar belakang induk kustom, dan override `sx` aplikasi tetap
memerlukan pemeriksaan kontras pada UI akhir; perhitungannya mengasumsikan `background.paper`
yang buram di bawah isi translusen.

`color` pada alert meng-override tampilannya; `severity` tetap memilih
makna dan ikonnya. Sebagai contoh, `<Alert severity="warning" color="error">`
menggunakan palet error dengan ikon peringatan. Gunakan teks selain warna
untuk menjelaskan statusnya.

## Tipografi {#typography}

Prism mendefinisikan tiga keluarga font (`typography.fontFamily` di
`@omnitron-dev/prism/theme`) dan menetapkan default `CreatePrismThemeOptions.fontSize`
ke **`16`** px (dibatasi pada `12–20`):

- **`primary`** (body & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (heading `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kode & data tabular): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

Terapkan melalui `<Typography>` atau `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spasi {#spacing}

`spacing: 8` berarti `theme.spacing(N) === 8 × N` piksel. Shorthand
`sx` menafsirkan angka dalam satuan spasi:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvensi: gunakan satuan spasi (`p: 2`), bukan nilai piksel
(`p: '16px'`) — menjaga ritme tetap konsisten dan mudah disesuaikan.

## Bentuk & bayangan {#shape--shadows}

Atur radius dasar melalui opsi `borderRadius` (angka dalam px) —
`createPrismTheme({ borderRadius: 8 })`. Nilai tersebut muncul sebagai `theme.shape.borderRadius`
pada tema MUI yang dihasilkan. Bayangan menggunakan tuple `shadows` MUI 25-langkah standar
yang dihasilkan oleh `createShadows(primaryColor?, opacityMultiplier?)` (ditambah
`darkShadow` untuk permukaan gelap; `PrismTheme` **tidak** melampirkan objek
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Gunakan `<Paper elevation={N}>` atau `sx={{ boxShadow: 2 }}` untuk memilih langkah dari
`theme.shadows`. `@omnitron-dev/prism/theme` juga mengekspor helper warna dan mixin
termasuk `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles`, serta keyframe animasi (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Mode gelap {#dark-mode}

Prism mengompilasi kedua skema warna MUI. Komponen menggunakan variabel CSS untuk
warna dan `theme.applyStyles('dark', styles)` untuk aturan khusus skema;
komponen sebaiknya tidak memilih gaya yang dirender menggunakan `theme.palette.mode`.

`PrismProvider` mendukung tiga model kepemilikan eksplisit:

| Pemilik | Konfigurasi provider | Memperbarui preferensi |
| --- | --- | --- |
| Pengaturan aplikasi | Tanpa prop mode | `usePrismContext().setMode()` atau store pengaturan |
| Komponen induk | `mode` dan `onModeChange` | Induk memperbarui prop terkontrol |
| Preferensi situs web | `modeStorageKey` dan `defaultMode` opsional | `usePrismContext().setMode()`; MUI native menyimpan dan menyinkronkannya |

Jangan menggabungkan `mode` dengan `modeStorageKey`. Pemilihan terkontrol tidak pernah menulis
ke store pengaturan global Prism. Preferensinya adalah `light`, `dark`, atau `system`;
`theme.palette.mode` adalah palet yang telah diselesaikan. `toggleMode()` memilih palet
tersebut secara berlawanan, sedangkan `setMode('system')` mengembalikan pelacakan sistem operasi.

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

`PrismProvider` menerima prop `appearance` untuk formulir tempat pengguna ingin
melihat perubahan warna, kontras, preset, atau ukuran font sebelum memilih **Save**. Simpan
draf di dalam formulir. Teruskan hanya kolom yang sedang dipratinjau, dan teruskan `mode`
secara terpisah saat mempratinjau terang atau gelap. **Cancel** menghapus draf dan
mengembalikan tampilan tersimpan. Memuat ulang halaman juga membuang draf.

Untuk menyimpan preferensi jarak jauh, tunggu hingga server menerima draf, lalu
terapkan nilai yang telah dikonfirmasi dengan `useSettingsStore.getState().updateSettings(values)`.
Jika penyimpanan gagal, pertahankan draf agar dapat dicoba ulang. [Implementasi provider](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### Provider fixed-LTR tanpa bundel RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikasi kiri-ke-kanan yang tidak membutuhkan pembalikan RTL saat runtime dapat mengimpor
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext`, dan `usePrismContext` dari
`@omnitron-dev/prism/core/ltr` alih-alih `@omnitron-dev/prism/core`. Entri LTR
berbagi cache Emotion, palet, baseline, dan lokalisasi yang sama tanpa
mengimpor `stylis-plugin-rtl`:

- `features.rtl` dipaksa ke `false` dan `theme.direction` tetap `'ltr'`.
- `defaultSettings.direction` diabaikan dan `setDirection()` menjadi no-op,
  sehingga preferensi RTL yang sebelumnya tersimpan di penyimpanan tetap dibiarkan utuh
  dan tidak ditimpa.
- Impor `@omnitron-dev/prism/core/ltr` secara konsisten di seluruh entri server dan
  klien; mengimpor entri penuh `@omnitron-dev/prism/core` di mana pun dalam
  bundel yang sama akan membawa kembali `stylis-plugin-rtl`.

### Pencegahan flash-of-wrong-theme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Gunakan konfigurasi `PrismProvider` yang sama (`modeStorageKey` dan `defaultMode`)
di tata letak server dan pohon klien, lalu render `PrismThemeScript` sebelum
konten yang terlihat. Komponen ini menggunakan `InitColorSchemeScript` milik MUI dan selektor aktual
milik provider; jangan menambahkan bootstrap situs terpisah, pendengar penyimpanan, atau palet CSS.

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

Kedua palet sudah ada di HTML statis. Skrip awal yang kecil memilih
preferensi tersimpan sebelum React dimuat. Default `system` yang eksplisit juga menghasilkan
fallback media CSS untuk pembaca tanpa akses JavaScript atau penyimpanan. Preferensi
terang/gelap eksplisit dan mode paksa diprioritaskan. Skrip menerima `nonce`
CSP; saat dirender di luar provider, teruskan `attribute` yang cocok.

Dalam renderer pengumpul seperti Lumen, Prism juga menyediakan aturan kanvas
berprioritas rendah untuk selektor kelas atau atribut data standar. Dengan latar belakang
palet literal, browser dapat menggambar mode tersimpan sebelum CSS eksternal
tiba. Latar belakang yang dinyatakan sebagai variabel CSS tetap memerlukan definisinya.
Izinkan nonce yang sama di kebijakan skrip maupun gaya. Gaya milik situs itu sendiri
tetap diprioritaskan.

Untuk memverifikasi pengecatan pertama, pilih Dark pada sistem yang menggunakan Light, tunda CSS eksternal,
lalu muat ulang. Periksa latar belakang dokumen sebelum modul klien pertama
dijalankan. Ulangi dengan preferensi terbalik dan dengan System dipilih.

Untuk palet aplikasi, teruskan `themeOverrides={({ mode }) => ({ palette: ... })}`.
Factory mengevaluasi callback tersebut untuk **kedua** mode konkret, tidak pernah `system`.
Jaga agar tipografi umum dan definisi komponen tidak bergantung pada mode callback
tersebut. Gaya komponen menggunakan `theme.vars` dan `theme.applyStyles()` sehingga markup
awal server dan klien tetap stabil.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palet yang telah disetel sebelumnya untuk estetika umum. Pilih salah satu berdasarkan nama melalui
opsi `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset yang tersedia (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Setiap preset menyediakan pasangan palet terang dan gelap. Identitas
visualnya tidak menggantikan mode yang dipilih. Pilih preset, lalu lapisi
`primaryColor`, `borderRadius`, dan `density` di atasnya.

## Kepadatan {#density}

Tiga kepadatan menyesuaikan spasi + tipografi + ukuran kontrol:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabel, daftar, formulir, dan dialog merespons secara otomatis. Berguna untuk
permukaan admin yang padat informasi.

## Mixin {#mixins}

Helper gaya yang dapat digunakan ulang (kebanyakan berupa fungsi yang mengembalikan `CSSObject` yang
Anda spread ke `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin bawaan (kunci pada objek `mixins`):

| Mixin | Efek |
| ----- | ---- |
| `textGradient(direction, ...colors)` | Isi teks gradien |
| `bgGradient({ direction, colors, ... })` | Latar belakang gradien linear |
| `bgBlur({ blur, color })` | Blur latar belakang |
| `borderGradient({ color, borderWidth, borderRadius })` | Batas gradien |
| `maxLine({ lines, lineHeight })` | Pemotongan multi-baris dengan elipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar bertema native; tampil saat hover/fokus pada pointer presisi |
| `hideScrollX` / `hideScrollY` | Kontainer scrollbar tersembunyi (objek) |

(Helper scrollbar/elipsis mandiri juga diekspor berdasarkan nama:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Untuk kontrol ringkas berikon di mana garis luar fokus keyboard melingkar harus
membingkai ikon di dalamnya alih-alih target sentuh yang lebar, spread
`iconFocusRingProps(options?: IconFocusRingOptions)` dari
`@omnitron-dev/prism/theme` (atau root paket) ke tombol atau tautan
yang dapat difokuskan dan tandai pembungkus ikon persegi dengan `data-prism-focus-icon` (atau
`iconSelector` kustom):

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` mengembalikan `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Fungsi ini memindahkan garis luar melingkar `:focus-visible` / `.Mui-focusVisible` ke
ikon turunan yang cocok melalui `&:has(...)`, beradaptasi dengan `Highlight` di bawah
`forced-colors: active`, menekan cincin saat pointer mengklik kontrol yang sudah
difokuskan keyboard, dan melakukan fallback dengan mulus ketika `:has()` atau selektor
ikon tidak ada.

## Override tema komponen {#components-theme-overrides}

Teruskan override komponen MUI mentah melalui opsi `overrides`:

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

Berguna untuk menegakkan konvensi seluruh proyek (misalnya, "semua
tombol bertipe contained, tanpa huruf kapital semua").

## Ekspor variabel CSS {#css-variables-export}

Untuk komponen dan CSS di sekitar penyedia Prism, gunakan variabel yang
dipancarkan oleh MUI, seperti `var(--prism-palette-primary-main)`. Variabel
tersebut mengikuti skema warna aktif dan awalan yang dikonfigurasi tanpa
memerlukan generator tema lain.

`generateCssVariables(theme, config)` memproyeksikan satu palet yang telah
diselesaikan ke dalam kamus variabel terpisah untuk konsumen non-MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Hasilnya berupa objek, bukan string stylesheet. Di browser, API ini juga
memasang proyeksi tersebut ke dalam dokumen. API ini tidak menyediakan skema
SSR berpasangan maupun menggantikan `PrismThemeScript`; jangan menjalankannya
sebagai pemilik mode kedua di samping penyedia.

## Anti-pola {#anti-patterns}

- **Warna hex yang di-hardcode di dalam komponen.** Gunakan
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` agar mode gelap dan
  pergantian tema tetap berfungsi.
- **`px` di mana-mana.** Gunakan unit spasi; gunakan `rem` relatif untuk
  tipografi.
- **Beberapa `<ThemeProvider>` di dalam pohon komponen.** Pewarisan menjadi
  rancu dan aturan `CssBaseline` menjadi duplikat.
- **`styled()` per komponen untuk warna sekali pakai.** Lebih baik gunakan
  `sx` untuk penggunaan sekali pakai; gunakan `styled()` untuk pola yang
  berulang.
- **Pemilik mode yang saling bersaing.** Pilih store pengaturan, parent
  terkontrol, atau persistensi situs web bawaan; jangan menambahkan listener
  penyimpanan/media per situs.
- **Selektor saudara `:not(:first-of-type)` / `:nth-of-type` di dalam
  `styleOverrides`.** MUI v9 menghapus pola of-type lama demi kelas posisi
  eksplisit (`firstButton` / `middleButton` / `lastButton` pada
  `ToggleButtonGroup`, serta tag serupa pada komponen terkelompok lainnya).
  Bentuk of-type diam-diam gagal bekerja ketika konsumen menambahkan elemen
  pembungkus atau fragmen; posisi anak (`:first-child` / `:last-child` /
  `:nth-child`) adalah pengganti umum saat tidak ada kelas posisi.
- **Pembungkus `forwardRef` di dalam kode komponen.** React 19 meneruskan `ref`
  melalui props secara otomatis — deklarasikan `ref?: Ref<HTMLElement>` pada
  antarmuka props dan gunakan secara langsung. Tanpa `forwardRef`, dan tanpa
  penyesuaian `displayName` tambahan.

## Identitas bersama Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Baik Omnitron Console maupun situs dokumentasi ini berbagi token palet,
penimpaan tema MUI, dan marka merek vektor melalui `@omnitron-dev/prism/identity`:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Ekspor | Tujuan |
| --- | --- |
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` yang mengembalikan penimpaan MUI terang/gelap berpasangan dan variabel CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token warna, font, dan radius mentah serta peta variabel CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marka SVG yang aksesibel dengan dukungan `state: 'idle' \| 'loading' \| 'success' \| 'error'` (menjeda animasi di luar layar atau saat `prefers-reduced-motion` aktif) dan lockup merek berpasangan |
| `OmnitronSplash` | Layar splash pemuatan permukaan penuh yang dibangun di sekitar `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometri jalur SVG mentah dan markup SVG statis untuk favicon atau shell SSR |

## Primitif UI terkurasi — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` adalah titik masuk MUI v9 yang ringan dari Prism (118
ekspor) bagi konsumen yang menginginkan primitif bertema tanpa menarik bundel
komponen yang berat: subjalur ini mengekspor `PrismThemeProvider`, `useTheme`,
`useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`
(helper pembungkusan opt-in untuk label chip panjang tanpa spasi sambil menjaga
kontrol ikon/avatar/hapus tidak menyusut serta `minHeight` yang sadar
kepadatan; pertahankan `minWidth: 0` pada induknya), `Scrollbar`, permukaan/input
MUI inti (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`,
`Dialog`, `Menu`, `Tooltip`, …), dan input tanggal/waktu yang dilokalkan
(`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`,
`datePickerRuRU`).

## Keluarga ikon aplikasi {#application-icon-families}

`PrismIconProvider` dari `@omnitron-dev/prism/icons` menyediakan set ikon
semantik ke tata letak, editor, grafik, dan slot MUI, termasuk portal
(`@omnitron-dev/prism/icons` juga mengekspor `createPrismIcon`, `DuotoneIcon`,
`selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` untuk
peluncur menu tampilan, berbeda dari opsi mode], `CameraIcon` [slot `camera`],
dan 45+ ikon semantik bernama seperti `AddIcon`, `SearchIcon`, dan
`PanelCollapseIcon`). Prop `icons`-nya menerima `PrismIconSet` parsial dan
menyelesaikan penimpaan secara lazy per slot yang dirender (memvalidasi
komponen React, serta pembungkus `forwardRef`, `memo`, dan `lazy` tanpa
memanggil loader saat SSR); slot yang tidak diisi tetap mempertahankan ikon dari
induk atau bundel bawaan. Gunakan `selectPrismIcons(profile, names)` untuk
memilih subset slot ikon yang tervalidasi guna bundel selektif per halaman
(melempar `TypeError` jika ada slot yang tidak dikenal atau komponen tidak
valid), `Record<PrismIconName, PrismIconComponent>` untuk cakupan waktu
kompilasi pada setiap slot, dan `prismIconNames` untuk mencacahnya. Komponen
yang disediakan menerima `SvgIconProps`, meneruskan ref SVG, dan mempertahankan
semantik aksesibilitas MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikasi menyediakan dan melisensikan karya seninya sendiri. Penyedia tidak
mengambil ikon dari jaringan atau mengganti DOM yang sudah dirender. Slot MUI
di tingkat komponen dan prop ikon eksplisit memiliki prioritas lebih tinggi;
penyedia bersarang mewarisi set luarnya.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang diberi tema melalui token ini
- [Tata letak](./layouts.md) — `<DashboardLayout>` membaca kepadatan
- [Katalog hooks](./hooks-catalog.md) — `useSettingsStore`, hook yang peka terhadap tema
- [Dokumentasi theming MUI v9](https://mui.com/material-ui/customization/theming/) — fondasi yang mendasari
