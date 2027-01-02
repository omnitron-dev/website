---
sidebar_position: 4
id: "id/foundations/titan-vs-omnitron"
slug: "/id/docs/foundations/titan-vs-omnitron"
title: "Perbandingan Titan dan Omnitron"
description: "Titan berjalan secara mandiri. Omnitron adalah platform tingkat lebih tinggi yang bersifat opsional dan dibangun di atasnya."
locale: "id"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Perbandingan Titan dan Omnitron {#titan-vs-omnitron}

Keduanya adalah **dua lapisan yang berbeda**. Sebagian besar proyek menggunakan **Titan
saja** — ini adalah framework backend yang lengkap. **Omnitron bersifat
opsional (opt-in)** — platform tingkat lebih tinggi yang mengawasi, men-deploy,
dan mengoperasikan banyak aplikasi Titan secara bersamaan.

Halaman ini menguraikan batasannya secara tepat agar Anda tahu apa yang perlu
dipasang dan apa yang dapat dilewati.

## Sekilas {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = runtime.** Bangun backend, ekspos RPC, jalankan.

**Omnitron = operator.** Awasi banyak backend, sediakan
antarmuka UI operator / CLI / agen.

## Titan saja (tanpa Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` adalah **framework backend yang mandiri**.
Anda dapat membangun layanan produksi yang lengkap hanya dengan Titan +
modul yang Anda butuhkan. Tanpa daemon, tanpa runtime tambahan, tanpa beban
operator — cukup sebuah proses Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Jalankan dengan:

```bash
node dist/main.js
```

Anda mendapatkan **semuanya**:

| Fitur | Sumbernya |
| ----- | --------- |
| Decorator DI | inti Titan |
| **Netron RPC sisi server** dengan keempat transport (HTTP/WS/TCP/Unix) | inti Titan (subpath exports: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware autentikasi sisi server (JWT, konteks RLS, rate-limit) | inti Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routing sisi server multi-backend | inti Titan (`titan/netron/multi-backend`) |
| Sistem modul | inti Titan |
| Lifecycle hooks (`onInit` / `onStart` / `onStop` / `onDestroy`) | inti Titan |
| Graceful shutdown | inti Titan |
| Validasi | inti Titan + zod |
| Error bertipe melalui jaringan | inti Titan |
| Logging terstruktur | `LoggerModule` (bawaan) |
| Konfigurasi tervalidasi skema | `ConfigModule` (bawaan) |
| Autentikasi JWT + JWKS | `titan-auth` |
| Database + RLS + migrasi | `titan-database` |
| Cache multi-tier | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Probe kesehatan untuk k8s | `titan-health` |
| Kunci terdistribusi | `titan-lock` |
| Pembatasan laju (rate limiting) | `titan-ratelimit` |
| Pool worker / manajemen proses | `titan-pm` |
| Registri metrik, riwayat, dan ekspor teks opsional | `titan-metrics` |
| Kanal notifikasi dan kontrak ekstensi | `titan-notifications` |
| Penemuan layanan (service discovery) | `titan-discovery` |
| Event bus dalam proses | `titan-events` |
| Klien Redis terkelola | `titan-redis` |
| Penyimpanan objek lokal & S3 | `titan-storage` |
| Pengirim email SMTP & SQL outbox | `titan-mailer` |
| Layanan dokumen & adaptor MCP | `titan-lumen` |
| Relay telemetri berbasis WAL | `titan-telemetry-relay` |
| Autentikasi browser lintas-tab | `netron-browser` + `AuthenticationClient` |
| React hooks untuk RPC | `netron-react` |
| Sistem desain UI | `prism` |

**Ini adalah stack yang lengkap.** Jalankan di bawah pengawas proses
mana pun: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan hanyalah sebuah proses Node.

## Apa yang ditambahkan Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` adalah **platform tingkat lebih tinggi yang opsional**
yang **menggunakan Titan secara internal** (ia sendiri merupakan aplikasi Titan)
dan **mengawasi aplikasi Titan lainnya**.

Menambahkan, **di atas** apa yang sudah diberikan Titan kepada Anda:

| Kapabilitas | Fungsinya |
| ----------- | --------- |
| **Pengawasan (Supervision)** | Dalam mode residen, owner mengelola aplikasi dan guardian mengawasi backend. [Batas peran](../omnitron/architecture.md#component-map) |
| **Siklus hidup multi-aplikasi** | `omnitron up` menjalankan armada aplikasi Titan dengan urutan deklaratif (`dependsOn`) |
| **75+ subperintah CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` untuk aplikasi apa pun |
| **Konsol web (Omnitron Console)** | UI React + Vite + Prism: dasbor, log, metrik, trace, tampilan armada, Agent Studio, flow, deployment, backup — di `http://localhost:9800` |
| **20+ layanan RPC manajemen** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastruktur deklaratif** | `omnitronConfig` per aplikasi mendeklarasikan Postgres/Redis/S3/custom-daemons; reconciler melakukan provisi melalui Docker (dev) atau hook bare-metal (prod) |
| **Model Project + Stack** | Banyak proyek × banyak lingkungan (dev/staging/prod) diawasi secara berdampingan |
| **Mode klaster** | Multi-node dengan pemilihan pemimpin berbasis lease PostgreSQL (`leaseTtlMs` 15 dtk, `heartbeatInterval` 2 dtk) + replikasi state |
| **Armada (Fleet)** | Inventaris daemon jarak jauh + operasi lintas-node |
| **Hot reload di dev** | File watcher membangun ulang + me-restart aplikasi saat file disimpan |
| **Agregasi log per aplikasi** | Rotasi, retensi, kueri terstruktur — `omnitron logs api -f -g error -l warn` |
| **State persisten** | Rilis yang dipilih dan penghentian administratif tetap bertahan saat daemon di-restart. [Manajemen stack](../omnitron/cli.md#stack-management) |
| **Penyimpanan rahasia terenkripsi** | `omnitron secret set/get/list/delete` dengan enkripsi saat disimpan (at-rest) |
| **Layanan backup** | `omnitron backup create/restore` untuk database terkelola |
| **Alur kerja deployment** | [Pratinjau dan verifikasi rilis](../deployment/index.md#preview-the-change) untuk stack yang terdaftar |
| **Pipeline CI/CD** | Definisi + eksekusi pipeline bawaan |
| **Integrasi Kubernetes** | `omnitron k8s pods/deploy scale` dari CLI yang sama |
| **Inventaris node + pemantau kesehatan** | Pemeriksaan kesehatan berbasis SSH, bilah uptime 90 hari |
| **Server MCP untuk agen AI** | `omnitron kb mcp` mengekspos 62 alat bertipe (51 alat daemon + 11 alat KB) ke agen |
| **Basis pengetahuan** | Pencarian hibrida teks-penuh + semantik pada basis kode |
| **API gateway** | Gateway OpenResty opsional dengan mode pemeliharaan Lua |
| **Layanan tersembunyi Tor** | Eksposur `.onion` opsional untuk antarmuka operator |

Ini bukan "Titan dengan tambahan" — ini adalah platform terpisah yang
kebetulan *menggunakan* Titan sebagai substrat runtime-nya.

## Kapan Anda membutuhkan Omnitron {#when-you-need-omnitron}

Gunakan Omnitron ketika **salah satu** hal berikut berlaku:

- **≥ 2 aplikasi Titan** untuk dijalankan, dihentikan, dan diinspeksi bersama.
- **Multi-lingkungan** — stack dev / staging / prod di host
  yang sama tanpa orkestrasi kontainer.
- **Armada multi-node** — mengoordinasikan aplikasi di berbagai mesin dari
  satu antarmuka operator.
- **Konsol web** — Anda menginginkan UI untuk operasional, bukan sekadar CLI.
- **Infrastruktur deklaratif** — `omnitronConfig: { database: true,
  redis: true, s3: true }` dan tidak perlu memikirkan provisi secara manual.
- **Integrasi agen AI** — `omnitron kb mcp` agar agen dapat
  mengendalikan platform.
- **RBAC tingkat operator** — tiga peran (viewer / operator /
  admin) di atas autentikasi pengguna aplikasi Anda.

## Kapan Anda tidak membutuhkannya {#when-you-dont}

Omnitron **berlebihan** untuk:

- **Satu aplikasi Titan** yang berjalan di satu mesin — `node dist/main.js`
  sudah cukup.
- **Sudah terkontainerisasi** — jika Docker Compose / Kubernetes /
  Fly adalah pengawas Anda, pengawasan Omnitron akan tumpang tindih. Jalankan
  aplikasi Titan secara langsung di dalam kontainer.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Daemon Omnitron mengasumsikan Node + soket Unix;
  tidak cocok untuk runtime ini.
- **Microservice tujuan tunggal** — satu tim, satu layanan, satu
  deployment. Overhead framework tidak sebanding.
- **Proyek lebih kecil (≤ 2 aplikasi, satu tim)** — Titan + manajer
  proses pilihan Anda lebih sederhana.

## Jalur migrasi {#migration-paths}

### Mulai dengan Titan saja {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Tambahkan Omnitron nanti {#add-omnitron-later}

Aplikasi Titan yang sama **berjalan tanpa perubahan** di bawah Omnitron. Cukup
tambahkan konfigurasi ekosistem:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Ubah `main.ts` menjadi `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Jalankan:

```bash
omnitron up                      # starts daemon + api
```

Kode sumber aplikasi Titan — `@Service`, `@Module`, `@Public`,
logika bisnis, modul — **tidak berubah**. Endpoint Netron yang sama
tetap bekerja; klien tetap berfungsi tanpa modifikasi.

### Lepaskan Omnitron nanti {#drop-omnitron-later}

Sama mudahnya saat dibalik: ganti `omnitron up` dengan `node
dist/main.js` (menggunakan boot bergaya `main.ts` awal) atau dengan
orkestrator kontainer Anda. Titan tetap berjalan.

## Perbandingan biaya {#cost-comparison}

| Aspek | Titan saja | Titan + Omnitron |
| ----- | ---------- | ---------------- |
| Ukuran bundle saat runtime | ~5–15 MB residen per aplikasi | + daemon ~50 MB |
| Waktu boot | Hitungan detik (tergantung modul) | + daemon ~1–2 dtk |
| Kurva pembelajaran operator | Baca dokumentasi Titan | Baca dokumentasi Titan + CLI Omnitron |
| Antarmuka operasional | Manajer proses + hosting DB/Redis | Daemon + UI operasional |
| Dev hot-reload | `tsx watch` / `nodemon` | Bawaan di dalam `omnitron up` |
| Agregasi log | stdout → log shipper | Ring buffer bawaan + rotasi |
| Pengawasan multi-aplikasi | Orkestrator kontainer Anda | Bawaan |
| Manajemen konfigurasi | `omnitron.config.ts` tidak diperlukan | `omnitron.config.ts` mendeklarasikan ekosistem |

## Apa yang dibahas dokumentasi untuk masing-masing {#what-the-docs-cover-for-each}

| Bagian | Lapisan |
| ------ | ------- |
| [Ikhtisar Titan](../titan/overview.md) | Inti Titan |
| [Modul Titan](../titan/modules) | Paket modul resmi — semuanya dapat digunakan tanpa Omnitron |
| [Frontend / Netron](../frontend/netron) | Sisi browser; bekerja baik saat backend menggunakan Titan saja maupun diawasi Omnitron |
| [Ikhtisar Omnitron](../omnitron/overview.md) | Khusus Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | 75+ perintah — hanya relevan jika Anda menggunakan Omnitron |
| [Panduan deployment](../deployment) | Kedua lapisan — jalur instalasi untuk Titan saja dan yang diawasi Omnitron |
| [Tutorial](../tutorial) | Membangun dengan Titan; langkah terakhir men-deploy dengan Docker Compose dan menggunakan `@omnitron-dev/omnitron/migration` untuk migrasi mandiri (tanpa daemon Omnitron) |

## Angka nyata {#real-numbers}

Garis dasar ilustratif untuk proyek kecil (satu aplikasi Titan, satu Postgres, dua
rute HTTP — ukur beban kerja dan perangkat keras Anda sendiri sebelum menentukan kapasitas):

| Pengaturan | RAM indikatif | Waktu boot indikatif | Baris konfigurasi |
| ---------- | ------------- | -------------------- | ----------------- |
| Titan saja, `node dist/main.js` | ~80 MB | ~1,5 dtk | ~15 baris (`main.ts`) |
| Titan + daemon Omnitron | ~130 MB (aplikasi + daemon) | ~2,5 dtk | + 20 baris (`omnitron.config.ts` + `bootstrap.ts`) |

Untuk satu aplikasi, overhead daemon cukup terasa; di banyak aplikasi pada
satu host, satu daemon mengawasi setiap aplikasi bersama-sama alih-alih menduplikasi
pengawasan per layanan.

## Ringkasan (TL;DR) {#tldr}

**Titan adalah framework-nya. Anda mungkin membutuhkannya.**

**Omnitron adalah platform-nya. Anda mungkin tidak membutuhkannya — sampai suatu saat Anda membutuhkannya.**

| Kebutuhan Anda… | Gunakan |
| --------------- | ------- |
| Satu aplikasi Titan | Titan saja + manajer proses Anda |
| 2–5 aplikasi Titan dalam satu repo | Titan + (PM2 atau Docker Compose atau Omnitron) |
| Multi-lingkungan / multi-node | Omnitron |
| Butuh UI operasional + CLI + MCP untuk agen | Omnitron |
| Edge / serverless | Titan saja (Omnitron tidak cocok) |
| Skala sebesar mungkin | Titan + Kubernetes (Omnitron opsional di dalam k8s) |

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — bagaimana Titan tersusun
- [Prinsip](./principles.md) — aturan di balik kedua lapisan
- [Perbandingan](../comparison.md) — bagaimana keseluruhan stack dibandingkan dengan alternatif lain
- [Ikhtisar Omnitron](../omnitron/overview.md) — jika Anda sudah memutuskan menginginkan Omnitron
- [Deployment](../deployment) — cara merilis dengan kedua cara tersebut
