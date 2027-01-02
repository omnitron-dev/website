---
sidebar_position: 7
id: "id/frontend/prism/theme"
slug: "/id/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, bayangan, mode gelap, dan preset."
locale: "id"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# Tema {#theme}

Tema Prism adalah tema MUI v9 beserta ekstensinya (bayangan kustom,
token kepadatan, preset merek, serta penimpaan warna utama saat runtime).
Factory-nya adalah `createPrismTheme` — fungsi ini membangun tema MUI yang utuh dari
sejumlah kecil opsi tingkat tinggi.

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
> saat Anda membutuhkan tema di luar React (SSR, Storybook, pengujian). Untuk menghindari
> pembundelan seluruh katalog `@mui/material/locale`, teruskan objek
> `Localization` MUI yang spesifik melalui `<PrismProvider muiLocale={enUS}>` (didukung pada
> `@omnitron-dev/prism/core` maupun `/core/ltr`, default-nya `enUS`) atau panggil
> `createPrismThemeWithLocale(locale, options)` dari `@omnitron-dev/prism/theme`
> (`createPrismTheme({ locale })` berbasis string tetap mempertahankan registri lokal lengkap).

## Palet {#palette}

`createPrismTheme` tidak menerima objek `palette` MUI mentah. Sebagai gantinya, Anda
memilih sebuah `preset` dan (secara opsional) `primaryColor`, lalu Prism membangun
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

Untuk mengatur warna merek, teruskan `primaryColor: '#7c4dff'` — Prism akan menurunkan
nuansa terang/gelap dan teks kontrasnya. Untuk kustomisasi yang lebih mendalam, teruskan
opsi MUI mentah melalui opsi `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token warna semantik {#semantic-colour-tokens}

Hindari kode hex di dalam kode aplikasi — gunakan token tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Hal ini menjaga mode gelap bekerja secara otomatis dan memungkinkan Anda mengganti tampilan tema
tanpa menyentuh kode komponen.

### Permukaan status yang mudah dibaca {#readable-status-surfaces}

Alert standar dan soft, chip soft, serta label soft berbagi satu kebijakan
kontras. Prism membandingkan tone warna semantik terhadap isi translusennya
yang dikomposisikan di atas `background.paper`, lalu memilih tone dengan rasio
kontras minimal 4,5:1 jika tersedia. Mekanisme ini mempertahankan token warna dan menghasilkan kedua
aturan skema, sehingga prefiks variabel CSS kustom serta pergantian terang/gelap langsung
tetap berfungsi. Hal ini juga mencakup `Alert` dan `Chip` MUI yang digunakan langsung di bawah
`PrismProvider` atau `createPrismTheme`.

Palet kustom dapat menggunakan peran tonal MUI biasa maupun skala gelap
terbalik milik Prism. Jika tidak ada tone yang disediakan yang cukup terbaca, atau suatu warna
hanya dapat di-resolve oleh browser, Prism menggunakan `text.primary`. Label terbalik
menggunakan permukaan putih dan fallback teks abu-abu milik tema. Warna yang di-resolve
browser, latar belakang induk kustom, dan penimpaan `sx` aplikasi tetap
memerlukan pemeriksaan kontras pada UI akhir; perhitungannya mengasumsikan `background.paper`
yang buram (opaque) di bawah isi translusen tersebut.

Properti `color` pada alert menimpa tampilannya; `severity` tetap menentukan
makna dan ikonnya. Sebagai contoh, `<Alert severity="warning" color="error">`
menggunakan palet error dengan ikon peringatan. Gunakan teks selain warna
untuk menjelaskan status tersebut.

## Tipografi {#typography}

Prism mendefinisikan tiga keluarga font (`typography.fontFamily` di
`@omnitron-dev/prism/theme`). `createPrismTheme` membiarkan default
`typography.fontSize` MUI (`14`) tidak berubah; penskalaan `rem` root saat runtime (`12–20` px,
default `16`) dimiliki oleh `useSettingsStore` dan diterapkan pada `<html>` oleh
`PrismProvider`:

- **`primary`** (body & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (heading `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

## Pengaturan jarak {#spacing}

`spacing: 8` berarti `theme.spacing(N) === 8 × N` piksel. Shorthand
`sx` menafsirkan angka dalam satuan spacing:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvensi: gunakan satuan spacing (`p: 2`) bukan nilai piksel
(`p: '16px'`) — agar ritme tata letak tetap konsisten dan mudah disesuaikan.

## Bentuk & bayangan {#shape--shadows}

Atur radius dasar melalui opsi `borderRadius` (berupa angka dalam px) —
`createPrismTheme({ borderRadius: 8 })`. Nilai ini muncul sebagai `theme.shape.borderRadius`
pada tema MUI yang dihasilkan. Bayangan menggunakan tuple `shadows` MUI standar 25 langkah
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
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, dan
`syntaxHighlightStyles`.

## Mode gelap {#dark-mode}

Prism mengompilasi kedua skema warna MUI. Komponen menggunakan variabel CSS untuk
warna dan `theme.applyStyles('dark', styles)` untuk aturan khusus skema;
komponen tidak boleh memilih gaya yang dirender menggunakan `theme.palette.mode`.

`PrismProvider` mendukung tiga model kepemilikan eksplisit:

| Pemilik | Konfigurasi provider | Memperbarui preferensi |
| --- | --- | --- |
| Pengaturan aplikasi | Tanpa prop mode | `usePrismContext().setMode()` atau store pengaturan |
| Komponen induk | `mode` dan `onModeChange` | Induk memperbarui prop terkontrol |
| Preferensi situs web | `modeStorageKey` dan `defaultMode` opsional | `usePrismContext().setMode()`; MUI bawaan menyimpan dan menyinkronkannya |

Jangan menggabungkan `mode` dengan `modeStorageKey`. Pemilihan terkontrol tidak pernah menulis ke
store pengaturan Prism global. Preferensinya adalah `light`, `dark`, atau `system`;
`theme.palette.mode` adalah palet yang telah di-resolve. `toggleMode()` memilih palet
ter-resolve yang berlawanan, sedangkan `setMode('system')` memulihkan pelacakan sistem operasi.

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

`PrismProvider` menerima prop `appearance` untuk formulir ketika pengguna ingin
melihat perubahan warna, kontras, preset, atau ukuran font sebelum memilih **Save**. Simpan
draf tersebut di dalam formulir. Teruskan hanya field yang sedang dipratinjau, dan teruskan `mode`
secara terpisah saat mempratinjau terang atau gelap. **Cancel** menghapus draf dan
memulihkan tampilan yang tersimpan. Memuat ulang halaman juga membuang draf tersebut.

Untuk menyimpan preferensi jarak jauh, tunggu hingga server menerima draf, lalu
terapkan nilai yang telah dikonfirmasi dengan `useSettingsStore.getState().updateSettings(values)`.
Jika penyimpanan gagal, pertahankan draf agar dapat dicoba ulang. [Implementasi provider](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### Provider LTR tetap tanpa bundel RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikasi kiri-ke-kanan yang tidak memerlukan pembalikan RTL saat runtime dapat mengimpor
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext`, dan `usePrismContext` dari
`@omnitron-dev/prism/core/ltr` alih-alih `@omnitron-dev/prism/core`. Entri LTR
berbagi cache Emotion, palet, baseline, dan lokalisasi yang sama tanpa
mengimpor `stylis-plugin-rtl`:

- `features.rtl` dipaksa menjadi `false` dan `theme.direction` tetap `'ltr'`.
- `defaultSettings.direction` diabaikan dan `setDirection()` menjadi no-op,
  sehingga preferensi RTL apa pun yang sebelumnya tersimpan di penyimpanan tetap tidak tersentuh
  alih-alih ditimpa.
- Impor `@omnitron-dev/prism/core/ltr` secara konsisten di seluruh entri server dan
  klien; mengimpor entri penuh `@omnitron-dev/prism/core` di mana saja dalam
  bundel yang sama akan membawa kembali `stylis-plugin-rtl`.

### Pencegahan kilatan tema yang salah (SSR) {#flash-of-wrong-theme-prevention-ssr}

Gunakan konfigurasi `PrismProvider` yang sama (`modeStorageKey` dan `defaultMode`)
di tata letak server dan pohon klien, serta render `PrismThemeScript` sebelum
konten yang terlihat. Skrip ini menggunakan `InitColorSchemeScript` milik MUI dan pemilih (selector)
provider yang sebenarnya; jangan menambahkan bootstrap situs terpisah, pendengar penyimpanan, atau palet CSS lainnya.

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

Kedua palet sudah ada di dalam HTML statis. Skrip awal yang kecil memilih
preferensi yang tersimpan sebelum React dimuat. Default `system` yang eksplisit juga menghasilkan
fallback media CSS bagi pembaca tanpa JavaScript atau akses penyimpanan. Preferensi
light/dark eksplisit dan mode yang dipaksakan tetap diprioritaskan. Skrip ini menerima CSP
`nonce`; saat dirender di luar provider, teruskan `attribute` yang sesuai.

Pada renderer pengumpul seperti Lumen, Prism juga menyediakan aturan kanvas prioritas rendah
untuk pemilih kelas atau atribut data standar. Dengan latar belakang palet literal,
browser dapat menggambar mode yang tersimpan sebelum CSS eksternal tiba.
Latar belakang yang dinyatakan sebagai variabel CSS tetap membutuhkan definisinya.
Izinkan `nonce` yang sama pada kebijakan skrip dan gaya. Gaya milik situs itu sendiri
tetap diprioritaskan.

Untuk memverifikasi pengecatan pertama (first paint), pilih Dark pada sistem yang menggunakan Light, tunda CSS
eksternal, lalu muat ulang. Periksa latar belakang dokumen sebelum modul klien pertama
berjalan. Ulangi dengan preferensi dibalik dan dengan System dipilih.

Untuk palet aplikasi, teruskan `themeOverrides={({ mode }) => ({ palette: ... })}`.
Factory mengevaluasi callback tersebut untuk **kedua** mode konkret, tidak pernah `system`.
Jaga agar definisi tipografi umum dan komponen tidak bergantung pada mode callback
tersebut. Gaya komponen menggunakan `theme.vars` dan `theme.applyStyles()` sehingga markup
awal di server dan klien tetap stabil.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palet yang sudah disetel sebelumnya untuk estetika umum. Pilih salah satu berdasarkan nama melalui
opsi `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset yang tersedia (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Setiap preset menyediakan pasangan palet terang dan gelap. Identitas visualnya
tidak menggantikan mode yang dipilih. Pilih sebuah preset, lalu lapiskan
`primaryColor`, `borderRadius`, dan `density` di atasnya.

## Kepadatan {#density}

Tiga tingkat kepadatan menyesuaikan spacing + tipografi + ukuran kontrol:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabel, daftar, formulir, dan dialog merespons secara otomatis. Berguna untuk
antarmuka admin yang padat informasi.

## Mixin {#mixins}

Helper gaya yang dapat digunakan ulang (sebagian besar berupa fungsi yang mengembalikan `CSSObject` yang Anda
spread ke dalam `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin bawaan (kunci pada objek `mixins`):

| Mixin | Efek |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Isi teks gradien |
| `bgGradient({ direction, colors, ... })` | Latar belakang gradien linier |
| `bgBlur({ blur, color })` | Blur latar belakang (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Batas gradien |
| `maxLine({ lines, lineHeight })` | Pemotongan multi-baris dengan elipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar bertema bawaan; muncul saat hover/fokus pada pointer presisi |
| `hideScrollX` / `hideScrollY` | Kontainer dengan scrollbar tersembunyi (objek) |

(Helper scrollbar/elipsis mandiri juga diekspor berdasarkan nama:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Untuk kontrol ringkas yang memuat ikon di mana garis luar fokus keyboard melingkar harus
membingkai ikon bagian dalam alih-alih target klik yang lebar, spread
`iconFocusRingProps(options?: IconFocusRingOptions)` dari
`@omnitron-dev/prism/theme` (atau root paket) ke tombol atau tautan yang dapat difokuskan dan
tandai pembungkus ikon persegi dengan `data-prism-focus-icon` (atau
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
`forced-colors: active`, menekan cincin fokus ketika pointer mengklik kontrol yang sudah
terfokus oleh keyboard, dan melakukan fallback dengan baik saat `:has()` atau pemilih ikon
tidak tersedia.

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

Berguna untuk menegakkan konvensi di seluruh proyek (misalnya, "semua
tombol berbentuk contained, tanpa huruf kapital semua").

## Ekspor variabel CSS {#css-variables-export}

Untuk komponen dan CSS di sekitar provider Prism, gunakan variabel yang dipancarkan oleh
MUI, seperti `var(--prism-palette-primary-main)`. Variabel tersebut mengikuti skema warna
yang aktif dan prefiks yang dikonfigurasi tanpa memerlukan generator tema lain.

`generateCssVariables(theme, config)` memproyeksikan satu palet yang telah diselesaikan ke dalam
kamus variabel terpisah untuk konsumen non-MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Hasilnya berupa sebuah objek, bukan string stylesheet. Di browser, API ini juga
memasang proyeksi tersebut ke dalam dokumen. API ini tidak menyediakan skema SSR berpasangan
maupun menggantikan `PrismThemeScript`; jangan jalankan sebagai pemilik mode kedua di samping
provider.

## Anti-pola {#anti-patterns}

- **Warna hex yang di-hardcode di dalam komponen.** Gunakan
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` agar mode gelap +
  pergantian tema berfungsi.
- **`px` di mana-mana.** Gunakan unit spasi; `rem` relatif untuk
  tipografi.
- **Beberapa `<ThemeProvider>` dalam tree.** Menyebabkan pewarisan yang
  membingungkan dan duplikasi aturan `CssBaseline`.
- **`styled()` per komponen untuk warna sekali pakai.** Utamakan `sx`
  untuk penggunaan sekali pakai; `styled()` untuk pola yang berulang.
- **Pemilik mode yang saling bersaing.** Pilih settings store, parent terkontrol,
  atau persistensi situs web bawaan; jangan tambahkan listener penyimpanan/media per situs.
- **Selektor sibling `:not(:first-of-type)` / `:nth-of-type`
  di `styleOverrides`.** MUI v9 menghapus pola of-type lama dan
  menggantinya dengan class posisi eksplisit
  (`firstButton` / `middleButton` / `lastButton` pada
  `ToggleButtonGroup`, serta tag serupa pada komponen terkelompok
  lainnya). Bentuk of-type diam-diam gagal bekerja begitu
  konsumen menambahkan elemen pembungkus atau fragmen; posisi child
  (`:first-child` / `:last-child` / `:nth-child`) adalah
  pengganti serbaguna ketika tidak ada class posisi.
- **Pembungkus `forwardRef` dalam kode komponen.** React 19
  meneruskan `ref` melalui props secara otomatis — deklarasikan
  `ref?: Ref<HTMLElement>` pada antarmuka props dan gunakan
  secara langsung. Tanpa `forwardRef`, tanpa tindak lanjut `displayName`.

## Identitas Omnitron bersama — `@omnitron-dev/prism/identity` {#omnitron-identity}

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
| `OmnitronMark` / `OmnitronBrand` | Tanda SVG aksesibel yang mendukung `state: 'idle' \| 'loading' \| 'success' \| 'error'` (menjeda animasi saat di luar layar atau di bawah `prefers-reduced-motion`) dan lockup merek berpasangan |
| `OmnitronSplash` | Splash pemuatan layar penuh yang dibangun di sekitar `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometri path SVG mentah dan markup SVG statis untuk favicon atau shell SSR |

## Primitif UI terkurasi — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` adalah titik masuk MUI v9 yang ringan dari Prism (118
ekspor) bagi konsumen yang menginginkan primitif bertema tanpa menyertakan bundel
komponen yang berat: ia mengekspor `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (helper pembungkusan
opsional untuk label chip panjang tanpa spasi sambil menjaga kontrol ikon/avatar/hapus
tidak menyusut dan `minHeight` yang sadar kepadatan; pertahankan `minWidth: 0` pada parent),
`Scrollbar`, permukaan/input inti MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`,
`Select`, `TextField`, …),
serta input tanggal/waktu yang dilokalkan (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` dan `TextField` (dengan `select`) yang diekspor dari `@omnitron-dev/prism/ui`
membungkus primitif MUI sehingga membuka kembali menu dropdown segera setelah ditutup
akan mengatur ulang roving focus ke opsi yang dipilih tanpa me-remount field. Kedua
pembungkus mempertahankan `native`, `slots.select` kustom, `MenuProps.slots.list`, serta
override tingkat tema `MuiTextField.defaultProps.slots.select` /
`MuiMenu.defaultProps.slots.list`.

## Keluarga ikon aplikasi {#application-icon-families}

`PrismIconProvider` dari `@omnitron-dev/prism/icons` menyediakan set ikon semantik
untuk tata letak, editor, grafik, dan slot MUI, termasuk portal (`@omnitron-dev/prism/icons`
juga mengekspor `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` untuk peluncur menu
tampilan, berbeda dari opsi mode], `CameraIcon` [slot `camera`], dan 45+
ikon semantik bernama seperti `AddIcon`, `SearchIcon`, dan `PanelCollapseIcon`).
Prop `icons`-nya menerima `PrismIconSet` parsial dan menyelesaikan override secara lazy
per slot yang dirender (memvalidasi komponen React, pembungkus `forwardRef`, `memo`, dan `lazy`
tanpa memanggil loader selama SSR); slot yang tidak ada tetap mempertahankan ikon parent
atau bawaan. Gunakan `selectPrismIcons(profile, names)` untuk memilih subset slot ikon
yang tervalidasi guna pemaketan selektif per halaman (melempar `TypeError` pada
slot yang tidak dikenal atau komponen yang tidak valid), `Record<PrismIconName, PrismIconComponent>`
untuk cakupan waktu kompilasi pada setiap slot, dan `prismIconNames` untuk mencacahnya.
Komponen yang disediakan menerima `SvgIconProps`, meneruskan ref SVG, dan mempertahankan
semantik aksesibilitas MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikasi menyediakan dan melisensikan karya seninya sendiri. Provider tidak mengambil
ikon atau mengganti DOM yang telah dirender. Slot MUI tingkat komponen dan prop ikon
eksplisit diprioritaskan; provider bersarang mewarisi set bagian luar.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang diberi tema melalui token ini
- [Tata letak](./layouts.md) — `<DashboardLayout>` membaca kepadatan
- [Katalog hook](./hooks-catalog.md) — `useSettingsStore`, hook yang sadar tema
- [Dokumentasi theming MUI v9](https://mui.com/material-ui/customization/theming/) — fondasi yang mendasarinya
