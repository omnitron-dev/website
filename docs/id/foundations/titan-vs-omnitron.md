---
sidebar_position: 4
id: "id/foundations/titan-vs-omnitron"
slug: "/id/docs/foundations/titan-vs-omnitron"
title: "Titan dibandingkan Omnitron"
description: "Titan berjalan secara mandiri. Omnitron adalah platform tingkat lebih tinggi yang bersifat opsional dan dibangun di atasnya."
locale: "id"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan dibandingkan Omnitron {#titan-vs-omnitron}

Keduanya adalah **dua lapisan yang berbeda**. Sebagian besar proyek
menggunakan **Titan saja** — Titan adalah framework backend yang lengkap.
**Omnitron bersifat opt-in** — platform tingkat lebih tinggi yang
mengawasi, men-deploy, dan mengoperasikan banyak aplikasi Titan secara bersamaan.

Halaman ini menjelaskan batasannya secara tepat agar Anda tahu apa
yang perlu diinstal dan apa yang bisa dilewati.

## Sekilas pandang {#at-a-glance}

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
antarmuka UI / CLI / agen untuk operator.

## Titan saja (tanpa Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` adalah **framework backend yang berdiri sendiri**.
Anda dapat membangun layanan produksi yang lengkap hanya dengan Titan +
modul yang Anda butuhkan. Tanpa daemon, tanpa runtime tambahan, tanpa beban
operasional — cukup satu proses Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Jalankan dengan:

```bash
node dist/main.js
```

Anda mendapatkan **semuanya**:

| Fitur | Asalnya |
| ----- | ------- |
| DI Dekorator | inti Titan |
| **Netron RPC sisi server** dengan keempat transport (HTTP/WS/TCP/Unix) | inti Titan (ekspor subpath: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware autentikasi sisi server (JWT, konteks RLS, rate-limit) | inti Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routing sisi server multi-backend | inti Titan (`titan/netron/multi-backend`) |
| Sistem modul | inti Titan |
| Hook siklus hidup (`onInit` / `onStart` / `onStop` / `onDestroy`) | inti Titan |
| Graceful shutdown | inti Titan |
| Validasi | inti Titan + zod |
| Error bertipe melalui jaringan | inti Titan |
| Logging terstruktur | `LoggerModule` (bawaan) |
| Konfigurasi tervalidasi skema | `ConfigModule` (bawaan) |
| Autentikasi JWT + JWKS | `titan-auth` |
| Database + RLS + migrasi | `titan-database` |
| Cache multi-lapis | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Probe kesehatan untuk k8s | `titan-health` |
| Lock terdistribusi | `titan-lock` |
| Pembatasan laju (rate limiting) | `titan-ratelimit` |
| Pool worker / manajemen proses | `titan-pm` |
| Registri metrik, riwayat, dan ekspor teks opsional | `titan-metrics` |
| Kanal notifikasi dan kontrak ekstensi | `titan-notifications` |
| Penemuan layanan (service discovery) | `titan-discovery` |
| Event bus dalam proses | `titan-events` |
| Autentikasi browser lintas tab | `netron-browser` + `AuthenticationClient` |
| React hooks untuk RPC | `netron-react` |
| Sistem desain UI | `prism` |

**Ini adalah stack yang lengkap.** Jalankan di bawah process
supervisor mana pun: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan hanyalah sebuah proses Node.

## Apa yang ditambahkan Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` adalah **platform tingkat lebih tinggi yang bersifat opsional**
yang **menggunakan Titan secara internal** (Omnitron sendiri adalah aplikasi Titan)
dan **mengawasi aplikasi Titan lainnya**.

Menambahkan, **di atas** apa yang sudah diberikan Titan kepada Anda:

| Kapabilitas | Fungsinya |
| ----------- | --------- |
| **Supervisi** | Dalam mode residen, owner mengelola aplikasi dan guardian mengawasi backend. [Batas peran](../omnitron/architecture.md#component-map) |
| **Siklus hidup multi-aplikasi** | `omnitron up` menjalankan armada aplikasi Titan dengan urutan deklaratif (`dependsOn`) |
| **75+ subperintah CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` untuk aplikasi apa pun |
| **Konsol web (Omnitron Console)** | UI React + Vite + Prism: dasbor, log, metrik, trace, tampilan armada, MCP — di `http://localhost:9800` |
| **20+ layanan RPC manajemen** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastruktur deklaratif** | `omnitronConfig` per aplikasi mendeklarasikan Postgres/Redis/S3/daemon kustom; reconciler menyediakan via Docker (dev) atau hook bare-metal (prod) |
| **Model Proyek + Stack** | Banyak proyek × banyak lingkungan (dev/staging/prod) diawasi secara berdampingan |
| **Mode klaster** | Multi-node dengan pemilihan pemimpin Raft yang disederhanakan + replikasi state |
| **Armada (Fleet)** | Inventaris daemon jarak jauh + operasi lintas node |
| **Hot reload di dev** | File watcher membangun ulang + me-restart aplikasi saat file disimpan |
| **Agregasi log per aplikasi** | Rotasi, retensi, kueri terstruktur — `omnitron logs api -f -g error -l warn` |
| **State persisten** | Rilis yang dipilih dan penghentian administratif tetap bertahan saat daemon di-restart. [Manajemen stack](../omnitron/cli.md#stack-management) |
| **Penyimpanan rahasia terenkripsi** | `omnitron secret set/get/list/delete` dengan enkripsi saat tersimpan (at-rest) |
| **Layanan pencadangan** | `omnitron backup create/restore` untuk database terkelola |
| **Alur kerja deployment** | [Pratinjau dan verifikasi rilis](../deployment/index.md#preview-the-change) untuk stack terdaftar |
| **Pipeline CI/CD** | Definisi + eksekusi pipeline bawaan (first-class) |
| **Integrasi Kubernetes** | `omnitron k8s pods/deploy scale` dari CLI yang sama |
| **Inventaris node + pemantau kesehatan** | Pemeriksaan kesehatan berbasis SSH, bilah uptime 90 hari |
| **Server MCP untuk agen AI** | `omnitron kb mcp` mengekspos ~40 tool bertipe ke agen |
| **Basis pengetahuan (Knowledge base)** | Pencarian hibrida full-text + semantik pada basis kode |
| **API gateway** | Gateway OpenResty opsional dengan mode pemeliharaan Lua |
| **Layanan tersembunyi Tor** | Eksposur `.onion` opsional untuk antarmuka operator |

Ini bukan "Titan dengan tambahan fitur" — melainkan platform terpisah yang
kebetulan *menggunakan* Titan sebagai substrat runtime-nya.

## Kapan Anda membutuhkan Omnitron {#when-you-need-omnitron}

Gunakan Omnitron ketika **salah satu** dari kondisi berikut berlaku:

- **≥ 2 aplikasi Titan** yang perlu dijalankan, dihentikan, dan diinspeksi secara bersamaan.
- **Multi-lingkungan** — stack dev / staging / prod pada
  host yang sama tanpa orkestrasi kontainer.
- **Armada multi-node** — mengoordinasikan aplikasi lintas mesin dari
  satu antarmuka operator.
- **Konsol web** — Anda menginginkan UI untuk operasional, bukan sekadar CLI.
- **Infrastruktur deklaratif** — `omnitronConfig: { database: true,
  redis: true, s3: true }` dan tidak perlu memikirkan provisioning secara manual.
- **Integrasi agen AI** — `omnitron kb mcp` agar agen dapat
  mengendalikan platform.
- **RBAC tingkat operator** — tiga peran (viewer / operator /
  admin) di atas autentikasi pengguna aplikasi Anda.

## Kapan Anda tidak membutuhkannya {#when-you-dont}

Omnitron adalah **berlebihan (overkill)** untuk:

- **Satu aplikasi Titan** yang berjalan di satu mesin — `node dist/main.js`
  sudah cukup.
- **Sudah terkontainerisasi** — jika Docker Compose / Kubernetes /
  Fly adalah supervisor Anda, supervisi Omnitron akan tumpang tindih. Jalankan
  aplikasi Titan langsung di dalam kontainer.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Daemon Omnitron mengasumsikan Node + Unix socket;
  tidak cocok untuk runtime ini.
- **Microservice tujuan tunggal** — satu tim, satu layanan, satu
  deployment. Overhead framework-nya tidak sepadan.
- **Proyek yang lebih kecil (≤ 2 aplikasi, satu tim)** — Titan +
  process manager pilihan Anda jauh lebih sederhana.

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
tetap bekerja; klien tetap berjalan tanpa modifikasi.

### Lepas Omnitron nanti {#drop-omnitron-later}

Sama mudahnya saat dibalik: ganti `omnitron up` dengan `node
dist/main.js` (menggunakan boot gaya `main.ts` asli) atau dengan
orkestrator kontainer Anda. Titan tetap berjalan.

## Perbandingan biaya {#cost-comparison}

| Aspek | Titan saja | Titan + Omnitron |
| ----- | ---------- | ---------------- |
| Ukuran bundle saat runtime | ~5–15 MB residen per aplikasi | + daemon ~50 MB |
| Waktu boot | Hitungan detik (tergantung modul) | + daemon ~1–2 dtk |
| Kurva belajar operator | Baca dokumentasi Titan | Baca dokumentasi Titan + CLI Omnitron |
| Permukaan operasional | Process manager + hosting DB/Redis | Daemon + UI operasional |
| Hot-reload dev | `tsx watch` / `nodemon` | Bawaan di `omnitron up` |
| Agregasi log | stdout → log shipper | Ring buffer bawaan + rotasi |
| Supervisi multi-aplikasi | Orkestrator kontainer Anda | Bawaan |
| Manajemen konfigurasi | `omnitron.config.ts` tidak diperlukan | `omnitron.config.ts` mendeklarasikan ekosistem |

## Cakupan dokumentasi untuk masing-masing {#what-the-docs-cover-for-each}

| Bagian | Lapisan |
| ------ | ------- |
| [Ikhtisar Titan](../titan/overview.md) | Inti Titan |
| [Modul Titan](../titan/modules) | Paket modul resmi — semuanya dapat digunakan tanpa Omnitron |
| [Frontend / Netron](../frontend/netron) | Sisi browser; bekerja baik jika backend berupa Titan saja maupun diawasi Omnitron |
| [Ikhtisar Omnitron](../omnitron/overview.md) | Khusus Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | 75+ perintah — hanya relevan jika Anda menggunakan Omnitron |
| [Panduan deployment](../deployment) | Kedua lapisan — jalur instalasi untuk Titan saja dan yang diawasi Omnitron |
| [Tutorial](../tutorial) | Membangun dengan Titan; langkah terakhir menambahkan Docker (tanpa Omnitron) |

## Angka nyata {#real-numbers}

Proyek kecil (satu aplikasi Titan, satu Postgres, dua
rute HTTP):

| Konfigurasi | RAM | Waktu boot | Baris konfigurasi |
| ----------- | --- | ---------- | ----------------- |
| Titan saja, `node dist/main.js` | ~80 MB | 1.5 dtk | ~15 baris (`main.ts`) |
| Titan + daemon Omnitron | ~130 MB (80 + 50 daemon) | 2.5 dtk | + 20 baris (`omnitron.config.ts` + `bootstrap.ts`) |

Untuk 1 aplikasi: rasionya kurang bagus. Untuk 5 aplikasi: daemon yang sama, total ~150 MB
dibandingkan 5 × 80 = 400 MB jika supervisi setiap aplikasi
diduplikasi.

## Ringkasan (TL;DR) {#tldr}

**Titan adalah framework-nya. Anda kemungkinan besar membutuhkannya.**

**Omnitron adalah platform-nya. Kemungkinan Anda tidak membutuhkannya — sampai Anda benar-benar butuh.**

| Kondisi Anda… | Gunakan |
| ------------- | ------- |
| Satu aplikasi Titan | Titan saja + process manager Anda |
| 2–5 aplikasi Titan dalam satu repo | Titan + (PM2 atau Docker Compose atau Omnitron) |
| Multi-lingkungan / multi-node | Omnitron |
| Butuh UI operasional + CLI + MCP untuk agen | Omnitron |
| Edge / serverless | Titan saja (Omnitron tidak cocok) |
| Skala terbesar yang memungkinkan | Titan + Kubernetes (Omnitron opsional di dalam k8s) |

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — cara Titan menyusun komponennya
- [Prinsip](./principles.md) — aturan di balik kedua lapisan
- [Perbandingan](../comparison.md) — perbandingan keseluruhan stack terhadap alternatif lain
- [Ikhtisar Omnitron](../omnitron/overview.md) — jika Anda sudah memutuskan ingin menggunakan Omnitron
- [Deployment](../deployment) — cara merilis aplikasi dengan kedua pendekatan
