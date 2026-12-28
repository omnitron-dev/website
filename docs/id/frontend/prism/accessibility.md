---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi keyboard, dan komposisi yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Aksesibilitas {#accessibility}

Subpath aksesibilitas Prism mengekspor alat **simulasi penglihatan**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, dan
`VISION_MODE_OPTIONS`. Helper umum untuk ARIA, skip-link, fokus, dan keyboard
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

Mode yang tersedia meliputi `normal`, `protanopia`, `deuteranopia`, `tritanopia`, dan
`achromatopsia`. Hook tersebut juga mengekspos `toggle`, `reset`, dan `isFiltered`.
Provider memasang filter SVG dan menerapkan mode yang dipilih secara global.
Gunakan pada tampilan pengembangan atau pratinjau dengan kontrol reset yang terlihat.

| Opsi provider | Arti |
| --- | --- |
| `defaultMode` | Mode awal ketika tidak ada preferensi tersimpan yang lebih diprioritaskan |
| `storageKey` | Kunci persistensi; default-nya adalah `prism-vision-mode` |
| `disablePersistence` | Dimulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya adalah `data-vision` |

Simulasi membantu menemukan perbedaan yang bergantung pada warna. Simulasi tidak mengukur
kontras, menetapkan kesesuaian standar, ataupun menggantikan pengujian keyboard dan
teknologi bantu.

## Susun layar yang aksesibel {#compose-accessible-screens}

| Area antarmuka | Tanggung jawab aplikasi |
| --- | --- |
| Aksi khusus ikon | Berikan nama aksesibel yang jelas seperti `aria-label` |
| Input | Hubungkan label dan deskripsi; kaitkan error validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku Escape, dan pemulihan fokus |
| Tabel | Pertahankan heading; ekspos status pengurutan dan beri label pada aksi baris |
| Hasil asinkron | Sediakan status loading, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan (*reduced-motion*) |

Mulailah dengan semantik kontrol dasarnya. Hindari mengganti tombol
dengan `div` yang dapat diklik. Renderer dan slot kustom dapat menghilangkan
semantik yang disediakan komponen default, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer saat `open` menjadi `false`. Animasi keluarnya
mungkin masih berjalan hingga selesai di DOM, tetapi klik berikutnya pada kontrol di sebelahnya
langsung berfungsi. Overlay yang terbuka mempertahankan perilaku click-away, navigasi
keyboard, dan pemulihan fokus dari MUI. Menutup menu di dalam dialog tetap membiarkan
dialog induk bersifat modal.

Pertahankan pemicu tetap terpasang (*mounted*) dan berikan nama yang aksesibel. Gunakan perilaku
bawaan Escape dan pemulihan fokus; menonaktifkannya untuk mengkompensasi
animasi dapat membuat pengguna keyboard terjebak. Jika suatu interaksi memerlukan penghapusan
visual secara langsung, MUI `Menu` yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publik standarnya.

Uji klik pertama setelah pemilihan, pembukaan ulang secara langsung, Escape yang diikuti
oleh Tab, serta menu di dalam dialog. Pengujian yang mengulang klik yang terblokir hingga
animasi selesai dapat menyembunyikan klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasi layar yang representatif hanya dengan menggunakan Tab, Shift+Tab, Enter, Space,
dan Escape. Periksa fokus yang terlihat di kedua tema, lalu uji zoom dan viewport yang
sempit. Jalankan rangkaian `pnpm -F @omnitron-dev/prism test:a11y` milik repositori
untuk aplikasi pengujiannya dan tambahkan pemeriksaan untuk layar Anda sendiri.
Baca [Pengujian React](../../testing/react.md) untuk contoh di tingkat komponen.
