---
sidebar_position: 7
id: "id/frontend/prism/theme"
slug: "/id/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, bayangan, mode gelap, dan preset."
locale: "id"
canonicalId: "frontend/prism/theme"
canonicalSha256: "76ed7e63ad37d4d6"
---

# Tema {#theme}

Tema Prism adalah tema MUI v9 beserta ekstensinya (bayangan kustom,
token kepadatan, preset merek, serta penimpaan warna utama pada runtime).
Factory-nya adalah `createPrismTheme` — ia membangun tema MUI yang lengkap
dari sekumpulan kecil opsi tingkat tinggi.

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

> Sebagian besar aplikasi tidak pernah memanggil `createPrismTheme` secara
> langsung — `<PrismProvider>` membangun tema dari settings store untuk Anda.
> Gunakan factory tersebut saat Anda membutuhkan tema di luar React (SSR,
> Storybook, pengujian). Untuk menghindari pembundelan seluruh katalog
> `@mui/material/locale`, teruskan objek `Localization` MUI tertentu melalui
> `<PrismProvider muiLocale={enUS}>` (didukung pada `@omnitron-dev/prism/core`
> maupun `/core/ltr`, default-nya `enUS`) atau panggil
> `createPrismThemeWithLocale(locale, options)` dari `@omnitron-dev/prism/theme`
> (`createPrismTheme({ locale })` berbasis string tetap menyertakan seluruh
> registri lokal).

## Palet {#palette}

`createPrismTheme` tidak menerima objek `palette` MUI mentah. Sebagai
gantinya, Anda memilih `preset` dan (secara opsional) `primaryColor`, lalu
Prism membangun palet lengkapnya — termasuk skema warna terang/gelap dan
varian channel — untuk Anda. `theme.palette` yang dihasilkan adalah palet
MUI standar:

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

Untuk menetapkan warna merek, teruskan `primaryColor: '#7c4dff'` — Prism
menurunkan nuansa terang/gelap serta teks kontrasnya. Untuk kustomisasi
lebih lanjut, teruskan opsi MUI mentah melalui opsi `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token warna semantik {#semantic-colour-tokens}

Hindari kode hex di kode aplikasi — gunakan token tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Hal ini menjaga mode gelap tetap berfungsi otomatis dan memungkinkan Anda
mengganti tampilan tanpa menyentuh kode komponen.

### Permukaan status yang mudah dibaca {#readable-status-surfaces}

Alert standar dan lembut (soft), chip lembut, serta label lembut berbagi
satu kebijakan kontras yang sama. Prism membandingkan nada warna semantik
terhadap isian translusennya yang dikompositkan di atas `background.paper`,
lalu memilih nada dengan rasio kontras minimal 4.5:1 jika tersedia.
Mekanisme ini mempertahankan token warna dan menghasilkan aturan untuk kedua
skema, sehingga prefiks variabel CSS kustom serta pergantian terang/gelap
secara langsung tetap berfungsi. Hal ini juga mencakup MUI `Alert` dan `Chip`
yang digunakan langsung di bawah `PrismProvider` atau `createPrismTheme`.

Palet kustom dapat menggunakan peran tonal MUI biasa atau skala gelap
terbalik milik Prism. Ketika tidak ada nada yang disediakan yang cukup
terbaca, atau suatu warna hanya dapat di-resolve oleh browser, Prism
menggunakan `text.primary`. Label terbalik menggunakan permukaan putih tema
dan fallback teks abu-abu. Warna yang di-resolve browser, latar belakang
induk kustom, dan penimpaan `sx` aplikasi tetap memerlukan pemeriksaan
kontras pada UI akhir; perhitungannya mengasumsikan `background.paper` yang
buram di balik isian translusen.

Properti `color` pada alert menimpa tampilannya; `severity` tetap menentukan
makna dan ikonnya. Sebagai contoh, `<Alert severity="warning" color="error">`
menggunakan palet error dengan ikon peringatan. Gunakan teks sekaligus warna
untuk menjelaskan status.

## Tipografi {#typography}

Prism mendefinisikan tiga keluarga font (`typography.fontFamily` di
`@omnitron-dev/prism/theme`). `createPrismTheme` membiarkan
`typography.fontSize` default MUI (`14`) tidak berubah; penskalaan `rem` root
pada runtime (`12–20` px, default `16`) dikelola oleh `useSettingsStore` dan
diterapkan pada `<html>` oleh `PrismProvider`:

- **`primary`** (isi & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (judul `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kode & data tabular): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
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

`spacing: 8` berarti `theme.spacing(N) === 8 × N` piksel. Shorthand `sx`
menginterpretasikan angka dalam satuan spasi:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvensi: gunakan satuan spasi (`p: 2`) alih-alih nilai piksel
(`p: '16px'`) — agar ritme tata letak tetap konsisten dan mudah disesuaikan.

## Bentuk & bayangan {#shape--shadows}

Tetapkan radius dasar melalui opsi `borderRadius` (berupa angka dalam px) —
`createPrismTheme({ borderRadius: 8 })`. Nilai ini muncul sebagai
`theme.shape.borderRadius` pada tema MUI yang dihasilkan. Bayangan menggunakan
tuple `shadows` standar MUI 25 langkah yang dihasilkan oleh
`createShadows(primaryColor?, opacityMultiplier?)` (ditambah `darkShadow`
untuk permukaan gelap; `PrismTheme` **tidak** menyertakan objek
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Gunakan `<Paper elevation={N}>` atau `sx={{ boxShadow: 2 }}` untuk memilih
salah satu langkah dari `theme.shadows`. `@omnitron-dev/prism/theme` juga
mengekspor helper warna dan mixin termasuk `generateColorScale`,
`invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`,
`darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`,
`PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, dan `syntaxHighlightStyles`.

## Mode gelap {#dark-mode}

Prism mengompilasi kedua skema warna MUI. Komponen menggunakan variabel CSS
untuk warna dan `theme.applyStyles('dark', styles)` untuk aturan khusus
skema; komponen sebaiknya tidak memilih gaya yang dirender menggunakan
`theme.palette.mode`.

`PrismProvider` mendukung tiga model kepemilikan eksplisit:

| Pemilik | Konfigurasi provider | Memperbarui preferensi |
| --- | --- | --- |
| Pengaturan aplikasi | Tanpa prop mode | `usePrismContext().setMode()` atau settings store |
| Komponen induk | `mode` dan `onModeChange` | Induk memperbarui prop terkontrol |
| Preferensi situs web | `modeStorageKey` dan `defaultMode` opsional | `usePrismContext().setMode()`; MUI bawaan menyimpan dan menyinkronkannya |

Jangan menggabungkan `mode` dengan `modeStorageKey`. Pilihan terkontrol tidak
pernah menulis ke settings store global Prism. Preferensinya adalah `light`,
`dark`, atau `system`; `theme.palette.mode` adalah palet yang telah di-resolve.
`toggleMode()` memilih palet ter-resolve yang berlawanan, sedangkan
`setMode('system')` mengembalikan pelacakan sistem operasi.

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

`PrismProvider` menerima prop `appearance` untuk formulir ketika pengguna
ingin melihat perubahan warna, kontras, preset, atau ukuran font sebelum
memilih **Save**. Simpan draf tersebut di dalam formulir. Teruskan hanya field
yang sedang dipratinjau, dan teruskan `mode` secara terpisah saat mempratinjau
mode terang atau gelap. **Cancel** menghapus draf dan mengembalikan tampilan
yang tersimpan. Memuat ulang halaman juga membuang draf tersebut.

Untuk menyimpan preferensi jarak jauh, tunggu hingga server menerima draf,
lalu terapkan nilai yang telah dikonfirmasi dengan
`useSettingsStore.getState().updateSettings(values)`. Jika penyimpanan gagal,
pertahankan draf agar tetap tersedia untuk percobaan ulang.
[Implementasi provider](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/prism/src/core/provider-root.tsx)

### Provider LTR-tetap tanpa bundel RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikasi kiri-ke-kanan yang tidak membutuhkan pembalikan RTL saat runtime
dapat mengimpor `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext`, dan
`usePrismContext` dari `@omnitron-dev/prism/core/ltr` alih-alih
`@omnitron-dev/prism/core`. Entri LTR berbagi cache Emotion, palet, baseline,
dan lokalisasi yang sama tanpa mengimpor `stylis-plugin-rtl`:

- `features.rtl` dipaksa menjadi `false` dan `theme.direction` tetap `'ltr'`.
- `defaultSettings.direction` diabaikan dan `setDirection()` menjadi no-op,
  sehingga preferensi RTL apa pun yang sebelumnya tersimpan di penyimpanan
  dibiarkan tetap utuh alih-alih ditimpa.
- Impor `@omnitron-dev/prism/core/ltr` secara konsisten di seluruh entri
  server dan klien; mengimpor entri lengkap `@omnitron-dev/prism/core` di mana
  saja dalam bundel yang sama akan membawa kembali `stylis-plugin-rtl`.

### Pencegahan kilatan tema yang salah (SSR) {#flash-of-wrong-theme-prevention-ssr}

Gunakan konfigurasi `PrismProvider` yang sama (`modeStorageKey` dan
`defaultMode`) pada tata letak server dan pohon komponen klien, lalu render
`PrismThemeScript` sebelum konten yang terlihat. Komponen ini menggunakan
`InitColorSchemeScript` dari MUI dan selektor aktual milik provider; jangan
menambahkan bootstrap situs, listener penyimpanan, atau palet CSS terpisah.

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

Kedua palet sudah tersedia dalam HTML statis. Skrip awal berukuran kecil
tersebut memilih preferensi tersimpan sebelum React dimuat. Nilai default
`system` yang eksplisit juga memancarkan fallback media CSS bagi pembaca
tanpa JavaScript atau akses penyimpanan. Preferensi terang/gelap yang
eksplisit dan mode yang dipaksakan tetap diprioritaskan. Skrip ini menerima
CSP `nonce`; saat dirender di luar provider, teruskan `attribute` yang sesuai.

Pada renderer pengumpul seperti Lumen, Prism juga menyediakan aturan kanvas
berprioritas rendah untuk selektor kelas atau atribut data standar. Dengan
latar belakang palet literal, browser dapat menggambar mode tersimpan sebelum
CSS eksternal tiba. Latar belakang yang dinyatakan sebagai variabel CSS tetap
membutuhkan definisinya. Izinkan nonce yang sama pada kebijakan script
maupun style. Gaya milik situs itu sendiri tetap menjadi prioritas utama.

Untuk memverifikasi first paint, pilih Dark pada sistem yang menggunakan
Light, tunda pemuatan CSS eksternal, lalu muat ulang halaman. Periksa latar
belakang dokumen sebelum modul klien pertama dijalankan. Ulangi dengan
preferensi yang dibalik serta dengan opsi System dipilih.

Untuk palet aplikasi, teruskan
`themeOverrides={({ mode }) => ({ palette: ... })}`. Factory akan
mengevaluasi callback tersebut untuk **kedua** mode konkret, tidak pernah
untuk `system`. Pastikan tipografi umum dan definisi komponen tidak
bergantung pada mode dari callback tersebut. Gaya komponen menggunakan
`theme.vars` dan `theme.applyStyles()` agar markup awal di server dan klien
tetap stabil.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palet yang telah disetel sebelumnya untuk berbagai estetika umum. Pilih
salah satu berdasarkan nama melalui opsi `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset yang tersedia (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Setiap preset menyediakan pasangan palet terang dan gelap.
Identitas visualnya tidak menggantikan mode yang dipilih. Pilih preset,
lalu lapisi `primaryColor`, `borderRadius`, dan `density` di atasnya.

## Kepadatan {#density}

Tiga tingkat kepadatan mengatur spasi + tipografi + ukuran kontrol:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabel, daftar, formulir, dan dialog merespons secara otomatis. Berguna untuk
antarmuka admin yang padat informasi.

## Mixin {#mixins}

Helper gaya yang dapat digunakan ulang (sebagian besar berupa fungsi yang
mengembalikan `CSSObject` untuk Anda sebarkan ke dalam `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin bawaan (kunci pada objek `mixins`):

| Mixin | Efek |
| ----- | ---- |
| `textGradient(direction, ...colors)` | Isian teks gradien |
| `bgGradient({ direction, colors, ... })` | Latar belakang gradien linear |
| `bgBlur({ blur, color })` | Blur latar belakang (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Batas gradien |
| `maxLine({ lines, lineHeight })` | Pemotongan multi-baris dengan elipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar bertema bawaan; muncul saat hover/fokus pada pointer presisi |
| `hideScrollX` / `hideScrollY` | Kontainer dengan scrollbar tersembunyi (berupa objek) |

(Helper scrollbar/elipsis mandiri juga diekspor berdasarkan namanya:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Untuk kontrol ringkas berikon di mana garis luar fokus keyboard melingkar
seharusnya membingkai ikon di dalamnya alih-alih area target sentuh yang
lebar, sebarkan `iconFocusRingProps(options?: IconFocusRingOptions)` dari
`@omnitron-dev/prism/theme` (atau root paket) ke tombol atau tautan yang
dapat difokuskan, lalu tandai pembungkus ikon persegi tersebut dengan
`data-prism-focus-icon` (atau `iconSelector` kustom):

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

`iconFocusRingProps` mengembalikan
`{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Fungsi ini
memindahkan garis luar melingkar `:focus-visible` / `.Mui-focusVisible` ke
ikon turunan yang cocok melalui `&:has(...)`, beradaptasi dengan `Highlight`
di bawah `forced-colors: active`, menyembunyikan cincin fokus saat pointer
mengklik kontrol yang sudah terfokus keyboard, dan melakukan fallback secara
mulus ketika `:has()` atau selektor ikon tidak ada.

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

Berguna untuk menerapkan konvensi di seluruh proyek (misalnya, "semua tombol
bertipe contained, tanpa huruf kapital semua").

## Ekspor variabel CSS {#css-variables-export}

Untuk komponen dan CSS di sekitar provider Prism, gunakan variabel yang
dipancarkan oleh MUI, seperti `var(--prism-palette-primary-main)`. Variabel
tersebut mengikuti skema warna aktif dan prefiks yang dikonfigurasi tanpa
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
sebagai pemilik mode kedua di samping provider.

## Anti-pola {#anti-patterns}

- **Warna hex yang di-hardcode di dalam komponen.** Gunakan
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` agar mode gelap dan
  pergantian tema tetap berfungsi.
- **`px` di mana-mana.** Gunakan unit spasi; `rem` relatif untuk tipografi.
- **Beberapa `<ThemeProvider>` di dalam tree.** Pewarisan menjadi
  membingungkan dan aturan `CssBaseline` terduplikasi.
- **`styled()` per komponen untuk warna sekali pakai.** Utamakan `sx` untuk
  penggunaan sekali pakai; `styled()` untuk pola yang berulang.
- **Pemilik mode yang saling bersaing.** Pilih settings store, parent
  terkontrol, atau persistensi situs web bawaan; jangan menambahkan listener
  penyimpanan/media per situs.
- **Selektor sibling `:not(:first-of-type)` / `:nth-of-type` di
  `styleOverrides`.** MUI v9 menghentikan pola of-type lama dan beralih ke
  kelas posisi eksplisit (`firstButton` / `middleButton` / `lastButton` pada
  `ToggleButtonGroup`, serta tag serupa pada komponen berkelompok lainnya).
  Bentuk of-type diam-diam gagal berfungsi setelah konsumen menambahkan elemen
  pembungkus atau fragment; posisi anak
  (`:first-child` / `:last-child` / `:nth-child`) adalah pengganti umum ketika
  tidak ada kelas posisi.
- **Pembungkus `forwardRef` dalam kode komponen.** React 19 meneruskan `ref`
  melalui props secara otomatis — deklarasikan `ref?: Ref<HTMLElement>` pada
  antarmuka props dan gunakan secara langsung. Tanpa `forwardRef`, tanpa
  tindak lanjut `displayName`.

## Identitas bersama Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Baik Omnitron Console maupun situs dokumentasi ini berbagi token palet,
override tema MUI, dan tanda merek vektor melalui `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` yang mengembalikan override MUI terang/gelap berpasangan dan variabel CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token warna, font, dan radius mentah serta peta variabel CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Tanda SVG aksesibel yang mendukung `state: 'idle' \| 'loading' \| 'success' \| 'error'` (menjeda animasi di luar layar atau di bawah `prefers-reduced-motion`) dan lockup merek berpasangan |
| `OmnitronSplash` | Splash pemuatan permukaan penuh yang dibangun di sekitar `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometri path SVG mentah dan markup SVG statis untuk favicon atau shell SSR |

## Primitif UI terkurasi — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` adalah entry point MUI v9 yang ringan dari Prism (118
ekspor) bagi konsumen yang menginginkan primitif bertema tanpa menarik bundel
komponen yang berat: subpath ini mengekspor `PrismThemeProvider`, `useTheme`,
`useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`
(helper wrapping opsional untuk label chip panjang tanpa spasi sambil menjaga
kontrol ikon/avatar/hapus tidak menyusut serta `minHeight` yang sadar
kepadatan; pertahankan `minWidth: 0` pada parent), `Scrollbar`, permukaan/input
inti MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`,
`Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), serta input
tanggal/waktu terlokalisasi (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` dan `TextField` (dengan `select`) yang diekspor dari
`@omnitron-dev/prism/ui` membungkus primitif MUI sehingga membuka kembali menu
dropdown segera setelah ditutup akan mereset fokus berpindah (roving focus) ke
opsi yang dipilih tanpa me-remount field. Kedua pembungkus mempertahankan
`native`, `slots.select` kustom, `MenuProps.slots.list`, serta override tingkat
tema `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

Override tema untuk `Button`, `Chip`, dan `TextField` diskalakan melalui unit
`pxToRem` / `rem` — mencakup ukuran font tombol, ukuran ikon, bentuk
`circle`/`square`, tinggi chip (`minHeight: 'calc(1lh + 2px)'` pada root, label
MUI yang dapat diskalakan tanpa override penyusutan
`.MuiChip-labelSmall`/`Medium` ber-px tetap), kotak baris input, padding,
margin label, dan transformasi takik label outlined yang menyusut — sehingga
label dan nilai tetap terbaca jelas dan tidak terpotong pada ukuran teks browser
200% di seluruh kepadatan kompak maupun standar.

## Rumpun ikon aplikasi {#application-icon-families}

`PrismIconProvider` dari `@omnitron-dev/prism/icons` menyediakan set ikon
semantik untuk tata letak, editor, grafik, dan slot MUI, termasuk portal
(`@omnitron-dev/prism/icons` juga mengekspor `createPrismIcon`, `DuotoneIcon`,
`selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` untuk
peluncur menu tampilan, berbeda dari opsi mode], `CameraIcon` [slot `camera`],
serta lebih dari 45 ikon semantik bernama seperti `AddIcon`, `SearchIcon`, dan
`PanelCollapseIcon`). Prop `icons` miliknya menerima `PrismIconSet` parsial dan
menyelesaikan override secara lazy per slot yang dirender (memvalidasi komponen
React, serta pembungkus `forwardRef`, `memo`, dan `lazy` tanpa memanggil loader
selama SSR); slot yang tidak diisi tetap mempertahankan ikon parent atau bawaan
bundel. Gunakan `selectPrismIcons(profile, names)` untuk memilih subset slot
ikon yang tervalidasi guna bundling selektif per halaman (melempar `TypeError`
untuk slot yang tidak dikenal atau komponen yang tidak valid),
`Record<PrismIconName, PrismIconComponent>` untuk cakupan waktu kompilasi di
setiap slot, dan `prismIconNames` untuk mencacahnya. Komponen yang diberikan
menerima `SvgIconProps`, meneruskan ref SVG, dan mempertahankan semantik
aksesibilitas MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikasi menyediakan dan melisensikan aset grafisnya sendiri. Provider tidak
mengambil ikon dari jaringan atau mengganti DOM yang sudah dirender. Slot MUI
tingkat komponen dan prop ikon eksplisit diprioritaskan; provider bersarang
mewarisi set luar.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang diberi tema melalui token ini
- [Tata letak](./layouts.md) — `<DashboardLayout>` membaca kepadatan
- [Katalog hook](./hooks-catalog.md) — `useSettingsStore`, hook yang sadar tema
- [Dokumentasi theming MUI v9](https://mui.com/material-ui/customization/theming/) — fondasi yang mendasarinya
