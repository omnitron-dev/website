---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi papan ketik, dan komposisi yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Aksesibilitas {#accessibility}

Subpath aksesibilitas Prism mengekspor alat **simulasi penglihatan**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, dan
`VISION_MODE_OPTIONS`. Helper umum untuk ARIA, skip-link, fokus, dan papan ketik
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
`achromatopsia`. Hook ini juga mengekspos `toggle`, `reset`, dan `isFiltered`.
Provider memasang filter SVG dan menerapkan mode yang dipilih secara global.
Gunakan pada permukaan pengembangan atau pratinjau dengan kontrol reset yang terlihat.

| Opsi provider | Arti |
| --- | --- |
| `defaultMode` | Mode awal ketika tidak ada preferensi tersimpan yang diprioritaskan |
| `storageKey` | Kunci persistensi; default-nya adalah `prism-vision-mode` |
| `disablePersistence` | Memulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya adalah `data-vision` |

Simulasi membantu menemukan perbedaan yang bergantung pada warna. Simulasi ini tidak mengukur
kontras, menetapkan kesesuaian, atau menggantikan pengujian papan ketik dan teknologi
asistif.

## Susun layar yang aksesibel {#compose-accessible-screens}

| Permukaan | Tanggung jawab aplikasi |
| --- | --- |
| Aksi khusus ikon | Sediakan nama yang dapat diakses secara jelas seperti `aria-label`; gunakan [`iconFocusRingProps`](./theme.md#mixins) untuk cincin fokus ikon melingkar yang ringkas |
| Input | Hubungkan label dan deskripsi; kaitkan error validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku Escape, dan pemulihan fokus; `Drawer` sementara otomatis menghubungkan `aria-labelledby` dari `title` yang terlihat, mendukung `closeLabel` yang dilokalkan, menerapkan tombol tutup berukuran `44 × 44` px, dan menerima array `fallbackFocusRef` berurutan melalui `useOverlayFocusReturn` (memeriksa `visualViewport`, kontainer gulir yang memotong tampilan, dan tumpang tindih sticky) |
| Tabel & perbandingan | Pertahankan heading; ekspos status pengurutan, lokalkan kotak centang `AdminDataTable` dengan `selectionLabels`, teruskan `viewportRef` saat drawer detail baris memerlukan fallback fokus persisten di seluruh penyegaran atau status kosong, berikan kunci baris yang stabil (`rowKey` atau `row.id`) agar `AdminDataTable` mempertahankan fokus papan ketik selama pembaruan `refreshing` di latar belakang (termasuk di dalam baris detail ber-key yang diperluas) dan transisi paginasi (termasuk halaman yang menjadi kosong), andalkan penampakan horizontal otomatis untuk kontrol `:focus-visible` yang terpotong serta pembungkusan aksi massal pada ukuran teks 200%, dan gunakan [`ComparisonScale`](./components.md#table) untuk perbandingan numerik rentang bersama |
| Target interaktif & kontrol nonaktif | Tautan breadcrumb menerapkan target `24 × 24` px; `Tabs` yang dapat digulir menggunakan garis luar fokus ke dalam (`outlineOffset: -4`) dan membatalkan pemulihan fokus penutupan yang tertunda jika fokus berpindah ke tempat lain; `ConfirmDialog` memindahkan fokus ke `[role="dialog"]` saat `busy` atau `disabled` menonaktifkan tombol aksi yang sedang terfokus agar `Escape` tetap berada di dalam dialog; `FilterToolbar` mengekspos `aria-pressed` pada chip boolean serta batas `<fieldset>`/`<legend>` pada rentang numerik; `DurationPicker` melaporkan draf yang tidak valid melalui `onValidityChange` dan `role="alert"`; aksi toolbar `Editor` yang tidak tersedia benar-benar dinonaktifkan dan dilewati dalam urutan Tab; atur `interactive={false}` pada label [`MapMarker`](./maps.md#mapmarker) dekoratif untuk menerapkan `inert` |
| Hasil asinkron | Sediakan status memuat, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan (`autoScroll` pada `FormAlert` beralih ke `'instant'` dan `Drawer` sementara menggunakan `transitionDuration={0}` di bawah `prefers-reduced-motion: reduce`) |

Mulailah dari semantik kontrol yang mendasarinya. Hindari mengganti
tombol dengan `div` yang dapat diklik. Renderer dan slot kustom dapat menghapus
semantik yang disediakan komponen bawaan, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer saat `open` menjadi `false`. Animasi keluarnya
mungkin masih berjalan hingga selesai di DOM, tetapi klik berikutnya pada kontrol di sebelahnya
langsung berfungsi. Overlay yang terbuka tetap mempertahankan perilaku click-away MUI, navigasi
papan ketik, dan pemulihan fokus. Menutup menu di dalam dialog membiarkan
dialog induk tetap bersifat modal.

Pertahankan pemicu tetap terpasang dan beri nama yang dapat diakses. Gunakan perilaku
Escape dan pemulihan fokus bawaan; menonaktifkannya untuk mengompensasi
animasi dapat membuat pengguna papan ketik terjebak. `Select`, `TextField` (dengan
`select`), `Field.Select`, pemilih unit `DurationPicker`, dan menu paginasi tabel milik Prism
juga mengatur ulang fokus menu roving ke opsi yang dipilih saat Escape +
buka ulang cepat tanpa memasang ulang field. Di `AdminDataTable`, setiap menu baris-per-halaman
yang terbuka melalui portal langsung ditutup
jika pembacaan menginterupsinya. Apabila suatu interaksi memerlukan penghapusan visual
segera, `Menu` MUI yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publiknya yang biasa.

Uji klik pertama setelah pemilihan, pembukaan ulang segera, Escape yang diikuti
dengan Tab, serta menu di dalam dialog. Pengujian yang mencoba ulang klik yang terblokir hingga
animasi selesai dapat menyembunyikan klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasi layar yang representatif hanya menggunakan Tab, Shift+Tab, Enter, Space,
dan Escape. Periksa fokus yang terlihat di kedua tema, lalu uji pembesaran dan viewport
yang sempit. Jalankan suite `pnpm -F @omnitron-dev/prism test:a11y` milik repositori
untuk aplikasi pengujiannya dan tambahkan pemeriksaan untuk layar Anda sendiri.
Baca [Pengujian React](../../testing/react.md) untuk contoh tingkat komponen.
