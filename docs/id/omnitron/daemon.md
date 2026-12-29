---
sidebar_position: 4
id: "id/omnitron/daemon"
slug: "/id/docs/omnitron/daemon"
title: "Layanan Daemon"
description: "Supervisor yang berjalan terus-menerus — siklus hidup, state, dan antarmuka RPC-nya."
locale: "id"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Layanan Daemon {#daemon}

Backend melayani CLI, Console, dan mesh. Dalam mode terkopel (coupled) bawaan,
backend juga memiliki proses aplikasi. Eksekusi residen opsional menempatkan
proses-proses tersebut di pemilik terpisah sehingga backend dapat diganti tanpa
memulai ulang proses aplikasi tersebut. Lihat [penggantian backend](./backend-handoff.md)
untuk jendela pemeliharaan awal, lingkungan yang didukung, validasi artefak, dan
pemulihan.

Siklus hidup di bawah ini menjelaskan mode terkopel. Dalam mode residen,
penghentian backend tetap mempertahankan pemilik tersebut; shutdown eksplisit
tetap akan menghentikan aplikasi.

Diverifikasi terhadap `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — kelas daemon utama
- `daemon.rpc-service.ts` — layanan yang menghadap ke Netron
- `daemon.module.ts` — pengkabelan modul Titan
- `daemon-client.ts` — klien RPC bertipe (digunakan oleh CLI)
- `daemon-entry.ts` — titik masuk mandiri
- `daemon-scheduler.ts` — penjadwal tugas berkala
- `pid-manager.ts` — kunci file PID + pembersihan liveness
- `daemon-state-store.service.ts` — penyimpanan state SQLite transaksional
- `state-store.ts` — snapshot aplikasi dan intent eksekusi
- `execution-owner.ts` — pemilik aplikasi independen
- `backend-supervisor.ts` — guardian backend
- `backend-upgrade.ts` — serah terima backend yang tervalidasi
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

Master menyiapkan basis data control-plane sebelum Titan menginisialisasi
provider secara eager. CLI foreground, CLI detached, dan supervisi native
berbagi jalur ini. `OMNITRON_DATABASE_URL` yang telah dikonfigurasi menggunakan
basis data yang disediakan tanpa membuat container PostgreSQL lokal.
`--no-infra` melewati penyediaan Docker, tetapi tetap menginisialisasi skema
master melalui runner migrasi Kysera bersama. Slave mempertahankan siklus hidup
SQLite-nya dan tidak terhubung ke PostgreSQL.

Selama serah terima backend, tahap ini hanya memverifikasi kompatibilitas skema;
tahap ini tidak melakukan penyediaan (provisioning) atau migrasi. Kegagalan
basis data atau migrasi menghentikan startup sebelum mengklaim pemilik residen
atau mempublikasikan listener, sambil menyimpan penyebab konkretnya di
diagnostik boot. Siapkan perubahan skema sebelum mengganti backend.

`omnitron up` meluncurkan daemon secara detached dan melepaskan referensi
child-process maupun event-loop IPC. CLI keluar setelah pemeriksaan kesiapannya
selesai sementara daemon terus berjalan. Stderr saat startup ditambahkan ke log
boot yang dilaporkan oleh perintah tersebut, termasuk kegagalan sebelum RPC
tersedia.

Nodes API mengekspos `getNodeDaemonStatus`, `getNodeDaemonHealth`, dan
`getNodeDaemonMetrics` untuk setiap node yang terdaftar. Permintaan lokal
menggunakan pembaca daemon langsung yang sama seperti CLI; permintaan jarak jauh
menggunakan mesh yang terautentikasi. `reachable: false` menyertakan alasan
kegagalan dan tidak ada jawaban. Nilai tersebut bukan merupakan putusan
kesehatan, dan kegagalan jarak jauh tidak pernah beralih kembali ke data node
lokal.

### Shutdown saat startup {#shutdown-during-startup}

Daemon mendaftarkan pembersihan sebelum Titan memasang penangan sinyalnya.
Jika `SIGTERM` atau `SIGINT` tiba saat startup, daemon berhenti memulai fase
startup baru dan stack yang diaktifkan. Tugas shutdown pertama Titan menunggu
operasi startup yang sedang berjalan serta proses spawn atau restart
health-monitor yang sedang berlangsung sebelum pembersihan menutup sumber daya
mereka. Batas waktu shutdown Titan yang ada tetap berlaku: operasi yang tidak
dapat selesai dilaporkan sebagai kegagalan shutdown, bukan pembersihan yang
berhasil.

Startup yang terinterupsi tidak mengumumkan `daemon.started` atau kesiapan
backend pengganti. Diagnostik startup tetap berstatus error jika operasi yang
sebenarnya gagal saat shutdown sedang tertunda. Aplikasi milik pemilik residen
tetap berjalan ketika hanya backend-nya yang berhenti; perintah eksplisit
`omnitron down` tetap meminta shutdown aplikasi. Pemantauan event-loop dan
penangan sinyal reload dibersihkan bersama backend.

## Manajer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Mengelola file kunci daemon `~/.omnitron/daemon.pid`. Tanggung jawabnya:

- **Acquire** saat boot: menulis `process.pid` ke file dengan pembukaan
  eksklusif (exclusive open). Jika file sudah ada dan PID di dalamnya masih
  hidup, batalkan.
- **Verifikasi tanda tangan (signature).** File PID mencatat `${process.pid}\n${process.argv[1]}\n`
  (PID ditambah jalur skrip titik masuk, `PidManager.currentSignature()`). Sebelum
  mengirim sinyal ke proses yang sedang berjalan (`SIGTERM`/`SIGKILL`), `PidManager`
  memverifikasi masa hidup proses OS yang aktif (`readProcessLifetime(pid)`)
  agar PID yang didaur ulang tidak pernah dikirimi sinyal secara keliru.
- **Pembersihan stale sesuai permintaan.** `cleanupStale(socketPath)` memeriksa
  liveness dan keterjangkauan socket sesuai permintaan (seperti selama
  `omnitron up` dan `awaitExit`) serta mengambil kembali kunci jika pemegang
  sebelumnya mengalami crash tanpa melepaskannya.
- **Release** saat `SIGTERM` / `SIGINT` / keluar normal.

Ketika `omnitron up` melaporkan "daemon already running", pemeriksaan inilah
yang terpicu.

## Penyimpan state — `state-store.ts` {#state-store--state-storets}

Menyimpan intent daemon secara persisten ke baris key/value **berbasis SQLite**
(`DaemonStateStore`, kunci `state_kv` `orchestrator:persisted-state`) yang
ditempatkan bersama permukaan state daemon lainnya (kunci PID, registri proyek,
registri node, indeks cadangan). Transaksi mode WAL SQLite menghilangkan risiko
penulisan terpotong (torn-write) yang sebelumnya dicegah oleh resep JSON
`fsync` + atomic-rename lama. Penulisan diserialisasi melalui rantai promise
internal sehingga panggilan `save()` yang berurutan tidak pernah saling tumpang
tindih; pemanggil menggunakan API sinkron dan penulisan sebenarnya ditunggu di
latar belakang.

Setiap entri aplikasi yang disimpan mencatat `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, dan `port`:

| Mode        | Kapan                                                           | Tata Letak                                                   |
| ----------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| `classic`   | Aplikasi diluncurkan melalui peluncur klasik (single fork)      | Satu PID + status per aplikasi                               |
| `bootstrap` | Aplikasi diluncurkan melalui supervisor PM (per-proses)         | PID + status per proses, aplikasi induk melakukan agregasi   |

**Migrasi lama.** Pada boot pertama kode berbasis SQLite, jika
`~/.omnitron/state.json` lama ditemukan, file tersebut dibaca sekali,
dimigrasikan ke baris SQLite, lalu dihapus (unlinked). Setelah itu, file JSON
tidak akan muncul lagi.

State disimpan pada setiap transisi status (start, stop, crash, restart). Jika
daemon itu sendiri mengalami crash, baris tersebut tetap berada dalam keadaan
konsisten — pada boot berikutnya, daemon melakukan rehidrasi dan meluncurkan
kembali apa pun yang sebelumnya berjalan.

### Izin file dan kunci SQLite {#file-permissions-and-sqlite-locks}

State, sertifikat pemulihan, dan jurnal log menggunakan direktori khusus pemilik
(`0700`) dan file (`0600`) pada sistem POSIX. Pemeriksaan izin pada basis data
SQLite yang terbuka menginspeksi metadata tanpa membuka atau menutup deskriptor
lain. Menutup deskriptor mana pun untuk inode yang sama dapat membatalkan kunci
SQLite milik proses, termasuk ketika deskriptor tersebut dibuka hanya untuk
memperketat izin
([panduan penguncian SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jika izin yang ada perlu diperbaiki, Omnitron menjalankan operasi no-follow
dengan pemeriksaan pemilik di proses Node terpisah yang berumur pendek dan
memverifikasi hasilnya. Basis data yang sudah bersifat privat tidak memerlukan
subproses. Tautan simbolis dan hard link tambahan ditolak. Perlindungan Windows
yang setara bergantung pada ACL OS; mode POSIX tidak menetapkan kontrol akses
Windows.

Gunakan API backup online SQLite untuk basis data yang aktif. Jangan menyalin,
mengganti, atau menghapus file WAL/SHM dari basis data yang aktif. Status
pemulihan yang disimpan di memori bukanlah bukti yang cukup untuk aktivasi:
transisi skema memerlukan sertifikat terkini yang dapat dibaca secara persisten
yang mengidentifikasi backend dan pemilik yang sedang berjalan.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` memeriksa eksklusi
penulis lintas-proses, pembaca berulang, visibilitas yang telah di-commit, dan
izin file terhadap runtime yang dikompilasi; build CI menjalankannya sebelum
menerima perubahan.

## Penjadwal daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Sekumpulan kecil tugas berkala yang didaftarkan pada `titan-scheduler` dan
terikat pada siklus hidup daemon. `registerDaemonJobs()` menghubungkan:

| Tugas                | Frekuensi                                         | Catatan                                                                              |
| -------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval` (bawaan 5 dtk)      | Memantau state aplikasi, mencatat melalui `titan-metrics`                            |
| `log-rotation`       | 60 dtk                                            | `LogManager.checkRotation`                                                           |
| `session-cleanup`    | 5 mnt                                             | Khusus master (memerlukan layanan auth / PG)                                         |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (bawaan 15 dtk) | Master dan slave (berjalan segera saat admission, lalu sesuai `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (bawaan 15 dtk) | Khusus master (memerlukan PG)                                                        |

Tugas khusus master dilewati pada penyiapan single-node mandiri di mana layanan
auth / alert / fleet tidak dihubungkan.

## Konfigurasi daemon {#daemon-configuration}

Konfigurasi daemon itu sendiri (bukan konfigurasi proyek / ekosistem) berada di
dalam objek `DEFAULT_DAEMON_CONFIG` — sebagian besar operator tidak pernah
menyentuhnya. Nilainya:

| Bidang                               | Nilai default                                   |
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
| `secrets.path`                       | `~/.omnitron/secrets.enc` (jalur impor lama)    |
| `healthMonitor.intervalMs`           | `60 000` (1/menit)                              |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (riwayat uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 jam per segmen batang)         |

Timpa nilai ini melalui flag CLI pada `omnitron up` atau melalui file
konfigurasi daemon (tingkat lanjut — bukan bagian dari konfigurasi ekosistem
proyek).

### Batas permintaan Console {#console-request-limits}

Daemon berbagi satu limiter Netron di seluruh HTTP dan WebSocket. Konfigurasikan `requestRateLimit` di pengaturan daemon. Nilai default-nya adalah 3.000 permintaan per klien dan total 6.000 permintaan per jendela 60 detik. Beralih transport atau membuka tab lain menggunakan kuota yang sama. Pengaturan lama `httpRateLimit` mencakup kedua listener tersebut. Jika kedua pengaturan ada, `requestRateLimit` yang diprioritaskan.

Gateway Console menimpa `X-Forwarded-For` dan `X-Real-IP` pada HTTP dan WebSocket. Dengan nilai default `trustProxy: false`, klien di balik proxy yang sama berbagi kuota alamat soket proxy tersebut. Atur `trustProxy: true` hanya jika akses ke listener upstream dibatasi hanya untuk proxy tepercaya tersebut. Soket Unix administratif lokal memiliki batas akses OS tersendiri. [Anggaran permintaan Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Permukaan RPC — layanan `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon mendaftarkan `@Service({ name: 'OmnitronDaemon' })` pada
bus Netron. Diverifikasi dari
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon memeriksa peran-peran berikut untuk setiap permintaan.

| Peran        | Anggota                              | Metode                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Pembacaan control-plane | `viewer`, `operator`, `admin`, `service_role` terautentikasi | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operasi control-plane | `operator`, `admin`, `service_role` terautentikasi | `getEnv` (nilai disensor), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | hanya `admin`                        | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | siapa saja dengan akses soket        | `ping` (allowAnonymous) |

### Metode, berdasarkan tujuan {#methods-by-intent}

#### Siklus hidup aplikasi (`operator`) {#app-lifecycle-operator}

| Metode                                                          | Nilai kembali                    |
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

`scale` memerlukan proses pool yang dideklarasikan secara eksplisit dan bilangan bulat aman positif.
Metode ini mengembalikan `ProcessInfoDto` yang ada; baca `processes` untuk melihat
`instances` yang teramati dan `declaredInstances` yang tidak berubah pada pool yang dipilih. Pengubahan ukuran berlaku hingga
restart dan membiarkan penskalaan otomatis tetap aktif. Pemilik memberlakukan batas pool yang
dikonfigurasi dan harus mengumumkan `processPoolResize@1`; pemilik versi lama
menolak sebelum mutasi dilakukan. Kemampuan opsional ini tidak menghalangi pembaruan
backend saat pemilik tetap tidak berubah.

`restartAfterChange` adalah operasi penyegaran sumber otomatis yang digunakan oleh
mode watch SDK. Berikan nama aplikasi kanonis, generasi, dan revisi deklarasi
yang teramati di `getWatchStatus()`. Pemilik eksekusi harus mengumumkan
`sourceRefresh@1`; ia menolak binding usang, pemantauan yang dinonaktifkan, dan aplikasi rilis yang disematkan
sebelum melakukan restart. Responsnya adalah
`SourceRefreshReceipt` persis milik pemilik: `{ process, source }`. `process` mengonfirmasi generasi baru yang online;
`source` membawa generasi yang sama beserta `name`, `directory`, dan
`definitionRevision`-nya. Pembacaan inventaris di kemudian waktu tidak boleh menggantikan
tanda terima ini. Build yang berhasil saja tidak membuktikan bahwa aplikasi telah
memuatnya. Pemeriksaan kesehatan aplikasi tetap terpisah dari tanda terima penyegaran.

#### Inspeksi (`viewer`) {#inspection-viewer}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bukti artefak terpasang per aplikasi |
| `getDependencyGraph({ name })`                                  | Objek graf                       |
| `inspectSourceWatch({ name })` | Observasi sumber aplikasi saat ini dan tanda terima pemilik terakhir |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeksi pemilik dan lingkungan {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` mengembalikan
stempel build bersih dari pemilik yang teramati. Node memeriksa lease pengontrol
aktifnya. Untuk pemilik lama, ia memverifikasi proses yang diawasi dan runtime tersegel
sebelum memeriksa lease kembali. Polling status normal tidak melakukan pemindaian disk.
Lihat [penerimaan rilis aplikasi](./releases.md#build-and-inspect).

`getEnv({ name })` mengembalikan nilai lingkungan yang disensor. `revealEnv({ name })`
memerlukan administrator dan hanya melepaskan nilai asli setelah basis data audit
mengonfirmasi penulisan. Node tanpa penyimpanan audit tetap dapat mengembalikan nilai yang disensor.

#### Kontrol pemantauan (`operator`) {#watch-control-operator}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Menahan observasi untuk satu aplikasi dan mengembalikan tanda terimanya |
| `resumeSourceWatch` | Memulihkan pendaftaran yang diidentifikasi oleh tanda terima tersebut |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Admin (`admin`) {#admin-admin}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonim) {#heartbeat-anonymous}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Mekanisme RPC (`admin`) {#rpc-plumbing-admin}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (apa pun yang dikembalikan oleh metode yang dipanggil) |

`exec` adalah jalur yang dilewati oleh `omnitron exec api users findById u_42`.
Operasi ini **dibatasi untuk admin** — memanggil metode sembarang pada
aplikasi terkelola adalah operasi dengan hak istimewa.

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

Pengecualian autentikasi pada soket Unix bersifat **disengaja**: mode file `0o600`
berarti hanya UID daemon yang dapat membukanya. Jika OS mempercayai Anda untuk
menulis ke soket tersebut, daemon mempercayai permintaan tersebut. TCP dan HTTP
selalu memerlukan JWT.

## Klien daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operator mengekspos klien lokal bertipe melalui
`@omnitron-dev/omnitron/operations`. Klien ini terhubung ke soket Unix pemilik
daemon dan memiliki otoritas yang sama dengan CLI lokal. Simpan klien ini di
host operator, bukan di dalam kode browser.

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

Klien lokal dan klien TCP fleet berbagi penanganan masa hidup koneksi.
Pemanggilan bersamaan berbagi satu upaya koneksi; handle layanan yang
dipertahankan akan tersambung ulang setelah penggantian backend. Koneksi,
keterjangkauan, dan pembongkaran memiliki batas yang terpisah. Balasan yang
hilang saat masih berjalan akan menolak pemanggilan tanpa memutar ulangnya.
`@omnitron-dev/omnitron/operations` juga mengekspor `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, dan `compileCustomRoutes` untuk
otomatisasi host serta pemeriksaan kapabilitas. Lihat
[klien RPC berumur panjang](./backend-handoff.md#long-lived-rpc-clients) sebelum
meningkatkan aplikasi yang mempertahankan klien di seluruh penggantian backend.

## Mulai ulang otomatis dan backoff {#auto-restart-and-backoff}

Aplikasi mewarisi pengaturan `supervision` dari ekosistem. Timpa pengaturan
tersebut untuk satu aplikasi dengan `apps[].restartPolicy`. Secara bawaan,
hingga lima kali mulai ulang otomatis dapat dimulai dalam jendela bergulir 60
detik. Percobaan ulang pertama menunggu 1 detik. Percobaan ulang berikutnya
dalam jendela yang sama menggunakan backoff eksponensial hingga 30 detik.
Atur `maxRestarts: 0` atau `enabled: false` pada kebijakan mulai ulang aplikasi
untuk menonaktifkan percobaan ulang otomatis.

Jika skrip klasik telah menghabiskan jatah percobaan ulangnya dan gagal lagi,
pemilik menandainya sebagai `crashed`, memancarkan `app:escalated`, dan menunggu
sepuluh menit sebelum mencoba lagi dengan anggaran baru. Untuk child yang
diawasi Titan, anggaran yang habis mengakhiri pemulihan otomatis bagi child
tersebut. Kegagalan child yang kritis akan dieskalasikan ke supervisornya.

Gunakan `omnitron stop <app>` selama masa backoff atau cool-down untuk
membatalkan peluncuran yang tertunda. Aplikasi tetap berhenti hingga permintaan
mulai baru diajukan. Jika sudah siap, jalankan `omnitron start <app>`. Untuk
stack yang dihentikan, gunakan `omnitron stack start <project> <stack>` untuk
memulihkan aplikasi-aplikasinya secara bersamaan.

## Skenario kegagalan {#failure-scenarios}

| Skenario                                              | Tindakan daemon                                                                                                                                                                                            |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplikasi klasik keluar selama penghentian yang diminta | Menandai aplikasi sebagai berhenti                                                                                                                                                                         |
| Aplikasi klasik keluar secara tak terduga             | Mencatat keluarnya proses dan menerapkan kebijakan mulai ulang yang dikonfigurasi                                                                                                                          |
| Proses child macet (tidak ada heartbeat)              | Pemeriksaan kesehatan gagal; memulai ulang setelah masa tenggang                                                                                                                                           |
| Daemon itu sendiri mengalami crash                    | systemd / launchd memunculkannya kembali; state SQLite yang dipersistenkan direhidrasi                                                                                                                     |
| PID lock-file masih hidup tetapi daemon macet         | `omnitron kill` menghapus paksa kunci tersebut                                                                                                                                                             |
| Dua `omnitron up` saling berlomba                     | Yang kedua kalah dalam kunci PID; keluar dengan galat                                                                                                                                                      |
| Kegagalan penyimpanan saat mempersistenkan state      | Mencatat log pada level error; state dalam memori tetap berjalan; flush berikutnya mencoba lagi                                                                                                            |
| Disk penuh                                            | Persistensi state + log gagal secara eksplisit                                                                                                                                                             |
| Partisi kluster (cluster.enabled)                     | Controller yang terpartisi kehilangan otoritas lease PostgreSQL-nya dan diturunkan menjadi follower; worker menolak operasi tanpa fencing atau yang memiliki epoch usang (lihat [Failover kluster](./cluster.md#connectivity-loss-and-database-failover)) |

## Runbook pengoperasian {#operating-runbook}

| Tujuan                                     | Perintah                                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Apakah daemon berjalan?                    | `omnitron ping`                                                                              |
| Apa yang sedang berjalan saat ini?         | `omnitron status` / `omnitron --json status`                                                 |
| Penghentian paksa                          | `omnitron down` (halus) atau `omnitron kill` (paksa)                                         |
| Terapkan kebijakan startup daemon yang diubah | Siapkan dan tinjau [penggantian backend](./backend-handoff.md), atau jadwalkan mulai ulang |
| Lihat pemegang kunci                       | `cat ~/.omnitron/daemon.pid`                                                                 |
| Periksa status penggantian/pemulihan       | `omnitron backend status`                                                                    |

Jangan hapus `daemon-state.db` untuk mengatur ulang suatu proses: berkas ini
menyimpan registrasi proyek dan node, brankas rahasia terenkripsi (`state_kv`),
niat eksekusi, serta indeks cadangan (berkas `secrets.enc` lama apa pun akan
diimpor ke `daemon-state.db` dan dihapus pada pemuatan pertama). Pulihkan
penyimpanan ini hanya dari cadangan terverifikasi dengan rencana kehilangan data
dan rollback yang telah ditinjau. Gunakan perintah siklus hidup aplikasi dan
stack yang normal untuk perubahan proses.

## Anti-pola {#anti-patterns}

- **Mengedit DB state daemon secara manual.** State yang dipersistenkan berada
  di dalam DB SQLite (`~/.omnitron/data/daemon-state.db`), bukan berkas JSON
  yang dapat diedit langsung. Skemanya dapat berkembang; jika Anda mengubahnya
  secara langsung, Anda berisiko merusak proses mulai ulang berikutnya.
  Sebaiknya gunakan CLI untuk menggerakkan perubahan state.
- **Menjalankan dua daemon terhadap `~/.omnitron/` yang sama.** Keduanya akan
  memperebutkan kunci yang sama. Beberapa daemon memerlukan direktori home yang
  berbeda.
- **Mengekspos port TCP tanpa rahasia JWT.** Siapa pun yang menjangkau port
  tersebut minimal dapat melakukan inspeksi, dan mengoperasikan / mengelola
  dengan peran bawaan. Konfigurasikan autentikasi sebelum membuka port `9700`.
- **Memperlakukan `kill` sebagai hal rutin.** Penghentian paksa melewati
  penghentian halus — log yang tertunda dapat hilang, dan proses child dapat
  dipindahkan induknya ke init. Gunakan `down` terlebih dahulu.
- **Menghapus berkas kunci saat daemon sedang berjalan.** Hal ini menyebabkan
  state yang tidak konsisten sehingga dua daemon dapat berjalan secara bersamaan
  setelahnya.

## Memperbarui runtime sumber {#updating-a-source-runtime}

Dalam mode terkopel, daemon mengawasi proses aplikasi secara langsung.
Menggantinya memerlukan jendela pemeliharaan yang terkendali. Pemilik residen
dapat mempertahankan aplikasi yang sedang berjalan di sepanjang pembaruan
backend. Periksa mode eksekusi yang dilaporkan sebelum memilih
[prosedur serah terima](./backend-handoff.md).

1. Catat build yang aktif, stack yang diaktifkan, status aplikasi, dan ID proses
   node jarak jauh. Simpan konfigurasi daemon, basis data akun, registri proyek,
   dependensi runtime, serta build yang diperlukan untuk rollback. Pertahankan
   volume data persisten dan registrasi eksperimen yang ada.
2. Bangun dan validasikan revisi target secara terpisah. Gunakan versi
   `packageManager` yang persis sama dengan milik repositori dan uji dependensi
   native dengan executable Node yang digunakan oleh layanan terpasang. Simpan
   manajer paket di path permanen yang tersedia untuk layanan tersebut.
3. Lepas pemuatan supervisor OS sebelum mengganti checkout yang dipantau.
   Tunggu hingga proses aplikasi yang dimiliki berhenti. Lakukan fast-forward
   pada salinan kerja yang bersih dan pasang dari lockfile yang terverifikasi;
   pertahankan cabang lain dan konfigurasi lokal.
4. Pasang adapter masing-masing aplikasi sumber dan Titan dari lockfile bekunya.
   Keduanya harus menyelesaikan satu paket fisik Titan yang sama. Daemon dapat
   menggunakan SDK-nya sendiri. Periksa kapabilitas pemilik yang aktif saat
   meningkatkan instalasi yang lebih lama. Deployment yang diterbitkan
   menggunakan artefak kerangka kerja yang disematkan.
5. Bangun daemon dan Console dari revisi yang sama, lalu pulihkan pengawasan OS.
   Periksa setiap stack yang diaktifkan beserta proses child-nya terhadap garis
   dasar yang disimpan. Daemon yang merespons tidak berarti aplikasi-aplikasinya
   telah selesai dimulai.
6. Muat ulang Console dan verifikasi [kontrol akses](./access.md),
   [identitas host dan sesi SSH](./terminal.md), kesehatan aplikasi, serta
   catatan audit. Pastikan proses node jarak jauh tetap tidak berubah untuk
   peningkatan lokal.

Pertahankan manifes eksperimen yang tidak dapat diubah tetap utuh saat pohon
paket yang tercatat tidak tersedia. Pulihkan lingkungan aslinya atau buat
eksperimen yang terdaftar secara terpisah; mengubah hash lama akan membatalkan
reproduktifitasnya.


### Serah terima eksekusi: batas arsitektur {#execution-handoff-architecture-boundary}

Dalam mode terkopel, daemon kontrol memiliki supervisor Titan PM, kanal IPC
fork, thread worker, dan perutean aplikasi. Worker fork berhenti saat induk
terputus; watchdog kematian induk dan janitor cold-start menegakkan kepemilikan
tersebut. Sekadar menonaktifkan `stopAll` atau menggunakan kembali PID akan
menyebabkan hilangnya worker dalam proses atau menciptakan proses yang tidak
terkelola.

Dalam mode residen, pemilik eksekusi yang diawasi secara terpisah menggunakan
Titan PM untuk mengelola proses aplikasi, thread, kebijakan mulai ulang,
penangkapan log, metrik, dan registri child di seluruh penggantian backend.
Omnitron mempertahankan orkestrasi proyek dan RBAC, berkomunikasi melalui
Netron RPC lokal yang terautentikasi. Soket privat dan identitas host yang
persisten harus diverifikasi sebelum controller dapat terpasang; keberadaan PID
saja bukan merupakan bukti identitas.

Transfer kepemilikan memerlukan fencing epoch monotonik dan satu penulis aktif.
Siapkan controller baru, rekonsiliasikan konfigurasi yang diinginkannya dengan
registri aktual host, lalu transfer lease penulis secara atomik. Perintah
membawa epoch dan identitas operasi; host menolak penulis lama dan melakukan
deduplikasi terhadap percobaan ulang. Gangguan pada controller tetap membuat
pekerjaan yang ada diawasi, sementara mutasi baru berhenti hingga otorisasi dan
kepemilikan dapat diverifikasi. Telemetri memiliki buffer terbatas yang dapat
diamati dan dilanjutkan dengan pengakuan alih-alih hilang secara diam-diam.

Gunakan [prosedur serah terima backend](./backend-handoff.md) untuk memeriksa
kapabilitas, menyiapkan kandidat, mengalihkan controller, dan memverifikasi
rollback. Migrasi worker terkopel yang ada memerlukan satu kali mulai ulang
terkendali; hanya worker yang sudah dimiliki oleh host eksekusi yang dapat
bertahan melewati pembaruan daemon kontrol berikutnya. Runtime aplikasi yang
tidak dapat diubah dan registrasi eksperimen harus tetap terpisah dari
peningkatan controller.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — di mana posisi daemon dalam gambaran yang
  lebih besar
- [Orkestrator](./orchestrator.md) — tujuan daemon menyerahkan aplikasi
- [Referensi layanan](./services-reference.md) — semua 35 layanan RPC daemon (36
  termasuk `Health` yang diimpor, ditambah `OmnitronPreservedDataOwner` lokal
  host)
- [CLI](./cli.md) — setiap perintah yang berbicara dengan daemon ini
