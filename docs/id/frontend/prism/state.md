---
id: "id/frontend/prism/state"
slug: "/id/docs/frontend/prism/state"
title: "State dan persistensi"
description: "Store UI lokal, preferensi yang dipersistensikan, migrasi, dan batasannya dengan state server."
locale: "id"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# State dan persistensi {#state-and-persistence}

Impor factory store dari `@omnitron-dev/prism/state`. Factory tersebut
membungkus Zustand dengan pembaruan Immer, persistensi opsional, dan integrasi
DevTools. Gunakan store ini untuk state antarmuka lokal. Simpan hasil kueri
jarak jauh di [cache kueri Netron](../netron/caching.md), yang memiliki aturan
penyegaran dan invalidasinya sendiri.

## Memilih store {#choose-a-store}

| Factory | Kegunaan | Persistensi |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panel, seleksi, dan kontrol sementara | Dinonaktifkan |
| `createPrismStore(initializer, options)` | Store dengan pilihan middleware eksplisit | Opt-in melalui `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferensi yang bertahan saat muat ulang | Diaktifkan; mengekspos API `persist` |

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

Baca irisan terkecil di dalam komponen:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Di luar React, gunakan `getState()` dan `subscribe()` dari store yang
dikembalikan. Panggil fungsi unsubscribe saat konsumen dibersihkan.

## Store bawaan {#built-in-stores}

| Hook | Tanggung jawab |
| --- | --- |
| `useSettingsStore` | Preferensi tema, kepadatan, navigasi, dan pengaturan aplikasi |
| `useThemeStore` | Store tema mandiri; jangan membuat sumber kebenaran kedua untuk pohon `PrismProvider` |
| `useUIStore` | State antarmuka bersama |
| `useAuthStore` | State presentasi autentikasi lokal |

Masing-masing juga mengekspor alias non-hook: `settingsStore`, `themeStore`,
`uiStore`, dan `authStore`. Untuk aplikasi yang didukung provider, ikuti
[panduan tema](./theme.md) dan perbarui `useSettingsStore`. State autentikasi
di dalam store browser tidak memberlakukan akses server; gunakan
[penyedia autentikasi Netron](../netron/auth.md) untuk sesi RPC.

## Mempersistensikan preferensi secara sengaja {#persist-preferences-deliberately}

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

Factory yang dipersistensikan menangkap error penyimpanan yang tidak tersedia.
Migrasi bawaannya mempertahankan field yang nama dan bentuk dasarnya masih
sesuai dengan nilai default saat ini. Model domain yang berubah memerlukan
migrasi eksplisit: kesesuaian tipe primitif tidak menjamin kompatibilitas
semantik.

Permukaan `persist` mencakup `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions`, dan `setOptions`. Periksa
hidrasi sebelum merender layar yang bergantung pada preferensi; bersihkan
listener hidrasi saat unmount.

Untuk migrasi terstruktur, subjalur yang sama mengekspor `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`,
`createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`,
dan `createTransformMigration`. `validateMigrations` dan `getMigrationInfo`
membantu memeriksa rantai migrasi. `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings`, dan `createSettingsValidator`
mendukung impor serta pemulihan preferensi. Lihat
[indeks API](../../reference/api-index.mdx) untuk setiap signature saat ini.

## Rendering server dan pengujian {#server-rendering-and-tests}

Buat store khusus per permintaan di server; jika tidak, store yang dapat
diubah di tingkat modul dapat membagikan state pengguna antar permintaan.
Persistensi browser hanya tersedia setelah hidrasi. Render state awal yang
stabil di kedua sisi, lalu terapkan preferensi yang dipersistensikan.

Uji state awal, aksi, muat ulang, peningkatan versi, dan kondisi penyimpanan
yang tidak tersedia. Gunakan kunci penyimpanan yang terisolasi dan atur ulang
store di antara pengujian. Jangan pernah menyimpan kata sandi, kunci privat,
atau keputusan izin otoritatif di dalam store UI yang dipersistensikan.
