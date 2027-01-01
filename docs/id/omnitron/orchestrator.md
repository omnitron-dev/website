---
sidebar_position: 5
id: "id/omnitron/orchestrator"
slug: "/id/docs/omnitron/orchestrator"
title: "Orkestrator"
description: "Pipeline peluncuran per aplikasi — bootstrap, fork, watch, dan serah terima."
locale: "id"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orkestrator {#orchestrator}

Orkestrator adalah pipeline peluncuran per aplikasi milik daemon. Daemon memutuskan **kapan** menjalankan suatu aplikasi; orkestrator menangani **bagaimana** caranya — menemukan bootstrap, mengompilasi TypeScript jika diperlukan, menyelesaikan dependensi, melakukan fork pada child process yang tepat, menghubungkan DI, memasang file watcher di lingkungan pengembangan, mengawasi crash, dan melakukan shutdown secara bersih.

Diverifikasi terhadap `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — layanan tingkat atas
- `app-handle.ts` — status supervisor per aplikasi
- `bootstrap-loader.ts` — menemukan + memuat bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint bootstrap per aplikasi (klasik)
- `module-worker-process.ts` — entrypoint per proses (mode worker)
- `classic-launcher.ts` — melakukan fork bootstrap mode klasik
- `ts-compiler.ts` — kompilasi TypeScript JIT
- `file-watcher.ts` — hot reload di lingkungan pengembangan
- `dependency-resolver.ts` — pengurutan startup berdasarkan topologi
- `service-router.ts` — perutean RPC ke aplikasi
- `process-janitor.ts` — pembersihan proses orphan + zombie
- `build-service.ts` — bundel produksi / tarball
:::

## Dua mode peluncuran {#two-launch-modes}

Orkestrator mendukung dua bentuk peluncuran aplikasi yang berbeda. Mode dipilih secara ketat dari deklarasi `IEcosystemAppEntry`: entri yang menetapkan `bootstrap` berjalan dalam **mode bootstrap (module-worker)**, sedangkan entri yang menetapkan `script` berjalan dalam **mode klasik**.

### Mode klasik {#classic-mode}

Satu child process menjalankan file `script` milik entri secara langsung dalam grup proses yang terpisah (detached). Entrypoint tersebut bertanggung jawab untuk membuat setiap `Application`, setiap `@Module`, dan semua manajemen sub-proses internal.

| Sifat                          | Perilaku                                                  |
| ------------------------------ | --------------------------------------------------------- |
| Fork                           | 1 per aplikasi                                            |
| Memori                         | Semua modul Titan dalam satu proses                       |
| Waktu boot                     | Lebih lama — memuat semuanya                              |
| Kasus penggunaan               | Aplikasi lama (legacy), layanan bergaya monolit           |
| Semantik crash                 | Cakupan aplikasi; seluruh proses mati, daemon me-restart-nya |

### Mode module-worker (default untuk aplikasi baru) {#module-worker-mode-default-for-new-apps}

Satu child process per `IProcessEntry` yang dideklarasikan dalam `defineSystem({processes: [...]})`. Setiap child mengimpor **hanya** file modul proses tersebut dan menjalankan `Application.create(module)` secara langsung.

| Sifat                          | Perilaku                                                               |
| ------------------------------ | ---------------------------------------------------------------------- |
| Fork                           | N — satu per `IProcessEntry` (× `instances`)                           |
| Memori                         | Minimum per proses — hanya apa yang digunakan modul tersebut           |
| Waktu boot                     | Lebih cepat per proses; total mungkin serupa namun dapat diparalelkan  |
| Kasus penggunaan               | Aplikasi multi-proses modern, worker pool, kebutuhan isolasi           |
| Semantik crash                 | Per proses; daemon hanya me-restart proses yang gagal                  |

Tetapkan `bootstrap` pada `IEcosystemAppEntry` untuk mode module-worker (`defineSystem` dengan `processes: [...]`), atau `script` untuk mode proses tunggal klasik.

## App handle {#app-handle}

`AppHandle` adalah catatan supervisor per aplikasi yang disimpan di dalam orkestrator. Catatan ini memuat:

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

Satu `AppHandle` per aplikasi. Handle ini bertahan melampaui restart; referensi `childProcess` / `supervisor` diganti pada setiap peluncuran ulang.

## Pipeline peluncuran {#launch-pipeline}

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Handshake ready bersifat wajib — daemon tidak menganggap sebuah aplikasi dalam kondisi "running" hingga setidaknya satu child melaporkan siap.

## Bootstrap loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Memuat `bootstrapPath` eksplisit yang dideklarasikan pada `IEcosystemAppEntry.bootstrap`. Di lingkungan produksi, ketika `bootstrapPath` menunjuk ke `/src/<rel>.ts` dan output build `/dist/<rel>.js` yang cocok tersedia, `bootstrap-loader.ts` memetakan ke file terkompilasi tersebut secara otomatis (`toCompiledPath()`); pemuat ini tidak secara otomatis menemukan file `<cwd>/dist/bootstrap.js` atau `<cwd>/src/bootstrap.ts` yang tidak dideklarasikan.

Ketika file yang ditemukan berupa TypeScript, pemuat merutekannya melalui kompilator TS tertanam. Ketika sudah berupa JS terkompilasi, pemuat langsung melakukan `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Pembaca deklarasi mengompilasi definisi bootstrap TypeScript menggunakan esbuild sehingga Node standar dapat memeriksa topologi terbaru sebelum menjalankan worker. Pembacaan deklarasi, build worker, dan rebuild yang diawasi berbagi `runtime-package-resolution.ts`:

- Dependensi workspace TypeScript dikompilasi bersama impor relatif, decorator, dan properti parameter konstruktornya. Ekspor paket khusus ESM dapat berfungsi.
- Paket SDK dan registri yang sudah dikompilasi tetap bersifat eksternal, menjaga identitas modul dan DI yang terpasang. Setiap impor mempertahankan dependensi yang dipilih dari paket aslinya, termasuk versi dependensi privat milik suatu pustaka.
- Path eksternal bersifat relatif terhadap **direktori output fisik**. Proyek yang terdaftar dapat berupa symlink direktori; Node me-resolve symlink tersebut saat mengimpor output. Menggunakan kedalaman leksikalnya akan menghasilkan path dependensi yang tidak valid. Path ESM juga mempertahankan spasi, `#`, dan `%` melalui pengodean URL.

Lakukan kualifikasi stack pengembangan melalui path terdaftarnya, termasuk setiap symlink, bukan hanya melalui checkout fisiknya. Verifikasi peluncuran awal, pengeditan pustaka bersama yang memicu rebuild terpantau, serta restart manual baru setelah menonaktifkan watch. Langkah ini memeriksa kebijakan kompilasi yang sama dengan yang digunakan oleh resident owner.

> Modul ini berstatus `@deprecated` — digantikan oleh `BuildService`, yang melakukan pre-bundle pada setiap entry point. Modul ini dipertahankan sebagai fallback bootstrap-loader dan kompatibilitas classic-launcher.

| Perilaku                           | Kapan                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Kompilasi baru                     | Cold start; cache miss (berdasarkan mtime sumber)                                                                          |
| Output cache digunakan ulang       | `mtime` sumber tidak berubah sejak kompilasi terakhir                                                                      |
| Kesalahan kompilasi                | Dilempar (thrown) — diteruskan ke pemanggil                                                                                |
| Source map                         | Tidak dihasilkan (`sourcemap: false`)                                                                                      |
| Lokasi output                      | Di sebelah file sumber sebagai `<name>.omnitron-compiled.mjs` (di-gitignore), dihapus (unlinked) setelah impor pada jalur daemon — tanpa direktori cache global |

## Dependency resolver — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Membaca grafik topologi yang tersirat oleh deklarasi `topology` masing-masing proses (`expose` / `access`). Menghitung urutan startup sehingga **provider** dijalankan sebelum **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proses yang mendeklarasikan `topology: { access: ['SomeService'] }` menunggu hingga proses yang mendeklarasikan `topology: { expose: true }` pada `SomeService` siap. Siklus (cycle) dideteksi dan dilaporkan sebagai kesalahan konfigurasi saat boot.

## Service router — `service-router.ts` {#service-router--service-routerts}

Merutekan panggilan RPC antara orkestrator dan proses aplikasi individual. Ketika `exec({name, service, method, args})` dari daemon tiba, router:

1. Mencari `AppHandle` berdasarkan nama aplikasi.
2. Menemukan proses di dalam aplikasi yang menjadi host layanan yang diminta (melalui peta layanan yang ditemukan).
3. Meneruskan (proxy) panggilan melalui transport Netron milik proses tersebut.
4. Mengembalikan hasilnya.

Untuk mode pool (`instances > 1`), router mengirimkan panggilan melalui `execute()` milik pool PM, yang menyeimbangkan beban antar-instance menggunakan kebijakan power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Dalam mode pengembangan (atau ketika `watch` suatu aplikasi diaktifkan), orkestrator menjalankan `FileWatcher` per aplikasi yang dibangun di atas `fs.watch({ recursive: true })` bawaan Node (bukan chokidar). Saat file berubah:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristik:

- **Aplikasi mode bootstrap melewati `fs.watch` sepenuhnya.** Grafik impornya diawasi secara presisi oleh `BuildService` (esbuild `context.watch`), yang mengetahui secara pasti file mana yang berkontribusi pada bundel — menjalankan `fs.watch` pada pohon direktori yang sama di atasnya justru menghasilkan pemicu restart ganda yang bertahap (penyebab utama badai restart di mode pengembangan).
- **Aplikasi klasik / non-bootstrap** mendapatkan watcher `fs.watch`, yang saat terjadi perubahan akan melakukan debounce lalu memanggil `restartApp`.
- Direktori pantauan yang hilang dicatat pada level **error** (jika tidak, hot reload akan rusak secara diam-diam), bukan warn.
- **Kompilasi sebelum berhenti & insiden pantauan:** sebelum menghentikan generasi yang sedang melayani, execution owner menyiapkan semua bundel proses (atau mengompilasi TypeScript klasik / menjalankan pemeriksaan sintaks Node pada JavaScript klasik). Build yang gagal membiarkan PID yang melayani dan registrasi pantauan tetap utuh, mencatat `SourceWatchReading` terstruktur (`build.state`, `attempt`, `accepted`, dan `issue` yang telah disanitasi yang ditampilkan oleh `omnitron watch status` dan Console), serta menghapus entry point terkompilasi sementara miliknya saat child keluar.

Debounce default adalah **300 ms**, dapat ditimpa per aplikasi melalui konfigurasi `watch`; penyimpanan di editor sering menghasilkan beberapa event sekaligus, sehingga watcher menggabungkan lonjakan event tersebut menjadi satu restart per jendela waktu.

## Classic launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Melakukan fork `entry.script` secara langsung dalam grup proses yang terpisah (mengompilasi `.ts` melalui esbuild dengan fallback `tsx`) dan menunggu hingga siap. Mengelola:

- Penyaluran (piping) stdio untuk pengumpulan log.
- Penerusan sinyal (`SIGTERM` → child).
- Deteksi crash melalui pengamatan exit-code dan pembersihan entry point terkompilasi sementara miliknya saat child keluar (diabaikan oleh file watcher).
- Timer backoff crash-restart per aplikasi.

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Kelas generik yang kompatibel dengan `@Process` yang diinstansiasi oleh runtime worker PM untuk setiap entri topologi berbasis modul (satu per `IProcessEntry`). Orkestrator menghubungkannya melalui `ProcessSupervisor` PM alih-alih melakukan fork file ini secara langsung. Setiap worker:

1. Menerima `bootstrapPath` + `processName` melalui `init(bootstrapPath, processName)`.
2. Memuat definisi bootstrap untuk menemukan `IProcessEntry` yang cocok.
3. Mengimpor file `module` milik proses tersebut.
4. Menemukan provider yang didekorasi `@Service` di dalam metadata modul.
5. Membuat `Application` Titan dengan modul milik entri tersebut.
6. Menjalankan siklus hidup (`onInit` → `onStart`; ketika `activation: 'after-ready'` dideklarasikan, `hooks.prepare(app, signal)` mengembalikan `PreparedOperation`, dan owner memverifikasi semua worker serta probe sebelum memanggil `claim` dan sekali lagi sebelum `activate`, melakukan drain terhadap pekerjaan yang telah disiapkan sebelum disposal provider).
7. Mengekspos metode layanan melalui Netron RPC dan melaporkan siap.

Invarian utama: child mengimpor **satu file modul tunggal** yang dideklarasikan dalam `IProcessEntry.module` — bukan keseluruhan bootstrap — sehingga aplikasi dengan 10 proses memuat 10 subset kode yang saling lepas.

## Identitas Titan dan jalur aplikasi terpasang {#titan-identity-and-installed-application-paths}

Aplikasi dan adaptor bootstrap-nya harus menyelesaikan ke instalasi fisik Titan yang sama. Dua salinan dari versi yang sama mengekspor kelas `Container` yang berbeda. Jika injeksi dependensi melaporkan ketidakcocokan identitas, periksa kedua jalur dalam diagnostik startup dan pulihkan instalasi aplikasi yang dibekukan.

Baik daemon terkopel maupun residen menyelesaikan adaptor dari dependensi aplikasi saat ini. Pembaca baru berjalan sekali per generasi aplikasi, sehingga proses tunggal dan worker pool berbagi adaptor yang dipilih. Adaptor yang rusak atau instalasi Titan yang berbeda akan mencegah peluncuran. Ketika hanya Titan yang terpasang, aplikasi dapat menggunakan adaptor pemilik yang menyelesaikan ke Titan yang sama.

Mode terkopel juga menerima bootstrap polos tanpa paket framework apa pun yang terpasang atau dideklarasikan. Dalam kasus tersebut, daemon menyediakan adaptornya sendiri.

Perilaku ini diiklankan sebagai kapabilitas pemilik `applicationRuntimeResolution: 1`, yang dilaporkan dalam `execution.ownerCapabilities` oleh `omnitron status --json` dan API status daemon bersama. Pemilik versi lama dapat mempertahankan resolusi paket Node di seluruh restart aplikasi. Mengganti `node_modules` di bawah jalur bootstrap absolut yang sama kemudian dapat meluncurkan adaptor sebelumnya terhadap aplikasi baru. Memperbarui backend saja tidak memperbarui resolver pemilik. Pulihkan SDK aplikasi koheren sebelumnya atau siapkan transisi pemilik yang terkualifikasi dengan jeda aplikasi dan rollback.

Untuk pembaruan SDK pengembangan, jeda hanya pemantau sumber dan aplikasi yang terdampak, lakukan instalasi dependensi frozen normal, lalu restart aplikasi tersebut melalui Omnitron untuk membangun ulang titik masuknya. Pertahankan pilihan watcher proyek lain. Verifikasi kesiapan sebelum memulihkan pilihan asli. Kualifikasi harus menguji peningkatan dan rollback di bawah satu pemilik residen; impor yang berhasil dari shell baru tidak mencakup riwayat resolusi yang di-cache.

Untuk aplikasi terpasang, simpan setiap revisi kode dan dependensinya di direktori fisik yang berbeda. Pertahankan jalur registrasi dan status proyek. Verifikasi peluncuran baru melalui pemilik yang ada, ulangi start aplikasi biasa, dan uji pengembalian ke instalasi sebelumnya. Periksa perintah pekerjaan secara terpisah ketika pekerjaan terjadwal meluncurkan interpreternya sendiri. Stack pengembangan lokal biasa menjalankan working tree-nya.

## Process janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Pemindaian latar belakang yang menuai:

- **Orphans** — proses anak yang `AppHandle`-nya tidak lagi
  ada (misalnya, daemon dimatikan saat proses spawn).
- **Zombies** — proses anak yang sudah keluar tetapi status keluarnya belum
  dikumpulkan.

Berjalan secara berkala; tidak pernah cukup agresif untuk mematikan anak
yang sah. Keberadaan janitor berarti restart daemon tidak
meninggalkan kebocoran PID anak yang yatim.

## Layanan build — `build-service.ts` {#build-service--build-servicets}

Melakukan pra-bundel setiap titik masuk proses (melalui esbuild) ke dalam
direktori `.omnitron-build/` aplikasi sehingga daemon mengimpor satu
`bootstrap.js` yang telah dikompilasi alih-alih mengompilasi ulang sumber per peluncuran.
Ini adalah jalur bundling runtime; ini juga menggerakkan watcher grafik impor
esbuild yang digunakan untuk hot reload mode bootstrap.

> **Tarball** deployment untuk `omnitron deploy build <app>` adalah
> jalur terpisah: ini melewati `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), yang menjalankan
> `pnpm build` aplikasi, menyelesaikan dependensi workspace, dan menulis
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI melaporkan jalur artefak, versi, ukuran, dan checksum.

## Semantik muat ulang {#reload-semantics}

`omnitron reload <app>` memicu muat ulang bergulir jika didukung:

- Dalam **mode module-worker**: `ProcessSupervisor.restartChild()` me-restart setiap
  proses anak yang dideklarasikan secara berurutan, **berhenti pada kegagalan anak pertama,
  perubahan identitas, atau batas waktu kesehatan 30 detik** alih-alih melanjutkan ke anak
  berikutnya. Pool multi-instance (`instances > 1`)
  menguras worker sembari menyiapkan penggantinya; anak instance tunggal berhenti
  dan mulai ulang dengan jeda singkat.
- Dalam **mode klasik** (atau aplikasi apa pun tanpa supervisor): langsung kembali ke
  `restartApp(name)` (berhenti lalu mulai — tanpa fork berdampingan).

(Menghilangkan `<app>` pada `omnitron reload` memanggil `restartAll()`.)

## Kontrol watch (API operator) {#watch-control-operator-api}

Layanan `OmnitronDaemon` mengekspos:

| Metode                                    | Efek                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Mulai memantau aplikasi yang terdaftar (semua jika dihilangkan) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Hentikan semua pemantau file                          |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` di mana setiap entri membawa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Memeriksa, menjeda, atau melanjutkan pemantauan sumber per aplikasi beserta tanda terima |

CLI mengeksposnya secara implisit melalui flag `--no-watch`
pada `omnitron up` — saat runtime, Anda dapat mengalihkannya tanpa restart.

## Observabilitas per aplikasi {#per-app-observability}

Setiap aplikasi yang diluncurkan melaporkan:

- **Log stdio** → diserap oleh layanan pengumpul log daemon.
- **Metrik proses** diambil sampelnya oleh daemon. Sampel worker mencapai pengontrol melalui outbox replikasi terautentikasi.
- **Probe kesehatan** → ditarik oleh penjadwal kesehatan daemon.
- **Ready / shutdown** → jabat tangan IPC pada saluran fork.

Orchestrator menginstrumentasi setiap fork sehingga sinyal-sinyal ini bersifat
otomatis — aplikasi tidak perlu menghubungkan apa pun secara eksplisit selain
memuat modul `titan-health` / `titan-metrics`.

## Pemulihan kegagalan {#failure-recovery}

| Gejala                             | Respons orchestrator                                           |
| ---------------------------------- | -------------------------------------------------------------- |
| Anak keluar dengan nilai non-nol   | Terapkan kebijakan restart; backoff; simpan `restarts++`       |
| Anak mengalami batas waktu pada jabat tangan ready | Perlakukan sebagai kegagalan start; backoff; coba ulang hingga `maxRestarts` |
| Ketidakcocokan identitas Container | Tampilkan kesalahan; tandai aplikasi `crashed`; tanpa percobaan ulang otomatis |
| Kesalahan kompilasi TS             | Tampilkan kesalahan; jika mode dev, watcher akan mencoba ulang pada penyimpanan berikutnya |
| Modul bootstrap tidak ditemukan    | Tandai `crashed`; tampilkan kesalahan dari loader              |
| Janitor menemukan orphan           | `SIGKILL` orphan tersebut; catat ke log                        |

## Anti-pola {#anti-patterns}

- **Satu bootstrap besar dengan banyak `@Module` dalam mode klasik.**
  Memuat semuanya dalam satu proses. Lebih baik gunakan mode module-worker dengan
  satu proses per concern.
- **Mengutak-atik DB status daemon untuk menghapus aplikasi yang crash.** Gunakan
  `omnitron stop project/stack/app` untuk menangani aplikasi yang terdampak.
- **Pemantau file di produksi.** Membuang CPU dan berisiko
  melakukan hot-reload produksi secara tidak sengaja saat push konfigurasi. Ekosistem produksi
  sebaiknya mengatur `watch: false` pada entri stack atau aplikasi
  (atau memulai daemon dengan `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Deklarasi topologi siklik.** Resolver dependensi
  mendeteksi siklus dan menolak untuk memulai. Lakukan refaktor untuk memutus
  siklus (sering kali: perkenalkan modul antarmuka bersama yang diimpor oleh kedua
  sisi).
- **Mencampur mode klasik dan worker dalam satu aplikasi.** Pilih salah satu.
  Orchestrator dapat menjalankan kedua mode secara berdampingan, tetapi hanya antar
  aplikasi — dalam satu aplikasi, modenya bersifat global.

## Pengakuan penghentian {#stop-acknowledgements}

Aplikasi ditandai `stopped` hanya setelah supervisor, grup proses klasik,
dan pool topologinya mengonfirmasi terminasi. Pool yang gagal mempertahankan handle-nya untuk
pemulihan. Peluncur klasik menggunakan pembantu terminasi proses Titan; sinyal yang
terkirim atau waktu tunggu yang kedaluwarsa tidak dapat menjadi penghentian yang berhasil.

Pembongkaran infrastruktur melaporkan kontainer yang gagal dan mempertahankan kepemilikan stack serta
reservasi port hingga penghapusan berhasil. Adaptor Docker Xec menyelesaikan nama
menjadi ID kontainer yang tidak dapat diubah dan memverifikasi ketiadaannya setelah penghapusan. Nama yang diganti,
daemon yang tidak tersedia, atau permintaan yang ditolak merupakan kegagalan eksplisit.

Adaptor Docker Xec mempertahankan masa tenggang penghentian yang diminta dan memberi
waktu untuk pengakuan transport. Jika tenggat waktu berakhir, hasilnya
tidak diketahui. Periksa kontainer berdasarkan ID aslinya sebelum mencoba ulang atau
melakukan eskalasi.

Penarikan layanan RPC adalah bagian dari pengakuan. Penarikan yang gagal mempertahankan
router-nya untuk dicoba ulang sementara terminasi proses tetap berjalan. Pool yang dihancurkan menolak
spawn latar belakang yang terlambat; penghancuran bersifat terminal.

Pemilik menyimpan fence SQLite dengan durabilitas FULL per proyek/stack. Ini mengikat penghentian
ke generasi handle yang tepat dan identitas operasi. Pelanjutan otomatis tidak dapat
menghapus penghentian yang disengaja. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk tanda terima pengontrol/node, prasyarat peluncuran, dan batas alokasi yang tersisa.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — yang memanggil orchestrator
- [Arsitektur](./architecture.md) — tempat orchestrator berada
- [titan-pm](../titan/modules/pm.mdx) — manajer proses yang menjadi
  fondasi orchestrator
- [Referensi layanan](./services-reference.md) — `OmnitronDaemon.exec`
  merutekan melalui router layanan
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
