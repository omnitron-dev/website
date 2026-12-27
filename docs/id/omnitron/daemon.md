---
sidebar_position: 4
id: "id/omnitron/daemon"
slug: "/id/docs/omnitron/daemon"
title: "Layanan Daemon"
description: "Supervisor yang berjalan jangka panjang — siklus hidup, state, dan antarmuka RPC-nya."
locale: "id"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# Layanan Daemon {#daemon}

Backend melayani CLI, Console, dan mesh. Pada mode terhubung (coupled mode)
default, backend juga memiliki proses aplikasi. Eksekusi residen opt-in
menyimpan proses-proses tersebut dalam owner terpisah sehingga backend dapat
diganti tanpa memulai ulang aplikasi. Lihat
[penggantian backend](./backend-handoff.md) untuk jendela pemeliharaan awal,
lingkungan yang didukung, validasi artefak, dan pemulihan.

Siklus hidup di bawah ini menjelaskan mode terhubung. Pada mode residen,
penghentian backend tetap mempertahankan owner; penghentian eksplisit tetap akan
menghentikan aplikasi.

Diverifikasi terhadap `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — kelas daemon utama
- `daemon.rpc-service.ts` — layanan yang menghadap Netron
- `daemon.module.ts` — pengkabelan modul Titan
- `daemon-client.ts` — klien RPC bertipe (digunakan oleh CLI)
- `daemon-entry.ts` — titik masuk mandiri
- `daemon-scheduler.ts` — penjadwal tugas berkala
- `pid-manager.ts` — penguncian file PID + penyapuan keaktifan
- `daemon-state-store.service.ts` — penyimpanan state SQLite transaksional
- `state-store.ts` — snapshot aplikasi dan intensi eksekusi
- `execution-owner.ts` — owner aplikasi independen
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

Master menyiapkan basis data control-plane miliknya sebelum Titan
menginisialisasi provider secara eager. CLI foreground, CLI detached, dan
supervisi native berbagi jalur ini. `OMNITRON_DATABASE_URL` yang dikonfigurasi
menggunakan basis data yang disediakan tanpa membuat kontainer PostgreSQL
lokal. `--no-infra` melewati penyediaan Docker, tetapi tetap menginisialisasi
skema master melalui runner migrasi Kysera bersama. Slave mempertahankan siklus
hidup SQLite-nya dan tidak terhubung ke PostgreSQL.

Selama serah terima backend, tahap ini hanya memverifikasi kompatibilitas skema;
tahap ini tidak melakukan penyediaan ataupun migrasi. Kegagalan basis data atau
migrasi menghentikan startup sebelum mengklaim owner residen atau
memublikasikan listener, serta menyimpan penyebab konkretnya di dalam
diagnostik boot. Siapkan perubahan skema sebelum mengganti backend.

`omnitron up` meluncurkan daemon secara detached dan melepaskan referensi
child-process maupun event-loop IPC. CLI keluar setelah pemeriksaan kesiapan
selesai sementara daemon tetap berjalan. Stderr startup ditambahkan ke log boot
yang dilaporkan oleh perintah tersebut, termasuk kegagalan sebelum RPC
tersedia.

Nodes API mengekspos `getNodeDaemonStatus`, `getNodeDaemonHealth`, dan
`getNodeDaemonMetrics` untuk setiap node yang terdaftar. Permintaan lokal
menggunakan pembaca daemon aktif yang sama seperti CLI; permintaan jarak jauh
menggunakan mesh terautentikasi. `reachable: false` menyertakan alasan
kegagalan dan tidak memberikan jawaban. Nilai ini bukan merupakan penilaian
kesehatan, dan kegagalan jarak jauh tidak pernah melakukan fallback ke data node
lokal.

### Penghentian saat startup {#shutdown-during-startup}

Daemon mendaftarkan pembersihan sebelum Titan memasang handler sinyalnya. Jika
`SIGTERM` atau `SIGINT` tiba selama startup, daemon berhenti memulai fase
startup baru dan stack yang diaktifkan. Tugas shutdown pertama Titan menunggu
operasi startup saat ini serta pemunculan atau restart health-monitor yang
sedang berjalan sebelum pembersihan menutup sumber dayanya. Batas waktu
shutdown Titan yang ada tetap berlaku: operasi yang tidak dapat diselesaikan
dilaporkan sebagai kegagalan shutdown, bukan pembersihan yang berhasil.

Startup yang terinterupsi tidak mengumumkan `daemon.started` atau kesiapan
backend pengganti. Diagnostik startup tetap menjadi error jika operasi aktual
gagal saat shutdown sedang tertunda. Aplikasi milik owner residen tetap berjalan
ketika hanya backend-nya yang berhenti; `omnitron down` eksplisit tetap
meminta penghentian aplikasi. Pemantauan event-loop dan handler sinyal muat
ulang dibuang bersama backend.

## Manajer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Memiliki file kunci daemon `~/.omnitron/daemon.pid`. Tanggung jawab:

- **Acquire** saat boot: menulis `process.pid` ke file dengan
  pembukaan eksklusif. Jika file sudah ada dan PID di dalamnya masih
  hidup, batalkan.
- **Verifikasi tanda tangan.** File membawa tanda tangan mulai-proses
  (sidik jari PID + waktu mulai). PID usang dengan nilai numerik
  yang sama seperti proses baru yang didaur ulang terdeteksi dan
  diperlakukan sebagai mati.
- **Penyapuan keaktifan.** Pemeriksaan berkala memastikan pemilik kunci
  masih hidup; mengklaim ulang jika pemegang kunci mengalami crash
  tanpa melepaskannya.
- **Release** pada `SIGTERM` / `SIGINT` / keluar normal.

Ketika `omnitron up` melaporkan "daemon already running", pemeriksaan
inilah yang terpicu.

## Penyimpanan state — `state-store.ts` {#state-store--state-storets}

Menyimpan intensi daemon ke baris key/value **berbasis SQLite**
(`DaemonStateStore`, kunci `state_kv` `orchestrator:persisted-state`)
yang ditempatkan bersama permukaan state daemon lainnya (kunci PID,
registri proyek, registri node, indeks cadangan). Transaksi mode WAL
SQLite menghilangkan risiko penulisan terpotong yang sebelumnya
dicegah oleh resep JSON `fsync` + atomic-rename lawas. Penulisan
diserialisasi melalui rantai promise internal sehingga panggilan
`save()` berturut-turut tidak pernah saling tumpang tindih; pemanggil
menggunakan API sinkron dan penulisan aktual ditunggu di latar belakang.

Setiap entri aplikasi yang disimpan mencatat `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, dan
`port`:

| Mode        | Kapan                                                           | Tata Letak                                                   |
| ----------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| `classic`   | Aplikasi diluncurkan melalui peluncur klasik (single fork)      | Satu PID + status per aplikasi                               |
| `bootstrap` | Aplikasi diluncurkan melalui supervisor PM (per-proses)         | PID + status per-proses, aplikasi induk melakukan agregasi   |

**Migrasi lawas.** Pada boot pertama kode berbasis SQLite, jika
`~/.omnitron/state.json` lama ada, file tersebut dibaca sekali,
dimigrasikan ke baris SQLite, dan dihapus. Setelah itu file JSON
tidak akan muncul lagi.

State disimpan pada setiap transisi status (start, stop, crash,
restart). Crash pada daemon itu sendiri meninggalkan baris dalam keadaan
konsisten — pada boot berikutnya, daemon melakukan rehidrasi dan
meluncurkan ulang apa pun yang sebelumnya berjalan.

### Izin file dan kunci SQLite {#file-permissions-and-sqlite-locks}

State, sertifikat pemulihan, dan jurnal log menggunakan direktori khusus
pemilik (`0700`) dan file (`0600`) pada sistem POSIX. Pemeriksaan izin pada
basis data SQLite yang terbuka memeriksa metadata tanpa membuka atau menutup
deskriptor lain. Menutup deskriptor mana pun untuk inode yang sama dapat
membatalkan kunci SQLite milik proses, termasuk ketika deskriptor dibuka hanya
untuk memperketat izin
([panduan penguncian SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jika izin yang ada perlu diperbaiki, Omnitron melakukan operasi no-follow yang
memeriksa pemilik dalam proses Node berumur pendek terpisah dan memverifikasi
hasilnya. Basis data yang sudah privat tidak memerlukan subproses. Tautan
simbolik dan tautan keras tambahan ditolak. Perlindungan Windows yang setara
bergantung pada ACL OS; mode POSIX tidak menetapkan kontrol akses Windows.

Gunakan API pencadangan online SQLite untuk basis data aktif. Jangan menyalin,
mengganti, atau menghapus file WAL/SHM milik basis data aktif. Status pemulihan
yang disimpan di memori bukanlah bukti yang cukup untuk aktivasi: transisi
skema memerlukan sertifikat terkini yang dapat dibaca secara tahan lama yang
mengidentifikasi backend dan owner yang sedang berjalan.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` memeriksa eksklusi
penulis lintas proses, pembaca berulang, visibilitas yang telah di-commit,
dan izin file terhadap runtime yang dikompilasi; build CI menjalankannya sebelum
menerima perubahan.

## Penjadwal daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Sekumpulan kecil tugas berkala yang didaftarkan pada `titan-scheduler`
dan terikat dengan siklus hidup daemon. `registerDaemonJobs()` menghubungkan:

| Tugas                | Irama                                              | Catatan                                                       |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (default 5 detik)    | Melakukan polling state aplikasi, mencatat via `titan-metrics` |
| `log-rotation`       | 60 detik                                           | `LogManager.checkRotation`                                    |
| `session-cleanup`    | 5 menit                                            | Khusus master (memerlukan layanan auth / PG)                  |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (default 15 detik) | Khusus master (memerlukan PG)                               |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (default 15 detik) | Khusus master (memerlukan PG)                               |

Tugas khusus master dilewati pada pengaturan node tunggal mandiri di
mana layanan auth / alert / fleet tidak dihubungkan.

## Konfigurasi daemon {#daemon-configuration}

Konfigurasi daemon sendiri (bukan konfigurasi proyek / ekosistem) berada
di objek `DEFAULT_DAEMON_CONFIG` — sebagian besar operator tidak pernah
menyentuhnya. Nilai-nilai:

| Bidang                               | Default                                            |
| ------------------------------------ | -------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                          |
| `port` (TCP)                         | `9700`                                             |
| `host` (TCP)                         | `127.0.0.1`                                        |
| `httpPort`                           | `9800`                                             |
| `pidFile`                            | `~/.omnitron/daemon.pid`                           |
| `stateFile`                          | `~/.omnitron/state.json`                           |
| `logDir`                             | `~/.omnitron/logs`                                 |
| `role`                               | `master`                                           |
| `cluster.enabled`                    | `false`                                            |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                        |
| `cluster.heartbeatInterval`          | `2 000 ms`                                         |
| `secrets.provider`                   | `file`                                             |
| `secrets.path`                       | `~/.omnitron/secrets.enc`                          |
| `healthMonitor.intervalMs`           | `60 000` (1/menit)                                 |
| `healthMonitor.concurrency`          | `20`                                               |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                           |
| `healthMonitor.retentionDays`        | `90` (riwayat uptime)                              |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 jam per segmen batang)            |

Timpa melalui flag CLI pada `omnitron up` atau melalui file konfigurasi
daemon (lanjutan — bukan bagian dari konfigurasi ekosistem proyek).

### Batas permintaan Console {#console-request-limits}

Daemon berbagi satu limiter Netron di seluruh HTTP dan WebSocket. Konfigurasikan `requestRateLimit` di pengaturan daemon. Nilai default-nya adalah 3.000 permintaan per klien dan 6.000 total per jendela 60 detik. Mengganti transport atau membuka tab lain menggunakan jatah yang sama. Pengaturan `httpRateLimit` lawas mencakup kedua listener. Jika kedua pengaturan ada, `requestRateLimit` yang diprioritaskan.

Gateway Console menimpa `X-Forwarded-For` dan `X-Real-IP` pada HTTP dan WebSocket. Dengan default `trustProxy: false`, klien di belakang proxy yang sama berbagi jatah alamat soketnya. Atur `trustProxy: true` hanya ketika akses ke listener upstream dibatasi pada proxy tepercaya tersebut. Soket Unix administratif lokal memiliki batas akses OS-nya sendiri. [Anggaran permintaan Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Permukaan RPC — layanan `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon mendaftarkan `@Service({ name: 'OmnitronDaemon' })` di
bus Netron. Diverifikasi dari
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon memeriksa peran berikut untuk setiap permintaan.

| Peran        | Anggota                              | Metode                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Pembacaan bidang kontrol | `viewer`, `operator`, `admin`, `service_role` terautentikasi | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Operasi bidang kontrol | `operator`, `admin`, `service_role` terautentikasi | `getEnv` (nilai disensor), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin`      | khusus `admin`                       | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | siapa saja dengan akses soket        | `ping` (allowAnonymous) |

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
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` memerlukan proses pool yang dideklarasikan secara eksplisit dan bilangan bulat aman positif.
Metode ini mengembalikan `ProcessInfoDto` yang ada; baca `processes` untuk melihat `instances`
yang diamati dari pool terpilih dan `declaredInstances` yang tidak berubah. Pengubahan ukuran berlangsung hingga
restart dan membiarkan penskalaan otomatis tetap aktif. Pemilik memberlakukan batas
yang dikonfigurasi untuk pool tersebut dan harus mengumumkan `processPoolResize@1`; pemilik yang lebih lama
akan menolak sebelum melakukan mutasi. Kapabilitas opsional ini tidak menghalangi pembaruan
backend selama pemilik tetap sama.

`restartAfterChange` adalah operasi penyegaran sumber otomatis yang digunakan oleh mode
watch SDK. Berikan nama aplikasi kanonis, generasi, dan revisi deklarasi
yang diamati di `getWatchStatus()`. Pemilik eksekusi harus mengumumkan
`sourceRefresh@1`; ia menolak binding yang kedaluwarsa, pemantauan yang dinonaktifkan, dan aplikasi rilis yang disematkan
sebelum melakukan restart. Responsnya adalah
`SourceRefreshReceipt` persis dari pemilik: `{ process, source }`. `process` mengonfirmasi generasi online
yang baru; `source` membawa generasi yang sama beserta `name`, `directory`, dan
`definitionRevision`. Pembacaan inventaris di kemudian hari tidak boleh dijadikan pengganti pengakuan
ini. Build yang berhasil saja tidak membuktikan bahwa aplikasi telah
memuatnya. Pemeriksaan kesehatan aplikasi tetap terpisah dari tanda terima penyegaran.

#### Inspeksi (`viewer`) {#inspection-viewer}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bukti artefak terpasang per aplikasi |
| `getDependencyGraph({ name })`                                  | Objek grafik                     |
| `inspectSourceWatch({ name })` | Observasi sumber aplikasi saat ini dan tanda terima pemilik terakhir |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeksi pemilik dan lingkungan {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` mengembalikan
stempel build bersih dari pemilik yang diamati. Node memeriksa sewa pengendali
yang aktif. Untuk pemilik lama, node memverifikasi proses yang diawasi dan runtime tersegel
sebelum memeriksa sewa lagi. Polling status normal tidak melakukan pemindaian disk.
Lihat [penerimaan rilis aplikasi](./releases.md#build-and-inspect).

`getEnv({ name })` mengembalikan nilai lingkungan yang disensor. `revealEnv({ name })`
memerlukan administrator dan merilis nilai asli hanya setelah basis data audit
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

#### Detak jantung (anonim) {#heartbeat-anonymous}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Saluran RPC (`admin`) {#rpc-plumbing-admin}

| Metode                                                          | Mengembalikan                    |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (apa pun yang dikembalikan oleh metode yang dipanggil) |

`exec` adalah jalur yang dilalui oleh `omnitron exec api users findById u_42`.
Metode ini **dibatasi oleh hak admin** — memanggil metode sembarang pada
aplikasi terkelola merupakan operasi berhak istimewa.

## Alur autentikasi {#auth-flow}

Autentikasi sengaja dipisahkan antar-transpor:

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

Pengecualian autentikasi pada soket Unix ini **disengaja**: mode berkas `0o600`
berarti hanya UID daemon yang dapat membukanya. Jika OS mempercayai Anda untuk
menulis ke soket tersebut, daemon mempercayai permintaannya. TCP dan HTTP
selalu memerlukan JWT.

## Klien daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operator mengekspos klien lokal bertipe melalui
`@omnitron-dev/omnitron/operations`. Klien ini terhubung ke soket Unix pemilik
daemon dan memiliki otoritas yang sama dengan CLI lokal. Simpan klien ini di host
operator, bukan di dalam kode peramban.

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
konkuren berbagi satu upaya koneksi; handle layanan yang dipertahankan akan terhubung kembali setelah
penggantian backend. Koneksi, keterjangkauan, dan pembongkaran memiliki batas waktu masing-masing.
Balasan dalam perjalanan yang hilang akan menolak pemanggilan tanpa memutarnya ulang. Lihat
[klien RPC berumur panjang](./backend-handoff.md#long-lived-rpc-clients) sebelum
memutakhirkan aplikasi yang mempertahankan klien di seluruh penggantian backend.

## Mulai ulang otomatis dan backoff {#auto-restart-and-backoff}

Aplikasi mewarisi pengaturan `supervision` ekosistem. Timpa pengaturan tersebut untuk
satu aplikasi dengan `apps[].restartPolicy`. Secara default, hingga lima kali mulai ulang otomatis
dapat dimulai dalam jendela bergulir 60 detik. Percobaan ulang pertama menunggu 1 dtk. Percobaan
berikutnya dalam jendela yang sama menggunakan backoff eksponensial hingga 30 dtk.
Atur `maxRestarts: 0` atau `enabled: false` pada kebijakan mulai ulang aplikasi untuk
menonaktifkan percobaan ulang otomatis.

Jika skrip klasik menghabiskan jatah percobaan ulangnya dan gagal lagi, pemilik menandainya sebagai
`crashed`, memancarkan `app:escalated`, dan menunggu sepuluh menit sebelum mencoba lagi
dengan anggaran baru. Untuk anak proses yang diawasi Titan, anggaran yang habis
menghentikan pemulihan otomatis anak proses tersebut. Kegagalan anak proses yang kritis akan dieskalasikan
ke pengawasnya.

Gunakan `omnitron stop <app>` selama masa backoff atau jeda pendinginan untuk membatalkan peluncuran yang
tertunda. Aplikasi tetap berhenti hingga permintaan mulai yang baru diajukan. Saat siap, jalankan
`omnitron start <app>`. Untuk stack yang berhenti, gunakan
`omnitron stack start <project> <stack>` untuk memulihkan aplikasi-aplikasinya secara bersamaan.

## Skenario kegagalan {#failure-scenarios}

| Skenario                                  | Tindakan daemon                                                   |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Aplikasi klasik keluar saat penghentian diminta | Menandai aplikasi sebagai berhenti                          |
| Aplikasi klasik keluar secara tak terduga | Mencatat status keluar dan menerapkan kebijakan mulai ulang yang dikonfigurasi |
| Proses anak macet (tanpa detak jantung)   | Pemeriksaan kesehatan gagal; memulai ulang setelah masa tenggang  |
| Daemon sendiri mengalami crash            | systemd / launchd memunculkan ulang; status SQLite persisten dihidrasi ulang |
| PID berkas kunci hidup tetapi daemon macet | `omnitron kill` menghapus kunci secara paksa                    |
| Dua `omnitron up` berpacu                 | Yang kedua kalah pada kunci PID; keluar dengan galat              |
| Kegagalan penyimpanan saat menyimpan status | Mencatat pada level error; status dalam memori berlanjut; flush berikutnya mencoba ulang |
| Disk penuh                                | Persistensi status + log gagal secara eksplisit                   |
| Perpecahan klaster (cluster.enabled)      | Kedua sisi dapat memilih pemimpin; `step-down` manual menyelesaikan masalah |

## Panduan operasional {#operating-runbook}

| Tujuan                                   | Perintah                                                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Apakah daemon aktif?                     | `omnitron ping`                                                                                       |
| Apa yang sedang berjalan saat ini?       | `omnitron status` / `omnitron --json status`                                                          |
| Hentikan paksa                           | `omnitron down` (terkendali) atau `omnitron kill` (paksa)                                             |
| Terapkan kebijakan startup daemon yang berubah | Siapkan dan tinjau [penggantian backend](./backend-handoff.md), atau jadwalkan restart          |
| Lihat pemegang lock                      | `cat ~/.omnitron/daemon.pid`                                                                          |
| Periksa status penggantian/pemulihan     | `omnitron backend status`                                                                             |

Jangan hapus `daemon-state.db` untuk mereset suatu proses: berkas ini juga menyimpan registrasi proyek dan node, intensi eksekusi, serta indeks cadangan. Menghapus `secrets.enc` akan menghancurkan vault file-provider. Pulihkan penyimpanan ini hanya dari cadangan terverifikasi dengan rencana kehilangan data dan rollback yang telah ditinjau. Gunakan perintah siklus hidup aplikasi dan stack biasa untuk perubahan proses.

## Anti-pattern {#anti-patterns}

- **Mengedit DB status daemon secara manual.** Status yang disimpan berada di dalam DB SQLite (`~/.omnitron/data/daemon-state.db`), bukan berkas JSON yang dapat diedit secara manual. Skemanya dapat berkembang; memodifikasinya secara langsung berisiko merusak restart berikutnya. Sebaiknya gunakan CLI untuk mengarahkan perubahan status.
- **Menjalankan dua daemon pada `~/.omnitron/` yang sama.** Keduanya akan memperebutkan lock. Beberapa daemon memerlukan direktori home yang berbeda.
- **Mengekspos port TCP tanpa secret JWT.** Siapa pun yang dapat menjangkau port tersebut setidaknya dapat melakukan inspeksi, serta beroperasi / menjadi admin dengan peran default. Konfigurasikan autentikasi sebelum membuka port `9700`.
- **Memperlakukan `kill` sebagai hal rutin.** Penghentian paksa melewati proses shutdown terkendali — log yang tertunda dapat hilang, dan proses anak dapat di-reparent ke init. Gunakan `down` terlebih dahulu.
- **Menghapus berkas lock saat daemon sedang berjalan.** Hal ini menyebabkan kondisi tidak konsisten di mana dua daemon nantinya dapat berjalan bersamaan.

## Memperbarui runtime sumber {#updating-a-source-runtime}

Dalam mode terkopel, daemon mengawasi proses aplikasi secara langsung. Menggantinya memerlukan jendela pemeliharaan yang terkendali. Resident owner dapat mempertahankan aplikasi yang sedang berjalan selama pembaruan backend. Periksa mode eksekusi yang dilaporkan sebelum memilih [prosedur handoff](./backend-handoff.md).

1. Catat build yang aktif, stack yang diaktifkan, status aplikasi, dan ID proses node jarak jauh. Simpan konfigurasi daemon, database akun, registri proyek, dependensi runtime, dan build yang diperlukan untuk rollback. Pertahankan volume data persisten dan registrasi eksperimen yang ada.
2. Build dan validasi revisi target secara terpisah. Gunakan versi `packageManager` repositori yang tepat dan uji dependensi native dengan executable Node yang digunakan oleh layanan terpasang. Simpan manajer paket di jalur permanen yang tersedia bagi layanan tersebut.
3. Hentikan (unload) supervisor OS sebelum mengganti checkout yang diawasi. Tunggu hingga proses aplikasi yang dimiliki berhenti. Lakukan fast-forward pada salinan kerja yang bersih dan instal dari lockfile yang terverifikasi; pertahankan branch lain dan konfigurasi lokal.
4. Instal adaptor setiap aplikasi sumber dan Titan dari frozen lockfile-nya. Keduanya harus mengarah ke satu paket Titan fisik yang sama. Daemon dapat menggunakan SDK-nya sendiri. Periksa kapabilitas owner yang aktif saat melakukan upgrade instalasi lama. Deployment yang telah dipublikasikan menggunakan artefak framework yang telah disematkan.
5. Build daemon dan Console dari revisi yang sama, lalu pulihkan pengawasan OS. Periksa setiap stack yang diaktifkan dan proses anaknya terhadap baseline yang tersimpan. Daemon yang merespons belum tentu berarti aplikasi-aplikasinya sudah selesai melakukan startup.
6. Muat ulang Console dan verifikasi [kontrol akses](./access.md), [identitas host SSH dan sesi](./terminal.md), kesehatan aplikasi, serta catatan audit. Pastikan proses node jarak jauh tetap tidak berubah untuk upgrade lokal.

Pertahankan manifes eksperimen yang bersifat immutable tetap utuh ketika pohon paket yang tercatat tidak tersedia. Pulihkan lingkungan aslinya atau buat eksperimen yang terdaftar secara terpisah; mengubah hash lama akan membatalkan reprodusibilitasnya.


### Handoff eksekusi: batas arsitektur {#execution-handoff-architecture-boundary}

Dalam mode terkopel, daemon kontrol memiliki supervisor Titan PM, kanal IPC fork, thread worker, dan perutean aplikasi. Worker fork berhenti saat koneksi induk terputus; parent-death watchdog dan cold-start janitor menegakkan kepemilikan tersebut. Sekadar menonaktifkan `stopAll` atau menggunakan kembali PID akan menyebabkan hilangnya worker di dalam proses atau menciptakan proses yang tidak terkelola.

Dalam mode residen, execution owner yang diawasi secara terpisah menggunakan Titan PM untuk mengelola proses aplikasi, thread, kebijakan restart, penangkapan log, metrik, dan registri anak selama penggantian backend berlangsung. Omnitron mempertahankan orkestrasi proyek dan RBAC, serta berkomunikasi melalui RPC Netron lokal yang terautentikasi. Soket privat dan identitas host persisten harus diverifikasi sebelum pengontrol dapat terhubung; keberadaan PID saja bukanlah bukti identitas.

Transfer kepemilikan memerlukan fencing epoch yang monoton dan satu writer aktif. Siapkan pengontrol baru, rekonsiliasi konfigurasi yang diinginkan dengan registri aktual host, lalu transfer lease writer secara atomik. Perintah membawa epoch dan identitas operasi; host menolak writer lama dan mendeduplikasi percobaan ulang. Gangguan pada pengontrol tetap membiarkan pekerjaan yang ada terawasi, sementara mutasi baru berhenti sampai otorisasi dan kepemilikan dapat diverifikasi. Telemetri memiliki buffer terbatas yang dapat diamati dan dilanjutkan kembali dengan acknowledgement alih-alih hilang secara diam-diam.

Gunakan [prosedur handoff backend](./backend-handoff.md) untuk memeriksa kapabilitas, menyiapkan kandidat, mengalihkan pengontrol, dan memverifikasi rollback. Migrasi worker terkopel yang ada memerlukan satu restart terkendali; hanya worker yang sudah dimiliki oleh host eksekusi yang dapat bertahan melewati pembaruan daemon kontrol berikutnya. Runtime aplikasi yang bersifat immutable dan registrasi eksperimen harus tetap terpisah dari upgrade pengontrol.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — posisi daemon dalam gambaran besarnya
- [Orkestrator](./orchestrator.md) — komponen tujuan daemon menyerahkan aplikasi
- [Referensi layanan](./services-reference.md) — seluruh 19 layanan RPC
- [CLI](./cli.md) — setiap perintah yang berkomunikasi dengan daemon ini
