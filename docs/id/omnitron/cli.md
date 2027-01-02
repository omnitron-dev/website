---
sidebar_position: 3
id: "id/omnitron/cli"
slug: "/id/docs/omnitron/cli"
title: "Referensi CLI"
description: "Cari perintah berdasarkan tugas, periksa apa yang diotorisasi oleh tinjauan, dan temukan panduan operator yang sesuai."
locale: "id"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Referensi CLI {#cli-reference}

`omnitron <command>` adalah biner tunggal. Perintah manajemen menggunakan Netron RPC melalui `~/.omnitron/daemon.sock`. Perintah build lokal, konfigurasi, dan migrasi dijalankan di dalam proses CLI; migrasi aplikasi dapat berjalan tanpa daemon yang sedang berjalan.

Gunakan `omnitron <group> <command> --help` untuk memeriksa opsi pada instalasi Anda. Halaman ini mengikuti [revisi sumber di indeks API](../reference/api-index.mdx). Beberapa perintah memerlukan controller yang lebih baru dibandingkan yang terdapat pada paket yang dipublikasikan.

## Memeriksa node yang berjalan {#check-a-running-node}

Mulailah dengan pemeriksaan baca-saja. Ganti `edge` dengan nama dari daftar.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Yang ingin Anda ketahui | Tempat melihatnya |
| --- | --- |
| Kode mana yang mengirimkan permintaan? | Versi CLI berasal dari mesin yang menjalankan perintah, meskipun untuk permintaan jarak jauh. |
| Apakah seluruh node diperbarui? | Bandingkan paket dan commit Git pada setiap baris backend, owner, dan guardian. Handoff backend dapat meninggalkan peran lain pada build sebelumnya. |
| Apakah observasi masih segar? | Periksa **Owner RPC**, usia observasi, dan epoch owner sebelum menafsirkan status proses. |
| Mengapa aplikasi yang berjalan tidak memiliki PID? | Sebuah grup dapat memiliki beberapa proses. Perlebar terminal Anda dan baca baris proses yang menjorok ke dalam untuk melihat nama, status, dan PID-nya. Tanda hubung berarti tidak ada PID yang diberikan untuk baris tersebut. |
| Apakah aplikasi siap melayani permintaan? | Gunakan `omnitron stack status <project> <stack>` untuk konfirmasi kesehatan dan rilis. Proses yang online mungkin masih menunggu dependensi. |

Peer yang lebih lama mungkin tidak menyertakan versi atau proses anak. Perlakukan `not reported` sebagai bukti yang tidak tersedia. Untuk otomatisasi, minta `omnitron --json remote status edge` dan periksa peran serta generasi aplikasi yang dikembalikan.

## Memeriksa satu stack {#inspect-one-stack}

Pilih pertanyaan dan masukkan nama dari `omnitron stack list`. Pembuat perintah ini hanya memformat perintah baca-saja. Nama tetap berada di browser Anda. Jalankan sendiri perintah yang dihasilkan terhadap controller yang dituju.

<StackInspection hydrate="visible" locale="id" />

Sebagai contoh, mulailah dengan snapshot, lalu tunggu dua observasi sehat untuk proses yang sama. Ubah `reports` dan `dev` ke proyek dan stack Anda.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Mengapa menunggu dua kali?** Penggantinya dapat mulai online di antara observasi. CLI memeriksa generasi, PID, dan jumlah restart setiap proses, bersama dengan bukti rilis, peluncuran, dan infrastruktur. Perubahan identitas memulai pasangan observasi baru. Timeout membiarkan stack tetap tidak tersentuh.

Jika ada prasyarat yang hilang, [periksa perubahan yang direncanakan](#stack-management) sebelum memutuskan untuk memulai. Untuk transfer jarak jauh, bandingkan operasi dengan [catatan deployment](#trace-a-deployment). Anda juga dapat [memeriksa cakupan yang sama di Console](./console.md#workspace-and-stack-scope).

## Opsi global {#global-options}

| Opsi / Env | Efek |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | JSON yang dapat dibaca mesin; menonaktifkan spinner dan styling |
| `--version` | Mencetak versi CLI |
| `--help` | Bantuan per perintah |

Perintah yang mendukung `--json` mengembalikan satu hasil `{ "ok": true, "data": ... }` pada stdout; error menggunakan `{ "ok": false, "error": ... }` pada stderr. Output mesin adalah kontrak aksi yang eksplisit. Perintah yang tidak mendukung akan menolak flag tersebut **sebelum memuat atau menjalankan aksinya**, dengan exit `2`, kode `JSON_OUTPUT_UNSUPPORTED`, dan `outcome: "not-started"`; perintah tersebut tidak menjalankan operasi lalu mengeluhkan output-nya. Hal ini juga berlaku untuk `OMNITRON_OUTPUT=json`, perintah bersarang, dan alias.

Perintah JSON yang dideklarasikan tetapi kembali tanpa hasil akan melaporkan `JSON_OUTPUT_CONTRACT_VIOLATION` dan `outcome: "unknown"`. Operasinya mungkin telah selesai: periksa status sebelum mencoba lagi. Perintah terbatas memvalidasi output-nya dan mengosongkan stdout serta stderr sebelum keluar, sehingga ekspor log yang besar tetap utuh saat di-pipe ke proses lain. Periksa hasil JSON dan status keluarnya.

## Indeks perintah {#command-index}

| Grup | Perintah |
| ----- | -------- |
| **Siklus hidup daemon** | `up`, `down`, `ping`, `kill` |
| **Instalasi dan penggantian backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Pembaruan runtime lokal** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisi OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build & rilis controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisi rilis** | `stack check-release <project> <stack> <id>` |
| **SDK Pengembangan** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyek** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologi** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Siklus hidup & watch aplikasi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informasi & sistem** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Pemantauan** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Penskalaan** | `scale` |
| **Diagnostik & penyimpanan** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Skema basis data** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Jarak jauh** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Armada** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [pengiriman sistem Linux](./cluster.md#linux-system-delivery), [staging gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Rahasia** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Cadangan** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Akses & file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Basis pengetahuan** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Ruang kerja topologi {#topology-workspace}

`omnitron topology refresh <project> [stack]` secara eksplisit menangkap deklarasi dependensi bootstrap di SQLite privat tanpa memulai aplikasi. Perintah ini memerlukan hak admin, menggunakan proses pembaca terpisah yang dibatasi, dan mengembalikan kegagalan per aplikasi sambil mempertahankan metadata yang terakhir berhasil. Pembacaan graf tetap tersedia untuk viewer. Lakukan refresh setelah build ulang aplikasi atau dependensi; periksa waktu sumber/penangkapan dan peringatan cakupan dengan `project topology` atau `topology show`.

Gunakan `omnitron topology refresh <project> <stack> --release <id>` untuk membaca deklarasi kandidat yang disiapkan untuk stack lokal yang dimiliki secara independen. Administrator dapat menangkapnya selagi rilis sebelumnya masih berjalan. Lihat [persiapan rilis lokal](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` membandingkan kebijakan `capacity` yang dideklarasikan stack terhadap replika yang dikonfigurasi, siap, dan direncanakan serta secara opsional menahapkan penambahan yang memenuhi syarat ke dalam draf topologi.

`omnitron topology show <project> <stack>` membaca penempatan yang dikonfigurasi, diinginkan, dan diamati. `export` menulis JSON portabel; `draft <project> <stack> <file>` menyimpan draf yang dilindungi revisi; `plan` memvalidasinya; `apply <project> <stack> <plan-id>` menerima target tersebut. Penerimaan tidak mengubah konfigurasi yang dapat dieksekusi atau menjalankan migrasi. Lihat [tinjauan topologi, izin, dan batasan](./topology.md).

## Migrasi basis data {#database-migrations}

`omnitron migrate [status|verify|up|down]` menggunakan `omnitron.migrations.ts` secara default. `--config` memilih konfigurasi; `--daemon` secara eksplisit memilih basis data daemon. `up --dry-run` menampilkan pratinjau, `up --to NAME` memilih awalan, dan `down --steps N` mengembalikan akhiran. `verify` keluar dengan kode 2 saat integritas tidak diketahui atau tidak cocok. `up` dan `down` langsung memerlukan instalasi standalone. Untuk perubahan skema controller terklaster, gunakan alur kerja skema backend yang ditinjau. Lihat [konfigurasi migrasi dan pemulihan](./migrations.md).

## Penggantian backend {#backend-replacement}

`backend status --json` melaporkan apakah daemon yang sedang berjalan mendukung eksekusi residen. `backend upgrade <sealed-dist> [--from-check <file>] --check` memvalidasi kandidat dan artefak rollback. Tanpa `--check`, perintah ini hanya menggantikan backend mode residen. `backend abort <checkpoint>` membatalkan persiapan sebelum penghentian; `backend recover <checkpoint>` menolak untuk mendahului backend aktif yang tidak terkait; perintah ini dapat merekonsiliasi penerus yang terverifikasi ketika publikasi pemilihan startup terganggu.
Teruskan `--check` (`omnitron --json backend recover <checkpoint> --check`) untuk inspeksi baca-saja terhadap aktivasi yang terganggu saat API backend publik tidak tersedia; `--check` tidak pernah memberikan kendali, menulis tanda terima (receipt), atau memulai backend.
Menjalankan pemulihan yang telah ditinjau (`--review <sha256>`) memerlukan mode eksplisit: `--certified-source` (tanpa checkpoint; untuk instalasi pengguna macOS terkelola yang sumber siap pakai yang dipulihkannya menerbitkan sertifikat siap dan kemudian keluar di bawah status penahanan `unconfirmed`), `--current-state` (tanpa checkpoint), atau `--certified-candidate` (yang memerlukan argumen posisional `<checkpoint>` sekaligus `--check` atau `--review <sha256>`). Meneruskan `--review` dengan argumen posisional `<checkpoint>` saja tanpa `--certified-candidate` akan ditolak agar inspeksi tidak secara tidak sengaja menjalankan pemulihan.

`omnitron backend install <sealed-runtime>` menyalin rilis terverifikasi ke penyimpanan permanen tanpa aktivasi (mengeluarkan `receiverRetentionProtocol: 1` untuk instalasi penerima administratif dan JSON `RuntimeCopyRefused` dengan `kind: 'runtime-copy-refused'` ketika pemeriksaan cadangan pra-penyalinan menolak sebelum menyalin). `omnitron backend installation [--recovery] --json` melaporkan pemilihan startup, aktivasi yang belum selesai, dan (dengan `--recovery`) catatan pemulihannya. `omnitron backend select <sha256>` memilih rilis terinstal hanya saat backend dan execution owner dihentikan. Instalasi yang sedang berjalan menggunakan `backend upgrade`; perintah ini melakukan commit pemilihan setelah kesiapan tercapai dan mempertahankan rollback. Launcher stabilnya adalah `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher mengikuti CLI yang dipilih sambil tetap mempertahankan bootstrap manajemen terpisah untuk pemulihan. Jika pembaruan sebelumnya meninggalkan launcher pada rilis yang lebih lama, jalankan `omnitron backend launcher --json` dengan CLI saat ini. Ini memverifikasi runtime terinstal yang dipilih dan menyegarkan launcher secara atomik di bawah kunci instalasi. Perintah ini tidak memilih backend yang berbeda atau memulai ulang layanan maupun aplikasi, dan menolak aktivasi yang belum selesai. Pemanggilan bantuan dan versi rutin membaca pemilihan privat tanpa mengulang admisi artefak backend secara penuh; proses start dan transisi backend tetap memverifikasi runtime tersegel secara lengkap.

Sebelum menjadwalkan restart owner, instal kandidat, lalu jalankan CLI-nya terhadap instans tersebut.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Hasilnya mengidentifikasi rilis saat ini dan rilis yang diusulkan serta cakupan migrasinya; meneruskan `--check-return <selected-sha256>` (tidak kompatibel dengan `--schema-plan`) memverifikasi runtime deployment dan runtime pengembalian, migrasi dua arah, serta pratinjau infrastruktur cold-start langsung dalam satu inspeksi baca-saja (`returnCheck`). JSON-nya juga melaporkan `directPairRestartProtocol: 1` ketika penggantian cold A→C langsung didukung serta `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola oleh controller user-service yang memerlukan pengiriman ulang atau pemeriksaan receipt baru sebelum peralihan owner. Anda dapat menjalankan pemeriksaan ini saat aplikasi sedang online. Pemilihan mengulangi pemeriksaan di bawah kunci instalasi setelah backend dan owner berhenti. Worker yang diawasi secara independen dengan koordinasi klaster dinonaktifkan membandingkan registri migrasi SQLite lengkapnya di kedua rilis. Controller, worker terdaftar, dan instalasi tanpa peran terkelola yang terbukti membandingkan kedua registri. Perubahan migrasi worker memerlukan transisi data terpisah. Keberhasilan pemeriksaan cold-selection tidak membuktikan kompatibilitas owner langsung. Gunakan `backend upgrade --check` untuk keputusan tersebut.

Peninjauan warm backend memerlukan `backendHandoffReviewProtocol: 1` pada controller dan guardian. `backend upgrade <sealed-dist> --check --json` melaporkan controller yang ditinjau, digest konfigurasi, dan percobaan cadangan (backup) yang tepat. Penerapan hanya dapat membatalkan percobaan yang dimiliki tersebut melalui revisi jurnalnya. Kandidat tetap memvalidasi checkpoint yang dibekukan sebelum penghentian; peninjauan tidak menerbitkan sertifikat pemulihan. Hasil yang tidak diketahui dan percobaan cadangan baru memblokir transisi. Upgrade mandiri mengambil admisi baru dalam perintah tersebut; `--check` terpisah adalah inspeksi, bukan persetujuan persisten. Rencana fleet dan local-sync mempertahankan otoritas yang telah ditinjau di seluruh pemanggilan.

Untuk layanan independen yang didukung, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` mencatat rencana transisi privat. `omnitron backend guardian apply <plan> [--check]` memvalidasi atau menerapkan/melanjutkannya sambil mempertahankan execution owner dan proses aplikasi. Rilis backend yang ada dipulihkan di bawah guardian yang telah diperbarui.

`omnitron backend schema prepare <sealed-runtime>` membaca basis data master dan menyimpan rencana untuk penambahan yang kompatibel dan telah ditinjau secara eksplisit. `omnitron backend schema apply <plan>` menerapkan atau melanjutkannya di bawah kunci migrasi bersama. Setelah rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` mengikat ekspansi yang sudah diterapkan yang sama ke kandidat yang dikoreksi, memeriksa runtime asli dan riwayat basis data secara persis. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` memerlukan rencana yang sudah diterapkan tersebut secara persis untuk upgrade atau rollback di antara kedua rilis tersegelnya. Bridge lama, definisi yang berubah, basis data asing, dan transisi skema node lokal ditolak.

**Mulai Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` menerima cold selection setelah ekspansi master yang sudah diterapkan. Perintah ini memeriksa receipt privat yang diterbitkan, rilis tersegel asli, basis data aktual, dan riwayat migrasi lengkap. Kandidat yang lebih baru harus memiliki pohon migrasi master dan node yang persis sama dengan target rencana tersebut. Perintah ini hanya menginspeksi basis data; perintah ini tidak menerapkan migrasi maupun menyetujui ekspansi baru. Pemilihan aktual tetap memerlukan backend dan owner yang telah berhenti. `--check` juga melakukan peninjauan infrastruktur biasa dan dapat menolak selama operasi lain belum terselesaikan.

Gunakan CLI kandidat untuk `backend upgrade --check`. Perintah ini memeriksa kontrak siklus hidup yang dideklarasikan oleh owner sebelum melakukan pengurasan (draining) atau pendelegasian; owner yang tidak kompatibel memerlukan transisi owner yang terencana. `backend status --json` menyertakan `execution.ownerCapabilities` ketika backend melaporkannya.

### Pemulihan setelah execution-owner mengalami crash {#recover-after-an-execution-owner-crash}

Penghentian owner yang tidak bersih dapat meninggalkan proses aplikasi tetap berjalan. Owner baru tidak dapat mengadopsi handle proses aslinya, dan startup biasa menolak receipt tidak bersih pada boot yang sama. Simpan bukti crash dan siapkan pengurasan serta rollback khusus node sebelum menghentikan aplikasi yang masih bertahan.

Di macOS dengan launchd, atau Linux dengan layanan sistem systemd, `omnitron backend owner-reconcile prepare <worker-pids>` menyegel rencana pemulihan privat. Berikan setiap PID aplikasi, worker, dan proses turunan pra-crash yang tercatat sebagai daftar yang dipisahkan koma, termasuk proses non-Node. Rencana ini mengikat masa hidup proses, boot host, layanan yang dikonfigurasi, jurnal controller, dan receipt owner yang tidak bersih. Linux juga mencatat cgroup yang dikonfigurasi; macOS mencatat domain launchd, sesi boot asli, proses turunan yang teramati, dan grup prosesnya yang dipertahankan. Perintah ini hanya menulis catatan rencana/segel privat; perintah ini tidak membuka SQLite, menghentikan layanan, atau mengirim sinyal ke aplikasi. Rencana yang berubah atau rencana lama yang tidak tersegel memerlukan persiapan ulang.

Setelah pengurasan yang disetujui secara terpisah, `omnitron backend owner-reconcile acknowledge <absolute-plan>` mewajibkan identitas owner lama sudah mati, kedua layanan yang dikonfigurasi berhenti, grup kepemilikan yang teramati kosong, setiap masa hidup proses yang tercatat hilang, dan soket eksekusi tidak ada lagi di kernel. Pengamatan yang tidak diketahui atau tidak lengkap, perubahan konfigurasi, jurnal, sesi boot, atau rencana akan menolak pemulihan. Hanya soket owner usang yang terbukti yang boleh dihapus. Receipt tidak bersih asli diarsipkan; receipt tersebut tidak pernah diubah untuk mengklaim shutdown yang bersih.

Di macOS, pembuktian ini mencakup identitas yang diberikan, proses turunan yang teramati, dan grup proses yang dipertahankan. Pengguna launchd biasa tidak memiliki isolasi yang setara dengan cgroup: proses yang sudah terlepas (detached) dan berganti induk (reparented) yang tidak pernah tercatat dalam kohort tersebut tidak dapat ditemukan secara andal. Sertakan proses turunan yang tercatat secara independen dan audit pengurasannya; jangan anggap pencarian nama proses yang kosong sebagai bukti. Pengamatan asli `ps`, `launchctl`, `sysctl`, dan `lsof` semuanya harus berhasil.

Pembatas boot macOS menggunakan `kern.bootsessionuuid`, yang digunakan bersama dengan inspeksi masa hidup proses. Teks `kern.boottime` historis dapat bergeser sementara kernel yang sama tetap berjalan; stempel waktu yang berubah tidak pernah membuktikan terjadinya reboot. Receipt lama yang kotor memerlukan rekonsiliasi eksplisit meskipun teksnya berbeda. Rencana baru mengikat UUID saat ini sambil tetap mempertahankan receipt asli lengkap beserta hash-nya. Rencana lama yang didasarkan pada teks waktu boot harus disiapkan kembali. Receipt lama yang benar-benar bersih tetap memenuhi syarat untuk startup normal. Identitas log-writer yang lama atau cacat format tetap berstatus belum terkonfirmasi selama PID-nya masih hidup; diagnostik menjelaskan ketidakpastian tersebut dan pemulihan hanya dilanjutkan setelah kematian proses asli dipastikan.

Owner pengganti yang kompatibel mengonsumsi pengakuan (acknowledgment) tersebut satu kali di bawah kunci kernel sebelum memulai aplikasi. Linux menggunakan `flock`; macOS menggunakan `lockf` aslinya. Node mempertahankan deskriptor berkas yang terkunci setelah helper keluar; kematian proses melepaskannya tanpa menghapus berkas kunci atau mempercayai PID yang usang. Catatan konsumsi yang persisten juga mencegah pemutaran ulang (replay) ketika publikasi pengakuan akhir gagal. Catatan privat ini melindungi dari kondisi balapan (race) yang tidak disengaja dan pemulihan yang terganggu; catatan ini bukan atestasi terhadap proses lain dengan UID sistem berkas yang sama.

Startup yang gagal memerlukan rencana baru dan bukti asli baru. Runtime yang lebih lama tanpa kontrak pemulihan ini hanya dapat dipulihkan setelah pengganti menyelesaikan shutdown yang benar-benar bersih. Jangan menjanjikan rollback biner lama tanpa syarat setelah crash owner lainnya. Adopsi otomatis proses yatim (orphan) tidak diimplementasikan.

Lihat [persyaratan, transisi pertama, dan pemulihan](./backend-handoff.md).

## Pembaruan runtime lokal {#local-runtime-updates}

`omnitron runtime` menangani verifikasi artefak native. `omnitron runtime update`
menangani transisi yang ditinjau untuk supervisi lokal, Console, dan stack yang tercatat.

| Perintah | Hasil |
| --- | --- |
| `omnitron runtime verify <directory>` | Memverifikasi file tersegel, tautan, bit eksekusi, dan kompatibilitas host tanpa mengeksekusi kandidat |
| `omnitron runtime update prepare <runtime>` | Menginstal kandidat terverifikasi dan mencatat instalasi saat ini, pilihan stack, infrastruktur, serta rencana pemulihan |
| `omnitron runtime update apply <digest>` | Memeriksa ulang dan menerapkan rencana SHA-256 yang persis tersebut satu kali |
| `omnitron runtime update status [digest]` | Membaca tanda terima tahan lama secara luring. Menyertakan digest juga memeriksa kandidat yang terinstal. |
| `omnitron runtime update reconcile <digest>` | Menerima kandidat yang sepenuhnya teramati sedang melayani tanpa menghentikan, memulai, atau memutar ulang operasi |
| `omnitron runtime update recover <digest>` | Melepaskan admisi yang terinterupsi sebelum shutdown, atau memulihkan dan memeriksa instalasi sebelumnya setelah transisi proses |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mempratinjau atau melanjutkan aplikasi yang ditunda setelah pembaruan runtime terhadap digest rencana yang tercatat |
| `omnitron runtime update reserve <directory>` | Mengalokasikan terlebih dahulu kontainer Console kandidat tanpa menghentikan layanan yang berjalan |
| `omnitron runtime update discard <directory>` | Melepaskan reservasi kontainer Console yang tidak terpakai yang dicatat oleh instans ini |

Atur `OMNITRON_UPDATE_PROGRESS=1` untuk memancarkan event progres berbatas baris baru pada
stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan yang tidak berubah
dalam checkout Omnitron yang bersih, `pnpm exec xec update local-auto --status`
memeriksa tanda terima saat ini dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mempratinjau atau menerapkan commit memenuhi syarat berikutnya melalui `local-sync` (menggunakan kembali
runtime terinstal yang terverifikasi dan rencana yang disiapkan yang cocok dari `--dry-run` sebelumnya
ketika tidak ada yang berubah). Atur `OMNITRON_DEV_BUILD_ENV` untuk memasukkan ke daftar izinkan
variabel lingkungan compiler tambahan dalam build lokal yang dapat digunakan kembali.

Untuk progres selama pembaruan lokal, jalankan `omnitron runtime update status`.
Agen dapat menggunakan `omnitron --json runtime update status --journal`
untuk membaca tanda terima bahkan saat daemon mati atau kandidat tidak tersedia.
`receipt.phaseEnteredAt` mencatat waktu pertama kali pembaru memasuki setiap fase.
Untuk jalur eksekusi yang terverifikasi, minta `omnitron --json runtime update status <digest>`.

Jalankan Xec dari checkout Omnitron yang bersih untuk menyiapkan pembaruan.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Tinjau cakupan yang dikembalikan, kondisi kesiapan, dan batasan pemulihan sebelum
menerapkannya. `pnpm exec xec update local-sync --review <digest>` melakukan
transisi dan dapat me-restart aplikasi yang tercantum. Periksa
`pnpm exec xec update local-sync --status` setelah respons yang terinterupsi; jangan
mengulangi operasi yang tidak pasti. Jika kandidat sudah melayani status yang ditinjau,
gunakan `pnpm exec xec update local-sync --review <digest> --reconcile`.
Pemulihan menggunakan `pnpm exec xec update local-sync --review <digest> --rollback`.
Direktori cache harus bersifat privat untuk pengguna saat ini. Xec menggunakan kembali runtime
terverifikasi untuk commit dan produsen Node native yang sama; checkout yang berubah memerlukan
persiapan baru. Dalam checkout pengembangan, perintah ini juga menemukan build rilis lokal
yang telah selesai untuk commit, platform, arsitektur, dan versi Node yang persis tersebut.
Byte-nya diverifikasi secara lokal sebelum digunakan, tanpa build lain, salinan arsip, atau
permintaan CI. Artefak terpilih yang tidak valid gagal verifikasi alih-alih melakukan fallback
secara diam-diam ke build yang berbeda. Persiapan tidak mengaktifkan runtime.

**Sejak Omnitron 0.4.13:** persiapan host mempertahankan bukti sistem file lokal-proses
dari target yang terverifikasi. Penggunaan kembali memeriksa identitas, izin, kepemilikan,
dan waktu perubahan setiap entri tanpa membaca ulang konten yang sama. File, tautan, atau
manifes yang berubah membatalkan bukti tersebut; memulihkan byte lama tidak dapat menghidupkannya kembali.
Proses baru atau salinan yang berbeda memverifikasi secara independen. Jalur yang diserialkan dan
SHA-256 tidak pernah mengizinkan pelewatan verifikasi.

Pemaketan menyalin hingga empat paket independen bersama-sama. Instalasi menyinkronkan (flush)
hingga 16 file reguler bersama-sama, lalu direktori setelah turunannya. Setiap
fase menunggu I/O yang diterima sebelum mengembalikan kegagalan, dan instalasi
dipublikasikan hanya setelah verifikasi dan durabilitas berhasil. Batasan ini mengurangi
pekerjaan serial tanpa mengubah cadangan, status langsung, atau admisi rollback.

Dalam build repositori Omnitron yang berisi `1ffcb13c`, `local-stage` mengembalikan
tanda terima instalasi segera setelah runtime tersegel terinstal. `local-sync`
mengembalikan rencana yang disiapkan untuk ditinjau. Proses terpisah mengklaim ulang direktori
build sementara. Pertahankan `OMNITRON_DEV_CACHE` yang sama saat memeriksa pembersihan.

Jalankan `pnpm exec xec update local-cleanup --status` untuk melihat setiap ruang kerja
terdaftar, upaya penghapusan terakhirnya, kesalahan apa pun, dan status worker pembersihan
pasca-penerimaan `automatic` dari `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, juga ditampilkan sebagai `cleanup` pada
`xec update local-sync --status` dan `xec update local-auto --status`;
penghentian otomatis melepaskan referensi peran usang di
`runtime/local-updates/` hanya di sepanjang rantai serah terima pemilik yang diterima secara tidak terputus), atau
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
untuk memeriksa dan menghentikan runtime terinstal yang tidak dirujuk di bawah
`$OMNITRON_HOME/runtime/releases/` (melindungi 5 versi terbaru, pohon yang baru
disentuh, dan referensi aktif/rollback/Docker). Setelah interupsi, jalankan
`pnpm exec xec update local-cleanup` untuk melanjutkan. Commit lokal yang bersih menggunakan kembali
pohon `node_modules` beku yang terverifikasi di bawah `.runtime-build.lock` (bekerja lintas
checkout `pnpm exec` independen, menggunakan kembali tautan ruang kerja tersegel untuk satu
ekspor subpath aditif di bawah `verifyDepsBeforeRun=error` bersarang yang ketat, gagal
cepat sebelum pembacaan payload pada tautan yang hilang atau hard link eksternal, dan membaca
klon APFS sesuai urutan penulisan store di macOS), serta pemeriksaan ruang build
mendeteksi volume pendukung disk-image macOS secara otomatis (naikkan batas bawah kapasitas 1/64,
dibatasi hingga 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Subperintah pembaruan Xec pendukung juga mencakup `xec update revalidate`,
`xec update reattest`, `xec update deploy` (mendukung kebijakan systemd Linux dan
user-manager `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(menyegel persiapan langsung yang belum dikonfirmasi melalui operator terverifikasi independen),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(menghentikan entri jurnal `pending: 'prepare'` yang usang setelah instalasi langsung yang diterima
atau relokasi historis yang terverifikasi; tidak pernah untuk apply yang tidak pasti),
`xec update fetch <commit> ... --baseline-catalog <file>`
(memisahkan pengunduhan arsip dari kunci pembaca),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(menghasilkan Pipeline baca-saja yang mengukur penggunaan disk Linux yang dialokasikan),
`xec host-operator <commit> ... --user-pair`
(mendaftarkan arsip user-manager terverifikasi di bawah `$OMNITRON_HOME/user-pair-operators/<review>`),
dan `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(melanjutkan persiapan rilis GitHub yang terinterupsi dengan pengunduhan rentang terbatas).
Worker memeriksa identitas direktori dan kunci build sebelum penghapusan. Runtime terinstal
dan tanda terima pembaruan tetap tersedia selama pembersihan berlangsung.

Persiapan bersifat baca-saja terhadap pekerjaan yang sedang berjalan. Rencananya menyebutkan secara tepat
upaya cadangan milik lokal yang dapat dibatalkan oleh penerapan pembaruan. Pemulihan,
hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap memblokir
admisi; hal-hal tersebut tidak pernah diperlakukan sebagai pembatalan yang berhasil.

Kesehatan aplikasi yang disiapkan tetap menjadi batas minimum penerimaan hingga verifikasi
akhir. Pada `apply`, kesehatan yang lebih buruk ditolak sebelum admisi atau perubahan proses;
rencana yang ditinjau tidak digantikan dengan baseline yang lebih lemah. Peningkatan
saja mempertahankan digest. Perubahan lain, termasuk generasi aplikasi,
konfigurasi, peran, dan infrastruktur, tetap memerlukan pemeriksaan yang ada.
Pratinjau infrastruktur cold-start memvalidasi generasi gateway project-checkout
yang dipertahankan dan melabeli penolakan dengan kode `issue` bertipe
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sehingga layanan peer
yang tidak sehat atau tidak terverifikasi dilaporkan secara terpisah dari gateway
itu sendiri (dan `probe-pending` pada alokasi langsung yang tidak berubah dapat selesai dalam
batas waktu observasi pasca-mulai).
Hal ini tidak membuat rotasi worker kompatibel dengan rencana sebelumnya. Lihat
[batasan implementasi dan aktivasi](./backend-handoff.md#choose-the-update-mechanism).

Snapshot restart privat mempertahankan digest integritas penuhnya. Membandingkan niat
restart-nya hanya mengecualikan stempel waktu `loadedAt` proyek, sehingga memuat ulang definisi
yang identik tidak membatalkan rencana. Konfigurasi, urutan peluncuran, lingkungan,
pilihan rilis, dan identitas pemilik/inventaris tetap terikat.

Penerimaan akhir mengamati peran, aplikasi, kesehatan, pantauan sumber, definisi peluncuran
yang dipertahankan, Console, dan kontainer native dalam satu batas waktu 15 menit.
Observasi startup atau kesiapan yang secara eksplisit tertunda dapat selesai dalam anggaran waktu
tersebut. Niat yang berubah atau kepemilikan asing langsung ditolak. Pembacaan yang hilang atau
observasi yang kedaluwarsa mencatat `recovery-required` tanpa secara otomatis menghentikan
kandidat yang mungkin sehat. Periksa tanda terima dan rekonsiliasi status penyajian
yang lengkap, atau minta pemulihan; tidak satu pun operasi yang mengulangi start yang tidak pasti.

CLI yang dibangun dengan `af43c7e3` melaporkan anggaran waktu yang kedaluwarsa di `details.timeoutMs`.
Saat subsistem memberikan observasi yang tertunda, `details.lastObservation`
mengidentifikasi tahap, alasan, serta PID yang dilaporkan. Alasan yang sama muncul di
`receipt.error` saat Anda memeriksa pembaruan secara offline. Observasi `console`
dapat mengidentifikasi publikasi Console yang tertunda. Observasi `applications` dapat
menyebutkan aplikasi yang sedang menunggu generasi proses baru.

Menerapkan digest yang telah ditinjau pertama-tama akan mencatat `draining`. Pada build yang berisi
`d52ccdde`, rencana dengan `consolePublication` mengalokasikan kontainer nginx baru
selagi Console dan aplikasi saat ini masih melayani permintaan. ID native, port,
konfigurasi, serta build yang dipasang harus sesuai dengan rencana. Tanda terima mencatat waktu
alokasi dimulai dan selesai di `consoleAllocation.target`. Setelah Console lama
melepaskan alamatnya, pengontrol menjalankan kontainer yang sama tersebut dan membaca
stempel build-nya melalui HTTP. Balasan Docker yang hilang direkonsiliasi terhadap ID yang tercatat.

Pada instans macOS yang menjalankan `d52ccdde`, launchd dapat selesai menghentikan layanan
sementara kontainer nginx aslinya masih memiliki nama dan port Console. Dalam
kasus tersebut, pembaruan melaporkan `The canonical Console belongs to another
allocation` dan menahan startup aplikasi. Galat yang sama dapat memblokir pemulihan
pada build ini. Periksa ID asli di `plan.consolePublication.containerId`,
tanda terima alokasi, dan build yang dilayani melalui HTTP sebelum menjadwalkan
pemulihan berbantuan operator. Pertahankan kontainer yang ada beserta konfigurasinya
hingga identitas penyajian ditetapkan.

Koordinator yang dibangun dengan `d1068168` memverifikasi kontainer mana yang memegang
nama publik setelah penghentian terawasi. Koordinator melepaskan pendahulu yang telah ditinjau
berdasarkan ID Docker lengkapnya sebelum memulai pengontrol yang dipilih. Jika Docker kehilangan
balasan, pemulihan mengamati ID tersebut menggunakan tanda terima penghentian yang sama. Kontainer
yang berbeda pada nama publik memblokir operasi. Memeriksa ulang alokasi yang siap
akan mempertahankan waktu pertama kali alokasi tersebut menjadi siap.

Saat admisi, pengontrol menjeda pencadangan baru dan dapat membatalkan percobaan yang belum selesai
yang tercantum dalam rencana. Percobaan yang sudah selesai diamati tanpa
memutarnya ulang. Pengontrol
kemudian memerlukan sertifikat pemulihan baru serta niat mulai ulang yang tidak berubah
sebelum menghentikan proses apa pun. Percobaan pencadangan baru atau revisi aktif yang berubah
memerlukan peninjauan baru. Pengontrol yang melayani mengiklankan
`runtimeRestartAdmissionProtocol: 1` untuk kontrak admisi ini.

Jeda tersebut bertahan melewati penggantian backend: pengontrol baru membaca tanda terima
pembaruan native yang sama sebelum memulihkan jadwal dan mengizinkan efek pencadangan. Jadwal yang tersimpan
dilanjutkan setelah `accepted`, `rolled-back`, atau `aborted` disimpan secara persisten, meskipun
respons CLI hilang. Selama ditahan, satu pengamat terlingkup memeriksa ulang
tanda terima setelah satu detik. Pengamat ini tidak pernah menghapus klaim pencadangan yang tidak diketahui atau menulis ulang
jadwal operator. `omnitron backup schedules` melaporkan jeda tersebut; bidang JSON
`admission`-nya menyertakan digest/fase pembaruan atau alasan `unconfirmed` jika
buktinya hilang atau tidak valid.

Jika admisi gagal sebelum penghentian, pembaruan melepaskan jedanya sendiri dan mencatat
`aborted`; aplikasi tetap berjalan tanpa mulai ulang rollback. Pengakuan pelepasan yang hilang
meninggalkan `draining` di dalam tanda terima. Memulihkan fase tersebut hanya
melepaskan admisi dari rencana yang sama, tanpa menghentikan atau memulihkan aplikasi.
`omnitron backend status` terus melaporkan semua aktivitas dan pemblokir pemulihan.

Backend rollback juga harus mendukung boot stack yang telah ditinjau, kecuali setiap stack
sudah memiliki tinjauan pelestarian infrastruktur tersimpan yang persis sama. Menginstal kandidat baru
tidak menambahkan kemampuan ini ke runtime sebelumnya. Untuk instalasi yang lebih lama,
periksa terlebih dahulu transisi khusus backend dengan
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Setelah transisi tersebut ditinjau dan diaktifkan, siapkan `local-sync` lagi.
Langkah khusus backend mempertahankan pemilik dan aplikasi; rencana lokal berikutnya
mencakup mulai ulang keduanya dan mempertahankan backend yang telah ditingkatkan untuk rollback pemilik.
Lihat [serah terima backend](./backend-handoff.md) untuk cakupan dan kontrak pemulihannya.

Pemverifikasi terprogram mengimpor `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest`, atau
`runtimeDigestRecord` dari `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` mengembalikan pemeriksaan `assertUnchanged()` untuk snapshot sistem berkas
terverifikasi (`RuntimeArtifact`) dan menerima callback `readDetails` opsional
yang dijalankan di antara verifikasi digest dan pemeriksaan kesegaran satu lintasan
terakhir. Snapshot yang berubah akan membatalkan
bukti; snapshot ini bukanlah otorisasi jangka panjang untuk mengeksekusi atau mengaktifkan.

## Lacak deployment {#trace-a-deployment}

Buka **Projects → Deployments** dan pilih stack target. Cocokkan ID rilis dan penerima dengan operasi yang Anda ikuti. Transfer yang selesai hanya mengonfirmasi pengiriman. Periksa peluncuran dan kesehatan setiap generasi sebelum menutup jendela.

| Tahap | Perintah dan bukti |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` menulis definisi Pipeline untuk penerbit yang dipilih serta commit proyek dan framework yang disematkan. Tinjau berkas keluarannya sebelum menyimpan. |
| Periksa | `omnitron pipeline show <id>` membaca definisi tersimpan, termasuk nilai lingkungan. Jaga agar keluarannya tetap privat. Gunakan `omnitron pipeline status <runId>` untuk melihat eksekusi. |
| Verifikasi salinan pemulihan | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` memverifikasi salinan PostgreSQL dan MinIO yang dihentikan pada node terdaftar. |
| Latih migrasi | `omnitron stack prepare-rehearsal <project> <stack> <release>` menggunakan eksekusi verifikasi fisik. Kemudian `omnitron stack rehearse-migrations <project> <stack> <release>` menjalankan registri aplikasi yang ditinjau pada salinan privat tersebut. |
| Uji pengembalian setelah penulisan | `omnitron stack plan-recovery <project> <stack> <release>` menghasilkan definisi yang terikat pada rilis pengembalian, commit probe, dan node QA. Langkah QA-nya menjalankan `omnitron pipeline qualify-recovery` dengan pemverifikasi dan input yang disematkan. |
| Periksa admisi | `omnitron stack check-release <project> <stack> <release>` melaporkan apakah target menerima rilis ini. Tinjau pemblokirnya sebelum menghentikan apa pun. |

### Pulihkan balasan yang hilang {#recover-a-lost-reply}

Pertama, periksa eksekusi asli dengan `omnitron pipeline reconcile <runId>`. Rekonsiliasi membaca tanda terima. Balasan yang hilang saja tidak dapat memberi tahu Anda apakah penerima sudah bertindak.

- Untuk rilis yang dipilih, **konfirmasikan generasi yang sedang berjalan** dengan `omnitron stack confirm-start <project> <stack>`. Berikan `--release`, digest `--manifest`, dan `--node-id` asli. Tindakan ini memeriksa aplikasi yang sedang berjalan tanpa meluncurkan salinan lain.
- Untuk penghentian penuh, **konfirmasikan operasi asli** dengan `omnitron stack confirm-stop <project> <stack>`. Cocokkan `--operation`, `--source-node`, dan `--source-host` dengan penghentian yang ditinjau.
- Untuk pembaruan lokal yang terganggu, `omnitron runtime update resume-apps <digest> <project> <stack>` menampilkan pratinjau aplikasi yang dilewati setelah prasyarat gagal. Verifikasi daftar yang diusulkan sebelum memberikan `--review`.

### Periksa instalasi yang terganggu {#inspect-an-interrupted-installation}

Untuk tahap pasif yang terganggu, gunakan `omnitron fleet rollout inspect-stage-fence <node>` dengan pemeriksa yang memenuhi syarat. Perintah administrator Linux yang sesuai adalah `omnitron service inspect-stage-fence`. Simpan observasi dan verifikasi bukti host serta boot ulang sebelum menggunakan `omnitron fleet rollout recover-stage-fence` atau padanan lokalnya `omnitron service recover-stage-fence`.

`omnitron service recover-installation` meninjau installer yang mati beserta lease-nya. Hentikan hanya lease yang telah ditinjau pada instans terdaftar. Langkah internal `omnitron fleet retain-bundles` merupakan bagian dari alur kerja terkelola. Simpan tanda terimanya bersama eksekusi.

## Siklus hidup daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Memulai daemon di latar belakang. Secara otomatis mendeteksi
`omnitron.config.ts` di direktori kerja saat ini atau direktori
induk mana pun.

| Opsi                         | Efek                                                                      |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jalur eksplisit ke `omnitron.config.ts`                                   |
| `-p, --project <name>`       | Nama proyek awal (default: deteksi otomatis dari CWD)                     |
| `-f, --foreground`           | Menjalankan daemon yang terpasang ke terminal atau supervisor             |
| `--no-infra`                 | Melewati penyediaan infrastruktur Docker                                  |
| `--no-watch`                 | Menonaktifkan pemantauan berkas di seluruh daemon                         |
| `--master`                   | Pengoperasian pertama: mengonfigurasi sebagai master dalam kluster        |
| `--slave [host:port]`        | Pengoperasian pertama: mengonfigurasi sebagai slave; alamat master opsional |
| `--webapp` / `--no-webapp`   | Mengaktifkan atau menonaktifkan mulai otomatis UI konsol                  |

Startup di latar depan mengembalikan kendali ke siklus hidup daemon, bukan ke handler keluar CLI. Proses terus melayani RPC setelah inisialisasi; Titan menangani penghentiannya. Jika daemon sudah berjalan, `up --foreground` lain melaporkan status tersebut dan langsung kembali tanpa memulai pengontrol kedua.

### `omnitron down` {#omnitron-down}

Menghentikan daemon — menghentikan dengan aman setiap proyek, stack, dan
kontainer infrastruktur terkelola yang dimiliki oleh instalasi mandiri ini. Hanya
menghasilkan keluaran teks (menolak `--json` dan `OMNITRON_OUTPUT=json` dengan
kode keluar `2` sebelum memulai) dan keluar dengan kode bukan nol jika penghentian
gagal atau daemon tidak dapat dijangkau.

### `omnitron release preflight` {#omnitron-release-preflight}

Memeriksa ketersediaan alat build, kapasitas builder yang dikonfigurasi, tugas
yang aktif dan dalam antrean, serta dukungan untuk publikasi shared-store.
Mendukung `--json` untuk gerbang CI atau pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Menampilkan daftar tugas build pengontrol, yang secara opsional dapat dibatasi
pada satu `[project]` terdaftar. Mendukung `--json` untuk klien agen atau CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Membaca satu tugas build berdasarkan ID, termasuk gerbang, kemajuan, dan
kesalahan terakhirnya. Berikan `--follow` untuk mengamati transisi fase hingga
tugas selesai; mendukung `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Membatalkan satu tugas build yang sedang mengantre atau berjalan berdasarkan ID
tanpa mengganggu slot yang digunakan oleh proyek lain. Mendukung `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Membaca keputusan penerimaan deployment untuk stack lokal atau jarak jauh
menggunakan metode baca-saja yang sama dengan dialog deployment Console.
Mendukung `--json` dan keluar dengan kode bukan nol jika ditolak.

| Opsi | Efek |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: meninjau mulai ulang aplikasi pada owner yang sama dan kontainer yang dipertahankan |
| `--add-application <name>` | Dengan `--infrastructure preserve`, meninjau penambahan satu aplikasi independen (tanpa dependensi startup atau migrasi) pada penerima yang mendukung `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dengan `--infrastructure preserve`, meninjau pengembalian dari ekspansi aplikasi tunggal (teruskan hasil tinjauan ke `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Memeriksa ulang sumber pengganti yang sudah disiapkan secara persis |
| `--recovery-release <id>` | Meninjau rilis pengembalian yang memenuhi syarat untuk penulisan pada skema yang telah dimigrasi |
| `--recovery-run <uuid>` | ID eksekusi kualifikasi bawaan untuk rilis pemulihan |
| `--recovery-probe <commit>` | Commit Git penuh dari probe pemulihan aplikasi yang memenuhi syarat |
| `--first-write` | Memeriksa aplikasi yang disupervisi dan penerimaan penulisan pertama untuk migrasi aditif |
| `--verify-run <uuid>` | Membaca ulang salinan fisik tertutup bawaan selama pemeriksaan penulisan pertama |

### `omnitron ping` {#omnitron-ping}

Memeriksa apakah daemon merespons pada soketnya. Kode keluar `0` berarti dapat
dijangkau; kode bukan nol berarti daemon sedang mati atau tidak dapat dijangkau.
Hanya menghasilkan keluaran teks (menolak `--json` dan `OMNITRON_OUTPUT=json`
dengan kode keluar `2`; gunakan `omnitron --json status` atau
`omnitron --json health` untuk pemeriksaan keaktifan terstruktur).

### `omnitron kill` {#omnitron-kill}

Menghentikan paksa proses daemon lokal saat `omnitron down` tidak merespons.
Tidak melakukan pengosongan aplikasi secara aman; periksa proses yang berjalan
dan tanda terima owner setelahnya.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Mendaftarkan proses platform ke sistem operasi. Dalam mode residen, owner
menjaga aplikasi tetap berjalan sementara guardian independen mensupervisi
backend. Dalam mode terkopel, daemon juga memiliki proses aplikasi, sehingga
kegagalannya dapat mengganggu aplikasi tersebut. Supervisi OS dan supervisi
aplikasi memiliki tanggung jawab yang terpisah.

| Perintah | Efek |
| -------- | ---- |
| `omnitron service install` | Mendaftarkan supervisi OS; mode residen memerlukan backend dan owner dalam keadaan berhenti |
| `omnitron service install --prepare` | Menyiapkan definisi layanan owner/backend independen tanpa menghentikan proses |
| `omnitron service install --prepare --owner-runtime <sha256>` | Menyiapkan versi owner yang terpasang secara terpisah dari guardian/backend yang dipilih |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Akun layanan Linux khusus memublikasikan catatan supervisi yang telah diperiksa dan mempertahankan pendahulunya. |
| `omnitron service system-pair <action>` | Administrator host meninjau, memasang, atau memulai pasangan systemd khusus. Pemasangan dan pemulaian memerlukan tinjauan yang persis. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Membaca kedua pratinjau runtime yang dipertahankan di bawah identitas layanan Linux khusus. |
| `omnitron service system-transition <operation>` | Mensupervisi transisi pasangan systemd yang telah ditinjau (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` juga menerima SHA-256 dari `prepared.json` sebelumnya saat mengganti operator langsung yang ditolak karena tidak kompatibel (`omnitron service system-seal` tersembunyi menyegel persiapan langsung yang belum dikonfirmasi). |
| `omnitron service receiver-completion --request <base64url>` | Menyelesaikan instalasi penerima pasif yang belum selesai dari sumber terverifikasi yang dipertahankan melalui pemeriksa independen tanpa memutar ulang unggahan. |
| `omnitron service receiver-retention --request <base64url>` | Menghentikan hanya `source/` dan `runtime.tgz` duplikat yang terverifikasi dari tahap penerima pasif sebelumnya setelah instalasi penerus biasa. |
| `omnitron service user-enrollment --request <input>` | Pemeriksaan pendaftaran manajer-pengguna Linux baca-saja (`--json` diperlukan; tidak mengeluarkan tantangan lease atau mutasi). |
| `omnitron service user-operator <operation> --review <digest>` | Menerima atau memeriksa operator manajer-pengguna Linux yang memenuhi syarat dan tidak aktif (`inbox`, `place`, `inspect`) di bawah lease Fleet yang aktif. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Menyiapkan proposal manajer-pengguna Linux di bawah lease Fleet yang aktif tanpa mengeluarkan mutasi apa pun. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Mengikat operator terverifikasi dan rencana pengguna Fleet pada host terdaftar (atau memeriksa persetujuan yang dipertahankan). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Mengeksekusi sekali (`execute`) atau mengamati (`observe`) perintah manajer-pengguna yang disetujui secara persis di bawah lease Fleet yang aktif (worker tersembunyi `omnitron service user-pair-maintenance --selector <hex>` menangani penahanan gateway yang ditinjau). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Memeriksa atau memulihkan pembatas staging pasif lama selama transisi pengiriman sistem Linux |
| `omnitron service recover-installation` | Memeriksa atau memulihkan instalasi layanan OS yang terganggu |
| `omnitron service uninstall` | Menghentikan daemon yang disupervisi dan menghapus layanan |
| `omnitron service status` | Menampilkan apakah OS sedang mensupervisi, dan apa yang dilaporkannya |

Persiapan secara default menetapkan kedua peran ke runtime tersegel yang dipilih.
`--owner-runtime` memilih owner lain yang sudah terpasang dan terverifikasi
berdasarkan SHA-256 lengkapnya. Berkas eksekusi bawaan dan kapabilitas yang
dideklarasikannya harus memenuhi persyaratan backend yang dipilih. Lakukan
instalasi dengan hash owner yang sama, hash backend yang dipilih, dan cakupan
layanan yang sama setelah penghentian yang telah ditinjau. Ulangi
`service install --prepare` saat berhenti untuk meninjau peran terpasang yang
berbeda. Rencana yang disimpan harus tetap milik instans, direktori eksekusi,
cakupan, dan layanan bawaan yang sama; lingkungan privatnya yang telah divalidasi
dipertahankan secara persis, termasuk rahasia yang tidak ada di shell saat ini.
Catatan tersimpan yang tidak valid akan menolak persiapan. Instalasi mempertahankan
pencocokan peran yang ketat di bawah kunci operasi runtime dan memerlukan proses
yang berhenti serta layanan bawaan yang tenang; PID yang hilang saja tidaklah
cukup. Instalasi tidak menghentikan layanan, memilih cadangan, atau meningkatkan
kapabilitas owner lama secara otomatis. Pembaruan khusus backend menggunakan
`backend upgrade` dan mempertahankan owner saat ini.

| Platform | Cakupan (`--scope user\|system`) | Berkas yang ditulis |
| -------- | -------------------------------- | ------------------- |
| macOS | `user` (default untuk master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` dalam mode residen) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |
| Linux | `system` (default untuk slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` dalam mode residen) |

**Mulai ulang hanya terjadi saat crash**, sehingga `up` dan `down` tetap
mempertahankan artinya. Perintah `omnitron down` yang aman keluar dengan kode 0
dan tetap berhenti; crash atau `SIGKILL` keluar secara abnormal dan akan
dijalankan ulang (`KeepAlive={SuccessfulExit:false}` pada launchd,
`Restart=on-failure` pada systemd). Memasang layanan tidak menghilangkan fungsi
`down` dari Anda.

Dalam mode terkopel, supervisor menjalankan `daemon-entry.js` yang sama dengan
yang di-fork oleh `omnitron up` — satu jalur kode daemon dengan dua peluncur —
dan titik masuk tersebut memegang penjaga pid instans tunggal, sehingga keduanya
tidak akan pernah dapat melakukan bind secara bersamaan.

## SDK Pengembangan {#development-sdk}

Mulai Omnitron 0.4.9, memulai atau me-restart aplikasi sumber akan menyegarkan
konteks esbuild yang ada sebelum peluncuran. Instalasi paket yang diperbaiki akan
diresolusi ulang meskipun file sumber aplikasi tidak berubah. CLI dan RPC
hanya melaporkan keberhasilan untuk aplikasi yang terkonfirmasi aktif; periksa peluncuran
yang gagal atau sedang berlangsung sebelum mencoba kembali.

| Perintah | Hasil |
| --- | --- |
| `omnitron sdk init` | Menyiapkan hook pnpm ruang kerja konsumen dan lockfile distribusi |
| `omnitron sdk dev [checkout]` | Memilih SDK lokal dan memantaunya; `--stack <name>` mengaktifkan penyegaran aplikasi lokal yang dipantau; `--reuse-only <digest>` menggunakan kembali build yang terverifikasi tanpa membangun ulang |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Membangun SDK, menjalankan pohon kerja lokal yang terhenti pada infrastruktur yang ditinjau, dan terus memantau. Tambahkan `--no-watch` untuk sekali jalan. |
| `omnitron sdk status [--stack <name>] [--explain]` | Memverifikasi impor dan menampilkan sumber aktif. Untuk sebuah stack, membandingkan output SDK dan generasi pemilik saat ini dengan tanda terima penyegaran yang tercatat. `--explain` menjalankan diagnostik luring terhadap metadata registri lokal, revisi/pohon checkout, lockfile/input, versi SDK yang diresolusi, dan `previous.identity` (`device-changed-without-uuid`; tanda terima macOS baru mengikat UUID volume APFS + inode) tanpa menghubungi pemilik (`admission: "not-checked"`). Mendukung `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang dibatasi pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh stack lain. Menerima ID komit konsumen SHA-1 (40 heksa) atau SHA-256 (64 heksa) huruf kecil lengkap yang sesuai dengan format objek repositori. |
| `omnitron sdk prepare [checkout] --check` | Mencari tahu apakah pemilihan pengembangan berikutnya memerlukan snapshot pemulihan. Hilangkan `--check` untuk menyimpannya selama konsumen melayani permintaan. |
| `omnitron sdk reconcile --stack <name> --check` | Memeriksa peluncuran SDK yang tercatat terhadap pemilik. Hilangkan `--check` untuk mengonfirmasi peluncuran yang telah diakui. |
| `omnitron sdk adopt --stack <name> --check` | Dengan konsumen dalam kondisi terhenti, meninjau file saat ini. `--review <digest>` menerima status yang ditinjau dan menyimpan percobaan sebelumnya yang belum pasti dalam riwayat. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Memulihkan atau menyiapkan transisi SDK registri beku yang ditinjau dengan artefak rollback eksplisit (memverifikasi ID objek konsumen SHA-1/SHA-256 lengkap; pada transisi pertama tanpa tanda terima SDK sebelumnya, dapat menyimpan satu patch `@omnitron-dev/prism` terkomit yang persis untuk rollback di bawah `plan.before.rollbackPatch`; atur `OMNITRON_SDK_INSPECTION_PNPM` ke biner pnpm absolut saat memeriksa proyek lokal setara yang menyematkan pnpm berbeda) |
| `omnitron sdk vendored` | Memulihkan arsip SDK yang dikomit dan memverifikasi integritas lockfile, file terinstal, dan paket transitifnya |
| `omnitron sdk recover [--stack <name>]` | Memulihkan byte SDK yang dipertahankan dan binding dependensi tanpa membangun ulang atau menginstal |

Setiap perintah menerima `--project-dir <path>`. Pemilihan pengembang bersifat lokal pada mesin.
Pemantau berjalan di latar depan `sdk dev`; menyimpan pilihan tidak
membuat pemantau latar belakang. Biarkan perintah tersebut tetap berjalan atau lanjutkan kembali setelah keluar.

`recover` memerlukan transisi yang dipertahankan dengan kepemilikan file terverifikasi dan aplikasi sumber
yang terhenti. Dengan `--stack`, perintah ini juga memeriksa stack lokal yang disebutkan. Perintah ini
menolak menimpa suntingan tidak terkait atau output yang kepemilikannya tidak tercatat
sebelum build atau instalasi yang terinterupsi. Pemulihan mengembalikan byte dan binding; hal ini
tidak me-restart aplikasi atau mensertifikasi kesiapannya. Periksa `sdk status`
dan status stack yang ditinjau sebelum melanjutkan pekerjaan.

Mulai Omnitron 0.4.9, `sdk status` juga memverifikasi input build Turbo saat ini,
produsen Node bawaan, dan digest output. Perintah ini melaporkan build terkini hanya
ketika semuanya cocok dengan checkpoint build yang tersimpan. Sumber atau dependensi yang berubah, build
yang tidak lengkap, atau checkpoint yang lebih lama mengharuskan `sdk dev` membangun ulang; inspeksi
tidak pernah menginstal, membangun, atau me-restart aplikasi.

Untuk stack yang menjalankan instalasi SDK registri yang terkonfirmasi, `sdk status --stack`
juga memverifikasi generasi aplikasi baru yang dihasilkan oleh rangkaian pembaruan runtime
`local-sync` yang diterima (menggunakan baseline `registrySdk` baca-saja yang
dilampirkan oleh `runtime update prepare` ketika `registeredPath` tertaut diresolusi ke
`root` fisiknya serta generasi penyaji, ID pemilik, ID penghentian yang dipertahankan, dan
inventaris cocok di seluruh tahap prepare, admit, restore, dan accept). `registrySdk` hanyalah
bukti baseline untuk `sdk status --stack` — ia tidak pernah memodifikasi tanda terima
instalasi atau mengotorisasi pemilihan SDK, pemulihan, rekonsiliasi, atau migrasi, serta
tidak dapat diterbitkan oleh rencana yang dibatalkan, rollback, stop/start biasa,
`preservationRenewal`, atau checkout yang berubah. Selama retensi SDK, baris progres
melaporkan file reguler yang selesai, tautan simbolik, dan MiB logis paling banyak sekali
setiap 2 detik (dan sekali pada `verify`).

Pemantauan SDK menggunakan Xec Loader untuk observasi sistem file. Mulai Omnitron 0.4.9, direktori yang dipantau dan file bersama mengikuti graf tugas Turbo; input Turbo menentukan apakah suatu perubahan memerlukan build. Deklarasikan input build di Turbo, termasuk generator dan konfigurasi bersama. Root pemantauan yang tidak didukung atau tidak terbatas akan menghasilkan error eksplisit. Penyimpanan atomik terdeteksi, perubahan digabungkan, dan suntingan yang dibuat selama build akan diproses setelahnya. Output yang dihasilkan dan dependensi yang terinstal tidak memicu loop build ulang. Pembatalan menutup pemantau dan menunggu build aktif selesai.
Lihat [pengembangan SDK lokal dan deployment registri](./releases.md#local-sdk-development-and-registry-deployments).

## Manajemen proyek {#project-management}

Sebuah *proyek* adalah satu repositori dengan banyak stack bernama. Daftarkan repositori
sekali; konfigurasi subdirektori menyumbangkan stack ke pemilik tersebut. Lihat
[proyek dan stack](./projects.md) untuk komposisi dan konsolidasi yang aman.

| Perintah | Efek |
| ------- | ------ |
| `omnitron project add <name> <path>` | Mendaftarkan repositori sekali |
| `omnitron project configuration list <project>` | Menampilkan daftar sumber konfigurasi yang dimiliki |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Mengimpor setiap stack sumber; `--registration` opsional mempertahankan namespace yang lebih lama |
| `omnitron project configuration detach <project> <name>` | Memulihkan sumber yang diimpor sebagai pendaftaran mandiri tanpa me-restart aplikasi |
| `omnitron project topology` (proyek opsional, `--stack <name>`) | Dependensi yang dikonfigurasi dan peringatan cakupan; mendukung `--json` global |
| `omnitron project list` (alias `proj list`) | Menampilkan daftar proyek yang terdaftar |
| `omnitron project remove <name>` | Menghapus pendaftaran (tidak menghapus file) |
| `omnitron project scan` | Memindai bootstrap aplikasi dan melaporkan kebutuhan infrastrukturnya |

Alias: `omnitron proj` berfungsi sama dengan `omnitron project`.

## Manajemen stack {#stack-management}

*Stack* adalah lingkungan bernama di dalam sebuah proyek (nilai umum:
`dev`, `staging`, `prod`). Stack membatasi cakupan deployment dan
infrastruktur ke sebagian aplikasi milik proyek.

| Perintah | Efek |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Semua stack di seluruh proyek (filter dengan `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Membuat stack baru (`-t, --type local\|remote\|cluster`, default `local`; `-a, --apps` nama dipisahkan koma atau `all`, default `all`) |
| `omnitron stack delete <project> <stack>` | Menghapus stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status per aplikasi di dalam stack (dan penantian konfirmasi deployment remote opsional) |
| `omnitron stack progress <project> [stack]` | Observasi transfer remote terbaru per stack, node, dan aplikasi, termasuk ID operasi dan ID rilisnya jika ada |
| `omnitron stack diagnose <project> <stack>` | Pemeriksaan prasyarat read-only dan perubahan yang direncanakan sebelum mulai |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [observasi kontainer yang dipertahankan](#revalidate-local) (`--checkout-restart` menjembatani backend lokal sebelumnya yang lebih lama dari pemulihan restart gateway checkout). Membiarkan aplikasi tetap berhenti atau berjalan sebagaimana adanya. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pratinjau atau konfirmasi administrator atas [muat ulang Lua gateway lokal](#reload-local-gateway) pada stack working-tree lokal yang sedang berjalan dengan kontainer yang dipertahankan (`--revalidate` memeriksa setelah restart Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Meninjau perubahan gateway lokal setelah cold start tanpa meluncurkan aplikasi.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Mengambil rilis yang belum ada dari penyimpanan yang dikonfigurasi, memeriksa admisi target, dan menata arsip pada stack lokal atau remote |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Menjalankan stack. Rilis eksplisit menjadi pilihan lokal yang persisten. Startup berikutnya menggunakannya kembali. Dengan `--infrastructure preserve`, `--add-application` / `--return-expansion` menerapkan atau membalikkan ekspansi satu aplikasi. |
| `omnitron stack start <project> <stack> --working-tree` | Menjalankan stack lokal yang berhenti dari sumber terdaftarnya dan menghapus pilihan rilisnya. Stack khusus rilis menolak opsi ini. |
| `omnitron stack resume <project> <stack>` | Melanjutkan rilis yang dipertahankan pada node dalam penghentian klaster yang terkonfirmasi. Hasil parsial dan tidak terkonfirmasi keluar dengan kode bukan nol. Periksa setiap node pada output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Memeriksa setiap target dengan `--dry-run`. Defaultnya menghentikan aplikasi dan kontainer, sambil mempertahankan volume. Tambahkan `--keep-infrastructure` untuk menghentikan aplikasi sambil mempertahankan kontainer dan kepemilikan. Gunakan mode dan digest yang sama untuk eksekusi. |
| `omnitron stack runtime <project> <stack>` | Menampilkan detail runtime (kontainer, port) |

Penghentian pemeliharaan khusus aplikasi juga menonaktifkan pelanjutan aplikasi otomatis
dan mempertahankan rilis yang dipilih. Restart backend atau owner tidak menjalankannya
lagi; gunakan `stack start` secara eksplisit. Kedua mode penghentian berbagi izin,
peninjauan, pagar eksekusi, dan tanda terima per node yang sama. Node remote legacy yang tidak dapat
mengonfirmasi retensi akan memblokir persiapan alih-alih menerima fallback yang bersifat destruktif.
Lihat [penghentian stack yang terkonfirmasi](./projects.md#confirmed-stack-stops).

### Setelah restart Docker lokal {#revalidate-local}

Jika kontainer yang sama kembali sehat tetapi generasi teramatinya
berubah, administrator dapat meninjau bukti tersebut pada backend yang sedang berjalan.
Hal ini memerlukan stack lokal terdaftar yang memiliki infrastrukturnya sendiri,
alokasi yang dipertahankan, dan persetujuan startup preserve yang sudah ada.

```bash
omnitron --json stack revalidate sample dev
```

Bandingkan proyek, stack, ID kontainer, dan perubahan pada pratinjau.
Periksa `data.launch` sebelum memutuskan apakah akan mengonfirmasi.

| Apa yang berubah? | `data.launch` | Efek konfirmasi |
| --- | --- | --- |
| Persetujuan masih cocok | `unchanged` | Persetujuan peluncuran tersimpan tetap berlaku saat ini. |
| Hanya observasi native yang berbeda | `renew` | Omnitron memperbarui persetujuan menggunakan observasi tersebut. |
| Peluncuran sebelumnya tidak dapat direproduksi dari bukti baru | `separate-review-required` | Pemantauan menerima observasi baru. Peluncuran tersimpan tetap tidak berubah. |

Jika startup memerlukan peninjauannya sendiri, periksa dengan
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Untuk mengonfirmasi, berikan nilai `data.digest` yang persis sama ke
`omnitron stack revalidate sample dev --review <digest>`. Perintah ini memeriksa
kontainer kembali. Kontainer pengganti atau perubahan owner, konfigurasi,
maupun binding ingress akan memblokir konfirmasi. Kedua langkah ini tidak menjalankan aplikasi,
menyediakan kontainer, memilih rilis, ataupun menjalankan migrasi.

### Memuat ulang modul Lua gateway lokal {#reload-local-gateway}

Pada stack working-tree lokal yang berjalan, dimiliki secara independen, dan memiliki kontainer
gateway yang dipertahankan, administrator dapat meninjau dan memuat ulang satu file
`lua/*.lua` yang sudah ada (mode `0644`) yang berubah di antara dua commit Git 40-karakter
yang berbeda tanpa menghentikan aplikasi atau mengganti kontainer.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Pratinjau membaca kedua commit dari objek Git lokal, memverifikasi bahwa HEAD, indeks Git,
dan file terpasang yang aktif cocok dengan `--to`, memvalidasi keempat mount
gateway read-only (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
dan mengembalikan `operation: "reload"` (atau `"adopt"` ketika muat ulang yang telah dikonfirmasi
sebelumnya hanya menunggu rekonsiliasi monitor) bersama `digest` SHA-256 64-karakter.
Konfirmasi dengan `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Muat ulang menguji konfigurasi OpenResty, mencatat tanda terima niat privat di bawah
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, mengirimkan satu sinyal `HUP`,
menunggu worker pengganti di bawah master yang sama, dan memperbarui persetujuan
start tersimpan hanya ketika `launch` bernilai `renew`. Jika konfirmasi RPC hilang
selama konfirmasi, CLI keluar dengan kode bukan nol disertai `outcome: "unknown"` dan tidak
mencoba ulang secara otomatis; periksa stack dan pratinjau kembali sebelum mengambil tindakan lain.

Untuk stack lokal yang dinonaktifkan, gunakan `--retained-stop <uuid>` dengan penghentian `--keep-infrastructure` yang sedang selesai saat ini (penghentian gateway dingin di mana tidak ada monitor infrastruktur aktif yang berjalan menetapkan `coldGateway: true` pada `stack stop --keep-infrastructure --dry-run` dan memerlukan konfirmasi inventaris independen serta `--review <digest>` eksplisit, dengan mencatat `retainedGatewaySha256`). `--revalidate` dan `--retained-stop` saling eksklusif, dan `--retained-stop` harus berupa UUID v4 huruf kecil. Periksa setiap ID kontainer yang dipertahankan, waktu mulai, dan hash Lua. Pertahankan commit dan UUID penghentian yang sama saat menambahkan `--review <digest>`. Pratinjau dan konfirmasi melaporkan `savedStart: null` dan `launch: "separate-review-required"`. Aplikasi tetap berhenti. Tanda terima gateway tidak mengotorisasi SDK, pencadangan, atau migrasi basis data.

### Memulai ulang dengan infrastruktur yang dipertahankan {#restart-with-preserved-infrastructure}

Untuk rilis yang dipertahankan, periksa startup preservasi sebelum eksekusi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Setelah penghentian yang telah ditinjau, gunakan digest yang dikembalikan untuk startup yang persis sama tersebut:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Startup preservasi memeriksa ulang admisi rilis dan bukti infrastruktur native.
Langkah ini melewati penyediaan, penyiapan, migrasi, unggahan statis, dan penyediaan
lingkungan; ketidakcocokan akan menolak startup. Perubahan runtime atau jalur terpasang
dapat membatalkan digest sebelumnya sehingga memerlukan peninjauan ulang.

`stack stop --keep-infrastructure` secara persisten memilih kebijakan preservasi. Startup
biasa atau autostart tidak dapat menggantinya secara diam-diam dengan rekonsiliasi.
`--infrastructure reconcile` eksplisit merupakan operasi penyediaan, penyiapan, dan
migrasi yang ditinjau secara terpisah. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership)
untuk batas tanggung jawab.

Sebelum startup pertama atau setelah mengubah lingkungan:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Laporan yang sama muncul di bawah **Stacks → Diagnose** di Console. JSON mencakup
`checkedAt`, `durationMs`, `status`, `checks` terstruktur, dan cakupan `deferred`
eksplisit. Kode keluar `0` berarti pemeriksaan prasyarat lolos, kemungkinan dengan
pembuatan/pengunduhan yang direncanakan; `1` berarti ditemukan pemblokir; `2` berarti bukti tidak lengkap
atau permintaan gagal. Pemeriksaan prasyarat yang berhasil tidak mensertifikasi migrasi basis data
atau startup aplikasi. Tidak ada penyediaan atau migrasi yang dilakukan.

Pemeriksaan Docker lokal mencakup kepemilikan kontainer yang dideklarasikan, perubahan spesifikasi,
kesehatan, ketersediaan image dan volume bernama, bind mount, serta konflik port host.
Pemeriksaan host target remote tetap secara eksplisit tidak lengkap; `infra inspect` dan
`node check` menyediakan bukti pelengkap. Konfigurasi proyek adalah konfigurasi yang
dimuat oleh daemon; muat ulang setelah mengedit file konfigurasi proyek.

### Memindahkan stack yang berhenti ke node yang telah ditinjau {#move-a-stopped-stack}

| Perintah | Apa yang ditetapkan |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Menangkap deklarasi deployment portabel pada mesin build yang memenuhi syarat. |
| `omnitron stack review-host-bindings <project> <stack>` | Membaca konfigurasi host publik dan digest unit untuk rilis serta penerima. |
| `omnitron host-config attest <profile>` dan `omnitron host-config receive <ticket>` | Mengatestasi konfigurasi privat terpasang dan mengotorisasi instalasi pasif berumur pendek pada penerima Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Menginstal konfigurasi host yang telah ditinjau menggunakan tiket penerima. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Memeriksa subalamat Monero mainnet yang diterbitkan terhadap dompet menggunakan sidik jari bergaram yang dibaca dari input standar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Meninjau rilis dan penerima dari stack yang berhenti. Memberikan digest yang dikembalikan ke `--review` akan mencatat penempatan tersebut (konfirmasi peluncuran dengan `stack confirm-start --journal-run <ids...>`). |

Keputusan penempatan mengidentifikasi tujuan. Verifikasi kesehatan runtime dan data aplikasi setelah peluncuran. [Siklus hidup rilis](./releases.md)

## Siklus hidup aplikasi {#app-lifecycle}

`omnitron watch` mengontrol pemantauan sumber untuk satu aplikasi. Gunakan `omnitron watch status <app>` untuk memeriksa pendaftarannya (mencetak `Source build <state> · attempt <N> · accepted <N|none>` jika tersedia), `omnitron watch suspend <app>` untuk menahannya saat proses berjalan, dan `omnitron watch resume <app> <receipt>` untuk memulihkan pendaftaran tersebut guna menangani perubahan berikutnya.

Perintah-perintah ini menerima argumen `[app]`. Tanpa argumen aplikasi, perintah akan beroperasi pada **semua** aplikasi yang dikelola.

`start`, `stop`, dan `restart` hanya menghasilkan keluaran teks serta menolak `--json` dan `OMNITRON_OUTPUT=json` sebelum memulai tindakan. Gunakan `omnitron list --json` untuk pemantauan terstruktur atas status aplikasi yang dihasilkan.

| Perintah | Efek |
| ------- | ------ |
| `omnitron start [app]` | Memulai aplikasi bernama tertentu melalui daemon yang sedang berjalan. Start di seluruh armada juga dapat memulai daemon yang berhenti. |
| `omnitron stop [app] [-f]` | Menghentikan aplikasi yang dipilih. Berikan `--force` untuk meminta penghentian paksa. |
| `omnitron restart [app]` | Hentikan + mulai |
| `omnitron reload [app]` | Memuat ulang turunan yang disupervisi secara berurutan untuk aplikasi bootstrap bernama tertentu, dan berhenti pada kegagalan turunan pertama, perubahan identitas, atau batas waktu kesehatan 30 detik. Aplikasi klasik akan dimulai ulang. Perintah massal saat ini memanggil mulai ulang penuh. |

Gunakan nama aplikasi lengkap seperti `omnitron start project/test/api` atau `omnitron stop project/test/api` untuk membatasi permintaan ke satu grup proses. Aplikasi yang sudah ada menggunakan definisi peluncuran terdaftarnya, termasuk setelah pemuatan ulang proyek. Nama pendek yang dipakai bersama oleh dua stack mengharuskan operator memilih nama lengkapnya. Ketika handle terdaftar tidak ada, start dan restart menerima deklarasi dari proyek dan stack yang cocok. Jika start bernama tertentu tidak dapat menjangkau daemon, perintah keluar dengan galat. Memulai daemon dengan `omnitron up` juga dapat memulai stack yang dikonfigurasi. Gunakan `omnitron stop all` untuk menargetkan setiap aplikasi yang dikelola. Operasi ini memerlukan daemon yang responsif. Selalu konfirmasikan status aplikasi yang teramati dengan `omnitron list --json` setelah muncul pesan daemon tidak tersedia atau koneksi terputus, alih-alih mencoba ulang secara membabi buta. Gunakan `omnitron down` untuk mematikan daemon secara eksplisit.

`stop` bernama tertentu mengontrol grup proses saat ini; perintah ini **tidak** menyimpan pengecualian aplikasi secara persisten dalam stack yang diaktifkan. Pemulaian stack berikutnya atau pemulihan boot dapat memulai kembali aplikasi tersebut. Jangan gunakan tanda terima penghentian yang berhasil sebagai jaminan bahwa port atau identitas beban kerja tetap tersedia untuk penggantinya. `stack stop` mencatat intensi tahan lama untuk **seluruh stack**; ini bukan pengganti untuk mengecualikan satu aplikasi sementara aplikasi saudaranya tetap aktif. [Kontrak pemilik terlingkup](./backend-handoff.md#owner-compatibility) menyediakan pembatas tingkat rendah, tetapi siklus hidup publik per aplikasi belum mengekspos jaminan tersebut.

## Informasi {#information}

| Perintah | Efek |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Satu baris per aplikasi, lalu satu per proses topologi |
| `omnitron status` | Ringkasan seluruh daemon (aplikasi, waktu aktif, leader, infrastruktur) |
| `omnitron config [--json]` | Mencetak konfigurasi ekosistem yang terselesaikan |
| `omnitron init [--force]` | Menulis starter di direktori saat ini. Menimpa konfigurasi yang ada memerlukan konfirmasi atau `--force` eksplisit. |
| `omnitron init --existing --check` | Pratinjau deklarasi kerangka kerja dan konfigurasi untuk paket atau workspace yang sudah ada. |
| `omnitron init --existing` | Menulis konfigurasi aplikasi dan stack kosong untuk pendaftaran. |

Membatalkan perintah konfirmasi penimpaan dengan Ctrl+C mempertahankan konfigurasi yang ada dan keluar dengan status `130`. Penggantian non-interaktif memerlukan `--force`. Mulai Omnitron 0.4.15, `--automation`, `--database`, dan `--service` memilih kapabilitas independen untuk [starter proyek](./projects.md#choose-a-project) baru. Untuk workspace yang sudah ada, ikuti [panduan pendaftaran](./projects.md#bring-an-existing-project).

**Membaca baris turunan dari `omnitron list`.** Setiap baris yang diindentasi adalah satu entri dari topologi proses aplikasi, dan dua kolomnya menyampaikan sesuatu yang tidak dapat dijelaskan oleh satu angka saja.

Entri pool — yang mendeklarasikan `instances > 1` — menjalankan beberapa proses dan barisnya mencetak salah satu PID-nya, sehingga juga mencetak jumlah worker aktifnya: `transform (worker) ×2`. Ketika jumlah tersebut menyimpang dari apa yang dideklarasikan topologi, nilainya ditampilkan sebagai `×1/2` dalam warna kuning; `doctor` melaporkan penyimpangan yang sama sebagai temuan.

`RST` menampilkan `-`, bukan `0`, ketika tidak ada yang menghitung mulai ulang baris tersebut. Supervisor menyimpan hitungan mulai ulang per turunan, dan pool bukanlah turunan supervisor, sehingga untuk baris pool jawaban yang jujur adalah bahwa nilainya tidak dilacak. `0` akan membuat "tidak pernah dimulai ulang" dan "tidak dihitung" tampak identik.

`UPTIME` adalah waktu aktif proses yang PID-nya dicetak pada baris tersebut — bukan waktu aktif aplikasi. Turunan yang dimulai ulang satu jam lalu di bawah aplikasi yang sudah berjalan selama seminggu akan terbaca satu jam.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Perintah ini menggunakan kolektor terbatas yang sama dengan Console **System**. Node bernama tertentu dikueri melalui mesh terautentikasi. JSON menyertakan target, waktu pengumpulan, kelengkapan, dan snapshot lengkap. Periksa `snapshot.unanswered` untuk kegagalan per kolektor. Kode keluar 1 menunjukkan pembacaan tidak tersedia, usang, atau parsial, atau jam host yang terlalu jauh ke depan. JSON tersebut tetap memuat setiap pengukuran yang berhasil.

Pemulaian stack juga mengekspos hasilnya dalam JSON. `outcome: "confirmed"` mensyaratkan stack berjalan, setiap aplikasi yang dilaporkan daring, dan tidak ada infrastruktur atau node yang hilang. Balasan parsial menyertakan sumber daya yang terdampak dan menetapkan kode keluar 1. Batas waktu transpor membuat hasil tetap belum terkonfirmasi. Periksa stack dan riwayat deployment sebelum mengulangi permintaan.

## Pemantauan {#monitoring}

Mode residen menggunakan layanan guardian pemilik dan backend yang independen. Lihat [penggantian backend](./backend-handoff.md#independent-os-supervision) untuk persiapan, pemulihan crash, cakupan sistem, dan batasan kegagalan pemilik.

### `omnitron logs [app]` {#omnitron-logs-app}

Ikuti log secara langsung. Hilangkan `[app]` untuk membaca log milik daemon sendiri.

| Opsi | Efek |
| ------ | ------ |
| `-f, --follow` | Mengalirkan entri baru |
| `-n, --lines <N>` | Menampilkan N entri terakhir (bawaan `50`) |
| `-l, --level <lvl>` | Tingkat keparahan minimum untuk `trace`, `debug`, `info`, `warn`, `error`, atau `fatal`. Gunakan `unknown` atau level yang ditentukan aplikasi untuk kecocokan persis. |
| `-g, --grep <pattern>` | Memfilter berdasarkan regex pesan |
| `--file` | Membaca dari berkas log (fallback otomatis saat daemon luring) |
| `--status` | Menampilkan status penangkapan lokal, antrean tahan lama, dan komit basis data |
| `--node <name-or-id>` | Membaca rekaman tereplikasi dari satu node jarak jauh terdaftar; tidak pernah melakukan fallback ke berkas lokal |

Gunakan handle aplikasi lengkap untuk diagnostik produksi:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` menyelesaikan nama node atau awalan ID unik melalui registri dan menggunakan kontrak `OmnitronLogs.streamLogs` yang sama dengan Console. `--node` dan `--file` saling meniadakan. Hilangkan `--node` untuk mesin lokal. Keluaran JSON mencatat sumber dan node; hasil kosong tidak memastikan bahwa tidak ada permintaan yang terjadi.

### `omnitron monit` {#omnitron-monit}

Dasbor terminal interaktif yang menampilkan status per proses secara langsung, CPU, memori RSS, dan hitungan mulai ulang. Tekan `q` untuk keluar; menolak `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Laporan kesehatan komposit daemon dan aplikasi dari indikator `titan-health`. Hilangkan `[app]` untuk ringkasan daemon lengkap; mendukung `--json` dan keluar dengan nilai bukan nol saat status keseluruhan menurun atau tidak sehat.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot CPU, memori, latensi, penghitung RPC, dan konfirmasi penyimpanan metrik (`storage.status`) saat ini. Mendukung `--json`.

| Opsi | Efek |
| --- | --- |
| `--local-postgres-waits` | Memeriksa tunggu agregat, penghitung tabel, `databaseBytes` seluruh basis data, ukuran relasi (`metrics_samples`, `logs`, `sync_ingested`), serta ukuran/pemindaian indeks `metrics_samples` menggunakan profil PostgreSQL control-plane lokal |

### `omnitron telemetry reset` {#telemetry-reset}

Administrator dapat mereset metrik dan log operasional secara terpisah di CLI atau Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administrator dapat mempratinjau ukuran riwayat yang dipilih dengan `--dry-run` (bawaan). `--scope` menerima `metrics`, `logs`, atau `both`. `--review` dan `--receipt` memerlukan UUID v4 huruf kecil dan tidak dapat digabungkan satu sama lain maupun dengan `--dry-run`; flag `--scope`, `--review`, atau `--receipt` yang duplikat dan argumen posisional berlebih akan ditolak. Reset menghapus riwayat tersebut secara permanen untuk semua aplikasi di basis data PostgreSQL pengendali (`public.metrics_samples` dan/atau `public.logs`), termasuk salinan yang disinkronkan. Rekaman audit, tanda terima sinkronisasi, berkas log, cadangan, dan basis data jarak jauh tetap utuh. Entri yang diantrekan atau entri baru dapat muncul setelah reset.

Konfirmasikan satu kali dengan `--review <uuid>` pada sesi dan cakupan yang sama dalam dua menit. Kegagalan validasi pra-mulai melaporkan `outcome: "not-started"`. Jika respons konfirmasi hilang, CLI keluar dengan status `1` dan mengembalikan `{ scope, outcome: "unknown", receiptCommand }`; periksa `--receipt <uuid>` dengan cakupan yang sama alih-alih mengulangi reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Memeriksa kesehatan yang dilaporkan aplikasi, kesiapan yang dideklarasikan, dan ketersediaan HTTP/TCP. Proses yang hidup atau HTTP 200 tidak dapat menimpa pemeriksaan aplikasi yang gagal. Tanpa nama aplikasi, menyertakan setiap aplikasi lokal dan infrastruktur stack yang dideklarasikan.

Gunakan `omnitron --json health-check [app]` untuk laporan terstruktur yang sama. Mode manusia maupun JSON keluar dengan status 1 saat ada pemeriksaan yang menurun atau tidak sehat; keluaran JSON tetap mempertahankan setiap pemeriksaan individual beserta alasannya.

### `omnitron discover` {#omnitron-discover}

Memindai kontainer Docker lokal dan host SSH terdaftar melalui `OmnitronDiscovery.scanAll` untuk menampilkan proses dan kontainer yang dikelola Omnitron yang belum dilacak di registri. Berguna saat mengadopsi armada yang sudah ada.

## Penskalaan {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Mengubah ukuran satu pool proses yang dideklarasikan pada aplikasi bootstrap yang sedang berjalan. Nama proses wajib diisi; aplikasi klasik dan proses singleton tidak dapat diubah ukurannya. Jumlahnya harus berupa bilangan bulat aman yang positif. Pool tetap menerima nilai 1 hingga `maxInstances` yang dikonfigurasi (atau ukuran yang dideklarasikan jika tidak ada maksimum yang dikonfigurasi). Pool otomatis mempertahankan ukuran awal yang dideklarasikan sebagai minimum dan menggunakan maksimum yang dikonfigurasi, atau empat kali ukuran awalnya jika dihilangkan.

Ini mengubah keanggotaan runtime hingga mulai ulang. Hal ini tidak menulis ulang konfigurasi aplikasi; mulai ulang mengembalikan ukuran yang dideklarasikan, dan penskalaan otomatis tetap aktif. Hasilnya melaporkan jumlah yang teramati pada pool yang dipilih. Untuk agen, `omnitron --json scale <app> <count> --process <name>` mengembalikan permintaan, pengamatan, dan `lifetime: "until-restart"`. Jika permintaan yang dikirim melewati batas waktu atau hasilnya tidak diketahui, periksa pool tersebut sebelum mencoba ulang.

Pemilik harus mengiklankan `processPoolResize@1`. Pemilik versi lama menolak permintaan tanpa mengubah aplikasi. Memperbarui backend saja tidak menambahkan kapabilitas ini ke pemilik yang sedang berjalan.

## Diagnostik {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Satu pemindaian menyeluruh atas seluruh instalasi, melaporkan masalah beserta
bukti yang mengidentifikasinya dan perintah yang memperbaikinya.

Perintah ini membaca database secara langsung alih-alih melalui daemon,
karena daemon yang skemanya telah hilang tetap dapat menjawab RPC
dengan baik.

**Yang diperiksa.** Setiap `id` temuan diawali dengan area asalnya,
sehingga tabel berikut merupakan daftar yang sama dengan yang digunakan dalam output:

| Area | Yang diperiksa |
| ---- | ---------------- |
| `daemon` | Apakah daemon merespons, seberapa cepat, apakah baru saja restart, dan apakah sedang mengagregasi metrik |
| `app` | Aplikasi terkelola beserta sub-prosesnya, serta port yang diklaim dibandingkan dengan port tempat aplikasi merespons |
| `disk` | Ruang kosong pada filesystem instans serta kesehatan Linux RAID atau NVMe. [Periksa peringatan penyimpanan](./diagnostics.md#host-storage-health). |
| `infra` | Kontainer infrastruktur, kesegaran probe native-nya (`infra.health-probe`), margin kapasitas penyimpanan/MinIO dan cakupan kebijakan job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), port yang dipublikasikan, serta kontainer yang terlepas dari stack |
| `db` | Keterjangkauan, tabel yang dibutuhkan daemon, migrasi yang tertunda, serta ukuran/bloat tabel pada `public.logs` dan `public.metrics_samples` (termasuk usia baris tertua dan panduan untuk pratinjau `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sumber yang lebih baru daripada output build-nya, sumber yang belum pernah di-build, dan daemon yang lebih lama daripada build yang sedang dijalankannya |
| `webapp` | Apakah konsol sedang disajikan dan apakah proxy-nya menjangkau daemon |
| `logs` | Satu pesan yang mendominasi error hari itu; pengulangan yang mendominasi sementara tidak ada satu pesan pun yang mendominasi; baris yang disimpan dua kali; operasi yang dicoba ulang tanpa batas |
| `alerts` | Aturan peringatan yang diaktifkan tetapi ekspresinya tidak pernah dapat terpicu |
| `metrics` | Apakah ada pembacaan CPU atau memori yang masuk sama sekali |
| `project` | Konfigurasi setiap proyek terdaftar, dibaca langsung dari file alih-alih dari daemon |
| `auth` | Metode RPC mana yang merespons tanpa kredensial, dan apakah daemon dapat dijangkau dari luar host ini |
| `doctor` | Pemeriksaan yang gagal karena masalahnya sendiri, sehingga celah pemeriksaan tidak pernah luput tanpa pemberitahuan |

| Opsi | Efek |
| ------ | ------ |
| `--json` | Output yang dapat dibaca mesin (lihat di bawah) |
| `--volumes-only` | Periksa volume yang ter-mount sesuai permintaan (dikelompokkan berdasarkan sidik jari socket, perangkat, dan ID filesystem, serta mendeteksi `capacityVaries`) |
| `--compare-volumes <file>` | Bandingkan pengamatan volume yang ter-mount saat ini dengan snapshot JSON `--volumes-only` yang tersimpan |
| `--storage-job <file>` | Periksa JSON `StorageJobPolicy` lokal (`<= 128 KiB`, dimiliki pemanggil, tanpa link/izin tulis grup/world; saling eksklusif dengan `--compare-volumes`) terhadap `OmnitronInfra.observeStorage()` tanpa mencadangkan ruang atau memverifikasi penulisan (`data.jobCoverage`, `writeVerified: false`, temuan `infra.storage-job` jika cakupan tidak lengkap) |

Kode keluar adalah `1` apabila ada temuan dengan tingkat keparahan `error`, sehingga
perintah ini dapat berfungsi sebagai gerbang CI.

**Arti "no problems found".** Pemeriksaan yang tidak dapat dijalankan
dilaporkan secara terpisah dari pemeriksaan yang berjalan dan tidak menemukan apa pun:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Database yang tidak dapat dijangkau menggagalkan lima pemeriksaan sekaligus dan
daemon yang tidak merespons menggagalkan tujuh pemeriksaan. Tanpa bagian tersebut,
celah pemeriksaan yang senyap dan hasil yang bersih akan tercetak sama persis, padahal keduanya mengarahkan
operator ke arah yang berlawanan.

Dalam `--json`, pembedaan yang sama berupa dua field:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` berarti "tidak ada yang ditemukan"; `complete` berarti "semuanya telah
diperiksa". Gerbang yang hanya membaca `ok` tidak dapat membedakan instalasi yang sehat
dari instalasi yang belum diperiksa.

Temuan membawa `id` yang stabil — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, dan seterusnya. Entri `skipped` menyebutkan id
yang akan dilaporkan oleh pemeriksaannya, atau `prefix.*` jika satu pemeriksaan
melaporkan beberapa temuan.

`project.config-unloadable` penting untuk diketahui sebelum Anda
membutuhkannya: daemon menolak untuk mulai dengan konfigurasi yang tidak dapat dimuatnya,
alih-alih berjalan tanpa aplikasi sama sekali, sehingga temuan ini menunjukkan hal yang sama dengan
pesan kegagalan `omnitron up` di direktori proyek tersebut. Pemeriksaan ini
membaca file secara langsung alih-alih bertanya kepada daemon, karena
daemon yang menyimpan konfigurasi yang dimuat beberapa jam lalu tidak dapat memberi tahu Anda bahwa
file tersebut telah diedit setelahnya.

### `omnitron storage roots` {#omnitron-storage-roots}

Pratinjau atau simpan identitas filesystem lokal instans (`device` + `inode`) untuk
reservasi batch penyimpanan controller opsional (dapat di-seed melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Tambahkan `--native` untuk menargetkan host lokal native secara langsung. Pada master
daemon terkelola dengan root virtual yang dikonfigurasi, root ini juga mengaktifkan
[perlindungan cadangan metrik controller](./observability.md#virtual-host-reserve-protection).
Lihat [Root penyimpanan dan reservasi batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostik mendalam untuk sebuah aplikasi — layanan yang diekspos, rincian
memori, dan permintaan yang tertunda.

| Opsi | Efek |
| ------ | ------ |
| `--graph` | Render grafik dependensi DI langsung alih-alih memori/layanan |
| `--format <mermaid|dot|json>` | Format grafik (default `mermaid`) |
| `--focus <token>` | Batasi grafik ke satu token + closure-nya |
| `--direction <ancestors|descendants|both>` | Arah closure (default `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Panggil metode RPC pada aplikasi terkelola:

```bash
omnitron exec api users findById u_42
```

Argumen di-parse sebagai JSON jika terlihat seperti JSON, atau sebagai
string jika tidak.

### `omnitron env <app>` {#omnitron-env-app}

Tampilkan variabel lingkungan yang telah diresolusi untuk sebuah aplikasi (setelah menggabungkan
override proyek, stack, dan per-aplikasi) dengan nilai rahasia disamarkan secara default. Mendukung
`--json`.

| Opsi | Efek |
| --- | --- |
| `--reveal` | Tampilkan nilai rahasia dalam teks biasa (khusus `admin`; memanggil `OmnitronDaemon.revealEnv` dan mencatat entri di jejak audit) |

## Daemon jarak jauh {#remote-daemons}

Gunakan [pemeriksaan peran dan proses](#check-a-running-node) yang sama untuk node lokal dan jarak jauh.

| Perintah | Efek |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Daftarkan remote (port default `9700`) |
| `omnitron remote remove <alias>` | Batalkan pendaftaran |
| `omnitron remote list` | Daftar remote yang terdaftar |
| `omnitron remote status <alias\|uuid> [--health]` | Periksa peran yang berjalan, pengamatan pemilik, dan proses aplikasi berdasarkan alias atau UUID node terdaftar yang persis (sertakan `--health` untuk menyertakan kesehatan daemon/aplikasi saat ini dengan kode kegagalan yang dibatasi) |

## Operasi fleet {#fleet-operations}

Agregasi di seluruh remote (dan daemon lokal).

| Perintah | Efek |
| ------- | ------ |
| `omnitron fleet status` | Status di seluruh fleet |
| `omnitron fleet health` | Kesehatan di seluruh fleet |
| `omnitron fleet metrics` | Metrik teragregasi di seluruh fleet |
| `omnitron fleet list` | Daftar anggota fleet beserta kesegaran heartbeat dan revisi penahanan penempatan (placement-hold) aktif |
| `omnitron fleet drain <member-id> [--apply]` | Pratinjau (default) atau terapkan penahanan penempatan endpoint persis; proses yang berjalan tetap aktif |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pratinjau atau hapus penahanan penempatan saat anggota memiliki heartbeat yang segar (`<= 30s`) dan revisi yang cocok |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pratinjau atau hapus penahanan penempatan pada anggota yang offline dan tandai sebagai offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifikasi kumpulan aset statis lokal yang sebelumnya dipublikasikan terhadap byte permintaan dan tanda terima yang disematkan |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Amati transisi sistem Linux langsung dan pratinjau boot rollback yang tersimpan tanpa menghentikan beban kerja |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Jalankan atau periksa transisi sistem Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` memerlukan `--review <sha256>` dari digest tanda terima `runtime update status --journal` yang diterima host untuk merekonsiliasi instalasi langsung yang diselesaikan secara independen pada rencana schema-5 yang belum dicoba |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Segel persiapan Linux langsung yang belum dikonfirmasi melalui operator terverifikasi independen tanpa memulai penggantian |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Selesaikan atau periksa instalasi penerima pasif yang belum terselesaikan menggunakan inspektur terinstal yang independen |
| `omnitron fleet rollout user-enrollment <file>` | Periksa pengelola pengguna Linux yang terdaftar secara read-only sebelum menyusun `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Tempatkan atau periksa arsip operator pengelola pengguna Linux yang telah ditinjau tanpa aktivasi |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Amati pengelola pengguna Linux terdaftar dan kembalikan rencana untuk persetujuan terpisah |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Kirimkan rencana pengelola pengguna yang telah ditinjau ke penerima terdaftarnya tanpa menerapkannya |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Eksekusi sekali (`execute`) atau amati (`observe`) perintah pengelola pengguna yang telah disetujui secara persis |

Untuk sistem Linux terdaftar, ikuti [pengiriman dan transisi](./cluster.md#linux-system-delivery).
Untuk aset aplikasi, lihat [staging dan publikasi gateway](./releases.md#prepare-gateway).

## Cluster (pemilihan pemimpin) {#cluster-leader-election}

| Perintah | Efek |
| ------- | ------ |
| `omnitron cluster status` | Otoritas terkonfirmasi, alasan, kesegaran lease, epoch, dan operasi yang dibatasi penerima (recipient-fenced). Mendukung `--json` |
| `omnitron cluster step-down` | Lepaskan lease saat ini sebagai administrator |

Operasi cluster memerlukan `cluster.enabled: true` dalam
konfigurasi daemon.

## Rahasia (terenkripsi saat tersimpan) {#secrets-encrypted-at-rest}

| Perintah | Efek |
| ------- | ------ |
| `omnitron secret set <key>` | Menyimpan rahasia menggunakan input terminal tersembunyi atau stdin |
| `omnitron secret set <key> --stdin` | Input stdin eksplisit untuk otomatisasi |
| `omnitron secret get <key>` | Membaca rahasia yang telah didekripsi |
| `omnitron secret list` | Menampilkan semua kunci (nilai disembunyikan) |
| `omnitron secret delete <key>` | Menghapus rahasia |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Mewujudkan atau merotasi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` secara atomik (`0600` di dalam `0700`) dari satu rahasia JSON brankas `{ "user", "password" }` untuk [pemeriksaan kesehatan JSON-RPC berbatas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` terhubung ke controller lokal aktif yang dipilih,
melakukan satu pembacaan brankas, memvalidasi `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) dan
token kredensial ASCII yang dapat dicetak (menolak `"`, `#`, `\`, dan `:` pada `user`),
menserialisasi penulis bersamaan melalui direktori staging `.{name}.pending` dengan izin `0700`,
melakukan `fsync` pada file dan direktori induknya, serta mengganti nama `health.netrc`
ke tempatnya secara atomik. Perintah ini menolak symlink, hardlink, file tidak terkelola, mode/UID yang salah, atau
ukuran > 4096 byte; penulis yang terhenti di tengah jalan meninggalkan `.{name}.pending` yang memblokir
sinkronisasi baru hingga operator memverifikasi proses telah keluar dan membersihkan staging. Mount direktori
induk sebagai read-only ke dalam container daripada mengikat file secara langsung.

Daemon menyimpan amplop terenkripsi di penyimpanan state SQLite miliknya; `~/.omnitron/secrets.enc`
yang lama merupakan sumber migrasi warisan. Daemon yang sedang berjalan memiliki
hak tulis ke brankas. Penulisan RPC yang ditolak tidak pernah beralih ke pengubahan file secara langsung.

Kosongkan nilai untuk memasukkannya tanpa echo di terminal, atau kirimkan dari sumber
yang aman melalui stdin. Input dibatasi hingga 64 KiB; satu LF atau CRLF di akhir akan dihapus.
Input kosong serta sumber posisional/`--stdin` yang saling bertentangan akan ditolak. Nilai posisional
tetap kompatibel, tetapi memunculkan peringatan karena riwayat shell dan argumen
proses dapat mengeksposnya. `secret get` sengaja mencetak nilai tersebut; gunakan
hanya jika keluaran itu memang diinginkan.

Simpan referensi di dalam konfigurasi proyek, misalnya
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referensi membatasi
aplikasi mana yang menerima nilai tersebut. Jangan menaruh kredensial di file sumber,
bundel frontend, atau argumen perintah. Enkripsi saat tersimpan tidak menghilangkan
keharusan untuk melindungi frasa sandi brankas, cadangan state, dan akun host.

Deployment jarak jauh mengirimkan konfigurasi yang sudah diselesaikan dan lingkungan migrasi melalui
kanal stdin SSH milik Xec, bukan menyematkan kredensial di argumen perintah.
Lease deployment yang ada tetap memagari operasi tersebut. Konfigurasi node
diwujudkan dalam file privat (0600) agar aplikasi dapat melakukan restart secara independen
dari controller; administrator host tersebut dapat membacanya. Keluaran migrasi
menggunakan penyunting diagnostik bersama, tetapi aplikasi tetap harus menghindari pencetakan
nilai rahasia itu sendiri. Migrasi yang gagal atau terhenti tidak dicoba ulang secara otomatis:
periksa ledger-nya sebelum memutuskan apakah akan menjalankannya lagi.

## Deployment {#deployment}

### Deployment proyek — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` mengeksekusi pipeline deployment satu langkah yang terdaftar
(diperiksa terhadap `OMNITRON_DEPLOYMENT_TARGET` — lihat
[Verifikasi tanda terima deployment](./releases.md#deployment-target)) atau penggantian rilis
imutabel asli yang telah ditinjau:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Anda juga dapat men-deploy atau mengembalikan rilis yang sudah dibangun secara langsung melalui
`omnitron stack start <project> <stack> --release <id>`. Kembali ke rilis sebelumnya
menggunakan alur kerja tinjauan yang sama dengan ID sebelumnya. Untuk stack lokal,
lihat [Sematkan stack lokal](./releases.md#pin-a-local-stack).

`omnitron deploy app` dan `omnitron rollback` dipertahankan sebagai perintah penolakan: keduanya keluar
dengan kode bukan nol tanpa mengubah aplikasi karena jalur per-aplikasi yang lama
tidak dapat memasang versi yang diminta maupun memulihkan artefak sebelumnya.
Mutasi RPC yang sesuai juga menolak sebelum perubahan database atau proses terjadi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Membangun artefak aplikasi tanpa mengirim atau memulainya. Untuk membangun rilis
dengan commit sumber, manifes, dan gate, gunakan `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Menampilkan alamat onion layanan tersembunyi Tor untuk setiap container Tor di mesin ini,
atau mempersempit ke satu `[project]` dan `[stack]`. Mendukung flag global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Mengelola container infrastruktur (Postgres / Redis / MinIO /
kustom) yang diprovisikan sesuai `omnitronConfig.infrastructure` masing-masing aplikasi.

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan dan memulai semua layanan infrastruktur |
| `omnitron infra down` | Menghapus container yang dimiliki oleh konfigurasi standalone saat ini dan mempertahankan volumenya. Opsi lama `--volumes` ditolak. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Memeriksa host ini, atau menyelesaikan stack terdaftar dan menampilkan container lokal atau observasi per-node jarak jauhnya. [Membaca inventaris](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Melihat log untuk satu atau semua layanan infrastruktur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis di database yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Dengan `--stack`, meninjau (`--dry-run`), mengeksekusi (`--review` + `--request-id` setelah menghentikan aplikasi dengan `--keep-infrastructure`), atau memeriksa (`--status`) migrasi melalui pemilik stack terdaftar (`OmnitronProject`); tambahkan `--release <id> --ledger <file>` untuk migrasi rilis lokal yang telah disiapkan dengan ledger per-program. Tanpa `--stack` pada ekosistem standalone, menjalankan skrip workspace `pnpm run migrate` sesuai urutan dependensi. Lihat [Migrasi database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang container yang dimiliki menggunakan volume yang sudah ada. |

Mutasi infrastruktur langsung memerlukan instalasi standalone. Untuk proyek yang mendeklarasikan stack bernama, gunakan siklus hidup proyek dan stack untuk memprovisikan atau menghapus container. Node yang terdaftar memerlukan penerimaan melalui protokol siklus hidup cluster. Operasi container langsung memverifikasi kepemilikan dan menggunakan ID Docker yang teramati sebelum penghapusan.

## Pipeline (otomatisasi Xec) {#pipelines-xec-automation}

| Perintah | Efek |
| ------- | ------ |
| `omnitron pipeline check <file>` | Memvalidasi definisi JSON dan graf dependensinya secara offline |
| `omnitron pipeline list` | Menampilkan semua pipeline |
| `omnitron pipeline show <id>` | Memeriksa satu definisi dan revisinya saat ini |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Membuat definisi JSON, atau mengganti revisi yang telah ditinjau tanpa menimpa suntingan bersamaan |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Menyimpan permintaan yang telah ditinjau secara stabil tanpa mengeksekusinya |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Mengklaim dan memulai permintaan yang telah disiapkan satu kali |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Melanjutkan checkpoint yang telah ditinjau tanpa memutar ulang pekerjaan yang sudah selesai |
| `omnitron pipeline reconcile <runId>` | Memeriksa tanda terima peluncuran jarak jauh tanpa mengirim pekerjaan baru |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Membaca revisi saat ini dan mengirimkannya untuk dieksekusi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Memeriksa langkah, percobaan, status, keluaran yang dipertahankan, dan verifikasi tanda terima shell opsional |
| `omnitron pipeline cancel <runId>` | Meminta pembatalan dan menunggu eksekusi yang dimiliki selesai |

Semua metode RPC pipeline memerlukan `admin`. Parameter adalah data, bukan substitusi sumber. Eksekusi yang gagal, dibatalkan, dan terhenti menghasilkan kode keluar perintah status bukan nol. Lihat [Otomatisasi Xec](./automation.md) untuk definisi, batasan, dan perilaku pemulihan.

## Pencadangan {#backups}

| Perintah | Efek |
| ------- | ------ |
| `omnitron backup create [database]` | Mencadangkan satu basis data, atau setiap basis data stack yang disediakan secara lokal jika tanpa argumen |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Mengambil isi objek saat ini dari satu bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Mengambil identitas onion dari satu stack |
| `omnitron backup full` | Mengunjungi basis data stack, bucket MinIO yang dideklarasikan, kunci Tor, dan status daemon di host ini |
| `omnitron backup list` | Menampilkan daftar cadangan beserta ID, stack, target, dan bucket-nya |
| `omnitron backup restore <id>` | Memulihkan ke sumber asal yang tercatat |
| `omnitron backup schedule <target> <cron>` | Menjadwalkan satu basis data, `all` basis data, atau eksekusi `full` |
| `omnitron backup schedules` | Menampilkan jadwal yang dikonfigurasi, hasil terbarunya, dan jadwal berjalan berikutnya |
| `omnitron backup unschedule <target>` | Menghapus jadwal |

Untuk mengecualikan satu basis data lokal dari eksekusi berulang `all` atau `full`, konfigurasikan
[pengecualian basis data terjadwal](./configuration.md#scheduled-database-exclusions)
pada daemon yang memiliki jadwalnya. `omnitron backup schedules` mengidentifikasi
basis data yang hanya tersedia untuk pencadangan manual. Keluaran JSON-nya mencakup
`scheduledDatabaseExclusions` yang dimuat dan `excludedDatabases` untuk setiap eksekusi. Perintah manual
`omnitron backup create catalog/dev/cache` tetap mencadangkan basis data yang dipilih.

Gunakan proyek dan stack secara eksplisit untuk pencadangan sumber daya. Infrastruktur yang dipertahankan
saat penulis aplikasi dihentikan tetap dapat dialamatkan. Daemon memverifikasi
kepemilikan kontainer dan menggunakan ID-nya yang tidak dapat diubah. Indeks arsip mencatat
proyek, stack, dan bucket; proses pemulihan menolak sumber asal yang tidak tersedia alih-alih
memilih stack lain. Arsip lama tanpa metadata asal memerlukan tepat
satu target lokal yang memenuhi syarat. Arsip objek lama merujuk ke bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Pembuatan dan pemulihan memerlukan peran administrator. Klien CLI dan Console berbagi
kontrak Netron `OmnitronBackups`; `createArtifactBackup` menerima
`{ project, stack, kind: 'storage-objects', bucket }` atau
`{ project, stack, kind: 'tor-keys' }`.

Eksekusi `full` melaporkan setiap target secara independen, termasuk inventaris bucket yang
tidak dideklarasikan dan kegagalan. Proses ini mencakup sumber daya yang disediakan pada daemon penerima;
proses ini tidak secara otomatis menghubungi daemon jarak jauh. Inventaris bucket MinIO berasal
dari `buckets` yang dideklarasikan oleh stack. Pengambilan artefak secara eksplisit dapat menyebutkan
bucket lain pada layanan yang sama yang telah disediakan.

Konten objek dialirkan melalui pipeline pencadangan bersama dengan konkurensi terbatas.
Setiap operasi memiliki direktori kredensial privat sendiri; kredensial tidak muncul dalam
argumen perintah host. Snapshot hanya dipublikasikan setelah transfer dan validasi arsip
selesai. Perubahan inventaris selama penyalinan, nama objek yang tidak didukung, dan nama
yang bertabrakan pada sistem berkas portabel menyebabkan kegagalan eksplisit.

Arsip objek ini mempertahankan byte saat ini, bukan riwayat versi S3, kebijakan,
metadata objek, atau tag. Eksekusi penuh bukan merupakan snapshot atomik lintas layanan.
Hentikan sementara operasi tulis saat konsistensi aplikasi diperlukan. Pemulihan menimpa
kunci yang diarsipkan, membiarkan kunci lainnya tetap utuh, dan memerlukan bucket yang sudah ada. Jika pemulihan
terganggu, rekonsiliasi tujuan sebelum melanjutkan operasi tulis.

Dump basis data menggunakan berkas staging privat dan satu batas waktu untuk proses lokal,
kompresi, penulisan berkas, dan publikasi. Anggaran waktu transfer basis data bawaan adalah
30 menit per dump atau pemulihan. Konfigurasikan pada setiap daemon, seperti yang dijelaskan dalam
[kebijakan pencadangan basis data](./configuration.md#database-backup-policy). Tujuan
dibuat secara eksklusif; berkas yang sudah ada tidak pernah ditimpa. Isi berkas dan
direktori induknya disinkronkan sebelum publikasi yang berhasil diakui. Jika publikasi
atau pengindeksan tidak dapat dikonfirmasi, tujuan yang sudah lengkap tetap dipertahankan dan pesan galat
menyebutkan nama berkas serta ketidakpastian tersebut. Periksa jalur tersebut dan indeks pencadangan sebelum
mengulangi operasi.

Catatan `.meta.json` historis hanya dihapus setelah indeks SQLite mengonfirmasi
identitas dan metadata yang sama secara persisten. Galat basis data, catatan yang berkonflik, atau
kegagalan penghapusan berkas akan mempertahankan sumbernya untuk percobaan ulang nanti. Hal ini melindungi indeks;
hal ini tidak memverifikasi bahwa arsip dapat memulihkan data aplikasinya.

Permintaan yang gagal, pengambilan parsial, dan eksekusi pengambilan yang kosong mengembalikan status keluar CLI
bukan nol. Mutasi pemulihan dan jadwal memerlukan konfirmasi positif.
Perintah baca membedakan data diagnostik yang hilang dari indeks yang kosong dan tetap
menampilkan stack yang belum tercakup saat tidak ada cadangan atau jadwal. Eksekusi terjadwal yang sebelumnya
gagal tetap muncul sebagai peringatan dalam kueri status yang sebenarnya berhasil.

`omnitron backup schedules` melaporkan anggaran waktu transfer basis data yang efektif dan
`databaseFreshness` (`source: 'postgres-index'`, yang mengelompokkan basis data PostgreSQL lokal
yang terinventarisasi ke dalam `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, ditambah `unreachableStacks` dan `inventoryIncomplete`,
yang juga disertakan dalam `omnitron backup list`) di samping
jadwal beserta hasil terakhirnya; `--json` mengembalikan data diagnostik yang sama.
Anggaran waktu yang habis merupakan operasi yang gagal, bukan pencadangan parsial yang berhasil.
Pemulihan PostgreSQL mengabaikan berkas startup `psql` pribadi dan berhenti pada galat SQL
pertama. Baik galat SQL maupun batas waktu habis tidak membatalkan pernyataan yang sudah diterapkan ke
target: pemulihan bukan merupakan satu transaksi tunggal. Biarkan penulis tetap dihentikan dan
periksa tujuan sebelum memutuskan apakah akan memulihkan lagi atau memulihkan dengan
cara lain.

Klien Docker lokal yang berhenti tidak membuktikan bahwa perintah di dalam kontainernya telah
berhenti. Pipeline melaporkan pembersihan yang belum terselesaikan alih-alih mengklaim penghentian.
Anggaran waktu basis data berlaku untuk setiap dump atau pemulihan PostgreSQL pada daemon ini;
transfer S3 dan arsip Tor memiliki batas terpisah. Penimpaan per basis data dan
penghentian exec di dalam kontainer yang terverifikasi belum diimplementasikan.

### Memeriksa dan merekonsiliasi satu operasi {#backup-operation-recovery}

**Tersedia mulai Omnitron 0.4.13.** Perintah-perintah ini mengekspos kontrak operasi
`OmnitronBackups` yang sudah ada. Perintah tersebut menggunakan tanda terima yang sama dengan controller;
tidak ada registri tugas CLI terpisah.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` menampilkan daftar upaya pencadangan dan pemulihan yang belum selesai. Dengan UUID lengkap, perintah ini
membaca upaya tersebut, termasuk riwayat terminalnya. Pemeriksaan bersifat baca-saja.
Pembatalan dan rekonsiliasi memerlukan administrator serta revisi persis
yang telah diperiksa. Revisi yang kedaluwarsa akan gagal tanpa mengambil revisi yang lebih baru dan
mengulangi tindakan.

`reconcile` mengamati eksekusi yang sama; perintah ini tidak pernah mengulangi dump atau pemulihan.
`cancel` meminta pemilik untuk menghentikan upaya tersebut dan menunggu konfirmasi berbatas waktunya.
Rekonsiliasi yang berhasil dapat mengembalikan cadangan berstatus **gagal** (**failed**): itu berarti eksekusinya yang terhenti
telah dikonfirmasi, bukan berarti arsip berhasil dibuat. Hasil yang belum selesai atau tidak diketahui
mengembalikan kode keluar bukan nol dan `BACKUP_OUTCOME_UNCONFIRMED`, dengan tanda terima lengkap
di dalam galat JSON. Upaya yang belum ditinjau tetap mempertahankan klaim sumber dayanya. Kedua perintah tersebut tidak mempromosikan
arsip yang tidak lengkap atau mengada-adakan ID kontainer ketika pembuatannya tidak diakui.

Pada backend yang dibangun dengan `982499fb`, transfer basis data yang kedaluwarsa membawa
kode `BACKUP_DEADLINE_EXCEEDED`. Baca `state`-nya sebelum bertindak. Tanda terima `failed`
mengonfirmasi bahwa eksekusi telah berakhir. Tanda terima `unknown` berarti batas waktu
telah habis dan eksekusi masih memerlukan rekonsiliasi. UUID operasi menautkan tanda terima
ke diagnostik daemon dengan fase transfer dan jumlah byte arsip.
Pada build sebelumnya, cari eksekusi terjadwal atau galat daemon yang sesuai
ketika tanda terima hanya melaporkan `BACKUP_FAILED`.

### Meninjau cadangan dengan status tidak diketahui {#backup-unknown-review}

**Tersedia mulai Omnitron 0.4.13.** Ketika rekonsiliasi eksekutor tidak dapat memastikan
hasil pencadangan basis data, administrator dapat menggunakan `omnitron backup acknowledge`
untuk mengizinkan pencadangan baru tanpa mengklaim bahwa pencadangan lama berhasil, gagal, atau berhenti:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Perintah ini mencatat aktor yang terautentikasi, alasan, stempel waktu, dan revisi yang ditinjau
ke dalam tanda terima asli. Statusnya tetap `unknown`; tidak ada
bukti penyelesaian maupun arsip yang tersertifikasi. Arsip yang ada dan berkas staging yang belum terselesaikan
tetap utuh. ID operasi lama tidak dapat dijalankan lagi. ID cadangan **baru** dapat
mengklaim basis data tersebut, sedangkan pemulihan dan efek lain pada sumber daya tersebut tetap diblokir
hingga rekonsiliasi native mengonfirmasi bahwa eksekusi lama telah berhenti atau tidak ada.
Controller menolak peninjauan selama masih memiliki upaya tersebut atau sedang mempersiapkan
serah terima runtime. `backup operations` terus menampilkan upaya berstatus tidak diketahui yang sudah ditinjau.

Status keluar nol hanya mengonfirmasi bahwa peninjauan telah diterapkan. Setelah respons yang
terganggu, periksa tanda terima asli alih-alih mengulangi keputusan dengan
revisi yang lebih baru. Pembatalan dan rekonsiliasi tetap mempertahankan pemeriksaan hasilnya masing-masing.

Untuk controller yang lebih lama dari RPC ini, `--offline` menggunakan jurnal operasi yang sama.
Opsi ini mengharuskan semua layanan terkelola dihentikan melalui siklus hidup normal,
penghentian bersih dari pemilik yang tercatat beserta bukti proses native, serta runtime terpilih
yang mendukung peninjauan cadangan. Perintah ini **tidak** menghentikan layanan itu sendiri. Siapkan
jendela pemeliharaan dan rollback sebelum menggunakan jalur ini; perintah daring normal
tidak memerlukan penghentian layanan pada controller yang mendukungnya.

Setelah peninjauan dicatat, pemilihan runtime, penggantian backend, dan pemulihan
menolak controller yang tidak dapat mempertahankan riwayat serta pembatasan pemulihannya.
Rollback harus mempertahankan backend yang kompatibel, meskipun rilis aplikasi atau
pemilik eksekusi kembali ke versi sebelumnya. Ini adalah keputusan penerimaan,
bukan perbaikan atas tanda terima eksekusi yang hilang.

Jadwal tetap bertahan di seluruh restart daemon; jadwal tidak berjalan saat daemon mati.
Pengambilan aktif, pemulihan, dan retensi terjadwal memblokir serah terima backend. Persiapan
menjeda penerimaan jadwal, dan serah terima yang dibatalkan mengaktifkan kembali jadwal yang tersimpan.

Omnitron 0.4.9 juga membatasi operasi `OmnitronBackups.deleteBackup`
eksplisit. Penghapusan arsip bersifat asinkron, sehingga penghapusan berkas berukuran besar tidak menghentikan
RPC atau heartbeat. Pemulihan dan penghapusan satu arsip dilakukan secara serial; arsip
yang independen tetap independen. Penghapusan hanya diakui setelah berkas dan
entri indeksnya dihapus. Jika terjadi kegagalan, periksa ID yang dilaporkan sebelum mencoba lagi:
berkas mungkin sudah tidak ada sementara indeks mempertahankan pembersihan yang belum selesai.
Pembuatan daftar tidak pernah menyelesaikan penghapusan tersebut secara implisit.

## Kubernetes {#kubernetes}

| Perintah | Efek |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Menampilkan daftar pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mengubah skala deployment |

## Node (mesin infrastruktur) {#nodes-infrastructure-machines}

Daftarkan mesin fisik / virtual untuk operasi armada dan
deployment jarak jauh. Berbeda dari `remote daemons` — node adalah target SSH
yang mungkin menjalankan daemon atau tidak.

| Perintah | Efek |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Node terdaftar dan konektivitas yang terakhir diamati. `--json` mengembalikan ID lengkap di `data.nodes`. |
| `omnitron node add ...` | Daftarkan node (lihat flag di bawah) |
| `omnitron node update <id> ...` | Perbarui node |
| `omnitron node remove <id>` (alias `rm`) | Hapus node |
| `omnitron node check [id]` | Pemeriksaan konektivitas (semua node jika dihilangkan) |
| `omnitron node ssh-keys` | Daftar kunci SSH yang tersedia dari `~/.ssh/` |
| `omnitron node reconcile <node>` | Periksa metrik historis yang belum terverifikasi; khusus administrator |
| `omnitron node alert-drill <node> [--reconnect]` | Antrekan dan verifikasi [insiden pengujian bertanda](./observability.md#alert-drill) dari satu worker terdaftar. Memerlukan administrator. |

Gunakan `omnitron --json node list` untuk otomatisasi armada. Setiap node mencakup ID lengkap, endpoint, runtime, tag, dan status terbarunya. Status null berarti controller belum memiliki pengamatan apa pun. Perintah yang sama juga berfungsi untuk controller versi lebih lama.

Perkakas browser dan CLI yang menafsirkan hasil node-check mentah dapat mengimpor
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`, serta tipe `OmnitronCheck` /
`OmnitronFinding` dari `@omnitron-dev/omnitron/node-check`. Ini mengklasifikasikan
setiap pengamatan menjadi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
sehingga timeout SSH atau output yang tidak valid tidak pernah salah dibaca sebagai `not-installed` atau
`not-running`.

Untuk autentikasi kunci SSH, registri node menyimpan referensi file atau kunci privat terenkripsi. Membaca atau mengedit node menampilkan **Keep stored key** untuk kunci inline. Mengubah host, port, atau akun SSH node memerlukan pilihan kredensial eksplisit. Kunci inline yang sudah ada dipindahkan ke vault saat startup. Jika vault tidak tersedia, kredensial asli dipertahankan untuk pemulihan dan controller melaporkan migrasi yang tertunda.

`node reconcile` bersifat hanya-baca kecuali `--restore` diberikan. Perintah ini membandingkan
sampel sumber yang disimpan dengan PostgreSQL menggunakan stempel waktu asli, nilai, dan label
yang dinormalisasi. Sampel yang cocok digunakan kembali; sampel yang hilang dipulihkan melalui transaksi
penyimpanan tahan lama Titan. Sumber hanya menerima bukti setelah commit tersebut.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` memiliki nilai default `1` dan menerima `1..2000`; satu halaman berisi maksimal 256 entri
dan 2 MiB. Output JSON mencakup hitungan, baris sumber yang belum terselesaikan, dan objek `continuation`.
Lanjutkan nilai `after`, `through`, dan `epoch` menggunakan `--after`, `--through`, dan
`--epoch`. Setelah konfirmasi gagal, coba lagi kursor yang sama. Mengulangi perbaikan
yang sudah selesai tidak membuat sampel baru.

Sumber harus mendukung protokol rekonsiliasi. Node yang lebih lama tanpa
entri yang belum terverifikasi akan merespons sebagai no-op. Untuk node yang lebih lama dengan celah data, siapkan
pembaruan yang kompatibel atau maintenance worker yang telah ditinjau; perintah ini tidak mengeksekusi
kode SSH secara diam-diam. Lihat [rekonsiliasi historis](./cluster.md#reconcile-historical-metric-receipts).

### Flag `omnitron node add` {#omnitron-node-add-flags}

| Flag | Wajib | Default |
| ---- | -------- | ------- |
| `--name <name>` | ya | — |
| `--host <host>` | ya | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (atau `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt terminal tersembunyi, atau dibaca dari pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Dengan `--ssh-secret-stdin`, terminal interaktif menampilkan prompt bertopeng: **Enter**
mengirimkan kata sandi atau frasa sandi kunci, dan **Ctrl+C** membatalkan tanpa mengubah node.
Pipe dibaca hingga EOF; satu LF/CRLF terakhir dihapus, sedangkan spasi tetap dipertahankan.
Input dibatasi hingga 64 KiB. Rahasia tidak pernah menjadi argumen baris perintah.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Pada `node update`, rahasia tersebut berlaku untuk metode autentikasi node yang terdaftar kecuali
`--ssh-auth` mengubahnya secara eksplisit. Dengan demikian, node yang sudah menggunakan autentikasi kunci
menerima frasa sandi kunci tanpa perlu mengulangi `--ssh-auth key`.

## Webapp (UI Console) {#webapp-console-ui}

| Perintah | Efek |
| ------- | ------ |
| `omnitron webapp build` | Bangun bundel React + Vite |
| `omnitron webapp start [-f]` | Mulai Console dan aktifkan autostart; `-f, --force` secara eksplisit mengganti kontainer yang dimiliki oleh instans ini |
| `omnitron webapp stop` | Hentikan Console instans ini dan nonaktifkan autostart |
| `omnitron webapp status` | Baca status kontainer dan alamat yang dipublikasikan |
| `omnitron webapp open` | Buka Console, dengan memulainya sementara jika diperlukan tanpa mengubah autostart |

Omnitron 0.4.13 menyediakan satu siklus hidup Console untuk CLI dan daemon. Perintah start menggunakan
soket administrator lokal milik daemon yang melayani beserta port dan kebijakan publikasi yang
dikonfigurasi. Perintah status dan stop memeriksa Docker secara independen, sehingga backend yang gagal
tidak menghalangi penghentian Console-nya. Pembaruan runtime yang sedang aktif dan telah ditinjau
mencadangkan perubahan Console hingga tanda terimanya mencapai status terminal.
Operasi siklus hidup lokal ini menggunakan penguncian native macOS/Linux.

Kelima perintah mendukung `--json` global. Output build mencakup `distPath` dan
`durationMs`; output subproses builder akan ditangkap. Perintah start melaporkan nilai teramati
`running`, `healthy`, `port`, `url`, dan `autoStart`; stop melaporkan `stopped` dan
`autoStart`. Nilai `autoStart` null berarti tidak ada konfigurasi daemon tersimpan untuk
diperbarui. Perintah open menunggu peluncur browser sistem dan melaporkan `browserOpened`
serta apakah perintah tersebut memulai Console terlebih dahulu.

Kesalahan siklus hidup membedakan `outcome: "not-started"` (misalnya, daemon
tidak ada), `"unknown"` (operasi kontainer gagal dan mungkin telah membuat perubahan
sebagian), dan `"applied"` (tindakan Console selesai, tetapi langkah berikutnya,
seperti membuka browser sistem, gagal). Hasil applied
bukanlah rollback. Periksa `omnitron --json webapp status` sebelum mencoba lagi.


## Basis pengetahuan (MCP) {#knowledge-base-mcp}

| Perintah | Efek |
| ------- | ------ |
| `omnitron kb mcp` | Mulai server stdio MCP untuk asisten AI |
| `omnitron kb index [--full]` | Indeks ulang basis pengetahuan (`--watch` diterima oleh parser di `v0.4.48` tetapi melakukan pengindeksan ulang satu kali lalu keluar) |
| `omnitron kb status` | Kesehatan dan statistik indeks KB |
| `omnitron kb query <question>` | Uji kueri terhadap KB |

## Kode keluar {#exit-codes}

| Kode | Arti |
| ---- | ------- |
| `0`  | Berhasil |
| `1`  | Kegagalan umum (daemon tidak terjangkau, kesalahan otorisasi/RPC, kesalahan konfigurasi, gerbang gagal, atau pemblokir) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, ketidakcocokan checksum `migrate verify`, `OmnitronCluster` tidak tersedia pada `cluster status`, atau bukti `stack diagnose` / `release status` tidak lengkap |
| `130` | Diinterupsi oleh `Ctrl+C` (`SIGINT`) |

Digabungkan dengan output `--json`, ini sudah cukup untuk menggerakkan pipeline CI atau
agen mana pun.

## Tips {#tips}

- **`omnitron --json status | jq ...`** — pipa ke jq untuk pemeriksaan
  berbasis skrip apa pun.
- **`omnitron logs my-app -f --grep error`** — persempit follow pada
  pola yang sering muncul.
- **`omnitron exec my-app users findById '"u_42"'`** — perhatikan
  string JSON bertanda kutip untuk argumennya.
- **`omnitron status` sebelum `up`** — memeriksa apa yang sudah
  berjalan mencegah permulaan ganda yang tidak disengaja.
- **`omnitron --json`** dalam alur kerja agen — jangan pernah mem-parse
  output bergaya (styled output); formatnya tidak stabil.

## Rilis {#releases}

`omnitron release` membangun dan memverifikasi artefak dari commit proyek dan
runtime. Lihat [Rilis dan verifikasi](./releases.md) untuk perintah build, atestasi,
transfer artifact-store, dan retensi.

Gunakan `omnitron release status <project>` untuk melihat status stack saat ini,
keterjangkauan node, dan jumlah aplikasi di samping deployment terakhirnya yang tercatat.
`--json` membawa bukti yang sama. Kode keluar `2` menandakan jawaban yang tidak lengkap,
termasuk identitas rilis saat ini yang tidak dilaporkan; hal ini tidak boleh dianggap sebagai
"tidak ada yang di-deploy". `release list` dan `show` mendeskripsikan artefak controller
dan riwayat audit, bukan klaim bahwa artefak tersebut sedang berjalan saat ini.

`omnitron release status <project> --inspect-installed` menambahkan inspeksi hanya-baca
eksplisit terhadap arsip yang disimpan, bootstrap, dan build framework yang dilaporkan
pada setiap stack. Ini tidak memulai ulang aplikasi atau mengubah bukti peluncurannya. SHA-256
arsip dan jumlah byte mengidentifikasi setiap rilis katalog yang cocok; modifikasi,
kecocokan yang ambigu, dan backend node yang tidak tersedia tetap terlihat. JSON menyimpan hasil
ini dalam `installed`, terpisah dari tanda terima peluncuran terverifikasi dan riwayat audit.
Bootstrap yang cocok adalah pemeriksaan parsial, bukan bukti dari semua kode yang terpasang atau dimuat.
Operasi ini tersedia untuk viewer dan dibatasi oleh batas node, arsip, dan waktu.

## Perintah operasional tambahan {#additional-operational-commands}

| Perintah | Perilaku dan opsi penting |
| --- | --- |
| `omnitron stack account <project> <stack>` | Menjalankan alat akun proyek pada stack jarak jauh. `--username` membuat akun dan menyimpan kata sandi yang dihasilkannya ke dalam vault; `--show` dan `--census` memeriksanya. `--remove` memerlukan ID akun. Proyek menyediakan model peran dan implementasi alatnya. |
| `omnitron stack maintenance <project> <stack> [action]` | Melakukan kueri kunci pemeliharaan gateway secara langsung secara default (membedakan kesalahan transpor, saluran data, perintah, dan JSON tanpa membaca env kontainer). `on --minutes 15` menetapkan kunci berbatas waktu dan `off` melepaskannya (memisahkan gateway yang berhenti dari inspeksi kontainer yang gagal). Berikan `--user-hold <hex>` bersama `--json` (melarang `--minutes`, tersemat secara ketat pada rilis jarak jauh stack yang dipilih dan penerima terdaftar) untuk tindakan pemeliharaan pasangan pengguna yang ditinjau: `review`, `hold`, `verify`, dan `release`. |
| `omnitron remote restart <alias> <app>` | Memulai ulang aplikasi yang disebutkan pada daemon jarak jauh yang terdaftar. |
| `omnitron fleet rollout import <runtimes...>` | Menerima build Linux tersegel di bawah akun pengontrol. Impor yang identik menggunakan kembali entri katalog yang tidak dapat diubah. |
| `omnitron fleet rollout builds` | Mencantumkan commit katalog, arsitektur, versi Node, dan digest. Mendukung `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Menyimpan batch dan memulai kualifikasi. `--stage` mendistribusikan build katalog yang cocok. `--apply` mengirimkan rencana setelah setiap node lolos kualifikasi. `--wait` mengikuti proses kualifikasi atau aktivasi. Gunakan `--request-id <uuid>` untuk pengiriman yang idempoten. |
| `omnitron fleet rollout apply <id>` | Memulai pembaruan backend terkelola yang telah ditinjau sesuai urutan yang direncanakan. |
| `omnitron fleet rollout status [id]` | Membaca rencana yang tersimpan (termasuk `Selection revision at preflight <N>` / `preflightSelectionRevision`) dan hasil setiap server. Gunakan `--wait` untuk mengikutinya. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Memeriksa hasil yang belum pasti terhadap bukti node saat ini (gunakan `--superseded-by` saat melakukan rekonsiliasi terhadap commit tersegel yang lebih baru). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Perintah pengiriman sistem Linux terdaftar, penerimaan/penyelesaian penerima, penyegelan persiapan, dan pemulihan stage-fence pasif. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Perintah pendaftaran baca-saja pengelola pengguna Linux, pengiriman pasangan, pengikatan rencana, dan serah terima residen sekali pakai. Lihat [Pengiriman sistem Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mempertahankan pool aset statis yang tidak dapat diubah di seluruh rilis pada node jarak jauh atau secara lokal (`--local`). Lihat [Pool aset statis yang tidak dapat diubah](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Alur kerja kustodian soket Unix lokal untuk persetujuan bilateral Ed25519 + X25519 atas binding infrastruktur lama. Lihat [Binding infrastruktur yang dipertahankan](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Memeriksa CLI penyedia Agent Studio yang terinstal secara lokal dan kesiapan adaptor. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Menghubungkan adaptor langganan lokal ke ruang kerja proyek atau ruang perencanaan. Lihat [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Membangun dan menginstal Omnitron pada node yang terdaftar. Mulai dengan `--dry-run`; `--keep` mengontrol versi yang dipertahankan. Working tree yang kotor memerlukan `--allow-dirty`. |
| `omnitron secret generate <key>` | Menghasilkan rahasia vault tanpa mencetak nilainya. `--bytes` menerima 16–1024, default 32; `--encoding` menerima base64, base64url, atau hex. |
| `omnitron secret copy <from> <to>` | Menyalin nilai antarkunci vault tanpa mencetaknya. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Menghasilkan kata sandi RPC dan nilai autentikasi bitcoind yang berpasangan. Memerlukan `--user-key` dan `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Memeriksa layanan host jarak jauh tanpa mengubahnya. Selektor opsional yang dapat diulang: `--unit`, `--path`, `--snap`, `--config`. Kunci konfigurasi kredensial akan ditolak. |
| `omnitron audit` | Mencantumkan perubahan control-plane, dimulai dari yang terbaru. Filter dengan `--action`, `--resource`, `--actor`, dan `--before`. Lanjutkan halaman dengan `--before-id <entry-id>`; jangan menggabungkan kedua opsi kursor tersebut. `--limit` menerima 1–500, default 50. |

Mode pembersihan akun adalah bagian dari alat milik proyek: `--leftovers` melakukan
sensus, `--leftovers rehearse` mempratinjau penghapusan dalam transaksi yang di-roll back,
dan `--leftovers apply` meminta penghapusan yang di-commit. Periksa sensus dan
kebijakan proyek sebelum menerapkan pembersihan.

Tanda terima rencana fleet mengekspos `backupOperations` milik setiap target. CLI dan Console
menampilkan ID, revisi, dan sumber dayanya sebelum menerapkan rencana. Arsip yang telah selesai
tetap tersedia. Upaya yang sudah selesai tidak perlu dibatalkan; upaya aktif yang berubah atau
baru memerlukan peninjauan ulang. Rollback otomatis tidak memiliki izin untuk membatalkan
pencadangan yang dimulai setelah perencanaan.

## Pemulihan fleet dan ingress host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` meminta node yang dipilih untuk memulihkan
aktivasi bundel dari tanda terimanya. Gunakan tanda terima yang dihasilkan oleh operasi
terkait; pemulihan bukanlah rilis baru atau perintah untuk men-deploy file sembarangan.

`omnitron infra ingress` mengelola ingress milik host secara independen dari stack
aplikasi. Operasi berbasis manifes menggunakan `expectedGeneration` untuk pemeriksaan
compare-and-swap, sehingga rencana yang kedaluwarsa tidak dapat menimpa status pemilik yang lebih baru:

- `omnitron --json infra ingress configure <host.json>` — pengaturan proxy host sekali pakai yang tidak dapat diubah
- `omnitron --json infra ingress status` — membaca generasi yang dikonfigurasi dan yang diamati, `ownerRevisions`, dan `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — pemeriksaan penerimaan baca-saja (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging yang tidak dapat diubah + `nginx -t` nyata (`nativeConfigValidated: true`, mengembalikan `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publikasi symlink atomik + pengakuan loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal)
- `omnitron --json infra ingress remove <manifest.json>` — menghapus satu pemilik `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — melakukan rollback satu pemilik menggunakan `fromGeneration`, `expectedGeneration`, dan `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — melakukan rollback serah terima origin lama sequence-1 awal sebelum tenant lain bergabung
- `omnitron --json infra ingress recover` — merekonsiliasi publikasi atau jurnal takeover yang terhenti

Lihat [Ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk skema manifes dan prasyarat takeover.

Untuk jendela pemeliharaan yang terkontrol, pertahankan domain, TLS, dan port yang
dicadangkan milik pemilik serta gunakan `[{ "path": "/", "deny": 503 }]` untuk lokasi setiap rute.
Lakukan validasi dan terapkan sebelum mengubah layanan atau mount statisnya. HTTPS akan mengembalikan
`503`, `Retry-After: 60`, dan `Cache-Control: no-store`; pemilik lain tetap mempertahankan
rute mereka. Simpan generasi sebelumnya dan revisi pemilik pemeliharaan untuk
`infra ingress restore`. Buka lalu lintas hanya setelah pemeriksaan kesiapan privat berhasil.
Memulihkan ingress akan mengubah perutean, bukan proses aplikasi atau data. Pemeliharaan
tetap bertahan di seluruh restart daemon hingga ada publikasi atau pemulihan secara eksplisit.

## Akses Console dan SSH interaktif {#console-access-and-interactive-ssh}

`omnitron access` dan `omnitron terminal` menggunakan layanan dan kebijakan yang sama dengan Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Lihat [Akses Console](./access.md) untuk input kata sandi, paginasi akun, dan perubahan peran secara atomik. Lihat [Ruang kerja SSH](./terminal.md) untuk pin host yang diverifikasi secara independen, kepemilikan sesi, dan pemutusan koneksi `Ctrl+]`.

| Perintah | Hasil |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Menandatangani pendaftaran yang ditinjau pada host commissioning offline. Berikan `--key-file` dan `--output` untuk menulis pendaftaran tertandatangani publik. [Pemulihan pemilik](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Izin RPC efektif dari daemon yang sedang berjalan |
| `omnitron access users` | Direktori akun yang aman, dengan kursor lanjutan |
| `omnitron access create` | Membuat akun dengan kata sandi yang dibaca dari prompt tersembunyi atau stdin |
| `omnitron access role` | Perubahan peran compare-and-swap dan pencabutan sesi |
| `omnitron access revoke` | Mencabut sesi suatu akun |
| `omnitron node ssh-key` | Memeriksa atau memercayai fingerprint host secara eksplisit |
| `omnitron node ssh` | Shell interaktif melalui Xec |
| `omnitron terminal list` | Mencantumkan sesi yang dimiliki oleh pemanggil ini |
| `omnitron terminal close` | Menutup terminal yang dimiliki |

## Ruang kerja file {#file-workspace}

`omnitron files` berbagi layanan file Console yang diaudit. Perintahnya mencakup `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish`, dan `upload-abort`. Semuanya mendukung `--json`; mutasi yang diperiksa menggunakan `--version` yang diamati. Untuk satu direktori, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` memilih file arsip atau folder yang dipulihkan secara eksplisit; `archive-formats --node <source> --to-node <destination>` memeriksa pasangan node tersebut. Lihat [Ruang kerja file](./files.md) untuk flag, contoh, kepemilikan, batas, dan pemulihan.

JSON stop/status stack menyertakan `stopOperation` yang persisten dengan konfirmasi per node.
Balasan yang hilang berstatus belum terkonfirmasi, dan CLI akan keluar dengan status gagal hingga setiap
node yang diperlukan mengakui penghentian tersebut. Lihat [penghentian stack terkonfirmasi](./projects.md#confirmed-stack-stops)
untuk percobaan ulang, binding alokasi yang ada, dan prasyarat peningkatan.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — fungsi setiap komponen
- [Daemon](./daemon.md) — apa yang sebenarnya dilakukan `up` / `down`
- [Referensi layanan](./services-reference.md) — permukaan RPC yang ditargetkan setiap
  perintah CLI
- [Console](./console.md) — padanan GUI-nya
