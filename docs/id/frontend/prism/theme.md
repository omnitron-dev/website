---
sidebar_position: 7
id: "id/frontend/prism/theme"
slug: "/id/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, bayangan, mode gelap, prasetel."
locale: "id"
canonicalId: "frontend/prism/theme"
canonicalSha256: "aca94719b72c0a84"
---

# Tema {#theme}

Tema Prism adalah tema MUI v9 + ekstensi (bayangan kustom,
token kepadatan, prasetel merek, penimpaan warna utama saat runtime). Fungsi
factory-nya adalah `createPrismTheme` — fungsi ini membangun tema MUI yang terbentuk penuh
dari sejumlah kecil opsi tingkat tinggi.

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
> saat Anda membutuhkan tema di luar React (SSR, Storybook, pengujian).

## Palet {#palette}

`createPrismTheme` tidak menerima objek `palette` mentah milik MUI. Sebagai gantinya, Anda
memilih `preset` dan (secara opsional) `primaryColor`, lalu Prism akan membangun
palet lengkap — termasuk skema warna terang/gelap dan varian channel —
untuk Anda. `theme.palette` yang dihasilkan adalah palet standar MUI:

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
nuansa terang/gelap serta teks kontrasnya. Untuk kustomisasi lebih mendalam, teruskan
opsi mentah MUI melalui opsi `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token warna semantik {#semantic-colour-tokens}

Hindari kode hex di kode aplikasi — gunakan token tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Hal ini membuat mode gelap tetap bekerja secara otomatis dan memungkinkan Anda mengganti tampilan
tema tanpa menyentuh kode komponen.

### Permukaan status yang mudah dibaca {#readable-status-surfaces}

Alert standar dan lunak, chip lunak, serta label lunak berbagi satu kebijakan
kontras yang sama. Prism membandingkan nada warna semantik terhadap isian tembus
cahayanya yang dikompositkan di atas `background.paper`, lalu memilih nada dengan kontras
minimal 4.5:1 jika tersedia. Prism mempertahankan token warna dan menghasilkan kedua aturan
skema, sehingga prefiks variabel CSS kustom serta peralihan terang/gelap secara langsung tetap
berfungsi. Hal ini juga mencakup `Alert` dan `Chip` MUI yang digunakan langsung di bawah
`PrismProvider` atau `createPrismTheme`.

Palet kustom dapat menggunakan peran tonal MUI biasa maupun skala gelap
terbalik milik Prism. Ketika tidak ada nada yang diberikan yang terbaca dengan baik, atau suatu warna hanya
dapat diselesaikan oleh browser, Prism menggunakan `text.primary`. Label terbalik
menggunakan permukaan putih tema dan cadangan teks abu-abu. Warna yang diselesaikan
oleh browser, latar belakang induk kustom, dan penimpaan `sx` aplikasi tetap
memerlukan pemeriksaan kontras pada UI akhir; perhitungan mengasumsikan `background.paper`
yang buram berada di bawah isian tembus cahaya tersebut.

`color` pada sebuah alert menimpa tampilannya; `severity` tetap menentukan
makna dan ikonnya. Sebagai contoh, `<Alert severity="warning" color="error">`
menggunakan palet error dengan ikon peringatan. Gunakan teks selain warna
untuk menjelaskan status tersebut.

## Tipografi {#typography}

Prism mendefinisikan tiga keluarga font (`typography.fontFamily` di
`@omnitron-dev/prism/theme`) dan menetapkan nilai default `CreatePrismThemeOptions.fontSize`
ke **`16`** px (dibatasi pada rentang `12–20`):

- **`primary`** (teks isi & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (judul `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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
(`p: '16px'`) — agar ritme tata letak tetap konsisten dan mudah disesuaikan.

## Bentuk & bayangan {#shape--shadows}

Atur radius dasar melalui opsi `borderRadius` (berupa angka dalam px) —
`createPrismTheme({ borderRadius: 8 })`. Nilai ini muncul sebagai `theme.shape.borderRadius`
pada tema MUI yang dihasilkan. Bayangan menggunakan tuple `shadows` standar MUI dengan 25 langkah
yang dibuat oleh `createShadows(primaryColor?, opacityMultiplier?)` (ditambah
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
`syntaxHighlightStyles`, dan keyframe animasi (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Mode gelap {#dark-mode}

Prism mengompilasi kedua skema warna MUI. Sebuah komponen menggunakan variabel CSS untuk
warna dan `theme.applyStyles('dark', styles)` untuk aturan khusus skema;
komponen sebaiknya tidak memilih gaya yang dirender menggunakan `theme.palette.mode`.

`PrismProvider` mendukung tiga model kepemilikan eksplisit:

| Pemilik | Konfigurasi provider | Memperbarui preferensi |
| --- | --- | --- |
| Pengaturan aplikasi | Tanpa prop mode | `usePrismContext().setMode()` atau store pengaturan |
| Komponen induk | `mode` dan `onModeChange` | Induk memperbarui prop terkontrol |
| Preferensi situs web | `modeStorageKey` dan `defaultMode` opsional | `usePrismContext().setMode()`; MUI bawaan menyimpan dan menyinkronkannya |

Jangan gabungkan `mode` dengan `modeStorageKey`. Pilihan terkontrol tidak pernah menulis
ke store pengaturan Prism global. Preferensi berupa `light`, `dark`, atau `system`;
`theme.palette.mode` adalah palet yang telah diselesaikan. `toggleMode()` memilih palet hasil penyelesaian
yang berlawanan, sedangkan `setMode('system')` mengembalikan pelacakan sistem operasi.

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

`PrismProvider` menerima prop `appearance` untuk formulir di mana pengguna ingin
melihat perubahan warna, kontras, prasetel, atau ukuran font sebelum memilih **Save**. Simpan
draf di dalam formulir. Teruskan hanya field yang sedang dipratinjau, dan teruskan `mode`
secara terpisah saat mempratinjau mode terang atau gelap. **Cancel** menghapus draf dan
memulihkan tampilan yang tersimpan. Memuat ulang halaman juga akan membuang draf.

Untuk menyimpan preferensi jarak jauh, tunggu server menerima draf tersebut, lalu
terapkan nilai yang telah dikonfirmasi dengan `useSettingsStore.getState().updateSettings(values)`.
Jika penyimpanan gagal, pertahankan draf tetap tersedia untuk dicoba ulang. [Implementasi provider](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/prism/src/core/provider.tsx)

### Pencegahan kilatan tema yang salah (SSR) {#flash-of-wrong-theme-prevention-ssr}

Gunakan konfigurasi `PrismProvider` yang sama (`modeStorageKey` dan `defaultMode`)
di tata letak server dan pohon klien, lalu render `PrismThemeScript` sebelum
konten yang terlihat. Komponen ini menggunakan `InitColorSchemeScript` milik MUI dan selektor aktual
milik provider; jangan tambahkan bootstrap situs, listener penyimpanan, atau palet CSS yang terpisah.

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

Kedua palet tersedia di HTML statis. Skrip awal yang kecil memilih
preferensi tersimpan sebelum React dimuat. Default `system` yang eksplisit juga menghasilkan
cadangan media CSS untuk pembaca tanpa JavaScript atau akses penyimpanan. Preferensi
terang/gelap yang eksplisit dan mode paksa memiliki prioritas lebih tinggi. Skrip ini menerima
`nonce` CSP; jika dirender di luar provider, teruskan `attribute` yang sesuai.

Pada renderer pengumpul seperti Lumen, Prism juga menyediakan aturan kanvas berprioritas rendah
untuk selektor kelas atau atribut data standar. Dengan latar belakang
palet literal, browser dapat menggambar mode tersimpan sebelum CSS eksternal
tiba. Latar belakang yang dinyatakan sebagai variabel CSS tetap memerlukan definisinya.
Izinkan `nonce` yang sama di kebijakan skrip dan gaya. Gaya milik situs itu sendiri
tetap menjadi prioritas utama.

Untuk memverifikasi render pertama (first paint), pilih Dark pada sistem yang menggunakan Light, tunda CSS eksternal,
lalu muat ulang halaman. Periksa latar belakang dokumen sebelum modul klien pertama
dijalankan. Ulangi dengan preferensi yang dibalik dan dengan System dipilih.

Untuk palet aplikasi, teruskan `themeOverrides={({ mode }) => ({ palette: ... })}`.
Factory tersebut mengevaluasi callback itu untuk **kedua** mode konkret, tidak pernah `system`.
Jaga definisi tipografi dan komponen umum tetap independen dari mode callback
tersebut. Gaya komponen menggunakan `theme.vars` dan `theme.applyStyles()` sehingga markup awal
di server dan klien tetap stabil.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Prasetel {#presets}

Palet yang telah disetel sebelumnya untuk estetika umum. Pilih salah satu berdasarkan nama melalui
opsi `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Prasetel yang tersedia (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Setiap prasetel menyediakan pasangan palet terang dan gelap. Identitas visualnya
tidak menggantikan mode yang dipilih. Pilih prasetel, lalu lapisi
`primaryColor`, `borderRadius`, dan `density` di atasnya.

## Kepadatan {#density}

Tiga tingkat kepadatan menyesuaikan spasi + tipografi + ukuran kontrol:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabel, daftar, formulir, dan dialog merespons secara otomatis. Berguna untuk
tampilan admin yang padat informasi.

## Mixin {#mixins}

Helper gaya yang dapat digunakan kembali (sebagian besar berupa fungsi yang mengembalikan `CSSObject` untuk Anda
sebarkan ke dalam `sx`):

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
| `bgGradient({ direction, colors, ... })` | Latar belakang gradien linier |
| `bgBlur({ blur, color })` | Blur latar belakang (backdrop) |
| `borderGradient({ color, borderWidth, borderRadius })` | Border gradien |
| `maxLine({ lines, lineHeight })` | Pemotongan multi-baris dengan elipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Bilah gulir bertema bawaan; muncul saat hover/fokus pada pointer presisi |
| `hideScrollX` / `hideScrollY` | Kontainer dengan bilah gulir tersembunyi (objek) |

(Helper bilah gulir/elipsis mandiri juga diekspor berdasarkan nama:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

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
tombol bertipe contained, tanpa huruf kapital semua").

## Ekspor variabel CSS {#css-variables-export}

Untuk komponen dan CSS di sekitar provider Prism, gunakan variabel yang dihasilkan oleh
MUI, seperti `var(--prism-palette-primary-main)`. Variabel tersebut mengikuti skema warna aktif
dan prefiks yang dikonfigurasi tanpa generator tema lain.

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

Hasilnya berupa objek, bukan string stylesheet. Di browser, API ini juga
memasang proyeksi tersebut ke dalam dokumen. API ini tidak menyediakan skema SSR berpasangan
atau menggantikan `PrismThemeScript`; jangan jalankan sebagai pemilik mode kedua di samping
provider.

## Anti-pola {#anti-patterns}

- **Kode hex hard-coded di dalam komponen.** Gunakan
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` agar mode gelap
  + pergantian tema berfungsi.
- **`px` di mana-mana.** Gunakan satuan spasi; gunakan `rem` relatif untuk
  tipografi.
- **Banyak `<ThemeProvider>` di dalam pohon komponen.** Mengakibatkan
  pewarisan yang membingungkan dan aturan `CssBaseline` yang duplikat.
- **`styled()` per komponen untuk warna sekali pakai.** Utamakan `sx`
  untuk penggunaan sekali pakai; `styled()` untuk pola yang berulang.
- **Pemilik mode yang saling bersaing.** Pilih store pengaturan, induk terkontrol,
  atau persistensi situs web bawaan; jangan tambahkan listener penyimpanan/media per situs.
- **Selektor saudara `:not(:first-of-type)` / `:nth-of-type`
  di dalam `styleOverrides`.** MUI v9 meninggalkan pola of-type lama
  dan beralih ke kelas posisi eksplisit
  (`firstButton` / `middleButton` / `lastButton` pada
  `ToggleButtonGroup`, serta tag serupa pada komponen berkelompok
  lainnya). Bentuk of-type diam-diam meleset begitu
  konsumen menambahkan elemen pembungkus atau fragment; posisi anak
  (`:first-child` / `:last-child` / `:nth-child`) adalah pengganti umum
  ketika tidak ada kelas posisi.
- **Pembungkus `forwardRef` dalam kode komponen.** React 19
  meneruskan `ref` melalui props secara otomatis — deklarasikan
  `ref?: Ref<HTMLElement>` pada antarmuka props dan gunakan
  langsung. Tanpa `forwardRef`, tanpa tindak lanjut `displayName`.

## Identitas Omnitron bersama — `@omnitron-dev/prism/identity` {#omnitron-identity}

Baik Omnitron Console maupun situs dokumentasi ini berbagi token palet,
penimpaan tema MUI, dan tanda merek vektor melalui `@omnitron-dev/prism/identity`:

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

| Ekspor | Kegunaan |
| --- | --- |
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` yang mengembalikan penimpaan MUI terang/gelap berpasangan dan variabel CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token warna, font, dan radius mentah serta peta variabel CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Tanda SVG aksesibel yang mendukung `state: 'idle' \| 'loading' \| 'success' \| 'error'` (menjeda animasi di luar layar atau saat `prefers-reduced-motion`) serta lockup merek berpasangan |
| `OmnitronSplash` | Layar splash pemuatan permukaan penuh yang dibangun di sekitar `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometri jalur SVG mentah dan markup SVG statis untuk favicon atau shell SSR |

## Primitif UI terkurasi — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` adalah titik masuk MUI v9 yang ringan dari Prism (116
ekspor) untuk konsumen yang menginginkan primitif bertema tanpa menarik bundel
komponen yang berat: titik masuk ini mengekspor `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, permukaan/input inti MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
serta input tanggal/waktu yang terlokalisasi (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Keluarga ikon aplikasi {#application-icon-families}

`PrismIconProvider` dari `@omnitron-dev/prism/icons` menyediakan set ikon semantik
ke tata letak, editor, grafik, dan slot MUI, termasuk portal (`@omnitron-dev/prism/icons`
juga mengekspor `createPrismIcon`, `DuotoneIcon`, serta 45+ ikon semantik bernama seperti
`AddIcon`, `SearchIcon`, dan `PanelCollapseIcon`). Prop `icons`-nya
menerima `PrismIconSet` parsial; slot yang hilang akan mempertahankan ikon induk atau bawaan.
Gunakan `Record<PrismIconName, PrismIconComponent>` untuk cakupan waktu kompilasi dari setiap
slot, dan `prismIconNames` untuk menyebutkannya satu per satu. Komponen yang disediakan menerima
`SvgIconProps`, meneruskan ref SVG, dan mempertahankan semantik aksesibilitas MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikasi menyediakan dan melisensikan karya seninya sendiri. Provider tidak mengambil
ikon atau mengganti DOM yang dirender. Slot MUI tingkat komponen dan prop ikon eksplisit
diutamakan; provider bersarang mewarisi set bagian luar.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang diberi tema melalui token ini
- [Tata letak](./layouts.md) — `<DashboardLayout>` membaca kepadatan
- [Katalog hook](./hooks-catalog.md) — `useSettingsStore`, hook yang sadar tema
- [Dokumentasi penemaan MUI v9](https://mui.com/material-ui/customization/theming/) — fondasi yang mendasarinya
