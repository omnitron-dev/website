---
sidebar_position: 1
id: "id/getting-started/installation"
slug: "/id/docs/getting-started/installation"
title: "Instalasi"
description: "Instal hanya yang Anda butuhkan. Netron sisi server sudah tersedia di dalam Titan; klien browser adalah paket terpisah."
locale: "id"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# Instalasi {#installation}

[Atur registri proyek](./package-registry.md#project) ke `https://registry.omnitron.dev/`. Registri ini menyajikan paket-paket Omnitron dan bertindak sebagai proxy untuk dependensi pihak ketiga. Anda dapat menginstalnya tanpa perlu masuk.

Pilih paket di bawah ini atau jalankan [panduan cepat](./quickstart.md).

| Tugas | Paket | Yang Anda dapatkan |
| --- | --- | --- |
| Menjalankan layanan | `@omnitron-dev/titan` | Netron sisi server melalui HTTP, WebSocket, TCP, dan soket Unix |
| Memanggilnya dari browser | `@omnitron-dev/netron-browser` | Klien yang dapat digunakan dengan framework UI apa pun |
| Menambahkan hook React | `@omnitron-dev/netron-react` | Provider, hook, dan integrasi cache untuk klien browser |
| Mengelola proses dan stack | `@omnitron-dev/omnitron` | CLI dan daemon |

## Prasyarat {#prerequisites}

| Alat | Versi | Alasan |
| ---- | ------- | ------ |
| **Node.js untuk Titan** | 22+ | Menjalankan layanan inti Titan di panduan cepat. |
| **Node.js untuk Lumen, `netron-react` & `testing`** | 22.12+ | Mendeklarasikan `engines.node: ">=22.12.0"` pada paket Lumen, `titan-lumen`, `netron-react`, dan `@omnitron-dev/testing`. |
| **Node.js untuk Omnitron** | 22.14+ pada 22.x, 23.6+ pada 23.x, atau 24+ | Daemon dan CLI menggunakan SQLite melalui binding native Node-API 10. |
| **pnpm** | 12.31.0 | Gunakan pin `packageManager` dari checkout platform. Situs dokumentasi memiliki pin sendiri. Panduan cepat menggunakan npm. |
| **TypeScript** | Kompiler native 7.x | Build sumber menggunakan `tsc` native. Pustaka yang menggunakan Compiler API memakai paket kompatibilitas TypeScript 6 yang telah dipin. |
| **Bun** (opsional) | 1.2+ | Aplikasi Titan (`engines.bun: ">=1.2.0"`) dapat dijalankan di Bun; daemon Omnitron memerlukan Node |
| **Deno** (opsional) | 2.x | Aplikasi Titan dapat dijalankan di Deno; daemon Omnitron memerlukan Node |
| **Docker** (opsional) | terbaru | Diperlukan untuk provisi `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backend. **Ini adalah satu-satunya paket yang diperlukan untuk
membangun layanan Titan.** Netron sisi server — termasuk setiap
transpor — sudah ada di dalamnya.

```bash
pnpm add @omnitron-dev/titan
```

Impor subpath (gunakan salah satu dari ini — semuanya merupakan bagian dari
satu paket `@omnitron-dev/titan`):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Untuk deskriptor yang dibagikan dengan klien browser atau React, tambahkan `@omnitron-dev/netron-protocol` ke paket kontrak dan impor `ServiceDescriptor` darinya. Deskriptor tersebut memasangkan nama wire dan versi dengan antarmuka layanan. [Kontrak layanan](../titan/netron/services.md)

Entry point publik Titan mencakup hal berikut.

| Subpath | Berisi |
| ------- | ------ |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, dan tepat sembilan dekorator yang diekspor ulang dari `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Bukan** impor root untuk semuanya — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize`, dan lainnya hanya tersedia di `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, dan antarmuka `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Mesin* siklus hidup: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Antarmuka yang Anda implementasikan berada di `/application` |
| `@omnitron-dev/titan/decorators` | Semua dekorator inti (`@Service`, `@Public`, `@Validate`, `@Memoize`, dll.) |
| `@omnitron-dev/titan/netron` | **API Netron Server** — peer, layanan, deskriptor |
| `@omnitron-dev/titan/netron/transport/http` | Transpor server HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transpor server WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transpor server TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transpor server soket Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware transpor HTTP (auth, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, verifikasi JWT, pemetaan konteks RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Perutean sisi server multi-backend |
| `@omnitron-dev/titan/nexus` | Primitif kontainer DI |
| `@omnitron-dev/titan/validation` | Ekspor ulang zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` ada di `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (bawaan) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (bawaan) |
| `@omnitron-dev/titan/module/rls` | Dekorator RLS |
| `@omnitron-dev/titan/errors` | Factory `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Snapshot diagnostik runtime dan helper inspeksi |
| `@omnitron-dev/titan/types` | Ekspor khusus tipe publik |
| `@omnitron-dev/titan/utils` | Utilitas internal |
| `@omnitron-dev/titan/tracing` | Primitif pelacakan bergaya OpenTelemetry |

Tree-shaking bekerja pada setiap subpath. Bundle produksi mengimpor
cakupan terkecil yang mereka butuhkan.

## Modul backend opsional {#backend-modules-optional-14-packages}

Instal modul yang digunakan aplikasi Anda dan pertahankan pada rilis yang dipilih untuk Titan. Misalnya, aplikasi yang mengekspos readiness probe dan mencatat deret waktu dapat menginstal modul health dan metrics secara bersamaan.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Katalog modul Titan](../titan/modules) mencantumkan paket-paket yang dipublikasikan, titik integrasinya, dan driver tambahan apa pun yang diperlukan.

## Klien browser — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Klien RPC yang agnostik terhadap framework untuk browser.** Berfungsi dengan
frontend apa pun — vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, JS biasa di Web Worker, renderer Electron, dll.

```bash
pnpm add @omnitron-dev/netron-browser
```

Gunakan secara langsung (tanpa framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Menyediakan:

- Transpor HTTP + WebSocket dengan penyambungan ulang otomatis.
- Pipeline middleware (auth, auth-error, CSRF, logging, timing, error-transform).
- `AuthenticationClient` dengan pembaruan token dan sinkronisasi lintas-tab.
- `BackendPool` untuk perutean multi-backend.
- Cache LRU dengan stale-while-revalidate.
- Error bertipe yang tetap utuh saat dikirim bolak-balik dari server.

Subpath:

| Subpath | Berisi |
| ------- | ------ |
| `@omnitron-dev/netron-browser` | Root — `createClient`, `watchAuthScope`, `AuthenticationClient`, penyimpanan token, dan transpor |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` dengan pemuatan per-transpor secara lazy |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` dan `createMultiBackendClient` dengan pemuatan per-transpor secara lazy |
| `@omnitron-dev/netron-browser/client/http` | Klien transpor HTTP mandiri `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Klien transpor WebSocket mandiri `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Semua middleware bawaan dan `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hierarki error bertipe (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` diekspor sebagai tipe dari root dan `/client`) |
| `@omnitron-dev/netron-browser/packet` | Encoder/decoder paket wire dan tipe |
| `@omnitron-dev/netron-browser/types` | Tipe TypeScript untuk klien, auth, transpor, dan multi-backend |
| `@omnitron-dev/netron-browser/utils` | Helper klien browser |

→ Referensi lengkap: [netron-browser](../frontend/netron/browser.md).

### Kapan Anda dapat melewati ini {#when-youd-skip-this}

- Klien Anda bukan browser. Di dalam aplikasi Titan lain (Node /
  Bun / Deno), gunakan `@omnitron-dev/titan/netron` secara langsung —
  API server dan klien Node memiliki bentuk yang sama.

## Binding React — `@omnitron-dev/netron-react` (hanya untuk aplikasi React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hook React, provider, dan integrasi cache di atas
`netron-browser`.** Instal **hanya** jika frontend Anda menggunakan
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` mendeklarasikan `@omnitron-dev/netron-browser` sebagai dependensi
langsung (dan `react` / `react-dom` `>=18.0.0 || >=19.0.0` sebagai peer
dependency). Tambahkan juga `@omnitron-dev/netron-browser` ke `package.json` Anda sendiri
kapan pun aplikasi Anda mengimpornya secara langsung (misalnya
`AuthenticationClient` atau subpath transpor).

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Menyediakan:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (diekspor dari `@omnitron-dev/netron-react/auth`)
- `<NetronDevtools>` (saat ini berupa placeholder yang mengembalikan `null` yang diekspor dari `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` untuk pengujian (diekspor dari `@omnitron-dev/netron-react/test`)

→ Referensi lengkap: [netron-react](../frontend/netron/react.md).

### Untuk Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Gunakan `@omnitron-dev/netron-browser` secara langsung. Objek klien
memiliki metode yang identik terlepas dari framework-nya — bungkus metode tersebut dalam
primitif reaktivitas framework Anda (misalnya, `reactive` milik Vue,
store Svelte, signal Solid).

Paket komunitas `netron-vue` / `netron-svelte` dapat mencerminkan
API `netron-react` secara persis. Sebelum paket tersebut tersedia, API langsung
dari `netron-browser` berfungsi di framework apa pun.

## Sistem desain — `@omnitron-dev/prism` (opsional, React) {#design-system--omnitron-devprism-optional-react}

50+ komponen MUI v9, formulir sadar-skema, tema. **Khusus React**
karena MUI v9 berbasis React.

```bash
pnpm add @omnitron-dev/prism
```

→ Referensi lengkap: [Prism](../frontend/prism).

## Penerbitan dokumentasi — Lumen (opsional) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Referensi lengkap: [Ikhtisar Lumen](../lumen/overview.md).

## Utilitas (opsional) {#utilities-optional}

Enam paket agnostik framework yang digunakan secara internal dan dapat digunakan kembali:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Referensi lengkap: [Utilitas](../utilities).

## Utilitas pengujian (khusus pengembangan) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Primitif pengujian lintas runtime — Node + Bun + Deno dari satu
sumber. → [Pengujian](../testing).

## Supervisor (opt-in) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Supervisor aplikasi + CLI + konsol web + server MCP.
**Opsional.** Instal hanya saat kebutuhan Anda berkembang melampaui satu aplikasi
Titan — lihat
[Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Untuk CLI lokal proyek, instal paket tersebut di workspace yang dikonfigurasi. Periksa versinya sebelum memulai layanan apa pun.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Untuk perintah global, sebutkan registrinya secara eksplisit.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Referensi lengkap: [Omnitron](../omnitron/overview.md).

## Matriks instalasi — penyiapan umum {#install-matrices--common-setups}

### Layanan khusus backend (server RPC, tanpa frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron sisi server dengan transpor HTTP + WS + TCP + Unix
sudah tersedia di dalam `titan` — tidak perlu instalasi tambahan.

### Backend + klien browser (framework frontend apa pun) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Platform lengkap dengan pengawasan operator {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Layanan ke layanan (satu aplikasi Titan memanggil aplikasi lainnya) {#service-to-service-one-titan-app-calling-another}

Tidak perlu paket klien. Gunakan `@omnitron-dev/titan/netron`
secara langsung di pemanggil — API yang sama:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verifikasi {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Untuk Omnitron:

```bash
omnitron --version
omnitron ping
```
