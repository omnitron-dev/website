---
sidebar_position: 1
id: "id/omnitron/overview"
slug: "/id/docs/omnitron/overview"
title: "Ikhtisar operasi"
description: "Gunakan supervisor untuk menjalankan proyek, mengelola node, mengotomatiskan pekerjaan, dan memulihkan aplikasi di infrastruktur yang Anda kendalikan."
locale: "id"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Beroperasi dengan Omnitron {#operating-with-omnitron}

Supervisor Omnitron mengelola proyek, proses, rilis, dan infrastruktur pada mesin yang Anda kendalikan. CLI, Console, dan integrasi agennya menggunakan control plane yang sama. Aplikasi Titan juga dapat berjalan langsung di bawah Node.js. [Tanggung jawab runtime dan supervisor](../foundations/titan-vs-omnitron.md)

Dalam mode resident, backend, owner, dan guardian memiliki tugas yang terpisah. [Arsitektur berilustrasi](./architecture.md) menelusuri sebuah perintah melewati komponen-komponen tersebut, menjelaskan kolom eksekusi Console, dan menunjukkan bagaimana node membentuk armada privat. [Panduan kepemilikan](../foundations/privacy.md) menjelaskan batasan data.

[Registry mengizinkan pembacaan publik](../getting-started/package-registry.md#access). Untuk instalasi global, sertakan registry secara eksplisit.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jika Anda sudah memiliki controller yang berjalan, mulailah dengan [pemeriksaan status read-only](./cli.md#check-a-running-node). Pada instalasi baru, tinjau konfigurasinya sebelum menjalankan `omnitron up`. Menjalankan daemon juga dapat meluncurkan stack yang telah dikonfigurasi.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Saat [konsol web](./console.md) berjalan, gunakan `omnitron webapp open` untuk membukanya. Untuk memantau entri log baru, tambahkan `--follow` pada perintah logs.

## Apa yang Anda dapatkan {#what-you-get}

| Lapisan | Tanggung jawab |
| ------- | -------------- |
| **CLI** | Satu titik masuk `omnitron` untuk aplikasi, stack, deployment, infrastruktur, diagnostik, dan pembaruan backend. |
| **Daemon** | Control plane Netron bertipe dengan state lokal yang persisten. Mode coupled memiliki aplikasi secara langsung; mode resident menyimpannya dalam owner independen. |
| **Orchestrator** | Pipeline peluncuran per aplikasi: kompilasi TS / muat modul / fork proses / hubungkan DI / mulai lifecycle / pantau file di dev |
| **Pohon proses** | Satu proses OS per `IProcessEntry` yang Anda deklarasikan; ≥ 1 instance per proses; restart otomatis dengan exponential backoff |
| **Layanan** | RPC daemon yang dilindungi peran untuk autentikasi, deployment, inventaris armada, secret, infrastruktur, dan diagnostik. Ketersediaan bergantung pada peran daemon. |
| **Agent Studio** | Hubungkan adapter ke ruang proyek, tugaskan pekerjaan, dan simpan catatan bersama. [Bekerja dengan tim](./studio.md#team-room) |
| **Flows** | Pratinjau event, tinjau revisi graf, dan periksa pengirimannya. [Membangun pemantau ruang disk](./flows.md#disk-space) |
| **Webapp** | Konsol single-page React + Vite — permukaan RPC yang sama; berada di `apps/omnitron/webapp/` |
| **Infrastruktur** | Menyediakan kontainer Postgres / Redis / kompatibel-S3 / kustom melalui Docker (dev) atau hook bare-metal (prod) |
| **MCP** | Permukaan Model Context Protocol bawaan — memungkinkan agen (asisten IDE, bot CI) membaca state dan memicu operasi |

## Kapan menggunakan Omnitron {#when-you-reach-for-omnitron}

- **Menjalankan proyek.** Daftarkan repositori, pilih aplikasinya, dan deklarasikan stack untuk setiap lingkungan. [Proyek dan stack](./projects.md)
- **Mengelola node atau armada.** Ikuti perintah lifecycle melewati backend dan owner, lalu periksa host yang benar-benar menjalankannya. [Arsitektur node](./architecture.md)
- **Mendelegasikan atau mengotomatiskan pekerjaan.** Berikan tim proyek tugas dengan batasan jelas di [Studio](./studio.md#team-room), atau hubungkan event host ke [flow](./flows.md) yang ditinjau secara eksplisit.
- **Menyelidiki kegagalan.** [Telusuri peringatan kesehatan di Console](./console.md#read-a-warning) dan bandingkan aplikasi dengan observasi terbarunya. [Diagnostik operasional](./diagnostics.md)

## Model mental {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Diagram tersebut menampilkan **mode resident**: owner mempertahankan aplikasi sementara guardian menggantikan backend. Dalam mode coupled bawaan, backend juga memegang lifecycle aplikasi. Berpindah dari mode coupled ke resident memerlukan restart aplikasi awal; handoff backend yang kompatibel berikutnya dapat mempertahankan proses-proses tersebut. Lihat [penggantian backend](./backend-handoff.md).

Pemanggilan CLI biasa adalah klien RPC berumur pendek. Perintah follow dan watch menjaga koneksi atau loop polling selama dibutuhkan oleh operator.

## Tata letak sistem file {#filesystem-layout}

Secara default, Omnitron menyimpan file control-plane miliknya di `~/.omnitron/`. `OMNITRON_HOME` memilih direktori instance lain. Berikut adalah tata letak pilihannya:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket manajemen privat
- `daemon.pid` — Identitas proses backend
- `data/`
  - `daemon-state.db` — Registry, brankas secret terenkripsi (`state_kv`), intensi eksekusi, dan state persisten
  - `application-logs.sqlite` — Jurnal pengiriman log aplikasi
  - `backend-logs.sqlite` — Jurnal pengiriman log backend
- `runtime/`
  - `releases/` — Runtime backend terverifikasi dan terinstal
- `execution/` — File kontrol owner resident dan guardian
- `secrets.enc` — File impor secret sekali pakai warisan (dimigrasi ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Error backend
- `projects/` — State proyek dan stack, termasuk arsip log aplikasi
- `backups/` — Dump basis data dan arsip resource yang ditangkap
:::

Penyimpanan state saat ini adalah SQLite; `state.json` hanya merupakan sumber impor untuk instalasi lama. Pencadangan menggunakan `backups/` di bawah `OMNITRON_HOME` yang dipilih; tidak ada pengaturan direktori cadangan terpisah. Build proyek, volume kontainer, dan definisi layanan native memiliki lokasinya masing-masing. [Panduan observabilitas](./observability.md#putting-it-together--what-the-daemon-stores) membedakan penyimpanan kueri dari jurnal pengiriman dan arsip log.

## Endpoint bawaan {#default-endpoints}

| Plane | Endpoint | Tujuan |
| ----- | -------- | ------ |
| Manajemen | `unix://~/.omnitron/daemon.sock` (mode `0o600`, khusus pemilik) | CLI ↔ daemon — layanan `OmnitronDaemon` + layanan bawaan lainnya |
| TCP | `tcp://127.0.0.1:9700` secara default | RPC daemon terautentikasi; konfigurasikan alamat bind untuk akses jarak jauh |
| Console | `http://localhost:9800` secara default | Antarmuka browser; endpoint publikasi dan backend mengikuti gateway yang dikonfigurasi |

Unix socket adalah **batas kepercayaan (trust boundary)** — izin file khusus pemilik membuat panggilan CLI lokal menggunakan autentikasi implisit. TCP dan HTTP memerlukan JWT.

## `omnitron.config.ts` minimal {#a-minimal-omnitronconfigts}

Satu-satunya file konfigurasi di root repo:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

File `bootstrap.ts` setiap aplikasi mengekspor `defineSystem(...)` yang mendeklarasikan **proses** (satu proses OS per `IProcessEntry`).

## Cara aplikasi diluncurkan {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Setiap `IProcessEntry` yang dideklarasikan dalam `defineSystem(...)` menjadi tepat satu fork (atau sebuah pool ketika `instances > 1`). Child process **hanya** mengimpor file modul tersebut — tanpa memuat ulang bootstrap sepenuhnya — sehingga dependensi tetap terisolasi per proses.

## Multi-proyek / multi-stack {#multi-project--multi-stack}

Sebuah **proyek** memiliki satu atau lebih **stack**. Setiap stack memilih konfigurasi aplikasi, infrastruktur, dan penempatan untuk suatu lingkungan:

| Proyek | Stack | Aplikasi |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Perintah yang mengenali stack (`omnitron stack status <project> <stack>`) beroperasi pada stack tersebut. Lingkungan dapat berbagi node atau menargetkan node yang berbeda; semuanya tetap menjadi konfigurasi dari proyek yang sama. Lihat [proyek dan stack](./projects.md) untuk perintah penempatan dan lifecycle.

## Observabilitas bawaan {#built-in-observability}

Supervisor menangkap state dan output proses. Sinyal tambahan bergantung pada instrumentasi aplikasi dan collector yang dikonfigurasi:

| Sinyal | Lokasi |
| ------ | ------ |
| Output aplikasi dan log terstruktur | Penangkapan persisten dan file terotasi per aplikasi; lihat [log](./observability.md#logs) |
| Metrik per proses | diagregasi oleh daemon, diekspos melalui RPC + teks Prometheus |
| Health probe | Pemeriksaan yang disediakan aplikasi dan readiness probe yang dideklarasikan |
| Pelacakan crash | Jumlah restart, error terakhir, status backoff |
| Trace terdistribusi | Pelacakan aplikasi dan collector yang dikonfigurasi |

Baik CLI maupun webapp membaca semuanya melalui daemon — tidak ada agen metrik terpisah yang perlu di-deploy.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Console adalah SPA React + Vite + MUI yang berada di `apps/omnitron/webapp/` dan berkomunikasi dengan daemon melalui integrasi `@omnitron-dev/netron-react` serta klien browser. Fitur yang tersedia meliputi:

- Tampilan proyek + stack dengan kartu status per aplikasi
- Aliran log langsung dengan penyaringan
- Grafik metrik (CPU / RSS / event-loop lag / latensi RPC)
- Health probe dan riwayat restart
- Inventaris infrastruktur (kontainer Docker)
- Editor secret (terhadap penyimpanan terenkripsi daemon)
- Tampilan armada di seluruh daemon jarak jauh

Paket yang dipublikasikan sudah menyertakan aset Console. `omnitron webapp start` merekonsiliasi gateway yang melayani; `omnitron webapp open` membuka alamat yang dikonfigurasi. `omnitron webapp build` ditujukan untuk checkout kode sumber. Untuk pengembangan, jalankan `pnpm dev` di `apps/omnitron/webapp/` untuk server pengembangan Vite dengan HMR.

→ Referensi webapp lengkap: [console](./console.md).

## Kompatibilitas {#compatibility}

| Komponen | Persyaratan |
| -------- | ----------- |
| Node.js | Gunakan runtime yang didukung dari [referensi kompatibilitas](../reference/compatibility.md); dependensi native dikualifikasi untuk Node dan OS target |
| OS | macOS, Linux. Windows berfungsi untuk perintah CLI + non-supervisor; daemon mengasumsikan Unix socket |
| Docker | Diperlukan untuk perintah `infra` (penyediaan Postgres / Redis / dll.) |
| Bun / Deno | Aplikasi dapat berjalan di Bun/Deno secara terpisah, tetapi daemon mengharapkan Node |

## Langkah selanjutnya {#where-to-go-next}

- **Pendalaman arsitektur:** [Arsitektur](./architecture.md) — setiap komponen, setiap plane, setiap aliran data.
- **Referensi CLI:** [CLI](./cli.md) — setiap perintah, setiap flag.
- **Internal daemon:** [Daemon](./daemon.md) — PID, state-store, scheduler, lifecycle.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — bootstrap, file watcher, dependency resolver.
- **Layanan RPC:** [Referensi layanan](./services-reference.md) — semua layanan bawaan dan metodenya.
- **UI Console:** [Console](./console.md).
