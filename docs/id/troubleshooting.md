---
sidebar_position: 4
id: "id/troubleshooting"
slug: "/id/docs/troubleshooting"
title: "FAQ + Pemecahan Masalah"
description: "Pertanyaan umum dan kendala yang sering ditemui di seluruh stack."
locale: "id"
canonicalId: "troubleshooting"
canonicalSha256: "b1d38886133b66ca"
---

# FAQ + Pemecahan Masalah {#faq-troubleshooting}

Untuk `E401`, versi paket yang hilang, integritas lockfile, atau galat minimum release age, mulai dengan [diagnostik registri](./getting-started/package-registry.md#troubleshooting).

Pertanyaan dan galat yang paling sering muncul. Setiap halaman
per modul memiliki bagian "Anti-pola" — halaman ini mengumpulkan
masalah yang bersifat lintas modul.

## FAQ {#faq}

### Mengapa menggunakan dekorator? {#why-decorators}

Titan membaca deklarasi layanan, modul, dan injeksi dari dekorator TypeScript. Untuk konfigurasi yang dipublikasikan, aktifkan `experimentalDecorators` serta `emitDecoratorMetadata` dan impor `reflect-metadata` sebelum bootstrapping. Token eksplisit mengidentifikasi antarmuka saat runtime. [Mulai cepat](./getting-started/quickstart.md) · [Injeksi dependensi](./titan/di/overview.md)

### Mengapa wadah DI kustom (Nexus)? {#why-a-custom-di-container-nexus}

Nexus mengelola provider di dalam Titan. Sebuah token mengidentifikasi apa yang harus di-resolve, provider menjelaskan cara membangunnya, dan scope mengontrol berapa lama instance bertahan. Pool basis data dapat bertahan selama masa hidup aplikasi, sedangkan konteks permintaan hanya dimiliki oleh satu panggilan. [Deklarasi provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Mengapa menggunakan MessagePack alih-alih JSON untuk wire? {#why-messagepack-over-json-for-the-wire}

Protokol biner Netron menggunakan MessagePack. Kedua ujung harus menyepakati tipe ekstensi ketika suatu nilai memerlukan lebih dari sekadar angka, string, objek, atau array biasa. Titan mendaftarkan codec untuk nilai seperti `Date`, `Map`, dan `BigInt`. Ukuran terenkode bergantung pada pesan aktualnya. [Tipe wire dan kode ekstensi](./titan/netron/serialization.md)

### Mengapa satu daemon, bukan sidecar per aplikasi? {#why-one-daemon-not-per-app-sidecars}

Setiap node mengekspos satu control plane untuk aplikasi yang terdaftar. CLI dan Console menggunakan Netron untuk membaca status dan meminta operasi siklus hidup. Dengan eksekusi residen, owner memegang proses aplikasi dan guardian mengawasi backend. Hal ini memungkinkan penggantian backend tetap mempertahankan aplikasi yang sedang berjalan. [Arsitektur node bergambar](./omnitron/architecture.md) · [Penggantian backend](./omnitron/backend-handoff.md)

### Mengapa monorepo? {#why-monorepo}

Workspace memungkinkan pengelola mengubah kontrak layanan, kliennya, dan pengujiannya secara bersamaan. Aplikasi di repositori terpisah dapat memublikasikan tipe bersama mereka sebagai sebuah paket. Kedua tata letak tersebut tetap memerlukan rencana kompatibilitas saat klien dan server di-deploy secara independen. [Tata letak workspace](./foundations/monorepo.md)

### Apakah Titan siap untuk produksi? {#is-titan-production-ready}

Evaluasi jalur yang menjadi ketergantungan aplikasi Anda. Uji startup, graceful shutdown, dependensi yang gagal, migrasi, dan pemulihan di bawah beban yang representatif. Panduan kesiapan mencantumkan pemeriksaan yang diperlukan, dan halaman kompatibilitas mengidentifikasi runtime yang didukung. [Kesiapan produksi](./deployment/production-readiness.md) · [Kompatibilitas](./reference/compatibility.md)

### Mengapa modul X tidak ada? {#why-isnt-there-x-module}

[Peta modul](./titan/modules/module-map.mdx) mencantumkan integrasi yang dipublikasikan beserta tanggung jawabnya. Untuk kapabilitas khusus aplikasi, deklarasikan provider, dependensi, dan siklus hidupnya sebagai modul Titan. [Membuat modul](./titan/modules-system/authoring-modules.md)

### Bisakah saya menggunakan Bun atau Deno? {#can-i-use-bun-or-deno}

Daemon Omnitron berjalan di Node.js. Beberapa paket pustaka juga menguji API tertentu di Bun dan Deno. Periksa pasangan paket dan runtime yang diimpor oleh aplikasi Anda. [Cakupan lintas-runtime](./testing/cross-runtime.md) · [Kompatibilitas](./reference/compatibility.md)

### Bagaimana cara kerja harga / lisensi? {#how-does-pricing--licensing-work}

Repositori publik Omnitron berlisensi MIT. Lisensinya memberikan ketentuan untuk menggunakan dan mendistribusikan kode. Hosting, domain, serta layanan eksternal apa pun yang Anda aktifkan merupakan biaya terpisah. [Lisensi](https://github.com/omnitron-dev/omni/blob/v0.4.41/LICENSE)

### Kapan saya TIDAK boleh menggunakan stack ini? {#when-should-i-not-use-this-stack}

Pilih paket yang dibutuhkan oleh proyek Anda. Lumen dapat memublikasikan situs statis ke web host biasa. Xec dapat menjalankan satu otomasi secara independen. Browser dapat memanggil Netron melalui `netron-browser` tanpa React. Supervisor relevan ketika Anda menginginkan control plane yang persisten untuk proses dan infrastruktur. [Kasus penggunaan Lumen](./lumen/use-cases.md) · [Starter proyek](./omnitron/projects.md#choose-a-project) · [Kompatibilitas](./reference/compatibility.md)

## Pemecahan Masalah {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Kontainer tidak dapat menemukan provider untuk token `X`. Penyebab:

| Penyebab | Solusi |
| ----- | --- |
| Modul belum diimpor | Tambahkan modul tersebut ke `imports: [...]` pada modul induk |
| Provider tidak ada | Tambahkan `{provide: TOKEN, useClass: ...}` ke `providers: [...]` |
| Dependensi sirkular | Periksa jalur dependensi dan ekstrak provider bersama atau perkenalkan batas eksplisit |
| Dua versi `@omnitron-dev/titan` terpasang | `pnpm why @omnitron-dev/titan` — seharusnya hanya melaporkan satu versi terselesaikan |
| Referensi modul salah (misalnya, mengimpor aplikasi `Foo` saat layanan berada di `Bar`) | Gunakan `app.resolve(TOKEN)` untuk melakukan introspeksi, lalu telusuri deklarasinya |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Anda akan melihat pesan ini saat menjalankan aplikasi dalam mode
module-worker Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Penyebab: aplikasi menyematkan versi `@omnitron-dev/titan` yang berbeda
dari daemon, **atau** workspace memiliki `node_modules` paralel
yang menyelesaikan dependensi secara berbeda.

Solusi: jalankan `pnpm dedupe`, lalu `pnpm why @omnitron-dev/titan` — harus
mengembalikan satu versi terselesaikan. Jika tidak, selaraskan rentang
peer-dependency di seluruh paket.

### Aplikasi berhasil boot, tetapi permintaan pertama macet {#app-boots-but-first-request-hangs}

Kemungkinan besar ada layanan berat yang belum diinisialisasi. Lakukan eager-load di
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

### Watcher terus-menerus terpicu di mode dev {#watcher-fires-constantly-in-dev}

Pertama, identifikasi watcher-nya. Aplikasi bootstrap menggunakan graf impor esbuild;
aplikasi berbasis perintah menggunakan watcher sistem berkas. Berkas pengujian, dependensi,
dan direktori output hasil generate diabaikan oleh watcher sistem berkas secara
default, termasuk `node_modules`, `dist`, `.turbo`, `coverage`, dan `.next`.

Pengabaian tambahan berupa **segmen jalur (path segment)**, bukan ekspresi glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Jangan gunakan `**/dist/**`: pola tersebut bukan segmen yang cocok. Periksa jalur yang berubah di
log dan hapus watcher yang redundan daripada memantau output hasil generate
dari paket eksternal milik aplikasi bootstrap. Lihat
[pengembangan workspace bersama](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Paket workspace sumber gagal saat membaca definisi bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jika paket pengekspor sumber mengimpor modul `.js` saudara yang hanya ada sebagai
TypeScript, pemuatan Node biasa tidaklah cukup. Pembaca definisi harus
mengompilasi graf workspace tersebut dengan kebijakan yang sama seperti bundler aplikasi.
Dekorator dan properti parameter juga memerlukan kompilasi; sekadar mengubah
ekstensi impor tidak akan menyelesaikan kontrak tersebut.

Periksa owner aktif maupun backend dengan `omnitron backend status`.
Serah terima backend mempertahankan kode yang sudah dimuat oleh owner. Verifikasi jalur
sumber pengembangan terhadap runtime owner yang tepat sebelum memulai beban kerja; tempatkan setiap
penggantian owner yang diperlukan di balik rencana jeda dan rollback yang konkret. Jangan
menyalin berkas JavaScript ke direktori sumber atau menggantinya dengan rilis tetap sambil
mengklaim bahwa pemantauan sumber backend aktif.

### "Daemon already running" {#daemon-already-running}

Jalankan `omnitron backend status` dan `omnitron status` untuk mengidentifikasi backend yang melayani, owner-nya, dan aplikasi yang berjalan. Pengenal proses saja tidak dapat memastikan kepemilikan setelah restart. Untuk pembaruan runtime yang terinterupsi, periksa rencana yang tersimpan dengan `omnitron runtime update status`; tanda terimanya mengidentifikasi tindakan pemulihan yang didukung. [Siklus hidup daemon](./omnitron/daemon.md) · [Pembaruan runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery mengalami flapping {#heartbeat--discovery-flapping}

Identifikasi lapisan yang melaporkan kehilangan koneksi. `omnitron node check` menguji koneksi node yang terdaftar. Aplikasi yang menggunakan Titan Discovery memelihara heartbeat dan TTL-nya sendiri di registri. Bandingkan jeda heartbeat aktual, latensi registri, dan TTL yang dikonfigurasi sebelum mengubah ambang batasnya. [Penyetelan TTL discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build gagal dengan "broken anchor" {#build-fails-with-broken-anchor}

Tautan Markdown Lumen menggunakan ID anchor judul yang diturunkan
dari judul. Jika Anda menautkan ke `#someAnchor` tetapi judulnya adalah
`## Some long heading`, anchor-nya adalah `#some-long-heading`.

Solusi: sesuaikan dengan slug yang dibuat otomatis. Jalankan build; peringatan
akan menampilkan jalur yang terselesaikan.

### Komponen React terlalu sering melakukan re-render {#react-component-re-renders-too-often}

Pertama, bedakan antara render React dan permintaan jaringan menggunakan panel Network di browser. Netron React menurunkan kunci cache dari layanan, metode, dan argumen yang diserialisasi. Array yang baru dialokasikan dengan nilai yang sama tetap dapat mengidentifikasi kueri yang sama.

Jika permintaan berulang, periksa kunci, remount komponen, `staleTime`, invalidasi, dan pengaturan refetch. Jika kunci dan jumlah permintaan stabil, gunakan profiler React untuk menemukan state atau render induk yang berubah. [Cache kueri dan opsi refetch](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" setelah perubahan server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Bandingkan argumen dan tipe kembalian pemanggil dengan deklarasi layanan yang baru. Perbarui konsumen beserta pengujiannya terhadap kontrak yang dimaksud. Jika klien dan server di-deploy secara terpisah, perkenalkan transisi yang kompatibel sebelum mewajibkan bentuk baru tersebut. [Kontrak layanan](./titan/netron/services.md)

### "Maximum call stack exceeded" pada middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware rekursif — biasanya middleware yang memanggil `next()`
dan masuk kembali ke middleware yang sama (lupa menambahkan guard, percobaan ulang
tanpa batas).

Solusi: batasi percobaan ulang, pastikan `next()` dipanggil tepat satu kali per
pemanggilan.

### Aplikasi web menampilkan ChunkLoadError setelah deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML lama yang tersimpan di cache browser pengguna mencoba mengambil chunk JS yang sudah dihapus dari
build sebelumnya.

Solusi (gabungkan keduanya):
1. **Pertahankan chunk ber-hash sebelumnya tetap online di seluruh rilis:** bawa aset
   build sebelumnya ke dalam pool aset statis imutabel milik host melalui
   `omnitron --json fleet publish-assets` (atau `carryPreviousBuildForward` /
   `publishLocalAssets` — lihat [Pool aset statis imutabel](./omnitron/releases.md#immutable-static-asset-pools)),
   dan sajikan `404` asli dengan `Cache-Control: no-store` untuk aset yang hilang alih-alih
   fallback HTML SPA.
2. **Pulihkan dengan rapi di browser:** gunakan `useUpdateMonitor` /
   `isChunkLoadError` milik Prism (atau listener global `error`/`unhandledrejection`) untuk
   memuat ulang halaman sekali per sesi ketika bundle aktif telah digantikan.

### Ingress host macet di `recoveryPending` atau konflik generasi {#host-ingress-recovery-pending}

`omnitron infra ingress apply`, `remove`, atau `takeover` yang terinterupsi meninggalkan
jurnal publikasi yang tahan lama, atau operator lain telah memajukan generasi ingress
host sebelum `apply` Anda berjalan.

- Periksa state terlebih dahulu: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Jika `recoveryPending` bernilai true setelah crash atau gagal memuat ulang, rekonsiliasi
  jurnal secara eksplisit dengan `omnitron --json infra ingress recover` sebelum
  mencoba ulang deployment apa pun.
- Pada konflik generasi, baca ulang status, jalankan ulang `infra ingress validate` dengan
  `expectedGeneration` yang baru, dan terapkan hanya manifes owner `(project, stack, app)`
  milik Anda. Lihat [Ingress publik milik host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Pembaruan backend atau pemuatan ulang gateway lokal terblokir setelah interupsi {#backend-upgrade-recovery}

- Jika kandidat backend gagal setelah menerbitkan sertifikatnya atau keluar
  dalam status penahanan `unconfirmed`, periksa rencana pemulihan dengan
  `omnitron backend installation --recovery` dan
  `omnitron backend recover <checkpoint> --certified-candidate --check` (atau
  `omnitron backend recover --current-state --check`), lalu terapkan hanya
  digest tinjauan yang cocok (`--review <digest>`). Lihat
  [Serah terima backend](./omnitron/backend-handoff.md).
- Jika restart Docker lokal merusak pengkabelan upstream gateway, verifikasi dan muat ulang
  dengan `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Redis "ECONNREFUSED" saat boot dev {#redis-econnrefused-on-dev-boot}

Kontainer infrastruktur belum berjalan. Salah satu dari berikut ini:

- `omnitron up` (menyediakan infrastruktur secara otomatis).
- `omnitron infra up` (hanya infrastruktur).
- Periksa `omnitron infra status` (alias `ps`).

### Migrasi database terkunci {#database-migration-locked}

Runner tidak dapat memperoleh kunci migrasinya. Periksa deployment yang sedang berlangsung dan tinjau status migrasi untuk database yang sama. Di PostgreSQL, `pg_locks` mengidentifikasi pemegang advisory lock dan `pg_stat_activity` mengidentifikasi sesinya. Advisory lock tingkat sesi dilepaskan ketika koneksi pemegangnya berakhir. `pg_advisory_unlock_all()` hanya memengaruhi sesi yang memanggilnya.

Biarkan migrasi aktif selesai atau gunakan prosedur pemulihan milik deployment tersebut. Setelah pemegang kunci selesai, verifikasi riwayat migrasi dan checksum sebelum mencoba ulang. [Migrasi Omnitron](./omnitron/migrations.md) · [Advisory lock PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint health memakan waktu lebih lama daripada `health.timeout`
(default 5 dtk).

Penyebab:
- Probe melakukan kueri DB sungguhan — seharusnya menggunakan ringkasan health
  yang di-cache.
- Satu indikator macet — jalankan `omnitron health-check <app>` untuk
  laporan per-probe terperinci dan temukan indikator yang lambat.

Solusi: lakukan pre-cache pada hasil health; tetapkan batas waktu per indikator.

### "JWT expired" padahal saya baru saja masuk {#jwt-expired-but-i-just-signed-in}

Periksa waktu verifikator terhadap layanan penerbit dan bandingkan klaim kedaluwarsa serta awal masa berlaku token dengan toleransi skew yang dikonfigurasi. Simpan token di dalam alat tepercaya milik aplikasi. Perbaiki pergeseran jam terlebih dahulu, lalu tinjau masa berlaku access-token dan penanganan refresh. [Penerbitan dan rotasi token](./auth/token-issuance.md)

### Perintah CLI tidak mengembalikan apa pun {#cli-command-returns-nothing}

Gunakan `--json` untuk melihat output mentah. Sebagian besar perintah menyembunyikan
output jika tidak ada yang perlu ditampilkan.

```bash
omnitron --json status
```

### Pull request gagal di CI pada pengujian yang tidak terkait {#pull-request-fails-ci-on-unrelated-test}

Periksa adanya state bersama di antara pengujian. Penyebab umumnya:
- `vi.useFakeTimers()` tidak dipulihkan — bocor ke pengujian berikutnya.
- State mock singleton — gunakan `vi.clearAllMocks()` di `beforeEach`.
- Baris DB tersisa dari pengujian tanpa rollback.
- Penulisan sistem berkas di luar `tmp/`.

Jalankan pengujian yang gagal secara terisolasi: `vitest run path/to/file.test.ts -t 'test name'`.

## Ke mana harus mencari selanjutnya {#where-to-look-next}

Jika pertanyaan di atas tidak membantu:

| Gejala | Halaman |
| ------- | ---- |
| Masalah khusus modul | Halaman modul tersebut → bagian "Anti-patterns" |
| Masalah RPC / wire | [Transport Netron](./frontend/netron/transports.md) + [error](./frontend/netron/errors.md) |
| Masalah autentikasi | [Autentikasi & RBAC](./omnitron/auth-rbac.md) |
| Daemon tidak mau berjalan | [Daemon](./omnitron/daemon.md) |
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
