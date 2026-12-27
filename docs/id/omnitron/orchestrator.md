---
sidebar_position: 5
id: "id/omnitron/orchestrator"
slug: "/id/docs/omnitron/orchestrator"
title: "Orkestrator"
description: "Alur peluncuran per aplikasi — bootstrap, fork, pemantauan, dan serah terima."
locale: "id"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orkestrator {#orchestrator}

Orkestrator adalah alur peluncuran per aplikasi milik daemon. Daemon
memutuskan **kapan** memulai sebuah aplikasi; orkestrator menangani
**bagaimana** caranya — menemukan bootstrap, mengompilasi TypeScript jika
diperlukan, menyelesaikan dependensi, melakukan fork proses anak yang tepat,
menghubungkan DI, memasang pemantau file di mode pengembangan, mengawasi
crash, dan menghentikan proses dengan bersih.

Diverifikasi terhadap `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — layanan tingkat atas
- `app-handle.ts` — status supervisor per aplikasi
- `bootstrap-loader.ts` — menemukan + memuat bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint bootstrap per aplikasi (classic)
- `module-worker-process.ts` — entrypoint per proses (mode worker)
- `classic-launcher.ts` — melakukan fork bootstrap mode classic
- `ts-compiler.ts` — kompilasi TypeScript JIT
- `file-watcher.ts` — hot reload di mode pengembangan
- `dependency-resolver.ts` — pengurutan startup berdasarkan topologi
- `service-router.ts` — perutean RPC ke aplikasi
- `process-janitor.ts` — pembersihan proses yatim + zombie
- `build-service.ts` — bundel produksi / tarball
:::

## Dua mode peluncuran {#two-launch-modes}

Orkestrator mendukung dua bentuk peluncuran aplikasi yang berbeda. Modenya
ditentukan oleh bentuk `defineSystem(...)` milik aplikasi dan ekspor
`bootstrap.{js,ts}`.

### Mode classic {#classic-mode}

Satu proses anak menjalankan `bootstrap.{js,ts}` aplikasi dari awal hingga
akhir. Bootstrap bertanggung jawab membuat setiap `Application`, setiap
`@Module`, dan manajemen sub-proses internal apa pun.

| Karakteristik                  | Perilaku                                                               |
| ------------------------------ | ---------------------------------------------------------------------- |
| Fork                           | 1 per aplikasi                                                         |
| Memori                         | Semua modul Titan dalam satu proses                                    |
| Waktu boot                     | Lebih lama — memuat semuanya                                           |
| Kasus penggunaan               | Aplikasi legacy, layanan bergaya monolit                               |
| Semantik crash                 | Seluruh aplikasi; seluruh bootstrap mati, daemon memulainya ulang      |

### Mode module-worker (default untuk aplikasi baru) {#module-worker-mode-default-for-new-apps}

Satu proses anak per `IProcessEntry` yang dideklarasikan dalam
`defineSystem({processes: [...]})`. Setiap proses anak mengimpor **hanya**
file modul proses tersebut dan menjalankan `Application.create(module)`
secara langsung.

| Karakteristik                  | Perilaku                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------- |
| Fork                           | N — satu per `IProcessEntry` (× `instances`)                                 |
| Memori                         | Minimum per proses — hanya yang digunakan modul tersebut                     |
| Waktu boot                     | Lebih cepat per proses; total mungkin serupa tetapi dapat diparalelkan       |
| Kasus penggunaan               | Aplikasi multiproses modern, worker pool, kebutuhan isolasi                  |
| Semantik crash                 | Per proses; daemon hanya memulai ulang proses yang gagal                     |

Orkestrator memilih mode secara otomatis berdasarkan apakah bootstrap
mengekspor hasil `defineSystem()` dengan `processes: [...]` (mode
module-worker) atau modul aplikasi tunggal klasik (mode classic).

## App handle {#app-handle}

`AppHandle` adalah catatan supervisor per aplikasi yang disimpan di dalam
orkestrator. Catatan ini memuat:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Satu `AppHandle` per aplikasi. Handle ini tetap bertahan melewati proses
restart; referensi `childProcess` / `supervisor` diganti pada setiap
peluncuran ulang.

## Alur peluncuran {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Handshake kesiapan bersifat wajib — daemon tidak menganggap sebuah aplikasi
"berjalan" hingga setidaknya satu proses anak melaporkan siap.

## Pemuat bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Menemukan dan memuat modul bootstrap aplikasi. Urutan resolusi:

1. Jalur eksplisit dari `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (build produksi).
3. `<cwd>/src/bootstrap.ts` (mode pengembangan — memerlukan kompilator TS).

Saat sumbernya berupa TypeScript, pemuat merutekannya melalui kompilator TS
tersemat. Saat sumbernya sudah berupa JS terkompilasi, pemuat melakukan
`import` secara langsung.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Pembaca deklarasi mengompilasi definisi bootstrap TypeScript dengan esbuild
sehingga Node biasa dapat memeriksa topologi terbaru sebelum memulai worker.
Pembacaan deklarasi, build worker, dan rebuild yang dipantau berbagi
`runtime-package-resolution.ts`:

- Dependensi workspace TypeScript dikompilasi bersama impor relatifnya,
  dekorator, dan properti parameter konstruktor. Ekspor paket khusus ESM
  dapat berfungsi.
- Paket SDK dan registri yang sudah dikompilasi tetap bersifat eksternal,
  menjaga identitas modul dan DI yang terpasang. Setiap impor mempertahankan
  dependensi yang dipilih dari paket aslinya, termasuk versi dependensi
  privat milik sebuah pustaka.
- Jalur eksternal bersifat relatif terhadap **direktori output fisik**.
  Proyek yang terdaftar dapat berupa symlink direktori; Node menyelesaikan
  symlink tersebut saat mengimpor output. Menggunakan kedalaman leksikalnya
  akan menghasilkan jalur dependensi yang tidak valid. Jalur ESM juga
  mempertahankan spasi, `#`, dan `%` melalui pengodean URL.

Kualifikasikan stack pengembangan melalui jalur terdaftarnya, termasuk
symlink apa pun, bukan hanya melalui checkout fisiknya. Verifikasi
peluncuran awal, pengeditan pustaka bersama yang memicu rebuild terpantau,
serta restart manual baru setelah menonaktifkan pemantauan. Langkah ini
memeriksa kebijakan kompilasi yang sama yang digunakan oleh pemilik residen.

> Modul ini berstatus `@deprecated` — digantikan oleh `BuildService`, yang
> melakukan pra-bundel untuk setiap titik masuk. Modul ini dipertahankan
> sebagai cadangan bootstrap-loader dan untuk kompatibilitas
> classic-launcher.

| Perilaku                       | Kapan                                                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Kompilasi baru                 | Cold start; cache miss (berdasarkan mtime sumber)                                                                     |
| Output cache digunakan ulang   | `mtime` sumber tidak berubah sejak kompilasi terakhir                                                                 |
| Kesalahan kompilasi            | Dilempar — diteruskan ke pemanggil                                                                                    |
| Source map                     | Tidak dihasilkan (`sourcemap: false`)                                                                                 |
| Lokasi output                  | Di sebelah sumber sebagai `<name>.omnitron-compiled.mjs` (diabaikan git), dihapus setelah impor pada jalur daemon — tanpa direktori cache global |

## Penyelesai dependensi — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Membaca grafik topologi yang tersirat oleh deklarasi `topology`
masing-masing proses (`expose` / `access`). Menghitung urutan startup
sedemikian rupa sehingga **penyedia** dimulai sebelum **konsumen**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proses yang mendeklarasikan `topology: { access: ['SomeService'] }`
menunggu proses yang mendeklarasikan `topology: { expose: true }` pada
`SomeService` menjadi siap. Siklus dideteksi dan dilaporkan sebagai
kesalahan konfigurasi saat boot.

## Perute layanan — `service-router.ts` {#service-router--service-routerts}

Merutekan panggilan RPC antara orkestrator dan masing-masing proses
aplikasi. Saat `exec({name, service, method, args})` dari daemon tiba,
perute:

1. Mencari `AppHandle` berdasarkan nama aplikasi.
2. Menemukan proses di dalam aplikasi yang meng-host layanan yang diminta
   (melalui peta layanan yang ditemukan).
3. Mem-proxy panggilan melalui transport Netron milik proses tersebut.
4. Mengembalikan hasilnya.

Untuk mode pool (`instances > 1`), perute mengirim melalui `execute()` milik
PM pool, yang melakukan penyeimbangan beban antar instans menggunakan
kebijakan power-of-two-choices (P2C).

## Pemantau file — `file-watcher.ts` {#file-watcher--file-watcherts}

Dalam mode pengembangan (atau saat `watch` aplikasi diaktifkan), orkestrator
menjalankan `FileWatcher` per aplikasi yang dibangun di atas
`fs.watch({ recursive: true })` bawaan Node (bukan chokidar). Saat file
berubah:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristik:

- **Aplikasi mode bootstrap melewati `fs.watch` sepenuhnya.** Grafik
  impornya dipantau secara presisi oleh `BuildService` (`context.watch`
  milik esbuild), yang mengetahui persis file mana yang berkontribusi pada
  bundel — menjalankan `fs.watch` pada pohon yang sama di atasnya
  menghasilkan pemicu restart duplikat yang bertumpuk (penyebab utama badai
  restart pada mode pengembangan).
- **Aplikasi classic / non-bootstrap** menggunakan pemantau `fs.watch`,
  yang saat ada perubahan melakukan debounce lalu memanggil `restartApp`.
- Direktori pantauan yang hilang dicatat pada level **error** (jika tidak,
  hot reload rusak secara diam-diam), bukan warn.

Debounce default-nya adalah **300 ms**, dapat ditimpa per aplikasi melalui
konfigurasi `watch`; penyimpanan editor sering kali menghasilkan banyak
kejadian, sehingga pemantau menggabungkan rentetan kejadian menjadi satu
restart per jendela waktu.

## Peluncur classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Melakukan fork `bootstrap-process.js` (pembungkus tipis) dan menunggu
handshake kesiapan. Mengelola:

- Penyaluran stdio untuk pengumpulan log.
- Penerusan sinyal (`SIGTERM` → proses anak).
- Deteksi crash melalui pengamatan exit-code.
- Timer backoff restart akibat crash per aplikasi.

## Titik masuk module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Kelas generik yang kompatibel dengan `@Process` yang diinstansiasi oleh
runtime worker PM untuk setiap entri topologi berbasis modul (satu per
`IProcessEntry`). Orkestrator menghubungkannya melalui `ProcessSupervisor`
PM alih-alih melakukan fork file ini secara langsung. Setiap worker:

1. Menerima `bootstrapPath` + `processName`-nya melalui
   `init(bootstrapPath, processName)`.
2. Memuat definisi bootstrap untuk menemukan `IProcessEntry` yang cocok.
3. Mengimpor file `module` milik proses tersebut.
4. Menemukan penyedia yang didekorasi `@Service` dalam metadata modul.
5. Membuat `Application` Titan dengan modul entri tersebut.
6. Menjalankan siklus hidup (`onInit` → `onStart`).
7. Mengekspos metode layanan melalui Netron RPC dan melaporkan siap.

Invarian utama: proses anak mengimpor **satu file modul** yang
dideklarasikan di `IProcessEntry.module` — bukan keseluruhan bootstrap —
sehingga aplikasi dengan 10 proses memuat 10 himpunan bagian kode yang
saling lepas.

## Identitas Titan dan jalur aplikasi terpasang {#titan-identity-and-installed-application-paths}

Aplikasi dan adaptor bootstrap-nya harus menyelesaikan ke instalasi fisik Titan yang sama. Dua salinan dari versi yang sama mengekspor kelas `Container` yang berbeda. Jika injeksi dependensi melaporkan ketidakcocokan identitas, periksa kedua jalur tersebut dalam diagnostik startup dan pulihkan instalasi beku aplikasi.

Baik daemon terhubung maupun residen menyelesaikan adaptor dari dependensi aplikasi saat ini. Pembaca baru berjalan satu kali per generasi aplikasi, sehingga proses tunggal dan worker pool berbagi adaptor yang dipilih. Adaptor yang rusak atau instalasi Titan yang berbeda akan mencegah peluncuran. Jika hanya Titan yang terpasang, aplikasi dapat menggunakan adaptor pemilik yang menyelesaikan Titan yang sama tersebut.

Mode terhubung juga menerima bootstrap polos tanpa paket framework yang terpasang atau dideklarasikan. Dalam kasus tersebut daemon menyediakan adaptornya sendiri.

Perilaku ini diiklankan sebagai kapabilitas pemilik `applicationRuntimeResolution: 1`, dilaporkan di `execution.ownerCapabilities` oleh `omnitron status --json` dan API status daemon bersama. Pemilik versi lama dapat mempertahankan resolusi paket Node di seluruh restart aplikasi. Mengganti `node_modules` di bawah jalur bootstrap absolut yang sama kemudian dapat meluncurkan adaptor sebelumnya terhadap aplikasi baru. Memperbarui backend saja tidak memperbarui resolver pemilik. Pulihkan SDK aplikasi yang koheren sebelumnya atau siapkan transisi pemilik yang terkualifikasi dengan jeda aplikasi dan rollback.

Untuk pembaruan SDK pengembangan, jeda hanya pemantau sumber dan aplikasi yang terdampak, lakukan instalasi dependensi beku seperti biasa, lalu mulai ulang aplikasi tersebut melalui Omnitron untuk membangun ulang titik masuknya. Pertahankan pilihan pemantau milik proyek lain. Verifikasi kesiapan sebelum memulihkan pilihan awal. Kualifikasi harus menguji peningkatan dan rollback di bawah satu pemilik residen; impor yang berhasil dari shell baru tidak mencakup riwayat resolusi yang di-cache.

Untuk aplikasi terpasang, simpan setiap revisi kode beserta dependensinya di direktori fisik yang berbeda. Pertahankan jalur registrasi dan status proyek. Verifikasi peluncuran baru melalui pemilik yang ada, ulangi start aplikasi biasa, dan uji pengembalian ke instalasi sebelumnya. Periksa perintah job secara terpisah saat job terjadwal meluncurkan interpreter-nya sendiri. Stack pengembangan lokal biasa menjalankan pohon kerjanya.

## Pembersih proses — `process-janitor.ts` {#process-janitor--process-janitorts}

Pemindaian latar belakang yang membersihkan:

- **Orphan** — proses anak yang `AppHandle`-nya tidak lagi
  ada (misalnya, daemon dimatikan di tengah proses spawn).
- **Zombie** — proses anak yang sudah keluar tetapi status keluarnya belum
  diambil.

Berjalan secara berkala; tidak pernah terlalu agresif hingga mematikan proses anak
yang sah. Keberadaan pembersih ini memastikan restart daemon tidak
meninggalkan kebocoran PID anak yang yatim (orphan).

## Layanan build — `build-service.ts` {#build-service--build-servicets}

Melakukan pra-bundel setiap titik masuk proses (melalui esbuild) ke dalam
direktori `.omnitron-build/` milik aplikasi sehingga daemon mengimpor satu file
`bootstrap.js` terkompilasi alih-alih mengompilasi ulang kode sumber setiap kali peluncuran.
Ini adalah jalur bundling runtime; jalur ini juga menggerakkan watcher
grafik impor esbuild yang digunakan untuk hot reload mode bootstrap.

> **Tarball** deployment untuk `omnitron deploy build <app>` adalah
> jalur terpisah: prosesnya melalui `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), yang menjalankan
> `pnpm build` aplikasi, menyelesaikan dependensi workspace, dan menulis
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI melaporkan jalur artefak, versi, ukuran, dan checksum.

## Semantik reload {#reload-semantics}

`omnitron reload <app>` memicu restart **graceful**:

- Dalam **mode module-worker**: worker berotasi satu per satu; ukuran pool
  tetap dipertahankan sepanjang proses; tidak ada permintaan yang hilang.
- Dalam **mode classic**: bootstrap baru di-fork secara berdampingan;
  bootstrap lama diberi sinyal untuk menguras permintaan (`SIGTERM`), lalu yang baru
  mengambil alih setelah melaporkan status siap.

Reload berbeda dari restart: restart menghentikan semuanya terlebih dahulu,
sehingga menimbulkan jendela waktu henti; reload menjaga kapasitas tetap online
sepanjang waktu.

## Kontrol watch (API operator) {#watch-control-operator-api}

Layanan `OmnitronDaemon` mengekspos:

| Metode                                    | Efek                                                            |
| ----------------------------------------- | --------------------------------------------------------------- |
| `enableWatch({apps?})`                    | Mulai memantau aplikasi yang tercantum (semua jika dikosongkan) |
| `disableWatch()`                          | Hentikan semua file watcher                                     |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                        |

CLI menampilkan hal ini secara implisit melalui flag `--no-watch`
pada `omnitron up` — saat runtime, Anda dapat mengaktifkannya atau menonaktifkannya tanpa restart.

## Observabilitas per aplikasi {#per-app-observability}

Setiap aplikasi yang diluncurkan melaporkan:

- **Log stdio** → diserap oleh layanan log-collector milik daemon.
- **Metrik proses** diambil sampelnya oleh daemon. Sampel worker mencapai controller melalui outbox replikasi terautentikasi.
- **Probe kesehatan** → ditarik oleh penjadwal kesehatan milik daemon.
- **Siap / shutdown** → jabat tangan IPC pada saluran fork.

Orchestrator menginstrumentasi setiap fork sehingga sinyal-sinyal ini berjalan
otomatis — aplikasi tidak perlu menghubungkan apa pun secara eksplisit selain
memuat modul `titan-health` / `titan-metrics`.

## Pemulihan kegagalan {#failure-recovery}

| Gejala                             | Respons orchestrator                                                       |
| ---------------------------------- | -------------------------------------------------------------------------- |
| Proses anak keluar dengan kode bukan nol | Terapkan kebijakan restart; backoff; simpan `restarts++`             |
| Proses anak timeout pada handshake siap | Perlakukan sebagai kegagalan mulai; backoff; coba ulang hingga `maxRestarts` |
| Ketidakcocokan identitas kontainer | Munculkan error; tandai aplikasi `crashed`; tidak ada coba ulang otomatis  |
| Error kompilasi TS                 | Munculkan error; jika mode dev, watcher akan mencoba lagi pada penyimpanan berikutnya |
| Modul bootstrap tidak ditemukan    | Tandai `crashed`; munculkan error dari loader                              |
| Pembersih menemukan orphan         | Kirim `SIGKILL` ke orphan; catat ke log                                    |

## Anti-pola {#anti-patterns}

- **Satu bootstrap raksasa dengan banyak `@Module` dalam mode classic.**
  Memuat semuanya dalam satu proses. Sebaiknya gunakan mode module-worker dengan
  satu proses per area tanggung jawab.
- **Mengutak-atik DB status daemon untuk menghapus aplikasi yang crashed.** Gunakan
  `omnitron stop project/stack/app` untuk menangani aplikasi yang terdampak.
- **File watcher di lingkungan produksi.** Memboroskan CPU dan berisiko
  melakukan hot-reload produksi secara tidak sengaja saat ada push konfigurasi. Ekosistem
  produksi harus mengatur `watch.enabled: false`.
- **Deklarasi topologi siklik.** Resolver dependensi
  mendeteksi siklus dan menolak untuk memulai. Lakukan refaktor untuk memutus
  siklus (sering kali: perkenalkan modul antarmuka bersama yang diimpor oleh kedua
  sisi).
- **Mencampur mode classic dan worker dalam satu aplikasi.** Pilih salah satu.
  Orchestrator dapat menjalankan kedua mode secara berdampingan, tetapi hanya lintas
  aplikasi — di dalam satu aplikasi, modenya bersifat global.

## Konfirmasi penghentian {#stop-acknowledgements}

Sebuah aplikasi ditandai `stopped` hanya setelah supervisor, grup proses classic,
dan pool topologinya mengonfirmasi penghentian. Pool yang gagal tetap mempertahankan handle-nya untuk
pemulihan. Peluncur classic menggunakan pembantu penghentian proses milik Titan; sinyal
yang terkirim atau masa tunggu yang habis tidak dapat menjadi penghentian yang berhasil.

Pembongkaran infrastruktur melaporkan kontainer yang gagal dan mempertahankan kepemilikan stack serta
reservasi port hingga penghapusan berhasil. Adaptor Docker Xec me-resolve nama
menjadi ID kontainer yang imutabel dan memverifikasi ketiadaannya setelah penghapusan. Nama yang tergantikan,
daemon yang tidak tersedia, atau permintaan yang ditolak merupakan kegagalan eksplisit.

Adaptor Docker Xec mempertahankan masa tenggang penghentian yang diminta dan memberi
waktu bagi konfirmasi transport. Jika tenggat waktu berakhir, hasilnya
dianggap tidak diketahui. Periksa kontainer berdasarkan ID aslinya sebelum mencoba ulang atau
melakukan eskalasi.

Penarikan layanan RPC merupakan bagian dari konfirmasi. Penarikan yang gagal tetap mempertahankan
router-nya untuk percobaan ulang sementara penghentian proses tetap berjalan. Pool yang telah dihancurkan menolak
spawn latar belakang yang terlambat; penghancuran bersifat terminal.

Pemilik menyimpan fence SQLite berdurabilitas FULL per proyek/stack. Ini mengikat penghentian
ke generasi handle yang tepat dan identitas operasi. Resume otomatis tidak dapat
menghapus penghentian yang disengaja. Lihat [penghentian stack yang dikonfirmasi](./projects.md#confirmed-stack-stops)
untuk tanda terima controller/node, prasyarat rollout, dan batas alokasi yang tersisa.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — komponen yang memanggil orchestrator
- [Arsitektur](./architecture.md) — di mana posisi orchestrator
- [titan-pm](../titan/modules/pm.mdx) — manajer proses tempat
  orchestrator dibangun
- [Referensi layanan](./services-reference.md) — `OmnitronDaemon.exec`
  dirutekan melalui router layanan
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
