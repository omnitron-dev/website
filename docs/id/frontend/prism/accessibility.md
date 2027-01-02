---
id: "id/frontend/prism/accessibility"
slug: "/id/docs/frontend/prism/accessibility"
title: "Aksesibilitas"
description: "Simulasi penglihatan, interaksi keyboard, dan komposisi yang aksesibel dengan Prism."
locale: "id"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Aksesibilitas {#accessibility}

Subjalur aksesibilitas Prism mengekspor alat **simulasi penglihatan**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, dan
`VISION_MODE_OPTIONS`. Pembantu umum untuk ARIA, skip-link, fokus, dan keyboard
berada di `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, dan
`useOverlayFocusReturn`). Aksesibilitas komponen juga bergantung pada label,
semantik, dan perilaku fokus yang disediakan oleh aplikasi.

## Simulasi persepsi warna {#simulate-colour-perception}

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
Gunakan di permukaan pengembangan atau pratinjau dengan kontrol reset yang terlihat.

| Opsi provider | Arti |
| --- | --- |
| `defaultMode` | Mode awal ketika tidak ada preferensi tersimpan yang diprioritaskan |
| `storageKey` | Kunci persistensi; default-nya adalah `prism-vision-mode` |
| `disablePersistence` | Dimulai tanpa membaca atau menulis preferensi yang tersimpan |
| `attributeName` | Atribut yang digunakan untuk filter; default-nya adalah `data-vision` |

Simulasi membantu menemukan pembedaan yang bergantung pada warna. Ini tidak mengukur
kontras, menetapkan kesesuaian standar, maupun menggantikan pengujian keyboard dan
teknologi bantu.

## Menyusun layar yang aksesibel {#compose-accessible-screens}

| Permukaan | Tanggung jawab aplikasi |
| --- | --- |
| Aksi khusus ikon | Berikan nama aksesibel yang jelas seperti `aria-label`; gunakan [`iconFocusRingProps`](./theme.md#mixins) untuk cincin fokus ikon melingkar yang ringkas |
| Input | Hubungkan label dan deskripsi; sambungkan pesan kesalahan validasi ke field terkait |
| Dialog dan drawer | Verifikasi fokus awal, perilaku Escape, dan pemulihan fokus |
| Tabel & perbandingan | Pertahankan heading; ekspos status pengurutan, lokalkan kotak centang `AdminDataTable` dengan `selectionLabels`, berikan kunci baris yang stabil (`rowKey` atau `row.id`) agar `AdminDataTable` dapat memarkir dan memulihkan fokus keyboard di seluruh pembaruan `refreshing` di latar belakang (termasuk di dalam baris detail berkunci yang diperluas) dan di seluruh transisi paginasi keyboard (termasuk halaman yang menjadi kosong), serta gunakan [`ComparisonScale`](./components.md#table) untuk perbandingan numerik dalam rentang bersama |
| Target interaktif & kontrol nonaktif | Tautan breadcrumb menerapkan target `24 × 24` px; `Tabs` yang dapat digulir menggunakan garis luar fokus inset (`outlineOffset: -4`) agar cincin fokus tidak terpotong di kedua tepi scroller; `ConfirmDialog` memindahkan fokus ke `[role="dialog"]` saat status sibuk menonaktifkan tombol aksi sehingga `Escape` tetap berada di dalam dialog; aksi toolbar `Editor` yang tidak tersedia benar-benar dinonaktifkan dan dilewati dalam urutan Tab; atur `interactive={false}` pada label [`MapMarker`](./maps.md#mapmarker) dekoratif untuk menerapkan `inert` |
| Hasil asinkron | Sediakan status memuat, kosong, dan gagal; umumkan perubahan yang bermakna |
| Warna status | Sertakan teks atau bentuk ikon selain warna |
| Gerakan | Hormati preferensi pengurangan gerakan (reduced-motion) |

Mulailah dengan semantik kontrol dasarnya. Hindari mengganti tombol
dengan `div` yang dapat diklik. Renderer dan slot kustom dapat menghilangkan
semantik yang disediakan oleh komponen bawaan, jadi ujilah komposisi akhirnya.

## Menu dan popover {#menus-and-popovers}

Di bawah `createPrismTheme` atau `PrismProvider`, menu, dropdown Select, dan
popover melepaskan input pointer saat `open` menjadi `false`. Animasi keluarnya
mungkin masih berjalan hingga selesai di DOM, tetapi klik berikutnya pada kontrol
di sekitarnya langsung berfungsi. Overlay yang terbuka tetap mempertahankan perilaku
click-away, navigasi keyboard, dan pemulihan fokus dari MUI. Menutup menu di dalam
dialog tetap mempertahankan dialog induk sebagai modal.

Pertahankan pemicu tetap terpasang (mounted) dan beri nama yang aksesibel. Gunakan
perilaku Escape dan pemulihan fokus bawaan; menonaktifkannya demi mengompensasi
animasi dapat membuat pengguna keyboard terjebak. `Select`, `TextField` (dengan
`select`), `Field.Select`, dan menu paginasi tabel milik Prism juga mereset fokus
menu berpindah (roving focus) ke opsi yang dipilih saat Escape ditekan lalu dibuka
kembali dengan cepat tanpa memasang ulang field. Di `AdminDataTable`, menu
rows-per-page berportal yang terbuka akan langsung ditutup jika pembacaan data
menginterupsinya. Jika suatu interaksi memerlukan penghapusan visual seketika,
`Menu` MUI yang diekspor dari `@omnitron-dev/prism/ui` menerima
`transitionDuration={{ exit: 0 }}` melalui API publiknya yang biasa.

Uji klik pertama setelah pemilihan, pembukaan kembali seketika, Escape diikuti
dengan Tab, serta menu di dalam dialog. Pengujian yang mencoba ulang klik yang
terblokir hingga animasi selesai dapat menyembunyikan bug klik pertama yang hilang.

## Siklus verifikasi {#verification-loop}

Navigasi layar yang representatif hanya dengan menggunakan Tab, Shift+Tab, Enter,
Space, dan Escape. Periksa fokus yang terlihat di kedua tema, lalu uji zoom dan
viewport sempit. Jalankan rangkaian `pnpm -F @omnitron-dev/prism test:a11y` milik
repositori untuk aplikasi pengujiannya dan tambahkan pemeriksaan untuk layar Anda
sendiri. Baca [Pengujian React](../../testing/react.md) untuk contoh tingkat komponen.
