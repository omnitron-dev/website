---
id: "id/frontend/prism/state"
slug: "/id/docs/frontend/prism/state"
title: "State dan persistensi"
description: "Store UI lokal, preferensi yang dipersistenkan, migrasi, dan batasan dengan state server."
locale: "id"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# State dan persistensi {#state-and-persistence}

Impor factory store dari `@omnitron-dev/prism/state`. Factory ini membungkus Zustand
dengan pembaruan Immer, persistensi opsional, dan integrasi DevTools. Gunakan
store ini untuk state antarmuka lokal. Simpan hasil kueri jarak jauh di
[cache kueri Netron](../netron/caching.md), yang mengelola aturan refresh dan
invalidasinya.

## Pilih store {#choose-a-store}

| Factory | Gunakan untuk | Persistensi |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panel, seleksi, dan kontrol sementara | Dinonaktifkan |
| `createPrismStore(initializer, options)` | Store dengan pilihan middleware eksplisit | Opsional melalui `options.persist` |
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
Panggil fungsi unsubscribe saat consumer dilepas. Bungkus store apa pun
dengan `createSelectors(store)` untuk menghasilkan hook selektor bertipe `.use.<field>()`
secara otomatis. `createPrismStore` memberi awalan kunci persistensi sebagai `prism-${name}`
secara default kecuali Anda mengganti kunci melalui `persist.name`; perhatikan juga bahwa
`options.devtools` bernilai default `true` setiap kali `typeof window !== 'undefined'`
(termasuk build produksi kecuali Anda menetapkan `devtools: false` secara eksplisit). Pada
store terpersisten yang dikembalikan oleh `createPersistedStore`, panggil
`store.initializeDefaults(defaults)` (misalnya,
`useSettingsStore.initializeDefaults(defaults)`) bersama dengan
`getDefaultSettings()` saat melakukan bootstrap nilai default pengaturan.

## Store bawaan {#built-in-stores}

| Hook | Tanggung jawab |
| --- | --- |
| `useSettingsStore` | Preferensi tema, kepadatan, `fontSize` (dibatasi `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset`, dan `canReset` |
| `useThemeStore` | Store tema mandiri (`@deprecated`); jangan membuat sumber kebenaran kedua untuk tree `PrismProvider` |
| `useUIStore` | State antarmuka bersama |
| `useAuthStore` | State presentasi autentikasi lokal (dimulai dengan `status: 'loading'` dan hanya mempersistenkan `{ status, sessionId }` melalui `partialize`) |

Setiap store bawaan juga mengekspor hook store yang dibungkus `createSelectors(...)` —
`settingsStore`, `themeStore`, `uiStore`, dan `authStore` — yang mengekspos hook
selektor React `.use.<field>()` yang dihasilkan bersama `.getState()` dan `.subscribe()`
di luar React. Untuk aplikasi berbasis provider, ikuti
[panduan tema](./theme.md) dan perbarui `useSettingsStore`.
State autentikasi di store browser tidak memberlakukan akses server;
gunakan [penyedia autentikasi Netron](../netron/auth.md) untuk sesi RPC.

## Simpan preferensi secara terencana {#persist-preferences-deliberately}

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

Factory terpersisten menangkap error penyimpanan yang tidak tersedia. Migrasi
default-nya mempertahankan field yang nama dan bentuk dasarnya masih sesuai dengan
nilai default saat ini. Model domain yang berubah memerlukan migrasi eksplisit:
tipe primitif yang cocok tidak menjamin kompatibilitas semantik.

Permukaan `persist` mencakup `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions`, dan `setOptions`. Periksa
hidrasi sebelum merender layar yang bergantung pada preferensi; lepaskan
listener hidrasi saat unmount.

Untuk migrasi terstruktur, subpath yang sama mengekspor `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration`, dan `createTransformMigration`.
`validateMigrations` dan `getMigrationInfo` membantu memeriksa rantai migrasi.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings`, dan `createSettingsValidator` mendukung impor preferensi
dan pemulihan. Lihat [indeks API](../../reference/api-index.mdx)
untuk setiap signature terbaru.

## Rendering server dan pengujian {#server-rendering-and-tests}

Buat store khusus per permintaan di server; jika tidak, store mutable di tingkat modul
dapat berbagi state pengguna antar-permintaan. Persistensi browser hanya
tersedia setelah hidrasi. Render state awal yang stabil di kedua
sisi, lalu terapkan preferensi yang dipersistenkan.

Uji state awal, aksi, muat ulang, peningkatan versi, dan penyimpanan yang
tidak tersedia. Gunakan kunci penyimpanan terisolasi dan reset store antar-pengujian.
Jangan pernah menaruh kata sandi, kunci privat, atau keputusan izin yang otoritatif
di dalam store UI terpersisten.
