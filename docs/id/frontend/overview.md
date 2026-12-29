---
sidebar_position: 1
id: "id/frontend/overview"
slug: "/id/docs/frontend/overview"
title: "Ikhtisar Frontend"
description: "Tiga paket yang mencakup seluruh sisi peramban dalam aplikasi Titan."
locale: "id"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# Ikhtisar Frontend {#frontend-overview}

> Netron **sisi server** berada di dalam Titan itu sendiri
> (`@omnitron-dev/titan/netron`, mencakup keempat
> transport). Bagian ini membahas **sisi peramban**.

Paket sisi peramban:

| Paket | Peran | Framework | Ukuran |
| ----- | ----- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, autentikasi, pool multi-backend | **Agnostik framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hooks, cache query/mutasi, guard autentikasi, devtools | **Khusus React** — lapisan opsional di atas netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Sistem desain: komponen MUI v9, blok, tata letak, formulir, hooks | **Khusus React** (MUI v9 adalah React) — opsional | Bergantung pada komponen dan peer yang dipilih; modul yang tidak digunakan dibuang |

`netron-browser` bekerja di mana saja. Tambahkan `netron-react` + `prism`
**hanya** untuk aplikasi React. Untuk Vue / Svelte / Solid / Angular / Lit,
gunakan `netron-browser` secara langsung dan bungkus pemanggilan dalam primitif
reaktivitas framework Anda.

## Cara kerjanya bersama {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Layar pada umumnya:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Tiga paket, satu layar, tanpa codegen.

## Tipe end-to-end {#end-to-end-types}

Tidak ada berkas skema, tidak ada langkah codegen, tidak ada sinkronisasi manual. Kompilator
TypeScript adalah satu-satunya sumber kebenaran:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Perubahan tanda tangan metode di server menggagalkan build pada
setiap pemanggil dalam proses `tsc` yang sama.

## Menyusun aplikasi dari awal {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router merender halaman yang dipilih di dalam provider jaringan, autentikasi, dan tema. `useService` memanggil layanan yang dipublikasikan oleh backend yang terhubung. API autentikasinya adalah `login` / `logout`
(dari `useAuth()`) dengan guard rute `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — lihat
[netron-react / Auth](./netron/auth.md) untuk permukaan API selengkapnya.

## Multi-backend bawaan {#multi-backend-out-of-the-box}

Berkomunikasi dengan beberapa server Netron? Tukar `NetronProvider` dengan
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Multi-backend](./netron/react.md#multi-backend-support).

## Lokasi setiap fitur {#what-lives-where}

| Yang Anda inginkan… | Gunakan |
| -------------------- | ------- |
| Tema, warna, tipografi | `@omnitron-dev/prism/theme` |
| Kerangka dasbor / autentikasi / data-grid | `@omnitron-dev/prism/blocks` |
| Tata letak sidebar + topbar | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Form field | `@omnitron-dev/prism` atau `@omnitron-dev/prism/components` |
| Formulir berbasis skema | `@omnitron-dev/prism/forms` |
| State UI persisten (sidebar terbuka, mode gelap) | `@omnitron-dev/prism/state` |
| React hooks standar (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Pemanggilan RPC type-safe di dalam komponen | `useService` dari `@omnitron-dev/netron-react` |
| Data langsung melalui WebSocket | `useSubscription` dari `@omnitron-dev/netron-react` |
| Alur masuk + guard rute | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Pengaturan multi-backend | `MultiBackendProvider` dari `@omnitron-dev/netron-react` |
| Klien RPC mentah (tanpa React) | `createClient` dari `@omnitron-dev/netron-browser` |
| Sinkronisasi autentikasi lintas tab | `AuthenticationClient` dari `@omnitron-dev/netron-browser` |
| Cache, percobaan ulang, circuit breaker | `@omnitron-dev/netron-browser` (antarmuka HTTP fluent) / `@omnitron-dev/netron-http-core` |

## Strategi bundel {#bundle-strategy}

| Tahap | Tujuan bundel |
| ----- | ------------- |
| First paint (layar autentikasi) | Memuat layar autentikasi beserta provider-nya |
| Shell terautentikasi | Menambahkan tata letak dasbor dan navigasi bersama setelah autentikasi |
| Halaman per rute | Lazy-load dengan `React.lazy()` dan ukur chunk rute yang dihasilkan |
| Grafik / editor / peta | Memuat engine dan gaya bersama rute yang menggunakannya |

Named import dari root dan `@omnitron-dev/prism/components` membuang modul
yang tidak digunakan. Subpath publik seperti `components/card`, `components/chart`,
`components/map`, `components/editor`, dan `components/emoji-picker` juga
tersedia untuk komposisi eksplisit dan lazy loading. Hanya ekspor yang dideklarasikan
yang bersifat publik; tidak ada pemetaan wildcard dari setiap direktori sumber.

Impor entri CSS terdokumentasi milik setiap komponen bila diperlukan. CSS tetap berada
di output produksi. Pemeriksaan arsip paket memverifikasi bahwa konsumen `Card`
sederhana tidak mempertahankan engine opsional dan bahwa dependensi kalender, peta,
serta stylesheet yang dipilih tetap ada. Pemeriksaan ini tidak menetapkan jaminan ukuran
di seluruh aplikasi: ukur permintaan awal, chunk rute, dan peer dependency bersama
pada build produksi yang sebenarnya.

## Referensi produksi {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) dibangun sepenuhnya
dari ketiga paket ini. ~20 halaman, multi-backend, RBAC penuh,
langganan waktu nyata, devtools — lihat
[Console](../omnitron/console.md) untuk peta rute.

## Bacaan lanjutan {#read-on}

- [Prism](./prism/index.md) — sistem desain secara mendalam
- [netron-browser](./netron/browser.md) — klien transport
- [netron-react](./netron/react.md) — React hooks
