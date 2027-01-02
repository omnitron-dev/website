---
sidebar_position: 4
id: "id/omnitron/daemon"
slug: "/id/docs/omnitron/daemon"
title: "Layanan Daemon"
description: "Supervisor yang berjalan terus-menerus — siklus hidup, state, dan permukaan RPC-nya."
locale: "id"
canonicalId: "omnitron/daemon"
canonicalSha256: "760cb12c992f2e35"
---

# Layanan Daemon {#daemon}

Backend melayani CLI, Console, dan mesh. Dalam mode terkopel (*coupled mode*)
bawaan, backend juga memiliki proses aplikasi. Eksekusi residen (*resident
execution*) opsional menyimpan proses-proses tersebut dalam pemilik terpisah
sehingga backend dapat diganti tanpa memulai ulang proses-proses itu. Lihat
[penggantian backend](./backend-handoff.md) untuk jendela pemeliharaan awal,
lingkungan yang didukung, validasi artifak, dan pemulihan.

Siklus hidup di bawah ini menjelaskan mode terkopel. Dalam mode residen,
penghentian backend tetap mempertahankan pemiliknya; penghentian eksplisit tetap
menghentikan aplikasi.

Diverifikasi terhadap `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — kelas daemon utama
- `daemon.rpc-service.ts` — layanan yang menghadap Netron
- `daemon.module.ts` — pengkabelan modul Titan
- `daemon-client.ts` — Klien RPC bertipe (digunakan oleh CLI)
- `daemon-entry.ts` — Titik masuk mandiri (*standalone*)
- `daemon-scheduler.ts` — Penjadwal tugas berkala
- `pid-manager.ts` — Kunci file PID + pemindaian keaktifan
- `daemon-state-store.service.ts` — Penyimpanan state SQLite transaksional
- `state-store.ts` — Snapshot aplikasi dan intensi eksekusi
- `execution-owner.ts` — Pemilik aplikasi independen
- `backend-supervisor.ts` — Penjaga (*guardian*) backend
- `backend-upgrade.ts` — Serah terima backend tervalidasi
:::

## Siklus hidup {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Startup dan diagnostik node {#startup-and-node-diagnostics}

Node master menyiapkan basis data control-plane miliknya sebelum Titan
menginisialisasi provider secara *eager*. CLI latar depan (*foreground*), CLI
terlepas (*detached*), dan supervisi native berbagi jalur ini. Variabel
`OMNITRON_DATABASE_URL` yang dikonfigurasi menggunakan basis data yang diberikan
tanpa membuat kontainer PostgreSQL lokal. `--no-infra` melewati provisi Docker,
tetapi tetap menginisialisasi skema master melalui *migration runner* Kysera
bersama. Node slave mempertahankan siklus hidup SQLite-nya dan tidak terhubung ke
PostgreSQL.

Selama serah terima backend, tahap ini hanya memverifikasi kompatibilitas
skema; tahap ini tidak melakukan provisi atau migrasi. Kegagalan basis data atau
migrasi menghentikan startup sebelum mengklaim pemilik residen atau menerbitkan
*listener*, dengan mempertahankan penyebab konkretnya dalam diagnostik boot.
Siapkan perubahan skema sebelum mengganti backend.

`omnitron up` meluncurkan daemon terlepas (*detached*) dan melepaskan referensi
*child-process* maupun *event-loop* IPC. CLI keluar setelah pemeriksaan
kesiapannya sementara daemon tetap berjalan. Output stderr startup ditambahkan
ke log boot yang dilaporkan oleh perintah tersebut, termasuk kegagalan sebelum
RPC tersedia.

Nodes API mengekspos `getNodeDaemonStatus`, `getNodeDaemonHealth`, dan
`getNodeDaemonMetrics` untuk setiap node yang terdaftar. Permintaan lokal
menggunakan pembaca daemon langsung yang sama dengan CLI; permintaan jarak jauh
menggunakan mesh terautentikasi. `reachable: false` menyertakan alasan kegagalan
dan tanpa jawaban. Nilai ini bukan putusan status kesehatan, dan kegagalan jarak
jauh tidak pernah kembali menggunakan data node lokal.

### Penghentian saat startup {#shutdown-during-startup}

Daemon mendaftarkan pembersihan sebelum Titan memasang *signal handler*-nya.
Jika `SIGTERM` atau `SIGINT` tiba selama startup, daemon berhenti memulai fase
startup baru dan stack yang diaktifkan. Tugas penghentian pertama Titan menunggu
operasi startup saat ini serta pemunculan (*spawn*) atau mulai ulang
*health-monitor* yang sedang berjalan sebelum pembersihan menutup sumber
dayanya. Batas waktu penghentian Titan yang ada tetap berlaku: operasi yang
tidak dapat diselesaikan dilaporkan sebagai kegagalan penghentian, bukan
pembersihan yang berhasil.

Startup yang terinterupsi tidak mengumumkan `daemon.started` maupun kesiapan
backend pengganti. Diagnostik startup tetap berstatus galat jika ada operasi
aktual yang gagal saat penghentian sedang tertunda. Aplikasi milik pemilik
residen tetap berjalan ketika hanya backend-nya yang berhenti; perintah
`omnitron down` secara eksplisit tetap meminta penghentian aplikasi. Pemantauan
*event-loop* dan *signal handler* muat ulang dilepaskan bersama backend.

## Pengelola PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Memiliki file kunci daemon `~/.omnitron/daemon.pid`. Tanggung jawabnya:

- **Acquire** saat boot: tulis `process.pid` ke file dengan pembukaan eksklusif.
  Jika file sudah ada dan PID di dalamnya masih aktif, batalkan.
- **Verifikasi tanda tangan.** File PID mencatat `${process.pid}\n${process.argv[1]}\n`
  (PID beserta jalur skrip titik masuk, `PidManager.currentSignature()`). Sebelum
  mengirim sinyal ke proses yang sedang berjalan (`SIGTERM`/`SIGKILL`),
  `PidManager` memverifikasi masa hidup proses OS secara langsung
  (`readProcessLifetime(pid)`) agar PID yang didaur ulang tidak pernah dikirimi
  sinyal secara keliru.
- **Pembersihan usang sesuai permintaan.** `cleanupStale(socketPath)` memeriksa
  keaktifan dan keterjangkauan soket sesuai permintaan (seperti selama
  `omnitron up` dan `awaitExit`) dan mengambil alih kembali kunci jika pemegang
  sebelumnya mengalami *crash* tanpa melepaskannya.
- **Release** saat `SIGTERM` / `SIGINT` / keluar normal.

Ketika `omnitron up` melaporkan "daemon already running", pemeriksaan inilah yang
terpicu.

## Penyimpan state — `state-store.ts` {#state-store--state-storets}

Menyimpan intensi daemon secara persisten ke baris key/value **berbasis SQLite**
(`DaemonStateStore`, kunci `state_kv` `orchestrator:persisted-state`) yang
ditempatkan bersama permukaan state daemon lainnya (kunci PID, registri proyek,
registri node, indeks cadangan). Transaksi mode WAL SQLite menghilangkan risiko
penulisan terpotong (*torn-write*) yang sebelumnya dicegah oleh pola JSON
`fsync` + *atomic-rename* lawas. Penulisan diserialkan melalui rantai *promise*
internal sehingga pemanggilan `save()` yang berurutan tidak pernah tumpang
tindih; pemanggil menggunakan API sinkron dan penulisan sebenarnya ditunggu di
latar belakang.

Setiap entri aplikasi yang disimpan mencatat `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, dan `port`:

| Mode        | Kapan                                                           | Tata letak                                                     |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| `classic`   | Aplikasi diluncurkan melalui peluncur klasik (*single fork*)    | Satu PID + status per aplikasi                                 |
| `bootstrap` | Aplikasi diluncurkan melalui supervisor PM (per proses)         | PID + status per proses, aplikasi induk melakukan agregasi     |

**Migrasi lawas.** Pada boot pertama kode berbasis SQLite, jika
`~/.omnitron/state.json` lama ditemukan, file tersebut dibaca sekali,
dimigrasikan ke baris SQLite, lalu dihapus (*unlink*). Setelah itu, file JSON
tersebut tidak akan muncul kembali.

State disimpan secara persisten pada setiap transisi status (mulai, berhenti,
*crash*, mulai ulang). *Crash* pada daemon itu sendiri membiarkan baris tetap
dalam kondisi konsisten — pada boot berikutnya, daemon merehidrasi dan
meluncurkan ulang apa pun yang sebelumnya berjalan.

### Izin file dan kunci SQLite {#file-permissions-and-sqlite-locks}

State, sertifikat pemulihan, dan jurnal log menggunakan direktori khusus
pemilik (`0700`) serta file (`0600`) pada sistem POSIX. Pemeriksaan izin pada
basis data SQLite yang terbuka memeriksa metadata tanpa membuka atau menutup
deskriptor lain. Menutup deskriptor apa pun untuk inode yang sama dapat
membatalkan kunci SQLite milik proses, termasuk ketika deskriptor dibuka hanya
untuk memperketat izin
([panduan penguncian SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jika izin yang ada perlu diperbaiki, Omnitron melakukan operasi tanpa mengikuti
tautan (*no-follow*) dan terperiksa pemilik dalam proses Node berumur pendek
yang terpisah, lalu memverifikasi hasilnya. Basis data yang sudah privat tidak
memerlukan subproses. Tautan simbolik dan *hard link* tambahan ditolak.
Perlindungan setara di Windows bergantung pada ACL OS; mode POSIX tidak
menetapkan kontrol akses Windows.

Gunakan API cadangan daring (*online backup*) SQLite untuk basis data aktif.
Jangan menyalin, mengganti, atau menghapus file WAL/SHM milik basis data aktif.
Status pemulihan yang disimpan di memori bukan bukti yang cukup untuk aktivasi:
transisi skema memerlukan sertifikat terkini yang dapat dibaca secara tahan
lama (*durable*) yang mengidentifikasi backend dan pemilik yang sedang berjalan.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` memeriksa eksklusi
penulis lintas proses, pembaca berulang, visibilitas komit, dan izin file
terhadap runtime terkompilasi; build CI menjalankannya sebelum menerima
perubahan. Penjadwal batch tepercaya yang menggunakan
[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) menerapkan
invarian tautan tunggal `0700`/`0600` yang sama ditambah mode defensif SQLite
(`enableDefensive`).

## Penjadwal daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Sekumpulan kecil tugas berkala yang didaftarkan pada `titan-scheduler` dan
terikat dengan siklus hidup daemon. `registerDaemonJobs()` menghubungkan:

| Tugas                | Kadens                                            | Catatan                                      |
| -------------------- | ------------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (bawaan 5 dtk)      | Melakukan polling state aplikasi, mencatat melalui `titan-metrics` (pada master terkelola dengan `storageRoots` virtual, dibatasi oleh [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 dtk                                            | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 mnt                                             | Khusus master (memerlukan layanan auth / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (bawaan 15 dtk) | Master dan slave (langsung berjalan saat admisi, lalu mengikuti `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (bawaan 15 dtk) | Khusus master (memerlukan PG)                |

Tugas khusus master dilewati pada konfigurasi node tunggal mandiri
(*standalone*) ketika layanan auth / peringatan / armada tidak terhubung.

## Konfigurasi daemon {#daemon-configuration}

Konfigurasi milik daemon sendiri (bukan konfigurasi proyek / ekosistem) berada di objek `DEFAULT_DAEMON_CONFIG` — sebagian besar operator tidak pernah menyentuhnya. Nilainya:

| Bidang                               | Default                                         |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (vault aktif di SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (jalur impor lama)  |
| `healthMonitor.intervalMs`           | `60 000` (1/menit)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (riwayat uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 jam per segmen batang)             |

Timpa melalui flag CLI pada `omnitron up` atau melalui file konfigurasi
daemon (tingkat lanjut — bukan bagian dari konfigurasi ekosistem
proyek).

### Batas permintaan Console {#console-request-limits}

Daemon berbagi satu pembatas Netron di seluruh HTTP dan WebSocket. Konfigurasikan `requestRateLimit` di pengaturan daemon. Nilai default-nya adalah 3.000 permintaan per klien dan 6.000 total per jendela 60 detik. Mengganti transport atau membuka tab lain menggunakan jatah yang sama. Pengaturan lama `httpRateLimit` mencakup kedua listener. Jika kedua pengaturan ada, `requestRateLimit` yang diprioritaskan.

Gateway Console menimpa `X-Forwarded-For` dan `X-Real-IP` pada HTTP dan WebSocket. Dengan nilai default `trustProxy: false`, klien di belakang proxy yang sama berbagi jatah alamat soketnya. Tetapkan `trustProxy: true` hanya jika akses ke listener upstream dibatasi pada proxy tepercaya tersebut. Soket Unix administratif lokal memiliki batas akses OS tersendiri. [Anggaran permintaan Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Permukaan RPC — layanan `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon mendaftarkan `@Service({ name: 'OmnitronDaemon' })` pada
bus Netron. Diverifikasi dari
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon memeriksa peran berikut untuk setiap permintaan.

| Peran         | Anggota                              | Metode                                                                 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Pembacaan control-plane | `viewer`, `operator`, `admin`, `service_role` terautentikasi | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operasi control-plane | `operator`, `admin`, `service_role` terautentikasi | `getEnv` (nilai disunting), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | khusus `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim    | siapa saja dengan akses soket            | `ping` (allowAnonymous) |

### Metode, berdasarkan tujuan {#methods-by-intent}

#### Siklus hidup aplikasi (`operator`) {#app-lifecycle-operator}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` memerlukan proses pool yang dideklarasikan secara eksplisit dan bilangan bulat aman yang positif.
Metode ini mengembalikan `ProcessInfoDto` yang sudah ada; baca `processes` untuk melihat
`instances` yang teramati dan `declaredInstances` yang tidak berubah pada pool yang dipilih. Pengubahan ukuran berlangsung hingga
restart dan tetap mengaktifkan penskalaan otomatis. Pemilik memberlakukan batas pool yang
dikonfigurasi dan harus mengiklankan `processPoolResize@1`; pemilik yang lebih lama
menolak sebelum mutasi. Kapabilitas opsional ini tidak menghalangi pembaruan
backend saat pemilik tidak berubah.

`restartAfterChange` adalah operasi penyegaran sumber otomatis yang digunakan oleh mode
watch SDK. Berikan nama aplikasi kanonis, generasi, dan revisi
deklarasi yang teramati di `getWatchStatus()`. Pemilik eksekusi harus mengiklankan
`sourceRefresh@1`; ia menolak binding yang usang, pemantauan yang dinonaktifkan, dan aplikasi rilis
yang disematkan sebelum melakukan restart. Responsnya adalah `SourceRefreshReceipt`
persis dari pemilik: `{ process, source }`. `process` mengonfirmasi generasi online
baru; `source` membawa generasi yang sama dengan `name`, `directory`, dan
`definitionRevision`-nya. Pembacaan inventaris berikutnya tidak boleh digunakan sebagai pengganti
tanda terima ini. Build yang berhasil saja tidak membuktikan bahwa aplikasi
telah memuatnya. Pemeriksaan kesehatan aplikasi tetap terpisah dari tanda terima penyegaran.

#### Inspeksi (`viewer`) {#inspection-viewer}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (entri per aplikasi menyertakan `observedAt` opsional) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bukti artefak terinstal per aplikasi |
| `getDependencyGraph({ name })`                                  | Objek graf                     |
| `inspectSourceWatch({ name })` | Observasi sumber aplikasi saat ini dan tanda terima pemilik terakhir |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeksi pemilik dan environment {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` mengembalikan
stempel build bersih dari pemilik yang teramati. Node memeriksa lease pengendali
yang aktif. Untuk pemilik lama, ia memverifikasi proses yang disupervisi dan runtime tersegel
sebelum memeriksa lease lagi. Polling status normal tidak melakukan pemindaian disk.
Lihat [admisi rilis aplikasi](./releases.md#build-and-inspect).

`getEnv({ name })` mengembalikan nilai environment yang disunting. `revealEnv({ name })`
memerlukan administrator dan hanya merilis nilai asli setelah database audit
mengonfirmasi penulisan. Node tanpa penyimpanan audit tetap dapat mengembalikan nilai yang disunting.

#### Kontrol watch (`operator`) {#watch-control-operator}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Menahan observasi untuk satu aplikasi dan mengembalikan tanda terimanya |
| `resumeSourceWatch` | Memulihkan registrasi yang diidentifikasi oleh tanda terima tersebut |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Admin (`admin`) {#admin-admin}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonim) {#heartbeat-anonymous}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infrastruktur RPC (`admin`) {#rpc-plumbing-admin}

| Metode                                                          | Nilai Kembali                          |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (apa pun yang dikembalikan oleh metode yang dipanggil) |

`exec` adalah jalur yang dilewati oleh `omnitron exec api users findById u_42`.
Operasi ini **dibatasi khusus admin** — memanggil metode sembarang pada
aplikasi yang dikelola adalah operasi dengan hak istimewa.

## Alur autentikasi {#auth-flow}

Autentikasi sengaja dipisahkan antar transport:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Pengecualian autentikasi pada soket Unix ini **disengaja**: mode file `0o600`
berarti hanya UID milik daemon yang dapat membukanya. Jika OS memercayai Anda untuk
menulis ke soket, daemon memercayai permintaan tersebut. TCP dan HTTP
selalu memerlukan JWT.

## Klien daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operator mengekspos klien lokal bertipe melalui
`@omnitron-dev/omnitron/operations`. Klien ini terhubung ke soket Unix pemilik
daemon dan memiliki otoritas yang sama dengan CLI lokal. Simpan klien ini di host
operator, bukan di dalam kode browser.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Klien lokal dan klien TCP fleet berbagi penanganan masa hidup koneksi. Pemanggilan
bersamaan berbagi satu upaya koneksi; handle layanan yang dipertahankan terhubung
kembali setelah penggantian backend. Batas koneksi, keterjangkauan, dan
penutupan koneksi memiliki batas waktu terpisah. Balasan yang hilang saat
pengiriman akan menolak pemanggilan tanpa memutarnya ulang.
`@omnitron-dev/omnitron/operations` juga mengekspor `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes`, dan
`verifyLocalAssets` (`LocalAssetProof`) untuk otomatisasi host, verifikasi aset
statis, dan pemeriksaan kapabilitas. Lihat
[klien RPC berumur panjang](./backend-handoff.md#long-lived-rpc-clients) sebelum
meningkatkan aplikasi yang mempertahankan klien di seluruh penggantian backend.

## Mulai ulang otomatis dan backoff {#auto-restart-and-backoff}

Aplikasi mewarisi pengaturan `supervision` ekosistem. Timpa pengaturan tersebut
untuk satu aplikasi dengan `apps[].restartPolicy`. Secara default, hingga lima
kali mulai ulang otomatis dapat dimulai dalam jendela bergulir 60 detik.
Percobaan ulang pertama menunggu 1 detik. Percobaan ulang berikutnya dalam
jendela yang sama menggunakan backoff eksponensial hingga 30 detik.
Atur `maxRestarts: 0` atau `enabled: false` pada kebijakan mulai ulang aplikasi
untuk menonaktifkan percobaan ulang otomatis.

Jika skrip klasik menghabiskan percobaan ulangnya dan gagal lagi, pemilik akan
menandainya sebagai `crashed`, memancarkan `app:escalated`, dan menunggu sepuluh
menit sebelum mencoba lagi dengan anggaran baru. Untuk proses anak yang diawasi
Titan, anggaran yang habis mengakhiri pemulihan otomatis anak tersebut. Kegagalan
anak yang kritis dieskalasikan ke supervisornya.

Gunakan `omnitron stop <app>` selama backoff atau cool-down untuk membatalkan
peluncuran yang tertunda. Aplikasi tetap berhenti sampai permintaan mulai baru
diberikan. Saat siap, jalankan `omnitron start <app>`. Untuk stack yang
dihentikan, gunakan `omnitron stack start <project> <stack>` untuk memulihkan
semua aplikasinya secara bersamaan.

## Skenario kegagalan {#failure-scenarios}

| Skenario                                  | Tindakan yang dilakukan daemon                                    |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Aplikasi klasik keluar saat penghentian yang diminta | Menandai aplikasi sebagai berhenti                     |
| Aplikasi klasik keluar secara tak terduga | Mencatat penghentian dan menerapkan kebijakan mulai ulang yang dikonfigurasi |
| Proses anak macet (tidak ada heartbeat)   | Pemeriksaan kesehatan gagal; memulai ulang setelah masa tenggang  |
| Daemon itu sendiri mengalami crash        | systemd / launchd memunculkan ulang; status SQLite yang disimpan dihidrasi ulang |
| PID lock-file aktif tetapi daemon macet   | `omnitron kill` menghapus lock secara paksa                       |
| Dua `omnitron up` berjalan bersamaan      | Yang kedua kalah dalam PID lock; keluar dengan galat              |
| Kegagalan penyimpanan saat menyimpan status | Mencatat galat di log; status dalam memori berlanjut; flush berikutnya mencoba ulang |
| Disk penuh                                | Penyimpanan status + log gagal secara eksplisit                   |
| Partisi klaster (cluster.enabled)         | Pengontrol yang terpartisi kehilangan otoritas lease PostgreSQL-nya dan turun menjadi follower; worker menolak operasi tanpa fencing atau epoch usang (lihat [Failover klaster](./cluster.md#connectivity-loss-and-database-failover)) |

## Panduan operasional {#operating-runbook}

| Tujuan                                | Perintah                                         |
| ------------------------------------- | ------------------------------------------------ |
| Apakah daemon berjalan?               | `omnitron ping`                                  |
| Apa yang sedang berjalan saat ini?    | `omnitron status` / `omnitron --json status`    |
| Penghentian paksa                     | `omnitron down` (halus) atau `omnitron kill` (paksa) |
| Menerapkan kebijakan startup daemon yang diubah | Siapkan dan tinjau [penggantian backend](./backend-handoff.md), atau jadwalkan mulai ulang |
| Melihat pemegang lock                 | `cat ~/.omnitron/daemon.pid`                     |
| Memeriksa status penggantian/pemulihan | `omnitron backend status`                       |

Jangan hapus `daemon-state.db` untuk mereset proses: basis data ini menyimpan
registrasi proyek dan node, brankas rahasia terenkripsi (`state_kv`), intensi
eksekusi, dan indeks cadangan (file `secrets.enc` lama diimpor ke
`daemon-state.db` dan dihapus saat pemuatan pertama). Pulihkan penyimpanan ini
hanya dari cadangan yang terverifikasi dengan rencana kehilangan data dan
rollback yang telah ditinjau. Gunakan perintah siklus hidup aplikasi dan stack
biasa untuk perubahan proses.

## Anti-pola {#anti-patterns}

- **Mengedit DB status daemon secara manual.** Status yang disimpan berada di
  dalam DB SQLite (`~/.omnitron/data/daemon-state.db`), bukan file JSON yang dapat
  diedit secara manual. Skemanya dapat berubah; mengutak-atiknya secara langsung
  berisiko merusak proses mulai ulang berikutnya. Sebaiknya gunakan CLI untuk
  melakukan perubahan status.
- **Menjalankan dua daemon pada `~/.omnitron/` yang sama.** Keduanya akan saling
  memperebutkan lock. Beberapa daemon memerlukan direktori home yang berbeda.
- **Mengekspos port TCP tanpa rahasia JWT.** Siapa pun yang menjangkau port
  tersebut minimal dapat memeriksa, serta mengoperasikan / mengelola dengan peran
  default. Konfigurasikan autentikasi sebelum membuka port `9700`.
- **Memperlakukan `kill` sebagai hal rutin.** Penghentian paksa melewati proses
  shutdown yang halus — log yang tertunda dapat hilang, dan proses anak dapat
  dipindahkan induknya ke init. Gunakan `down` terlebih dahulu.
- **Menghapus file lock saat daemon sedang berjalan.** Menyebabkan status tidak
  konsisten di mana dua daemon dapat dimulai secara bersamaan sesudahnya.

## Memperbarui runtime sumber {#updating-a-source-runtime}

Dalam mode terkopel, daemon secara langsung mengawasi proses aplikasi.
Menggantinya memerlukan jendela pemeliharaan yang terkontrol. Pemilik residen
dapat mempertahankan aplikasi yang berjalan di seluruh pembaruan backend. Periksa
mode eksekusi yang dilaporkan sebelum memilih
[prosedur serah terima](./backend-handoff.md).

1. Catat build aktif, stack yang diaktifkan, status aplikasi, dan ID proses node
   jarak jauh. Simpan konfigurasi daemon, basis data akun, registri proyek,
   dependensi runtime, dan build yang diperlukan untuk rollback. Pertahankan volume
   data persisten dan registrasi eksperimen yang ada.
2. Bangun dan validasi revisi target secara terpisah. Gunakan versi `packageManager`
   repositori yang persis dan uji dependensi native dengan executable Node yang
   digunakan oleh layanan terpasang. Simpan package manager di jalur permanen yang
   tersedia untuk layanan tersebut.
3. Lepaskan pemuatan supervisor OS sebelum mengganti checkout yang diawasi. Tunggu
   proses aplikasi yang dimiliki berhenti. Lakukan fast-forward pada salinan kerja
   yang bersih dan pasang dari lockfile yang terverifikasi; pertahankan cabang
   lain dan konfigurasi lokal.
4. Pasang adapter setiap aplikasi sumber dan Titan dari lockfile yang dibekukan.
   Semuanya harus merujuk pada satu paket Titan fisik. Daemon dapat menggunakan SDK-nya
   sendiri. Periksa kapabilitas pemilik aktif saat meningkatkan instalasi yang lebih
   lama. Deployment yang dipublikasikan menggunakan artefak kerangka kerja yang disematkan.
5. Bangun daemon dan Console dari revisi yang sama, lalu pulihkan pengawasan OS.
   Periksa setiap stack yang diaktifkan dan proses anaknya terhadap baseline yang
   disimpan. Daemon yang merespons tidak berarti aplikasinya telah selesai dimulai.
6. Muat ulang Console dan verifikasi [kontrol akses](./access.md),
   [identitas host SSH dan sesi](./terminal.md), kesehatan aplikasi, dan catatan
   audit. Pastikan proses node jarak jauh tetap tidak berubah untuk peningkatan lokal.

Pertahankan manifes eksperimen yang tidak dapat diubah tetap utuh saat pohon
paket yang tercatat tidak tersedia. Pulihkan lingkungan asli atau buat eksperimen
yang terdaftar secara terpisah; mengubah hash lama akan membatalkan
reproduksibilitasnya.


### Serah terima eksekusi: batas arsitektur {#execution-handoff-architecture-boundary}

Dalam mode terkopel, daemon kontrol memiliki supervisor Titan PM, saluran IPC
fork, thread worker, dan perutean aplikasi. Worker fork berhenti saat induk
terputus; watchdog kematian induk dan janitor cold-start menegakkan kepemilikan
tersebut. Sekadar menonaktifkan `stopAll` atau menggunakan kembali PID akan
menghilangkan worker dalam proses atau menciptakan proses yang tidak terkelola.

Dalam mode residen, pemilik eksekusi yang diawasi secara terpisah menggunakan
Titan PM untuk mengelola proses aplikasi, thread, kebijakan mulai ulang,
pengambilan log, metrik, dan registri anak di seluruh penggantian backend.
Omnitron tetap memegang orkestrasi proyek dan RBAC, berkomunikasi melalui RPC
Netron lokal yang terautentikasi. Soket privat dan identitas host persisten
harus diverifikasi sebelum pengontrol dapat terhubung; keberadaan PID saja bukan
merupakan bukti identitas.

Transfer kepemilikan memerlukan epoch fencing monotonik dan satu penulis aktif.
Siapkan pengontrol baru, rekonsiliasi konfigurasi yang diinginkannya dengan
registri aktual host, lalu transfer lease penulis secara atomik. Perintah membawa
epoch dan identitas operasi; host menolak penulis lama dan melakukan deduplikasi
percobaan ulang. Gangguan pada pengontrol tetap membiarkan pekerjaan yang ada
diawasi, sementara mutasi baru berhenti sampai otorisasi dan kepemilikan dapat
diverifikasi. Telemetri memiliki buffer yang terikat dan dapat diamati serta
dilanjutkan dengan acknowledgment alih-alih hilang secara diam-diam.

Gunakan [prosedur serah terima backend](./backend-handoff.md) untuk memeriksa
kapabilitas, menyiapkan kandidat, mengalihkan pengontrol, dan memverifikasi
rollback. Migrasi worker terkopel yang ada memerlukan satu mulai ulang yang
terkontrol; hanya worker yang sudah dimiliki oleh host eksekusi yang dapat
bertahan dari pembaruan daemon kontrol berikutnya. Runtime aplikasi yang tidak
dapat diubah dan registrasi eksperimen harus tetap terpisah dari peningkatan
pengontrol.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — di mana posisi daemon dalam gambaran yang
  lebih besar
- [Orkestrator](./orchestrator.md) — ke mana daemon menyerahkan aplikasi
- [Referensi layanan](./services-reference.md) — seluruh 35 layanan RPC daemon (36 termasuk `Health` yang diimpor, ditambah `OmnitronPreservedDataOwner` lokal host)
- [CLI](./cli.md) — setiap perintah yang berkomunikasi dengan daemon ini
