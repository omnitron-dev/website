---
sidebar_position: 2
id: "uk/titan/migrations/from-nestjs"
slug: "/uk/docs/titan/migrations/from-nestjs"
title: "Перехід із NestJS"
description: "Порівняльне зіставлення концепцій NestJS і Titan."
locale: "uk"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Перехід із NestJS {#from-nestjs}

NestJS і Titan поділяють підхід на основі декораторів і контейнера залежностей — більшість концепцій зіставляються напряму. Справжні відмінності виникають там, де Titan ухвалив інші архітектурні рішення; на цій сторінці їх виокремлено явно, щоб ви не боролися з фреймворком.

## Короткий огляд {#at-a-glance}

| NestJS                              | Titan                                              | Примітка                                 |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Така сама структура                      |
| `@Injectable()`                     | `@Injectable()`                                    | Так само                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-контракт, а не HTTP-маршрут          |
| `@Get()` / `@Post()` тощо           | `@Public()`                                        | Доступність, незалежна від транспорту    |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Так само                                 |
| `@Optional()`                       | `@Optional()`                                      | Так само                                 |
| `@Global()`                         | `@Global()` + `global: true` у DynamicModule       | Доступні обидва варіанти                 |
| `OnModuleInit`                      | `OnInit`                                           | Трохи інша назва                         |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Трохи інша назва                         |
| `OnApplicationBootstrap`            | `OnStart`                                          | Трохи інша назва                         |
| `OnApplicationShutdown`             | `OnStop`                                           | Плюс `OnDestroy` для фіналізації         |
| `ModuleRef.get()`                   | `app.resolve(Token)` або `container.resolve(Token)` | Та сама ідея                            |
| `DynamicModule`                     | `DynamicModule`                                    | Така сама структура                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Ті самі патерни                          |
| `HttpException` / `RpcException`    | `TitanError` і підкласи                            | Інша ієрархія                            |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (вбудований)                        | Подібний, об'єднання з кількох джерел    |
| `Logger`                            | `LoggerService` (вбудований на основі pino)        | 4 рівні                                  |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Той самий патерн `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Нативний багаторівневий кеш (L1/L2)      |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритми                            |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Інша декомпозиція                  |
| Guards (`@UseGuards`)               | `@Auth(...)` або middleware через Netron           | Поверхня, орієнтована на автентифікацію  |
| Interceptors                        | RPC-middleware (на кожен виклик) + DI-middleware (на кожне розв'язання) | Два окремі рівні |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Схеми Zod замість class-validator        |
| Фільтри (`@UseFilters`)             | Ієрархія класів помилок + middleware               | Помилки є значеннями, а не подіями       |

## Найбільша відмінність — контролери проти сервісів {#the-biggest-delta--controllers-vs-services}

Найбільший зсув у мисленні: контролери в NestJS прив'язані до HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Декоратор `@Service` у Titan є **незалежним від транспорту**. Один і той самий клас сервісу доступний через HTTP, WebSocket, TCP і Unix — фреймворк спрямовує виклики до того самого тіла методу незалежно від транспорту.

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

URL-адреси та зіставлення параметрів більше не є частиною контракту. Клієнти викликають `users.findById('u_42')` безпосередньо — мережевим форматом опікується фреймворк.

→ Повну семантику контрактів дивіться в розділі [Netron / Сервіси](../netron/services.md).

## Хуки життєвого циклу {#lifecycle-hooks}

| Інтерфейс NestJS             | Інтерфейс Titan         | Коли спрацьовує                         |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Після конструювання, до запуску         |
| `OnApplicationBootstrap`     | `OnStart`               | Після завершення всіх `onInit`          |
| `OnApplicationShutdown(sig)` | `OnStop`                | Під час `app.stop()` (у зворотному порядку залежностей) |
| `OnModuleDestroy`            | `OnDestroy`             | Фінальна фаза очищення                  |

Зіставте наявні хуки відповідним чином. Аргумент `signal` в `OnApplicationShutdown` перетворюється на `ShutdownReason` — але метод інтерфейсу `OnStop` не приймає аргументів. Якщо вам потрібна причина зупинки, зареєструйте обробник завершення роботи через `app.onStop((reason, details) => …)`, який її отримує.

→ [Застосунок / Життєвий цикл](../application/lifecycle.md)

## Валідація — class-validator → Zod {#validation--class-validator--zod}

У NestJS зазвичай використовують `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan використовує Zod (повторно експортується з `@omnitron-dev/titan/validation`):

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

Схема **і є** типом. Жодних окремих DTO-класів, жодного нагромадження декораторів; `z.infer` дає вам точні типи на етапі компіляції.

→ [Валідація / Контракти](../validation/contracts.md)

## Помилки — фільтри винятків → типізовані помилки {#errors--exception-filters--typed-errors}

NestJS перехоплює помилки через фільтри:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

У Titan помилки є значеннями; фреймворк серіалізує їх по мережі зі збереженням їхнього класу.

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

Класи фільтрів не потрібні. Клас помилки сам є мережевим контрактом.

→ [Помилки](../errors/overview.md)

## Області видимості DI {#di-scopes}

| Область видимості NestJS | Еквівалент у Titan (Nexus) |
| ------------------------ | -------------------------- |
| `Scope.DEFAULT`          | `Scope.Singleton`          |
| `Scope.REQUEST`          | `Scope.Request`            |
| `Scope.TRANSIENT`        | `Scope.Transient`          |
| (немає аналога)          | `Scope.Scoped`             |

Крім того, Titan має [контекстне впровадження залежностей](../di/contextual-injection.md) — один токен, кілька провайдерів, що обираються залежно від контексту запиту. Це найближчий аналог у Titan до request-scoped провайдерів у NestJS, але він охоплює ширший спектр сценаріїв (на рівні тенанта, фіча-прапорця чи середовища).

## Guards / middleware {#guards--middleware}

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

Або зареєструйте RPC-middleware глобально. Middleware — це звичайна функція `(ctx, next)`, зареєстрована у `MiddlewarePipeline` HTTP-сервера (`netron.use()` не існує); HTTP-сервер уже підключає автентифікацію — початкове завантаження застосунку додає решту:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) і [Netron / Автентифікація](../netron/authentication.md)

## Допоміжні утиліти для модулів {#module-helpers}

У NestJS для тестів є помічники на кшталт `Test.createTestingModule()`. У Titan провайдер перевизначається шляхом його реєстрації **останнім** — передайте масив кортежів `providers` у `Application.create`; записи підключаються після власних провайдерів модулів, тож перемагає остання реєстрація для токена:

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

→ [Тестування / Перевизначення DI](../testing/di-overrides.md)

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Початкове завантаження.** Перенесіть точку входу в `Application.create`; перекрийте застарілі провайдери через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Оберіть некритичний функціональний модуль; перетворіть контролер → `@Service`, DTO → Zod, guards → `@Auth`.
3. **Життєвий цикл.** Перейменуйте `OnModuleInit` → `OnInit` тощо.
4. **Помилки.** Замініть екземпляри `HttpException` на простір імен `Errors`.
5. **Конфігурація / логування.** Відмовтеся від `@nestjs/config` та `Logger` — вбудовані еквіваленти завантажуються автоматично.
6. **Повторюйте модуль за модулем.** Патерн «фікус-душитель» (strangler-fig) — без одномоментного переписування всього проєкту.

## Що ви отримуєте {#what-you-gain}

- **Незалежний від транспорту RPC.** Один і той самий сервіс працює поверх HTTP / WS / TCP / Unix без дублювання обробників.
- **Нативні метрики часових рядів.** Без prom-client; вбудовані бекенди сховища.
- **Наскрізна типізація помилок.** Помилки передаються як класи, а не як коди статусу.
- **Опційні пакети модулів.** Встановлюйте лише вибраний модуль та його оголошені залежності. Ядро Titan уже містить логування, валідацію і транспорти.

## Що влаштовано інакше (не краще й не гірше, просто по-іншому) {#whats-different-not-better-or-worse-just-different}

- **Валідація використовує Zod, а не class-validator.** Якщо ваша кодова база значною мірою спирається на DTO з декораторами класів, переписування потребуватиме відчутної роботи.
- **Немає семантики `@Get('/path')`.** Підхід RPC-first означає мислення в категоріях методів сервісу, а не URL-маршрутів.
- **`OnApplicationShutdown(signal)` → `OnStop` (без аргументів); `ShutdownReason` передається обробникам, зареєстрованим через `app.onStop((reason, details) => …)`** — трохи інший API.

## Дивіться також {#see-also}

- [Концепції / Принципи проєктування](../concepts/design-principles.md)
- [Рецепти / Стек API-сервісу](../recipes/api-service.md) — еквівалент канонічного REST API NestJS у Titan
