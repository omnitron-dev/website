---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi keyboard, dan komposisi yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Aksesibilitas {#accessibility}

Subpath aksesibilitas Prism mengekspor utilitas **simulasi penglihatan**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, dan
`VISION_MODE_OPTIONS`. Helper ARIA umum, skip-link, fokus, dan keyboard
tersedia di `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, dan
`useOverlayFocusReturn`). Aksesibilitas komponen juga bergantung pada label,
semantik, dan perilaku fokus yang disediakan oleh aplikasi.

## Simulasikan persepsi warna {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Mode yang tersedia adalah `normal`, `protanopia`, `deuteranopia`, `tritanopia`, dan
`achromatopsia`. Hook ini juga mengekspos `toggle`, `reset`, dan `isFiltered`.
Provider memasang filter SVG dan menerapkan mode yang dipilih secara global.
Gunakan pada permukaan pengembangan atau pratinjau dengan kontrol reset yang terlihat.

| Opsi provider | Makna |
| --- | --- |
| `defaultMode` | Mode awal ketika belum ada preferensi tersimpan yang berlaku |
| `storageKey` | Kunci persistensi; default-nya adalah `prism-vision-mode` |
| `disablePersistence` | Memulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya adalah `data-vision` |

Simulasi membantu menemukan pembedaan yang bergantung pada warna. Simulasi tidak mengukur
kontras, menetapkan kesesuaian standar, ataupun menggantikan pengujian keyboard dan teknologi
asistif.

## Susun layar yang aksesibel {#compose-accessible-screens}

| Permukaan | Tanggung jawab aplikasi |
| --- | --- |
| Aksi hanya ikon | Berikan nama aksesibel yang jelas seperti `aria-label`; gunakan [`iconFocusRingProps`](./theme.md#mixins) untuk cincin fokus ikon melingkar yang ringkas |
| Input | Hubungkan label dan deskripsi; kaitkan error validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku Escape, dan pemulihan fokus; `Drawer` sementara secara otomatis menghubungkan `aria-labelledby` dari `title` yang terlihat, mendukung `closeLabel` yang terlokalisasi, menerapkan tombol tutup berukuran `44 × 44` px, dan menerima array `fallbackFocusRef` terurut melalui `useOverlayFocusReturn` (memeriksa `visualViewport`, kontainer scroll yang terpotong, dan tumpang tindih sticky) |
| Tabel & perbandingan | Pertahankan heading; ekspos status pengurutan, lokalisasi kotak centang `AdminDataTable` dengan `selectionLabels`, teruskan `viewportRef` ketika drawer detail baris membutuhkan fallback fokus persisten di seluruh refresh/kondisi kosong, sediakan kunci baris yang stabil (`rowKey` atau `row.id`) agar `AdminDataTable` mempertahankan fokus keyboard dan suntingan sel yang belum disimpan di seluruh pembaruan `refreshing` di latar belakang, ekspansi/pengurutan baris (baris saudara datar `detail:`), kontrol header yang dinonaktifkan, aksi massal yang menghilang, dan transisi paginasi (termasuk halaman yang menjadi kosong), andalkan penyingkapan horizontal otomatis untuk kontrol `:focus-visible` yang terpotong dan `scrollMarginBlock` yang membungkus aksi massal pada ukuran teks 200%, serta gunakan [`ComparisonScale`](./components.md#table) untuk perbandingan numerik dengan rentang bersama |
| Target interaktif & kontrol yang dinonaktifkan | Tautan breadcrumb menerapkan target `24 × 24` px; `Tabs` yang dapat di-scroll menggunakan outline fokus ke dalam (`outlineOffset: -4`) dan membatalkan pemulihan fokus penutupan yang tertunda jika fokus berpindah ke tempat lain; `ConfirmDialog` memindahkan fokus ke `[role="dialog"]` ketika `busy` atau `disabled` menonaktifkan tombol aksi yang sedang terfokus sehingga `Escape` tetap berada di dalam dialog; `FilterToolbar` mengekspos `aria-pressed` pada chip boolean dan batas `<fieldset>`/`<legend>` pada rentang numerik; `DurationPicker` membungkus label satuan terjemahan yang panjang pada zoom tinggi dan melaporkan draf yang tidak valid melalui `onValidityChange` dan `role="alert"`; `CountrySelect` mengumumkan setiap negara satu kali sambil menjaga bendera dekoratif tetap di luar pohon aksesibilitas dan `FlagIcon` mandiri mempertahankan `role="img"` + `aria-label` pada fallback error gambar; aksi toolbar `Editor` yang tidak tersedia benar-benar dinonaktifkan dan dilewati dalam urutan Tab; atur `interactive={false}` pada label [`MapMarker`](./maps.md#mapmarker) dekoratif untuk menerapkan `inert` |
| Hasil asinkron | Sediakan status memuat, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan (`autoScroll` pada `FormAlert` beralih ke `'instant'` dan `Drawer` sementara menggunakan `transitionDuration={0}` di bawah `prefers-reduced-motion: reduce`) |

Mulailah dari semantik kontrol yang mendasarinya. Hindari mengganti
tombol dengan `div` yang dapat diklik. Renderer dan slot kustom dapat menghapus
semantik yang disediakan komponen bawaan, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer ketika `open` menjadi `false`. Animasi
keluarnya mungkin selesai di DOM, tetapi klik berikutnya pada kontrol di sekitarnya
langsung berfungsi. Overlay yang terbuka mempertahankan perilaku click-away MUI, navigasi
keyboard, dan pemulihan fokus. Menutup menu di dalam dialog tetap membiarkan
dialog induk bersifat modal.

Pertahankan trigger tetap terpasang dan beri nama aksesibel. Gunakan perilaku asli
Escape dan pemulihan fokus; menonaktifkannya untuk mengompensasi animasi dapat
membuat pengguna keyboard terjebak. `Select`, `TextField` (dengan `select`),
`Field.Select`, pemilih satuan `DurationPicker`, dan menu paginasi tabel milik Prism
juga mereset fokus menu roving ke opsi terpilih saat Escape + buka ulang yang cepat
tanpa me-remount field. Di `AdminDataTable`, setiap menu rows-per-page berportal yang terbuka
langsung ditutup jika pembacaan data menyela prosesnya. Ketika interaksi membutuhkan penghapusan
visual secara langsung, `Menu` MUI yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publiknya yang biasa.

Uji klik pertama setelah pemilihan, pembukaan ulang seketika, Escape yang diikuti
dengan Tab, serta menu di dalam dialog. Pengujian yang mencoba ulang klik yang terblokir hingga
animasi selesai dapat menyembunyikan klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasi layar yang representatif hanya dengan Tab, Shift+Tab, Enter, Space,
dan Escape. Periksa fokus yang terlihat di kedua tema, lalu uji zoom dan viewport
sempit. Jalankan suite `pnpm -F @omnitron-dev/prism test:a11y` milik repositori
untuk aplikasi pengujiannya dan tambahkan pemeriksaan untuk layar Anda sendiri.
Baca [Pengujian React](../../testing/react.md) untuk contoh tingkat komponen.
