---
id: "id/omnitron/migrations"
slug: "/id/docs/omnitron/migrations"
title: "Migrasi database"
description: "Definisikan, periksa, dan jalankan migrasi database melalui API dan CLI Omnitron bersama."
locale: "id"
canonicalId: "omnitron/migrations"
canonicalSha256: "0d8607349b9e8d99"
---

# Migrasi database {#database-migrations}

Gunakan `@omnitron-dev/omnitron/migration` untuk definisi, eksekusi, dan
inspeksi migrasi. `omnitron migrate` menggunakan API yang sama. Aplikasi tidak
memerlukan dependensi Kysera terpisah atau CLI migrasi kedua.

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

`--config path/to/config.ts` memilih konfigurasi lain. Perintah default-nya adalah
`status`; inspeksi tidak pernah menerapkan migrasi. `--daemon` secara eksplisit
memilih registri dan database daemon. Opsi ini tidak dapat digabungkan dengan
`--config`. `--to NAME` menerapkan prefiks inklusif; `--steps N` hanya valid untuk
`down`. Argumen yang tidak valid atau saling bertentangan akan gagal sebelum
membuka database.

`verify` keluar dengan kode 2 untuk definisi yang berubah, file yang hilang
**atau checksum yang tidak dikenal**. Operasi yang berhasil keluar dengan kode 0;
kegagalan lainnya menggunakan kode keluar bukan nol serta menyertakan penyebab dan
panduan pemulihan. Output JSON menggunakan kontrak Omnitron standar
`{ ok, data }` / `{ ok: false, error, diagnostic }`.

Penulisan migrasi CLI langsung memerlukan otoritas siklus hidup mandiri. Pada
controller yang terdaftar, gunakan [rencana skema backend](./cli.md#backend-replacement)
untuk perubahan skema daemon. Untuk ekosistem mandiri yang menyediakan skrip
migrasi paket, `omnitron infra migrate --dry-run` mencantumkan paket yang telah
diresolusi sesuai urutan dependensi.

## Jaminan dan batasan {#guarantees-and-limits}

| Mekanisme | Perilaku |
| --- | --- |
| Eksekusi | Kysera memiliki mesin tunggal, termasuk API kompatibilitas CLI dan Titan |
| Penguncian PostgreSQL | Satu koneksi yang disematkan memegang advisory lock dan menjalankan migrasi; pool satu koneksi tetap berfungsi |
| Atomisitas default | Setiap isi migrasi, baris riwayat, dan checksum di-commit secara bersamaan |
| Atomisitas batch | `transactionMode: 'batch'` melakukan commit untuk seluruh operasi secara bersamaan; memerlukan transaksi dan berhenti saat terjadi kesalahan |
| Inspeksi | `status`, `inspect`, dan dry run tidak membuat tabel atau mengadopsi riwayat |
| Integritas | Definisi SQL memiliki digest konten; callback arbitrer harus menyediakan `checksum` yang stabil |
| Rollback | Definisi yang hilang atau handler `down` yang tidak ada menolak seluruh rencana sebelum rollback dijalankan |
| Percobaan ulang | Tidak ada percobaan ulang membabi buta setelah kegagalan koneksi yang ambigu; periksa riwayat tahan lama terlebih dahulu |
| Pembersihan | Perintah menutup koneksi yang dimilikinya dan mempertahankan baik kegagalan operasi maupun kegagalan pembersihan |

Eksekusi migrasi daemon PostgreSQL dan SQLite lokal yang baru mencatat checksum
melalui mesin yang sama. Definisi daemon prosedural yang lebih lama membawa
digest sumber SHA-256 yang dideklarasikan, yang diperiksa terhadap file sumbernya
yang tidak dapat diubah di CI; transpilasi dan jalur instalasi tidak mengubahnya.
Definisi SQL baru menggunakan `defineSqlMigration` untuk menurunkan digest-nya
secara langsung dari SQL.

Database baru harus lulus `omnitron --json migrate up --daemon` yang diikuti oleh
`omnitron --json migrate verify --daemon`. Baris jurnal lama tanpa checksum tetap
berstatus `unverified`: baik inspeksi maupun `up` lainnya tidak akan mengarang
integritas historis atau mengganti waktu eksekusi yang tercatat. Isi migrasi dan
riwayat yang ada tidak ditulis ulang dengan menambahkan deklarasi checksum.
Memperbarui daemon dengan deklarasi ini memerlukan guardian yang mendukung
[transisi metadata terperiksa](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI kandidat melaporkan guardian yang lebih lama sebelum mengubah status siklus
hidup; hal ini terpisah dari penerapan migrasi skema atau pengadopsian hash historis.

PostgreSQL dan SQLite mendukung perubahan skema transaksional. DDL MySQL dapat
melakukan commit secara implisit, sehingga mode batch menolak MySQL. SQLite tidak
memiliki advisory lock lintas proses: penulis yang berjalan bersamaan dapat gagal
dengan kesalahan busy. Lakukan serialisasi deployment dan tangani kegagalan
tersebut secara eksplisit. Proses yang memiliki driver pool harus mengamati event
error asinkronnya serta promise kueri yang ditolak.

Mode batch menerima handle database root, bukan transaksi milik pemanggil. Hook
penyelesaian plugin berjalan setelah batch melakukan commit.
`MigrationHookError.applied` berarti perubahan database telah di-commit meskipun
observer-nya gagal: jangan menjalankan ulang isi migrasi untuk memperbaiki observer.

## Mengadopsi aplikasi yang sudah ada {#adopt-an-existing-application}

Pertahankan jurnal yang sudah di-deploy, nama versi, pengodean checksum, dan
identitas kunci. Jangan membuat jurnal kedua atau menyimpulkan eksekusi hanya dari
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
Pertahankan identitas tersebut tidak berubah selama rolling deployment. Aplikasi
baru menggunakan checksum inline dan `execution_order` yang monotonik; jurnal
yang sudah ada harus memilih tata letaknya yang sebenarnya. Adaptor menolak kolom
pengurutan yang diminta jika kolom tersebut tidak ada. Pencarian riwayat
PostgreSQL mengikuti `search_path` koneksi; `schema` eksplisit menyematkan
jurnal ke skema tersebut. Sidecar checksum yang dikonfigurasi hanya dibuat saat
penulisan; inspeksi tidak pernah membuatnya. Metode `MigrationHistory` kustom
mendukung batasan penyimpanan yang ada tanpa mengimplementasikan ulang eksekusi,
transaksi, atau penguncian.

Baris historis tanpa checksum berstatus **tidak terverifikasi**, bukan bukti
bahwa sumber tidak berubah. Setelah meninjau artefak yang diterapkan, gunakan API
eksplisit runner `adoptChecksums()` atau `baseline(names)`. Keduanya mengambil
kunci migrasi; keduanya tidak menimpa digest yang sudah ada. Baseline mencatat
eksekusi tanpa menjalankan isi migrasi, sehingga memerlukan bukti bahwa skema
sudah sesuai.

`createHardenedRunner` dan `runMigrationCli` mempertahankan format jurnal Titan,
kunci, dan checksum sumber fungsi sebelumnya untuk deployment yang sudah ada.
Perilaku trust-on-first-use dan rollback-drift-nya tetap menjadi kebijakan
kompatibilitas; aplikasi baru sebaiknya menggunakan `createMigrationRunner`.
Konstruktor error lama diekspor sebagai `LegacyMigrationLockError` dan
`LegacyMigrationChecksumError`.

## Migrasi milik stack {#stack-owned-migrations}

Dependensi database tidak mengotorisasi perubahan skema. Deklarasikan satu pemilik
migrasi berdasarkan alias aplikasinya; nama database dan direktori paket bisa
berbeda:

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
yang sudah ada seperti ditunjukkan di atas. Adaptor riwayat, pengodean checksum,
dan kuncinya tetap independen; array menentukan urutan eksekusi, bukan jurnal yang
digabungkan.

`config` bersifat relatif terhadap `cwd` yang dideklarasikan aplikasi. Build
paket biasa harus mengeluarkan `releaseConfig` di dalam payload terkompilasinya.
Rilis lokal yang dipilih dan deployment jarak jauh menggunakan anggota persis
dari artefak terverifikasi tersebut. Anggota yang hilang, berubah, atau keluar
dari batas jalur akan menolak eksekusi; alias yang diimpor mempertahankan paket
produsennya. Tidak ada fallback ke checkout sumber atau migrator lain.

Rencana ternormalisasi yang sama menggerakkan startup lokal, deployment jarak
jauh, dan diagnosis. Sebelum provisioning, stack lokal memvalidasi kepemilikan,
jalur, dan tujuan koneksi yang telah diresolusi. Sebelum koneksi migrasi pertama,
setiap konfigurasi diimpor dan definisinya diresolusi di dalam proses anak yang
terisolasi. Factory definisi hanya boleh memuat definisi; `connect()` bertanggung
jawab atas pembuatan koneksi. Eksekusi kemudian menggunakan
`executeMigrationOperation` dari SDK milik aplikasi itu sendiri. Callback SQL dan
koneksi tetap dapat gagal saat runtime; preflight bukan bukti bahwa migrasi akan
berhasil.

Konfigurasi menerima `DATABASE_URL` lengkap yang telah diresolusi, termasuk opsi
TLS dan sesi. Jalur database harus cocok dengan database yang dideklarasikan.
Opsi kueri tidak dapat mengganti host, port, database, atau kredensial URL. Pemilik
yang saling bertentangan untuk tujuan teresolusi yang sama akan menolak rencana
tersebut. Resolusi vault terkelola tetap menjadi bagian dari kontrak lingkungan
stack yang ada; rahasia tidak pernah dikirimkan sebagai argumen perintah.

Persiapan migrasi memvalidasi `settings.appEnv` terhadap setiap aplikasi di dalam
stack sebelum memilih pemilik migrasi. Aplikasi yang tidak melakukan migrasi dapat
memiliki penimpaan lingkungannya sendiri; nama aplikasi yang tidak dikenal tetap
menolak rencana tersebut. Setiap migrator yang dipilih hanya menerima lingkungan
aplikasinya sendiri yang telah diresolusi, termasuk rahasia terkelola, bukan
lingkungan anggota stack lainnya.

Semua program yang diminta disiapkan sebelum menjalankan satu pun di antaranya.
Migrasi yang gagal memblokir aktivasi aplikasi kandidat, dan migrasi yang terhenti
tidak pernah dicoba ulang secara otomatis. Registri yang telah di-commit
sebelumnya tetap di-commit: tidak ada transaksi global lintas registri atau
database. Gunakan perubahan skema yang kompatibel, pencadangan, dan
`status`/`verify` sebelum memutuskan cara melanjutkan.

Pemilik migrasi eksplisit pada stack jarak jauh harus menempati satu node yang
tidak ambigu, dan diproses sebelum konsumen. Beberapa pemilik yang tersebar di
node yang berbeda akan ditolak sebelum provisioning: jalur deployment saat ini
tidak memiliki penghalang migrasi global. Aplikasi yang direplikasi tidak direduksi
secara diam-diam menjadi pemilik migrasi sembarang.

### Skrip yang sudah ada {#existing-scripts}

`migrate: true` mempertahankan program konvensional `src/database/migrate.ts` →
`dist/database/migrate.js`, dengan nama database sebagai alias aplikasinya. Untuk
penulisan kompatibilitas ini, `cwd` yang dihilangkan/root tetap mempertahankan
`apps/<database>`; `cwd` lain yang dideklarasikan akan diutamakan. Skrip menerima
`DATABASE_URL` dan field koneksi berawalan aplikasi milik produsen aslinya.
Kontrak lama ini tidak dapat mempertahankan opsi kueri URL dan menolaknya
alih-alih membuang pengaturan TLS atau perutean. `migrationDir`, yang tidak pernah
mengontrol eksekusi, ditolak dengan solusi untuk mendeklarasikan binding eksplisit.

Opt-in yang tidak ada atau bernilai `false` berarti tidak ada migrasi. Node jarak
jauh tidak lagi menyimpulkan izin dari `DATABASE_URL` atau keberadaan skrip
konvensional. Binding boolean lama menjelaskan database lokal masing-masing node;
gunakan pemilik eksplisit untuk database bersama. Alokasi node non-pemilik tidak
pernah melakukan provisioning atau migrasi layanan controller-nya.

### Pratinjau dan diagnosis {#preview-and-diagnosis}

Untuk stack yang terdaftar, migrasi berjalan melalui kontrak peninjauan dan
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
```

`omnitron infra migrate --stack <project>/<stack>` tanpa `--dry-run`, `--status`,
atau keduanya (`--review <sha256>` dan `--request-id <uuid>`) akan ditolak
sebelum membuka koneksi database apa pun. Penggunaan kembali `--request-id` yang
sudah ada tidak pernah memutar ulang migrasi; periksa statusnya dengan
`--status <uuid>`. `[app]` opsional mempersempit peninjauan atau eksekusi ke satu
alias aplikasi. `--status` keluar dengan kode bukan nol setiap kali `state` tanda
terima bukan `succeeded`.

Tanpa `--stack`, pada ekosistem mandiri yang tidak memiliki kebijakan migrasi
stack terdaftar, `omnitron infra migrate [app] [--dry-run]` meresolusi paket
workspace dengan skrip `migrate` dan menjalankan `pnpm run migrate` satu kali per
paket sesuai urutan dependensi. Kebijakan `migrate: false` eksplisit tidak pernah
jatuh ke skrip workspace.

Diagnosis stack Console dan CLI menampilkan pemilik dan ketersediaan program
tanpa mengeksekusi konfigurasi atau membuka koneksi database. Akses database,
kompatibilitas skema, dan penyelesaian migrasi tetap menjadi bukti yang terpisah.
Worker runtime sebaiknya memeriksa skema yang dibutuhkannya melalui API runner
baca-saja alih-alih menerapkan DDL saat startup.

## Periksa rilis kembali sebelum penulisan pertama {#post-write-recovery}

Misalkan sebuah rilis baru menambahkan kolom dan mulai menuliskan data ke dalamnya. Aplikasi yang berjalan sebelumnya mungkin tidak lagi memahami baris yang tersimpan. Tinjau tiga rilis yang telah diterbitkan sebelum menjadwalkan simulasi (*rehearsal*).

| Peran | Pertanyaan |
| --- | --- |
| `incumbent` | Rilis mana yang saat ini melayani lalu lintas? |
| `candidate` | Berkas migrasi mana saja yang ditambahkan oleh rilis yang diusulkan? |
| `recovery` | Rilis kembali mana yang dapat mempertahankan riwayat tersebut setelah penulisan dimulai? |

Titik masuk sisi server `@omnitron-dev/omnitron/recovery-review` membaca sumber Git lokal, manifes, dan arsip. Pembantu ini mengembalikan jalur migrasi yang perlu diperiksa di QA.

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

Berikan `registeredRoot` sebagai direktori konfigurasi fisik absolut dan `apps` sebagai daftar lengkap alias artefak, termasuk payload statis. Setiap peran memerlukan `release`, `manifestSha256`, `storeRoot`, dan `sourceRoot` miliknya sendiri. Gunakan byte manifes yang telah diterbitkan dan checkout sumber yang bersih dengan prefiks konfigurasi yang sama seperti proyek yang terdaftar.

Ketidakcocokan dapat mengidentifikasi berkas yang tidak tercatat, sumber yang tidak ada, atau checksum yang berubah. Pertahankan inventaris asli dan selidiki peran yang terdampak. `reviewHistoricalMigrationScope` dapat menjelaskan batas produsen historis untuk packer yang didukung. Fungsi ini tidak memberikan izin untuk melakukan deployment.

Titik masuk `@omnitron-dev/omnitron/recovery-review` yang sama juga mengekspor pembantu pemulihan handler dan verifikasi transkrip yang digunakan selama kualifikasi luring (*offline*):

- `prepareHandlerRecovery(request)` dan `stageHandlerRecoveryInputs(request, staging)` memvalidasi dan menyiapkan input perubahan handler di ketiga peran tersebut.
- `reviewHandlerRecovery(request, proof)` memeriksa rencana pemulihan yang disiapkan terhadap bukti putar ulang (*replay*) yang ditangkap (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` memvalidasi input profil esbuild yang disematkan (`EsbuildProfile`, `EsbuildPins`) di seluruh artefak rilis.
- `verifyRecoveryTranscript(input)` memverifikasi transkrip pemulihan yang tercatat terhadap hasil kualifikasi yang diharapkan (`RecoveryQualificationExpected`).

Peninjauan sumber yang berhasil masih menyisakan pertanyaan kompatibilitas data. Jalankan Pipeline kualifikasi pemulihan di QA yang terisolasi, uji penulisan baru tersebut, dan periksa rilis kembali terhadap baris-baris data tersebut. Simpan ID eksekusi yang berhasil dan commit probe. Lihat [persyaratan bukti rilis](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrasi PostgreSQL aditif yang ditinjau dan pemilik data {#reviewed-additive-postgres-migrations}

Pemeriksaan deployment `preserve` dan `seamless` biasa menolak penambahan pada riwayat migrasi. Untuk menerapkan migrasi PostgreSQL aditif yang ditinjau di seluruh rilis aktif imutabel **A** (incumbent), kandidat yang disiapkan **B**, dan rilis kembali terpisah yang disiapkan **C** (berbagi riwayat migrasi dan berkas statis milik B sekaligus mampu melayani data yang ditulis oleh B), gunakan `pnpm exec xec migrate-release` bersama pemilik data PostgreSQL yang terpasang secara independen pada penerima.

### Prasyarat {#reviewed-additive-prerequisites}

- Login basis data terpisah untuk aplikasi dan migrasi dengan kontrol eksternal atas semua penulis.
- Titik pemulihan terverifikasi dan penyimpanan audit pada pengontrol.
- Bukti simulasi QA penuh dan terinterupsi yang terisolasi (termasuk putar ulang) yang dihasilkan oleh definisi Pipeline yang ditinjau dan diperiksa sebelum pendaftaran.
- Deployment yang sudah ada mempertahankan kebijakan migrasi saat ini hingga didaftarkan secara eksplisit; CLI tidak dapat mendaftarkan pemilik data pada sebuah host.

### Alur kerja operator {#reviewed-additive-workflow}

1. **Siapkan rilis kembali dengan SDK yang sama (bila diperlukan):** gunakan `pnpm exec xec recovery-handlers --dry-run` (lalu `--review <digest>`) untuk menyiapkan penggantian handler TypeScript yang telah ditinjau terhadap commit B ke dalam ref Git privat (`refs/omnitron/recovery/handlers-<review>`), ekspor dengan `xec recovery-export`, dan terbitkan dengan `xec recovery-issue`. Verifikasi program migrasi historis incumbent secara independen dengan `reviewRegistryCliRelease` dari `@omnitron-dev/omnitron/recovery-review`.
2. **Kualifikasi rangkaian rilis:** `pnpm exec xec migrate-release plan` menulis definisi Pipeline manual untuk rilis A, B, dan C serta commit probe protokol-3 (tambahkan `--approval` dan `--approval-sha256` secara konsisten di seluruh `plan`, `enrollment`, `review`, dan `apply` saat menggunakan delta handler).
3. **Ekspor dan bandingkan input pendaftaran:** setelah Pipeline QA berhasil, `pnpm exec xec migrate-release enrollment` mengekspor digest kualifikasi dan sidik jari pemilik (`deploymentAuthorized: false`) sebelum mengikat pemilik data milik host.
4. **Tinjau dan terapkan:** jalankan `pnpm exec xec migrate-release review`, periksa `digest` yang dikembalikan, lalu jalankan `pnpm exec xec migrate-release apply` dengan `--review <digest>` dan `--operation-id <uuid>` huruf kecil yang baru.

| Disposisi | Arti |
| --- | --- |
| `accepted` | Kandidat B lulus verifikasi dan kesiapan stabil (`3` jendela sehat berturut-turut). |
| `returned` | Incumbent A dilanjutkan pada skema terverifikasi awal, atau rilis kembali C lulus verifikasi pada skema yang telah ditingkatkan. |
| `cancelled` | Pembatasan penulis awal ditolak dengan bukti tidak adanya perubahan. |
| `held` | Tidak ada tindakan berikutnya yang terbukti tersedia; pertahankan reservasi dan periksa melalui `xec migrate-release status --operation-id <uuid>`. |

### API pemilik data — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` mengekspor primitif pemilik data PostgreSQL sisi host yang digunakan oleh penerima terdaftar (`OmnitronPreservedDataOwner` melalui soket Unix privat `0600` di bawah `$OMNITRON_HOME/migration-owner/owner.sock`):

| Ekspor | Tanggung jawab |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Mengikat `MigrationContext` yang disetujui (`qualification`, `layout`), UUID operasi, `MigrationDataHost`, dan `PostgresMigrationStore` ke soket pemilik Netron lokal yang terautentikasi |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Membatasi peran penulis PostgreSQL di seluruh basis data dan membaca status penghalang (*barrier*) |
| `PostgresMigrationStore` / `observePostgresMigration` | Menyimpan tanda terima perintah yang persisten, memverifikasi partisi bulanan, dan mengamati status skema/riwayat fisik |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Mengeksekusi transisi migrasi terawat yang ditinjau dan menghitung digest tinjauan SHA-256 kanonis |
| `reviewRegistryCliRelease` | Memverifikasi program migrasi historis yang diterbitkan oleh registri terhadap sumber, SDK, dan pin lockfile (`RegistryCliReleaseRequest`) |

Lihat [kontrak pemilik data terpasang](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/PRESERVED-MIGRATIONS.md) untuk mode kegagalan, aturan rekonsiliasi, dan batas pemulihan.

## Penggunaan terprogram dan batas tanggung jawab {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` adalah lapisan operasi CLI yang dapat digunakan kembali. Lapisan ini menangani pembersihan koneksi dan mengembalikan informasi integritas. Runner langsung mengekspos `up`, `upTo`, `down`, `reset`, `inspect`, `baseline`, dan `adoptChecksums`. `createMigrationRunnerWithPlugins` menambahkan kait siklus hidup (*lifecycle hooks*) tanpa mengubah mesin eksekusi. Gunakan `migrationSqlClient(db)` untuk SQL berparameter pada koneksi runner saat ini. `loadMigrationFiles(directory)` berbagi pemuat berkas Node dengan CLI kompatibilitas dan mempertahankan checksum eksplisit yang diekspor. `migrationLockKey(databaseName)` mereproduksi identitas kunci historis CLI tersebut untuk kait startup; pertahankan identitas yang sama di seluruh titik masuk.

Kysera tetap dapat dipasang secara independen dan mengelola mekanisme persistensi. Titan menambahkan DI, siklus hidup koneksi, dan konteks transaksi ambien. Omnitron menambahkan default operasional, perintah, dan diagnostik. Aplikasi memiliki perubahan skema dan transformasi data khusus domain. Console mengonsumsi hasil RPC; ia tidak memiliki mesin migrasi dan tidak pernah menyimpan kredensial basis data.

Untuk pemulihan dan pengiriman notifikasi, lihat [Diagnostik operasional](diagnostics.md).
