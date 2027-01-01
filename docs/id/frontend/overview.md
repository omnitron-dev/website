---
sidebar_position: 1
id: "id/frontend/overview"
slug: "/id/docs/frontend/overview"
title: "Ikhtisar frontend"
description: "Tiga paket yang mencakup seluruh kebutuhan sisi peramban dalam aplikasi Titan."
locale: "id"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Ikhtisar frontend {#frontend-overview}

> **Sisi server** Netron berada di dalam Titan itu sendiri
> (`@omnitron-dev/titan/netron`, termasuk keempat
> transport). Bagian ini membahas **sisi peramban**.

Paket sisi peramban:

| Paket | Peran | Framework | Ukuran |
| ----- | ----- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, autentikasi, pool multi-backend | **Agnostik framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hook React, cache query/mutasi, penjaga autentikasi, devtools | **Khusus React** — lapisan opsional di atas netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Sistem desain: komponen MUI v9, blok, tata letak, formulir, hook | **Khusus React** (MUI v9 adalah React) — opsional | Bergantung pada komponen dan peer yang dipilih; modul yang tidak terpakai dibuang |

`netron-browser` dapat digunakan di mana saja. Tambahkan `netron-react` + `prism`
**hanya** untuk aplikasi React. Untuk Vue / Svelte / Solid / Angular / Lit,
gunakan `netron-browser` secara langsung dan bungkus pemanggilan dalam primitif
reaktivitas framework Anda.

## Cara ketiganya bergabung {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Tampilan layar pada umumnya:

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

Tidak ada file skema, tidak ada langkah codegen, dan tidak ada sinkronisasi manual.
Kompilator TypeScript adalah sumber kebenarannya:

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

Perubahan tanda tangan metode di server akan menggagalkan build pada
setiap pemanggil dalam proses `tsc` yang sama.

## Merangkai aplikasi dari awal {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router me-render halaman yang dipilih di dalam provider jaringan, autentikasi, dan tema. `useService` memanggil layanan yang dipublikasikan oleh backend yang terhubung. API autentikasinya adalah `login` / `logout`
(dari `useAuth()`) dengan penjaga rute `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — lihat
[netron-react / Autentikasi](./netron/auth.md) untuk permukaan API lengkapnya.

## Multi-backend siap pakai {#multi-backend-out-of-the-box}

Berbicara dengan beberapa server Netron? Tukar `NetronProvider` dengan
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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

## Apa berada di mana {#what-lives-where}

| Anda menginginkan… | Gunakan |
| ------------------ | ------- |
| Tema, warna, tipografi | `@omnitron-dev/prism/theme` |
| Kerangka dasbor / autentikasi / data-grid | `@omnitron-dev/prism/blocks` |
| Tata letak bilah samping + bilah atas | `@omnitron-dev/prism/layouts` |
| Kartu / Tabel / Drawer / Bidang formulir | `@omnitron-dev/prism` atau `@omnitron-dev/prism/components` |
| Formulir berbasis skema | `@omnitron-dev/prism/forms` |
| State UI yang persisten (bilah samping terbuka, mode gelap) | `@omnitron-dev/prism/state` |
| Hook React biasa (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Pemanggilan RPC type-safe di dalam komponen | `useService` dari `@omnitron-dev/netron-react` |
| Data langsung melalui WebSocket | `useSubscription` dari `@omnitron-dev/netron-react` |
| Alur masuk + penjaga rute | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Penyiapan multi-backend | `MultiBackendProvider` dari `@omnitron-dev/netron-react` |
| Klien RPC mentah (tanpa React) | `createClient` dari `@omnitron-dev/netron-browser` |
| Sinkronisasi autentikasi lintas-tab | `AuthenticationClient` dari `@omnitron-dev/netron-browser` |
| Cache, coba ulang, circuit breaker | `@omnitron-dev/netron-browser` (antarmuka HTTP fluent) / `@omnitron-dev/netron-http-core` |

## Strategi bundel {#bundle-strategy}

| Tahap | Tujuan bundel |
| ----- | ------------- |
| Render awal (layar autentikasi) | Muat layar autentikasi beserta provider-nya |
| Kerangka terautentikasi | Tambahkan tata letak dasbor dan navigasi bersama setelah autentikasi |
| Halaman per rute | Lazy-load dengan `React.lazy()` dan ukur chunk rute yang dihasilkan |
| Bagan / editor / peta | Muat mesin dan gaya bersama rute yang menggunakannya |

Impor bernama dari root dan `@omnitron-dev/prism/components` membuang modul
yang tidak terpakai. Subpath publik seperti `components/card`, `components/chart`,
`components/map`, `components/editor`, dan `components/emoji-picker` juga
tersedia untuk komposisi eksplisit dan pemuatan lambat (*lazy loading*). Hanya ekspor
yang dideklarasikan yang bersifat publik; tidak ada pemetaan wildcard dari setiap direktori sumber.

Impor entri CSS yang terdokumentasi untuk setiap komponen bila diperlukan. CSS tetap
berada di output produksi. Pemeriksaan arsip paket memverifikasi bahwa konsumen `Card`
sederhana tidak mempertahankan mesin opsional dan bahwa dependensi kalender, peta,
serta stylesheet yang dipilih tetap ada. Ini tidak memberikan jaminan ukuran di seluruh aplikasi:
ukur permintaan awal, chunk rute, dan dependensi peer bersama pada build produksi yang sebenarnya.

## Referensi produksi {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) dibangun sepenuhnya
dari ketiga paket ini. ~20 halaman, multi-backend, RBAC penuh,
langganan real-time, devtools — lihat
[Console](../omnitron/console.md) untuk peta rutenya.

## Bacaan lanjutan {#read-on}

- [Prism](./prism/index.md) — sistem desain secara mendalam
- [netron-browser](./netron/browser.md) — klien transport
- [netron-react](./netron/react.md) — hook React
