---
sidebar_position: 1
id: "id/omnitron/overview"
slug: "/id/docs/omnitron/overview"
title: "Ikhtisar operasi"
description: "Gunakan supervisor untuk menjalankan proyek, mengelola node, mengotomatisasi pekerjaan, dan memulihkan aplikasi pada infrastruktur yang Anda kendalikan."
locale: "id"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Beroperasi dengan Omnitron {#operating-with-omnitron}

Supervisor Omnitron mengelola proyek, proses, rilis, dan infrastruktur pada mesin yang Anda kendalikan. CLI, Console, dan integrasi agennya menggunakan bidang kendali yang sama. Aplikasi Titan juga dapat berjalan langsung di bawah Node.js. [Tanggung jawab runtime dan supervisor](../foundations/titan-vs-omnitron.md)

Dalam mode residen, backend, owner, dan guardian memiliki tugas terpisah.
[Arsitektur berilustrasi](./architecture.md) menelusuri perintah melalui ketiganya,
menjelaskan bidang eksekusi Console, dan menunjukkan bagaimana node membentuk armada privat.
[Panduan kepemilikan](../foundations/privacy.md) menjelaskan batasan data.

[Registri mengizinkan pembacaan publik](../getting-started/package-registry.md#access). Untuk instalasi global, teruskan registri secara eksplisit.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jika Anda sudah memiliki pengendali yang berjalan, mulailah dengan [pemeriksaan
status baca-saja](./cli.md#check-a-running-node). Pada instalasi baru, tinjau
konfigurasinya sebelum menjalankan `omnitron up`. Memulai daemon juga
dapat meluncurkan stack yang telah dikonfigurasi.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Saat [konsol web](./console.md) berjalan, gunakan `omnitron webapp open`
untuk membukanya. Untuk memantau entri log baru, tambahkan `--follow` ke perintah logs.

## Yang Anda dapatkan {#what-you-get}

| Lapisan | Tanggung jawab |
| ------- | -------------- |
| **CLI** | Satu titik masuk `omnitron` untuk aplikasi, stack, deployment, infrastruktur, diagnostik, dan pembaruan backend. |
| **Daemon** | Bidang kendali Netron bertipe dengan state lokal yang tahan lama. Mode terkopel memiliki aplikasi secara langsung; mode residen menyimpannya dalam owner yang independen. |
| **Orchestrator** | Pipeline peluncuran per aplikasi: kompilasi TS / pemuatan modul / fork proses / penghubungan DI / memulai siklus hidup / pemantauan berkas di lingkungan dev |
| **Process tree** | Satu proses OS per `IProcessEntry` yang Anda deklarasikan; ≥ 1 instans per proses; restart otomatis dengan exponential backoff |
| **Services** | RPC daemon yang dilindungi peran untuk autentikasi, deployment, inventaris armada, rahasia, infrastruktur, dan diagnostik. Ketersediaan bergantung pada peran daemon. |
| **Agent Studio** | Menghubungkan adaptor ke ruang proyek, menugaskan pekerjaan, dan menyimpan catatan bersama. [Bekerja dengan tim](./studio.md#team-room) |
| **Flows** | Mempratinjau event, meninjau revisi grafik, dan memeriksa pengirimannya. [Membangun pemantau ruang disk](./flows.md#disk-space) |
| **Webapp** | Konsol single-page React + Vite — permukaan RPC yang sama; berada di `apps/omnitron/webapp/` |
| **Infrastructure** | Menyediakan kontainer Postgres / Redis / kompatibel S3 / kustom melalui Docker (dev) atau hook bare-metal (prod) |
| **MCP** | Permukaan Model Context Protocol bawaan — memungkinkan agen (asisten IDE, bot CI) membaca state dan memicu operasi |

## Kapan menggunakan Omnitron {#when-you-reach-for-omnitron}

- **Menjalankan proyek.** Daftarkan repositori, pilih aplikasinya, dan deklarasikan stack untuk setiap lingkungan. [Proyek dan stack](./projects.md)
- **Mengelola node atau armada.** Ikuti perintah siklus hidup melalui backend dan owner, lalu periksa host yang benar-benar menjalankannya. [Arsitektur node](./architecture.md)
- **Mendelegasikan atau mengotomatisasi pekerjaan.** Berikan tugas berbatas kepada tim proyek di [Studio](./studio.md#team-room), atau hubungkan event host ke [flow](./flows.md) yang ditinjau secara eksplisit.
- **Menyelidiki kegagalan.** [Lacak peringatan kesehatan di Console](./console.md#read-a-warning) dan bandingkan aplikasi dengan pengamatan terbarunya. [Diagnostik operasional](./diagnostics.md)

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

Diagram ini menunjukkan **mode residen**: owner mempertahankan aplikasi sementara
guardian menggantikan backend. Dalam mode terkopel bawaan, backend juga memiliki
siklus hidup aplikasi. Beralih dari mode terkopel ke mode residen memerlukan
restart aplikasi awal; serah terima backend yang kompatibel berikutnya dapat mempertahankan
proses tersebut. Lihat [penggantian backend](./backend-handoff.md).

Pemanggilan CLI biasa adalah klien RPC berumur pendek. Perintah follow dan watch
mempertahankan koneksi atau loop polling selama operator membutuhkannya.

## Tata letak sistem berkas {#filesystem-layout}

Secara default, Omnitron menyimpan berkas bidang kendalinya di `~/.omnitron/`.
`OMNITRON_HOME` memilih direktori instans lain. Berikut adalah tata letak terpilih:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Soket manajemen privat
- `daemon.pid` — Identitas proses backend
- `data/`
  - `daemon-state.db` — Registri, brankas rahasia terenkripsi (`state_kv`), intensi eksekusi, dan state yang dipersistensikan
  - `application-logs.sqlite` — Jurnal pengiriman log aplikasi
  - `backend-logs.sqlite` — Jurnal pengiriman log backend
- `runtime/`
  - `releases/` — Runtime backend terpasang yang terverifikasi
- `execution/` — Berkas kendali owner residen dan guardian
- `secrets.enc` — Berkas impor rahasia sekali jalan warisan (dimigrasikan ke `daemon-state.db` dan dihapus tautannya pada pemuatan pertama)
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Error backend
- `projects/` — State proyek dan stack, termasuk arsip log aplikasi
- `backups/` — Dump basis data dan arsip sumber daya yang ditangkap
:::

Penyimpanan state saat ini adalah SQLite; `state.json` hanya merupakan sumber impor untuk
instalasi lama. Pencadangan menggunakan `backups/` di bawah `OMNITRON_HOME` yang dipilih;
tidak ada pengaturan direktori cadangan terpisah. Build proyek, volume kontainer,
dan definisi layanan native memiliki lokasinya masing-masing. [Panduan
observabilitas](./observability.md#putting-it-together--what-the-daemon-stores)
membedakan penyimpanan kueri dari jurnal pengiriman dan arsip log.

## Endpoint bawaan {#default-endpoints}

| Bidang | Endpoint | Tujuan |
| ------ | -------- | ------ |
| Management | `unix://~/.omnitron/daemon.sock` (mode `0o600`, hanya pemilik) | CLI ↔ daemon — layanan `OmnitronDaemon` + layanan bawaan lainnya |
| TCP | `tcp://127.0.0.1:9700` secara default | RPC daemon terautentikasi; konfigurasikan alamat bind untuk akses jarak jauh |
| Console | `http://localhost:9800` secara default | Antarmuka browser; publikasi dan endpoint backend mengikuti gateway yang dikonfigurasi |

Soket Unix adalah **batas kepercayaan** — izin berkas khusus pemilik
membuat panggilan CLI lokal menggunakan autentikasi implisit. TCP dan HTTP
memerlukan JWT.

## Berkas `omnitron.config.ts` minimal {#a-minimal-omnitronconfigts}

Satu berkas konfigurasi di root repositori:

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

Setiap `bootstrap.ts` aplikasi mengekspor `defineSystem(...)` yang
mendeklarasikan **proses** (satu proses OS per `IProcessEntry`).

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Setiap `IProcessEntry` yang dideklarasikan dalam `defineSystem(...)` menjadi
tepat satu fork (atau pool ketika `instances > 1`). Proses anak
mengimpor **hanya** berkas modul tersebut — tanpa memuat ulang seluruh bootstrap —
sehingga dependensi tetap terisolasi per proses.

## Multi-proyek / multi-stack {#multi-project--multi-stack}

Sebuah **proyek** memiliki satu atau lebih **stack**. Setiap stack memilih konfigurasi
aplikasi, infrastruktur, dan penempatan untuk suatu lingkungan:

| Proyek | Stack | Aplikasi |
| ------ | ----- | -------- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Perintah yang sadar stack (`omnitron stack status <project> <stack>`)
beroperasi pada stack tersebut. Lingkungan dapat berbagi node atau menargetkan
node yang berbeda; keduanya tetap menjadi konfigurasi dari proyek yang sama. Lihat
[proyek dan stack](./projects.md) untuk perintah penempatan dan siklus hidup.

## Observabilitas bawaan {#built-in-observability}

Supervisor menangkap state dan output proses. Sinyal tambahan bergantung pada
instrumentasi aplikasi dan kolektor yang dikonfigurasi:

| Sinyal | Lokasi |
| ------ | ------ |
| Output aplikasi dan log terstruktur | Penangkapan tahan lama dan berkas per aplikasi yang dirotasi; lihat [log](./observability.md#logs) |
| Metrik per proses | diagregasi oleh daemon, diekspos melalui RPC + teks Prometheus |
| Probe kesehatan | Pemeriksaan yang disediakan aplikasi dan probe kesiapan yang dideklarasikan |
| Pelacakan crash | Jumlah restart, error terakhir, status backoff |
| Jejak terdistribusi | Penelusuran aplikasi dan kolektor yang dikonfigurasi |

Baik CLI maupun webapp membacanya melalui daemon — tidak ada
agen metrik terpisah yang perlu di-deploy.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Konsol ini adalah SPA React + Vite + MUI yang berada di
`apps/omnitron/webapp/` dan berkomunikasi dengan daemon melalui
`@omnitron-dev/prism/netron` (`createMultiBackendClient`). Fitur yang tersedia bagi Anda:

- Tampilan proyek + stack dengan kartu status per aplikasi
- Aliran log langsung dengan pemfilteran
- Grafik metrik (CPU / RSS / lag event-loop / latensi RPC)
- Probe kesehatan dan riwayat restart
- Inventaris infrastruktur (kontainer Docker)
- Tampilan armada di seluruh daemon jarak jauh

(Rahasia brankas terenkripsi dikelola melalui `omnitron secret` di CLI atau MCP lokal, bukan melalui editor browser.)

Paket yang dipublikasikan menyertakan aset Console. `omnitron webapp start`
merekonsiliasi gateway penyaji; `omnitron webapp open` membuka alamat yang
dikonfigurasi. `omnitron webapp build` ditujukan untuk checkout sumber. Untuk pengembangan, jalankan `pnpm dev` di `apps/omnitron/webapp/`
untuk server dev Vite dengan HMR.

→ Referensi webapp lengkap: [console](./console.md).

## Kompatibilitas {#compatibility}

| Komponen | Persyaratan |
| -------- | ----------- |
| Node.js | Gunakan runtime yang didukung dari [referensi kompatibilitas](../reference/compatibility.md); dependensi native dikualifikasikan untuk Node dan OS target |
| OS | macOS, Linux. Windows berfungsi untuk CLI + perintah non-supervisor; daemon mengasumsikan soket Unix |
| Docker | Diperlukan untuk perintah `infra` (menyediakan Postgres / Redis / dll.) |
| Bun / Deno | Aplikasi dapat berjalan di Bun/Deno secara terpisah, tetapi daemon mengharapkan Node |

## Langkah selanjutnya {#where-to-go-next}

- **Pendalaman arsitektur:** [Arsitektur](./architecture.md) —
  setiap komponen, setiap bidang, setiap aliran data.
- **Referensi CLI:** [CLI](./cli.md) — setiap perintah, setiap flag.
- **Internal daemon:** [Daemon](./daemon.md) — PID, state-store,
  scheduler, siklus hidup.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, pemantau berkas, penyelesai dependensi.
- **Layanan RPC:** [Referensi layanan](./services-reference.md) —
  semua layanan bawaan dan metodenya.
- **UI Console:** [Console](./console.md).
