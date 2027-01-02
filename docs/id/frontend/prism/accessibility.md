---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi keyboard, dan komposisi yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Aksesibilitas {#accessibility}

Subpath aksesibilitas Prism mengekspor alat **simulasi penglihatan**:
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
`achromatopsia`. Hook ini juga menyediakan `toggle`, `reset`, dan `isFiltered`.
Provider memasang filter SVG dan menerapkan mode yang dipilih secara global.
Gunakan di lingkungan pengembangan atau pratinjau dengan kontrol reset yang terlihat.

| Opsi provider | Arti |
| --- | --- |
| `defaultMode` | Mode awal saat tidak ada preferensi tersimpan yang didahulukan |
| `storageKey` | Kunci persistensi; default-nya `prism-vision-mode` |
| `disablePersistence` | Memulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya `data-vision` |

Simulasi membantu menemukan perbedaan yang bergantung pada warna. Alat ini tidak mengukur
kontras, memastikan kepatuhan standar, ataupun menggantikan pengujian keyboard dan
teknologi bantu.

## Menyusun layar yang aksesibel {#compose-accessible-screens}

| Permukaan | Tanggung jawab aplikasi |
| --- | --- |
| Aksi khusus ikon | Berikan nama yang aksesibel dan jelas seperti `aria-label`; gunakan [`iconFocusRingProps`](./theme.md#mixins) untuk cincin fokus ikon melingkar yang ringkas |
| Input | Kaitkan label dan deskripsi; hubungkan pesan kesalahan validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku tombol Escape, dan pemulihan fokus |
| Tabel & perbandingan | Pertahankan heading; ekspos status pengurutan, lokalkan kotak centang `AdminDataTable` dengan `selectionLabels`, sediakan kunci baris yang stabil (`rowKey` atau `row.id`) agar `AdminDataTable` dapat menyimpan dan memulihkan fokus keyboard selama pembaruan `refreshing` di latar belakang, dan gunakan [`ComparisonScale`](./components.md#table) untuk perbandingan numerik dalam rentang bersama |
| Target interaktif & kontrol nonaktif | Tautan breadcrumb menerapkan ukuran target `24 × 24` px; aksi bilah alat `Editor` yang tidak tersedia benar-benar dinonaktifkan dan dilewati dalam urutan Tab; atur `interactive={false}` pada label [`MapMarker`](./maps.md#mapmarker) dekoratif untuk menerapkan `inert` |
| Hasil asinkron | Sediakan status memuat, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan (reduced-motion) |

Mulailah dengan semantik kontrol dasarnya. Hindari mengganti tombol
dengan `div` yang dapat diklik. Renderer kustom dan slot dapat menghilangkan
semantik yang disediakan oleh komponen bawaan, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer saat `open` menjadi `false`. Animasi keluarnya
mungkin masih berjalan hingga selesai di DOM, tetapi klik berikutnya pada kontrol di sebelahnya
langsung berfungsi. Overlay yang terbuka mempertahankan perilaku click-away, navigasi
keyboard, dan pemulihan fokus dari MUI. Menutup menu di dalam dialog tetap
mempertahankan sifat modal pada dialog induknya.

Biarkan pemicunya tetap terpasang (mounted) dan beri nama yang aksesibel. Gunakan perilaku
bawaan untuk Escape dan pemulihan fokus; menonaktifkannya untuk mengimbangi
animasi dapat membuat pengguna keyboard terjebak. `Select`, `TextField` (dengan
`select`), `Field.Select`, dan menu paginasi tabel milik Prism juga mengatur ulang fokus menu
bergerak (roving focus) ke opsi yang dipilih saat Escape + buka ulang secara cepat tanpa
memasang ulang field. Jika suatu interaksi memerlukan penghilangan visual secara
langsung, MUI `Menu` yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publik standarnya.

Uji klik pertama setelah pemilihan, pembukaan ulang secara langsung, Escape diikuti
Tab, serta menu di dalam dialog. Pengujian yang mencoba ulang klik yang terblokir hingga
animasi selesai dapat menyembunyikan bug klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasikan layar yang representatif hanya dengan menggunakan Tab, Shift+Tab, Enter, Space,
dan Escape. Periksa indikator fokus yang terlihat pada kedua tema, lalu uji pembesaran (zoom) dan
viewport yang sempit. Jalankan rangkaian pengujian `pnpm -F @omnitron-dev/prism test:a11y`
milik repositori untuk aplikasi ujinya dan tambahkan pemeriksaan untuk layar Anda sendiri.
Baca [Pengujian React](../../testing/react.md) untuk contoh di tingkat komponen.
