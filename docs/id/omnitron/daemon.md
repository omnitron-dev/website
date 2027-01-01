---
sidebar_position: 4
id: "id/omnitron/daemon"
slug: "/id/docs/omnitron/daemon"
title: "Proses Daemon"
description: "Supervisor yang berjalan terus-menerus — siklus hidup, state, dan antarmuka RPC-nya."
locale: "id"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# Proses Daemon {#daemon}

Backend melayani CLI, Console, dan mesh. Pada mode terkopel (coupled mode) bawaan,
backend juga memiliki proses aplikasi. Eksekusi residen opsional menyimpan
proses-proses tersebut di owner terpisah sehingga backend dapat diganti tanpa
memulai ulang aplikasi. Lihat [penggantian backend](./backend-handoff.md) untuk
jendela pemeliharaan awal, lingkungan yang didukung, validasi artefak, dan
pemulihan.

Siklus hidup di bawah ini menjelaskan mode terkopel. Pada mode residen,
penghentian (retirement) backend mempertahankan owner-nya; shutdown eksplisit
tetap menghentikan aplikasi.

Diverifikasi terhadap `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — kelas daemon utama
- `daemon.rpc-service.ts` — layanan untuk Netron
- `daemon.module.ts` — wiring modul Titan
- `daemon-client.ts` — klien RPC bertipe (digunakan oleh CLI)
- `daemon-entry.ts` — entrypoint mandiri
- `daemon-scheduler.ts` — penjadwal tugas berkala
- `pid-manager.ts` — kunci file PID + pemeriksaan keaktifan (liveness sweep)
- `daemon-state-store.service.ts` — penyimpanan state SQLite transaksional
- `state-store.ts` — snapshot aplikasi dan intent eksekusi
- `execution-owner.ts` — owner aplikasi independen
- `backend-supervisor.ts` — penjaga backend
- `backend-upgrade.ts` — handoff backend tervalidasi
:::

## Siklus Hidup {#lifecycle}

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

Master menyiapkan basis data control-plane-nya sebelum Titan melakukan
inisialisasi provider secara eager. CLI foreground, CLI detached, dan supervisi
native berbagi jalur ini. Konfigurasi `OMNITRON_DATABASE_URL` menggunakan basis
data yang disediakan tanpa membuat kontainer PostgreSQL lokal. `--no-infra`
melewati penyediaan Docker, tetapi tetap menginisialisasi skema master melalui
runner migrasi Kysera bersama. Slave mempertahankan siklus hidup SQLite-nya
dan tidak terhubung ke PostgreSQL.

Selama handoff backend, tahap ini hanya memverifikasi kompatibilitas skema;
tahap ini tidak menyediakan atau memigrasi. Kegagalan basis data atau migrasi
menghentikan startup sebelum mengklaim owner residen atau mempublikasikan
listener, dengan mempertahankan penyebab konkretnya di diagnostik boot.
Siapkan perubahan skema sebelum mengganti backend.

`omnitron up` meluncurkan daemon secara detached dan melepaskan referensi
child-process maupun event-loop IPC. CLI keluar setelah pemeriksaan kesiapannya
selesai sementara daemon terus berjalan. Stderr saat startup ditambahkan ke log
boot yang dilaporkan oleh perintah tersebut, termasuk kegagalan sebelum RPC
tersedia.

API Nodes mengekspos `getNodeDaemonStatus`, `getNodeDaemonHealth`, dan
`getNodeDaemonMetrics` untuk setiap node terdaftar. Permintaan lokal menggunakan
pembaca daemon langsung (live) yang sama seperti CLI; permintaan jarak jauh
menggunakan mesh terautentikasi. `reachable: false` menyertakan alasan
kegagalan dan tanpa jawaban. Ini bukan penilaian kesehatan (health verdict), dan
kegagalan jarak jauh tidak pernah fallback ke data node lokal.

### Shutdown saat startup {#shutdown-during-startup}

Daemon mendaftarkan pembersihan (cleanup) sebelum Titan memasang handler
sinyalnya. Jika `SIGTERM` atau `SIGINT` tiba selama startup, daemon berhenti
memulai fase startup baru dan stack yang diaktifkan. Tugas shutdown pertama
Titan menunggu operasi startup saat ini serta proses spawn atau restart
health-monitor yang sedang berlangsung sebelum cleanup menutup sumber dayanya.
Batas waktu shutdown Titan yang ada tetap berlaku: operasi yang tidak dapat
diselesaikan dilaporkan sebagai kegagalan shutdown, bukan cleanup yang berhasil.

Startup yang terinterupsi tidak mengumumkan `daemon.started` atau kesiapan
backend pengganti. Diagnostik startup tetap berstatus error jika operasi
aktual gagal saat shutdown sedang tertunda. Aplikasi milik owner residen tetap
berjalan ketika hanya backend-nya yang berhenti; `omnitron down` eksplisit
tetap meminta penghentian aplikasi. Pemantauan event-loop dan handler sinyal
reload dibuang (dispose) bersama backend.

## Manajer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Mengelola file kunci daemon `~/.omnitron/daemon.pid`. Tanggung jawab:

- **Akuisisi** saat boot: menulis `process.pid` ke file dengan pembukaan
  eksklusif (exclusive open). Jika file sudah ada dan PID di dalamnya masih
  aktif, batalkan.
- **Verifikasi tanda tangan.** File PID mencatat `${process.pid}\n${process.argv[1]}\n`
  (PID beserta path skrip entry-point, `PidManager.currentSignature()`). Sebelum
  mengirim sinyal ke proses yang berjalan (`SIGTERM`/`SIGKILL`), `PidManager`
  memverifikasi masa hidup proses OS yang aktif (`readProcessLifetime(pid)`)
  sehingga PID yang didaur ulang tidak pernah dikirimi sinyal secara keliru.
- **Pembersihan data kedaluwarsa (stale) sesuai permintaan.** `cleanupStale(socketPath)`
  memeriksa keaktifan dan keterjangkauan soket sesuai permintaan (seperti selama
  `omnitron up` dan `awaitExit`) dan merebut kembali kunci jika pemegang
  sebelumnya mengalami crash tanpa melepaskannya.
- **Pelepasan** saat `SIGTERM` / `SIGINT` / keluar normal.

Saat `omnitron up` melaporkan "daemon already running", pemeriksaan inilah yang
terpicu.

## Penyimpan state — `state-store.ts` {#state-store--state-storets}

Menyimpan intent daemon ke baris kunci/nilai **berbasis SQLite**
(`DaemonStateStore`, kunci `state_kv` `orchestrator:persisted-state`)
yang berada di lokasi yang sama dengan permukaan state daemon lainnya (kunci PID,
registri proyek, registri node, indeks cadangan). Transaksi mode WAL SQLite
menghilangkan risiko torn-write yang sebelumnya dicegah oleh resep JSON
`fsync` + atomic-rename lama. Penulisan diserialkan melalui rantai promise
internal sehingga pemanggilan `save()` berturut-turut tidak pernah saling
tumpang tindih; pemanggil menggunakan API sinkron dan penulisan aktual ditunggu
di latar belakang.

Setiap entri aplikasi yang disimpan mencatat `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, dan
`port`:

| Mode        | Kapan                                                      | Tata Letak                                                   |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------ |
| `classic`   | Aplikasi diluncurkan melalui peluncur klasik (single fork) | Satu PID + status per aplikasi                               |
| `bootstrap` | Aplikasi diluncurkan melalui supervisor PM (per-proses)    | PID + status per-proses, aplikasi induk melakukan agregasi   |

**Migrasi lama.** Pada boot pertama kode berbasis SQLite, jika
`~/.omnitron/state.json` lama ada, file tersebut dibaca sekali, dimigrasikan ke
baris SQLite, lalu dihapus (unlinked). Setelah itu, file JSON tidak akan muncul
lagi.

State disimpan pada setiap transisi status (start, stop, crash, restart). Crash
pada daemon itu sendiri meninggalkan baris dalam keadaan konsisten — pada boot
berikutnya, daemon melakukan rehidrasi dan meluncurkan ulang apa pun yang
sebelumnya berjalan.

### Izin file dan kunci SQLite {#file-permissions-and-sqlite-locks}

State, sertifikat pemulihan, dan jurnal log menggunakan direktori khusus pemilik
(`0700`) dan file (`0600`) pada sistem POSIX. Pemeriksaan izin pada basis data
SQLite yang terbuka memeriksa metadata tanpa membuka atau menutup deskriptor lain.
Menutup deskriptor apa pun untuk inode yang sama dapat membatalkan kunci SQLite
milik proses tersebut, termasuk ketika deskriptor dibuka hanya untuk
memperketat izin ([panduan penguncian SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jika izin yang ada perlu diperbaiki, Omnitron menjalankan operasi tanpa
mengikuti symlink (no-follow) yang memeriksa kepemilikan di proses Node berumur
pendek yang terpisah, lalu memverifikasi hasilnya. Basis data yang sudah bersifat
privat tidak memerlukan subproses. Tautan simbolik dan tautan keras (hard link)
tambahan ditolak. Perlindungan setara di Windows bergantung pada ACL OS; mode
POSIX tidak menetapkan kontrol akses Windows.

Gunakan API cadangan daring (online backup) SQLite untuk basis data aktif.
Jangan menyalin, mengganti, atau menghapus file WAL/SHM milik basis data aktif.
Status pemulihan yang disimpan di memori bukan bukti yang cukup untuk aktivasi:
transisi skema memerlukan sertifikat terkini yang dapat dibaca secara persisten
(durably readable) yang mengidentifikasi backend dan owner yang sedang berjalan.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` memeriksa eksklusi
penulis lintas proses, pembaca berulang, visibilitas hasil commit, dan izin file
terhadap runtime terkompilasi; build CI menjalankannya sebelum menerima
perubahan.

## Penjadwal daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Sekumpulan kecil pekerjaan berkala yang didaftarkan pada `titan-scheduler` dan
terikat pada siklus hidup daemon. `registerDaemonJobs()` menghubungkan:

| Pekerjaan            | Irama                                              | Catatan                                                                        |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval` (bawaan 5 detik)     | Melakukan polling status aplikasi, merekam melalui `titan-metrics`             |
| `log-rotation`       | 60 detik                                           | `LogManager.checkRotation`                                                     |
| `session-cleanup`    | 5 menit                                            | Khusus master (memerlukan layanan auth / PG)                                   |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (bawaan 15 detik) | Master dan slave (berjalan segera saat admisi, lalu pada `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (bawaan 15 detik) | Khusus master (memerlukan PG)                                                  |

Pekerjaan khusus master dilewati pada pengaturan node tunggal mandiri di mana
layanan auth / alert / fleet tidak terpasang.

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
| `healthMonitor.intervalMs`           | `60 000` (1/menit)                              |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (riwayat uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 jam per segmen batang)         |

Timpa nilai tersebut melalui flag CLI pada `omnitron up` atau melalui file konfigurasi daemon (tingkat lanjut — bukan bagian dari konfigurasi ekosistem proyek).

### Batas permintaan Console {#console-request-limits}

Daemon berbagi satu pembatas Netron di seluruh HTTP dan WebSocket. Konfigurasikan `requestRateLimit` di pengaturan daemon. Nilai default-nya adalah 3.000 permintaan per klien dan 6.000 total per jendela waktu 60 detik. Beralih transpor atau membuka tab lain mengonsumsi jatah yang sama. Pengaturan lama `httpRateLimit` mencakup kedua listener. Jika kedua pengaturan ada, `requestRateLimit` yang diprioritaskan.

Gateway Console menimpa `X-Forwarded-For` dan `X-Real-IP` pada HTTP dan WebSocket. Dengan nilai default `trustProxy: false`, klien di balik proxy yang sama berbagi jatah alamat soketnya. Atur `trustProxy: true` hanya ketika akses ke listener upstream dibatasi pada proxy tepercaya tersebut. Soket Unix administratif lokal memiliki batas akses OS tersendiri. [Anggaran permintaan Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Permukaan RPC — layanan `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon mendaftarkan `@Service({ name: 'OmnitronDaemon' })` pada bus Netron. Diverifikasi dari
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon memeriksa peran-peran berikut untuk setiap permintaan.

| Peran        | Anggota                              | Metode                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Pembacaan control-plane | `viewer`, `operator`, `admin`, `service_role` terautentikasi | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operasi control-plane | `operator`, `admin`, `service_role` terautentikasi | `getEnv` (nilai disensor), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | khusus `admin`                       | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | siapa saja yang memiliki akses soket | `ping` (allowAnonymous) |

### Metode, berdasarkan tujuan {#methods-by-intent}

#### Siklus hidup aplikasi (`operator`) {#app-lifecycle-operator}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` memerlukan proses pool yang dideklarasikan secara eksplisit dan bilangan bulat aman positif.
Metode ini mengembalikan `ProcessInfoDto` yang ada; baca `processes` untuk mengetahui
`instances` yang teramati dan `declaredInstances` yang tidak berubah pada pool terpilih. Perubahan ukuran bertahan hingga
restart dan membiarkan penskalaan otomatis tetap aktif. Owner menegakkan batas yang
dikonfigurasi pada pool dan harus mengiklankan `processPoolResize@1`; owner versi lama
akan menolak sebelum mutasi dilakukan. Kapabilitas opsional ini tidak menghalangi pembaruan
backend saat owner tetap tidak berubah.

`restartAfterChange` adalah operasi penyegaran sumber otomatis yang digunakan oleh mode
pemantauan SDK. Berikan nama aplikasi kanonis, generasi, dan revisi deklarasi
yang teramati di `getWatchStatus()`. Owner eksekusi harus mengiklankan
`sourceRefresh@1`; owner ini menolak binding yang kedaluwarsa, pemantauan yang dinonaktifkan, dan aplikasi
rilis yang disematkan sebelum melakukan restart. Responsnya adalah
`SourceRefreshReceipt` persis milik owner: `{ process, source }`. `process` mengonfirmasi generasi online
baru; `source` membawa generasi yang sama dengan `name`, `directory`, dan
`definitionRevision`. Pembacaan inventaris berikutnya tidak boleh menggantikan
konfirmasi ini. Build yang berhasil saja tidak membuktikan bahwa aplikasi
telah memuatnya. Pemeriksaan kesehatan aplikasi tetap terpisah dari tanda terima penyegaran.

#### Inspeksi (`viewer`) {#inspection-viewer}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (entri per aplikasi menyertakan `observedAt` opsional) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bukti artefak terpasang per aplikasi |
| `getDependencyGraph({ name })`                                  | Objek graf                       |
| `inspectSourceWatch({ name })` | Observasi sumber aplikasi saat ini dan tanda terima owner terakhir |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeksi owner dan environment {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` mengembalikan
stempel build bersih dari owner yang diamati. Node memeriksa lease pengontrol yang aktif.
Untuk owner versi lama, node memverifikasi proses yang diawasi dan runtime yang disegel
sebelum memeriksa lease kembali. Polling status normal tidak melakukan pemindaian disk.
Lihat [admisi rilis aplikasi](./releases.md#build-and-inspect).

`getEnv({ name })` mengembalikan nilai environment yang disensor. `revealEnv({ name })`
memerlukan administrator dan hanya merilis nilai aslinya setelah basis data audit
mengonfirmasi penulisan. Node tanpa penyimpanan audit tetap dapat mengembalikan nilai yang disensor.

#### Kontrol pemantauan (`operator`) {#watch-control-operator}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Menahan observasi untuk satu aplikasi dan mengembalikan tanda terimanya |
| `resumeSourceWatch` | Memulihkan pendaftaran yang diidentifikasi oleh tanda terima tersebut |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Admin (`admin`) {#admin-admin}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonim) {#heartbeat-anonymous}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infrastruktur RPC (`admin`) {#rpc-plumbing-admin}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (apa pun yang dikembalikan oleh metode yang dipanggil) |

`exec` adalah jalur yang dilalui oleh `omnitron exec api users findById u_42`.
Metode ini **dibatasi khusus admin** — memanggil metode sembarang pada
aplikasi terkelola merupakan operasi dengan hak istimewa.

## Alur autentikasi {#auth-flow}

Autentikasi sengaja dipisahkan antar transpor:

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

Pengecualian autentikasi soket Unix bersifat **disengaja**: mode file `0o600`
berarti hanya UID daemon yang dapat membukanya. Jika OS mempercayai Anda untuk
menulis ke soket tersebut, daemon mempercayai permintaannya. TCP dan HTTP
selalu memerlukan JWT.

## Klien daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operator mengekspos klien lokal bertipe melalui
`@omnitron-dev/omnitron/operations`. Klien ini terhubung ke soket Unix milik
pemilik daemon dan memiliki otoritas yang sama dengan CLI lokal. Simpan di host
operator, bukan di kode peramban.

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

Klien TCP lokal dan armada berbagi penanganan masa hidup koneksi. Pemanggilan
bersamaan berbagi satu upaya koneksi; handle layanan yang dipertahankan akan
terhubung kembali setelah penggantian backend. Proses koneksi, keterjangkauan,
dan pembongkaran memiliki batas masing-masing. Balasan yang hilang saat
pengiriman akan menolak pemanggilan tanpa mengulanginya.
`@omnitron-dev/omnitron/operations` juga mengekspor `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes`, dan
`verifyLocalAssets` (`LocalAssetProof`) untuk otomatisasi host, verifikasi aset
statis, dan pemeriksaan kapabilitas. Lihat
[klien RPC berumur panjang](./backend-handoff.md#long-lived-rpc-clients) sebelum
meningkatkan aplikasi yang mempertahankan klien di seluruh penggantian backend.

## Mulai ulang otomatis dan backoff {#auto-restart-and-backoff}

Aplikasi mewarisi pengaturan `supervision` ekosistem. Timpa pengaturan tersebut
untuk satu aplikasi dengan `apps[].restartPolicy`. Secara bawaan, hingga lima
mulai ulang otomatis dapat dijalankan dalam jendela bergulir 60 detik. Percobaan
ulang pertama menunggu 1 detik. Percobaan ulang berikutnya dalam jendela yang
sama menggunakan exponential backoff hingga 30 detik.
Atur `maxRestarts: 0` atau `enabled: false` pada kebijakan mulai ulang aplikasi
untuk menonaktifkan percobaan ulang otomatis.

Jika skrip klasik menghabiskan percobaan ulangnya dan gagal lagi, pemilik akan
menandainya sebagai `crashed`, memancarkan `app:escalated`, dan menunggu sepuluh
menit sebelum mencoba lagi dengan kuota baru. Untuk child yang diawasi Titan,
kuota yang habis menghentikan pemulihan otomatis untuk child tersebut. Kegagalan
child yang kritis dieskalasikan ke supervisornya.

Gunakan `omnitron stop <app>` selama backoff atau cool-down untuk membatalkan
peluncuran yang tertunda. Aplikasi tetap berhenti hingga permintaan mulai yang
baru diajukan. Jika sudah siap, jalankan `omnitron start <app>`. Untuk stack
yang berhenti, gunakan `omnitron stack start <project> <stack>` untuk
memulihkan aplikasi-aplikasinya secara bersamaan.

## Skenario kegagalan {#failure-scenarios}

| Skenario                                                 | Tindakan daemon                                                                                                                                                                                     |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplikasi klasik keluar saat penghentian yang diminta     | Menandai aplikasi sebagai berhenti                                                                                                                                                                  |
| Aplikasi klasik keluar secara tidak terduga              | Mencatat keluarnya proses dan menerapkan kebijakan mulai ulang yang dikonfigurasi                                                                                                                   |
| Proses child hang (tidak ada heartbeat)                  | Pemeriksaan kesehatan gagal; mulai ulang setelah masa tenggang                                                                                                                                      |
| Daemon itu sendiri crash                                 | systemd / launchd menghidupkan ulang; state SQLite yang tersimpan dimuat ulang                                                                                                                      |
| PID berkas kunci masih hidup tetapi daemon hang          | `omnitron kill` menghapus kunci secara paksa                                                                                                                                                        |
| Dua `omnitron up` bersaing                               | Yang kedua kalah mendapatkan kunci PID; keluar dengan galat                                                                                                                                         |
| Kegagalan penyimpanan saat menyimpan state               | Mencatat pada level error; state di memori berlanjut; flush berikutnya mencoba lagi                                                                                                                 |
| Disk penuh                                               | Penyimpanan state + log gagal secara eksplisit                                                                                                                                                      |
| Partisi kluster (cluster.enabled)                        | Pengendali yang terpartisi kehilangan otoritas lease PostgreSQL-nya dan diturunkan menjadi follower; worker menolak operasi tanpa fencing atau dengan epoch kedaluwarsa (lihat [Failover kluster](./cluster.md#connectivity-loss-and-database-failover)) |

## Buku panduan operasi {#operating-runbook}

| Tujuan                                            | Perintah                                                                                                         |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Apakah daemon berjalan?                           | `omnitron ping`                                                                                                  |
| Apa yang sedang berjalan saat ini?                | `omnitron status` / `omnitron --json status`                                                                     |
| Penghentian paksa                                 | `omnitron down` (halus) atau `omnitron kill` (paksa)                                                             |
| Menerapkan kebijakan startup daemon yang diubah   | Siapkan dan tinjau [penggantian backend](./backend-handoff.md), atau jadwalkan mulai ulang                       |
| Melihat pemegang kunci                            | `cat ~/.omnitron/daemon.pid`                                                                                     |
| Memeriksa status penggantian/pemulihan            | `omnitron backend status`                                                                                        |

Jangan hapus `daemon-state.db` untuk mereset suatu proses: berkas ini menyimpan
pendaftaran proyek dan node, brankas rahasia terenkripsi (`state_kv`), intensi
eksekusi, dan indeks cadangan (setiap berkas `secrets.enc` lama diimpor ke
`daemon-state.db` dan dihapus saat pemuatan pertama). Pulihkan penyimpanan ini
hanya dari cadangan terverifikasi dengan rencana kehilangan data dan rollback
yang telah ditinjau. Gunakan perintah siklus hidup aplikasi dan stack normal
untuk perubahan proses.

## Anti-pola {#anti-patterns}

- **Mengedit DB state daemon secara manual.** State yang tersimpan berada
  di dalam DB SQLite (`~/.omnitron/data/daemon-state.db`), bukan berkas JSON
  yang dapat diedit secara manual. Skemanya dapat berkembang; mengubahnya
  secara langsung berisiko merusak mulai ulang berikutnya. Sebaiknya gunakan
  CLI untuk menggerakkan perubahan state.
- **Menjalankan dua daemon terhadap `~/.omnitron/` yang sama.** Keduanya akan
  berebut kunci. Beberapa daemon memerlukan direktori home yang berbeda.
- **Mengekspos port TCP tanpa rahasia JWT.** Siapa pun yang menjangkau port
  tersebut minimal dapat melakukan inspeksi, serta mengoperasikan /
  mengadministrasikan dengan peran bawaan. Konfigurasikan autentikasi sebelum
  membuka port `9700`.
- **Memperlakukan `kill` sebagai hal rutin.** Penghentian paksa melewati
  penutupan halus — log yang tertunda dapat hilang, proses child dapat
  dialihkan induknya ke init. Gunakan `down` terlebih dahulu.
- **Menghapus berkas kunci saat daemon sedang berjalan.** Menyebabkan
  state yang tidak konsisten di mana dua daemon dapat mulai berjalan secara
  bersamaan setelahnya.

## Memperbarui runtime sumber {#updating-a-source-runtime}

Dalam mode terkopel, daemon mengawasi proses aplikasi secara langsung.
Menggantinya memerlukan jendela pemeliharaan yang terkontrol. Pemilik residen
dapat mempertahankan aplikasi yang sedang berjalan di sepanjang pembaruan
backend. Periksa mode eksekusi yang dilaporkan sebelum memilih
[prosedur serah terima](./backend-handoff.md).

1. Catat build aktif, stack yang diaktifkan, status aplikasi, dan ID proses node
   jarak jauh. Simpan konfigurasi daemon, basis data akun, registri proyek,
   dependensi runtime, dan build yang diperlukan untuk rollback. Pertahankan
   volume data persisten dan pendaftaran eksperimen yang ada.
2. Bangun dan validasi revisi target secara terpisah. Gunakan versi
   `packageManager` yang tepat dari repositori dan uji dependensi native dengan
   eksekutabel Node yang digunakan oleh layanan terpasang. Simpan manajer paket
   di jalur permanen yang tersedia bagi layanan tersebut.
3. Lepas muatan supervisor OS sebelum mengganti checkout yang diawasi. Tunggu
   hingga proses aplikasi yang dimiliki berhenti. Lakukan fast-forward pada
   salinan kerja yang bersih dan pasang dari lockfile terverifikasi; pertahankan
   cabang lain dan konfigurasi lokal.
4. Pasang adapter setiap aplikasi sumber dan Titan dari lockfile-nya yang beku.
   Keduanya harus meresolusi satu paket Titan fisik yang sama. Daemon dapat
   menggunakan SDK-nya sendiri. Periksa kapabilitas pemilik yang aktif saat
   meningkatkan instalasi yang lebih lama. Penerapan terpublikasi menggunakan
   artefak kerangka kerja yang telah disematkan.
5. Bangun daemon dan Console dari revisi yang sama, lalu pulihkan pengawasan OS.
   Periksa setiap stack yang diaktifkan dan proses child-nya terhadap baseline
   yang tersimpan. Daemon yang merespons bukan berarti aplikasi-aplikasinya
   telah selesai dijalankan.
6. Muat ulang Console dan verifikasi [kontrol akses](./access.md),
   [identitas dan sesi host SSH](./terminal.md), kesehatan aplikasi, dan catatan
   audit. Pastikan proses node jarak jauh tetap tidak berubah untuk peningkatan
   lokal.

Pertahankan manifes eksperimen yang tidak dapat diubah tetap utuh ketika pohon
paket yang tercatat tidak tersedia. Pulihkan lingkungan asli atau buat
eksperimen yang terdaftar secara terpisah; mengubah hash lama akan membatalkan
reproduksibilitasnya.


### Serah terima eksekusi: batas arsitektur {#execution-handoff-architecture-boundary}

Dalam mode terkopel, daemon kontrol memiliki supervisor Titan PM, saluran IPC
fork, thread worker, dan perutean aplikasi. Worker fork berhenti saat induk
terputus; watchdog kematian induk dan janitor cold-start menegakkan kepemilikan
tersebut. Sekadar menonaktifkan `stopAll` atau menggunakan kembali PID akan
menghilangkan worker dalam proses atau menciptakan proses yang tidak terkelola.

Dalam mode residen, pemilik eksekusi yang diawasi secara terpisah menggunakan
Titan PM untuk mengelola proses aplikasi, thread, kebijakan mulai ulang,
penangkapan log, metrik, dan registri child di seluruh penggantian backend.
Omnitron mempertahankan orkestrasi proyek dan RBAC, berkomunikasi melalui
Netron RPC lokal yang terautentikasi. Soket privat dan identitas host persisten
harus diverifikasi sebelum pengendali dapat terhubung; keberadaan PID saja bukan
merupakan bukti identitas.

Transfer kepemilikan memerlukan epoch fencing monotonik dan satu penulis aktif.
Siapkan pengendali baru, rekonsiliasikan konfigurasi yang diinginkan dengan
registri aktual host, lalu transfer lease penulis secara atomik. Perintah
membawa epoch dan identitas operasi; host menolak penulis lama dan
mendeduplikasi percobaan ulang. Gangguan pengendali membiarkan pekerjaan yang ada
tetap diawasi, sementara mutasi baru berhenti hingga otorisasi dan kepemilikan
dapat diverifikasi. Telemetri memiliki buffer terbatas yang dapat diamati dan
dilanjutkan dengan pengakuan alih-alih hilang secara diam-diam.

Gunakan [prosedur serah terima backend](./backend-handoff.md) untuk memeriksa
kapabilitas, menyiapkan kandidat, menukar pengendali, dan memverifikasi
rollback. Migrasi worker terkopel yang ada memerlukan satu mulai ulang yang
terkontrol; hanya worker yang sudah dimiliki oleh host eksekusi yang dapat
bertahan melewati pembaruan daemon kontrol berikutnya. Runtime aplikasi yang
tidak dapat diubah dan pendaftaran eksperimen harus tetap terpisah dari
peningkatan pengendali.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — di mana posisi daemon dalam gambaran yang
  lebih luas
- [Orkestrator](./orchestrator.md) — tujuan daemon menyerahkan aplikasi
- [Referensi layanan](./services-reference.md) — seluruh 35 layanan RPC daemon
  (36 termasuk `Health` yang diimpor, ditambah `OmnitronPreservedDataOwner`
  lokal-host)
- [CLI](./cli.md) — setiap perintah yang berkomunikasi dengan daemon ini
