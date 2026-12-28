---
id: "id/frontend/prism/state"
slug: "/id/docs/frontend/prism/state"
title: "State dan persistensi"
description: "Store UI lokal, preferensi yang dipersistensikan, migrasi, dan batasan dengan state server."
locale: "id"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# State dan persistensi {#state-and-persistence}

Impor factory store dari `@omnitron-dev/prism/state`. Factory ini membungkus Zustand
dengan pembaruan Immer, persistensi opsional, dan integrasi DevTools. Gunakan
store ini untuk state antarmuka lokal. Simpan hasil kueri jarak jauh di
[cache kueri Netron](../netron/caching.md), yang memiliki aturan refresh dan
invalidasinya sendiri.

## Memilih store {#choose-a-store}

| Factory | Gunakan untuk | Persistensi |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panel, seleksi, dan kontrol sementara | Dinonaktifkan |
| `createPrismStore(initializer, options)` | Store dengan pilihan middleware eksplisit | Opsional (opt-in) melalui `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferensi yang bertahan saat halaman dimuat ulang | Diaktifkan; mengekspos API `persist` |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

Baca slice terkecil di dalam komponen:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Di luar React, gunakan `getState()` dan `subscribe()` dari store yang dikembalikan.
Panggil fungsi unsubscribe saat consumer dibuang. Bungkus store apa pun
dengan `createSelectors(store)` untuk menghasilkan hook selektor bertipe `.use.<field>()`
secara otomatis. `createPrismStore` menambahkan prefiks kunci persistensi `prism-${name}`
secara otomatis; gunakan `PersistedStore.initializeDefaults(defaults)` dan
`getDefaultSettings()` saat menginisialisasi pengaturan default.

## Store bawaan {#built-in-stores}

| Hook | Tanggung jawab |
| --- | --- |
| `useSettingsStore` | Preferensi tema, kepadatan, navigasi, dan pengaturan aplikasi |
| `useThemeStore` | Store tema mandiri; jangan membuat sumber kebenaran kedua untuk pohon `PrismProvider` |
| `useUIStore` | State antarmuka bersama |
| `useAuthStore` | State presentasi autentikasi lokal |

Masing-masing juga mengekspor alias non-hook: `settingsStore`, `themeStore`,
`uiStore`, dan `authStore`. Untuk aplikasi yang didukung provider, ikuti
[panduan tema](./theme.md) dan perbarui `useSettingsStore`.
State autentikasi di store peramban tidak menegakkan akses server;
gunakan [provider autentikasi Netron](../netron/auth.md) untuk sesi RPC.

## Mempersistensikan preferensi secara terencana {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

Factory yang dipersistensikan menangkap galat penyimpanan yang tidak tersedia. Migrasi
default-nya mempertahankan field yang nama dan bentuk dasarnya masih cocok dengan
default saat ini. Model domain yang berubah memerlukan migrasi eksplisit:
kecocokan tipe primitif tidak menjamin kompatibilitas semantik.

Antarmuka `persist` mencakup `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions`, dan `setOptions`. Periksa
status hidrasi sebelum merender layar yang bergantung pada preferensi; bersihkan
listener hidrasi saat unmount.

Untuk migrasi terstruktur, subpath yang sama mengekspor `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration`, dan `createTransformMigration`.
`validateMigrations` dan `getMigrationInfo` membantu memeriksa rantai migrasi.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings`, dan `createSettingsValidator` mendukung impor dan pemulihan
preferensi. Lihat [indeks API](../../reference/api-index.mdx)
untuk setiap signature terbaru.

## Rendering server dan pengujian {#server-rendering-and-tests}

Buat store khusus permintaan di server; jika tidak, store mutable tingkat modul
dapat membagikan state pengguna antar-permintaan. Persistensi peramban hanya
tersedia setelah hidrasi. Render state awal yang stabil di kedua
sisi, lalu terapkan preferensi yang dipersistensikan.

Uji state awal, aksi, muat ulang, peningkatan versi, dan penyimpanan yang
tidak tersedia. Gunakan kunci penyimpanan yang terisolasi dan reset store di antara pengujian.
Jangan pernah menyimpan kata sandi, kunci privat, atau keputusan izin otoritatif
di dalam store UI yang dipersistensikan.
