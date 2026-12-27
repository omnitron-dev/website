---
sidebar_position: 4
id: "id/troubleshooting"
slug: "/id/docs/troubleshooting"
title: "FAQ + Pemecahan Masalah"
description: "Pertanyaan umum dan kendala yang sering ditemui di seluruh stack."
locale: "id"
canonicalId: "troubleshooting"
canonicalSha256: "1d66cc2830507be4"
---

# FAQ + Pemecahan Masalah {#faq-troubleshooting}

Untuk error `E401`, versi paket yang hilang, integritas lockfile, atau error usia rilis minimum, mulailah dengan [diagnostik registri](./getting-started/package-registry.md#troubleshooting).

Pertanyaan dan error yang paling sering muncul. Setiap halaman
per modul memiliki bagian "Anti-pattern" — halaman ini mengumpulkan
masalah yang bersifat lintas modul.

## FAQ {#faq}

### Mengapa menggunakan dekorator? {#why-decorators}

Titan membaca deklarasi layanan, modul, dan injeksi dari dekorator TypeScript. Untuk konfigurasi yang dipublikasikan, aktifkan `experimentalDecorators` serta `emitDecoratorMetadata`, dan impor `reflect-metadata` sebelum melakukan bootstrapping. Token eksplisit mengidentifikasi antarmuka saat runtime. [Mulai Cepat](./getting-started/quickstart.md) · [Injeksi dependensi](./titan/di/overview.md)

### Mengapa menggunakan container DI kustom (Nexus)? {#why-a-custom-di-container-nexus}

Nexus mengelola provider di dalam Titan. Sebuah token mengidentifikasi apa yang perlu di-resolve, provider menjelaskan cara membangunnya, dan scope mengontrol berapa lama instance tersebut bertahan. Sebuah pool basis data dapat bertahan selama siklus hidup aplikasi, sedangkan konteks permintaan hanya berlaku untuk satu pemanggilan. [Deklarasi provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Mengapa MessagePack dibandingkan JSON untuk wire protocol? {#why-messagepack-over-json-for-the-wire}

Protokol biner Netron menggunakan MessagePack. Kedua sisi harus menyepakati tipe ekstensi ketika suatu nilai memerlukan lebih dari sekadar angka, string, objek, atau array biasa. Titan mendaftarkan codec untuk nilai seperti `Date`, `Map`, dan `BigInt`. Ukuran hasil encoding bergantung pada pesan yang sebenarnya dikirim. [Tipe wire dan kode ekstensi](./titan/netron/serialization.md)

### Mengapa satu daemon, bukan sidecar per aplikasi? {#why-one-daemon-not-per-app-sidecars}

Setiap node mengekspos satu control plane untuk aplikasi yang terdaftar. CLI dan Console menggunakan Netron untuk membaca status dan meminta operasi siklus hidup. Dengan eksekusi residen, owner memegang proses aplikasi dan guardian mengawasi backend. Hal ini memungkinkan penggantian backend sambil tetap menjaga aplikasi yang sedang berjalan. [Arsitektur node bergambar](./omnitron/architecture.md) · [Penggantian backend](./omnitron/backend-handoff.md)

### Mengapa monorepo? {#why-monorepo}

Workspace ini memungkinkan pengelola mengubah kontrak layanan, kliennya, dan pengujiannya secara bersamaan. Aplikasi di repositori terpisah dapat memublikasikan tipe bersama mereka sebagai sebuah paket. Kedua tata letak tersebut tetap memerlukan rencana kompatibilitas ketika klien dan server di-deploy secara terpisah. [Tata letak workspace](./foundations/monorepo.md)

### Apakah Titan sudah siap untuk produksi? {#is-titan-production-ready}

Evaluasi jalur yang menjadi ketergantungan aplikasi Anda. Uji startup, graceful shutdown, dependensi yang gagal, migrasi, dan pemulihan di bawah beban yang representatif. Panduan kesiapan mencantumkan daftar pemeriksaannya, dan halaman kompatibilitas mengidentifikasi runtime yang didukung. [Kesiapan produksi](./deployment/production-readiness.md) · [Kompatibilitas](./reference/compatibility.md)

### Mengapa tidak ada modul X? {#why-isnt-there-x-module}

[Peta modul](./titan/modules/module-map.mdx) mencantumkan integrasi yang telah dipublikasikan beserta tanggung jawabnya. Untuk kapabilitas khusus aplikasi, deklarasikan provider, dependensi, dan siklus hidupnya sebagai modul Titan. [Membuat modul](./titan/modules-system/authoring-modules.md)

### Bisakah saya menggunakan Bun atau Deno? {#can-i-use-bun-or-deno}

Daemon Omnitron berjalan di Node.js. Beberapa paket pustaka juga menguji API tertentu di Bun dan Deno. Periksa pasangan paket dan runtime yang diimpor oleh aplikasi Anda. [Cakupan lintas runtime](./testing/cross-runtime.md) · [Kompatibilitas](./reference/compatibility.md)

### Bagaimana cara kerja harga / lisensi? {#how-does-pricing--licensing-work}

Repositori publik Omnitron berlisensi MIT. Lisensinya menetapkan ketentuan untuk menggunakan dan mendistribusikan kode. Hosting, domain, dan layanan eksternal apa pun yang Anda aktifkan merupakan biaya terpisah. [Lisensi](https://github.com/omnitron-dev/omni/blob/v0.4.41/LICENSE)

### Kapan saya TIDAK boleh menggunakan stack ini? {#when-should-i-not-use-this-stack}

Pilih paket yang dibutuhkan proyek Anda. Lumen dapat memublikasikan situs statis ke host web biasa. Xec dapat menjalankan satu otomatisasi secara independen. Browser dapat memanggil Netron melalui `netron-browser` tanpa React. Supervisor relevan ketika Anda menginginkan control plane yang persisten untuk proses dan infrastruktur. [Kasus penggunaan Lumen](./lumen/use-cases.md) · [Starter proyek](./omnitron/projects.md#choose-a-project) · [Kompatibilitas](./reference/compatibility.md)

## Pemecahan Masalah {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Container tidak dapat menemukan provider untuk token `X`. Penyebab:

| Penyebab | Perbaikan |
| -------- | --------- |
| Modul belum diimpor | Tambahkan ke `imports: [...]` pada modul induk |
| Provider tidak ada | Tambahkan `{provide: TOKEN, useClass: ...}` ke `providers: [...]` |
| Dependensi sirkular | Periksa jalur dependensi dan ekstrak provider bersama atau perkenalkan batas (boundary) yang eksplisit |
| Dua versi `@omnitron-dev/titan` terpasang | `pnpm why @omnitron-dev/titan` — seharusnya hanya melaporkan satu versi yang terselesaikan |
| Referensi modul salah (misalnya, mengimpor aplikasi `Foo` saat layanan berada di `Bar`) | Gunakan `app.resolve(TOKEN)` untuk melakukan introspeksi, lalu telusuri deklarasinya |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Anda akan melihat ini saat menjalankan aplikasi dalam mode module-worker Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Penyebab: aplikasi mengunci versi `@omnitron-dev/titan` yang berbeda dari daemon, **atau** workspace memiliki `node_modules` paralel yang melakukan resolusi secara berbeda.

Perbaikan: jalankan `pnpm dedupe`, lalu `pnpm why @omnitron-dev/titan` — harus mengembalikan satu versi yang terselesaikan. Jika tidak, selaraskan rentang peer-dependency di seluruh paket.

### Aplikasi melakukan boot, tetapi permintaan pertama macet {#app-boots-but-first-request-hangs}

Kemungkinan ada layanan berat yang belum diinisialisasi. Lakukan eager-loading di `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Lihat [Praktik terbaik / Eager-loading layanan berat](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher terus-menerus terpicu di dev {#watcher-fires-constantly-in-dev}

Pertama, identifikasi watcher-nya. Aplikasi bootstrap menggunakan grafik impor esbuild; aplikasi berbasis perintah menggunakan watcher sistem file. File pengujian, dependensi, dan direktori keluaran hasil generasi diabaikan oleh watcher sistem file secara default, termasuk `node_modules`, `dist`, `.turbo`, `coverage`, dan `.next`.

Pengabaian tambahan berupa **segmen jalur** (path segments), bukan ekspresi glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Jangan gunakan `**/dist/**`: itu bukan segmen yang cocok. Periksa jalur yang berubah di log dan hapus watcher yang redundan daripada mengawasi keluaran hasil generasi dari paket eksternal milik aplikasi bootstrap. Lihat [pengembangan workspace bersama](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Paket workspace sumber gagal saat membaca definisi bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jika paket yang mengekspor sumber mengimpor modul `.js` sibling yang hanya ada sebagai TypeScript, pemuatan Node biasa tidaklah cukup. Pembaca definisi harus mengompilasi grafik workspace tersebut dengan kebijakan yang sama seperti bundler aplikasi. Decorator dan parameter properties juga memerlukan kompilasi; sekadar mengubah ekstensi impor tidak akan menyelesaikan kontrak tersebut.

Periksa owner aktif serta backend dengan `omnitron backend status`. Serah terima (handoff) backend mempertahankan kode yang sudah dimuat oleh owner. Verifikasi jalur sumber pengembangan terhadap runtime owner yang tepat sebelum memulai beban kerja; pastikan setiap penggantian owner yang diperlukan berada di balik rencana jeda (pause) dan rollback yang konkret. Jangan menyalin file JavaScript ke dalam direktori sumber atau menggantinya dengan rilis tetap sambil mengklaim bahwa pengawasan sumber backend diaktifkan.

### "Daemon already running" {#daemon-already-running}

Jalankan `omnitron backend status` dan `omnitron status` untuk mengidentifikasi backend yang melayani, owner-nya, dan aplikasi yang sedang berjalan. Pengidentifikasi proses saja tidak dapat memastikan kepemilikan setelah restart. Untuk pembaruan runtime yang terputus, periksa rencana yang tersimpan dengan `omnitron runtime update status`; tanda terimanya mengidentifikasi tindakan pemulihan yang didukung. [Siklus hidup daemon](./omnitron/daemon.md) · [Pembaruan runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery tidak stabil (flapping) {#heartbeat--discovery-flapping}

Identifikasi lapisan yang melaporkan kehilangan koneksi tersebut. `omnitron node check` menguji koneksi node yang terdaftar. Aplikasi yang menggunakan Titan Discovery mempertahankan heartbeat dan TTL-nya sendiri di dalam registri. Bandingkan jeda heartbeat aktual, latensi registri, dan TTL yang dikonfigurasi sebelum mengubah ambang batasnya. [Panduan penyetelan TTL Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build gagal dengan "broken anchor" {#build-fails-with-broken-anchor}

Tautan Markdown Lumen menggunakan ID jangkar (anchor) heading yang diturunkan dari heading. Jika Anda menautkan ke `#someAnchor` tetapi heading-nya adalah `## Some long heading`, maka jangkarnya adalah `#some-long-heading`.

Perbaikan: sesuaikan dengan slug yang dibuat otomatis. Jalankan build; peringatan akan menampilkan jalur yang terselesaikan.

### Komponen React terlalu sering melakukan re-render {#react-component-re-renders-too-often}

Pertama, bedakan antara render React dan permintaan jaringan menggunakan panel Network di browser. Netron React menurunkan kunci cache dari layanan, metode, dan argumen yang diserialisasi. Array yang baru dialokasikan dengan nilai yang sama tetap dapat mengidentifikasi kueri yang sama.

Jika permintaan berulang, periksa kunci, remount komponen, `staleTime`, invalidasi, dan pengaturan refetch. Jika kunci dan jumlah permintaan stabil, gunakan profiler React untuk menemukan state atau render induk yang berubah. [Opsi cache kueri dan refetch](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" setelah perubahan server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Bandingkan argumen pemanggil dan tipe kembalian dengan deklarasi layanan yang baru. Perbarui konsumen beserta pengujiannya agar sesuai dengan kontrak yang dimaksud. Jika klien dan server di-deploy secara terpisah, perkenalkan transisi yang kompatibel sebelum mewajibkan bentuk (shape) yang baru. [Kontrak layanan](./titan/netron/services.md)

### "Maximum call stack exceeded" di middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware rekursif — biasanya middleware memanggil `next()` yang masuk kembali ke middleware yang sama (lupa guard, percobaan ulang tak terbatas).

Perbaikan: batasi jumlah percobaan ulang, pastikan `next()` dipanggil tepat satu kali per pemanggilan.

### Aplikasi web menampilkan ChunkLoadError setelah deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML lama yang di-cache di browser pengguna mencoba mengambil chunk JS yang sudah dihapus.

Perbaikan: tangkap `ChunkLoadError` di shell aplikasi (misalnya listener `error`/`unhandledrejection` global atau React error boundary) dan muat ulang halaman satu kali per sesi agar browser mengambil HTML dan manifes chunk yang baru.

### Redis "ECONNREFUSED" saat boot dev {#redis-econnrefused-on-dev-boot}

Container infrastruktur belum aktif. Pilih salah satu:

- `omnitron up` (menyediakan infrastruktur secara otomatis).
- `omnitron infra up` (hanya infrastruktur).
- Periksa `omnitron infra status` (alias `ps`).

### Migrasi database terkunci {#database-migration-locked}

Runner tidak dapat memperoleh kunci (lock) migrasinya. Periksa deployment yang sudah berjalan dan periksa status migrasi untuk database yang sama. Di PostgreSQL, `pg_locks` mengidentifikasi pemegang advisory lock dan `pg_stat_activity` mengidentifikasi sesinya. Advisory lock tingkat sesi dilepaskan saat koneksi pemegangnya berakhir. `pg_advisory_unlock_all()` hanya memengaruhi sesi yang memanggilnya.

Biarkan migrasi yang aktif selesai atau gunakan prosedur pemulihan milik deployment yang bersangkutan. Setelah pemegangnya selesai, verifikasi riwayat migrasi dan checksum sebelum mencoba lagi. [Migrasi Omnitron](./omnitron/migrations.md) · [Advisory lock PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint kesehatan membutuhkan waktu lebih lama daripada `health.timeout` (default 5 detik).

Penyebab:
- Probe melakukan kueri DB nyata — seharusnya menggunakan ringkasan kesehatan yang di-cache.
- Salah satu indikator macet — jalankan `omnitron health-check <app>` untuk melihat laporan terperinci per probe dan temukan indikator yang lambat.

Perbaikan: lakukan pre-cache pada hasil kesehatan; atur timeout per indikator.

### "JWT expired" padahal Anda baru saja masuk {#jwt-expired-but-i-just-signed-in}

Periksa waktu milik verifier terhadap layanan penerbit dan bandingkan klaim kedaluwarsa serta awal validitas token dengan toleransi skew yang dikonfigurasi. Simpan token di dalam alat tepercaya milik aplikasi. Perbaiki penyimpangan jam (clock drift) terlebih dahulu, lalu tinjau masa berlaku access-token dan penanganan refresh. [Penerbitan dan rotasi token](./auth/token-issuance.md)

### Perintah CLI tidak mengembalikan apa pun {#cli-command-returns-nothing}

Gunakan `--json` untuk melihat keluaran mentah. Sebagian besar perintah menyembunyikan keluaran jika tidak ada yang perlu ditampilkan.

```bash
omnitron --json status
```

### Pull-request gagal di CI pada pengujian yang tidak terkait {#pull-request-fails-ci-on-unrelated-test}

Periksa adanya state bersama di seluruh pengujian. Penyebab umum:
- `vi.useFakeTimers()` tidak dipulihkan — bocor ke pengujian berikutnya.
- State mock singleton — panggil `vi.clearAllMocks()` di `beforeEach`.
- Baris DB tersisa dari pengujian yang tidak melakukan rollback.
- Penulisan sistem file di luar `tmp/`.

Jalankan pengujian yang gagal secara terisolasi: `vitest run path/to/file.test.ts -t 'test name'`.

## Ke mana harus mencari selanjutnya {#where-to-look-next}

Jika pertanyaan di atas tidak membantu:

| Gejala | Halaman |
| ------ | ------- |
| Masalah khusus modul | Halaman modul tersebut → bagian "Anti-patterns" |
| Masalah RPC / wire | [Transpor Netron](./frontend/netron/transports.md) + [error](./frontend/netron/errors.md) |
| Masalah autentikasi | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon tidak mau berjalan | [Daemon](./omnitron/daemon.md) |
| Masalah pengujian | [Pengujian](./testing/index.md) |
| Lambat / CPU tinggi | [Observabilitas](./omnitron/observability.md) |
| Infrastruktur (Postgres/Redis) | [Infrastruktur](./omnitron/infrastructure.md) |
| Komponen dirender salah | [Komponen Prism](./frontend/prism/components.md) |
| Ingin berkontribusi perbaikan | [Berkontribusi](./community/contributing.md) |

## Lihat juga {#see-also}

- [Perbandingan](./comparison.md) — konteks untuk "mengapa stack ini"
- [Praktik terbaik](./omnitron/best-practices.md) — pola yang mencegah sebagian besar masalah di atas
- [Arsitektur](./foundations/architecture.md) — cara lapisan-lapisan tersusun
