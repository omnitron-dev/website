---
id: "id/omnitron/migrations"
slug: "/id/docs/omnitron/migrations"
title: "Migrasi basis data"
description: "Definisikan, periksa, dan jalankan migrasi basis data melalui API dan CLI bersama Omnitron."
locale: "id"
canonicalId: "omnitron/migrations"
canonicalSha256: "0ae64bf1e2ead1ff"
---

# Migrasi basis data {#database-migrations}

Gunakan `@omnitron-dev/omnitron/migration` untuk definisi, eksekusi, dan
inspeksi migrasi. `omnitron migrate` menggunakan API yang sama. Aplikasi tidak
memerlukan dependensi Kysera terpisah atau CLI migrasi kedua.

## Mulai dengan satu konfigurasi {#start-with-one-configuration}

Pasang Omnitron dan driver yang digunakan aplikasi Anda. Contoh PostgreSQL ini
meminjam pool melalui adapter ringkas; contoh ini tidak menginisialisasi Titan
DI atau menjalankan daemon.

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

`--config path/to/config.ts` memilih konfigurasi lain. Perintah default-nya
adalah `status`; inspeksi tidak pernah menerapkan migrasi. `--daemon` secara
eksplisit memilih registri dan basis data daemon. Opsi ini tidak dapat
digabungkan dengan `--config`. `--to NAME` menerapkan prefiks inklusif;
`--steps N` hanya valid untuk `down`. Argumen yang tidak valid atau saling
bertentangan akan gagal sebelum membuka basis data.

`verify` keluar dengan kode 2 untuk definisi yang berubah, berkas yang hilang,
**atau checksum yang tidak diketahui**. Operasi yang berhasil keluar dengan
kode 0; kegagalan lain menggunakan kode keluar bukan nol serta menyertakan
penyebab dan panduan pemulihan. Keluaran JSON menggunakan kontrak Omnitron
standar `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Penulisan migrasi CLI langsung memerlukan otoritas siklus hidup mandiri. Pada
controller yang terdaftar, gunakan [rencana skema backend](./cli.md#backend-replacement)
untuk perubahan skema daemon. Untuk ekosistem mandiri yang menyediakan skrip
migrasi paket, `omnitron infra migrate --dry-run` mencantumkan paket yang
terselesaikan dalam urutan dependensi.

## Jaminan dan batasan {#guarantees-and-limits}

| Mekanisme | Perilaku |
| --- | --- |
| Eksekusi | Kysera memiliki mesin tunggal tersebut, termasuk API kompatibilitas CLI dan Titan |
| Penguncian PostgreSQL | Satu koneksi tersemat memegang advisory lock dan mengeksekusi migrasi; pool satu koneksi tetap berfungsi |
| Atomisitas default | Setiap isi migrasi, baris riwayat, dan checksum di-commit bersama |
| Atomisitas batch | `transactionMode: 'batch'` meng-commit seluruh operasi bersama-sama; memerlukan transaksi dan penghentian saat terjadi error |
| Inspeksi | `status`, `inspect`, dan dry run tidak membuat tabel atau mengadopsi riwayat |
| Integritas | Definisi SQL memiliki digest konten; callback arbitrer harus menyediakan `checksum` yang stabil |
| Rollback | Definisi yang hilang atau handler `down` yang hilang menolak seluruh rencana sebelum rollback apa pun |
| Percobaan ulang | Tidak ada percobaan ulang membabi buta setelah kegagalan koneksi yang ambigu; periksa riwayat tahan lama terlebih dahulu |
| Pembersihan | Perintah menutup koneksi miliknya sendiri dan mempertahankan kegagalan operasi maupun pembersihan |

Eksekusi migrasi PostgreSQL daemon baru dan SQLite lokal mencatat checksum
melalui mesin yang sama tersebut. Definisi daemon prosedural yang lebih lama
membawa digest sumber SHA-256 yang dideklarasikan, diperiksa terhadap berkas
sumbernya yang tidak dapat diubah di CI; jalur transpilasi dan instalasi tidak
mengubahnya. Definisi SQL baru menggunakan `defineSqlMigration` untuk
menurunkan digest-nya secara langsung dari SQL.

Basis data baru harus lulus `omnitron --json migrate up --daemon` diikuti oleh
`omnitron --json migrate verify --daemon`. Baris jurnal yang lebih lama tanpa
checksum tetap berstatus `unverified`: baik inspeksi maupun `up` lainnya tidak
mengada-adakan integritas historis atau mengganti waktu eksekusi yang tercatat.
Isi dan riwayat migrasi yang ada tidak ditulis ulang dengan menambahkan
deklarasi checksum. Memperbarui daemon dengan deklarasi ini memerlukan guardian
yang mendukung [transisi metadata terperiksa](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI kandidat melaporkan guardian yang lebih lama sebelum mengubah status siklus
hidup; hal ini terpisah dari penerapan migrasi skema atau pengadopsian hash
historis.

PostgreSQL dan SQLite mendukung perubahan skema transaksional. DDL MySQL dapat
melakukan commit secara implisit, sehingga mode batch menolak MySQL. SQLite tidak
memiliki advisory lock lintas proses: penulis bersamaan dapat gagal dengan
error sibuk. Serialisasikan deployment dan tangani kegagalan tersebut secara
eksplisit. Proses yang memiliki pool driver harus mengamati event error
asinkronnya serta promise kueri yang ditolak.

Mode batch mengambil handle basis data akar, bukan transaksi milik pemanggil.
Hook penyelesaian plugin berjalan setelah batch di-commit.
`MigrationHookError.applied` berarti perubahan basis data telah di-commit
meskipun observer-nya gagal: jangan menjalankan ulang isi migrasi untuk
memperbaiki observer.

## Mengadopsi aplikasi yang sudah ada {#adopt-an-existing-application}

Pertahankan jurnal yang ter-deploy, nama versi, pengodean checksum, dan
identitas kunci. Jangan membuat jurnal kedua atau menyimpulkan eksekusi dari
tabel yang ada.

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

Identitas kunci teks menggunakan `hashtext` PostgreSQL, kompatibel dengan
aplikasi yang sebelumnya menggunakan `pg_advisory_xact_lock(hashtext(...))`.
Pertahankan identitas agar tidak berubah selama rolling deployment. Aplikasi baru
menggunakan checksum inline dan `execution_order` yang monotonik; jurnal yang
ada harus memilih tata letak aktualnya. Adapter menolak kolom pengurutan yang
diminta jika tidak ada. Pencarian riwayat PostgreSQL mengikuti `search_path`
koneksi; `schema` yang eksplisit menyematkan jurnal ke skema tersebut. Sidecar
checksum yang dikonfigurasi hanya dibuat saat penulisan; inspeksi tidak pernah
membuatnya. Metode `MigrationHistory` kustom mendukung batasan penyimpanan yang
ada tanpa mengimplementasikan ulang eksekusi, transaksi, atau penguncian.

Baris historis tanpa checksum berstatus **unverified**, bukan bukti sumber yang
tidak berubah. Setelah meninjau artefak yang diterapkan, gunakan API eksplisit
runner `adoptChecksums()` atau `baseline(names)`. Keduanya mengambil kunci
migrasi; tidak satu pun menimpa digest yang ada. Baseline mencatat eksekusi tanpa
menjalankan isi migrasi, sehingga memerlukan bukti bahwa skema sudah cocok.

`createHardenedRunner` dan `runMigrationCli` mempertahankan format jurnal Titan,
kunci, dan checksum sumber fungsi sebelumnya untuk deployment yang ada. Perilaku
trust-on-first-use dan rollback-drift-nya tetap menjadi kebijakan kompatibilitas;
aplikasi baru sebaiknya menggunakan `createMigrationRunner`. Konstruktor error
lama diekspor sebagai `LegacyMigrationLockError` dan `LegacyMigrationChecksumError`.

## Migrasi milik stack {#stack-owned-migrations}

Dependensi basis data tidak mengotorisasi perubahan skema. Deklarasikan satu
pemilik migrasi melalui alias aplikasinya; nama basis data dan direktori paket
dapat berbeda:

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

Sebuah binding tunggal dapat berupa objek, bukan array. Tipe `MigrationBinding`
diekspor dari `@omnitron-dev/omnitron`. Setiap modul mengekspor
`defineMigrationConfig` yang ada seperti yang ditunjukkan di atas. Adapter
riwayat, pengodean checksum, dan kuncinya tetap independen; array menentukan
urutan eksekusi, bukan jurnal yang digabungkan.

`config` bersifat relatif terhadap `cwd` yang dideklarasikan aplikasi. Build paket
biasa harus memancarkan `releaseConfig` di dalam payload terkompilasinya. Rilis
lokal terpilih dan deployment jarak jauh menggunakan anggota persis dari artefak
terverifikasi tersebut. Anggota yang hilang, berubah, atau keluar dari batas
akan menolak eksekusi; alias yang diimpor tetap mempertahankan paket
produsennya. Tidak ada fallback ke checkout sumber atau migrator lain.

Rencana ternormalisasi yang sama menggerakkan startup lokal, deployment jarak
jauh, dan diagnosis. Sebelum penyediaan, stack lokal memvalidasi kepemilikan,
jalur, dan tujuan koneksi yang terselesaikan. Sebelum koneksi migrasi pertama,
setiap konfigurasi diimpor dan definisinya diselesaikan dalam child terisolasi.
Factory definisi hanya boleh memuat definisi; `connect()` memiliki pembuatan
koneksi. Eksekusi kemudian menggunakan `executeMigrationOperation` dari SDK
aplikasi itu sendiri. Callback SQL dan koneksi masih dapat gagal saat runtime;
preflight bukan bukti bahwa migrasi akan berhasil.

Konfigurasi menerima `DATABASE_URL` terselesaikan yang lengkap, termasuk opsi
TLS dan sesi. Jalur basis data harus cocok dengan basis data yang
dideklarasikan. Opsi kueri tidak dapat menggantikan host, port, basis data, atau
kredensial URL. Pemilik yang saling bertentangan atas tujuan terselesaikan yang
sama akan menolak rencana. Resolusi vault terkelola tetap menjadi bagian dari
kontrak lingkungan stack yang ada; rahasia tidak pernah dikirim sebagai argumen
perintah.

Persiapan migrasi memvalidasi `settings.appEnv` terhadap setiap aplikasi di
dalam stack sebelum memilih pemilik migrasi. Aplikasi yang tidak melakukan
migrasi dapat memiliki penimpaan lingkungannya sendiri; nama aplikasi yang tidak
dikenal tetap menolak rencana. Setiap migrator terpilih hanya menerima
lingkungan aplikasinya sendiri yang terselesaikan, termasuk rahasia terkelola,
bukan lingkungan anggota stack lainnya.

Semua program yang diminta disiapkan sebelum mengeksekusi salah satunya.
Migrasi yang gagal memblokir aktivasi aplikasi kandidat, dan migrasi yang
terinterupsi tidak pernah dicoba ulang secara otomatis. Registri yang
sebelumnya telah di-commit tetap ter-commit: tidak ada transaksi global lintas
registri atau basis data. Gunakan perubahan skema yang kompatibel, cadangan,
dan `status`/`verify` sebelum memutuskan cara melanjutkan.

Pemilik migrasi eksplisit pada stack jarak jauh harus menempati satu node yang
tidak ambigu, diproses sebelum konsumen. Beberapa pemilik yang tersebar di node
yang berbeda ditolak sebelum penyediaan: jalur deployment saat ini tidak
memiliki penghalang migrasi global. Aplikasi yang direplikasi tidak secara diam-diam
direduksi menjadi pemilik migrasi sembarang.

### Skrip yang sudah ada {#existing-scripts}

`migrate: true` mempertahankan program konvensional `src/database/migrate.ts` →
`dist/database/migrate.js`, dengan nama basis data sebagai alias aplikasinya.
Untuk penulisan kompatibilitas ini, `cwd` yang dihilangkan/root tetap
mempertahankan `apps/<database>`; `cwd` lain yang dideklarasikan lebih
diutamakan. Skrip menerima `DATABASE_URL` dan bidang koneksi berawalan aplikasi
dari produsen asli. Kontrak lama ini tidak dapat mempertahankan opsi kueri URL
dan menolaknya alih-alih membuang pengaturan TLS atau perutean. `migrationDir`,
yang tidak pernah mengontrol eksekusi, ditolak dengan solusi untuk
mendeklarasikan binding eksplisit.

Keikutsertaan yang tidak ada atau bernilai false berarti tidak ada migrasi. Node
jarak jauh tidak lagi menyimpulkan izin dari `DATABASE_URL` atau keberadaan
skrip konvensional. Binding boolean lama mendeskripsikan basis data lokal
masing-masing node; gunakan pemilik eksplisit untuk basis data bersama. Alokasi
node non-pemilik tidak pernah menyediakan atau memigrasikan layanan
controller-nya.

### Pratinjau dan diagnosis {#preview-and-diagnosis}

Untuk stack terdaftar, migrasi berjalan melalui kontrak peninjauan dan eksekusi
`OmnitronProject` milik daemon (`reviewStackMigrations`, `migrateStack`,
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

Menambahkan `--release <id> --ledger <file>` (array JSON berurutan hingga 512
KiB per program migrasi) merutekan melalui `OmnitronProject.reviewReleaseMigrations`
dan `migrateRelease`, memvalidasi setiap ledger program terhadap binding
PostgreSQL yang dipertahankan, meninjau paling banyak satu perubahan mount
gateway baca-saja (`gatewayTransition`, `activationAuthorized: false`),
melaporkan konflik sumber daya aktif *sebelum* penghentian aplikasi (dan
memeriksa ulang tepat sebelum eksekusi), serta hanya mengizinkan bypass
unknown-dump yang telah ditinjau pada kontainer PostgreSQL yang terbukti
dipensiunkan (`retiredBackup`).

`omnitron infra migrate --stack <project>/<stack>` polos tanpa `--dry-run`,
`--status`, atau keduanya `--review <sha256>` dan `--request-id <uuid>` ditolak
sebelum membuka koneksi basis data apa pun. Penggunaan kembali `--request-id`
yang sudah ada tidak pernah memutar ulang migrasi; periksa statusnya dengan
`--status <uuid>` sebagai gantinya. `[app]` opsional mempersempit peninjauan atau
eksekusi ke satu alias aplikasi. `--status` keluar dengan nilai bukan nol
kapan pun `state` tanda terima bukan `succeeded`.

Tanpa `--stack`, pada ekosistem mandiri tanpa kebijakan migrasi stack
terdaftar, `omnitron infra migrate [app] [--dry-run]` menyelesaikan paket
workspace dengan skrip `migrate` dan menjalankan `pnpm run migrate` satu kali
per paket dalam urutan dependensi. Kebijakan `migrate: false` eksplisit tidak
pernah jatuh ke skrip workspace.

Diagnosis stack Console dan CLI menampilkan pemilik dan ketersediaan program
tanpa mengeksekusi konfigurasi atau membuka koneksi basis data. Akses basis
data, kompatibilitas skema, dan penyelesaian migrasi tetap menjadi bukti yang
terpisah. Worker runtime sebaiknya memeriksa skema yang diperlukannya melalui
API runner baca-saja alih-alih menerapkan DDL saat startup.

## Periksa rilis pengembalian sebelum penulisan pertama {#post-write-recovery}

Misalkan rilis baru menambahkan sebuah kolom dan mulai menulis ke dalamnya. Aplikasi
yang berjalan sebelumnya mungkin tidak lagi memahami baris data yang tersimpan. Tinjau
tiga rilis yang diterbitkan sebelum menjadwalkan latihan.

| Peran | Pertanyaan |
| --- | --- |
| `incumbent` | Rilis mana yang saat ini melayani trafik? |
| `candidate` | Berkas migrasi mana yang ditambahkan oleh rilis yang diusulkan? |
| `recovery` | Rilis pengembalian mana yang dapat mempertahankan riwayat tersebut setelah penulisan dimulai? |

Titik masuk sisi server `@omnitron-dev/omnitron/recovery-review` membaca
sumber Git lokal, manifes, dan arsip. Pembantu ini mengembalikan jalur
migrasi untuk diperiksa di QA.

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

Berikan `registeredRoot` sebagai direktori konfigurasi fisik absolut
dan `apps` sebagai daftar lengkap alias artefak, termasuk payload statis.
Setiap peran membutuhkan `release`, `manifestSha256`, `storeRoot`, dan
`sourceRoot` miliknya sendiri. Gunakan byte manifes yang diterbitkan dan checkout
sumber yang bersih dengan awalan konfigurasi yang sama seperti proyek terdaftar.

Ketidakcocokan dapat mengidentifikasi berkas yang tidak tercatat, sumber yang tidak ada, atau checksum yang berubah.
Pertahankan inventaris asli dan selidiki peran yang terdampak.
`reviewHistoricalMigrationScope` dapat menjelaskan batas produsen historis
untuk packer yang didukung. Fungsi ini tidak memberikan izin untuk melakukan deployment.

Titik masuk `@omnitron-dev/omnitron/recovery-review` yang sama juga mengekspor pembantu
pemulihan handler dan verifikasi transkrip yang digunakan selama kualifikasi
offline:

- `prepareHandlerRecovery(request)` dan `stageHandlerRecoveryInputs(request, staging)`
  memvalidasi dan menata input perubahan handler di ketiga peran.
- `reviewHandlerRecovery(request, proof)` memeriksa rencana pemulihan yang telah ditata
  terhadap bukti pemutaran ulang yang tertangkap (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` memvalidasi input profil esbuild yang disematkan
  (`EsbuildProfile`, `EsbuildPins`) di seluruh artefak rilis.
- `verifyRecoveryTranscript(input)` memverifikasi transkrip pemulihan yang tercatat
  terhadap hasil kualifikasi yang diharapkan (`RecoveryQualificationExpected`).

Peninjauan sumber yang berhasil masih menyisakan pertanyaan kompatibilitas data.
Jalankan Pipeline kualifikasi pemulihan di QA terisolasi, uji coba penulisan
baru, dan periksa rilis pengembalian terhadap baris-baris data tersebut. Simpan ID
eksekusi yang berhasil dan commit probe. Lihat
[persyaratan bukti rilis](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrasi PostgreSQL aditif yang ditinjau dan pemilik data {#reviewed-additive-postgres-migrations}

Pemeriksaan deployment `preserve` dan `seamless` biasa menolak penambahan pada
riwayat migrasi. Untuk menerapkan migrasi PostgreSQL aditif yang ditinjau di seluruh
rilis aktif yang tidak dapat diubah **A** (incumbent), kandidat yang disiapkan **B**, dan
rilis pengembalian terpisah yang disiapkan **C** (berbagi riwayat migrasi dan
berkas statis B sambil tetap mampu melayani data yang ditulis oleh B), gunakan `pnpm exec xec migrate-release`
bersama dengan pemilik data PostgreSQL yang terpasang secara independen pada penerima.

### Prasyarat {#reviewed-additive-prerequisites}

- Login basis data aplikasi dan migrasi yang terpisah dengan kontrol eksternal atas
  semua penulis.
- Titik pemulihan terverifikasi dan penyimpanan audit pada pengendali.
- Bukti latihan QA penuh dan terinterupsi yang terisolasi (termasuk pemutaran ulang) yang dihasilkan
  oleh definisi Pipeline yang ditinjau dan diperiksa sebelum pendaftaran.
- Deployment yang ada mempertahankan kebijakan migrasi saat ini hingga didaftarkan
  secara eksplisit; CLI tidak dapat mendaftarkan pemilik data di sebuah host.

### Alur kerja operator {#reviewed-additive-workflow}

1. **Tata rilis pengembalian dengan SDK yang sama (jika diperlukan):** gunakan
   `pnpm exec xec recovery-handlers --dry-run` (lalu `--review <digest>`) untuk
   menata penggantian handler TypeScript yang telah ditinjau terhadap commit B ke dalam
   referensi Git privat (`refs/omnitron/recovery/handlers-<review>`), ekspor dengan
   `xec recovery-export`, dan terbitkan dengan `xec recovery-issue`. Verifikasi program
   migrasi historis incumbent secara independen dengan `reviewRegistryCliRelease`
   dari `@omnitron-dev/omnitron/recovery-review`.
2. **Kualifikasikan rangkaian rilis:** `pnpm exec xec migrate-release plan` menulis
   definisi Pipeline manual untuk rilis A, B, dan C serta commit probe protokol-3
   (tambahkan `--approval` dan `--approval-sha256` secara konsisten di seluruh `plan`,
   `enrollment`, `review`, dan `apply` saat menggunakan delta handler).
3. **Ekspor dan bandingkan input pendaftaran:** setelah Pipeline QA berhasil,
   `pnpm exec xec migrate-release enrollment` mengekspor digest kualifikasi
   dan sidik jari pemilik (`deploymentAuthorized: false`) sebelum mengikat
   pemilik data host.
4. **Tinjau dan terapkan:** jalankan `pnpm exec xec migrate-release review`, periksa
   `digest` yang dikembalikan, lalu jalankan `pnpm exec xec migrate-release apply` dengan
   `--review <digest>` dan `--operation-id <uuid>` huruf kecil yang baru.

| Disposisi | Arti |
| --- | --- |
| `accepted` | Kandidat B lolos verifikasi dan kesiapan stabil (`3` jendela sehat berturut-turut). |
| `returned` | Incumbent A dilanjutkan pada skema terverifikasi asli, atau rilis pengembalian C lolos verifikasi pada skema yang dimajukan. |
| `cancelled` | Pembatasan penulis awal ditolak dengan bukti tidak ada perubahan. |
| `held` | Tidak ada tindakan berikutnya yang terbukti; pertahankan reservasi dan periksa melalui `xec migrate-release status --operation-id <uuid>`. |

### API pemilik data — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` mengekspor primitif pemilik data
PostgreSQL sisi host yang digunakan oleh penerima terdaftar (`OmnitronPreservedDataOwner` melalui
soket Unix privat `0600` di bawah `$OMNITRON_HOME/migration-owner/owner.sock`):

| Ekspor | Tanggung Jawab |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Mengikat `MigrationContext` yang disetujui (`qualification`, `layout`), UUID operasi, `MigrationDataHost`, dan `PostgresMigrationStore` ke soket pemilik Netron lokal yang terautentikasi |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Membatasi peran penulis PostgreSQL di seluruh basis data dan membaca status penghalang |
| `PostgresMigrationStore` / `observePostgresMigration` | Menyimpan tanda terima perintah yang tahan lama, memverifikasi partisi bulanan, dan mengamati status skema/riwayat fisik |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Menjalankan transisi migrasi yang dipertahankan dan ditinjau serta menghitung digest peninjauan SHA-256 kanonis |
| `reviewRegistryCliRelease` | Memverifikasi program migrasi historis yang diterbitkan oleh registri terhadap sumber, SDK, dan pin berkas kunci (`RegistryCliReleaseRequest`) |

Lihat [kontrak pemilik data terpasang](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/PRESERVED-MIGRATIONS.md)
untuk mode kegagalan, aturan rekonsiliasi, dan batas pemulihan.

## Penggunaan terprogram dan batas tanggung jawab {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` adalah lapisan operasi CLI yang dapat
digunakan kembali. Lapisan ini menangani pembersihan koneksi dan mengembalikan informasi integritas. Runner
langsung mengekspos `up`, `upTo`, `down`, `reset`, `inspect`, `baseline`, dan
`adoptChecksums`. `createMigrationRunnerWithPlugins` menambahkan hook siklus hidup tanpa
mengubah mesin eksekusi. Gunakan `migrationSqlClient(db)` untuk SQL berparameter
pada koneksi runner saat ini. `loadMigrationFiles(directory)` berbagi pemuat berkas
Node dengan CLI kompatibilitas dan mempertahankan checksum yang diekspor secara eksplisit.
`migrationLockKey(databaseName)` mereproduksi identitas kunci historis CLI tersebut
untuk hook startup; pertahankan identitas yang sama di semua titik masuk.

Kysera tetap dapat dipasang secara independen dan memiliki mekanisme persistensi.
Titan menambahkan DI, siklus hidup koneksi, dan konteks transaksi ambien. Omnitron
menambahkan default operasional, perintah, dan diagnostik. Aplikasi memiliki perubahan
skema dan transformasi data khusus domain. Console mengonsumsi hasil RPC;
komponen ini tidak memiliki mesin migrasi dan tidak pernah memiliki kredensial basis data.

Untuk pemulihan dan pengiriman notifikasi, lihat [Diagnostik operasional](diagnostics.md).
