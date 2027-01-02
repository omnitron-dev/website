---
sidebar_position: 2
id: "uk/titan/migrations/from-nestjs"
slug: "/uk/docs/titan/migrations/from-nestjs"
title: "З NestJS"
description: "Поелементне зіставлення концепцій NestJS і Titan."
locale: "uk"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# З NestJS {#from-nestjs}

NestJS і Titan поділяють підхід, побудований на декораторах і контейнері — більшість концепцій зіставляються напряму. Справжні відмінності виникають там, де Titan ухвалив інші рішення; ця сторінка явно окреслює їх, щоб вам не доводилося боротися з фреймворком.

## Короткий огляд {#at-a-glance}

| NestJS                              | Titan                                              | Примітка                                 |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Така сама форма                          |
| `@Injectable()`                     | `@Injectable()`                                    | Те саме                                  |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-контракт, а не HTTP-маршрут          |
| `@Get()` / `@Post()` тощо           | `@Public()`                                        | Незалежне від транспорту відкриття доступу |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Те саме                                  |
| `@Optional()`                       | `@Optional()`                                      | Те саме                                  |
| `@Global()`                         | `@Global()` + `global: true` у DynamicModule       | Доступні обидва варіанти                 |
| `OnModuleInit`                      | `OnInit` (`onInit()` на провайдерах)               | Трохи інша назва                         |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Трохи інша назва                   |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Рівень модуля / застосунку (не провайдерів) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Рівень модуля / застосунку (не провайдерів) |
| `ModuleRef.get()`                   | `app.resolve(Token)` або `container.resolve(Token)` | Та сама ідея                            |
| `DynamicModule`                     | `DynamicModule`                                    | Така сама форма                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Ті самі патерни                          |
| `HttpException` / `RpcException`    | `TitanError` та підкласи                           | Інша ієрархія                            |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (вбудований)                        | Подібний, об'єднання з кількох джерел    |
| `Logger`                            | `LoggerService` (вбудований на базі pino)          | 6 рівнів (`trace`..`fatal` + `silent`)   |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Той самий патерн `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Нативне багаторівневе кешування (L1/L2)  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритми                            |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Інша декомпозиція                  |
| Guards (`@UseGuards`)               | `@Auth(...)` або middleware через Netron           | Поверхня, орієнтована на автентифікацію  |
| Interceptors                        | RPC middleware (на кожен виклик) + DI middleware (на кожне розв'язання) | Два окремі шари |
| Pipes (`@UsePipes`)                 | `@Contract(...)` на рівні класу (автоматична валідація вхідних даних RPC) / `@Validate` із `ValidationMiddleware` | Схеми Zod, а не class-validator |
| Filters (`@UseFilters`)             | Ієрархія класів помилок + middleware               | Помилки є значеннями, а не подіями       |

## Найбільша відмінність — контролери проти сервісів {#the-biggest-delta--controllers-vs-services}

Найбільший ментальний зсув: контролери в NestJS прив'язані до HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Декоратор `@Service` у Titan є **незалежним від
транспорту**. Той самий клас сервісу доступний через HTTP, WebSocket,
TCP та Unix — фреймворк маршрутизує виклики до того самого тіла методу
незалежно від транспорту.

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

URL-адреси та зіставлення параметрів більше не є частиною контракту.
Клієнти викликають `users.findById('u_42')` напряму — про формат передачі
даних дбає фреймворк.

→ Повну семантику контрактів дивіться в розділі [Netron / Сервіси](../netron/services.md).

## Хуки життєвого циклу {#lifecycle-hooks}

| Інтерфейс NestJS             | Еквівалент у Titan                                     | Коли спрацьовує                         |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` на `@Injectable` / `@Service`)    | Після конструювання, перед запуском     |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Щойно завершиться `onInit` провайдерів |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Під час `app.stop()` (спочатку `app.onStop()`, потім `onDestroy()` провайдерів, а потім `onStop()` модулів у зворотному порядку) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Під час `app.stop()` після `app.onStop()` і **перед** `onStop(app)` модуля |

Зверніть увагу, що Nexus DI викликає `onInit()` та `onDestroy()` / `dispose()` лише на
провайдерах `@Injectable()` / `@Service()` — розміщуйте `onStart(app)` та `onStop(app)`
у класах `@Module` або реєструйте колбеки `app.onStart()` / `app.onStop()`.
Ані `onStop(app)` модуля, ані `app.onStop(() => ...)` не отримують
`ShutdownReason`; підписуйтеся на
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, коли вам
потрібна причина завершення роботи.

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

Titan використовує Zod (повторно експортований із `@omnitron-dev/titan/validation`):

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

Схема **і є** типом. Без окремого класу DTO, без нагромадження
декораторів — `z.infer` дає вам точні типи на етапі компіляції.

→ [Валідація / Контракти](../validation/contracts.md)

## Помилки — фільтри винятків → типізовані помилки {#errors--exception-filters--typed-errors}

NestJS перехоплює помилки через фільтри:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: помилки — це типізовані значення `TitanError`; фреймворк серіалізує їх
для передачі мережею, зберігаючи `code`, `httpStatus` і `details`.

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

Класи фільтрів не потрібні. Клас помилки і є контрактом передачі.

→ [Помилки](../errors/overview.md)

## Області видимості DI {#di-scopes}

| Область видимості NestJS | Еквівалент у Titan (Nexus) |
| ------------------------ | -------------------------- |
| `Scope.DEFAULT`          | `Scope.Singleton`          |
| `Scope.REQUEST`          | `Scope.Request`            |
| `Scope.TRANSIENT`        | `Scope.Transient`          |
| (немає аналога)          | `Scope.Scoped`             |

Крім того, Titan пропонує [контекстне впровадження](../di/contextual-injection.md) —
один токен, кілька провайдерів, які обираються залежно від контексту запиту. Це
найближчий аналог request-scoped провайдерів NestJS у Titan, але з ширшими
можливостями (на орендаря, на прапорець функцій, на середовище).

## Вартові (Guards) / middleware {#guards--middleware}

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

Або зареєструйте RPC middleware глобально. Middleware — це звичайна
функція `(ctx, next)`, зареєстрована в `MiddlewarePipeline` HTTP-сервера
(`netron.use()` не існує); HTTP-сервер уже підключає автентифікацію —
ініціалізація застосунку додає решту:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) та
[Netron / Автентифікація](../netron/authentication.md)

## Допоміжні засоби модулів {#module-helpers}

У NestJS є такі допоміжні засоби для тестування, як `Test.createTestingModule()`.
У Titan ви можете перевизначити провайдер, уже зареєстрований модулем, за допомогою
`app.register(token, def, { override: true })` перед `app.start()`, тестового
модуля або `createTestModule` з `@omnitron-dev/testing/titan` (зверніть увагу, що
`Application.create({ providers })` додає кореневі провайдери без
`{ override: true }` і викидає `DuplicateRegistrationError` для токенів, уже
зареєстрованих у `modules`):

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

→ [Тестування / Перевизначення DI](../testing/di-overrides.md)

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Ініціалізація (Bootstrap).** Перенесіть точку входу в `Application.create`;
   підключіть застарілі провайдери через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Оберіть некритичний функціональний модуль; перетворіть
   контролер → `@Service`, DTO → Zod, guards → `@Auth`.
3. **Життєвий цикл.** Перейменуйте `OnModuleInit` → `OnInit` тощо.
4. **Помилки.** Замініть екземпляри `HttpException` на простір імен
   `Errors`.
5. **Конфігурація / логування.** Відмовтеся від `@nestjs/config` та `Logger` —
   вбудовані еквіваленти завантажуються автоматично.
6. **Повторюйте модуль за модулем.** Патерн «душитель» (Strangler-fig) — без різких зламів.

## Що ви отримуєте {#what-you-gain}

- **Незалежний від транспорту RPC.** Один сервіс через HTTP / WS / TCP /
  Unix без дублювання обробників.
- **Нативні метрики часових рядів.** Без prom-client; вбудовані бекенди
  зберігання.
- **Наскрізно типізовані помилки.** Помилки передаються як типізовані екземпляри
  `TitanError` зі збереженням `code`, `httpStatus` та `details`, а не як сирі
  коди стану.
- **Необов'язкові модульні пакети.** Встановлюйте лише обраний модуль і його задекларовані
  залежності. Ядро Titan уже містить логування, валідацію та транспорти.

## Що відрізняється (не краще й не гірше, просто інакше) {#whats-different-not-better-or-worse-just-different}

- **Валідація працює через Zod, а не class-validator.** Якщо ваша кодова база
  значною мірою побудована на DTO з декораторами класів, переписування потребуватиме відчутної роботи.
- **Немає семантики `@Get('/path')`.** Підхід RPC-first означає мислення в
  категоріях методів сервісів, а не URL-маршрутів.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (без аргументу причини; для отримання `{ reason, details }` підписуйтеся на
  `ApplicationEvent.ShutdownStart`)** — трохи інший API.

## Дивіться також {#see-also}

- [Концепції / Принципи проєктування](../concepts/design-principles.md)
- [Рецепти / Стек API-сервісу](../recipes/api-service.md) — еквівалент
  канонічного NestJS REST API у Titan
