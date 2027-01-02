---
sidebar_position: 2
id: "id/reference/glossary"
slug: "/id/docs/reference/glossary"
title: "Glosarium"
description: "Setiap istilah yang digunakan di seluruh stack, lengkap dengan referensi silang."
locale: "id"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Glosarium {#glossary}

Istilah-istilah yang digunakan di seluruh stack. Saling terhubung dengan referensi silang; klik untuk membuka
halaman yang lebih mendalam.

## A {#a}

**Application** — Objek Titan root yang dibuat oleh
`Application.create(module, options)`. Memiliki kontainer DI,
transport Netron, dan hook siklus hidup.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metode dari `@omnitron-dev/titan/decorators`
yang membatasi panggilan RPC Netron berdasarkan peran/izin/kebijakan.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` menyediakan dekorator
`@RequireAuth` / `@RequireRole` secara terpisah.)
→ [Autentikasi Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Pengelola state autentikasi sisi browser
(dari `@omnitron-dev/netron-browser`): menyimpan token,
melakukan penyegaran otomatis, dan menyinkronkan antar-tab.
→ [Autentikasi netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Pengatur skala worker-pool bawaan milik `titan-pm`.
Menyesuaikan `instances` berdasarkan CPU / kedalaman antrean / memori.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Jeda eksponensial di antara percobaan ulang.
`computeBackoff()` adalah primitif bersama yang digunakan.

**`BackendPool`** — Pengelola connection-pool dasar yang digunakan oleh
`MultiBackendClient` (`createMultiBackendClient`) untuk inisialisasi backend secara lazy,
status kesehatan/draining, dan siklus hidup (`MultiBackendClient`
merutekan panggilan ke server Netron berdasarkan pola nama layanan melalui `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Komposit Prism tingkat tinggi — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, dll.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blok Prism](../frontend/prism/blocks.md)

**Bootstrap** — Entry per aplikasi yang mengekspor
`defineSystem({...})`. Orchestrator mengimpornya untuk mengetahui
topologi proses suatu aplikasi.
→ [Konfigurasi](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` untuk `useQuery`.
Argumen dibandingkan menggunakan deep-equal.

**`@Cacheable`** — Melakukan memoize nilai kembalian suatu metode di `titan-cache`.

**`cuid`** — Generator ID ramah-URL yang tahan terhadap kolisi.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Terpicu setelah N kegagalan berturut-turut;
melakukan fail-fast selama periode cooldown. Masuk ke kondisi half-open dengan satu probe.
→ [Klien browser / Antarmuka HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode peluncuran per aplikasi versi lama (`mode: 'classic'`, `entry.script`)
yang mem-fork satu skrip mandiri tanpa `bootstrap` / `defineSystem()`.
Bandingkan dengan **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), yang
memuat `defineSystem()` dan mengawasi worker per proses maupun yang dikelola dalam pool.

**Cluster** — Sekumpulan daemon Omnitron dengan pemilihan leader +
replikasi state. Berbeda dengan **fleet** (tanpa pemilihan leader).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Klaim JWT yang mengikat access token berumur pendek ke
ID refresh token berumur panjang melalui HMAC. Langsung membatalkan validitas access
token saat rantai refresh dirotasi.

**Codegen** — Langkah translasi antara server dan klien (misalnya,
OpenAPI → TS, protobuf → TS). Stack ini menggunakan **nol** codegen.

**Container** — Registri DI; menyelesaikan dan men-cache provider.
Dibangun di atas primitif Nexus.

**Container identity check** — Penjaga saat boot yang memastikan
kelas `Container` yang diimpor oleh modul aplikasi secara fisik
merupakan kelas yang sama dengan milik daemon. Versi yang berbeda memicu
galat eksplisit alih-alih kegagalan misterius.

**Contextual injection** — Token DI yang sama, provider berbeda yang
dipilih per konteks permintaan (multi-tenant, multi-environment).

**Contract** — Antarmuka layanan TypeScript. Kontrak
antara server dan klien.

## D {#d}

**Daemon** — Proses supervisor Omnitron yang berjalan terus-menerus.
Selalu aktif; komponen lain (CLI, webapp) bersifat sementara.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaks metadata TypeScript. `@Service`,
`@Public`, `@Inject`, dll. Menggerakkan tata bahasa DI + Netron.
→ [Katalog dekorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fungsi dalam `omnitron.config.ts`
yang mendeklarasikan ekosistem (aplikasi, stack, infrastruktur,
pengawasan).

**`defineSystem(definition)`** — Fungsi dalam `bootstrap.ts` per aplikasi
yang mendeklarasikan topologi proses (`IProcessEntry[]`).

**DI** — Dependency injection. Kontainer menyelesaikan dependensi
yang dideklarasikan melalui konstruktor atau `@Inject(token)`.

**Discovery** — Primitif penemuan layanan (`titan-discovery`).
Registri berbasis Redis dengan heartbeat; mendukung multi-pod.

**DLQ** — Dead-letter queue. Notifikasi yang gagal berakhir di sini untuk
pemeriksaan manual.

**DTO** — Data Transfer Object. Bentuk data bertipe yang dikembalikan oleh
metode RPC.

## E {#e}

**Ecosystem** — Konfigurasi proyek tingkat atas (`omnitron.config.ts`).
Mencantumkan aplikasi, stack, pengawasan, dan infrastruktur.

**Edge** — Runtime yang dirancang untuk permintaan berumur pendek yang dekat dengan pengguna
(Cloudflare Workers, Deno Deploy). Tidak didukung oleh daemon Omnitron
(hanya Node).

**Event-bus** — Distribusi event lintas layanan. `titan-events`
menyediakan bus dalam satu proses; `titan-notifications` menambahkan pengiriman
persisten lintas proses.

## F {#f}

**Fan-out architecture** — Bentuk produksi: satu aplikasi identitas
+ N aplikasi spesialis yang berbagi JWT + registri sesi Redis.

**`<Field>`** — Namespace field formulir Prism yang terikat pada RHF (`Field.Text`,
`Field.Select`, …), dipasangkan dengan `zodResolver` dan builder validasi
terlokalisasi opsional `<SchemaProvider>`.

**Fleet** — Inventaris daemon jarak jauh yang dialamatkan dengan alias.
Terpisah dari **cluster** (yang menambahkan pemilihan leader).

**`forFeature(...)`** — Pabrik modul yang menambahkan konfigurasi
per fitur tambahan (repo, indikator, klien bernama) setelah
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Pabrik modul tingkat atas. Konfigurasi sinkron vs asinkron.

**`forWorker(...)`** — Pabrik khusus `titan-notifications` untuk
pod worker (dibandingkan dengan pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua yang dibundel bersama Omnitron.
Diprovisioning per stack; mendukung mode pemeliharaan Lua.

**Glossary** — Halaman ini.

## H {#h}

**Health probe** — Pemeriksaan Live/Ready yang mengembalikan status
layanan. Didukung oleh indikator `titan-health`.

**Hook** — Callback siklus hidup (`beforeStart`, `afterStart`,
`onHealthCheck`, dll.) yang dideklarasikan pada `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisioner deklaratif Omnitron
untuk Postgres / Redis / S3 / kontainer kustom.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI yang menandai parameter atau
properti untuk resolusi berbasis token.

**`@Injectable()`** — Dekorator kelas yang menandai sebuah kelas agar
dapat diinstansiasi oleh DI.

**`IProcessEntry`** — Spesifikasi per proses dalam `defineSystem`.
Menjadi tepat satu fork (atau N jika `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Kunci publik yang digunakan untuk memverifikasi JWT
RS256; dirotasi melalui URL.

**JWT** — JSON Web Token. Kredensial autentikasi bawaan.

## K {#k}

**Kb** — Kerangka kerja basis pengetahuan yang menggerakkan `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin yang disertakan dalam `titan-database` —
RLS, soft-delete, timestamp, audit.

## L {#l}

**L1 / L2 cache** — Cache dua tingkat: L1 di dalam proses (LRU/LFU),
L2 di Redis (persisten).

**Leader election** — Koordinasi berbasis lease PostgreSQL untuk mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` bawaan 15 dtk, `heartbeatInterval`
bawaan 2 dtk).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` pada provider; `onStart`/`onStop` pada kelas `@Module` dan hook `Application`).

**Logger** — Logger terstruktur berbasis pino; modul bawaan.

**Lua maintenance flag** — Sakelar tingkat gateway di Redis; aktifkan
untuk mengembalikan 503 dengan halaman pemeliharaan tanpa perlu restart.

**Lumen** — Sistem kompilasi dan penerbitan dokumen (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Ikhtisar Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standar bagi agen AI untuk
menemukan dan memanggil alat. Server MCP Omnitron mengekspos 62 alat bertipe
(51 alat daemon + 11 alat KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format serialisasi biner. Format wire bawaan
Netron; mempertahankan Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook per panggilan yang dapat dipasang secara modular. Tiga tahap:
pra-permintaan / pasca-respons / galat.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unit komposisi. Kelas dengan `@Module({...})`.
Mendeklarasikan provider + impor + ekspor.

**Module-worker mode** — Mode peluncuran per aplikasi di mana setiap
`IProcessEntry` adalah fork terpisah yang hanya mengimpor berkas
modul proses tersebut. Bandingkan dengan **classic mode**.

## N {#n}

**Nexus** — Kontainer DI kustom yang digunakan oleh Titan. Berbasis token
kelas; mendukung injeksi kontekstual.

**Netron** — Bidang RPC milik Titan. `@Service` yang sama di atas empat
transport. → [Netron](../titan/netron)

**Node** — Dapat berarti proses Node.js ATAU node fleet (mesin).
Dibedakan berdasarkan konteks.

**`NodeInfo`** — Metadata per node milik Discovery: ID, alamat,
layanan, timestamp.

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

**P2C** — Penyeimbangan beban Power-of-two-choices. Memilih 2 worker
secara acak; mengirimkan ke yang bebannya lebih ringan. Keseimbangan mendekati optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekorator siklus hidup
pada metode.

**`@Process()`** — Menandai sebuah kelas sebagai proses worker
`titan-pm`.

**`@Public()`** — Mengekspos metode di Netron (inti);
penanda bypass autentikasi (titan-auth); penanda IPC worker (titan-pm).
Tiga dekorator dengan efek berbeda — dibedakan melalui impornya.

**Pillar** — Lapisan tingkat atas dari stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider root untuk komponen Prism;
menyiapkan tema MUI, snackbar, dll.

## Q {#q}

**Query cache** — Cache sadar-React milik netron-react yang dibangun di atas
QueryCache. Menggerakkan `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control. Tiga peran bawaan:
viewer, operator, admin.

**Reconciler** — Loop subsistem infrastruktur: layanan yang dideklarasikan
vs kontainer aktual; buat / buat ulang / restart /
hapus.

**RLS** — Row-Level Security. Fitur Postgres; plugin Kysera milik
`titan-database` menegakkan isolasi tenant di lapisan SQL.

**Route** — Dalam RPC: tidak ada (layanan memiliki metode, bukan URL).
Dalam webapp: path react-router-dom.

## S {#s}

**Sandbox** — Lingkup DI terisolasi per konteks. Digunakan untuk
penanganan permintaan multi-tenant.

**Schema-aware form** — Pola `<SchemaProvider>` + `<Field>` milik
Prism. Skema menentukan tipe input, kewajiban pengisian, dan batasan.

**Service** — Kelas dengan `@Service('name@version')`. Mengekspos
metode `@Public()` melalui Netron.

**Service descriptor** — Metadata runtime tentang suatu layanan:
nama, versi, metode, skema. Dikembalikan oleh
`getServiceDescriptor`.

**Session** — Sesi autentikasi pengguna. Pada aplikasi Titan yang menggunakan `@omnitron-dev/titan-auth/preset/shared-session`,
ID sesi disimpan di Redis di bawah `omni:session:{sid}` dengan pencabutan
instan melalui penghapusan; sesi manusia Omnitron Console/daemon disimpan di
PostgreSQL (`omnitron_sessions`).

**Stack** — Lingkungan bernama dalam suatu proyek (dev / staging /
prod). Masing-masing dapat memiliki override infrastrukturnya sendiri.

**Stale-while-revalidate** — Strategi cache: menyajikan data basi dan menyegarkannya
di latar belakang. Opsi `titan-cache` dengan nama ini sudah dideklarasikan tetapi belum
digunakan oleh implementasinya saat ini.

## T {#t}

**TTL** — Time-to-live. Digunakan untuk entri cache, rekaman sesi,
dan heartbeat discovery.

**`titan-X`** — Paket workspace resmi yang dapat diinstal secara terpisah (misalnya,
`titan-auth`, `titan-cache`).

**Topology** — Deklarasi per proses untuk `expose` /
`access` yang mengendalikan service mesh lintas proses.

**Transport** — Format wire. Netron mendukung empat transport: HTTP, WS, TCP,
Unix.

**Tutorial** — Panduan langkah demi langkah 6 tahap.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mekanisme IPC lokal. Bidang manajemen
bawaan daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisasi hijau/kuning/merah 90 hari per node
di aplikasi web.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator yang menjalankan skema zod sebelum
isi metode. Input yang tidak valid melempar `Errors.validation`.

**Viewer** — Peran RBAC terendah. Hanya baca: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Digunakan oleh `titan-telemetry-relay` untuk
penyanggaan persisten (*durable buffering*).

**Worker pool** — Grup proses multi-instans dengan penyeimbangan beban
P2C; dikelola oleh `titan-pm`.

## Z {#z}

**Zod** — Pustaka skema. Digunakan secara menyeluruh untuk validasi,
konfigurasi, dan tipe kontrak. Diekspor ulang dari
`@omnitron-dev/titan/validation`.

**Zero codegen** — Sifat khas dari stack ini: tidak ada
kode yang dihasilkan (*generated code*) antara server dan klien; kompiler TypeScript
adalah satu-satunya sumber kebenaran.

## Lihat juga {#see-also}

- [Referensi paket](./packages.md) — setiap paket npm
- [Arsitektur](../foundations/architecture.md) — peran dan penempatan setiap komponen
- [Perbandingan](../comparison.md) — istilah dalam konteks alternatif
