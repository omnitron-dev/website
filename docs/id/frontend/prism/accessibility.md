---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi keyboard, dan penyusunan antarmuka yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Aksesibilitas {#accessibility}

Subjalur aksesibilitas Prism mengekspor alat **simulasi penglihatan**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, dan
`VISION_MODE_OPTIONS`. Helper umum untuk ARIA, skip-link, fokus, dan keyboard
berada di `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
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
`achromatopsia`. Hook tersebut juga mengekspos `toggle`, `reset`, dan `isFiltered`.
Provider memasang filter SVG dan menerapkan mode yang dipilih secara global.
Gunakan di permukaan pengembangan atau pratinjau bersama kontrol reset yang terlihat.

| Opsi provider | Arti |
| --- | --- |
| `defaultMode` | Mode awal ketika tidak ada preferensi tersimpan yang didahulukan |
| `storageKey` | Kunci persistensi; default-nya adalah `prism-vision-mode` |
| `disablePersistence` | Memulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya adalah `data-vision` |

Simulasi membantu menemukan perbedaan yang bergantung pada warna. Fitur ini tidak mengukur
kontras, menetapkan kepatuhan standar, atau menggantikan pengujian keyboard dan
teknologi bantu.

## Menyusun layar yang aksesibel {#compose-accessible-screens}

| Permukaan | Tanggung jawab aplikasi |
| --- | --- |
| Aksi khusus ikon | Berikan nama aksesibel yang jelas seperti `aria-label`; gunakan [`iconFocusRingProps`](./theme.md#mixins) untuk ring fokus ikon melingkar yang ringkas |
| Input | Hubungkan label dan deskripsi; kaitkan error validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku Escape, dan pemulihan fokus |
| Tabel & perbandingan | Pertahankan heading; ekspos status pengurutan, lokalkan kotak centang `AdminDataTable` dengan `selectionLabels`, dan gunakan [`ComparisonScale`](./components.md#table) untuk perbandingan numerik dalam rentang bersama |
| Target interaktif & kontrol nonaktif | Tautan breadcrumb menerapkan target berukuran `24 × 24` px; aksi toolbar `Editor` yang tidak tersedia benar-benar dinonaktifkan dan dilewati dalam urutan Tab; atur `interactive={false}` pada label [`MapMarker`](./maps.md#mapmarker) dekoratif untuk menerapkan `inert` |
| Hasil asinkron | Sediakan state memuat, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan |

Mulailah dari semantik kontrol yang mendasarinya. Hindari mengganti
tombol dengan `div` yang dapat diklik. Perender kustom dan slot dapat menghilangkan
semantik yang disediakan oleh komponen bawaan, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer saat `open` menjadi `false`. Animasi keluarnya
mungkin masih berjalan hingga selesai di DOM, tetapi klik berikutnya pada kontrol di sekitarnya
langsung berfungsi. Overlay yang terbuka tetap mempertahankan perilaku click-away MUI, navigasi
keyboard, dan pemulihan fokus. Menutup menu di dalam dialog tetap membiarkan
dialog induk bersifat modal.

Pertahankan pemicu tetap terpasang dan beri nama yang aksesibel. Gunakan perilaku
Escape dan pemulihan fokus bawaan; menonaktifkannya untuk mengakali
animasi dapat membuat pengguna keyboard terjebak. Jika suatu interaksi memerlukan penghapusan
visual secara langsung, `Menu` MUI yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publik standarnya.

Ujilah klik pertama setelah pemilihan, pembukaan ulang secara langsung, Escape yang diikuti
oleh Tab, dan menu di dalam dialog. Pengujian yang mencoba ulang klik yang terblokir hingga
animasi selesai dapat menyembunyikan klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasi layar yang representatif hanya dengan menggunakan Tab, Shift+Tab, Enter, Space,
dan Escape. Periksa fokus yang terlihat di kedua tema, lalu uji zoom dan viewport
yang sempit. Jalankan suite `pnpm -F @omnitron-dev/prism test:a11y` milik repositori
untuk aplikasi pengujiannya dan tambahkan pemeriksaan untuk layar Anda sendiri.
Baca [Pengujian React](../../testing/react.md) untuk contoh tingkat komponen.
