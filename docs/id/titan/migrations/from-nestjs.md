---
sidebar_position: 2
id: "id/titan/migrations/from-nestjs"
slug: "/id/docs/titan/migrations/from-nestjs"
title: "Dari NestJS"
description: "Pemetaan konsep demi konsep dari NestJS ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# Dari NestJS {#from-nestjs}

NestJS dan Titan berbagi pendekatan berbasis dekorator yang berpusat
pada container — sebagian besar konsep dapat dipetakan secara langsung.
Perbedaan yang sebenarnya terletak pada keputusan desain yang diambil
Titan secara berbeda; halaman ini menjelaskannya secara eksplisit agar
Anda tidak bekerja melawan kerangka kerja.

## Sekilas {#at-a-glance}

| NestJS | Titan | Catatan |
| --- | --- | --- |
| `@Module()` | `@Module()` | Bentuk sama |
| `@Injectable()` | `@Injectable()` | Sama |
| `@Controller()` | `@Service({ name, version })` | Kontrak RPC, bukan rute HTTP |
| `@Get()` / `@Post()` dsb. | `@Public()` | Eksposur yang agnostik terhadap transport |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | Sama |
| `@Optional()` | `@Optional()` | Sama |
| `@Global()` | `@Global()` + `global: true` pada `DynamicModule` | Keduanya tersedia |
| `OnModuleInit` | `OnInit` (`onInit()` pada provider) | Nama sedikit berbeda |
| `OnModuleDestroy` | `OnDestroy` (`onDestroy()` / `dispose()` pada provider) | Nama sedikit berbeda |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | Tingkat modul / aplikasi (bukan provider) |
| `OnApplicationShutdown` | `@Module` `onStop(app)` / `app.onStop()` | Tingkat modul / aplikasi (bukan provider) |
| `ModuleRef.get()` | `app.resolve(Token)` atau `container.resolve(Token)` | Konsep sama |
| `DynamicModule` | `DynamicModule` | Bentuk sama |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | Pola sama |
| `HttpException` / `RpcException` | `TitanError` dan subkelasnya | Hierarki berbeda |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule` (bawaan) | Serupa, penggabungan multi-sumber |
| `Logger` | `LoggerService` (bawaan berbasis pino) | 6 level (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`) | Pola `@Cron` / `@Interval` yang sama |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`) | Multi-tier bawaan (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`) | Tiga algoritma |
| `BullModule` / `BullMQModule` | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Dekomposisi berbeda |
| Guards (`@UseGuards`) | `@Auth(...)` atau middleware melalui Netron | Permukaan khusus autentikasi |
| Interceptors | Middleware RPC (per panggilan) + middleware DI (per resolusi) | Dua lapisan berbeda |
| Pipes (`@UsePipes`) | `@Contract(...)` tingkat kelas (validasi input RPC otomatis) / `@Validate` dengan `ValidationMiddleware` | Skema Zod, bukan class-validator |
| Filters (`@UseFilters`) | Hierarki kelas error + middleware | Error berupa nilai, bukan event |

## Perbedaan terbesar — controller vs service {#the-biggest-delta--controllers-vs-services}

Pergeseran pola pikir terbesar: controller NestJS menyadari HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). `@Service` pada Titan bersifat **agnostik
terhadap transport**. Kelas service yang sama dapat diakses melalui HTTP,
WebSocket, TCP, dan Unix — kerangka kerja tetap melakukan dispatch ke
isi metode yang sama.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL dan pemetaan parameter tidak lagi menjadi bagian dari kontrak.
Klien memanggil `users.findById('u_42')` secara langsung — format wire
menjadi urusan kerangka kerja.

→ Lihat [Netron / Layanan](../netron/services.md) untuk semantik
kontrak selengkapnya.

## Hook siklus hidup {#lifecycle-hooks}

| Antarmuka NestJS | Padanan Titan | Dipicu saat |
| --- | --- | --- |
| `OnModuleInit` | `OnInit` (`onInit()` pada `@Injectable` / `@Service`) | Setelah konstruksi, sebelum start |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | Setelah `onInit` provider selesai |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()` | Saat `app.stop()` (`app.onStop()` terlebih dahulu, lalu `onDestroy()` provider, lalu `onStop()` modul dalam urutan terbalik) |
| `OnModuleDestroy` | `OnDestroy` (`onDestroy()` / `dispose()` pada provider) | Saat `app.stop()` setelah `app.onStop()` dan **sebelum** `onStop(app)` modul |

Perhatikan bahwa Nexus DI hanya memanggil `onInit()` dan `onDestroy()` / `dispose()` pada
provider `@Injectable()` / `@Service()` — letakkan `onStart(app)` dan `onStop(app)`
pada kelas `@Module` atau daftarkan callback `app.onStart()` / `app.onStop()`.
Baik `onStop(app)` modul maupun `app.onStop(() => ...)` tidak menerima
`ShutdownReason`; berlanggananlah ke
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` saat Anda
memerlukan alasan shutdown.

→ [Application / Siklus Hidup](../application/lifecycle.md)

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

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

Skema tersebut **adalah** tipenya. Tidak ada kelas DTO terpisah; tidak ada
tumpukan dekorator; `z.infer` memberi Anda tipe waktu kompilasi yang tepat.

→ [Validation / Kontrak](../validation/contracts.md)

## Error — exception filter → error bertipe {#errors--exception-filters--typed-errors}

NestJS menangkap error melalui filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: error adalah nilai `TitanError` bertipe; kerangka kerja menserialisasikannya
melalui wire dengan `code`, `httpStatus`, dan `details` yang tetap utuh.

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

Tidak perlu kelas filter. Kelas error adalah kontrak wire-nya.

→ [Error](../errors/overview.md)

## Cakupan DI {#di-scopes}

| Scope NestJS | Padanan Titan (Nexus) |
| --- | --- |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| (tanpa padanan) | `Scope.Scoped` |

Ditambah [injeksi kontekstual](../di/contextual-injection.md) milik Titan —
satu token, banyak provider, dipilih per konteks permintaan. Ini adalah
fitur Titan yang paling mendekati provider berlingkup permintaan (request-scoped) di NestJS, namun
mencakup lebih banyak hal (per tenant, per feature-flag, per lingkungan).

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
bootstrap aplikasi menambahkan sisanya:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) dan
[Netron / Autentikasi](../netron/authentication.md)

## Helper modul {#module-helpers}

NestJS memiliki helper seperti `Test.createTestingModule()` untuk pengujian.
Di Titan, timpa provider yang sudah didaftarkan oleh modul menggunakan
`app.register(token, def, { override: true })` sebelum `app.start()`, sebuah modul
pengujian, atau `createTestModule` dari `@omnitron-dev/testing/titan` (perhatikan bahwa
`Application.create({ providers })` menambahkan provider root tanpa
`{ override: true }` dan melempar `DuplicateRegistrationError` pada token yang sudah
didaftarkan oleh `modules`):

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Testing / Override DI](../testing/di-overrides.md)

## Urutan migrasi — yang direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Pindahkan titik masuk ke `Application.create`;
   jembatani provider lama melalui `providers: [[TOKEN, { useValue: ... }]]`.
2. **Satu modul.** Pilih modul fitur berisiko rendah; ubah
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Siklus hidup.** Ubah nama `OnModuleInit` → `OnInit`, dsb.
4. **Error.** Ganti instance `HttpException` dengan namespace `Errors`.
5. **Konfigurasi / logging.** Hapus `@nestjs/config` dan `Logger` —
   padanan bawaannya dimuat secara otomatis.
6. **Ulangi modul demi modul.** Pola strangler-fig — tanpa perombakan sekaligus.

## Keuntungan yang Anda peroleh {#what-you-gain}

- **RPC yang agnostik terhadap transport.** Service yang sama melalui HTTP / WS / TCP /
  Unix tanpa menduplikasi handler.
- **Metrik deret waktu bawaan.** Tanpa prom-client; backend penyimpanan
  bawaan.
- **Error bertipe end-to-end.** Error dikirim sebagai instance `TitanError`
  bertipe dengan `code`, `httpStatus`, dan `details` yang utuh, bukan sekadar
  kode status mentah.
- **Paket modul opsional.** Pasang modul yang dipilih beserta dependensi
  yang dideklarasikannya. Inti Titan sendiri sudah mencakup logging, validasi, dan transport.

## Apa yang berbeda (bukan lebih baik atau lebih buruk, hanya berbeda) {#whats-different-not-better-or-worse-just-different}

- **Validasi menggunakan Zod, bukan class-validator.** Jika basis kode Anda
  banyak menggunakan DTO berdekorator kelas, penulisan ulangnya membutuhkan upaya nyata.
- **Tidak ada semantik `@Get('/path')`.** RPC-first berarti berpikir dalam
  metode service, bukan rute URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (tanpa argumen reason; berlanggananlah ke `ApplicationEvent.ShutdownStart` untuk
  `{ reason, details }`)** — API yang sedikit berbeda.

## Lihat juga {#see-also}

- [Konsep / Prinsip Desain](../concepts/design-principles.md)
- [Resep / Tumpukan layanan API](../recipes/api-service.md) — padanan
  Titan untuk REST API NestJS kanonik
