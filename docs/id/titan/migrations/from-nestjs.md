---
sidebar_position: 2
id: "id/titan/migrations/from-nestjs"
slug: "/id/docs/titan/migrations/from-nestjs"
title: "Dari NestJS"
description: "Pemetaan konsep demi konsep dari NestJS ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Dari NestJS {#from-nestjs}

NestJS dan Titan berbagi pendekatan berbasis dekorator dan berpusat pada kontainer — sebagian besar konsep dapat dipetakan secara langsung. Perbedaan mendasarnya terletak pada bagian di mana Titan mengambil keputusan yang berbeda; halaman ini menjabarkannya secara eksplisit agar Anda tidak berbenturan dengan framework.

## Sekilas {#at-a-glance}

| NestJS                              | Titan                                              | Catatan                                 |
| ----------------------------------- | -------------------------------------------------- | --------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Bentuk sama                             |
| `@Injectable()`                     | `@Injectable()`                                    | Sama                                    |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrak RPC, bukan rute HTTP            |
| `@Get()` / `@Post()` dst.           | `@Public()`                                        | Eksposur yang agnostik terhadap transport |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Sama                                    |
| `@Optional()`                       | `@Optional()`                                      | Sama                                    |
| `@Global()`                         | `@Global()` + `global: true` pada DynamicModule    | Keduanya tersedia                       |
| `OnModuleInit`                      | `OnInit`                                           | Nama sedikit berbeda                    |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Nama sedikit berbeda                    |
| `OnApplicationBootstrap`            | `OnStart`                                          | Nama sedikit berbeda                    |
| `OnApplicationShutdown`             | `OnStop`                                           | Ditambah `OnDestroy` untuk finalisasi   |
| `ModuleRef.get()`                   | `app.resolve(Token)` atau `container.resolve(Token)` | Ide yang sama                         |
| `DynamicModule`                     | `DynamicModule`                                    | Bentuk sama                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Pola sama                               |
| `HttpException` / `RpcException`    | `TitanError` dan subkelasnya                       | Hierarki berbeda                        |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (bawaan)                            | Serupa, penggabungan multi-sumber       |
| `Logger`                            | `LoggerService` (bawaan berbasis pino)             | 4 level                                 |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Pola `@Cron` / `@Interval` yang sama    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-tier bawaan (L1/L2)               |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tiga algoritma                          |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Dekomposisi berbeda               |
| Guards (`@UseGuards`)               | `@Auth(...)` atau middleware melalui Netron        | Permukaan khusus autentikasi            |
| Interceptors                        | Middleware RPC (per-panggilan) + middleware DI (per-resolusi) | Dua lapisan terpisah         |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Skema Zod, bukan class-validator        |
| Filters (`@UseFilters`)             | Hierarki kelas error + middleware                  | Error adalah nilai, bukan event         |

## Perbedaan terbesar — controller vs service {#the-biggest-delta--controllers-vs-services}

Pergeseran pola pikir terbesar: controller NestJS bersifat HTTP-aware (`@Get`,
`@Post`, `@Param`, `@Body`). `@Service` di Titan bersifat **agnostik terhadap
transport**. Kelas service yang sama dapat diakses melalui HTTP, WebSocket,
TCP, dan Unix — framework tetap meneruskan eksekusi ke isi metode yang sama.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL dan pemetaan parameter tidak lagi menjadi bagian dari kontrak.
Klien memanggil `users.findById('u_42')` secara langsung — format wire
adalah urusan framework.

→ Lihat [Netron / Layanan](../netron/services.md) untuk semantik
kontrak selengkapnya.

## Hook siklus hidup {#lifecycle-hooks}

| Antarmuka NestJS             | Antarmuka Titan         | Dipicu saat                             |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Setelah konstruksi, sebelum start       |
| `OnApplicationBootstrap`     | `OnStart`               | Setelah semua `onInit` selesai          |
| `OnApplicationShutdown(sig)` | `OnStop`                | Pada `app.stop()` (urutan dep terbalik) |
| `OnModuleDestroy`            | `OnDestroy`             | Fase pembersihan akhir                  |

Petakan hook Anda yang ada sesuai tabel di atas. Argumen `signal` pada
`OnApplicationShutdown` menjadi `ShutdownReason` — namun metode
antarmuka `OnStop` tidak menerima argumen apa pun. Jika Anda membutuhkan
alasannya, daftarkan handler shutdown melalui `app.onStop((reason,
details) => …)` yang menerimanya.

→ [Aplikasi / Siklus Hidup](../application/lifecycle.md)

## Validasi — class-validator → Zod {#validation--class-validator--zod}

NestJS umumnya menggunakan `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan menggunakan Zod (diekspor ulang dari `@omnitron-dev/titan/validation`):

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Skema **adalah** tipenya itu sendiri. Tidak ada kelas DTO terpisah; tidak ada
tumpukan dekorator; `z.infer` memberi Anda tipe compile-time yang presisi.

→ [Validasi / Kontrak](../validation/contracts.md)

## Error — exception filter → typed error {#errors--exception-filters--typed-errors}

NestJS menangkapnya melalui filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: error adalah nilai; framework menserialisasikannya melalui
wire dengan kelasnya tetap utuh.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

Tidak perlu kelas filter. Kelas error itu sendiri adalah kontrak wire-nya.

→ [Error](../errors/overview.md)

## Cakupan DI {#di-scopes}

| Cakupan NestJS     | Padanan Titan (Nexus)    |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (tidak ada padanan)| `Scope.Scoped`           |

Ditambah [injeksi kontekstual](../di/contextual-injection.md) milik Titan —
satu token, beberapa provider, dipilih berdasarkan konteks permintaan. Ini adalah
fitur Titan yang paling mendekati provider bercakupan permintaan di NestJS,
namun cakupannya lebih luas (per-tenant, per-feature-flag, per-environment).

## Guard / middleware {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Atau daftarkan middleware RPC secara global. Middleware adalah fungsi
`(ctx, next)` biasa yang didaftarkan pada `MiddlewarePipeline` server HTTP
(tidak ada `netron.use()`); server HTTP sudah menghubungkan autentikasi —
proses bootstrap aplikasi menambahkan sisanya:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) dan
[Netron / Autentikasi](../netron/authentication.md)

## Helper modul {#module-helpers}

NestJS memiliki helper seperti `Test.createTestingModule()` untuk pengujian.
Titan melakukan override terhadap provider dengan mendaftarkannya **paling akhir** —
teruskan array tuple `providers` ke `Application.create`; entri-entri tersebut
dihubungkan setelah provider milik modul itu sendiri, sehingga pendaftaran
terakhir untuk suatu token yang akan menang:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [Pengujian / Override DI](../testing/di-overrides.md)

## Urutan migrasi — yang direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Pindahkan entry-point ke dalam `Application.create`;
   hubungkan provider lama melalui `providers: [[TOKEN, { useValue: ... }]]`.
2. **Satu modul.** Pilih modul fitur yang berisiko rendah; ubah
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Siklus hidup.** Ubah nama `OnModuleInit` → `OnInit`, dan seterusnya.
4. **Error.** Ganti instance `HttpException` dengan namespace `Errors`.
5. **Konfigurasi / logging.** Hapus `@nestjs/config` dan `Logger` —
   padanan bawaannya dimuat secara otomatis.
6. **Ulangi modul demi modul.** Pola strangler-fig — tanpa migrasi sekaligus.

## Keuntungan yang Anda dapatkan {#what-you-gain}

- **RPC agnostik terhadap transport.** Service yang sama melalui HTTP / WS / TCP /
  Unix tanpa menduplikasi handler.
- **Metrik deret waktu bawaan.** Tanpa prom-client; backend penyimpanan
  sudah tersedia secara bawaan.
- **Typed error menyeluruh.** Error dikirimkan sebagai kelas, bukan
  sekadar kode status.
- **Paket modul opsional.** Pasang modul yang dipilih beserta dependensi
  yang dideklarasikannya. Inti Titan sendiri sudah mencakup logging, validasi, dan transport.

## Apa yang berbeda (bukan lebih baik atau lebih buruk, hanya berbeda) {#whats-different-not-better-or-worse-just-different}

- **Validasi menggunakan Zod, bukan class-validator.** Jika basis kode Anda
  banyak menggunakan DTO berdekorator kelas, penulisan ulangnya memerlukan usaha nyata.
- **Tidak ada semantik `@Get('/path')`.** Pendekatan RPC-first berarti berpikir
  dalam metode service, bukan rute URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (tanpa argumen);
  `ShutdownReason` dikirimkan ke handler yang didaftarkan melalui
  `app.onStop((reason, details) => …)`** — API yang sedikit berbeda.

## Lihat juga {#see-also}

- [Konsep / Prinsip Desain](../concepts/design-principles.md)
- [Resep / Stack layanan API](../recipes/api-service.md) — padanan
  Titan untuk REST API kanonis NestJS
