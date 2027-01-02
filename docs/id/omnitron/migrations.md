---
id: "id/omnitron/migrations"
slug: "/id/docs/omnitron/migrations"
title: "Migrasi basis data"
description: "Definisikan, periksa, dan jalankan migrasi basis data melalui API dan CLI Omnitron bersama."
locale: "id"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Migrasi basis data {#database-migrations}

Gunakan `@omnitron-dev/omnitron/migration` untuk definisi, eksekusi, dan inspeksi
migrasi. `omnitron migrate` menggunakan API yang sama. Aplikasi tidak memerlukan
dependensi Kysera terpisah atau CLI migrasi kedua.

## Mulai dengan satu konfigurasi {#start-with-one-configuration}

Pasang Omnitron dan driver yang digunakan aplikasi Anda. Contoh PostgreSQL ini
meminjam pool melalui adaptor sempit; contoh ini tidak menginisialisasi Titan DI
atau menjalankan daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` memilih konfigurasi lain. Perintah bawaannya
adalah `status`; inspeksi tidak pernah menerapkan migrasi. `--daemon` secara
eksplisit memilih registri dan basis data daemon. Opsi ini tidak dapat
digabungkan dengan `--config`. `--to NAME` menerapkan awalan inklusif;
`--steps N` hanya valid untuk `down`. Argumen yang tidak valid atau saling
bertentangan akan gagal sebelum membuka basis data.

`verify` keluar dengan kode 2 untuk definisi yang berubah, berkas yang hilang,
**atau checksum yang tidak dikenal**. Operasi yang berhasil keluar dengan kode 0;
kegagalan lain menggunakan kode keluar bukan nol dan menyertakan penyebab serta
panduan pemulihan. Keluaran JSON menggunakan kontrak Omnitron standar
`{ ok, data }` / `{ ok: false, error, diagnostic }`.

Penulisan migrasi CLI langsung memerlukan otoritas siklus hidup mandiri. Pada controller yang terdaftar, gunakan [rencana skema backend](./cli.md#backend-replacement) untuk perubahan skema daemon. Untuk ekosistem mandiri yang menyediakan skrip migrasi paket, `omnitron infra migrate --dry-run` mencantumkan paket yang telah diselesaikan dalam urutan dependensi.

## Jaminan dan batasan {#guarantees-and-limits}

| Mekanisme | Perilaku |
| --- | --- |
| Eksekusi | Kysera memiliki mesin tunggal, termasuk API kompatibilitas CLI dan Titan |
| Penguncian PostgreSQL | Satu koneksi yang disematkan memegang kunci advisory dan menjalankan migrasi; pool satu koneksi dapat berfungsi |
| Atomisitas bawaan | Setiap isi migrasi, baris riwayat, dan checksum di-commit secara bersamaan |
| Atomisitas batch | `transactionMode: 'batch'` melakukan commit seluruh operasi secara bersamaan; memerlukan transaksi dan berhenti saat terjadi kesalahan |
| Inspeksi | `status`, `inspect`, dan dry run tidak membuat tabel atau mengadopsi riwayat |
| Integritas | Definisi SQL memiliki digest konten; callback arbitrer harus menyediakan `checksum` yang stabil |
| Rollback | Definisi yang hilang atau handler `down` yang hilang menolak seluruh rencana sebelum rollback apa pun dilakukan |
| Percobaan ulang | Tidak ada percobaan ulang membabi buta setelah kegagalan koneksi yang ambigu; periksa riwayat tahan lama terlebih dahulu |
| Pembersihan | Perintah menutup koneksi yang dimilikinya dan mempertahankan baik kegagalan operasi maupun kegagalan pembersihan |

Eksekusi migrasi daemon PostgreSQL baru dan SQLite lokal mencatat checksum
melalui mesin yang sama tersebut. Definisi daemon prosedural yang lebih lama
membawa digest sumber SHA-256 yang dideklarasikan, yang diperiksa terhadap
berkas sumber imutabelnya di CI; jalur transpilasi dan pemasangan tidak
mengubahnya. Definisi SQL baru menggunakan `defineSqlMigration` untuk
menurunkan digest-nya langsung dari SQL.

Basis data baru harus lulus `omnitron --json migrate up --daemon` yang diikuti
oleh `omnitron --json migrate verify --daemon`. Baris jurnal lama tanpa checksum
tetap `unverified`: baik inspeksi maupun `up` lainnya tidak mengarang
integritas historis atau menggantikan waktu eksekusi yang tercatat. Isi migrasi
dan riwayat yang ada tidak ditulis ulang dengan menambahkan deklarasi checksum.
Memperbarui daemon dengan deklarasi ini memerlukan guardian yang mendukung
[transisi metadata yang diperiksa](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI kandidat melaporkan guardian yang lebih lama sebelum mengubah status siklus
hidup; hal ini terpisah dari penerapan migrasi skema atau pengadopsian hash
historis.

PostgreSQL dan SQLite mendukung perubahan skema transaksional. DDL MySQL dapat
melakukan commit secara implisit, sehingga mode batch menolak MySQL. SQLite tidak
memiliki kunci advisory lintas proses: penulis yang berjalan bersamaan dapat
gagal dengan kesalahan sibuk. Serialisasikan deployment dan tangani kegagalan
tersebut secara eksplisit. Proses yang memiliki pool driver harus mengamati
peristiwa kesalahan asinkronnya serta promise kueri yang ditolak.

Mode batch menerima handle basis data root, bukan transaksi milik pemanggil.
Hook penyelesaian plugin berjalan setelah batch di-commit.
`MigrationHookError.applied` berarti perubahan basis data telah di-commit
meskipun pengamatnya gagal: jangan jalankan ulang isi migrasi untuk
memperbaiki pengamat.

## Mengadopsi aplikasi yang sudah ada {#adopt-an-existing-application}

Pertahankan jurnal yang telah di-deploy, nama versi, pengodean checksum, dan
identitas kunci. Jangan membuat jurnal kedua atau menyimpulkan eksekusi dari
keberadaan tabel.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Identitas kunci teks menggunakan `hashtext` PostgreSQL, yang kompatibel dengan
aplikasi yang sebelumnya menggunakan `pg_advisory_xact_lock(hashtext(...))`.
Pertahankan identitas tersebut agar tidak berubah selama rolling deployment.
Aplikasi baru menggunakan checksum inline dan `execution_order` yang
monotonik; jurnal yang ada harus memilih tata letak aktualnya. Adaptor menolak
kolom pengurutan yang diminta jika tidak ada. Pencarian riwayat PostgreSQL
mengikuti `search_path` koneksi; `schema` eksplisit menyematkan jurnal ke skema
tersebut. Sidecar checksum yang dikonfigurasi hanya dibuat saat penulisan;
inspeksi tidak pernah membuatnya. Metode `MigrationHistory` kustom mendukung
batasan penyimpanan yang ada tanpa mengimplementasikan ulang eksekusi,
transaksi, atau penguncian.

Baris historis tanpa checksum bersifat **tidak terverifikasi**, bukan bukti
sumber yang tidak berubah. Setelah meninjau artefak yang diterapkan, gunakan API
eksplisit runner `adoptChecksums()` atau `baseline(names)`. Keduanya mengambil
kunci migrasi; keduanya tidak menimpa digest yang sudah ada. Baseline mencatat
eksekusi tanpa menjalankan isi migrasi, sehingga memerlukan bukti bahwa skema
sudah cocok.

`createHardenedRunner` dan `runMigrationCli` mempertahankan jurnal Titan, kunci,
dan format checksum sumber fungsi sebelumnya untuk deployment yang sudah ada.
Perilaku trust-on-first-use dan rollback-drift-nya tetap menjadi kebijakan
kompatibilitas; aplikasi baru sebaiknya menggunakan `createMigrationRunner`.
Konstruktor kesalahan lama diekspor sebagai `LegacyMigrationLockError` dan
`LegacyMigrationChecksumError`.

## Migrasi milik stack {#stack-owned-migrations}

Dependensi basis data tidak mengotorisasi perubahan skema. Deklarasikan satu
pemilik migrasi berdasarkan alias aplikasinya; nama basis data dan direktori
paket dapat berbeda:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Satu binding dapat berupa objek alih-alih array. Tipe `MigrationBinding` diekspor
dari `@omnitron-dev/omnitron`. Setiap modul mengekspor `defineMigrationConfig`
yang ada seperti ditunjukkan di atas. Adaptor riwayat, pengodean checksum, dan
kuncinya tetap independen; array menentukan urutan eksekusi, bukan jurnal yang
digabungkan.

`config` bersifat relatif terhadap `cwd` yang dideklarasikan aplikasi. Build
paket biasa harus memancarkan `releaseConfig` di dalam payload terkompilasinya.
Rilis lokal yang dipilih dan deployment jarak jauh menggunakan anggota persis
tersebut dari artefak yang terverifikasi. Anggota yang hilang, berubah, atau
keluar dari batas menolak eksekusi; alias yang diimpor tetap mempertahankan
paket produsennya. Tidak ada fallback ke checkout sumber atau migrator lain.

Rencana yang dinormalisasi yang sama menggerakkan startup lokal, deployment
jarak jauh, dan diagnosis. Sebelum penyediaan, stack lokal memvalidasi
kepemilikan, jalur, dan tujuan koneksi yang diselesaikan. Sebelum koneksi
migrasi pertama, setiap konfigurasi diimpor dan definisinya diselesaikan dalam
proses anak yang terisolasi. Pabrik definisi hanya boleh memuat definisi;
`connect()` memiliki pembuatan koneksi. Eksekusi kemudian menggunakan
`executeMigrationOperation` dari SDK aplikasi itu sendiri. Callback SQL dan
koneksi masih dapat gagal saat runtime; pemeriksaan awal bukanlah bukti bahwa
migrasi akan berhasil.

Konfigurasi menerima `DATABASE_URL` lengkap yang telah diselesaikan, termasuk
opsi TLS dan sesi. Jalur basis data harus cocok dengan basis data yang
dideklarasikan. Opsi kueri tidak dapat menggantikan host, port, basis data, atau
kredensial URL. Pemilik yang bertentangan atas tujuan yang sama yang telah
diselesaikan akan menolak rencana. Resolusi brankas terkelola tetap menjadi
bagian dari kontrak lingkungan stack yang ada; rahasia tidak pernah dikirim
sebagai argumen perintah.

Persiapan migrasi memvalidasi `settings.appEnv` terhadap setiap aplikasi di dalam
stack sebelum memilih pemilik migrasi. Aplikasi yang tidak bermigrasi dapat
memiliki penimpaan lingkungannya sendiri; nama aplikasi yang tidak dikenal tetap
menolak rencana. Setiap migrator yang dipilih hanya menerima lingkungan
aplikasinya sendiri yang telah diselesaikan, termasuk rahasia terkelola, bukan
lingkungan anggota stack lainnya.

Semua program yang diminta disiapkan sebelum menjalankan program apa pun. Migrasi
yang gagal memblokir aktivasi aplikasi kandidat, dan migrasi yang terganggu
tidak pernah dicoba ulang secara otomatis. Registri yang telah di-commit
sebelumnya tetap di-commit: tidak ada transaksi global lintas registri atau
basis data. Gunakan perubahan skema yang kompatibel, cadangan, dan
`status`/`verify` sebelum memutuskan cara melanjutkan.

Pemilik migrasi eksplisit pada stack jarak jauh harus menempati satu node yang
tidak ambigu, diproses sebelum konsumen. Beberapa pemilik yang tersebar di node
yang berbeda ditolak sebelum penyediaan: jalur deployment saat ini tidak
memiliki pembatas migrasi global. Aplikasi yang direplikasi tidak secara
diam-diam direduksi menjadi pemilik migrasi sembarang.

### Skrip yang sudah ada {#existing-scripts}

`migrate: true` mempertahankan program konvensional `src/database/migrate.ts` →
`dist/database/migrate.js`, dengan nama basis data sebagai alias aplikasinya.
Untuk penulisan kompatibilitas ini, `cwd` yang dihilangkan atau berupa root tetap
mempertahankan `apps/<database>`; `cwd` lain yang dideklarasikan lebih
diutamakan. Skrip menerima `DATABASE_URL` dan bidang koneksi berawalan aplikasi
milik produsen asli. Kontrak lama ini tidak dapat mempertahankan opsi kueri URL
dan menolaknya alih-alih membuang pengaturan TLS atau perutean. `migrationDir`,
yang tidak pernah mengontrol eksekusi, ditolak dengan solusi untuk
mendeklarasikan binding eksplisit.

Opt-in yang tidak ada atau bernilai false berarti tidak ada migrasi. Node jarak
jauh tidak lagi menyimpulkan izin dari `DATABASE_URL` atau keberadaan skrip
konvensional. Binding boolean lama menjelaskan basis data lokal masing-masing
node; gunakan pemilik eksplisit untuk basis data bersama. Alokasi node
non-pemilik tidak pernah menyediakan atau memigrasi layanan controller-nya.

### Pratinjau dan diagnosis {#preview-and-diagnosis}

Untuk stack yang terdaftar, migrasi dijalankan melalui kontrak peninjauan dan
eksekusi `OmnitronProject` daemon (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Menambahkan `--release <id> --ledger <file>` (array JSON terurut hingga 512 KiB
per program migrasi) mengarahkan melalui
`OmnitronProject.reviewReleaseMigrations` dan `migrateRelease`, memvalidasi
setiap buku besar program terhadap binding PostgreSQL yang dipertahankan,
meninjau paling banyak satu perubahan mount gateway baca-saja
(`gatewayTransition`, `activationAuthorized: false`), melaporkan konflik sumber
daya aktif *sebelum* penghentian aplikasi (dan memeriksa ulang tepat sebelum
eksekusi), serta mengizinkan bypass unknown-dump yang telah ditinjau hanya pada
kontainer PostgreSQL yang terbukti telah dipensiunkan (`retiredBackup`).

Perintah polos `omnitron infra migrate --stack <project>/<stack>` tanpa
`--dry-run`, `--status`, atau kedua opsi `--review <sha256>` dan
`--request-id <uuid>` akan ditolak sebelum membuka koneksi basis data apa pun.
Menggunakan ulang `--request-id` yang sudah ada tidak pernah memutar ulang
migrasi; periksa statusnya dengan `--status <uuid>` sebagai gantinya. `[app]`
opsional mempersempit peninjauan atau eksekusi ke satu alias aplikasi.
`--status` keluar dengan kode bukan nol setiap kali `state` tanda terima bukan
`succeeded`.

Tanpa `--stack`, pada ekosistem mandiri tanpa kebijakan migrasi stack
terdaftar, `omnitron infra migrate [app] [--dry-run]` menyelesaikan paket
workspace dengan skrip `migrate` dan menjalankan `pnpm run migrate` satu kali per
paket sesuai urutan dependensi. Kebijakan `migrate: false` eksplisit tidak
pernah beralih ke skrip workspace.

Diagnosis stack Console dan CLI menampilkan pemilik dan ketersediaan program
tanpa menjalankan konfigurasi atau membuka koneksi basis data. Akses basis data,
kompatibilitas skema, dan penyelesaian migrasi tetap menjadi bukti yang
terpisah. Worker runtime sebaiknya memeriksa skema yang diperlukan melalui API
runner baca-saja alih-alih menerapkan DDL saat startup.

## Periksa rilis pengembalian sebelum penulisan pertama {#post-write-recovery}

Misalkan rilis baru menambahkan kolom dan mulai menuliskannya. Aplikasi yang berjalan sebelumnya mungkin tidak lagi memahami baris data yang tersimpan. Tinjau tiga rilis yang telah diterbitkan sebelum menjadwalkan uji coba.

| Peran | Pertanyaan |
| --- | --- |
| `incumbent` | Rilis mana yang saat ini melayani trafik? |
| `candidate` | Berkas migrasi mana yang ditambahkan oleh rilis kandidat? |
| `recovery` | Rilis pengembalian mana yang dapat mempertahankan riwayat tersebut setelah penulisan dimulai? |

Titik masuk sisi server `@omnitron-dev/omnitron/recovery-review` membaca sumber Git lokal, manifes, dan arsip. Helper ini mengembalikan jalur migrasi yang perlu diperiksa di QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Berikan `registeredRoot` sebagai direktori konfigurasi fisik absolut dan `apps` sebagai daftar lengkap alias artefak, termasuk payload statis. Setiap peran memerlukan `release`, `manifestSha256`, `storeRoot`, dan `sourceRoot` masing-masing. Gunakan byte manifes yang telah diterbitkan serta checkout sumber yang bersih dengan prefiks konfigurasi yang sama seperti proyek terdaftar.

Ketidakcocokan dapat mengidentifikasi berkas yang tidak tercatat, sumber yang hilang, atau checksum yang berubah. Pertahankan inventaris asli dan selidiki peran yang terdampak. `reviewHistoricalMigrationScope` dapat menjelaskan batas produsen historis untuk packer yang didukung. Fungsi ini tidak memberikan izin untuk melakukan deployment.

Titik masuk `@omnitron-dev/omnitron/recovery-review` yang sama juga mengekspor helper pemulihan handler dan verifikasi transkrip yang digunakan selama kualifikasi offline:

- `prepareHandlerRecovery(request)` dan `stageHandlerRecoveryInputs(request, staging)`
  memvalidasi dan menyiapkan input perubahan handler di ketiga peran.
- `reviewHandlerRecovery(request, proof)` memeriksa rencana pemulihan yang telah
  disiapkan terhadap bukti replay yang ditangkap (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` memvalidasi input profil esbuild yang disematkan
  (`EsbuildProfile`, `EsbuildPins`) di seluruh artefak rilis.
- `verifyRecoveryTranscript(input)` memverifikasi transkrip pemulihan yang tercatat
  terhadap hasil kualifikasi yang diharapkan (`RecoveryQualificationExpected`).

Peninjauan sumber yang berhasil tetap menyisakan pertanyaan kompatibilitas data. Jalankan Pipeline kualifikasi pemulihan di QA yang terisolasi, uji penulisan baru tersebut, dan periksa rilis pengembalian terhadap baris data tersebut. Simpan ID eksekusi yang berhasil beserta probe commit (`probeCommit` menerima Git OID SHA-1 40 karakter atau SHA-256 64 karakter huruf kecil lengkap di Console maupun `reviewedDeploymentRecovery`). Lihat [persyaratan bukti rilis](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrasi aditif PostgreSQL yang ditinjau dan pemilik data {#reviewed-additive-postgres-migrations}

Pemeriksaan deployment `preserve` dan `seamless` biasa menolak penambahan ke riwayat migrasi. Untuk menerapkan migrasi aditif PostgreSQL yang ditinjau pada rilis aktif imutabel **A** (incumbent), kandidat **B** yang telah disiapkan, dan rilis pengembalian **C** tersendiri yang telah disiapkan (berbagi riwayat migrasi dan berkas statis milik B sekaligus mampu melayani data yang ditulis oleh B), gunakan `pnpm exec xec migrate-release` bersama pemilik data PostgreSQL yang terpasang secara independen pada mesin penerima.

### Prasyarat {#reviewed-additive-prerequisites}

- Login basis data terpisah untuk aplikasi dan migrasi dengan kontrol eksternal atas
  semua penulis (writer).
- Titik pemulihan (restore point) terverifikasi dan penyimpanan audit pada controller.
- Bukti uji coba QA lengkap dan terinterupsi yang terisolasi (termasuk replay) yang dihasilkan
  oleh definisi Pipeline yang ditinjau dan diperiksa sebelum pendaftaran (enrollment).
- Deployment yang ada tetap menggunakan kebijakan migrasinya saat ini hingga didaftarkan
  secara eksplisit; CLI tidak dapat mendaftarkan pemilik data pada host.

### Alur kerja operator {#reviewed-additive-workflow}

1. **Siapkan rilis pengembalian ber-SDK sama (bila diperlukan):** gunakan
   `pnpm exec xec recovery-handlers --dry-run` (lalu `--review <digest>`) untuk
   menyiapkan penggantian handler TypeScript yang telah ditinjau terhadap commit B ke dalam
   ref Git privat (`refs/omnitron/recovery/handlers-<review>`), ekspor dengan
   `xec recovery-export`, dan terbitkan dengan `xec recovery-issue`. Verifikasi program
   migrasi historis incumbent secara independen menggunakan `reviewRegistryCliRelease`
   dari `@omnitron-dev/omnitron/recovery-review`.
2. **Kualifikasi rangkaian rilis:** `pnpm exec xec migrate-release plan` menulis definisi
   Pipeline manual untuk rilis A, B, dan C beserta probe commit protokol-3
   (tambahkan `--approval` dan `--approval-sha256` secara konsisten di seluruh `plan`,
   `enrollment`, `review`, dan `apply` saat menggunakan delta handler).
3. **Ekspor dan bandingkan input pendaftaran:** setelah Pipeline QA berhasil,
   `pnpm exec xec migrate-release enrollment` mengekspor digest kualifikasi
   dan sidik jari pemilik (`deploymentAuthorized: false`) sebelum mengikat
   pemilik data host.
4. **Tinjau dan terapkan:** jalankan `pnpm exec xec migrate-release review`, periksa
   `digest` yang dikembalikan, lalu eksekusi `pnpm exec xec migrate-release apply` dengan
   `--review <digest>` dan `--operation-id <uuid>` huruf kecil yang baru.

| Disposisi | Arti |
| --- | --- |
| `accepted` | Kandidat B lulus verifikasi dan kesiapan stabil (`3` jendela sehat berturut-turut). |
| `returned` | Incumbent A dilanjutkan pada skema awal yang terverifikasi, atau rilis pengembalian C lulus verifikasi pada skema yang telah ditingkatkan. |
| `cancelled` | Fence penulis awal ditolak dengan bukti tidak ada perubahan. |
| `held` | Tidak ada tindakan berikutnya yang terbukti tersedia; pertahankan reservasi dan periksa melalui `xec migrate-release status --operation-id <uuid>`. |

### API pemilik data — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` mengekspor primitif pemilik data PostgreSQL
sisi host yang digunakan oleh penerima terdaftar (`OmnitronPreservedDataOwner` melalui
soket Unix privat `0600` di bawah `$OMNITRON_HOME/migration-owner/owner.sock`):

| Ekspor | Tanggung jawab |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Mengikat `MigrationContext` yang disetujui (`qualification`, `layout`), UUID operasi, `MigrationDataHost`, dan `PostgresMigrationStore` ke soket pemilik Netron lokal yang terautentikasi |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Melakukan fence peran penulis PostgreSQL di seluruh basis data dan membaca status barrier |
| `PostgresMigrationStore` / `observePostgresMigration` | Menyimpan tanda terima perintah yang tahan lama, memverifikasi partisi bulanan, dan mengamati status skema/riwayat fisik |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Menjalankan transisi migrasi yang dipertahankan yang telah ditinjau dan menghitung digest tinjauan SHA-256 kanonis |
| `reviewRegistryCliRelease` | Memverifikasi program migrasi historis yang diterbitkan registri terhadap pin sumber, SDK, dan lockfile (`RegistryCliReleaseRequest`) |

Lihat [kontrak pemilik data terpasang](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md)
untuk mode kegagalan, aturan rekonsiliasi, dan batas pemulihan.

## Penggunaan terprogram dan batas tanggung jawab {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` adalah lapisan operasi CLI yang dapat
digunakan kembali. Fungsi ini menangani pembersihan koneksi dan mengembalikan informasi integritas.
Runner langsung mengekspos `up`, `upTo`, `down`, `reset`, `inspect`, `baseline`, dan
`adoptChecksums`. `createMigrationRunnerWithPlugins` menambahkan hook siklus hidup tanpa
mengubah mesin eksekusi. Gunakan `migrationSqlClient(db)` untuk SQL berparameter
pada koneksi runner saat ini. `loadMigrationFiles(directory)` berbagi pemuat berkas
Node dengan CLI kompatibilitas dan mempertahankan checksum yang diekspor secara eksplisit.
`migrationLockKey(databaseName)` mereproduksi identitas kunci historis CLI tersebut
untuk hook startup; pertahankan identitas yang sama di seluruh titik masuk.

Kysera tetap dapat dipasang secara independen dan mengelola mekanisme persistensi.
Titan menambahkan DI, siklus hidup koneksi, dan konteks transaksi ambien. Omnitron
menambahkan bawaan operasional, perintah, dan diagnostik. Aplikasi mengelola perubahan
skema dan transformasi data khusus domain. Console mengonsumsi hasil RPC;
ia tidak memiliki mesin migrasi dan tidak pernah memegang kredensial basis data.

Untuk pemulihan dan pengiriman notifikasi, lihat [Diagnostik operasional](diagnostics.md).
