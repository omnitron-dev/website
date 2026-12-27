---
sidebar_position: 2
id: "id/reference/glossary"
slug: "/id/docs/reference/glossary"
title: "Glosarium"
description: "Setiap istilah yang digunakan di seluruh stack, lengkap dengan referensi silang."
locale: "id"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Glosarium {#glossary}

Istilah-istilah yang digunakan di seluruh stack. Saling terhubung dengan referensi silang; klik tautannya untuk membuka halaman yang lebih mendalam.

## A {#a}

**Application** — Objek Titan root yang dibuat oleh
`Application.create(module, options)`. Memiliki container DI,
transport Netron, dan hook siklus hidup.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metode dari `titan-auth` yang
membatasi pemanggilan RPC berdasarkan peran. `@Auth({roles: ['admin']})`.
→ [Dekorator auth](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Pengelola state autentikasi sisi peramban
(dari `@omnitron-dev/netron-browser/auth`): menyimpan token,
melakukan refresh otomatis, dan menyinkronkan antar-tab.
→ [Autentikasi netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Penskalakan worker-pool bawaan milik `titan-pm`.
Menyesuaikan `instances` berdasarkan CPU / kedalaman antrean / memori.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Penundaan eksponensial di antara percobaan ulang.
`computeBackoff()` adalah primitif bersama yang digunakan.

**`BackendPool`** — Klien RPC multi-backend; merutekan pemanggilan ke
server Netron yang berbeda berdasarkan pola nama layanan.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Komposit Prism tingkat tinggi — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blok Prism](../frontend/prism/blocks.md)

**Bootstrap** — Titik masuk per aplikasi yang mengekspor
`defineSystem({...})`. Orchestrator mengimpornya untuk mempelajari
topologi proses suatu aplikasi.
→ [Konfigurasi](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` untuk `useQuery`.
Argumen dibandingkan menggunakan deep-equal.

**`@Cacheable`** — Melakukan memoize terhadap nilai kembalian suatu metode di `titan-cache`.

**`cuid`** — Generator ID yang ramah URL dan tahan terhadap tabrakan (collision-resistant).
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Terputus setelah N kegagalan berturut-turut;
gagal cepat (fail-fast) selama masa jeda (cooldown). Masuk ke kondisi half-open dengan satu probe.
→ [Klien peramban / Antarmuka HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode peluncuran per aplikasi di mana satu fork menjalankan
bootstrap lengkap secara menyeluruh (end-to-end). Bandingkan dengan **module-worker mode**.

**Cluster** — Kumpulan daemon Omnitron dengan pemilihan leader +
replikasi state. Berbeda dengan **fleet** (tanpa pemilihan leader).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Klaim JWT yang mengikat access token berumur pendek ke
ID refresh token berumur panjang melalui HMAC. Langsung membatalkan validitas
access token ketika rantai refresh berotasi.

**Codegen** — Langkah translasi antara server dan klien (misalnya,
OpenAPI → TS, protobuf → TS). Stack ini menggunakan **nol** codegen.

**Container** — Registri DI; menyelesaikan (resolve) dan menyimpan cache provider.
Dibangun di atas primitif Nexus.

**Container identity check** — Penjaga waktu boot yang memastikan
kelas `Container` yang diimpor oleh modul-modul aplikasi secara fisik
merupakan kelas yang sama dengan milik daemon. Perbedaan versi akan
menimbulkan error eksplisit alih-alih kegagalan misterius.

**Contextual injection** — Token DI yang sama, namun provider berbeda
yang dipilih per konteks permintaan (multi-tenant, multi-environment).

**Contract** — Antarmuka layanan TypeScript. Kontrak
antara server dan klien.

## D {#d}

**Daemon** — Proses supervisor Omnitron yang berjalan terus-menerus.
Selalu aktif; komponen lainnya (CLI, webapp) bersifat sementara.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaks metadata TypeScript. `@Service`,
`@Public`, `@Inject`, dll. Menggerakkan tata bahasa DI + Netron.
→ [Katalog dekorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fungsi di `omnitron.config.ts`
yang mendeklarasikan ekosistem (aplikasi, stack, infrastruktur,
supervisi).

**`defineSystem(definition)`** — Fungsi di `bootstrap.ts` per aplikasi
yang mendeklarasikan topologi proses (`IProcessEntry[]`).

**DI** — Dependency injection. Container menyelesaikan dependensi
yang dideklarasikan melalui constructor atau `@Inject(token)`.

**Discovery** — Primitif penemuan layanan (`titan-discovery`).
Registri berbasis Redis dengan heartbeat; sadar multi-pod (multi-pod-aware).

**DLQ** — Dead-letter queue. Notifikasi yang gagal masuk ke sini untuk
pemeriksaan manual.

**DTO** — Data Transfer Object. Bentuk data bertipe yang dikembalikan oleh
sebuah metode RPC.

## E {#e}

**Ecosystem** — Konfigurasi proyek tingkat atas (`omnitron.config.ts`).
Mencantumkan daftar aplikasi, stack, supervisi, dan infrastruktur.

**Edge** — Runtime yang dirancang untuk permintaan berumur pendek di dekat pengguna
(Cloudflare Workers, Deno Deploy). Tidak didukung oleh daemon Omnitron
(khusus Node).

**Event-bus** — Distribusi event lintas layanan. `titan-events`
menyediakan bus dalam satu proses (in-process); `titan-notifications` menambahkan
pengiriman tahan lama (durable) lintas proses.

## F {#f}

**Fan-out architecture** — Bentuk produksi: satu aplikasi identitas
+ N aplikasi spesialis yang berbagi JWT + registri sesi Redis.

**`@Field`** — Field formulir Prism yang sadar skema (schema-aware). Membaca skema zod
dari `<SchemaProvider>` untuk tipe / kewajiban pengisian / batasan.

**Fleet** — Inventaris daemon jarak jauh yang dialamatkan berdasarkan alias.
Terpisah dari **cluster** (yang menambahkan pemilihan leader).

**`forFeature(...)`** — Factory modul yang menambahkan konfigurasi tambahan
per fitur (repositori, indikator, klien bernama) setelah
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory modul tingkat atas. Konfigurasi sinkron vs asinkron.

**`forWorker(...)`** — Factory khusus `titan-notifications` untuk
pod worker (dibandingkan dengan pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua yang dibundel dengan Omnitron.
Disediakan (provisioned) per stack; mendukung mode pemeliharaan Lua.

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

**`@Injectable()`** — Dekorator kelas yang menandai suatu kelas agar
dapat diinstansiasi oleh DI.

**`IProcessEntry`** — Spesifikasi per proses di `defineSystem`.
Menjadi tepat satu fork (atau N jika `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Kunci publik yang digunakan untuk memverifikasi JWT RS256;
dirotasi melalui URL.

**JWT** — JSON Web Token. Kredensial autentikasi bawaan.

## K {#k}

**Kb** — Framework basis pengetahuan (knowledge-base) yang menggerakkan `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin yang disertakan dalam `titan-database` —
RLS, soft-delete, timestamp, audit.

## L {#l}

**L1 / L2 cache** — Cache dua tingkat: L1 di dalam proses (LRU/LFU),
L2 di Redis (tahan lama).

**Leader election** — Varian Raft yang disederhanakan untuk mode cluster.
Batas waktu pemilihan 5–15 detik, heartbeat 2 detik.

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`,
dipicu sesuai urutan dependensi.

**Logger** — Logger terstruktur berbasis pino; modul bawaan.

**Lua maintenance flag** — Sakelar tingkat gateway di Redis; aktifkan
untuk mengembalikan 503 beserta halaman pemeliharaan tanpa perlu restart.

## M {#m}

**MCP** — Model Context Protocol. Standar bagi agen AI untuk
menemukan dan memanggil tool. Server MCP Omnitron mengekspos ~40 tool.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format serialisasi biner. Format wire bawaan Netron;
mempertahankan Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook per pemanggilan yang dapat dipasang secara modular. Tiga tahap:
pra-permintaan / pasca-respons / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unit komposisi. Kelas dengan `@Module({...})`.
Mendeklarasikan provider + import + ekspor.

**Module-worker mode** — Mode peluncuran per aplikasi di mana setiap
`IProcessEntry` adalah fork terpisah yang hanya mengimpor file modul
proses tersebut. Bandingkan dengan **classic mode**.

## N {#n}

**Nexus** — Container DI kustom yang digunakan Titan. Berbasis token kelas;
mendukung contextual injection.

**Netron** — Bidang RPC milik Titan. `@Service` yang sama melalui empat
transport. → [Netron](../titan/netron)

**Node** — Dapat berarti proses Node.js ATAU node fleet (mesin).
Dibedakan berdasarkan konteksnya.

**`NodeInfo`** — Metadata per node milik Discovery: ID, alamat,
layanan, timestamp.

## O {#o}

**`OmnitronDaemon`** — Layanan RPC utama milik daemon.
26 metode: start/stop/restart/scale/inspect/dll.

**Operator** — Manusia / agen yang mengendalikan platform melalui CLI /
console / MCP. Juga: peran RBAC tingkat menengah
(`viewer < operator < admin`).

**Orchestrator** — Subsistem di dalam daemon yang menangani
peluncuran per aplikasi (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Penyeimbangan beban (load balancing) Power-of-two-choices. Memilih 2 worker secara acak;
meneruskan ke yang bebannya lebih rendah. Keseimbangan mendekati optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekorator siklus hidup
pada metode.

**`@Process()`** — Menandai sebuah kelas sebagai proses worker
`titan-pm`.

**`@Public()`** — Mengekspos sebuah metode di Netron (core);
penanda bypass autentikasi (titan-auth); penanda IPC worker (titan-pm).
Tiga dekorator dengan efek berbeda — dibedakan oleh impornya.

**Pillar** — Lapisan tingkat atas dari stack: Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Provider root untuk komponen Prism;
menyiapkan tema MUI, snackbar, dll.

## Q {#q}

**Query cache** — Cache netron-react yang sadar React dan dibangun di atas
QueryCache. Menggerakkan `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control. Tiga peran bawaan:
viewer, operator, admin.

**Reconciler** — Loop subsistem infrastruktur: membandingkan layanan yang
dideklarasikan vs kontainer aktual; membuat / membuat ulang / me-restart /
menghapus.

**RLS** — Row-Level Security. Fitur Postgres; plugin Kysera milik
`titan-database` menegakkan isolasi tenant di lapisan SQL.

**Route** — Di RPC: tidak ada (layanan memiliki metode, bukan URL).
Di webapp: path react-router-dom.

## S {#s}

**Sandbox** — Lingkup DI terisolasi per konteks. Digunakan untuk
penanganan permintaan multi-tenant.

**Schema-aware form** — Pola `<SchemaProvider>` + `<Field>`
milik Prism. Skema menentukan tipe input, kewajiban pengisian, dan batasan.

**Service** — Kelas dengan `@Service('name@version')`. Mengekspos
metode `@Public()` melalui Netron.

**Service descriptor** — Metadata runtime tentang suatu layanan:
nama, versi, metode, skema. Dikembalikan oleh
`getServiceDescriptor`.

**Session** — Sesi autentikasi pengguna. ID disimpan di Redis di bawah
`omni:session:{sid}`; pencabutan instan melalui penghapusan.

**Stack** — Lingkungan bernama di dalam suatu proyek (dev / staging /
prod). Masing-masing dapat memiliki override infrastrukturnya sendiri.

**Stale-while-revalidate** — Strategi cache: sajikan data usang dan segarkan
di latar belakang. Opsi `titan-cache` dengan nama ini sudah dideklarasikan tetapi belum
digunakan oleh implementasinya saat ini.

## T {#t}

**TTL** — Time-to-live. Digunakan untuk entri cache, catatan sesi,
dan heartbeat discovery.

**`titan-X`** — Paket workspace resmi yang dapat diinstal secara terpisah (misalnya,
`titan-auth`, `titan-cache`).

**Topology** — Deklarasi `expose` / `access` per proses
yang mengontrol service mesh lintas proses.

**Transport** — Format wire. Netron mendukung empat jenis: HTTP, WS, TCP,
Unix.

**Tutorial** — Panduan langkah demi langkah 6 tahap.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mekanisme IPC lokal. Bidang manajemen bawaan
daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisasi hijau/kuning/merah 90 hari per node
di webapp.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator yang menjalankan skema zod sebelum
badan metode. Input yang tidak valid akan melempar `Errors.validation`.

**Viewer** — Peran RBAC terendah. Hanya-baca: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Digunakan oleh `titan-telemetry-relay` untuk
buffering yang tahan lama.

**Worker pool** — Grup proses multi-instance dengan penyeimbangan beban P2C;
dikelola oleh `titan-pm`.

## Z {#z}

**Zod** — Pustaka skema. Digunakan secara luas untuk validasi,
konfigurasi, dan tipe kontrak. Diekspor ulang dari
`@omnitron-dev/titan/validation`.

**Zero codegen** — Properti khas dari stack ini: tidak ada
kode hasil generasi antara server dan klien; kompiler TypeScript
adalah satu-satunya sumber kebenaran.

## Lihat juga {#see-also}

- [Referensi paket](./packages.md) — setiap paket npm
- [Arsitektur](../foundations/architecture.md) — apa berada di mana
- [Perbandingan](../comparison.md) — istilah dalam konteks alternatif
