---
sidebar_position: 4
id: "id/omnitron/daemon"
slug: "/id/docs/omnitron/daemon"
title: "Proses Daemon"
description: "Supervisor yang berjalan jangka panjang — siklus hidup, state, dan antarmuka RPC-nya."
locale: "id"
canonicalId: "omnitron/daemon"
canonicalSha256: "ab14056d2b8b2099"
---

# Proses Daemon {#daemon}

Backend melayani CLI, Console, dan mesh. Dalam mode terkopel (coupled) bawaan, backend juga memiliki proses aplikasi. Eksekusi residen opsional (opt-in) menempatkan proses-proses tersebut di bawah pemilik terpisah sehingga backend dapat diganti tanpa memulai ulang aplikasi. Lihat [penggantian backend](./backend-handoff.md) untuk jendela pemeliharaan awal, lingkungan yang didukung, validasi artifak, dan pemulihan.

Siklus hidup di bawah ini menjelaskan mode terkopel. Dalam mode residen, penghentian backend tetap mempertahankan pemilik proses; shutdown eksplisit tetap menghentikan aplikasi.

Diverifikasi terhadap `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — kelas daemon utama
- `daemon.rpc-service.ts` — layanan yang menghadap Netron
- `daemon.module.ts` — penghubungan modul Titan
- `daemon-client.ts` — klien RPC bertipe (digunakan oleh CLI)
- `daemon-entry.ts` — titik masuk mandiri
- `daemon-scheduler.ts` — penjadwal tugas berkala
- `pid-manager.ts` — kunci file PID + pembersihan liveness
- `daemon-state-store.service.ts` — penyimpanan state SQLite transaksional
- `state-store.ts` — snapshot aplikasi dan intensi eksekusi
- `execution-owner.ts` — pemilik aplikasi independen
- `backend-supervisor.ts` — penjaga backend
- `backend-upgrade.ts` — serah terima backend tervalidasi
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

Sebuah master menyiapkan basis data control-plane miliknya sebelum Titan melakukan inisialisasi provider secara eager. CLI foreground, CLI detached, dan supervisi native berbagi jalur ini. `OMNITRON_DATABASE_URL` yang dikonfigurasi menggunakan basis data yang diberikan tanpa membuat kontainer PostgreSQL lokal. `--no-infra` melewati provisi Docker, tetapi tetap menginisialisasi skema master melalui runner migrasi Kysera bersama. Slave tetap mempertahankan siklus hidup SQLite-nya dan tidak terhubung ke PostgreSQL.

Selama serah terima backend, tahap ini hanya memverifikasi kompatibilitas skema; tahap ini tidak melakukan provisi atau migrasi. Kegagalan basis data atau migrasi akan menghentikan startup sebelum mengklaim pemilik residen atau mempublikasikan listener, sambil mempertahankan penyebab konkretnya di dalam diagnostik boot. Siapkan perubahan skema sebelum mengganti backend.

`omnitron up` meluncurkan daemon secara detached dan melepaskan referensi event-loop baik untuk child-process maupun IPC. CLI keluar setelah pemeriksaan kesiapannya selesai sementara daemon terus berjalan. Output stderr saat startup ditambahkan ke log boot yang dilaporkan oleh perintah tersebut, termasuk kegagalan sebelum RPC tersedia.

Nodes API mengekspos `getNodeDaemonStatus`, `getNodeDaemonHealth`, dan `getNodeDaemonMetrics` untuk setiap node yang terdaftar. Permintaan lokal menggunakan pembaca daemon langsung yang sama dengan CLI; permintaan jarak jauh menggunakan mesh terautentikasi. `reachable: false` menyertakan alasan kegagalan dan tanpa jawaban. Ini bukan merupakan vonis kesehatan, dan kegagalan jarak jauh tidak pernah jatuh kembali (fallback) ke data node lokal.

### Shutdown saat startup {#shutdown-during-startup}

Daemon mendaftarkan pembersihan sebelum Titan memasang handler sinyalnya. Jika `SIGTERM` atau `SIGINT` tiba saat startup, daemon berhenti memulai fase startup baru dan stack yang diaktifkan. Tugas shutdown pertama Titan menunggu operasi startup yang sedang berjalan serta spawn atau restart pemantau kesehatan yang sedang berlangsung sebelum pembersihan menutup sumber dayanya. Batas waktu shutdown Titan yang ada tetap berlaku: operasi yang tidak dapat diselesaikan dilaporkan sebagai kegagalan shutdown, bukan pembersihan yang berhasil.

Startup yang terinterupsi tidak mengumumkan `daemon.started` atau kesiapan backend pengganti. Diagnostik startup tetap berstatus error jika operasi yang sebenarnya gagal saat shutdown sedang tertunda. Aplikasi milik pemilik residen tetap berjalan ketika hanya backend-nya yang berhenti; `omnitron down` secara eksplisit tetap meminta shutdown aplikasi. Pemantauan event-loop dan handler sinyal reload dibersihkan bersama backend.

## Manajer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Memiliki file kunci daemon `~/.omnitron/daemon.pid`. Tanggung jawab:

- **Akuisisi** saat boot: tulis `process.pid` ke file dengan pembukaan eksklusif. Jika file sudah ada dan PID di dalamnya masih hidup, batalkan.
- **Verifikasi tanda tangan.** File ini membawa tanda tangan mulai proses (sidik jari PID + waktu mulai). PID usang dengan nilai numerik yang sama dengan proses baru yang didaur ulang akan terdeteksi dan diperlakukan sebagai mati.
- **Pembersihan liveness.** Pemeriksaan berkala memastikan pemilik kunci masih hidup; mengambil alih kembali jika pemegang kunci mengalami crash tanpa melepaskannya.
- **Pelepasan** saat `SIGTERM` / `SIGINT` / keluar normal.

Ketika `omnitron up` melaporkan "daemon already running", pemeriksaan inilah yang terpicu.

## Penyimpanan state — `state-store.ts` {#state-store--state-storets}

Menyimpan intensi daemon ke baris key/value **berbasis SQLite** (`DaemonStateStore`, key `state_kv` `orchestrator:persisted-state`) yang berada di lokasi yang sama dengan permukaan state daemon lainnya (kunci PID, registri proyek, registri node, indeks cadangan). Transaksi mode WAL SQLite menghilangkan risiko torn-write yang sebelumnya dicegah oleh resep JSON `fsync` + atomic-rename lama. Operasi tulis diserialisasikan melalui rantai promise internal sehingga pemanggilan `save()` berturut-turut tidak pernah saling tumpang tindih; pemanggil menggunakan API sinkron dan penulisan sebenarnya ditunggu di latar belakang.

Setiap entri aplikasi yang disimpan mencatat `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, dan `port`:

| Mode | Kapan | Tata letak |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | Aplikasi diluncurkan melalui peluncur klasik (single fork) | Satu PID + status per aplikasi |
| `bootstrap` | Aplikasi diluncurkan melalui supervisor PM (per-proses) | PID + status per proses, aplikasi induk melakukan agregasi |

**Migrasi lama.** Pada boot pertama kode berbasis SQLite, jika `~/.omnitron/state.json` lama ditemukan, file tersebut dibaca satu kali, dimigrasikan ke baris SQLite, lalu dihapus (unlinked). Setelah itu file JSON tidak akan pernah muncul lagi.

State disimpan pada setiap transisi status (mulai, berhenti, crash, restart). Crash pada daemon itu sendiri meninggalkan baris dalam keadaan konsisten — pada boot berikutnya, daemon melakukan rehidrasi dan meluncurkan ulang apa pun yang sebelumnya berjalan.

### Izin file dan kunci SQLite {#file-permissions-and-sqlite-locks}

State, sertifikat pemulihan, dan jurnal log menggunakan direktori khusus pemilik (`0700`) dan file (`0600`) pada sistem POSIX. Pemeriksaan izin pada basis data SQLite yang terbuka memeriksa metadata tanpa membuka atau menutup deskriptor lain. Menutup deskriptor apa pun untuk inode yang sama dapat membatalkan kunci SQLite milik proses, termasuk ketika deskriptor tersebut dibuka hanya untuk memperketat izin ([panduan penguncian SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jika izin yang ada perlu diperbaiki, Omnitron menjalankan operasi no-follow dengan pemeriksaan pemilik di dalam proses Node terpisah berumur pendek dan memverifikasi hasilnya. Basis data yang sudah bersifat privat tidak memerlukan subproses. Tautan simbolik (symbolic link) dan hard link tambahan ditolak. Perlindungan Windows yang setara bergantung pada ACL OS; mode POSIX tidak membentuk kontrol akses Windows.

Gunakan API cadangan online SQLite untuk basis data aktif. Jangan menyalin, mengganti, atau menghapus file WAL/SHM milik basis data aktif. Status pemulihan yang disimpan di memori bukanlah bukti yang cukup untuk aktivasi: transisi skema memerlukan sertifikat terbaru yang dapat dibaca secara persisten yang mengidentifikasi backend dan pemilik yang sedang berjalan. `pnpm --filter @omnitron-dev/omnitron test:private-storage` memeriksa eksklusi penulis lintas proses, pembaca berulang, visibilitas yang telah di-commit, dan izin file terhadap runtime yang dikompilasi; build CI menjalankannya sebelum menerima perubahan.

## Penjadwal daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Sekumpulan kecil tugas berkala yang didaftarkan ke `titan-scheduler` dan terikat pada siklus hidup daemon. `registerDaemonJobs()` menghubungkan:

| Tugas | Irama | Catatan |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (default 5 dtk) | Memeriksa state aplikasi, mencatat melalui `titan-metrics` |
| `log-rotation` | 60 dtk | `LogManager.checkRotation` |
| `session-cleanup` | 5 mnt | Hanya master (memerlukan layanan auth / PG) |
| `alert-evaluation` | `monitoring.healthCheck.interval` (default 15 dtk) | Hanya master (memerlukan PG) |
| `fleet-heartbeat` | `monitoring.healthCheck.interval` (default 15 dtk) | Hanya master (memerlukan PG) |

Tugas khusus master dilewati pada pengaturan node tunggal mandiri di mana layanan auth / alert / fleet tidak dihubungkan.

## Konfigurasi daemon {#daemon-configuration}

Konfigurasi daemon itu sendiri (bukan konfigurasi proyek / ekosistem) berada di dalam objek `DEFAULT_DAEMON_CONFIG` — sebagian besar operator tidak pernah menyentuhnya. Nilainya:

| Kolom | Bawaan |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath` | `~/.omnitron/daemon.sock` |
| `port` (TCP) | `9700` |
| `host` (TCP) | `127.0.0.1` |
| `httpPort` | `9800` |
| `pidFile` | `~/.omnitron/daemon.pid` |
| `stateFile` | `~/.omnitron/state.json` |
| `logDir` | `~/.omnitron/logs` |
| `role` | `master` |
| `cluster.enabled` | `false` |
| `cluster.discovery` | `postgres` |
| `cluster.clusterId` | `'default'` |
| `cluster.leaseTtlMs` | `15 000 ms` |
| `cluster.heartbeatInterval` | `2 000 ms` |
| `secrets.provider` | `file` (vault aktif di SQLite `daemon-state.db`) |
| `secrets.path` | `~/.omnitron/secrets.enc` (jalur impor lama) |
| `healthMonitor.intervalMs` | `60 000` (1/mnt) |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.startupTimeoutMs` | `120 000` |
| `healthMonitor.pingEnabled` | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays` | `90` (riwayat uptime) |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (24 jam per segmen batang) |

Timpa melalui flag CLI pada `omnitron up` atau melalui file konfigurasi daemon (tingkat lanjut — bukan bagian dari konfigurasi ekosistem proyek).

### Batas permintaan Console {#console-request-limits}

Daemon berbagi satu limiter Netron di seluruh HTTP dan WebSocket. Konfigurasikan `requestRateLimit` di pengaturan daemon. Nilai bawaannya adalah 3.000 permintaan per klien dan total 6.000 per jendela 60 detik. Beralih transport atau membuka tab lain mengonsumsi jatah yang sama. Pengaturan lama `httpRateLimit` mencakup kedua listener. Jika kedua pengaturan ada, `requestRateLimit` yang diprioritaskan.

Gateway Console menimpa `X-Forwarded-For` dan `X-Real-IP` pada HTTP dan WebSocket. Dengan bawaan `trustProxy: false`, klien di belakang proxy yang sama berbagi jatah alamat soketnya. Atur `trustProxy: true` hanya ketika akses ke listener upstream dibatasi pada proxy tepercaya tersebut. Soket Unix administratif lokal memiliki batas akses OS-nya sendiri. [Anggaran permintaan Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Permukaan RPC — layanan `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon mendaftarkan `@Service({ name: 'OmnitronDaemon' })` di
bus Netron. Diverifikasi dari
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon memeriksa peran-peran berikut untuk setiap permintaan.

| Peran        | Anggota                              | Metode                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Pembacaan control-plane | `viewer`, `operator`, `admin`, `service_role` terautentikasi | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operasi control-plane | `operator`, `admin`, `service_role` terautentikasi | `getEnv` (nilai yang disunting), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | Hanya `admin`                        | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | siapa pun dengan akses soket         | `ping` (allowAnonymous) |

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` memerlukan proses pool yang dideklarasikan secara eksplisit dan bilangan bulat aman positif.
Metode ini mengembalikan `ProcessInfoDto` yang ada; baca `processes` untuk `instances`
teramati milik pool yang dipilih dan `declaredInstances` yang tidak berubah. Pengubahan ukuran bertahan hingga
restart dan membiarkan penskalaan otomatis tetap aktif. Owner menegakkan batas
yang dikonfigurasi pada pool dan harus mengiklankan `processPoolResize@1`; owner versi lama
akan menolak sebelum melakukan mutasi. Kapabilitas opsional ini tidak menghalangi pembaruan
backend ketika owner tetap tidak berubah.

`restartAfterChange` adalah operasi pembaruan sumber otomatis yang digunakan oleh mode
watch SDK. Berikan nama aplikasi kanonis, generasi, dan revisi
deklarasi yang diamati di `getWatchStatus()`. Execution owner harus mengiklankan
`sourceRefresh@1`; ia menolak binding yang kedaluwarsa, pemantauan yang dinonaktifkan, dan aplikasi rilis
yang disematkan (pinned) sebelum memulai ulang. Responsnya adalah `SourceRefreshReceipt`
persis milik owner: `{ process, source }`. `process` mengonfirmasi generasi online baru;
`source` membawa generasi yang sama tersebut beserta `name`, `directory`, dan
`definitionRevision`-nya. Pembacaan inventaris di kemudian hari tidak boleh digunakan sebagai pengganti
tanda terima ini. Keberhasilan build saja tidak membuktikan bahwa suatu aplikasi
telah memuatnya. Pemeriksaan kesehatan aplikasi tetap terpisah dari tanda terima pembaruan.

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
| `inspectInstalledArtifacts({ names })`                          | Bukti artefak terinstal per aplikasi |
| `getDependencyGraph({ name })`                                  | Objek graf                       |
| `inspectSourceWatch({ name })` | Observasi sumber aplikasi saat ini dan tanda terima owner terakhir |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeksi owner dan lingkungan {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` mengembalikan
stempel build bersih dari owner yang diamati. Node memeriksa lease pengontrol
aktifnya. Untuk owner lama, node memverifikasi proses yang disupervisi dan runtime tersegel
sebelum memeriksa lease lagi. Polling status normal tidak melakukan pemindaian disk.
Lihat [admisi rilis aplikasi](./releases.md#build-and-inspect).

`getEnv({ name })` mengembalikan nilai lingkungan yang disunting. `revealEnv({ name })`
memerlukan administrator dan merilis nilai asli hanya setelah basis data audit
mengonfirmasi penulisan. Node tanpa penyimpanan audit tetap dapat mengembalikan nilai yang disunting.

#### Kontrol watch (`operator`) {#watch-control-operator}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Menahan observasi untuk satu aplikasi dan mengembalikan tanda terimanya |
| `resumeSourceWatch` | Memulihkan registrasi yang diidentifikasi oleh tanda terima tersebut |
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

#### Infrastruktur RPC (`admin`) {#rpc-plumbing-admin}

| Metode                                                          | Nilai kembali                    |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (apa pun yang dikembalikan oleh metode yang dipanggil) |

`exec` adalah jalur yang dilalui `omnitron exec api users findById u_42`.
Metode ini **dibatasi untuk admin** — memanggil metode sembarang pada
aplikasi yang dikelola merupakan operasi istimewa.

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

Bypass autentikasi pada soket Unix bersifat **disengaja**: mode berkas `0o600`
berarti hanya UID daemon yang dapat membukanya. Jika OS memercayai Anda untuk
menulis ke soket tersebut, daemon memercayai permintaannya. TCP dan HTTP
selalu memerlukan JWT.

## Klien daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operator mengekspos klien lokal bertipe melalui
`@omnitron-dev/omnitron/operations`. Klien ini terhubung ke soket Unix milik owner
daemon dan memiliki otoritas yang sama dengan CLI lokal. Simpan di host
operator, bukan di kode browser.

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

Klien lokal dan klien TCP fleet berbagi penanganan siklus hidup koneksi. Panggilan
konkuren berbagi satu upaya koneksi; handle layanan yang dipertahankan terhubung ulang setelah
penggantian backend. Koneksi, keterjangkauan, dan penghentian memiliki batas yang
terpisah. Balasan yang hilang saat dalam proses menolak panggilan tanpa memutar ulangnya. Lihat
[klien RPC berumur panjang](./backend-handoff.md#long-lived-rpc-clients) sebelum
meningkatkan aplikasi yang mempertahankan klien di seluruh penggantian backend.

## Auto-restart dan backoff {#auto-restart-and-backoff}

Aplikasi mewarisi pengaturan `supervision` ekosistem. Timpa pengaturan tersebut untuk
satu aplikasi dengan `apps[].restartPolicy`. Secara default, hingga lima restart otomatis
dapat dimulai dalam jendela bergulir 60 detik. Percobaan ulang pertama menunggu 1 dtk. Percobaan
ulang berikutnya dalam jendela yang sama menggunakan exponential backoff hingga 30 dtk.
Atur `maxRestarts: 0` atau `enabled: false` pada kebijakan restart aplikasi untuk
menonaktifkan percobaan ulang otomatis.

Jika skrip klasik menghabiskan jatah percobaan ulangnya dan gagal lagi, owner menandainya
`crashed`, memancarkan `app:escalated`, dan menunggu sepuluh menit sebelum mencoba lagi
dengan anggaran baru. Untuk child yang disupervisi Titan, anggaran yang habis
mengakhiri pemulihan otomatis child tersebut. Kegagalan child yang kritis akan dieskalasikan
ke supervisornya.

Gunakan `omnitron stop <app>` selama backoff atau jeda pendinginan untuk membatalkan peluncuran
yang tertunda. Aplikasi tetap berhenti hingga permintaan mulai baru diajukan. Saat siap, jalankan
`omnitron start <app>`. Untuk stack yang dihentikan, gunakan
`omnitron stack start <project> <stack>` untuk memulihkan aplikasi-aplikasinya bersama-sama.

## Skenario kegagalan {#failure-scenarios}

| Skenario                                  | Yang dilakukan daemon                                             |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Aplikasi klasik keluar saat penghentian yang diminta | Menandai aplikasi sebagai berhenti                      |
| Aplikasi klasik keluar secara tidak terduga | Mencatat keluarnya proses dan menerapkan kebijakan restart yang dikonfigurasi |
| Proses child macet (tidak ada heartbeat)  | Pemeriksaan kesehatan gagal; restart setelah masa tenggang        |
| Daemon sendiri mengalami crash            | systemd / launchd memunculkan ulang; status SQLite persisten dihidrasi ulang |
| PID lock-file masih hidup tetapi daemon macet | `omnitron kill` menghapus paksa kunci                         |
| Dua `omnitron up` berpacu (race)          | Yang kedua kalah dalam kunci PID; keluar dengan galat             |
| Kegagalan penyimpanan saat menyimpan status | Mencatat pada level error; status dalam memori berlanjut; flush berikutnya mencoba ulang |
| Disk penuh                                | Persistensi status + log gagal secara eksplisit                   |
| Cluster terpecah (`cluster.enabled`)      | Kedua sisi dapat memilih pemimpin; `step-down` manual menyelesaikan |

## Runbook operasional {#operating-runbook}

| Tujuan                                  | Perintah                                         |
| --------------------------------------- | ------------------------------------------------ |
| Apakah daemon aktif?                    | `omnitron ping`                                  |
| Apa yang sedang berjalan saat ini?      | `omnitron status` / `omnitron --json status`     |
| Paksa henti                             | `omnitron down` (halus) atau `omnitron kill` (paksa) |
| Terapkan kebijakan startup daemon yang diubah | Siapkan dan tinjau [penggantian backend](./backend-handoff.md), atau jadwalkan restart |
| Lihat pemegang lock                     | `cat ~/.omnitron/daemon.pid`                     |
| Periksa status penggantian/pemulihan    | `omnitron backend status`                        |

Jangan hapus `daemon-state.db` untuk mereset proses: file ini menyimpan registrasi
proyek dan node, brankas rahasia terenkripsi (`state_kv`), intensi eksekusi, serta
indeks cadangan (file `secrets.enc` lama mana pun akan diimpor ke `daemon-state.db`
dan dihapus saat pemuatan pertama). Pulihkan penyimpanan ini hanya dari cadangan
terverifikasi dengan rencana kehilangan data dan rollback yang telah ditinjau. Gunakan
perintah siklus hidup aplikasi dan stack normal untuk perubahan proses.

## Anti-pola {#anti-patterns}

- **Mengedit DB status daemon secara manual.** Status yang dipersistenkan tersimpan
  di dalam DB SQLite (`~/.omnitron/data/daemon-state.db`), bukan file JSON yang dapat
  diedit langsung. Skemanya dapat berubah; jika Anda mengubahnya secara langsung, Anda
  berisiko merusak restart berikutnya. Sebaiknya gunakan CLI untuk mengarahkan perubahan
  status.
- **Menjalankan dua daemon pada direktori `~/.omnitron/` yang sama.** Keduanya akan
  memperebutkan lock. Beberapa daemon memerlukan direktori home yang berbeda.
- **Mengekspos port TCP tanpa rahasia JWT.** Siapa pun yang dapat menjangkau port tersebut
  setidaknya dapat melakukan inspeksi, dan mengoperasikan / mengadministrasikan dengan
  peran default. Konfigurasikan autentikasi sebelum membuka port `9700`.
- **Menganggap `kill` sebagai hal rutin.** Penghentian paksa melewati proses shutdown
  yang halus — log yang tertunda bisa hilang, dan child process dapat dialihkan
  induknya ke init. Gunakan `down` terlebih dahulu.
- **Menghapus file lock saat daemon sedang berjalan.** Menyebabkan status tidak
  konsisten di mana dua daemon dapat berjalan bersamaan setelahnya.

## Memperbarui runtime sumber {#updating-a-source-runtime}

Dalam mode terkopel, daemon mengawasi proses aplikasi secara langsung. Menggantinya
memerlukan jendela pemeliharaan yang terkontrol. Pemilik residen dapat mempertahankan
aplikasi yang berjalan selama pembaruan backend. Periksa mode eksekusi yang dilaporkan
sebelum memilih [prosedur serah terima](./backend-handoff.md).

1. Catat build yang aktif, stack yang diaktifkan, status aplikasi, dan ID proses node
   jarak jauh. Simpan konfigurasi daemon, database akun, registri proyek, dependensi
   runtime, dan build yang diperlukan untuk rollback. Pertahankan volume data persisten
   serta registrasi eksperimen yang sudah ada.
2. Bangun dan validasi revisi target secara terpisah. Gunakan versi `packageManager`
   yang persis sesuai dengan repositori dan uji dependensi native menggunakan eksekutabel
   Node yang dipakai oleh layanan terpasang. Simpan package manager di path permanen
   yang tersedia bagi layanan tersebut.
3. Hentikan muatan supervisor OS sebelum mengganti checkout yang dipantau. Tunggu hingga
   proses aplikasi yang dimiliki berhenti. Lakukan fast-forward pada salinan kerja yang
   bersih dan instal dari lockfile yang terverifikasi; pertahankan branch lain dan
   konfigurasi lokal.
4. Instal adaptor setiap aplikasi sumber dan Titan dari lockfile yang dibekukan. Keduanya
   harus me-resolve satu paket fisik Titan yang sama. Daemon dapat menggunakan SDK-nya
   sendiri. Periksa kapabilitas pemilik yang aktif saat melakukan upgrade instalasi yang
   lebih lama. Deployment yang telah dipublikasikan menggunakan artefak framework yang
   dipin.
5. Bangun daemon dan Console dari revisi yang sama, lalu pulihkan pengawasan OS.
   Periksa setiap stack yang diaktifkan beserta child process-nya terhadap baseline yang
   disimpan. Daemon yang merespons bukan berarti aplikasinya sudah selesai berjalan.
6. Muat ulang Console dan verifikasi [kontrol akses](./access.md),
   [identitas host dan sesi SSH](./terminal.md), kesehatan aplikasi, serta catatan audit.
   Pastikan proses node jarak jauh tetap tidak berubah untuk upgrade lokal.

Pertahankan manifes eksperimen yang bersifat immutable tetap utuh ketika pohon paket
yang tercatat tidak tersedia. Pulihkan lingkungan asli atau buat eksperimen yang terdaftar
secara terpisah; mengubah hash lama akan membatalkan reproduktibilitasnya.


### Serah terima eksekusi: batas arsitektur {#execution-handoff-architecture-boundary}

Dalam mode terkopel, daemon kontrol memiliki supervisor Titan PM, kanal IPC fork,
worker thread, dan perutean aplikasi. Worker fork berhenti saat koneksi induk terputus;
watchdog kematian induk dan janitor cold-start menegakkan kepemilikan tersebut. Sekadar
menonaktifkan `stopAll` atau menggunakan kembali PID hanya akan menghilangkan worker dalam
proses atau menciptakan proses yang tidak terkelola.

Dalam mode residen, pemilik eksekusi yang diawasi secara terpisah menggunakan Titan PM untuk
mengelola proses aplikasi, thread, kebijakan restart, penangkapan log, metrik, dan registri
child di seluruh penggantian backend. Omnitron tetap memegang orkestrasi proyek dan RBAC,
berkomunikasi melalui Netron RPC lokal yang terautentikasi. Soket privat dan identitas host
persisten harus diverifikasi sebelum pengontrol dapat terhubung; keberadaan PID saja bukanlah
bukti identitas.

Transfer kepemilikan memerlukan epoch fencing yang monotonik dan satu penulis aktif.
Siapkan pengontrol baru, rekonsiliasikan konfigurasi yang diinginkan dengan registri aktual
host, lalu pindahkan lease penulis secara atomik. Perintah membawa epoch dan identitas
operasi; host menolak penulis lama dan melakukan deduplikasi terhadap percobaan ulang.
Gangguan pada pengontrol membiarkan pekerjaan yang ada tetap terawasi, sementara mutasi baru
berhenti hingga otorisasi dan kepemilikan dapat diverifikasi. Telemetri memiliki buffer
terbatas yang dapat diamati dan dilanjutkan kembali dengan konfirmasi, alih-alih hilang
secara diam-diam.

Gunakan [prosedur serah terima backend](./backend-handoff.md) untuk memeriksa kapabilitas,
menyiapkan kandidat, menukar pengontrol, dan memverifikasi rollback. Migrasi worker terkopel
yang sudah ada memerlukan satu restart terkontrol; hanya worker yang sudah dimiliki oleh
host eksekusi yang dapat bertahan melewati pembaruan daemon kontrol berikutnya. Runtime
aplikasi yang bersifat immutable dan registrasi eksperimen harus tetap terpisah dari
upgrade pengontrol.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — di mana posisi daemon dalam
  gambaran besar
- [Orkestrator](./orchestrator.md) — ke mana daemon menyerahkan aplikasi
- [Referensi layanan](./services-reference.md) — seluruh 35 layanan RPC daemon (36 termasuk `Health` yang diimpor, ditambah `OmnitronPreservedDataOwner` lokal host)
- [CLI](./cli.md) — setiap perintah yang berkomunikasi dengan daemon ini
