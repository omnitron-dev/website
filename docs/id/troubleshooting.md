---
sidebar_position: 4
id: "id/troubleshooting"
slug: "/id/docs/troubleshooting"
title: "FAQ + Pemecahan Masalah"
description: "Pertanyaan umum dan kendala yang sering ditemui di seluruh stack."
locale: "id"
canonicalId: "troubleshooting"
canonicalSha256: "c2d91064f6c61db0"
---

# FAQ + Pemecahan Masalah {#faq-troubleshooting}

Untuk `E401`, versi paket yang hilang, integritas lockfile, atau galat usia rilis minimum, mulailah dengan [diagnostik registri](./getting-started/package-registry.md#troubleshooting).

Pertanyaan dan galat yang paling sering muncul. Setiap halaman
per modul memiliki bagian "Anti-pattern" — halaman ini mengumpulkan
hal-hal yang bersifat lintas modul.

## FAQ {#faq}

### Mengapa dekorator? {#why-decorators}

Titan membaca deklarasi layanan, modul, dan injeksi dari dekorator TypeScript. Untuk konfigurasi yang dipublikasikan, aktifkan `experimentalDecorators` dan `emitDecoratorMetadata` serta impor `reflect-metadata` sebelum melakukan bootstrapping. Token eksplisit mengidentifikasi antarmuka saat runtime. [Mulai Cepat](./getting-started/quickstart.md) · [Injeksi dependensi](./titan/di/overview.md)

### Mengapa menggunakan container DI kustom (Nexus)? {#why-a-custom-di-container-nexus}

Nexus mengelola provider di dalam Titan. Token mengidentifikasi apa yang perlu di-resolve, provider menjelaskan cara mengonstruksinya, dan scope mengontrol berapa lama instance tersebut bertahan. Pool basis data dapat bertahan selama siklus hidup aplikasi, sedangkan konteks permintaan hanya berlaku untuk satu panggilan. [Deklarasi provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Mengapa MessagePack daripada JSON untuk protokol wire? {#why-messagepack-over-json-for-the-wire}

Protokol biner Netron menggunakan MessagePack. Kedua ujung harus menyepakati tipe ekstensi ketika suatu nilai memerlukan lebih dari sekadar angka, string, objek, atau array biasa. Titan mendaftarkan codec untuk nilai seperti `Date`, `Map`, dan `BigInt`. Ukuran hasil encoding bergantung pada pesan aktualnya. [Tipe wire dan kode ekstensi](./titan/netron/serialization.md)

### Mengapa satu daemon, bukan sidecar per aplikasi? {#why-one-daemon-not-per-app-sidecars}

Setiap node mengekspos satu control plane untuk aplikasi yang terdaftar. CLI dan Console menggunakan Netron untuk membaca status dan meminta operasi siklus hidup. Dengan eksekusi residen, owner memegang proses aplikasi dan guardian mengawasi backend. Hal ini memungkinkan penggantian backend tetap mempertahankan aplikasi yang sedang berjalan. [Arsitektur node berilustrasi](./omnitron/architecture.md) · [Penggantian backend](./omnitron/backend-handoff.md)

### Mengapa monorepo? {#why-monorepo}

Workspace memungkinkan pengelola mengubah kontrak layanan, kliennya, beserta pengujiannya secara bersamaan. Aplikasi di repositori terpisah dapat memublikasikan tipe bersama mereka sebagai sebuah paket. Kedua tata letak tersebut tetap memerlukan rencana kompatibilitas ketika klien dan server di-deploy secara terpisah. [Tata letak workspace](./foundations/monorepo.md)

### Apakah Titan siap untuk produksi? {#is-titan-production-ready}

Evaluasi jalur yang menjadi ketergantungan aplikasi Anda. Uji proses startup, graceful shutdown, kegagalan dependensi, migrasi, dan pemulihan di bawah beban yang representatif. Panduan kesiapan mencantumkan daftar pemeriksaannya, dan halaman kompatibilitas mengidentifikasi runtime yang didukung. [Kesiapan produksi](./deployment/production-readiness.md) · [Kompatibilitas](./reference/compatibility.md)

### Mengapa tidak ada modul X? {#why-isnt-there-x-module}

[Peta modul](./titan/modules/module-map.mdx) mencantumkan integrasi yang dipublikasikan beserta tanggung jawabnya. Untuk kapabilitas khusus aplikasi, deklarasikan provider, dependensi, dan siklus hidupnya sebagai modul Titan. [Membuat modul](./titan/modules-system/authoring-modules.md)

### Bisakah saya menggunakan Bun atau Deno? {#can-i-use-bun-or-deno}

Daemon Omnitron berjalan di Node.js. Beberapa paket pustaka juga menguji API tertentu di Bun dan Deno. Periksa pasangan paket dan runtime yang diimpor oleh aplikasi Anda. [Cakupan lintas runtime](./testing/cross-runtime.md) · [Kompatibilitas](./reference/compatibility.md)

### Bagaimana cara kerja harga / lisensi? {#how-does-pricing--licensing-work}

Repositori publik Omnitron berlisensi MIT. Lisensinya memberikan ketentuan untuk menggunakan dan mendistribusikan kode tersebut. Hosting, domain, serta layanan eksternal apa pun yang Anda aktifkan merupakan biaya terpisah. [Lisensi](https://github.com/omnitron-dev/omni/blob/v0.4.51/LICENSE)

### Kapan saya TIDAK boleh menggunakan stack ini? {#when-should-i-not-use-this-stack}

Pilih paket yang dibutuhkan proyek Anda. Lumen dapat memublikasikan situs statis ke host web biasa. Xec dapat menjalankan satu otomasi secara mandiri. Browser dapat memanggil Netron melalui `netron-browser` tanpa React. Supervisor relevan ketika Anda menginginkan control plane persisten untuk proses dan infrastruktur. [Kasus penggunaan Lumen](./lumen/use-cases.md) · [Starter proyek](./omnitron/projects.md#choose-a-project) · [Kompatibilitas](./reference/compatibility.md)

## Pemecahan Masalah {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Kontainer tidak dapat menemukan provider untuk token `X`. Penyebabnya:

| Penyebab | Perbaikan |
| -------- | --------- |
| Modul belum diimpor | Tambahkan ke `imports: [...]` pada modul induk |
| Provider tidak ada | Tambahkan `{provide: TOKEN, useClass: ...}` ke `providers: [...]` |
| Dependensi sirkular | Periksa jalur dependensi dan ekstrak provider bersama atau perkenalkan batas yang eksplisit |
| Dua versi `@omnitron-dev/titan` terpasang | `pnpm why @omnitron-dev/titan` — seharusnya melaporkan satu versi yang terselesaikan |
| Referensi modul salah (misalnya, mengimpor aplikasi `Foo` saat layanan berada di `Bar`) | Gunakan `app.resolve(TOKEN)` untuk melakukan introspeksi, lalu telusuri deklarasi |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Anda melihat pesan ini saat menjalankan aplikasi dalam mode
module-worker Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Penyebab: aplikasi menyematkan versi `@omnitron-dev/titan` yang
berbeda dari daemon, **atau** workspace memiliki `node_modules`
paralel yang terselesaikan secara berbeda.

Perbaikan: jalankan `pnpm dedupe`, lalu `pnpm why @omnitron-dev/titan` — harus
mengembalikan satu versi yang terselesaikan. Jika tidak, selaraskan rentang
peer-dependency di seluruh paket.

### Aplikasi melakukan boot, tetapi permintaan pertama menggantung {#app-boots-but-first-request-hangs}

Kemungkinan layanan berat belum diinisialisasi. Lakukan eager-load di
`afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Lihat [Praktik terbaik / Eager-loading layanan berat](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher terus terpicu di mode dev {#watcher-fires-constantly-in-dev}

Pertama, identifikasi watcher tersebut. Aplikasi bootstrap menggunakan graf impor esbuild;
aplikasi berbasis perintah menggunakan watcher sistem berkas. Berkas pengujian, dependensi,
dan direktori keluaran yang dihasilkan diabaikan oleh watcher sistem berkas secara
default, termasuk `node_modules`, `dist`, `.turbo`, `coverage`, dan `.next`.

Pengabaian tambahan berupa **segmen jalur**, bukan ekspresi glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Jangan gunakan `**/dist/**`: itu bukan segmen yang cocok. Periksa jalur yang berubah di
log dan hapus watcher yang redundan daripada memantau keluaran yang dihasilkan
dari paket eksternal aplikasi bootstrap. Lihat
[pengembangan workspace bersama](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Paket workspace sumber gagal saat membaca definisi bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jika paket yang mengekspor sumber mengimpor modul `.js` saudara yang hanya ada sebagai
TypeScript, pemuatan Node biasa tidak memadai. Pembaca definisi harus
mengompilasi graf workspace tersebut dengan kebijakan yang sama seperti bundler aplikasi.
Dekorator dan properti parameter juga memerlukan kompilasi; sekadar mengubah
ekstensi impor tidak menyelesaikan kontrak tersebut.

Periksa owner aktif serta backend dengan `omnitron backend status`.
Serah terima backend mempertahankan kode yang dimuat oleh owner. Verifikasi jalur sumber
pengembangan terhadap runtime owner yang tepat sebelum memulai beban kerja; jaga agar
penggantian owner yang diperlukan tetap berada di balik rencana jeda dan rollback yang konkret. Jangan
menyalin berkas JavaScript ke direktori sumber atau mengganti rilis tetap sambil
mengklaim bahwa pemantauan sumber backend diaktifkan.

### "Daemon already running" {#daemon-already-running}

Jalankan `omnitron backend status` dan `omnitron status` untuk mengidentifikasi backend yang melayani, owner-nya, dan aplikasi yang sedang berjalan. Pengidentifikasi proses saja tidak dapat memastikan kepemilikan setelah restart. Untuk pembaruan runtime yang terinterupsi, periksa rencana tersimpan dengan `omnitron runtime update status`; tanda terimanya mengidentifikasi tindakan pemulihan yang didukung. [Siklus hidup daemon](./omnitron/daemon.md) · [Pembaruan runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery mengalami flapping {#heartbeat--discovery-flapping}

Identifikasi lapisan yang melaporkan kehilangan tersebut. `omnitron node check` menguji koneksi node yang terdaftar. Aplikasi yang menggunakan Titan Discovery mempertahankan heartbeat dan TTL-nya sendiri di registri. Bandingkan jeda heartbeat aktual, latensi registri, dan TTL yang dikonfigurasi sebelum mengubah ambang batasnya. [Penyetelan TTL Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build gagal dengan "broken anchor" {#build-fails-with-broken-anchor}

Tautan Markdown Lumen menggunakan ID jangkar judul yang diturunkan
dari judul. Jika Anda menautkan ke `#someAnchor` padahal judulnya adalah
`## Some long heading`, jangkarnya adalah `#some-long-heading`.

Perbaikan: sesuaikan dengan slug yang dibuat otomatis. Jalankan build; peringatan
menunjukkan jalur yang terselesaikan.

### Komponen React terlalu sering melakukan re-render {#react-component-re-renders-too-often}

Pertama, bedakan render React dari permintaan jaringan menggunakan panel Network peramban. Netron React menurunkan kunci cache dari layanan, metode, dan argumen yang diserialisasi. Array yang baru dialokasikan dengan nilai yang sama tetap dapat mengidentifikasi kueri yang sama.

Jika permintaan berulang, periksa kunci, remount komponen, `staleTime`, invalidasi, dan pengaturan refetch. Jika kunci dan jumlah permintaan stabil, gunakan profiler React untuk menemukan state atau render induk yang berubah. [Cache kueri dan opsi refetch](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" setelah perubahan server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Bandingkan argumen dan tipe kembalian pemanggil dengan deklarasi layanan yang baru. Perbarui konsumen dan pengujiannya terhadap kontrak yang dimaksudkan. Jika klien dan server di-deploy secara terpisah, perkenalkan transisi yang kompatibel sebelum mewajibkan bentuk yang baru. [Kontrak layanan](./titan/netron/services.md)

### "Maximum call stack exceeded" di middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware rekursif — biasanya middleware yang memanggil `next()`
yang masuk kembali ke middleware yang sama (guard terlupakan, percobaan ulang
tak terbatas).

Perbaikan: batasi percobaan ulang, pastikan `next()` dipanggil tepat satu kali per
pemanggilan.

### Aplikasi web menampilkan ChunkLoadError setelah deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML lama yang di-cache di peramban pengguna mencoba mengambil chunk JS yang sudah dihapus dari
build sebelumnya.

Perbaikan (gabungkan keduanya):
1. **Pertahankan chunk ber-hash sebelumnya tetap online lintas rilis:** teruskan aset build
   sebelumnya ke dalam pool aset statis imutabel host melalui
   `omnitron --json fleet publish-assets` (atau `carryPreviousBuildForward` /
   `publishLocalAssets` — lihat [Pool aset statis imutabel](./omnitron/releases.md#immutable-static-asset-pools)),
   dan sajikan `404` asli dengan `Cache-Control: no-store` untuk aset yang hilang alih-alih
   fallback HTML SPA.
2. **Pulihkan secara bersih di peramban:** gunakan `useUpdateMonitor` /
   `isChunkLoadError` dari Prism (atau listener `error`/`unhandledrejection` global) untuk
   memuat ulang halaman sekali per sesi saat bundel aktif telah digantikan.

### Ingress host terjebak di `recoveryPending` atau konflik generasi {#host-ingress-recovery-pending}

Perintah `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover`, atau `remove` yang terinterupsi meninggalkan jurnal publikasi yang persisten, atau
operator lain memajukan generasi ingress host sebelum apply Anda berjalan.

- Periksa status terlebih dahulu: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Jika `recoveryPending` bernilai true setelah crash atau muat ulang gagal, rekonsiliasikan
  jurnal secara eksplisit dengan `omnitron --json infra ingress recover` sebelum
  mencoba ulang deployment apa pun.
- Pada konflik generasi, baca ulang status, jalankan ulang `infra ingress validate` dengan
  `expectedGeneration` yang baru, dan terapkan hanya manifes owner `(project, stack, app)`
  milik Anda. Lihat [Ingress publik milik host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Peningkatan backend atau muat ulang gateway lokal terblokir setelah interupsi {#backend-upgrade-recovery}

- Jika kandidat backend gagal setelah menerbitkan sertifikatnya atau keluar
  dalam status tahan `unconfirmed`, periksa rencana pemulihan dengan
  `omnitron backend installation --recovery` dan
  `omnitron backend recover <checkpoint> --certified-candidate --check` (atau
  `omnitron backend recover --current-state --check`), lalu terapkan hanya
  digest tinjauan yang cocok (`--review <digest>`). Lihat
  [Serah terima backend](./omnitron/backend-handoff.md).
- Jika restart Docker lokal merusak pengkabelan upstream gateway pada checkout yang tidak
  berubah, pratinjau pemulihan dengan `omnitron stack revalidate <project> <stack> --checkout-restart`
  dan terapkan digest tinjauan yang cocok (`--review <sha256>`). Saat juga
  menerapkan perubahan `lua/*.lua` di antara dua SHA Git penuh yang berbeda, pratinjau
  dengan `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  dan terapkan dengan `--review <sha256>`.

### Redis "ECONNREFUSED" saat boot dev {#redis-econnrefused-on-dev-boot}

Kontainer infrastruktur belum berjalan. Salah satu dari langkah berikut:

- `omnitron up` (menyediakan infrastruktur secara otomatis).
- `omnitron infra up` (hanya infrastruktur).
- Periksa `omnitron infra status` (alias `ps`).

### Migrasi basis data terkunci {#database-migration-locked}

Runner tidak dapat memperoleh kunci migrasinya. Periksa deployment yang sedang berlangsung dan tinjau status migrasi untuk basis data yang sama. Di PostgreSQL, `pg_locks` mengidentifikasi pemegang advisory lock dan `pg_stat_activity` mengidentifikasi sesi mereka. Advisory lock tingkat sesi dilepaskan saat koneksi pemegangnya berakhir. `pg_advisory_unlock_all()` hanya memengaruhi sesi yang memanggilnya.

Biarkan migrasi yang aktif selesai atau gunakan prosedur pemulihan deployment pemiliknya. Setelah pemegang kunci selesai, verifikasi riwayat migrasi dan checksum sebelum mencoba lagi. [Migrasi Omnitron](./omnitron/migrations.md) · [Advisory lock PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint health membutuhkan waktu lebih lama daripada `health.timeout`
(default 5 dtk).

Penyebab:
- Probe melakukan kueri DB nyata — seharusnya menggunakan ringkasan health
  yang di-cache.
- Satu indikator menggantung — jalankan `omnitron health-check <app>` untuk
  laporan per-probe yang terperinci dan temukan indikator yang lambat.

Perbaikan: lakukan pre-cache pada hasil health; tetapkan batas waktu per indikator.

### "JWT expired" padahal Anda baru saja masuk {#jwt-expired-but-i-just-signed-in}

Periksa waktu verifikator terhadap layanan penerbit dan bandingkan klaim kedaluwarsa serta awal validitas token dengan toleransi skew yang dikonfigurasi. Simpan token di alat tepercaya milik aplikasi. Perbaiki pergeseran jam terlebih dahulu, lalu tinjau masa berlaku access-token dan penanganan refresh. [Penerbitan dan rotasi token](./auth/token-issuance.md)

### Perintah CLI tidak mengembalikan apa pun {#cli-command-returns-nothing}

Gunakan `--json` untuk melihat keluaran mentah. Sebagian besar perintah menyembunyikan
keluaran jika tidak ada yang perlu ditampilkan.

```bash
omnitron --json status
```

### Pull-request gagal di CI pada pengujian yang tidak terkait {#pull-request-fails-ci-on-unrelated-test}

Periksa state bersama lintas pengujian. Penyebab umum:
- `vi.useFakeTimers()` tidak dipulihkan — bocor ke pengujian berikutnya.
- State mock singleton — panggil `vi.clearAllMocks()` di `beforeEach`.
- Baris DB tersisa dari pengujian tanpa rollback.
- Penulisan sistem berkas di luar `tmp/`.

Jalankan pengujian yang gagal secara terisolasi: `vitest run path/to/file.test.ts -t 'test name'`.

## Ke mana harus mencari selanjutnya {#where-to-look-next}

Jika pertanyaan di atas tidak membantu:

| Gejala | Halaman |
| ------ | ------- |
| Masalah khusus modul | Halaman modul tersebut → bagian "Anti-pola" |
| Masalah RPC / wire | [Transpor Netron](./frontend/netron/transports.md) + [galat](./frontend/netron/errors.md) |
| Masalah autentikasi | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon tidak mau mulai | [Daemon](./omnitron/daemon.md) |
| Masalah pengujian | [Pengujian](./testing/index.md) |
| Lambat / CPU tinggi | [Observabilitas](./omnitron/observability.md) |
| Infrastruktur (Postgres/Redis) | [Infrastruktur](./omnitron/infrastructure.md) |
| Komponen dirender dengan salah | [Komponen Prism](./frontend/prism/components.md) |
| Ingin berkontribusi perbaikan | [Berkontribusi](./community/contributing.md) |

## Lihat juga {#see-also}

- [Perbandingan](./comparison.md) — konteks untuk "mengapa stack ini"
- [Praktik terbaik](./omnitron/best-practices.md) — pola yang
  mencegah sebagian besar masalah di atas
- [Arsitektur](./foundations/architecture.md) — bagaimana lapisan-lapisan tersusun
