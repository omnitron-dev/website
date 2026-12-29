---
sidebar_position: 5
id: "id/omnitron/orchestrator"
slug: "/id/docs/omnitron/orchestrator"
title: "Orkestrator"
description: "Pipeline peluncuran per aplikasi — bootstrap, fork, watch, dan serah terima."
locale: "id"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Orkestrator {#orchestrator}

Orkestrator adalah pipeline peluncuran per-aplikasi milik daemon. Daemon memutuskan **kapan** memulai sebuah aplikasi; orkestrator menangani **bagaimana** — menemukan bootstrap, mengompilasi TypeScript jika diperlukan, menyelesaikan dependensi, melakukan fork child process yang tepat, menghubungkan DI, memasang file watcher di mode dev, mengawasi crash, dan menghentikan proses dengan bersih.

Diverifikasi terhadap `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — layanan tingkat atas
- `app-handle.ts` — state supervisor per aplikasi
- `bootstrap-loader.ts` — menemukan + memuat bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint bootstrap per aplikasi (classic)
- `module-worker-process.ts` — entrypoint per proses (mode worker)
- `classic-launcher.ts` — fork bootstrap mode classic
- `ts-compiler.ts` — kompilasi TypeScript JIT
- `file-watcher.ts` — hot reload di mode dev
- `dependency-resolver.ts` — urutan startup berdasarkan topologi
- `service-router.ts` — perutean RPC ke aplikasi
- `process-janitor.ts` — pembersihan proses orphan + zombie
- `build-service.ts` — bundel produksi / tarball
:::

## Dua mode peluncuran {#two-launch-modes}

Orkestrator mendukung dua bentuk peluncuran aplikasi yang berbeda. Mode dipilih secara ketat dari deklarasi `IEcosystemAppEntry`: entri yang menetapkan `bootstrap` berjalan dalam **mode bootstrap (module-worker)**, sedangkan entri yang menetapkan `script` berjalan dalam **mode classic**.

### Mode classic {#classic-mode}

Satu child process menjalankan berkas `script` entri secara langsung dalam grup proses terpisah (detached). Entrypoint tersebut bertanggung jawab untuk membuat setiap `Application`, setiap `@Module`, dan seluruh manajemen sub-proses internalnya.

| Karakteristik                  | Perilaku                                                               |
| ------------------------------ | ---------------------------------------------------------------------- |
| Fork                           | 1 per aplikasi                                                         |
| Memori                         | Semua modul Titan dalam satu proses                                    |
| Waktu boot                     | Lebih tinggi — memuat semuanya                                         |
| Kasus penggunaan               | Aplikasi lawas, layanan bergaya monolit                                |
| Semantik crash                 | Cakupan aplikasi; seluruh proses mati, daemon memulainya ulang         |

### Mode module-worker (default untuk aplikasi baru) {#module-worker-mode-default-for-new-apps}

Satu child process per `IProcessEntry` yang dideklarasikan dalam `defineSystem({processes: [...]})`. Setiap child mengimpor **hanya** berkas modul milik proses tersebut dan menjalankan `Application.create(module)` secara langsung.

| Karakteristik                  | Perilaku                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------- |
| Fork                           | N — satu per `IProcessEntry` (× `instances`)                                 |
| Memori                         | Minimum per proses — hanya apa yang digunakan modul tersebut                 |
| Waktu boot                     | Lebih rendah per proses; total mungkin serupa namun dapat diparalelkan       |
| Kasus penggunaan               | Aplikasi multi-proses modern, worker pool, kebutuhan isolasi                 |
| Semantik crash                 | Per proses; daemon hanya memulai ulang proses yang gagal                     |

Tetapkan `bootstrap` pada `IEcosystemAppEntry` untuk mode module-worker (`defineSystem` dengan `processes: [...]`), atau `script` untuk mode single-process classic.

## App handle {#app-handle}

`AppHandle` adalah catatan supervisor per-aplikasi yang disimpan di dalam orkestrator. Catatan ini menyimpan:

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

Satu `AppHandle` per aplikasi. Handle ini tetap bertahan saat restart; referensi `childProcess` / `supervisor` diganti pada setiap peluncuran ulang.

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

Handshake ready bersifat wajib — daemon tidak menganggap sebuah aplikasi berstatus "running" hingga setidaknya satu child melaporkan siap.

## Bootstrap loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Memuat `bootstrapPath` eksplisit yang dideklarasikan pada `IEcosystemAppEntry.bootstrap`. Di lingkungan produksi, ketika `bootstrapPath` mengarah ke `/src/<rel>.ts` dan output build `/dist/<rel>.js` yang cocok tersedia, `bootstrap-loader.ts` memetakan ke berkas terkompilasi tersebut secara otomatis (`toCompiledPath()`); komponen ini tidak melakukan penemuan otomatis terhadap berkas `<cwd>/dist/bootstrap.js` atau `<cwd>/src/bootstrap.ts` yang tidak dideklarasikan.

Ketika berkas yang terselesaikan adalah TypeScript, ia dirutekan melalui kompiler TS bawaan. Ketika berkas tersebut sudah berupa JS terkompilasi, ia melakukan `import` secara langsung.

## Kompiler TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Pembaca deklarasi mengompilasi definisi bootstrap TypeScript dengan esbuild sehingga Node biasa dapat memeriksa topologi terbaru sebelum menjalankan worker. Pembacaan deklarasi, build worker, dan rebuild terpantau berbagi `runtime-package-resolution.ts`:

- Dependensi workspace TypeScript dikompilasi beserta impor relatif, dekorator, dan properti parameter konstruktornya. Ekspor paket khusus ESM dapat berfungsi.
- Paket SDK dan registri terkompilasi tetap bersifat eksternal, menjaga modul terpasang dan identitas DI mereka. Setiap impor mempertahankan dependensi yang dipilih dari paket aslinya, termasuk versi dependensi privat milik sebuah pustaka.
- Jalur eksternal bersifat relatif terhadap **direktori output fisik**. Proyek yang terdaftar dapat berupa symlink direktori; Node menyelesaikan symlink tersebut saat mengimpor output. Penggunaan kedalaman leksikalnya akan menghasilkan jalur dependensi yang tidak valid. Jalur ESM juga mempertahankan spasi, `#`, dan `%` melalui pengodean URL.

Kualifikasikan stack pengembangan melalui jalur terdaftarya, termasuk symlink apa pun, bukan hanya melalui checkout fisik. Verifikasi peluncuran awal, penyuntingan shared library yang memicu rebuild terpantau, serta restart manual baru setelah menonaktifkan watch. Hal ini memeriksa kebijakan kompilasi yang sama yang digunakan oleh resident owner.

> Modul ini berstatus `@deprecated` — digantikan oleh `BuildService`, yang melakukan pra-bundel untuk setiap entry point. Modul ini dipertahankan untuk fallback bootstrap-loader dan kompatibilitas classic-launcher.

| Perilaku                           | Kapan                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Kompilasi baru                     | Cold start; cache miss (berdasarkan mtime sumber)                                                                          |
| Output cache digunakan ulang       | `mtime` sumber tidak berubah sejak kompilasi terakhir                                                                      |
| Kesalahan kompilasi                | Dilempar — diteruskan ke pemanggil                                                                                         |
| Source map                         | Tidak dihasilkan (`sourcemap: false`)                                                                                      |
| Lokasi output                      | Di samping berkas sumber sebagai `<name>.omnitron-compiled.mjs` (masuk gitignore), dihapus setelah diimpor di jalur daemon — tidak ada direktori cache global |

## Resolver dependensi — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Membaca graf topologi yang tersirat dari deklarasi `topology` setiap proses (`expose` / `access`). Menghitung urutan startup sedemikian rupa sehingga **provider** berjalan sebelum **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proses yang mendeklarasikan `topology: { access: ['SomeService'] }` menunggu proses yang mendeklarasikan `topology: { expose: true }` pada `SomeService` hingga siap. Siklus dideteksi dan dilaporkan sebagai kesalahan konfigurasi saat boot.

## Router layanan — `service-router.ts` {#service-router--service-routerts}

Merutekan panggilan RPC antara orkestrator dan masing-masing proses aplikasi. Ketika `exec({name, service, method, args})` dari daemon tiba, router akan:

1. Mencari `AppHandle` berdasarkan nama aplikasi.
2. Menemukan proses di dalam aplikasi yang menjadi host layanan yang diminta (melalui peta layanan yang ditemukan).
3. Meneruskan panggilan melalui transport Netron milik proses tersebut.
4. Mengembalikan hasilnya.

Untuk mode pool (`instances > 1`), router mengirimkan panggilan melalui `execute()` milik pool PM, yang melakukan penyeimbangan beban antar instance menggunakan kebijakan power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Dalam mode dev (atau ketika `watch` suatu aplikasi diaktifkan), orkestrator menjalankan `FileWatcher` per aplikasi yang dibangun di atas `fs.watch({ recursive: true })` bawaan Node (bukan chokidar). Saat berkas berubah:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristik:

- **Aplikasi mode bootstrap sepenuhnya melewati `fs.watch`.** Graf impornya dipantau secara presisi oleh `BuildService` (esbuild `context.watch`), yang mengetahui dengan tepat berkas mana yang berkontribusi pada bundel — menjalankan `fs.watch` pada pohon direktori yang sama di atasnya akan menghasilkan pemicu restart duplikat yang bertumpuk (penyebab utama badai restart pada mode dev).
- **Aplikasi mode classic / non-bootstrap** mendapatkan watcher `fs.watch`, yang pada saat terjadi perubahan melakukan debounce lalu memanggil `restartApp`.
- Direktori pantauan yang hilang dicatat pada level **error** (jika tidak, hot reload akan rusak secara diam-diam), bukan warn.

Debounce default adalah **300 ms**, dapat ditimpa per aplikasi melalui konfigurasi `watch`; penyimpanan dari editor sering menghasilkan beberapa event sekaligus, sehingga watcher menggabungkan lonjakan event tersebut menjadi satu kali restart per jendela waktu.

## Classic launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Melakukan fork `entry.script` secara langsung dalam grup proses terpisah (mengompilasi `.ts` melalui esbuild dengan fallback `tsx`) dan menunggu kesiapan. Mengelola:

- Penerusan stdio untuk pengumpulan log.
- Penerusan sinyal (`SIGTERM` → child).
- Deteksi crash melalui pengamatan exit-code.
- Timer backoff crash-restart per aplikasi.

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Kelas generik yang kompatibel dengan `@Process` yang diinstansiasi oleh worker-runtime PM untuk setiap entri topologi berbasis modul (satu per `IProcessEntry`). Orkestrator menghubungkan ini melalui `ProcessSupervisor` milik PM alih-alih melakukan fork berkas ini secara langsung. Setiap worker:

1. Menerima `bootstrapPath` + `processName` melalui `init(bootstrapPath, processName)`.
2. Memuat definisi bootstrap untuk menemukan `IProcessEntry` yang cocok.
3. Mengimpor berkas `module` milik proses tersebut.
4. Menemukan provider yang didekorasi `@Service` di dalam metadata modul.
5. Membuat `Application` Titan dengan modul milik entri tersebut.
6. Menjalankan siklus hidup (`onInit` → `onStart`).
7. Mengekspos metode layanan melalui Netron RPC dan melaporkan siap.

Satu invarian utama: child hanya mengimpor **satu berkas modul** yang dideklarasikan di `IProcessEntry.module` — bukan keseluruhan bootstrap — sehingga aplikasi dengan 10 proses memuat 10 himpunan kode yang saling terpisah.

## Identitas Titan dan jalur aplikasi terpasang {#titan-identity-and-installed-application-paths}

Aplikasi dan adaptor bootstrap-nya harus menyelesaikan ke instalasi fisik Titan yang sama. Dua salinan dari versi yang sama mengekspor kelas `Container` yang berbeda. Jika injeksi dependensi melaporkan ketidakcocokan identitas, periksa kedua jalur dalam diagnostik startup dan pulihkan instalasi frozen aplikasi.

Baik daemon terkopel maupun daemon residen menyelesaikan adaptor dari dependensi aplikasi saat ini. Pembaca baru berjalan satu kali per generasi aplikasi, sehingga proses tunggal dan worker pool berbagi adaptor yang dipilih. Adaptor yang rusak atau instalasi Titan yang berbeda akan mencegah peluncuran. Ketika hanya Titan yang terpasang, aplikasi dapat menggunakan adaptor pemilik yang menyelesaikan Titan yang sama tersebut.

Mode terkopel juga menerima bootstrap polos tanpa paket kerangka kerja yang terpasang atau dideklarasikan. Dalam kasus tersebut, daemon menyediakan adaptornya sendiri.

Perilaku ini diiklankan sebagai kapabilitas pemilik `applicationRuntimeResolution: 1`, yang dilaporkan di `execution.ownerCapabilities` oleh `omnitron status --json` dan API status daemon bersama. Pemilik versi lama dapat mempertahankan resolusi paket Node di seluruh restart aplikasi. Mengganti `node_modules` di bawah jalur bootstrap absolut yang sama kemudian dapat meluncurkan adaptor sebelumnya terhadap aplikasi baru. Memperbarui backend saja tidak memperbarui resolver pemilik. Pulihkan SDK aplikasi koheren sebelumnya atau siapkan transisi pemilik yang memenuhi syarat dengan penjedaan aplikasi dan rollback.

Untuk pembaruan SDK pengembangan, jeda hanya pengawas sumber dan aplikasi yang terdampak, lakukan instalasi dependensi frozen seperti biasa, lalu mulai ulang aplikasi tersebut melalui Omnitron untuk membangun ulang titik masuknya. Pertahankan pilihan pengawas proyek lain. Verifikasikan kesiapan sebelum memulihkan pilihan awal. Kualifikasi harus menguji upgrade dan rollback di bawah satu pemilik residen; impor yang berhasil dari shell baru tidak mencakup riwayat resolusi yang di-cache.

Untuk aplikasi terpasang, simpan setiap revisi kode dan dependensinya di direktori fisik yang terpisah. Pertahankan jalur registrasi dan status proyek. Verifikasikan peluncuran baru melalui pemilik yang ada, ulangi start aplikasi biasa, dan uji pengembalian ke instalasi sebelumnya. Periksa perintah pekerjaan secara terpisah ketika pekerjaan terjadwal meluncurkan interpreternya sendiri. Stack pengembangan lokal biasa menjalankan pohon kerjanya.

## Janitor proses — `process-janitor.ts` {#process-janitor--process-janitorts}

Penyisiran latar belakang yang membersihkan:

- **Yatim (orphans)** — proses anak yang `AppHandle`-nya tidak lagi ada
  (misalnya, daemon dimatikan di tengah proses spawn).
- **Zombi (zombies)** — proses anak yang sudah keluar tetapi status
  keluarnya belum diambil.

Berjalan secara berkala; tidak pernah cukup agresif untuk mematikan
proses anak yang sah. Keberadaan janitor berarti restart daemon tidak
meninggalkan kebocoran PID anak yang yatim.

## Layanan build — `build-service.ts` {#build-service--build-servicets}

Mempaketkan terlebih dahulu setiap titik masuk proses (melalui esbuild)
ke dalam direktori `.omnitron-build/` milik aplikasi sehingga daemon
mengimpor satu file `bootstrap.js` terkompilasi alih-alih mengompilasi
ulang sumber di setiap peluncuran. Ini adalah jalur bundling runtime;
jalur ini juga menggerakkan pengawas grafik impor esbuild yang digunakan
untuk hot reload mode bootstrap.

> **Tarball** deployment untuk `omnitron deploy build <app>` adalah
> jalur terpisah: prosesnya melalui `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), yang menjalankan `pnpm build`
> aplikasi, menyelesaikan dependensi workspace, dan menulis
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI
> melaporkan jalur artefak, versi, ukuran, dan checksum.

## Semantik reload {#reload-semantics}

`omnitron reload <app>` memicu muat ulang bergulir jika didukung:

- Dalam **mode module-worker**: `ProcessSupervisor.restartChild()` memulai ulang setiap
  proses anak yang dideklarasikan secara berurutan. Pool multi-instans (`instances > 1`)
  mengosongkan worker sembari menyiapkan penggantinya hingga siap; proses anak instans
  tunggal berhenti dan mulai ulang dengan jeda singkat.
- Dalam **mode classic** (atau aplikasi apa pun tanpa supervisor): langsung beralih ke
  `restartApp(name)` (berhenti lalu mulai — tanpa fork berdampingan).

(Menghilangkan `<app>` pada `omnitron reload` akan memanggil `restartAll()`.)

## Kontrol pengawas (API operator) {#watch-control-operator-api}

Layanan `OmnitronDaemon` mengekspos:

| Metode | Efek |
| --- | --- |
| `enableWatch({apps?})` | Mulai mengawasi aplikasi yang terdaftar (semua jika dihilangkan) → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | Hentikan semua pengawas file |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dengan setiap entri membawa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Periksa, tangguhkan, atau lanjutkan pengawasan sumber per aplikasi dengan tanda terima |

CLI menampilkan fitur ini secara implisit melalui flag `--no-watch`
pada `omnitron up` — saat runtime, Anda dapat mengalihkannya tanpa perlu restart.

## Observabilitas per aplikasi {#per-app-observability}

Setiap aplikasi yang diluncurkan melaporkan:

- **Log stdio** → diserap oleh layanan pengumpul log daemon.
- **Metrik proses** diambil sampelnya oleh daemon. Sampel worker mencapai pengontrol melalui outbox replikasi terautentikasi.
- **Probe kesehatan** → ditarik oleh penjadwal kesehatan daemon.
- **Siap / mati** → jabat tangan IPC pada kanal fork.

Orkestrator menginstrumentasi setiap fork sehingga sinyal-sinyal ini
bersifat otomatis — aplikasi tidak perlu menghubungkan apa pun secara
eksplisit selain memuat modul `titan-health` / `titan-metrics`.

## Pemulihan kegagalan {#failure-recovery}

| Gejala | Respons orkestrator |
| --- | --- |
| Proses anak keluar bukan dengan nol | Terapkan kebijakan restart; backoff; simpan `restarts++` |
| Proses anak kehabisan waktu saat jabat tangan siap | Perlakukan sebagai kegagalan start; backoff; coba ulang hingga `maxRestarts` |
| Ketidakcocokan identitas kontainer | Tampilkan kesalahan; tandai aplikasi `crashed`; tanpa coba ulang otomatis |
| Kesalahan kompilasi TS | Tampilkan kesalahan; jika dalam mode dev, pengawas akan mencoba ulang pada penyimpanan berikutnya |
| Modul bootstrap tidak ditemukan | Tandai `crashed`; tampilkan kesalahan dari loader |
| Janitor menemukan proses yatim | `SIGKILL` proses yatim tersebut; catat ke log |

## Anti-pola {#anti-patterns}

- **Satu bootstrap raksasa dengan banyak `@Module` dalam mode classic.**
  Memuat semuanya dalam satu proses. Lebih baik gunakan mode module-worker
  dengan satu proses per bidang tanggung jawab.
- **Mengutak-atik DB status daemon untuk menghapus aplikasi yang crash.** Gunakan
  `omnitron stop project/stack/app` untuk menangani aplikasi yang terdampak.
- **Pengawas file di produksi.** Memboroskan CPU dan berisiko
  melakukan hot-reload produksi secara tidak sengaja saat ada dorongan konfigurasi.
  Ekosistem produksi sebaiknya menetapkan `watch: false` pada entri stack atau aplikasi
  (atau memulai daemon dengan `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Deklarasi topologi siklik.** Resolver dependensi
  mendeteksi siklus dan menolak untuk memulai. Lakukan refaktor untuk memutus
  siklus (sering kali: perkenalkan modul antarmuka bersama yang diimpor
  oleh kedua sisi).
- **Mencampur mode classic dan worker dalam satu aplikasi.** Pilih salah satu.
  Orkestrator dapat menjalankan kedua mode secara berdampingan, tetapi hanya
  antar-aplikasi — di dalam satu aplikasi, modenya bersifat global.

## Pengakuan penghentian {#stop-acknowledgements}

Sebuah aplikasi ditandai `stopped` hanya setelah supervisor, grup proses classic,
dan pool topologinya mengonfirmasi penghentian. Pool yang gagal mempertahankan handle-nya
untuk pemulihan. Peluncur classic menggunakan pembantu penghentian proses Titan; sinyal
yang terkirim atau waktu tunggu yang habis tidak dapat dianggap sebagai penghentian yang berhasil.

Pembongkaran infrastruktur melaporkan kontainer yang gagal dan mempertahankan kepemilikan
stack serta reservasi port hingga penghapusan berhasil. Adaptor Docker Xec menyelesaikan
nama menjadi ID kontainer yang tidak dapat diubah dan memverifikasi ketiadaannya setelah
penghapusan. Nama yang terganti, daemon yang tidak tersedia, atau permintaan yang ditolak
merupakan kegagalan eksplisit.

Adaptor Docker Xec mempertahankan masa tenggang penghentian yang diminta dan memberi
waktu bagi pengakuan transpor. Jika tenggat waktu habis, hasilnya tidak diketahui.
Periksa kontainer berdasarkan ID aslinya sebelum mencoba ulang atau melakukan eskalasi.

Penarikan layanan RPC adalah bagian dari pengakuan tersebut. Penarikan yang gagal
mempertahankan routernya untuk dicoba ulang sementara penghentian proses tetap berjalan.
Pool yang dihancurkan menolak spawn latar belakang yang terlambat; penghancuran bersifat terminal.

Pemilik menyimpan pagar SQLite dengan durabilitas FULL per proyek/stack. Pagar ini
mengikat penghentian ke generasi handle yang tepat dan identitas operasi. Lanjut otomatis
tidak dapat menghapus penghentian yang disengaja. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk tanda terima pengontrol/node, prasyarat peluncuran, dan batas alokasi yang tersisa.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — yang memanggil orkestrator
- [Arsitektur](./architecture.md) — di mana orkestrator berada
- [titan-pm](../titan/modules/pm.mdx) — manajer proses yang menjadi
  fondasi orkestrator
- [Referensi layanan](./services-reference.md) — `OmnitronDaemon.exec`
  merutekan melalui router layanan
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
