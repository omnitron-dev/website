---
id: "id/omnitron/migrations"
slug: "/id/docs/omnitron/migrations"
title: "Migrasi basis data"
description: "Definisikan, periksa, dan jalankan migrasi basis data melalui API dan CLI Omnitron bersama."
locale: "id"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migrasi basis data {#database-migrations}

Gunakan `@omnitron-dev/omnitron/migration` untuk definisi, eksekusi, dan
inspeksi migrasi. `omnitron migrate` menggunakan API yang sama tersebut. Aplikasi
tidak memerlukan dependensi Kysera terpisah maupun CLI migrasi kedua.

## Mulai dengan satu konfigurasi {#start-with-one-configuration}

Pasang Omnitron dan driver yang digunakan aplikasi Anda. Contoh PostgreSQL ini
meminjam sebuah pool melalui adaptor sempit; hal ini tidak menginisialisasi
Titan DI atau memulai daemon.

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
eksplisit memilih registri dan basis data milik daemon. Opsi ini tidak dapat
digabungkan dengan `--config`. `--to NAME` menerapkan awalan inklusif;
`--steps N` hanya berlaku untuk `down`. Argumen yang tidak valid atau saling
bertentangan gagal sebelum membuka basis data.

`verify` keluar dengan kode 2 untuk definisi yang berubah, berkas yang hilang
**atau checksum yang tidak dikenal**. Operasi yang berhasil keluar dengan kode
0; kegagalan lain menggunakan kode keluar bukan nol serta menyertakan penyebab
dan panduan pemulihan. Keluaran JSON menggunakan kontrak Omnitron standar
`{ ok, data }` / `{ ok: false, error, diagnostic }`.

Penulisan migrasi CLI langsung memerlukan otoritas siklus hidup mandiri. Pada controller yang terdaftar, gunakan [rencana skema backend](./cli.md#backend-replacement) untuk perubahan skema daemon. Untuk ekosistem mandiri yang menyediakan skrip migrasi paket, `omnitron infra migrate --dry-run` mencantumkan paket-paket yang terurai dalam urutan dependensi.

## Jaminan dan batasan {#guarantees-and-limits}

| Mekanisme | Perilaku |
| --- | --- |
| Eksekusi | Kysera memiliki satu mesin tunggal, termasuk API kompatibilitas CLI dan Titan |
| Penguncian PostgreSQL | Satu koneksi yang disematkan memegang kunci advisori dan mengeksekusi migrasi; pool satu koneksi dapat berfungsi |
| Atomisitas bawaan | Setiap isi migrasi, baris riwayat, dan checksum di-commit bersama |
| Atomisitas batch | `transactionMode: 'batch'` men-commit seluruh operasi bersama-sama; memerlukan transaksi dan berhenti saat terjadi kesalahan |
| Inspeksi | `status`, `inspect`, dan dry run tidak membuat tabel atau mengadopsi riwayat |
| Integritas | Definisi SQL memiliki digest konten; callback arbitrer harus menyediakan `checksum` yang stabil |
| Rollback | Definisi yang hilang atau handler `down` yang hilang menolak seluruh rencana sebelum rollback apa pun dilakukan |
| Coba ulang | Tidak ada coba ulang membabi buta setelah kegagalan koneksi yang ambigu; periksa riwayat persisten terlebih dahulu |
| Pembersihan | Perintah menutup koneksi yang dimilikinya dan mempertahankan baik kegagalan operasi maupun kegagalan pembersihan |

Eksekusi migrasi PostgreSQL daemon dan SQLite lokal yang baru mencatat checksum
melalui mesin yang sama tersebut. Definisi daemon prosedural yang lebih lama
membawa digest sumber SHA-256 yang dideklarasikan, diperiksa terhadap berkas
sumbernya yang tidak dapat diubah di CI; jalur transpilasi dan instalasi tidak
mengubahnya. Definisi SQL baru menggunakan `defineSqlMigration` untuk menurunkan
digest-nya langsung dari SQL.

Basis data baru harus lolos `omnitron --json migrate up --daemon` yang diikuti
oleh `omnitron --json migrate verify --daemon`. Baris jurnal lama tanpa checksum
tetap berstatus `unverified`: baik inspeksi maupun `up` berikutnya tidak
menciptakan integritas historis atau menggantikan waktu eksekusi yang tercatat.
Isi dan riwayat migrasi yang sudah ada tidak ditulis ulang dengan menambahkan
deklarasi checksum. Memperbarui daemon dengan deklarasi ini memerlukan guardian
yang mendukung [transisi metadata terperiksa](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI kandidat melaporkan guardian yang lebih lama sebelum mengubah status siklus
hidup; hal ini terpisah dari penerapan migrasi skema atau adopsi hash historis.

PostgreSQL dan SQLite mendukung perubahan skema transaksional. DDL MySQL dapat
melakukan commit secara implisit, sehingga mode batch menolak MySQL. SQLite tidak
memiliki kunci advisori lintas-proses: penulis konkuren dapat gagal dengan galat
sibuk. Serialisasikan deployment dan tangani kegagalan tersebut secara eksplisit.
Proses yang memiliki driver pool harus mengamati event galat asinkronnya serta
promise kueri yang ditolak.

Mode batch mengambil pegangan basis data akar, bukan transaksi milik pemanggil.
Hook penyelesaian plugin berjalan setelah batch di-commit.
`MigrationHookError.applied` berarti perubahan basis data telah di-commit meskipun
pengamatnya gagal: jangan jalankan ulang isi migrasi untuk memperbaiki pengamat.

## Mengadopsi aplikasi yang sudah ada {#adopt-an-existing-application}

Pertahankan jurnal yang sudah di-deploy, nama versi, pengkodean checksum, dan
identitas kunci. Jangan membuat jurnal kedua atau menyimpulkan eksekusi hanya
dari tabel yang sudah ada.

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

Identitas kunci teks menggunakan `hashtext` PostgreSQL, kompatibel dengan aplikasi
yang sebelumnya menggunakan `pg_advisory_xact_lock(hashtext(...))`. Pertahankan
identitas tersebut tidak berubah selama rolling deployment. Aplikasi baru
menggunakan checksum sebaris dan `execution_order` monotonik; jurnal yang sudah
ada harus memilih tata letak aktualnya. Adaptor menolak kolom pengurutan yang
diminta jika tidak ada. Pencarian riwayat PostgreSQL mengikuti `search_path`
koneksi; `schema` eksplisit menyematkan jurnal ke skema tersebut. Sidecar
checksum yang dikonfigurasi hanya dibuat saat penulisan; inspeksi tidak pernah
membuatnya. Metode `MigrationHistory` kustom mendukung batasan penyimpanan yang
ada tanpa mengimplementasikan ulang eksekusi, transaksi, atau penguncian.

Baris historis tanpa checksum berstatus **unverified**, bukan bukti sumber yang
tidak berubah. Setelah meninjau artefak yang diterapkan, gunakan API eksplisit
runner `adoptChecksums()` atau `baseline(names)`. Keduanya mengambil kunci
migrasi; keduanya tidak menimpa digest yang sudah ada. Baseline mencatat
eksekusi tanpa menjalankan isi migrasi, sehingga memerlukan bukti bahwa skema
sudah sesuai.

`createHardenedRunner` dan `runMigrationCli` mempertahankan format jurnal Titan,
kunci, dan checksum sumber-fungsi sebelumnya untuk deployment yang ada. Perilaku
trust-on-first-use dan rollback-drift tetap menjadi kebijakan kompatibilitas;
aplikasi baru harus menggunakan `createMigrationRunner`. Konstruktor galat lawas
diekspor sebagai `LegacyMigrationLockError` dan `LegacyMigrationChecksumError`.

## Migrasi yang dimiliki stack {#stack-owned-migrations}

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

Satu binding tunggal dapat berupa objek alih-alih array. Tipe `MigrationBinding`
diekspor dari `@omnitron-dev/omnitron`. Setiap modul mengekspor
`defineMigrationConfig` yang ada seperti yang ditunjukkan di atas. Adaptor
riwayat, pengkodean checksum, dan kuncinya tetap independen; array menentukan
urutan eksekusi, bukan jurnal yang digabungkan.

`config` bersifat relatif terhadap `cwd` yang dideklarasikan aplikasi. Build
paket biasa harus memancarkan `releaseConfig` di dalam payload terkompilasinya.
Rilis lokal terpilih dan deployment jarak jauh menggunakan anggota persis
tersebut dari artefak yang terverifikasi. Anggota yang hilang, berubah, atau
keluar batas akan menolak eksekusi; alias yang diimpor mempertahankan paket
produsennya. Tidak ada fallback ke checkout sumber atau migrator lain.

Rencana ternormalisasi yang sama menggerakkan startup lokal, deployment jarak
jauh, dan diagnosis. Sebelum penyediaan, stack lokal memvalidasi kepemilikan,
jalur, dan tujuan koneksi yang terurai. Sebelum koneksi migrasi pertama, setiap
konfigurasi diimpor dan definisinya diuraikan dalam proses anak terisolasi.
Factory definisi hanya boleh memuat definisi; `connect()` memiliki pembuatan
koneksi. Eksekusi kemudian menggunakan `executeMigrationOperation` dari SDK
aplikasi itu sendiri. Callback SQL dan koneksi tetap dapat gagal saat runtime;
preflight bukanlah bukti bahwa migrasi akan berhasil.

Sebuah konfigurasi menerima `DATABASE_URL` terurai yang lengkap, termasuk opsi
TLS dan sesi. Jalur basis data harus sesuai dengan basis data yang
dideklarasikan. Opsi kueri tidak dapat menggantikan host, port, basis data, atau
kredensial URL. Pemilik yang saling bertentangan atas tujuan terurai yang sama
akan menolak rencana. Resolusi vault terkelola tetap menjadi bagian dari
kontrak lingkungan stack yang ada; rahasia tidak pernah dikirimkan sebagai
argumen perintah.

Persiapan migrasi memvalidasi `settings.appEnv` terhadap setiap aplikasi dalam
stack sebelum memilih pemilik migrasi. Aplikasi yang tidak melakukan migrasi
dapat memiliki penimpaan lingkungannya sendiri; nama aplikasi yang tidak dikenal
tetap menolak rencana. Setiap migrator yang dipilih hanya menerima lingkungan
aplikasinya sendiri yang terurai, termasuk rahasia terkelola, bukan lingkungan
anggota stack lainnya.

Semua program yang diminta disiapkan sebelum menjalankan apa pun. Migrasi yang
gagal memblokir aktivasi aplikasi kandidat, dan migrasi yang terganggu tidak
pernah dicoba ulang secara otomatis. Registri yang telah di-commit sebelumnya
tetap di-commit: tidak ada transaksi global lintas registri atau basis data.
Gunakan perubahan skema yang kompatibel, pencadangan, serta `status`/`verify`
sebelum memutuskan cara melanjutkan.

Pemilik migrasi eksplisit pada stack jarak jauh harus menempati satu node yang
tidak ambigu, diproses sebelum konsumen. Beberapa pemilik yang tersebar di node
yang berbeda ditolak sebelum penyediaan: jalur deployment saat ini tidak
memiliki penghalang migrasi global. Aplikasi yang direplikasi tidak direduksi
secara diam-diam menjadi pemilik migrasi arbitrer.

### Skrip yang ada {#existing-scripts}

`migrate: true` mempertahankan program konvensional `src/database/migrate.ts` →
`dist/database/migrate.js`, dengan nama basis data sebagai alias aplikasinya.
Untuk penulisan kompatibilitas ini, `cwd` yang dihilangkan/akar mempertahankan
`apps/<database>`; `cwd` lain yang dideklarasikan akan diutamakan. Skrip
menerima `DATABASE_URL` dan bidang koneksi berawalan aplikasi milik produsen
asli. Kontrak lawas ini tidak dapat mempertahankan opsi kueri URL dan menolaknya
alih-alih membuang pengaturan TLS atau perutean. `migrationDir`, yang tidak
pernah mengendalikan eksekusi, ditolak dengan solusi untuk mendeklarasikan
binding eksplisit.

Opt-in yang tidak ada atau bernilai false berarti tidak ada migrasi. Node jarak
jauh tidak lagi menyimpulkan izin dari `DATABASE_URL` atau keberadaan skrip
konvensional. Binding boolean lawas mendeskripsikan basis data lokal
masing-masing node; gunakan pemilik eksplisit untuk basis data bersama. Alokasi
node non-pemilik tidak pernah menyediakan atau memigrasikan layanan
controller-nya.

### Pratinjau dan diagnosis {#preview-and-diagnosis}

Untuk stack terdaftar, migrasi berjalan melalui kontrak tinjauan dan eksekusi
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
```

`omnitron infra migrate --stack <project>/<stack>` polos tanpa `--dry-run`,
`--status`, atau kombinasi `--review <sha256>` dan `--request-id <uuid>`
ditolak sebelum membuka koneksi basis data apa pun. Menggunakan kembali
`--request-id` yang sudah ada tidak pernah memutar ulang migrasi; periksa
statusnya dengan `--status <uuid>` sebagai gantinya. `[app]` opsional
mempersempit tinjauan atau eksekusi ke satu alias aplikasi. `--status` keluar
dengan nilai bukan nol setiap kali `state` tanda terima bukan `succeeded`.

Tanpa `--stack`, pada ekosistem mandiri tanpa kebijakan migrasi stack
terdaftar, `omnitron infra migrate [app] [--dry-run]` menguraikan paket ruang
kerja dengan skrip `migrate` dan menjalankan `pnpm run migrate` sekali per
paket dalam urutan dependensi. Kebijakan `migrate: false` eksplisit tidak
pernah jatuh ke skrip ruang kerja.

Diagnosis stack Console dan CLI menampilkan pemilik dan ketersediaan program
tanpa mengeksekusi konfigurasi atau membuka koneksi basis data. Akses basis
data, kompatibilitas skema, dan penyelesaian migrasi tetap menjadi bukti
terpisah. Worker runtime harus memeriksa skema yang diperlukan melalui API
runner baca-saja alih-alih menerapkan DDL saat startup.

## Periksa rilis pengembalian sebelum penulisan pertama {#post-write-recovery}

Misalkan rilis baru menambahkan kolom dan mulai menulisnya. Aplikasi yang
sebelumnya berjalan mungkin tidak lagi memahami baris yang disimpan. Tinjau tiga
rilis yang diterbitkan sebelum menjadwalkan uji coba.

| Peran | Pertanyaan |
| --- | --- |
| `incumbent` | Rilis mana yang saat ini melayani lalu lintas? |
| `candidate` | File migrasi mana yang ditambahkan oleh rilis yang diusulkan? |
| `recovery` | Rilis pengembalian mana yang dapat mempertahankan riwayat tersebut setelah penulisan dimulai? |

Titik masuk sisi server `@omnitron-dev/omnitron/recovery-review` membaca
sumber Git lokal, manifes, dan arsip. Helper ini mengembalikan jalur migrasi
untuk diperiksa di QA.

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
Setiap peran memerlukan `release`, `manifestSha256`, `storeRoot`, dan
`sourceRoot` miliknya sendiri. Gunakan byte manifes yang diterbitkan dan checkout sumber yang bersih
dengan awalan konfigurasi yang sama seperti proyek terdaftar.

Ketidakcocokan dapat mengidentifikasi file yang tidak tercatat, sumber yang tidak ada, atau checksum yang berubah.
Pertahankan inventaris asli dan selidiki peran yang terdampak.
`reviewHistoricalMigrationScope` dapat menjelaskan batas produsen historis
untuk packer yang didukung. Ini tidak memberikan izin untuk men-deploy.

Titik masuk `@omnitron-dev/omnitron/recovery-review` yang sama juga mengekspor
helper pemulihan handler dan verifikasi transkrip yang digunakan selama kualifikasi
luring:

- `prepareHandlerRecovery(request)` dan `stageHandlerRecoveryInputs(request, staging)`
  memvalidasi dan menyiapkan input perubahan handler di ketiga peran.
- `reviewHandlerRecovery(request, proof)` memeriksa rencana pemulihan yang disiapkan
  terhadap bukti pemutaran ulang yang ditangkap (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` memvalidasi input profil esbuild yang disematkan
  (`EsbuildProfile`, `EsbuildPins`) di seluruh artefak rilis.
- `verifyRecoveryTranscript(input)` memverifikasi transkrip pemulihan yang direkam
  terhadap hasil kualifikasi yang diharapkan (`RecoveryQualificationExpected`).

Tinjauan sumber yang berhasil masih menyisakan pertanyaan kompatibilitas data.
Jalankan Pipeline kualifikasi pemulihan di QA terisolasi, uji penulisan
baru, dan periksa rilis pengembalian terhadap baris-baris tersebut. Simpan ID eksekusi
yang berhasil dan commit probe. Lihat
[persyaratan bukti rilis](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Penggunaan terprogram dan batas tanggung jawab {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` adalah lapisan operasi CLI yang
dapat digunakan kembali. Lapisan ini menangani pembersihan koneksi dan mengembalikan informasi integritas. Runner
langsung mengekspos `up`, `upTo`, `down`, `reset`, `inspect`, `baseline`, dan
`adoptChecksums`. `createMigrationRunnerWithPlugins` menambahkan hook siklus hidup tanpa
mengubah mesin eksekusi. Gunakan `migrationSqlClient(db)` untuk SQL berparameter
pada koneksi runner saat ini. `loadMigrationFiles(directory)` berbagi
pemuat file Node dengan CLI kompatibilitas dan mempertahankan checksum yang diekspor
secara eksplisit. `migrationLockKey(databaseName)` mereproduksi identitas kunci historis
CLI tersebut untuk hook startup; pertahankan identitas yang sama di semua titik masuk.

Kysera tetap dapat diinstal secara independen dan menangani mekanisme persistensi.
Titan menambahkan DI, siklus hidup koneksi, dan konteks transaksi ambien. Omnitron
menambahkan default operasional, perintah, dan diagnostik. Aplikasi menangani perubahan
skema dan transformasi data khusus domain. Console mengonsumsi hasil RPC;
Console tidak memiliki mesin migrasi dan tidak pernah menyimpan kredensial basis data.

Untuk pemulihan dan pengiriman notifikasi, lihat [Diagnostik operasional](diagnostics.md).
