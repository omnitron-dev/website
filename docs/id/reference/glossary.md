---
sidebar_position: 2
id: "id/reference/glossary"
slug: "/id/docs/reference/glossary"
title: "Glosarium"
description: "Setiap istilah yang digunakan di seluruh stack, lengkap dengan referensi silang."
locale: "id"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Glosarium {#glossary}

Istilah-istilah yang digunakan di seluruh stack. Dilengkapi referensi silang; klik tautan untuk membuka halaman yang lebih mendalam.

## A {#a}

**Application** — Objek Titan tingkat root yang dibuat oleh
`Application.create(module, options)`. Memiliki kontainer DI,
transport Netron, serta hook siklus hidup (lifecycle).
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metode dari `@omnitron-dev/titan/decorators`
yang membatasi panggilan RPC Netron berdasarkan peran/izin/kebijakan.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` menyediakan dekorator
terpisah `@RequireAuth` / `@RequireRole`.)
→ [Autentikasi Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Pengelola status autentikasi sisi browser
(dari `@omnitron-dev/netron-browser`): menyimpan token,
melakukan penyegaran otomatis, dan menyinkronkan antar-tab.
→ [Autentikasi netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Penyekala worker-pool bawaan `titan-pm`.
Menyesuaikan `instances` berdasarkan CPU / kedalaman antrean / memori.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Penundaan eksponensial di antara percobaan ulang (retry).
`computeBackoff()` adalah primitif bersama yang digunakan.

**`BackendPool`** — Pengelola connection-pool yang mendasari
`MultiBackendClient` (`createMultiBackendClient`) untuk inisialisasi backend
secara lazy, status kesehatan/draining, dan siklus hidup (`MultiBackendClient`
merutekan panggilan ke server Netron berdasarkan pola nama layanan melalui `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Komposit Prism tingkat tinggi — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, dll.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blok Prism](../frontend/prism/blocks.md)

**Bootstrap** — Entri per aplikasi yang mengekspor
`defineSystem({...})`. Orchestrator mengimpornya untuk mengetahui
topologi proses suatu aplikasi.
→ [Konfigurasi](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` untuk `useQuery`.
Argumen dibandingkan menggunakan deep-equal.

**`@Cacheable`** — Melakukan memoization pada nilai kembalian metode di `titan-cache`.

**`cuid`** — Generator ID yang ramah URL dan tahan terhadap tabrakan (collision-resistant).
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Terputus (trip) setelah N kegagalan berturut-turut;
langsung gagal (fail-fast) selama periode cooldown. Masuk ke kondisi half-open dengan satu probe.
→ [Klien browser / Antarmuka HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode peluncuran per aplikasi lawas (`mode: 'classic'`, `entry.script`)
yang melakukan fork pada satu skrip mandiri tanpa `bootstrap` / `defineSystem()`.
Bandingkan dengan **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), yang
memuat `defineSystem()` dan mengawasi pekerja per proses serta pekerja dalam pool.

**Cluster** — Kumpulan daemon Omnitron dengan pemilihan leader (leader election) +
replikasi status. Berbeda dengan **fleet** (tanpa pemilihan leader).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Klaim JWT yang mengikat access token berumur pendek ke
ID refresh token berumur panjang melalui HMAC. Langsung membatalkan
access token ketika rantai refresh berotasi.

**Codegen** — Langkah translasi antara server dan klien (misalnya,
OpenAPI → TS, protobuf → TS). Stack ini menggunakan **nol** codegen.

**Container** — Registri DI; me-resolve dan meng-cache provider.
Dibangun di atas primitif Nexus.

**Container identity check** — Penjaga saat boot untuk memastikan kelas
`Container` yang diimpor oleh modul aplikasi secara fisik adalah
kelas yang sama dengan milik daemon. Versi yang berbeda akan memicu
error yang eksplisit alih-alih kegagalan yang sulit dilacak.

**Contextual injection** — Token DI yang sama, namun provider yang berbeda
dipilih per konteks permintaan (multi-tenant, multi-environment).

**Contract** — Antarmuka layanan TypeScript. Kontrak
antara server dan klien.

## D {#d}

**Daemon** — Proses supervisor Omnitron yang berjalan terus-menerus.
Selalu aktif; komponen lain (CLI, webapp) bersifat sementara (transient).
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaks metadata TypeScript. `@Service`,
`@Public`, `@Inject`, dll. Menggerakkan tata bahasa DI + Netron.
→ [Katalog dekorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fungsi di `omnitron.config.ts`
yang mendeklarasikan ekosistem (aplikasi, stack, infrastruktur,
supervisi).

**`defineSystem(definition)`** — Fungsi di `bootstrap.ts` per aplikasi
yang mendeklarasikan topologi proses (`IProcessEntry[]`).

**DI** — Dependency injection. Kontainer me-resolve dependensi
yang dideklarasikan melalui konstruktor atau `@Inject(token)`.

**Discovery** — Primitif service-discovery (`titan-discovery`).
Registri berbasis Redis dengan heartbeat; mendukung multi-pod.

**DLQ** — Dead-letter queue. Notifikasi yang gagal berakhir di sini untuk
pemeriksaan manual.

**DTO** — Data Transfer Object. Bentuk data bertipe yang dikembalikan oleh
metode RPC.

## E {#e}

**Ecosystem** — Konfigurasi proyek tingkat atas (`omnitron.config.ts`).
Mencantumkan aplikasi, stack, supervisi, dan infrastruktur.

**Edge** — Runtime yang dirancang untuk permintaan berumur pendek di dekat pengguna
(Cloudflare Workers, Deno Deploy). Tidak didukung oleh daemon Omnitron
(khusus Node).

**Event-bus** — Distribusi event lintas layanan. `titan-events`
menyediakan bus in-process; `titan-notifications` menambahkan pengiriman tahan lama (durable)
lintas proses.

## F {#f}

**Fan-out architecture** — Bentuk produksi: satu aplikasi identitas
+ N aplikasi spesialis yang berbagi JWT + registri sesi Redis.

**`<Field>`** — Namespace field formulir Prism yang terikat RHF (`Field.Text`,
`Field.Select`, …), dipasangkan dengan `zodResolver` dan opsional `<SchemaProvider>`
sebagai builder validasi terlokalisasi.

**Fleet** — Inventaris daemon jarak jauh yang dialamatkan dengan alias.
Terpisah dari **cluster** (yang menambahkan pemilihan leader).

**`forFeature(...)`** — Factory modul yang menambahkan konfigurasi tambahan
per fitur (repo, indikator, klien bernama) setelah
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory modul tingkat atas. Konfigurasi sinkron vs asinkron.

**`forWorker(...)`** — Factory khusus `titan-notifications` untuk
worker pod (dibandingkan dengan producer pod).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua yang dibundel bersama Omnitron.
Disediakan per stack; mendukung mode pemeliharaan (maintenance) Lua.

**Glossary** — Halaman ini.

## H {#h}

**Health probe** — Pemeriksaan Live/Ready yang mengembalikan status
layanan. Ditenagai oleh indikator `titan-health`.

**Hook** — Callback siklus hidup (`beforeStart`, `afterStart`,
`onHealthCheck`, dll.) yang dideklarasikan pada `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisioner deklaratif Omnitron untuk
Postgres / Redis / S3 / kontainer kustom.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI yang menandai parameter atau
properti untuk resolusi berbasis token.

**`@Injectable()`** — Dekorator kelas yang menandai sebuah kelas agar
dapat diinstansiasi oleh DI.

**`IProcessEntry`** — Spesifikasi per proses dalam `defineSystem`.
Menjadi tepat satu fork (atau N jika `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Kunci publik yang digunakan untuk memverifikasi
JWT RS256; dirotasi melalui URL.

**JWT** — JSON Web Token. Kredensial autentikasi bawaan.

## K {#k}

**Kb** — Kerangka kerja basis pengetahuan (knowledge-base) yang menggerakkan `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin yang disertakan dalam `titan-database` —
RLS, soft-delete, timestamp, dan audit.

## L {#l}

**L1 / L2 cache** — Cache dua tingkat: L1 in-process (LRU/LFU),
L2 di Redis (tahan lama/durable).

**Leader election** — Koordinasi berbasis lease PostgreSQL untuk mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` bawaan 15 dtk, `heartbeatInterval`
bawaan 2 dtk).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` pada provider; `onStart`/`onStop` pada kelas `@Module` dan hook `Application`).

**Logger** — Logger terstruktur berbasis pino; modul bawaan.

**Lua maintenance flag** — Sakelar tingkat gateway di Redis; ubah nilainya
untuk mengembalikan 503 beserta halaman pemeliharaan tanpa perlu restart.

**Lumen** — Sistem kompilator dan penerbitan dokumen (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Ikhtisar Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standar bagi agen AI untuk
menemukan dan memanggil alat. Server MCP Omnitron mengekspos 62 alat bertipe
(51 alat daemon + 11 alat KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format serialisasi biner. Format wire bawaan Netron;
mempertahankan Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook per panggilan yang dapat dipasang secara pluggable. Tiga tahap:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unit komposisi. Kelas dengan `@Module({...})`.
Mendeklarasikan providers + imports + exports.

**Module-worker mode** — Mode peluncuran per aplikasi di mana setiap
`IProcessEntry` adalah fork terpisah yang hanya mengimpor file modul
proses tersebut. Bandingkan dengan **classic mode**.

## N {#n}

**Nexus** — Kontainer DI kustom yang digunakan Titan. Berbasis
class-token; mendukung contextual injection.

**Netron** — Lapisan RPC Titan. `@Service` yang sama di atas empat
transport. → [Netron](../titan/netron)

**Node** — Dapat berarti proses Node.js ATAU node fleet (mesin).
Dibedakan berdasarkan konteksnya.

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
secara acak; mengirim permintaan ke worker dengan beban lebih rendah. Keseimbangan mendekati optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekorator siklus hidup
pada metode.

**`@Process()`** — Menandai sebuah kelas sebagai proses worker
`titan-pm`.

**`@Public()`** — Mengekspos metode di Netron (core);
penanda bypass autentikasi (titan-auth); penanda IPC worker (titan-pm).
Tiga dekorator dengan efek berbeda — dibedakan melalui impornya.

**Pillar** — Lapisan tingkat atas dari stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider root untuk komponen Prism;
menyiapkan tema MUI, snackbar, dll.

## Q {#q}

**Query cache** — Cache netron-react yang sadar React dan dibangun di atas
QueryCache. Menggerakkan `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control. Tiga peran bawaan:
viewer, operator, admin.

**Reconciler** — Loop subsistem infrastruktur: membandingkan layanan yang dideklarasikan
dengan kontainer aktual; membuat / membuat ulang / me-restart /
menghapus.

**RLS** — Row-Level Security. Fitur Postgres; plugin Kysera pada
`titan-database` menerapkan isolasi tenant di lapisan SQL.

**Route** — Di RPC: tidak ada (layanan memiliki metode, bukan URL).
Di webapp: path react-router-dom.

## S {#s}

**Sandbox** — Lingkup DI terisolasi per konteks. Digunakan untuk
penanganan permintaan multi-tenant.

**Schema-aware form** — Pola `<SchemaProvider>` + `<Field>` milik Prism.
Skema menentukan tipe input, kewajiban pengisian (required), dan batasan.

**Service** — Kelas dengan `@Service('name@version')`. Mengekspos
metode `@Public()` melalui Netron.

**Service descriptor** — Metadata runtime tentang sebuah layanan:
nama, versi, metode, skema. Dikembalikan oleh
`getServiceDescriptor`.

**Session** — Sesi autentikasi pengguna. Di aplikasi Titan yang menggunakan `@omnitron-dev/titan-auth/preset/shared-session`,
ID sesi disimpan di Redis di bawah `omni:session:{sid}` dengan pencabutan (revocation)
instan melalui penghapusan; sesi manusia Omnitron Console/daemon disimpan di
PostgreSQL (`omnitron_sessions`).

**Stack** — Lingkungan bernama dalam sebuah proyek (dev / staging /
prod). Masing-masing dapat memiliki override infrastrukturnya sendiri.

**Stale-while-revalidate** — Strategi cache: menyajikan data kedaluwarsa (stale) dan menyegarkannya
di latar belakang. Opsi `titan-cache` dengan nama ini dideklarasikan tetapi belum
digunakan oleh implementasinya saat ini.

## T {#t}

**TTL** — Time-to-live. Digunakan untuk entri cache, catatan
sesi, dan heartbeat discovery.

**`titan-X`** — Paket workspace resmi yang dapat diinstal secara terpisah (misalnya,
`titan-auth`, `titan-cache`).

**Topology** — Deklarasi per proses untuk `expose` /
`access` yang mengendalikan service mesh lintas proses.

**Transport** — Format komunikasi wire. Netron mendukung empat: HTTP, WS, TCP,
Unix.

**Tutorial** — Panduan langkah demi langkah 6 tahap.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mekanisme IPC lokal. Bidang manajemen default
daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisasi hijau/kuning/merah 90 hari per node
di aplikasi web.

## V {#v}

**`@Validate({ input: schema })`** — Decorator metode yang melampirkan metadata
validasi Zod untuk dikonsumsi oleh `ValidationMiddleware` (yang melempar `ValidationError`
dari `@omnitron-dev/titan/validation`). Validasi wire Netron otomatis menggunakan
`@Contract(...)` tingkat kelas dan melempar `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Peran RBAC terendah. Hanya-baca: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Digunakan oleh `titan-telemetry-relay` untuk
buffering persisten (durable).

**Worker pool** — Grup proses multi-instans dengan load balancing
P2C; dikelola oleh `titan-pm`.

## Z {#z}

**Zod** — Pustaka skema. Digunakan secara menyeluruh untuk validasi,
konfigurasi, dan tipe kontrak. Diekspor ulang dari
`@omnitron-dev/titan/validation`.

**Zero codegen** — Ciri khas utama dari stack ini: tidak ada
kode yang di-generate antara server dan klien; compiler TypeScript
adalah satu-satunya sumber kebenaran.

## Lihat juga {#see-also}

- [Referensi paket](./packages.md) — setiap paket npm
- [Arsitektur](../foundations/architecture.md) — bagian mana berada di mana
- [Perbandingan](../comparison.md) — istilah dalam konteks alternatif
