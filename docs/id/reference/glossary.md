---
sidebar_position: 2
id: "id/reference/glossary"
slug: "/id/docs/reference/glossary"
title: "Glosarium"
description: "Setiap istilah yang digunakan di seluruh stack, lengkap dengan referensi silang."
locale: "id"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Glosarium {#glossary}

Istilah-istilah yang digunakan di seluruh stack. Saling terhubung dengan referensi silang;
klik tautan untuk menuju halaman yang lebih mendalam.

## A {#a}

**Application** — Objek root Titan yang dibuat oleh
`Application.create(module, options)`. Memiliki container DI,
transport Netron, dan lifecycle hook.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metode dari `@omnitron-dev/titan/decorators`
yang membatasi panggilan RPC Netron berdasarkan peran/izin/kebijakan.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` menyediakan
dekorator terpisah `@RequireAuth` / `@RequireRole`.)
→ [Autentikasi Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Pengelola state autentikasi di sisi browser
(dari `@omnitron-dev/netron-browser`): menyimpan token,
memperbarui secara otomatis, dan menyinkronkan antar tab.
→ [Autentikasi netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Penyekala worker-pool bawaan `titan-pm`.
Menyesuaikan `instances` berdasarkan CPU / kedalaman antrean / memori.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Penundaan eksponensial di antara percobaan ulang.
`computeBackoff()` adalah primitif bersama yang digunakan.

**`BackendPool`** — Klien RPC multi-backend; merutekan panggilan ke
server Netron yang berbeda berdasarkan pola nama layanan.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Komposit Prism tingkat tinggi — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blok Prism](../frontend/prism/blocks.md)

**Bootstrap** — Titik masuk per aplikasi yang mengekspor
`defineSystem({...})`. Orchestrator mengimpornya untuk mengetahui
topologi proses aplikasi.
→ [Konfigurasi](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` untuk `useQuery`.
Argumen dibandingkan menggunakan deep-equal.

**`@Cacheable`** — Melakukan memoization pada nilai kembalian metode di `titan-cache`.

**`cuid`** — Generator ID yang aman untuk URL dan tahan terhadap tabrakan (collision).
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Terputus setelah N kegagalan berturut-turut;
gagal cepat (fail-fast) selama periode cooldown. Masuk ke kondisi half-open dengan satu probe.
→ [Klien browser / Antarmuka HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode peluncuran per aplikasi di mana satu fork menjalankan
seluruh bootstrap dari awal hingga akhir. Bandingkan dengan **module-worker mode**.

**Cluster** — Kumpulan daemon Omnitron dengan leader election +
replikasi state. Berbeda dengan **fleet** (tanpa election).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Klaim JWT yang mengikat access token berumur pendek ke
ID refresh token berumur panjang melalui HMAC. Segera membatalkan validitas
access token saat rantai refresh berotasi.

**Codegen** — Langkah translasi antara server dan klien (misalnya,
OpenAPI → TS, protobuf → TS). Stack ini menggunakan **nol** codegen.

**Container** — Registri DI; me-resolve dan menyimpan cache provider.
Dibangun di atas primitif Nexus.

**Container identity check** — Penjaga saat boot yang memastikan kelas
`Container` yang diimpor oleh modul aplikasi secara fisik merupakan
kelas yang sama dengan milik daemon. Versi yang berbeda akan memicu
error eksplisit alih-alih kegagalan misterius.

**Contextual injection** — Token DI yang sama, namun provider berbeda
dipilih per konteks permintaan (multi-tenant, multi-environment).

**Contract** — Antarmuka layanan TypeScript. Kontrak
antara server dan klien.

## D {#d}

**Daemon** — Proses supervisor Omnitron yang berjalan terus-menerus.
Selalu aktif; komponen lainnya (CLI, webapp) bersifat sementara.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaks metadata TypeScript. `@Service`,
`@Public`, `@Inject`, dll. Menggerakkan tata bahasa DI + Netron.
→ [Katalog dekorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fungsi dalam `omnitron.config.ts`
yang mendeklarasikan ekosistem (aplikasi, stack, infrastruktur,
supervisi).

**`defineSystem(definition)`** — Fungsi dalam `bootstrap.ts` per aplikasi
yang mendeklarasikan topologi proses (`IProcessEntry[]`).

**DI** — Dependency injection. Container me-resolve dependensi
yang dideklarasikan melalui konstruktor atau `@Inject(token)`.

**Discovery** — Primitif service-discovery (`titan-discovery`).
Registri berbasis Redis dengan heartbeat; mendukung multi-pod.

**DLQ** — Dead-letter queue. Notifikasi yang gagal akan masuk ke sini untuk
inspeksi manual.

**DTO** — Data Transfer Object. Bentuk bertipe yang dikembalikan oleh
metode RPC.

## E {#e}

**Ecosystem** — Konfigurasi proyek tingkat atas (`omnitron.config.ts`).
Mencantumkan aplikasi, stack, supervisi, dan infrastruktur.

**Edge** — Runtime yang dirancang untuk permintaan berumur pendek di dekat pengguna
(Cloudflare Workers, Deno Deploy). Tidak didukung oleh daemon Omnitron
(khusus Node).

**Event-bus** — Distribusi event lintas layanan. `titan-events`
menyertakan bus in-process; `titan-notifications` menambahkan pengiriman tahan lama (durable)
lintas proses.

## F {#f}

**Fan-out architecture** — Bentuk produksi: satu aplikasi identitas
+ N aplikasi spesialis yang berbagi JWT + registri sesi Redis.

**`<Field>`** — Namespace field formulir Prism yang terikat pada RHF (`Field.Text`,
`Field.Select`, …), dipasangkan dengan `zodResolver` dan builder validasi terlokalisasi
opsional `<SchemaProvider>`.

**Fleet** — Inventaris daemon jarak jauh yang dialamatkan dengan alias.
Terpisah dari **cluster** (yang menambahkan leader election).

**`forFeature(...)`** — Factory modul yang menambahkan konfigurasi tambahan
per fitur (repo, indikator, klien bernama) setelah
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory modul tingkat atas. Konfigurasi sinkron vs asinkron.

**`forWorker(...)`** — Factory khusus `titan-notifications` untuk
pod worker (dibandingkan pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua yang dibundel bersama Omnitron.
Diprovisikan per stack; mendukung mode pemeliharaan Lua.

**Glossary** — Halaman ini.

## H {#h}

**Health probe** — Pemeriksaan Live/Ready yang mengembalikan status
layanan. Didukung oleh indikator `titan-health`.

**Hook** — Callback lifecycle (`beforeStart`, `afterStart`,
`onHealthCheck`, dll.) yang dideklarasikan pada `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisioner deklaratif milik Omnitron
untuk Postgres / Redis / S3 / container kustom.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI yang menandai parameter atau
properti untuk resolusi berbasis token.

**`@Injectable()`** — Dekorator kelas yang menandai sebuah kelas dapat
diinstansiasi oleh DI.

**`IProcessEntry`** — Spesifikasi per proses dalam `defineSystem`.
Menjadi tepat satu fork (atau N jika `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Kunci publik yang digunakan untuk memverifikasi JWT
RS256; dirotasi melalui URL.

**JWT** — JSON Web Token. Kredensial autentikasi bawaan.

## K {#k}

**Kb** — Kerangka kerja basis pengetahuan (knowledge-base) yang menggerakkan `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin yang disertakan dalam `titan-database` —
RLS, soft-delete, timestamp, audit.

## L {#l}

**L1 / L2 cache** — Cache dua tingkat: L1 in-process (LRU/LFU),
L2 di Redis (tahan lama).

**Leader election** — Koordinasi berbasis lease PostgreSQL untuk mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` default 15 dtk, `heartbeatInterval`
default 2 dtk).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` pada provider; `onStart`/`onStop` pada kelas `@Module` dan hook `Application`).

**Logger** — Logger terstruktur berbasis pino; modul bawaan.

**Lua maintenance flag** — Toggle tingkat gateway di Redis; aktifkan
untuk mengembalikan status 503 dengan halaman pemeliharaan tanpa perlu restart.

**Lumen** — Sistem kompilator dan penerbitan dokumen (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Ikhtisar Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standar bagi agen AI untuk
menemukan dan memanggil tool. Server MCP Omnitron mengekspos 60 tool bertipe
(49 tool daemon + 11 tool KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format serialisasi biner. Format wire bawaan Netron;
mempertahankan Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook per panggilan yang dapat dipasang secara modular. Tiga tahap:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unit komposisi. Kelas dengan `@Module({...})`.
Mendeklarasikan provider + impor + ekspor.

**Module-worker mode** — Mode peluncuran per aplikasi di mana setiap
`IProcessEntry` merupakan fork terpisah yang hanya mengimpor file modul
proses tersebut. Bandingkan dengan **classic mode**.

## N {#n}

**Nexus** — Container DI kustom yang digunakan Titan. Berbasis class-token;
mendukung contextual injection.

**Netron** — Bidang RPC milik Titan. `@Service` yang sama di atas empat
transport. → [Netron](../titan/netron)

**Node** — Dapat berarti proses Node.js ATAU node fleet (mesin).
Dibedakan berdasarkan konteks.

**`NodeInfo`** — Metadata per node milik Discovery: ID, alamat,
layanan, stempel waktu.

## O {#o}

**`OmnitronDaemon`** — Layanan RPC utama milik daemon.
32 metode: start/stop/restart/scale/inspect/watch/dll.
→ [Referensi layanan](../omnitron/services-reference.md)

**Operator** — Manusia / agen yang mengoperasikan platform melalui CLI /
console / MCP. Juga: peran RBAC tingkat menengah
(`viewer < operator < admin`).

**Orchestrator** — Subsistem di dalam daemon yang menangani
peluncuran per aplikasi (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Penyeimbangan beban power-of-two-choices. Memilih 2 worker secara acak;
meneruskan ke worker yang bebannya lebih ringan. Keseimbangan mendekati optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekorator lifecycle
pada metode.

**`@Process()`** — Menandai sebuah kelas sebagai proses worker `titan-pm`.

**`@Public()`** — Mengekspos metode pada Netron (core);
penanda auth-bypass (titan-auth); penanda IPC worker (titan-pm).
Tiga dekorator, efek berbeda — dibedakan berdasarkan impornya.

**Pillar** — Lapisan tingkat atas dari stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider root untuk komponen Prism;
menyiapkan tema MUI, snackbar, dll.

## Q {#q}

**Query cache** — Cache sadar-React milik netron-react yang dibangun di atas
QueryCache. Menggerakkan `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Kontrol Akses Berbasis Peran). Tiga peran bawaan:
viewer, operator, admin.

**Reconciler** — Loop subsistem infrastruktur: membandingkan layanan yang dideklarasikan
vs container aktual; membuat / membuat ulang / me-restart /
menghapus.

**RLS** — Row-Level Security. Fitur Postgres; plugin Kysera milik
`titan-database` menegakkan isolasi tenant di lapisan SQL.

**Route** — Dalam RPC: tidak ada (layanan memiliki metode, bukan URL).
Dalam webapp: path react-router-dom.

## S {#s}

**Sandbox** — Cakupan DI terisolasi per konteks. Digunakan untuk
penanganan permintaan multi-tenant.

**Schema-aware form** — Pola `<SchemaProvider>` + `<Field>`
milik Prism. Skema menentukan tipe input, kewajiban pengisian (required), dan batasan.

**Service** — Kelas dengan `@Service('name@version')`. Mengekspos
metode `@Public()` melalui Netron.

**Service descriptor** — Metadata runtime tentang sebuah layanan:
nama, versi, metode, skema. Dikembalikan oleh
`getServiceDescriptor`.

**Session** — Sesi autentikasi pengguna. ID disimpan di Redis di bawah
`omni:session:{sid}`; pencabutan instan melalui penghapusan.

**Stack** — Lingkungan bernama dalam sebuah proyek (dev / staging /
prod). Masing-masing dapat memiliki penimpaan infrastruktur tersendiri.

**Stale-while-revalidate** — Strategi cache: sajikan data usang (stale) dan perbarui
di latar belakang. Opsi `titan-cache` dengan nama ini sudah dideklarasikan tetapi belum
digunakan oleh implementasinya saat ini.

## T {#t}

**TTL** — Time-to-live. Digunakan untuk entri cache, catatan
sesi, dan heartbeat discovery.

**`titan-X`** — Paket workspace resmi yang dapat diinstal secara terpisah (misalnya,
`titan-auth`, `titan-cache`).

**Topology** — Deklarasi per proses untuk `expose` /
`access` yang mengendalikan service mesh lintas proses.

**Transport** — Format wire. Netron mendukung empat jenis: HTTP, WS, TCP,
Unix.

**Tutorial** — Panduan langkah demi langkah 6 tahap.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mekanisme IPC lokal. Bidang manajemen bawaan
daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisasi 90 hari berwarna hijau/kuning/merah per node
di dalam webapp.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator yang menjalankan skema zod sebelum
badan metode dieksekusi. Input yang tidak valid melempar `Errors.validation`.

**Viewer** — Peran RBAC terendah. Hanya-baca: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Digunakan oleh `titan-telemetry-relay` untuk
buffering yang persisten.

**Worker pool** — Grup proses multi-instans dengan load balancing P2C;
dikelola oleh `titan-pm`.

## Z {#z}

**Zod** — Pustaka skema. Digunakan di seluruh sistem untuk validasi,
konfigurasi, dan tipe kontrak. Diekspor ulang dari
`@omnitron-dev/titan/validation`.

**Zero codegen** — Karakteristik khas dari stack ini: tidak ada kode
yang di-generate antara server dan klien; kompiler TypeScript adalah
satu-satunya sumber kebenaran.

## Lihat juga {#see-also}

- [Referensi paket](./packages.md) — setiap paket npm
- [Arsitektur](../foundations/architecture.md) — komponen dan penempatannya
- [Perbandingan](../comparison.md) — istilah dalam konteks alternatif
