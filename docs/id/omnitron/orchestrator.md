---
sidebar_position: 5
id: "id/omnitron/orchestrator"
slug: "/id/docs/omnitron/orchestrator"
title: "Orkestrator"
description: "Pipeline peluncuran per aplikasi — bootstrap, fork, pemantauan, dan serah terima."
locale: "id"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orkestrator {#orchestrator}

Orkestrator adalah pipeline peluncuran per aplikasi milik daemon. Daemon
menentukan **kapan** memulai sebuah aplikasi; orkestrator menangani
**bagaimana** prosesnya — menemukan bootstrap, mengompilasi TypeScript jika diperlukan,
menyelesaikan dependensi, melakukan fork pada child process yang tepat, menghubungkan DI,
memasang file watcher di mode dev, mengawasi crash, dan menghentikan proses
dengan bersih.

Diverifikasi terhadap `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — layanan tingkat atas
- `app-handle.ts` — state supervisor per aplikasi
- `bootstrap-loader.ts` — menemukan + memuat bootstrap.{js,ts}
- `bootstrap-process.ts` — titik masuk bootstrap per aplikasi (klasik)
- `module-worker-process.ts` — titik masuk per proses (mode worker)
- `classic-launcher.ts` — melakukan fork bootstrap mode klasik
- `ts-compiler.ts` — kompilasi JIT TypeScript
- `file-watcher.ts` — hot reload di mode dev
- `dependency-resolver.ts` — pengurutan startup berdasarkan topologi
- `service-router.ts` — perutean RPC ke aplikasi
- `process-janitor.ts` — pembersihan orphan + zombie
- `build-service.ts` — bundle / tarball produksi
:::

## Dua mode peluncuran {#two-launch-modes}

Orkestrator mendukung dua bentuk peluncuran aplikasi yang berbeda. Mode dipilih
secara ketat dari deklarasi `IEcosystemAppEntry`: entri yang mengatur `bootstrap`
berjalan dalam **mode bootstrap (module-worker)**, sedangkan entri yang mengatur `script` berjalan dalam
**mode klasik**.

### Mode klasik {#classic-mode}

Satu child process menjalankan berkas `script` entri tersebut secara langsung dalam
process group yang terpisah (detached). Titik masuk tersebut bertanggung jawab membuat setiap
`Application`, setiap `@Module`, dan seluruh pengelolaan sub-proses
internal.

| Karakteristik                  | Perilaku                                                      |
| ------------------------------ | ------------------------------------------------------------- |
| Fork                           | 1 per aplikasi                                                |
| Memori                         | Semua modul Titan dalam satu proses                           |
| Waktu boot                     | Lebih lama — memuat semuanya                                  |
| Kasus penggunaan               | Aplikasi lawas (legacy), layanan bergaya monolit              |
| Semantik crash                 | Seluruh aplikasi; seluruh proses mati, daemon memulainya ulang |

### Mode module-worker (bawaan untuk aplikasi baru) {#module-worker-mode-default-for-new-apps}

Satu child process per `IProcessEntry` yang dideklarasikan di dalam
`defineSystem({processes: [...]})`. Setiap child **hanya** mengimpor
berkas modul milik proses tersebut dan menjalankan `Application.create(module)`
secara langsung.

| Karakteristik                  | Perilaku                                                               |
| ------------------------------ | ---------------------------------------------------------------------- |
| Fork                           | N — satu per `IProcessEntry` (× `instances`)                           |
| Memori                         | Minimum per proses — hanya apa yang digunakan modul tersebut           |
| Waktu boot                     | Lebih cepat per proses; total mungkin mirip tetapi dapat diparalelkan  |
| Kasus penggunaan               | Aplikasi multiproses modern, worker pool, kebutuhan isolasi            |
| Semantik crash                 | Per proses; daemon hanya memulai ulang proses yang gagal               |

Atur `bootstrap` pada `IEcosystemAppEntry` untuk mode module-worker (`defineSystem`
dengan `processes: [...]`), atau `script` untuk mode proses tunggal klasik.

## Handle aplikasi {#app-handle}

`AppHandle` adalah catatan supervisor per aplikasi yang disimpan di dalam
orkestrator. Record ini menyimpan:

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

Satu `AppHandle` per aplikasi. Handle bertahan melintasi restart; referensi
`childProcess` / `supervisor` diganti pada setiap
peluncuran ulang.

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

Handshake siap (ready handshake) bersifat wajib — daemon tidak menganggap
suatu aplikasi "berjalan" sebelum setidaknya satu child melaporkan siap.

## Pemuat bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Memuat `bootstrapPath` eksplisit yang dideklarasikan pada `IEcosystemAppEntry.bootstrap`.
Di produksi, ketika `bootstrapPath` menunjuk ke `/src/<rel>.ts` dan keluaran build
`/dist/<rel>.js` yang cocok tersedia, `bootstrap-loader.ts` memetakan ke berkas
terkompilasi tersebut secara otomatis (`toCompiledPath()`); pemuat ini tidak mendeteksi otomatis
berkas `<cwd>/dist/bootstrap.js` atau `<cwd>/src/bootstrap.ts` yang tidak dideklarasikan.

Ketika berkas yang terselesaikan adalah TypeScript, pemuat merutekannya melalui kompiler
TS tertanam. Ketika berkas sudah berupa JS terkompilasi, pemuat langsung melakukan `import`.

## Kompiler TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Pembaca deklarasi mengompilasi definisi bootstrap TypeScript dengan esbuild sehingga
Node biasa dapat memeriksa topologi terbaru sebelum memulai worker. Pembacaan deklarasi,
build worker, dan rebuild yang dipantau berbagi `runtime-package-resolution.ts`:

- Dependensi workspace TypeScript dikompilasi bersama impor relatif,
  dekorator, dan properti parameter konstruktornya. Ekspor paket khusus ESM tetap berfungsi.
- Paket SDK dan registri yang sudah terkompilasi tetap bersifat eksternal, menjaga identitas
  modul dan DI yang terpasang. Setiap impor mempertahankan dependensi yang dipilih dari
  paket aslinya, termasuk versi dependensi privat milik suatu pustaka.
- Path eksternal bersifat relatif terhadap **direktori keluaran fisik**. Proyek yang terdaftar
  dapat berupa symlink direktori; Node menyelesaikan symlink tersebut saat mengimpor
  keluaran. Menggunakan kedalaman leksikalnya akan menghasilkan path dependensi yang tidak valid.
  Path ESM juga mempertahankan spasi, `#`, dan `%` melalui pengodean URL.

Kualifikasikan stack pengembangan melalui path terdaftarnya, termasuk symlink apa pun,
tidak hanya melalui checkout fisiknya. Verifikasi peluncuran awal, pengeditan
shared-library yang memicu rebuild terpantau, dan restart manual baru setelah menonaktifkan
pemantauan. Hal ini menguji kebijakan kompilasi yang sama dengan yang digunakan oleh resident owner.

| Perilaku                           | Kapan                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| Kompilasi baru                     | Setiap pemanggilan `compileBootstrap` (tanpa cache mtime atau penggunaan ulang antar peluncuran) |
| Galat kompilasi                    | Dilempar (thrown) — dimunculkan ke pemanggil                                          |
| Source map                         | Eksternal (`sourcemap: 'external'`) bila `onInputs` diberikan; jika tidak `false`      |
| Lokasi keluaran                    | Di sebelah sumber sebagai dotfile eksklusif `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (di-gitignore), dihapus (unlink) saat release / proses keluar — tanpa direktori cache global |

## Penyelesai dependensi — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Membaca graf topologi yang tersirat oleh deklarasi `topology` masing-masing proses
(`expose` / `access`). Menghitung urutan startup sedemikian rupa sehingga
**provider** dimulai sebelum **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proses yang mendeklarasikan `topology: { access: ['SomeService'] }`
menunggu proses yang mendeklarasikan `topology: { expose: true }` pada
`SomeService` hingga siap. Siklus dideteksi dan dilaporkan sebagai
galat konfigurasi saat boot.

## Router layanan — `service-router.ts` {#service-router--service-routerts}

Merutekan pemanggilan RPC antara orkestrator dan masing-masing proses
aplikasi. Ketika `exec({name, service, method, args})` milik daemon
tiba, router akan:

1. Mencari `AppHandle` berdasarkan nama aplikasi.
2. Menemukan proses di dalam aplikasi yang menghosting layanan yang
   diminta (melalui peta layanan yang ditemukan).
3. Memproksikan pemanggilan melalui transpor Netron milik proses tersebut.
4. Mengembalikan hasilnya.

Untuk mode pool (`instances > 1`), router meneruskan melalui
`execute()` milik pool PM, yang menyeimbangkan beban antar instans
menggunakan kebijakan power-of-two-choices (P2C).

## Pemantau berkas — `file-watcher.ts` {#file-watcher--file-watcherts}

Di mode dev (atau ketika `watch` aplikasi diaktifkan),
orkestrator menjalankan `FileWatcher` per aplikasi yang dibangun di atas
`fs.watch({ recursive: true })` bawaan Node (bukan chokidar). Saat berkas berubah:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristik:

- **Aplikasi mode bootstrap melewatkan `fs.watch` sepenuhnya.** Graf impornya
  dipantau secara presisi oleh `BuildService` (esbuild
  `context.watch`), yang mengetahui dengan tepat berkas mana saja yang berkontribusi pada
  bundle — menjalankan `fs.watch` pada pohon direktori yang sama di atasnya
  menghasilkan pemicu restart duplikat yang bersusulan (penyebab utama
  badai restart di mode dev).
- **Aplikasi klasik / non-bootstrap** mendapatkan pemantau `fs.watch`,
  yang saat terjadi perubahan melakukan debounce lalu memanggil `restartApp`.
- Direktori pantauan yang hilang dicatat pada tingkat **error** (jika tidak, hot reload
  rusak secara diam-diam), bukan warn.
- **Compile-before-stop & insiden pemantauan:** sebelum menghentikan generasi yang sedang melayani,
  execution owner menyiapkan semua bundle proses (atau mengompilasi TypeScript klasik /
  menjalankan pemeriksaan sintaks Node pada JavaScript klasik). Build yang gagal membiarkan PID
  yang melayani dan registrasi pemantauan tetap utuh, mencatat `SourceWatchReading` terstruktur
  (`build.state`, `attempt`, `accepted`, dan `issue` yang disanitasi yang ditampilkan oleh
  `omnitron watch status` dan Console), serta menghapus titik masuk terkompilasi sementara yang dimilikinya
  saat child keluar.

Debounce bawaan adalah **300 ms**, dapat ditimpa per aplikasi melalui
konfigurasi `watch`; penyimpanan dari editor sering menghasilkan beberapa event sekaligus, sehingga
pemantau menggabungkan lonjakan event tersebut menjadi satu restart per jendela waktu.

## Peluncur klasik — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Melakukan fork `entry.script` secara langsung dalam process group yang terpisah (mengompilasi `.ts` melalui
esbuild dengan fallback `tsx`) dan menunggu kesiapan. Mengelola:

- Penyaluran stdio (stdio piping) untuk pengumpulan log.
- Penerusan sinyal (`SIGTERM` → child).
- Deteksi crash melalui pengamatan kode keluar (exit-code) dan pembersihan titik masuk terkompilasi sementara yang dimilikinya saat child keluar (diabaikan oleh pemantau berkas; timer cooldown backoff crash-restart klasik dikelola oleh `OrchestratorService.coolDownTimers`).

## Titik masuk module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Kelas kompatibel-`@Process` generik yang diinstansiasi oleh runtime worker PM
untuk setiap entri topologi berbasis modul (satu per
`IProcessEntry`). Orkestrator menghubungkan ini melalui `ProcessSupervisor`
PM alih-alih melakukan fork berkas ini secara langsung. Setiap
worker:

1. Menerima `bootstrapPath` + `processName`-nya melalui
   `init(bootstrapPath, processName)`.
2. Memuat definisi bootstrap untuk menemukan
   `IProcessEntry` yang cocok.
3. Mengimpor berkas `module` proses tersebut.
4. Menemukan provider berdekorasi `@Service` di dalam metadata
   modul.
5. Membuat Titan `Application` dengan modul entri tersebut.
6. Menjalankan siklus hidup (`onInit` → `onStart`; ketika `activation: 'after-ready'` dideklarasikan,
   `hooks.prepare(app, signal)` mengembalikan `PreparedOperation`, dan owner memverifikasi
   semua worker serta probe sebelum memanggil `claim` dan sekali lagi sebelum `activate`, menguras
   pekerjaan yang disiapkan sebelum pelepasan provider).
7. Mengekspos metode layanan melalui Netron RPC dan melaporkan
   siap.

Sebuah invarian kunci: child hanya mengimpor **satu berkas modul**
yang dideklarasikan di `IProcessEntry.module` — bukan keseluruhan bootstrap —
sehingga aplikasi dengan 10 proses memuat 10 himpunan bagian kode yang saling lepas.

## Observasi grup layanan internal {#internal-service-group-observation}

Ketika aplikasi bootstrap yang terinstal bergantung pada
[grup layanan internal terisolasi](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), controller menyebarkan
`managedServiceGroups` ke dalam alokasi node dan pemilik eksekusi
melampirkan `internalServices` (`InternalServicePlan`) yang dibuat oleh pemilik sebelum
membuat worker (ditolak jika dideklarasikan langsung di input proyek):

- **Penyematan dan kekritisan paksa:** Sebelum meluncurkan worker, pemilik menyematkan
  kontainer, volume rootless, perintah probe, dan endpoint loopback masing-masing
  grup internal, serta memaksa setiap proses yang diawasi dalam aplikasi tersebut
  menjadi `critical: true`. Penyematan yang sama diperiksa ulang sebelum `claim`
  dan `activate` pada `activation: 'after-ready'`.
- **IPC worker dalam cakupan pemilik (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Worker terinstal yang terverifikasi menerima
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` pada
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), yang didukung oleh
  IPC parent-child khusus (`omnitron:observe-internal-services`, satu permintaan
  yang sedang berjalan per worker, batas waktu 12 detik, dibatalkan saat shutdown,
  dibatasi secara ketat pada fork pemiliknya).
- **Kesiapan peer terkonfirmasi (`workersReady`):** `workersReady` bernilai `true` hanya
  ketika worker yang meminta, setiap worker saudara di semua pool proses,
  dan rilis peluncuran terverifikasinya terkonfirmasi online baik sebelum maupun sesudah
  memeriksa grup internal, sehingga worker dapat menahan pekerjaan latar belakang hingga
  seluruh generasi aktif. Pemilik yang mendukung kontrak ini mengumumkan
  `internalServiceObservation: 1` di `execution.ownerCapabilities`.

## Identitas Titan dan jalur aplikasi terinstal {#titan-identity-and-installed-application-paths}

Aplikasi dan adapter bootstrap-nya harus mengarah ke instalasi fisik Titan yang sama. Dua salinan dari versi yang sama mengekspor kelas `Container` yang berbeda. Jika injeksi dependensi melaporkan ketidakcocokan identitas, periksa kedua jalur dalam diagnostik startup dan pulihkan instalasi beku aplikasi.

Baik daemon coupled maupun resident meresolusi adapter dari dependensi aplikasi saat ini. Pembaca baru dijalankan sekali per generasi aplikasi, sehingga proses tunggal dan worker pool berbagi adapter yang dipilih. Adapter yang rusak atau instalasi Titan yang berbeda mencegah peluncuran. Ketika hanya Titan yang terinstal, aplikasi dapat menggunakan adapter pemilik yang meresolusi Titan yang sama tersebut.

Mode coupled juga menerima bootstrap polos tanpa paket framework yang terinstal atau dideklarasikan. Dalam hal tersebut, daemon menyediakan adapternya sendiri.

Perilaku ini diumumkan sebagai kapabilitas pemilik `applicationRuntimeResolution: 1`, yang dilaporkan di `execution.ownerCapabilities` oleh `omnitron status --json` dan API status daemon bersama. Pemilik versi lama dapat mempertahankan resolusi paket Node di seluruh restart aplikasi. Mengganti `node_modules` di bawah jalur bootstrap absolut yang sama kemudian dapat meluncurkan adapter sebelumnya terhadap aplikasi baru. Memperbarui backend saja tidak memperbarui resolver milik pemilik. Pulihkan SDK aplikasi yang koheren sebelumnya atau siapkan transisi pemilik yang terkualifikasi dengan jeda aplikasi dan rollback.

Untuk pembaruan SDK pengembangan, jeda hanya source watcher dan aplikasi yang terdampak, lakukan instalasi dependensi beku seperti biasa, lalu restart aplikasi tersebut melalui Omnitron untuk membangun ulang titik masuknya. Pertahankan pilihan watcher proyek lain. Verifikasi kesiapan sebelum memulihkan pilihan semula. Kualifikasi harus menguji upgrade dan rollback di bawah satu pemilik resident; impor yang berhasil dari shell baru tidak mencakup riwayat resolusi yang di-cache.

Untuk aplikasi terinstal, simpan setiap revisi kode dan dependensinya di direktori fisik yang terpisah. Pertahankan jalur registrasi dan state proyek. Verifikasi peluncuran baru melalui pemilik yang ada, ulangi start aplikasi biasa, dan uji pengembalian ke instalasi sebelumnya. Periksa perintah job secara terpisah ketika job terjadwal meluncurkan interpreter-nya sendiri. Stack pengembangan lokal biasa menjalankan working tree-nya.

## Pembersih proses — `process-janitor.ts` {#process-janitor--process-janitorts}

Penyisiran latar belakang yang membersihkan:

- **Orphan** — proses anak yang `AppHandle`-nya tidak lagi
  ada (misalnya, daemon dimatikan saat sedang melakukan spawn).
- **Zombie** — proses anak yang sudah keluar tetapi status keluarnya
  belum diambil.

Berjalan secara berkala; tidak pernah cukup agresif untuk mematikan proses anak
yang sah. Keberadaan pembersih ini berarti restart daemon tidak
meninggalkan kebocoran PID anak yang menjadi orphan.

## Layanan build — `build-service.ts` {#build-service--build-servicets}

Melakukan pre-bundling pada setiap titik masuk proses (melalui esbuild) ke dalam
direktori `.omnitron-build/` aplikasi sehingga daemon mengimpor satu berkas
`bootstrap.js` terkompilasi alih-alih mengompilasi ulang sumber pada setiap peluncuran.
Ini adalah jalur bundling runtime; jalur ini juga menggerakkan watcher graf impor esbuild
yang digunakan untuk hot reload mode bootstrap.

> **Tarball** deployment untuk `omnitron deploy build <app>` adalah
> jalur terpisah: proses ini melalui `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), yang menjalankan
> `pnpm build` milik aplikasi, meresolusi dependensi workspace, dan menulis
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI melaporkan jalur artefak, versi, ukuran, dan checksum.

## Semantik muat ulang {#reload-semantics}

`omnitron reload <app>` memicu rolling reload jika didukung:

- Dalam **mode module-worker**: `ProcessSupervisor.restartChild()` me-restart setiap
  proses anak yang dideklarasikan secara berurutan, **berhenti pada kegagalan anak pertama,
  perubahan identitas, atau batas waktu kesehatan 30 detik** alih-alih melanjutkan ke anak
  berikutnya. Pool multi-instans (`instances > 1`)
  menguras worker sambil menyiapkan penggantinya; anak instans tunggal berhenti
  dan me-restart dengan jeda singkat.
- Dalam **mode classic** (atau aplikasi apa pun tanpa supervisor): langsung beralih kembali ke
  `restartApp(name)` (hentikan lalu mulai — tanpa fork berdampingan).

(Menghilangkan `<app>` pada `omnitron reload` akan memanggil `restartAll()`.)

## Kontrol watch (API operator) {#watch-control-operator-api}

Layanan `OmnitronDaemon` menyediakan:

| Metode                                    | Efek                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Mulai memantau aplikasi yang tercantum (semua jika dihilangkan) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Hentikan semua file watcher                           |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dengan setiap entri membawa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Memeriksa, menjeda, atau melanjutkan pemantauan sumber per aplikasi dengan tanda terima |

CLI mengekspos fitur ini secara implisit melalui flag `--no-watch`
pada `omnitron up` — saat runtime, Anda dapat mengubah statusnya tanpa perlu restart.

## Observabilitas per aplikasi {#per-app-observability}

Setiap aplikasi yang diluncurkan melaporkan:

- **Log stdio** → diserap oleh layanan pengumpul log milik daemon.
- **Metrik proses** diambil sampelnya oleh daemon. Sampel worker mencapai controller melalui outbox replikasi terautentikasi.
- **Probe kesehatan** → ditarik oleh penjadwal kesehatan milik daemon.
- **Ready / shutdown** → jabat tangan IPC pada saluran fork.

Orkestrator menginstrumentasikan setiap fork sehingga sinyal-sinyal ini bersifat
otomatis — aplikasi tidak perlu menyambungkan apa pun secara eksplisit selain
memuat modul `titan-health` / `titan-metrics`.

## Pemulihan kegagalan {#failure-recovery}

| Gejala                             | Respons orkestrator                                            |
| ---------------------------------- | -------------------------------------------------------------- |
| Proses anak keluar dengan kode bukan nol | Terapkan kebijakan restart; backoff; simpan `restarts++` |
| Proses anak timeout pada jabat tangan ready | Perlakukan sebagai kegagalan start; backoff; coba ulang hingga `maxRestarts` |
| Ketidakcocokan identitas container | Tampilkan error; tandai aplikasi `crashed`; tanpa coba ulang otomatis |
| Error kompilasi TS                 | Tampilkan error; jika mode dev, watcher akan mencoba lagi pada penyimpanan berikutnya |
| Modul bootstrap tidak ditemukan    | Tandai `crashed`; tampilkan error dari loader                  |
| Pembersih menemukan orphan         | Kirim `SIGKILL` ke orphan; catat di log                        |

## Anti-pola {#anti-patterns}

- **Satu bootstrap besar dengan banyak `@Module` dalam mode classic.**
  Memuat semuanya dalam satu proses. Lebih baik gunakan mode module-worker dengan
  satu proses per cakupan tanggung jawab.
- **Mengotak-atik DB state daemon untuk menghapus aplikasi yang crash.** Gunakan
  `omnitron stop project/stack/app` untuk menangani aplikasi yang terdampak.
- **File watcher di produksi.** Memboroskan CPU dan berisiko
  secara tidak sengaja melakukan hot-reload produksi saat ada push konfigurasi. Ekosistem
  produksi harus menetapkan `watch: false` pada entri stack atau aplikasi
  (atau memulai daemon dengan `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Deklarasi topologi siklik.** Resolver dependensi
  mendeteksi siklus dan menolak untuk memulai. Lakukan refaktor untuk memutus
  siklus tersebut (sering kali: perkenalkan modul antarmuka bersama yang diimpor oleh
  kedua sisi).
- **Mencampur mode classic dan worker dalam satu aplikasi.** Pilih salah satu.
  Orkestrator dapat menjalankan kedua mode secara berdampingan, tetapi hanya antar
  aplikasi — dalam satu aplikasi, modenya bersifat global.

## Konfirmasi penghentian {#stop-acknowledgements}

Sebuah aplikasi ditandai `stopped` hanya setelah supervisor, grup proses classic,
dan pool topologinya mengonfirmasi terminasi. Pool yang gagal mempertahankan handle-nya untuk
pemulihan. Peluncur classic menggunakan helper terminasi proses milik Titan; sinyal yang
terkirim atau waktu tunggu yang habis tidak dapat menjadi penghentian yang berhasil.

Pembongkaran infrastruktur melaporkan kontainer yang gagal serta mempertahankan kepemilikan stack dan
reservasi port hingga penghapusan berhasil. Adapter Docker Xec meresolusi nama
menjadi ID kontainer yang tidak dapat diubah dan memverifikasi ketiadaannya setelah penghapusan. Nama yang diganti,
daemon yang tidak tersedia, atau permintaan yang ditolak merupakan kegagalan eksplisit.

Adapter Docker Xec mempertahankan masa tenggang penghentian yang diminta dan menyediakan
waktu untuk konfirmasi transport. Jika batas waktu berakhir, hasilnya
tidak diketahui. Periksa kontainer berdasarkan ID aslinya sebelum mencoba ulang atau
melakukan eskalasi.

Penarikan layanan RPC merupakan bagian dari konfirmasi. Penarikan yang gagal mempertahankan
router-nya untuk dicoba ulang sementara terminasi proses tetap berjalan. Pool yang dihancurkan menolak
spawn latar belakang yang terlambat; penghancuran bersifat terminal.

Pemilik menyimpan pagar SQLite dengan durabilitas FULL per proyek/stack. Pagar ini mengikat penghentian
ke generasi handle yang tepat dan identitas operasi. Pelanjutan otomatis tidak dapat
menghapus penghentian yang disengaja. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk tanda terima controller/node, prasyarat rollout, dan batas alokasi yang tersisa.

## Lihat juga {#see-also}

- [Daemon](./daemon.md) — apa yang memanggil orkestrator
- [Arsitektur](./architecture.md) — di mana posisi orkestrator
- [titan-pm](../titan/modules/pm.mdx) — pengelola proses yang menjadi
  dasar orkestrator
- [Referensi layanan](./services-reference.md) — `OmnitronDaemon.exec`
  merutekan melalui router layanan
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
