---
sidebar_position: 4
id: "id/foundations/titan-vs-omnitron"
slug: "/id/docs/foundations/titan-vs-omnitron"
title: "Perbandingan Titan dan Omnitron"
description: "Titan berjalan secara mandiri. Omnitron adalah platform tingkat lebih tinggi yang bersifat opsional dan dibangun di atasnya."
locale: "id"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Perbandingan Titan dan Omnitron {#titan-vs-omnitron}

Keduanya adalah **dua lapisan yang berbeda**. Sebagian besar proyek menggunakan **Titan saja** — karena Titan sudah merupakan framework backend yang lengkap. **Omnitron bersifat opsional (opt-in)** — platform tingkat lebih tinggi yang melakukan supervisi, deployment, dan pengoperasian banyak aplikasi Titan secara bersamaan.

Halaman ini memetakan batasannya secara tepat agar Anda tahu apa yang perlu dipasang dan apa yang dapat dilewati.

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

**Omnitron = operator.** Melakukan supervisi banyak backend, menyediakan UI operator / CLI / antarmuka agen.

## Titan saja (tanpa Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` adalah **framework backend yang mandiri**. Anda dapat membangun layanan produksi yang lengkap hanya dengan Titan + modul yang Anda butuhkan. Tanpa daemon, tanpa runtime tambahan, tanpa overhead operator — cukup sebuah proses Node.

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

| Fitur | Sumber |
| ----- | ------ |
| Decorator DI | inti Titan |
| **Netron RPC sisi server** dengan keempat transport (HTTP/WS/TCP/Unix) | inti Titan (subpath exports: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware autentikasi sisi server (JWT, konteks RLS, rate-limit) | inti Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routing sisi server multi-backend | inti Titan (`titan/netron/multi-backend`) |
| Sistem modul | inti Titan |
| Lifecycle hooks (`onInit` / `onStart` / `onStop` / `onDestroy`) | inti Titan |
| Graceful shutdown | inti Titan |
| Validasi | inti Titan + zod |
| Error bertipe melalui jaringan | inti Titan |
| Pencatatan log terstruktur | `LoggerModule` (bawaan) |
| Konfigurasi tervalidasi skema | `ConfigModule` (bawaan) |
| Autentikasi JWT + JWKS | `titan-auth` |
| Database + RLS + migrasi | `titan-database` |
| Cache multi-tingkat | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Health probe untuk k8s | `titan-health` |
| Distributed lock | `titan-lock` |
| Pembatasan laju (rate limiting) | `titan-ratelimit` |
| Worker pool / manajemen proses | `titan-pm` |
| Registri metrik, riwayat, dan ekspor teks opsional | `titan-metrics` |
| Kanal notifikasi dan kontrak ekstensi | `titan-notifications` |
| Service discovery | `titan-discovery` |
| Event bus dalam proses | `titan-events` |
| Klien Redis terkelola | `titan-redis` |
| Penyimpanan objek lokal & S3 | `titan-storage` |
| SMTP mailer & SQL outbox | `titan-mailer` |
| Layanan dokumen & adaptor MCP | `titan-lumen` |
| Relay telemetri berbasis WAL | `titan-telemetry-relay` |
| Autentikasi browser lintas tab | `netron-browser` + `AuthenticationClient` |
| React hooks untuk RPC | `netron-react` |
| Sistem desain UI | `prism` |

**Ini adalah stack yang lengkap.** Jalankan di bawah process supervisor apa pun: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan hanyalah sebuah proses Node.

## Apa yang ditambahkan Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` adalah **platform tingkat lebih tinggi yang bersifat opsional** yang **menggunakan Titan secara internal** (Omnitron sendiri adalah aplikasi Titan) dan **melakukan supervisi aplikasi Titan lainnya**.

Menambahkan, **di atas** apa yang sudah diberikan Titan kepada Anda:

| Kapabilitas | Fungsi |
| ----------- | ------ |
| **Supervisi** | Dalam mode residen, owner mengelola aplikasi dan guardian melakukan supervisi terhadap backend. [Batasan peran](../omnitron/architecture.md#component-map) |
| **Siklus hidup multi-aplikasi** | `omnitron up` menjalankan armada aplikasi Titan dengan urutan deklaratif (`dependsOn`) |
| **75+ subperintah CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` untuk aplikasi apa pun |
| **Konsol web (Omnitron Console)** | UI React + Vite + Prism: dasbor, log, metrik, trace, tampilan fleet, MCP — di `http://localhost:9800` |
| **20+ layanan RPC manajemen** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastruktur deklaratif** | `omnitronConfig` per aplikasi mendeklarasikan Postgres/Redis/S3/custom-daemons; reconciler melakukan provisi via Docker (dev) atau bare-metal hooks (prod) |
| **Model Project + Stack** | Banyak proyek × banyak lingkungan (dev/staging/prod) disupervisi berdampingan |
| **Mode klaster** | Multi-node dengan pemilihan leader berbasis lease PostgreSQL (`leaseTtlMs` 15 dtk, `heartbeatInterval` 2 dtk) + replikasi status |
| **Fleet** | Inventaris daemon jarak jauh + operasi lintas node |
| **Hot reload saat pengembangan** | File watcher membangun ulang + memulai ulang aplikasi saat berkas disimpan |
| **Agregasi log per aplikasi** | Rotasi, retensi, kueri terstruktur — `omnitron logs api -f -g error -l warn` |
| **Status persisten** | Rilis yang dipilih dan penghentian administratif tetap bertahan saat daemon dimulai ulang. [Manajemen stack](../omnitron/cli.md#stack-management) |
| **Penyimpanan rahasia terenkripsi** | `omnitron secret set/get/list/delete` dengan enkripsi at-rest |
| **Layanan pencadangan** | `omnitron backup create/restore` untuk database terkelola |
| **Alur kerja deployment** | [Pratinjau dan verifikasi rilis](../deployment/index.md#preview-the-change) untuk stack yang terdaftar |
| **Pipeline CI/CD** | Definisi + eksekusi pipeline kelas satu |
| **Integrasi Kubernetes** | `omnitron k8s pods/deploy scale` dari CLI yang sama |
| **Inventaris node + pemantau kesehatan** | Pemeriksaan kesehatan berbasis SSH, bilah uptime 90 hari |
| **Server MCP untuk agen AI** | `omnitron kb mcp` mengekspos 60 tool bertipe (49 tool daemon + 11 tool KB) untuk agen |
| **Basis pengetahuan** | Pencarian hibrida full-text + semantik pada basis kode |
| **API gateway** | Gateway OpenResty opsional dengan mode pemeliharaan Lua |
| **Layanan tersembunyi Tor** | Eksposur `.onion` opsional untuk antarmuka operator |

Ini bukan "Titan dengan tambahan" — ini adalah platform terpisah yang kebetulan *menggunakan* Titan sebagai substrat runtime-nya.

## Kapan Anda membutuhkan Omnitron {#when-you-need-omnitron}

Gunakan Omnitron ketika **salah satu** kondisi berikut berlaku:

- **≥ 2 aplikasi Titan** yang perlu dijalankan, dihentikan, dan diinspeksi bersama-sama.
- **Multi-lingkungan** — stack dev / staging / prod pada host yang sama tanpa orkestrasi kontainer.
- **Armada multi-node** — mengoordinasikan aplikasi di berbagai mesin dari satu antarmuka operator.
- **Konsol web** — Anda menginginkan UI untuk operasional, bukan sekadar CLI.
- **Infrastruktur deklaratif** — `omnitronConfig: { database: true, redis: true, s3: true }` dan tidak perlu memikirkan provisi secara manual.
- **Integrasi agen AI** — `omnitron kb mcp` agar agen dapat mengoperasikan platform.
- **RBAC tingkat operator** — tiga peran (viewer / operator / admin) di atas autentikasi pengguna aplikasi Anda.

## Kapan Anda tidak membutuhkannya {#when-you-dont}

Omnitron **berlebihan** untuk:

- **Aplikasi Titan tunggal** yang berjalan di satu mesin — `node dist/main.js` sudah cukup.
- **Sudah terkontainerisasi** — jika Docker Compose / Kubernetes / Fly menjadi supervisor Anda, supervisi Omnitron akan tumpang tindih. Jalankan aplikasi Titan langsung di dalam kontainer.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Daemon Omnitron mengasumsikan Node + Unix socket; tidak cocok untuk runtime ini.
- **Microservice bertujuan tunggal** — satu tim, satu layanan, satu deploy. Overhead framework tidak sepadan.
- **Proyek lebih kecil (≤ 2 aplikasi, satu tim)** — Titan + process manager pilihan Anda lebih sederhana.

## Jalur migrasi {#migration-paths}

### Mulai dengan Titan saja {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Tambahkan Omnitron nanti {#add-omnitron-later}

Aplikasi Titan yang sama **berjalan tanpa perubahan** di bawah Omnitron. Cukup tambahkan konfigurasi ekosistem:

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

Sumber kode aplikasi Titan — `@Service`, `@Module`, `@Public`, logika bisnis, modul — **tidak berubah**. Endpoint Netron yang sama tetap berfungsi; klien tetap bekerja tanpa modifikasi.

### Lepas Omnitron nanti {#drop-omnitron-later}

Sama mudahnya saat dibalik: ganti `omnitron up` dengan `node dist/main.js` (menggunakan boot bergaya `main.ts` awal) atau dengan orkestrator kontainer Anda. Titan tetap berjalan.

## Perbandingan biaya {#cost-comparison}

| Aspek | Titan saja | Titan + Omnitron |
| ----- | ---------- | ---------------- |
| Ukuran bundle saat runtime | ~5–15 MB residen per aplikasi | + daemon ~50 MB |
| Waktu boot | Hitungan detik (bergantung pada modul) | + daemon ~1–2 dtk |
| Kurva belajar operator | Baca dokumentasi Titan | Baca Titan + CLI Omnitron |
| Antarmuka operasional | Process manager + hosting DB/Redis | Daemon + UI operasional |
| Hot-reload saat pengembangan | `tsx watch` / `nodemon` | Bawaan di `omnitron up` |
| Agregasi log | stdout → log shipper | Ring buffer + rotasi bawaan |
| Supervisi multi-aplikasi | Orkestrator kontainer Anda | Bawaan |
| Manajemen konfigurasi | `omnitron.config.ts` tidak diperlukan | `omnitron.config.ts` mendeklarasikan ekosistem |

## Cakupan dokumentasi untuk masing-masing {#what-the-docs-cover-for-each}

| Bagian | Lapisan |
| ------ | ------- |
| [Ikhtisar Titan](../titan/overview.md) | Inti Titan |
| [Modul Titan](../titan/modules) | Paket modul resmi — semuanya dapat digunakan tanpa Omnitron |
| [Frontend / Netron](../frontend/netron) | Sisi browser; berfungsi baik saat backend menggunakan Titan saja maupun disupervisi Omnitron |
| [Ikhtisar Omnitron](../omnitron/overview.md) | Khusus Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | 75+ perintah — hanya relevan jika Anda menggunakan Omnitron |
| [Panduan deployment](../deployment) | Kedua lapisan — jalur instalasi untuk Titan saja dan yang disupervisi Omnitron |
| [Tutorial](../tutorial) | Membangun dengan Titan; langkah terakhir melakukan deploy dengan Docker Compose dan menggunakan `@omnitron-dev/omnitron/migration` untuk migrasi mandiri (tanpa daemon Omnitron) |

## Angka nyata {#real-numbers}

Garis dasar ilustratif untuk proyek kecil (satu aplikasi Titan, satu Postgres, dua rute HTTP — ukur beban kerja dan perangkat keras Anda sendiri sebelum menentukan kapasitas):

| Pengaturan | Perkiraan RAM | Perkiraan waktu boot | Baris konfigurasi |
| ---------- | ------------- | -------------------- | ----------------- |
| Titan saja, `node dist/main.js` | ~80 MB | ~1.5 dtk | ~15 baris (`main.ts`) |
| Titan + daemon Omnitron | ~130 MB (aplikasi + daemon) | ~2.5 dtk | + 20 baris (`omnitron.config.ts` + `bootstrap.ts`) |

Untuk satu aplikasi, overhead daemon cukup terasa; di banyak aplikasi pada satu host, satu daemon melakukan supervisi seluruh aplikasi bersama-sama alih-alih menduplikasi supervisi per layanan.

## Ringkasan (TL;DR) {#tldr}

**Titan adalah framework-nya. Kemungkinan besar Anda membutuhkannya.**

**Omnitron adalah platform-nya. Kemungkinan besar Anda belum membutuhkannya — sampai suatu saat Anda membutuhkannya.**

| Kondisi Anda… | Gunakan |
| ------------- | ------- |
| Satu aplikasi Titan | Titan saja + process manager Anda |
| 2–5 aplikasi Titan dalam satu repo | Titan + (PM2 atau Docker Compose atau Omnitron) |
| Multi-lingkungan / multi-node | Omnitron |
| Membutuhkan UI ops + CLI + MCP untuk agen | Omnitron |
| Edge / serverless | Titan saja (Omnitron tidak cocok) |
| Skala sebesar mungkin | Titan + Kubernetes (Omnitron opsional di dalam k8s) |

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — cara Titan disusun
- [Prinsip](./principles.md) — aturan di balik kedua lapisan
- [Perbandingan](../comparison.md) — perbandingan seluruh stack terhadap alternatif lain
- [Ikhtisar Omnitron](../omnitron/overview.md) — jika Anda telah memutuskan ingin menggunakan Omnitron
- [Deployment](../deployment) — cara melakukan rilis dengan kedua pendekatan
