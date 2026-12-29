---
sidebar_position: 2
id: "id/titan/migrations/from-nestjs"
slug: "/id/docs/titan/migrations/from-nestjs"
title: "Dari NestJS"
description: "Pemetaan konsep demi konsep dari NestJS ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Dari NestJS {#from-nestjs}

NestJS dan Titan berbagi pendekatan berbasis dekorator dan berpusat
pada kontainer — sebagian besar konsep dapat dipetakan secara langsung.
Perbedaan yang sesungguhnya terletak pada keputusan desain yang diambil
Titan secara berbeda; halaman ini menjelaskannya secara eksplisit agar
Anda tidak berbenturan dengan framework.

## Sekilas {#at-a-glance}

| NestJS                              | Titan                                              | Catatan                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Bentuk yang sama                     |
| `@Injectable()`                     | `@Injectable()`                                    | Sama                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrak RPC, bukan rute HTTP         |
| `@Get()` / `@Post()` dll.           | `@Public()`                                        | Eksposur agnostik transport          |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Sama                                 |
| `@Optional()`                       | `@Optional()`                                      | Sama                                 |
| `@Global()`                         | `@Global()` + `global: true` pada DynamicModule    | Keduanya tersedia                    |
| `OnModuleInit`                      | `OnInit` (`onInit()` pada provider)                | Nama sedikit berbeda                 |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` pada provider) | Nama sedikit berbeda            |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Tingkat modul / aplikasi (bukan provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Tingkat modul / aplikasi (bukan provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` atau `container.resolve(Token)` | Ide yang sama                      |
| `DynamicModule`                     | `DynamicModule`                                    | Bentuk yang sama                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Pola yang sama                       |
| `HttpException` / `RpcException`    | `TitanError` dan subkelasnya                       | Hierarki yang berbeda                |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (bawaan)                            | Serupa, penggabungan multi-sumber    |
| `Logger`                            | `LoggerService` (bawaan berbasis pino)             | 6 level (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Pola `@Cron` / `@Interval` yang sama |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-tingkat native (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tiga algoritma                       |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Dekomposisi yang berbeda       |
| Guard (`@UseGuards`)                | `@Auth(...)` atau middleware melalui Netron        | Permukaan khusus autentikasi         |
| Interceptor                         | Middleware RPC (per panggilan) + middleware DI (per resolusi) | Dua lapisan yang berbeda  |
| Pipe (`@UsePipes`)                  | `@Validate({ input: schema })` / `@Contract(...)`  | Skema Zod, bukan class-validator     |
| Filter (`@UseFilters`)              | Hierarki kelas error + middleware                  | Error adalah nilai, bukan event      |

## Perbedaan terbesar — controller vs layanan {#the-biggest-delta--controllers-vs-services}

Pergeseran pola pikir terbesar: controller NestJS terikat pada HTTP
(`@Get`, `@Post`, `@Param`, `@Body`). `@Service` milik Titan bersifat
**agnostik transport**. Kelas layanan yang sama dapat diakses melalui
HTTP, WebSocket, TCP, dan Unix — framework mengirimkan panggilan ke isi
metode yang sama tanpa memandang transport-nya.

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

| Antarmuka NestJS             | Padanan Titan                                          | Dijalankan saat                         |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` pada `@Injectable` / `@Service`)  | Setelah konstruksi, sebelum mulai       |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Setelah `onInit` provider selesai       |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Saat `app.stop()` (dalam urutan terbalik) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` pada provider) | Fase pembuangan akhir kontainer DI     |

Perhatikan bahwa Nexus DI hanya memanggil `onInit()` dan `onDestroy()` /
`dispose()` pada provider `@Injectable()` / `@Service()` — tempatkan
`onStart(app)` dan `onStop(app)` pada kelas `@Module` atau daftarkan
callback `app.onStart()` / `app.onStop()`. Baik `onStop(app)` pada modul
maupun `app.onStop(() => ...)` tidak menerima `ShutdownReason`;
berlanggananlah ke
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`
saat Anda memerlukan alasan penghentian.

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

Skema **adalah** tipe itu sendiri. Tidak ada kelas DTO terpisah; tidak
ada tumpukan dekorator; `z.infer` memberi Anda tipe waktu kompilasi
yang persis.

→ [Validasi / Kontrak](../validation/contracts.md)

## Error — exception filter → error bertipe {#errors--exception-filters--typed-errors}

NestJS menangkap error melalui filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: error adalah nilai; framework menserialisasikannya melalui
jaringan dengan kelasnya tetap utuh.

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

Tidak diperlukan kelas filter. Kelas error adalah kontrak wire.

→ [Error](../errors/overview.md)

## Cakupan DI {#di-scopes}

| Cakupan NestJS     | Padanan Titan (Nexus)    |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (tidak ada padanan) | `Scope.Scoped`          |

Ditambah [injeksi kontekstual](../di/contextual-injection.md) milik
Titan — satu token, banyak provider, dipilih per konteks permintaan.
Ini adalah fitur Titan yang paling mendekati provider bercakupan
permintaan di NestJS, tetapi mencakup lebih banyak hal (per-tenant,
per-feature-flag, per-environment).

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
`(ctx, next)` biasa yang didaftarkan pada `MiddlewarePipeline` server
HTTP (tidak ada `netron.use()`); server HTTP sudah menghubungkan
autentikasi — bootstrap aplikasi menambahkan sisanya:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) dan
[Netron / Autentikasi](../netron/authentication.md)

## Pembantu modul {#module-helpers}

NestJS memiliki fungsi pembantu seperti `Test.createTestingModule()`
untuk pengujian. Titan menimpa provider dengan mendaftarkannya
**terakhir** — teruskan array tuple `providers` ke `Application.create`;
entri dihubungkan setelah provider milik modul sendiri, sehingga
pendaftaran terakhir untuk suatu token yang akan digunakan:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [Pengujian / Penimpaan DI](../testing/di-overrides.md)

## Urutan migrasi — direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Pindahkan titik masuk ke dalam `Application.create`;
   hubungkan provider lama melalui `providers: [[TOKEN, { useValue: ... }]]`.
2. **Satu modul.** Pilih modul fitur berisiko rendah; konversikan
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Siklus hidup.** Ubah nama `OnModuleInit` → `OnInit`, dan seterusnya.
4. **Error.** Ganti instance `HttpException` dengan namespace `Errors`.
5. **Konfigurasi / logging.** Hapus `@nestjs/config` dan `Logger` —
   padanan bawaan dimuat secara otomatis.
6. **Ulangi modul demi modul.** Pola strangler-fig — tanpa migrasi sekaligus.

## Apa yang Anda dapatkan {#what-you-gain}

- **RPC agnostik transport.** Layanan yang sama melalui HTTP / WS / TCP /
  Unix tanpa menduplikasi handler.
- **Metrik deret waktu native.** Tanpa prom-client; backend penyimpanan
  bawaan.
- **Error bertipe end-to-end.** Error dikirim sebagai kelas, bukan
  kode status.
- **Paket modul opsional.** Instal modul yang dipilih beserta dependensi
  yang dideklarasikannya. Inti Titan sendiri sudah menyertakan logging,
  validasi, dan transport.

## Apa yang berbeda (bukan lebih baik atau lebih buruk, hanya berbeda) {#whats-different-not-better-or-worse-just-different}

- **Validasi menggunakan Zod, bukan class-validator.** Jika basis kode
  Anda sarat dengan DTO berdekorator kelas, penulisan ulangnya
  membutuhkan pekerjaan nyata.
- **Tidak ada semantik `@Get('/path')`.** Pendekatan RPC-first berarti
  berpikir dalam metode layanan, bukan rute URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (tanpa argumen alasan; berlangganan ke `ApplicationEvent.ShutdownStart`
  untuk `{ reason, details }`)** — API yang sedikit berbeda.

## Lihat juga {#see-also}

- [Konsep / Prinsip Desain](../concepts/design-principles.md)
- [Resep / Tumpukan layanan API](../recipes/api-service.md) — padanan
  Titan untuk REST API NestJS kanonik
