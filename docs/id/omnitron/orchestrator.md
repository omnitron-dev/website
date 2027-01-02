---
sidebar_position: 5
id: "id/omnitron/orchestrator"
slug: "/id/docs/omnitron/orchestrator"
title: "Orkestrator"
description: "Pipeline peluncuran per aplikasi — bootstrap, fork, watch, dan serah terima."
locale: "id"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orkestrator {#orchestrator}

Orkestrator adalah pipeline peluncuran per aplikasi milik daemon. Daemon memutuskan **kapan** memulai sebuah aplikasi; orkestrator menangani **bagaimana** — menemukan bootstrap, mengompilasi TypeScript jika diperlukan, menyelesaikan dependensi, melakukan fork pada child process yang tepat, menghubungkan DI, memasang file watcher di mode dev, mengawasi crash, dan melakukan teardown secara bersih.

Diverifikasi terhadap `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — layanan tingkat atas
- `app-handle.ts` — state supervisor per aplikasi
- `bootstrap-loader.ts` — menemukan + memuat bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint bootstrap per aplikasi (classic)
- `module-worker-process.ts` — entrypoint per proses (mode worker)
- `classic-launcher.ts` — melakukan fork bootstrap mode classic
- `ts-compiler.ts` — kompilasi JIT TypeScript
- `file-watcher.ts` — hot reload di mode dev
- `dependency-resolver.ts` — urutan startup berdasarkan topologi
- `service-router.ts` — perutean RPC ke aplikasi
- `process-janitor.ts` — pembersihan proses orphan + zombie
- `build-service.ts` — bundle produksi / tarball
:::

## Dua mode peluncuran {#two-launch-modes}

Orkestrator mendukung dua bentuk peluncuran aplikasi yang berbeda. Mode dipilih secara ketat dari deklarasi `IEcosystemAppEntry`: entri yang menyetel `bootstrap` berjalan dalam **mode bootstrap (module-worker)**, sedangkan entri yang menyetel `script` berjalan dalam **mode classic**.

### Mode classic {#classic-mode}

Satu child process menjalankan file `script` milik entri secara langsung dalam grup proses terpisah (detached). Entrypoint tersebut bertanggung jawab untuk membuat setiap `Application`, setiap `@Module`, dan manajemen sub-proses internal apa pun.

| Sifat                          | Perilaku                                                       |
| ------------------------------ | -------------------------------------------------------------- |
| Fork                           | 1 per aplikasi                                                 |
| Memori                         | Semua modul Titan dalam satu proses                            |
| Waktu boot                     | Lebih lama — memuat semuanya                                   |
| Kasus penggunaan               | Aplikasi legacy, layanan bergaya monolit                       |
| Semantik crash                 | Seluruh aplikasi; seluruh proses mati, daemon memulainya ulang |

### Mode module-worker (default untuk aplikasi baru) {#module-worker-mode-default-for-new-apps}

Satu child process per `IProcessEntry` yang dideklarasikan di `defineSystem({processes: [...]})`. Setiap child mengimpor **hanya** file modul milik proses tersebut dan menjalankan `Application.create(module)` secara langsung.

| Sifat                          | Perilaku                                                                 |
| ------------------------------ | ------------------------------------------------------------------------ |
| Fork                           | N — satu per `IProcessEntry` (× `instances`)                             |
| Memori                         | Minimum per proses — hanya apa yang digunakan modul tersebut             |
| Waktu boot                     | Lebih singkat per proses; total mungkin serupa tetapi dapat diparalelkan |
| Kasus penggunaan               | Aplikasi multi-proses modern, worker pool, kebutuhan isolasi             |
| Semantik crash                 | Per proses; daemon hanya memulai ulang proses yang gagal                 |

Setel `bootstrap` pada `IEcosystemAppEntry` untuk mode module-worker (`defineSystem` dengan `processes: [...]`), atau `script` untuk mode proses-tunggal classic.

## App handle {#app-handle}

`AppHandle` adalah catatan supervisor per aplikasi yang disimpan di dalam orkestrator. Catatan ini memuat:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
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

Handshake ready bersifat wajib — daemon tidak menganggap sebuah aplikasi "running" hingga setidaknya satu child melaporkan siap.

## Bootstrap loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Memuat `bootstrapPath` eksplisit yang dideklarasikan pada `IEcosystemAppEntry.bootstrap`. Di lingkungan produksi, ketika `bootstrapPath` menunjuk ke `/src/<rel>.ts` dan output build `/dist/<rel>.js` yang cocok tersedia, `bootstrap-loader.ts` memetakan ke file terkompilasi tersebut secara otomatis (`toCompiledPath()`); komponen ini tidak melakukan penemuan otomatis terhadap file `<cwd>/dist/bootstrap.js` atau `<cwd>/src/bootstrap.ts` yang tidak dideklarasikan.

Ketika file yang diselesaikan adalah TypeScript, file tersebut dirutekan melalui kompiler TS tertanam. Ketika sudah berupa JS terkompilasi, file tersebut langsung di-`import`.

## Kompiler TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Pembaca deklarasi mengompilasi definisi bootstrap TypeScript dengan esbuild sehingga Node biasa dapat memeriksa topologi terbaru sebelum memulai worker. Pembacaan deklarasi, build worker, dan rebuild yang dipantau berbagi `runtime-package-resolution.ts`:

- Dependensi workspace TypeScript dikompilasi bersama impor relatifnya, dekorator, dan properti parameter konstruktor. Ekspor paket khusus ESM dapat berfungsi.
- Paket SDK dan registri yang sudah dikompilasi tetap bersifat eksternal, mempertahankan identitas modul dan DI yang terpasang. Setiap impor mempertahankan dependensi yang dipilih dari paket aslinya, termasuk versi dependensi privat milik sebuah pustaka.
- Path eksternal bersifat relatif terhadap **direktori output fisik**. Proyek yang terdaftar dapat berupa symlink direktori; Node menyelesaikan symlink tersebut saat mengimpor output. Menggunakan kedalaman leksikalnya akan menghasilkan path dependensi yang tidak valid. Path ESM juga mempertahankan spasi, `#`, dan `%` melalui pengodean URL.

Kualifikasikan stack pengembangan melalui path terdaftarnya, termasuk symlink apa pun, bukan hanya melalui checkout fisiknya. Verifikasikan peluncuran awal, pengeditan pustaka bersama yang memicu rebuild terpantau, dan restart manual baru setelah menonaktifkan watch. Langkah ini memeriksa kebijakan kompilasi yang sama dengan yang digunakan oleh pemilik residen.

| Perilaku                           | Kapan                                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| Kompilasi baru                     | Setiap pemanggilan `compileBootstrap` (tanpa cache mtime atau penggunaan ulang lintas peluncuran) |
| Kesalahan kompilasi                | Dilempar — diteruskan ke pemanggil                                                                 |
| Source map                         | Eksternal (`sourcemap: 'external'`) ketika `onInputs` disediakan; jika tidak `false`               |
| Lokasi output                      | Di sebelah sumber sebagai dotfile eksklusif `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (di-gitignore), dihapus tautannya saat rilis / proses keluar — tanpa direktori cache global |

## Resolver dependensi — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Membaca grafik topologi yang tersirat oleh deklarasi `topology` (`expose` / `access`) masing-masing proses. Menghitung urutan startup sehingga **provider** dimulai sebelum **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proses yang mendeklarasikan `topology: { access: ['SomeService'] }` menunggu proses yang mendeklarasikan `topology: { expose: true }` pada `SomeService` menjadi siap. Siklus dideteksi dan dilaporkan sebagai kesalahan konfigurasi saat boot.

## Router layanan — `service-router.ts` {#service-router--service-routerts}

Merutekan panggilan RPC antara orkestrator dan proses aplikasi individual. Ketika perintah daemon `exec({name, service, method, args})` tiba, router:

1. Mencari `AppHandle` berdasarkan nama aplikasi.
2. Menemukan proses di dalam aplikasi yang menghosting layanan yang diminta (melalui peta layanan yang ditemukan).
3. Meneruskan panggilan secara proksi melalui transport Netron milik proses tersebut.
4. Mengembalikan hasilnya.

Untuk mode pool (`instances > 1`), router mengirimkan melalui `execute()` milik PM pool, yang melakukan penyeimbangan beban di seluruh instans menggunakan kebijakan power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Dalam mode dev (atau saat `watch` aplikasi diaktifkan), orkestrator menjalankan `FileWatcher` per aplikasi yang dibangun di atas `fs.watch({ recursive: true })` bawaan Node (bukan chokidar). Saat file berubah:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristik:

- **Aplikasi mode bootstrap melewati `fs.watch` sepenuhnya.** Grafik impornya dipantau secara presisi oleh `BuildService` (`context.watch` milik esbuild), yang mengetahui persis file mana yang berkontribusi pada bundle — menjalankan `fs.watch` pada pohon yang sama di atasnya menghasilkan pemicu restart duplikat dan bertahap (penyebab utama badai restart pada mode dev).
- **Aplikasi classic / non-bootstrap** mendapatkan watcher `fs.watch`, yang saat terjadi perubahan melakukan debounce lalu memanggil `restartApp`.
- Direktori watch yang hilang dicatat pada level **error** (jika tidak, hot reload akan rusak secara diam-diam), bukan warn.
- **Kompilasi sebelum berhenti & insiden watch:** sebelum menghentikan generasi yang sedang melayani, pemilik eksekusi menyiapkan semua bundle proses (atau mengompilasi TypeScript classic / menjalankan pemeriksaan sintaks Node pada JavaScript classic). Build yang gagal membiarkan PID yang melayani dan registrasi watch tetap utuh, mencatat `SourceWatchReading` terstruktur (`build.state`, `attempt`, `accepted`, dan `issue` yang telah disanitasi yang ditampilkan oleh `omnitron watch status` dan Console), serta menghapus entry point terkompilasi sementara yang dimiliki saat child keluar.

Debounce default adalah **300 ms**, dapat ditimpa per aplikasi melalui konfigurasi `watch`; penyimpanan editor sering menghasilkan beberapa event, sehingga watcher menggabungkan lonjakan event menjadi satu restart per jendela waktu.

## Classic launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Melakukan fork `entry.script` secara langsung dalam grup proses terpisah (mengompilasi `.ts` melalui esbuild dengan fallback `tsx`) dan menunggu kesiapan. Mengelola:

- Penyaluran stdio untuk pengumpulan log.
- Penerusan sinyal (`SIGTERM` → child).
- Deteksi crash melalui observasi kode keluar dan pembersihan entry point terkompilasi sementara yang dimiliki saat child keluar (diabaikan oleh file watcher; timer backoff cooldown restart-crash classic dikelola oleh `OrchestratorService.coolDownTimers`).

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Kelas generik yang kompatibel dengan `@Process` yang dibuat instansinya oleh worker-runtime PM untuk setiap entri topologi berbasis modul (satu per `IProcessEntry`). Orkestrator menghubungkannya melalui `ProcessSupervisor` PM alih-alih melakukan fork pada file ini secara langsung. Setiap worker:

1. Menerima `bootstrapPath` + `processName` melalui `init(bootstrapPath, processName)`.
2. Memuat definisi bootstrap untuk menemukan `IProcessEntry` yang cocok.
3. Mengimpor file `module` milik proses.
4. Menemukan provider berdekorator `@Service` dalam metadata modul.
5. Membuat `Application` Titan dengan modul entri tersebut.
6. Menjalankan siklus hidup (`onInit` → `onStart`; ketika `activation: 'after-ready'` dideklarasikan, `hooks.prepare(app, signal)` mengembalikan `PreparedOperation`, dan pemilik memverifikasi semua worker dan probe sebelum memanggil `claim` dan sekali lagi sebelum `activate`, menguras pekerjaan yang telah disiapkan sebelum pelepasan provider).
7. Mengekspos metode layanan melalui Netron RPC dan melaporkan siap.

Sebuah invarian kunci: child mengimpor **satu file modul** yang dideklarasikan di `IProcessEntry.module` — bukan keseluruhan bootstrap — sehingga aplikasi dengan 10 proses memuat 10 himpunan bagian kode yang saling lepas.

## Identitas Titan dan jalur aplikasi terinstal {#titan-identity-and-installed-application-paths}

Aplikasi dan adaptor bootstrap-nya harus menyelesaikan instalasi fisik Titan yang sama. Dua salinan dari versi yang sama mengekspor kelas `Container` yang berbeda. Jika injeksi dependensi melaporkan ketidakcocokan identitas, periksa kedua jalur dalam diagnostik startup dan pulihkan instalasi beku aplikasi.

Baik daemon tergandeng (*coupled*) maupun residen menyelesaikan adaptor dari dependensi aplikasi saat ini. Pembaca baru berjalan satu kali per generasi aplikasi, sehingga proses tunggal dan worker pool berbagi adaptor yang dipilih. Adaptor yang rusak atau instalasi Titan yang berbeda mencegah peluncuran. Ketika hanya Titan yang terinstal, aplikasi dapat menggunakan adaptor pemilik (*owner adapter*) yang menyelesaikan Titan yang sama.

Mode tergandeng (*coupled*) juga menerima bootstrap polos tanpa paket kerangka kerja yang terinstal maupun dideklarasikan. Dalam kasus tersebut, daemon menyediakan adaptornya sendiri.

Perilaku ini diumumkan sebagai kapabilitas pemilik `applicationRuntimeResolution: 1`, yang dilaporkan dalam `execution.ownerCapabilities` oleh `omnitron status --json` dan API status daemon bersama. Pemilik versi lama dapat mempertahankan resolusi paket Node di seluruh restart aplikasi. Mengganti `node_modules` di bawah jalur bootstrap absolut yang sama kemudian dapat meluncurkan adaptor sebelumnya terhadap aplikasi baru. Memperbarui backend saja tidak memperbarui resolver milik pemilik. Pulihkan SDK aplikasi yang koheren sebelumnya atau siapkan transisi pemilik yang terkualifikasi dengan jeda aplikasi dan rollback.

Untuk pembaruan SDK pengembangan, jeda hanya pengawas sumber (*source watcher*) dan aplikasi yang terdampak, lakukan instalasi dependensi beku secara normal, lalu mulai ulang aplikasi tersebut melalui Omnitron untuk membangun ulang titik masuknya. Pertahankan pilihan pengawas proyek lain. Verifikasi kesiapan sebelum memulihkan pilihan asli. Kualifikasi harus menguji peningkatan dan rollback di bawah satu pemilik residen; impor yang berhasil dari shell baru tidak mencakup riwayat resolusi yang di-cache.

Untuk aplikasi terinstal, simpan setiap revisi kode dan dependensinya dalam direktori fisik yang terpisah. Pertahankan jalur registrasi dan status proyek. Verifikasi peluncuran baru melalui pemilik yang ada, ulangi permulaan aplikasi biasa, dan uji pengembalian ke instalasi sebelumnya. Periksa perintah pekerjaan secara terpisah ketika pekerjaan terjadwal meluncurkan interpreter-nya sendiri. Stack pengembangan lokal biasa menjalankan pohon kerjanya.

## Janitor proses — `process-janitor.ts` {#process-janitor--process-janitorts}

Pemindaian latar belakang yang membersihkan:

- **Orphan** — proses anak yang `AppHandle`-nya tidak lagi ada
  (misalnya, daemon dimatikan di tengah proses spawn).
- **Zombie** — proses anak yang sudah keluar tetapi status keluarnya
  belum dikumpulkan.

Berjalan secara berkala; tidak pernah cukup agresif untuk mematikan proses anak
yang sah. Keberadaan janitor berarti restart daemon tidak
meninggalkan kebocoran PID anak yang yatim piatu.

## Layanan build — `build-service.ts` {#build-service--build-servicets}

Melakukan pra-bundling setiap titik masuk proses (melalui esbuild) ke dalam
direktori `.omnitron-build/` milik aplikasi sehingga daemon mengimpor satu
`bootstrap.js` yang telah dikompilasi alih-alih mengompilasi ulang sumber pada setiap peluncuran.
Ini adalah jalur bundling runtime; ini juga menggerakkan pengawas graf impor esbuild
yang digunakan untuk hot reload mode bootstrap.

> **Tarball** deployment untuk `omnitron deploy build <app>` merupakan
> jalur terpisah: prosesnya melewati `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), yang menjalankan
> `pnpm build` milik aplikasi, menyelesaikan dependensi workspace, dan menulis
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI melaporkan jalur artifak, versi, ukuran, dan checksum.

## Semantik muat ulang {#reload-semantics}

`omnitron reload <app>` memicu muat ulang bergulir (*rolling reload*) jika didukung:

- Dalam **mode module-worker**: `ProcessSupervisor.restartChild()` memulai ulang setiap
  proses anak yang dideklarasikan secara berurutan, **berhenti pada kegagalan anak pertama,
  perubahan identitas, atau batas waktu kesehatan 30 detik** alih-alih melanjutkan ke anak
  berikutnya. Pool multi-instans (`instances > 1`)
  menguras (*drain*) worker sembari menyiapkan penggantinya hingga siap; anak instans tunggal berhenti
  dan mulai ulang dengan jeda singkat.
- Dalam **mode klasik** (atau aplikasi apa pun tanpa supervisor): langsung beralih ke
  `restartApp(name)` (henti lalu mulai — tanpa fork berdampingan).

(Menghilangkan `<app>` pada `omnitron reload` akan memanggil `restartAll()`.)

## Kontrol pengawasan (API operator) {#watch-control-operator-api}

Layanan `OmnitronDaemon` mengekspos:

| Metode                                    | Efek                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Mulai mengawasi aplikasi yang tercantum (semua jika dihilangkan) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Hentikan semua pengawas berkas                        |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` di mana setiap entri membawa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Periksa, tangguhkan, atau lanjutkan pengawasan sumber per aplikasi dengan tanda terima (*receipt*) |

CLI mengekspos ini secara implisit melalui flag `--no-watch`
pada `omnitron up` — saat runtime, Anda dapat mengaktifkan atau menonaktifkannya tanpa restart.

## Observabilitas per aplikasi {#per-app-observability}

Setiap aplikasi yang diluncurkan melaporkan:

- **log stdio** → diserap oleh layanan pengumpul log milik daemon.
- **Metrik proses** diambil sampelnya oleh daemon. Sampel worker mencapai controller melalui outbox replikasi terautentikasi.
- **Probe kesehatan** → ditarik oleh penjadwal kesehatan milik daemon.
- **Siap / shutdown** → jabat tangan IPC pada kanal fork.

Orkestrator menginstrumentasikan setiap fork sehingga sinyal-sinyal ini
otomatis — aplikasi tidak perlu menghubungkan apa pun secara eksplisit selain
memuat modul `titan-health` / `titan-metrics`.

## Pemulihan kegagalan {#failure-recovery}

| Gejala                             | Respons orkestrator                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Anak keluar dengan status non-nol  | Terapkan kebijakan restart; backoff; simpan `restarts++`       |
| Anak mengalami timeout saat jabat tangan siap | Perlakukan sebagai kegagalan mulai; backoff; coba ulang hingga `maxRestarts` |
| Ketidakcocokan identitas kontainer | Tampilkan galat; tandai aplikasi `crashed`; tanpa coba ulang otomatis |
| Galat kompilasi TS                 | Tampilkan galat; jika mode dev, pengawas akan mencoba ulang saat penyimpanan berikutnya |
| Modul bootstrap tidak ditemukan    | Tandai `crashed`; tampilkan galat dari loader                  |
| Janitor menemukan orphan           | Kirim `SIGKILL` ke orphan; catat log                           |

## Anti-pola {#anti-patterns}

- **Satu bootstrap besar dengan banyak `@Module` dalam mode klasik.**
  Memuat semuanya dalam satu proses. Sebaiknya gunakan mode module-worker dengan
  satu proses per kepentingan.
- **Mengutak-atik DB status daemon untuk menghapus aplikasi yang crash.** Gunakan
  `omnitron stop project/stack/app` untuk menangani aplikasi yang terdampak.
- **Pengawas berkas di produksi.** Memboroskan CPU dan berisiko
  melakukan hot-reload pada produksi secara tidak sengaja saat ada dorongan konfigurasi. Ekosistem produksi
  harus menyetel `watch: false` pada entri stack atau aplikasi
  (atau memulai daemon dengan `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Deklarasi topologi siklik.** Resolver dependensi
  mendeteksi siklus dan menolak untuk memulai. Lakukan refaktor untuk memutus
  siklus (sering kali: perkenalkan modul antarmuka bersama yang diimpor oleh kedua
  sisi).
- **Mencampur mode klasik dan mode worker dalam satu aplikasi.** Pilih salah satu.
  Orkestrator dapat menjalankan kedua mode secara berdampingan, tetapi hanya antar-aplikasi —
  di dalam satu aplikasi, modenya bersifat global.

## Konfirmasi penghentian {#stop-acknowledgements}

Sebuah aplikasi ditandai `stopped` hanya setelah supervisor, grup proses klasik,
dan pool topologinya mengonfirmasi terminasi. Pool yang gagal mempertahankan handle-nya untuk
pemulihan. Peluncur klasik menggunakan pembantu terminasi proses milik Titan; sinyal yang
terkirim atau waktu tunggu yang kedaluwarsa tidak dapat menjadi penghentian yang berhasil.

Pembongkaran infrastruktur melaporkan kontainer yang gagal serta mempertahankan kepemilikan stack dan
reservasi port hingga penghapusan berhasil. Adaptor Docker Xec menyelesaikan nama
menjadi ID kontainer yang tidak dapat diubah (*immutable*) dan memverifikasi ketiadaannya setelah penghapusan. Nama yang diganti,
daemon yang tidak tersedia, atau permintaan yang ditolak merupakan kegagalan eksplisit.

Adaptor Docker Xec mempertahankan masa tenggang penghentian yang diminta dan memberi
waktu bagi konfirmasi transpor. Jika tenggat waktu kedaluwarsa, hasilnya
tidak diketahui. Periksa kontainer berdasarkan ID aslinya sebelum mencoba ulang atau
melakukan eskalasi.

Penarikan layanan RPC merupakan bagian dari konfirmasi. Penarikan yang gagal mempertahankan
router-nya untuk dicoba ulang sementara terminasi proses tetap berjalan. Pool yang telah dihancurkan menolak
spawn latar belakang yang terlambat; penghancuran bersifat terminal.

Pemilik menyimpan pagar SQLite dengan durabilitas FULL per proyek/stack. Pagar ini mengikat penghentian
ke generasi handle yang tepat dan identitas operasi. Pelanjutan otomatis tidak dapat
menghapus penghentian yang disengaja. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk tanda terima controller/node, prasyarat peluncuran, dan batas alokasi yang tersisa.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — apa yang memanggil orkestrator
- [Arsitektur](./architecture.md) — di mana orkestrator berada
- [titan-pm](../titan/modules/pm.mdx) — manajer proses yang menjadi dasar
  orkestrator
- [Referensi layanan](./services-reference.md) — `OmnitronDaemon.exec`
  diarahkan melalui router layanan
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
