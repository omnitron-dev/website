---
sidebar_position: 2
id: "id/reference/glossary"
slug: "/id/docs/reference/glossary"
title: "Glosarium"
description: "Setiap istilah yang digunakan di seluruh stack, lengkap dengan referensi silang."
locale: "id"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Glosarium {#glossary}

Istilah yang digunakan di seluruh stack. Saling direferensikan; klik tautan untuk
menuju halaman yang lebih mendalam.

## A {#a}

**Application** — Objek root Titan yang dibuat oleh
`Application.create(module, options)`. Memiliki container DI,
transport Netron, dan hook siklus hidup.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metode dari `@omnitron-dev/titan/decorators`
yang membatasi panggilan RPC Netron berdasarkan peran/izin/kebijakan.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` menyediakan dekorator
`@RequireAuth` / `@RequireRole` secara terpisah.)
→ [Autentikasi Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Pengelola state autentikasi sisi browser
(dari `@omnitron-dev/netron-browser`): menyimpan token,
melakukan refresh otomatis, dan melakukan sinkronisasi antar tab.
→ [Autentikasi netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Penskala worker-pool bawaan milik `titan-pm`.
Menyesuaikan `instances` berdasarkan CPU / kedalaman antrean / memori.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Jeda eksponensial di antara percobaan ulang (retry).
`computeBackoff()` adalah primitif bersama yang digunakan.

**`BackendPool`** — Klien RPC multi-backend; merutekan panggilan ke
server Netron yang berbeda berdasarkan pola nama layanan.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Komposit Prism tingkat tinggi — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blok Prism](../frontend/prism/blocks.md)

**Bootstrap** — Titik masuk per aplikasi yang mengekspor
`defineSystem({...})`. Orchestrator mengimpornya untuk mengetahui
topologi proses suatu aplikasi.
→ [Konfigurasi](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` untuk `useQuery`.
Argumen dibandingkan dengan deep-equal.

**`@Cacheable`** — Melakukan memoize nilai kembalian metode di `titan-cache`.

**`cuid`** — Generator ID yang ramah URL dan tahan benturan (collision-resistant).
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Aktif (trip) setelah N kegagalan beruntun;
melakukan fail-fast selama periode cooldown. Masuk ke kondisi half-open dengan satu probe.
→ [Klien browser / Antarmuka HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode peluncuran per aplikasi di mana satu fork menjalankan
seluruh bootstrap dari awal hingga akhir. Bandingkan dengan **module-worker mode**.

**Cluster** — Kumpulan daemon Omnitron dengan pemilihan leader (leader election) +
replikasi state. Berbeda dengan **fleet** (tanpa pemilihan leader).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Klaim JWT yang mengikat access token berumur pendek ke
ID refresh token berumur panjang melalui HMAC. Mencabut validitas access
token secara langsung ketika rantai refresh berotasi.

**Codegen** — Langkah translasi antara server dan klien (misalnya,
OpenAPI → TS, protobuf → TS). Stack ini menggunakan **nol** codegen.

**Container** — Registri DI; me-resolve dan meng-cache provider.
Dibangun di atas primitif Nexus.

**Container identity check** — Penjaga saat boot yang memastikan
kelas `Container` yang diimpor oleh modul aplikasi secara fisik merupakan
kelas yang sama dengan milik daemon. Versi yang berbeda akan memicu
error eksplisit alih-alih kegagalan misterius.

**Contextual injection** — Token DI yang sama, namun provider berbeda
yang dipilih per konteks permintaan (multi-tenant, multi-environment).

**Contract** — Antarmuka layanan TypeScript. Kontrak
antara server dan klien.

## D {#d}

**Daemon** — Proses supervisor Omnitron yang berjalan terus-menerus.
Selalu aktif; komponen lain (CLI, webapp) bersifat sementara (transient).
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaks metadata TypeScript. `@Service`,
`@Public`, `@Inject`, dan lain-lain. Menggerakkan tata bahasa DI + Netron.
→ [Katalog dekorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fungsi di `omnitron.config.ts`
yang mendeklarasikan ekosistem (aplikasi, stack, infrastruktur,
supervisi).

**`defineSystem(definition)`** — Fungsi di `bootstrap.ts` per aplikasi
yang mendeklarasikan topologi proses (`IProcessEntry[]`).

**DI** — Dependency injection. Container me-resolve dependensi
yang dideklarasikan melalui konstruktor atau `@Inject(token)`.

**Discovery** — Primitif penemuan layanan (`titan-discovery`).
Registri berbasis Redis dengan heartbeat; mendukung multi-pod.

**DLQ** — Dead-letter queue. Notifikasi yang gagal berakhir di sini untuk
inspeksi manual.

**DTO** — Data Transfer Object. Struktur bertipe yang dikembalikan oleh
metode RPC.

## E {#e}

**Ecosystem** — Konfigurasi proyek tingkat atas (`omnitron.config.ts`).
Mencantumkan aplikasi, stack, supervisi, dan infrastruktur.

**Edge** — Runtime yang dirancang untuk permintaan berumur pendek di dekat pengguna
(Cloudflare Workers, Deno Deploy). Tidak didukung oleh daemon Omnitron
(khusus Node).

**Event-bus** — Distribusi event lintas layanan. `titan-events`
menyediakan bus dalam proses (in-process); `titan-notifications` menambahkan pengiriman
tahan lama lintas proses.

## F {#f}

**Fan-out architecture** — Bentuk produksi: satu aplikasi identitas
+ N aplikasi spesialis yang berbagi JWT + registri sesi Redis.

**`<Field>`** — Namespace field formulir Prism yang terikat ke RHF (`Field.Text`,
`Field.Select`, …), dipasangkan dengan `zodResolver` dan builder validasi
terlokalisasi opsional `<SchemaProvider>`.

**Fleet** — Inventaris daemon jarak jauh yang dialamatkan berdasarkan alias.
Terpisah dari **cluster** (yang menambahkan pemilihan leader).

**`forFeature(...)`** — Factory modul yang menambahkan konfigurasi tambahan
per fitur (repo, indikator, klien bernama) setelah
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory modul tingkat atas. Konfigurasi sinkron vs asinkron.

**`forWorker(...)`** — Factory khusus `titan-notifications` untuk
pod worker (dibandingkan pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua yang dibundel dengan Omnitron.
Diprovisikan per stack; mendukung mode pemeliharaan Lua.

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

**`@Injectable()`** — Dekorator kelas yang menandai kelas agar
dapat diinstansiasi oleh DI.

**`IProcessEntry`** — Spesifikasi per proses di `defineSystem`.
Menjadi tepat satu fork (atau N jika `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Kunci publik yang digunakan untuk memverifikasi JWT
RS256; dirotasi berdasarkan URL.

**JWT** — JSON Web Token. Kredensial autentikasi default.

## K {#k}

**Kb** — Framework basis pengetahuan (knowledge-base) yang menggerakkan `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin yang disertakan di `titan-database` —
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
untuk mengembalikan 503 dengan halaman pemeliharaan tanpa restart.

**Lumen** — Sistem kompilator dan penerbitan dokumen (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Ringkasan Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standar bagi agen AI untuk
menemukan dan memanggil tool. Server MCP Omnitron mengekspos 62 tool bertipe
(51 tool daemon + 11 tool KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format serialisasi biner. Format wire default
Netron; mempertahankan Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook per panggilan yang dapat dipasang (pluggable). Tiga tahap:
pra-permintaan / pasca-respons / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unit komposisi. Kelas dengan `@Module({...})`.
Mendeklarasikan provider + import + export.

**Module-worker mode** — Mode peluncuran per aplikasi di mana setiap
`IProcessEntry` adalah fork terpisah yang hanya mengimpor file
modul proses tersebut. Bandingkan dengan **classic mode**.

## N {#n}

**Nexus** — Container DI kustom yang digunakan Titan. Berbasis
token kelas; mendukung contextual injection.

**Netron** — Lapisan RPC Titan. `@Service` yang sama melalui empat
transport. → [Netron](../titan/netron)

**Node** — Bisa berarti proses Node.js ATAU node fleet (mesin).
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

**P2C** — Load balancing power-of-two-choices. Pilih 2 worker acak;
kirim ke yang bebannya lebih ringan. Keseimbangan mendekati optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekorator siklus hidup
pada metode.

**`@Process()`** — Menandai kelas sebagai proses worker
`titan-pm`.

**`@Public()`** — Mengekspos metode di Netron (core);
penanda bypass autentikasi (titan-auth); penanda IPC worker (titan-pm).
Tiga dekorator, efek berbeda — dibedakan berdasarkan impornya.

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

**Reconciler** — Loop subsistem infrastruktur: layanan yang
dideklarasikan vs kontainer aktual; buat / buat ulang / restart /
hapus.

**RLS** — Row-Level Security. Fitur Postgres; plugin Kysera milik
`titan-database` menegakkan isolasi tenant di lapisan SQL.

**Route** — Di RPC: tidak ada (layanan memiliki metode, bukan URL).
Di webapp: path react-router-dom.

## S {#s}

**Sandbox** — Scope DI terisolasi per konteks. Digunakan untuk
penanganan permintaan multi-tenant.

**Schema-aware form** — Pola `<SchemaProvider>` + `<Field>` milik Prism.
Skema menentukan tipe input, wajib diisi, dan batasan.

**Service** — Kelas dengan `@Service('name@version')`. Mengekspos
metode `@Public()` melalui Netron.

**Service descriptor** — Metadata runtime tentang suatu layanan:
nama, versi, metode, skema. Dikembalikan oleh
`getServiceDescriptor`.

**Session** — Sesi autentikasi pengguna. ID disimpan di Redis di bawah
`omni:session:{sid}`; pencabutan instan melalui penghapusan.

**Stack** — Lingkungan bernama dalam suatu proyek (dev / staging /
prod). Masing-masing dapat memiliki override infrastruktur sendiri.

**Stale-while-revalidate** — Strategi cache: sajikan data usang (stale) dan segarkan
di latar belakang. Opsi `titan-cache` dengan nama ini sudah dideklarasikan tetapi
belum digunakan oleh implementasinya saat ini.

## T {#t}

**TTL** — Time-to-live. Digunakan untuk entri cache, catatan
sesi, dan heartbeat discovery.

**`titan-X`** — Paket workspace resmi yang dapat diinstal secara terpisah (misalnya,
`titan-auth`, `titan-cache`).

**Topology** — Deklarasi `expose` / `access` per proses
yang mengendalikan service mesh lintas proses.

**Transport** — Format wire. Netron mendukung empat: HTTP, WS, TCP,
Unix.

**Tutorial** — Panduan langkah demi langkah berisi 6 tahap.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mekanisme IPC lokal. Bidang manajemen default
daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisasi hijau/kuning/merah 90 hari per node
di webapp.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator yang menjalankan skema zod sebelum
isi metode. Input yang tidak valid melempar `Errors.validation`.

**Viewer** — Peran RBAC terendah. Hanya baca (read-only): list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Digunakan oleh `titan-telemetry-relay` untuk
buffering persisten.

**Worker pool** — Grup proses multi-instans dengan load balancing P2C;
dikelola oleh `titan-pm`.

## Z {#z}

**Zod** — Pustaka skema. Digunakan secara menyeluruh untuk validasi,
konfigurasi, dan tipe kontrak. Diekspor ulang dari
`@omnitron-dev/titan/validation`.

**Zero codegen** — Properti khas dari stack ini: tidak ada kode yang
dihasilkan antara server dan klien; compiler TypeScript
adalah satu-satunya sumber kebenaran.

## Lihat juga {#see-also}

- [Referensi paket](./packages.md) — setiap paket npm
- [Arsitektur](../foundations/architecture.md) — letak dan peran setiap bagian
- [Perbandingan](../comparison.md) — istilah dalam konteks alternatif
