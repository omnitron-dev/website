---
sidebar_position: 2
id: "uk/titan/migrations/from-nestjs"
slug: "/uk/docs/titan/migrations/from-nestjs"
title: "Перехід із NestJS"
description: "Поконцептуальне зіставлення між NestJS і Titan."
locale: "uk"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Перехід із NestJS {#from-nestjs}

NestJS і Titan поділяють підхід, керований декораторами та побудований навколо
контейнера, — більшість концепцій зіставляються напряму. Реальні відмінності
полягають там, де Titan ухвалив інші архітектурні рішення; ця сторінка явно
виділяє їх, щоб ви не боролися з фреймворком.

## Короткий огляд {#at-a-glance}

| NestJS                              | Titan                                              | Примітка                             |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Така сама форма                      |
| `@Injectable()`                     | `@Injectable()`                                    | Те саме                              |
| `@Controller()`                     | `@Service({ name, version })`                      | Контракт RPC, а не HTTP-маршрут      |
| `@Get()` / `@Post()` тощо           | `@Public()`                                        | Експонування, незалежне від транспорту |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Те саме                              |
| `@Optional()`                       | `@Optional()`                                      | Те саме                              |
| `@Global()`                         | `@Global()` + `global: true` у DynamicModule       | Доступні обидва варіанти             |
| `OnModuleInit`                      | `OnInit` (`onInit()` у провайдерах)                | Трохи інша назва                     |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` у провайдерах) | Трохи інша назва                |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | На рівні модуля / застосунку (не провайдерів) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | На рівні модуля / застосунку (не провайдерів) |
| `ModuleRef.get()`                   | `app.resolve(Token)` або `container.resolve(Token)` | Та сама ідея                        |
| `DynamicModule`                     | `DynamicModule`                                    | Така сама форма                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Ті самі патерни                      |
| `HttpException` / `RpcException`    | `TitanError` і підкласи                            | Інша ієрархія                        |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (вбудований)                        | Подібний, злиття з кількох джерел    |
| `Logger`                            | `LoggerService` (вбудований на основі pino)        | 6 рівнів (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Той самий патерн `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Нативне багаторівневе кешування (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритми                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Інша декомпозиція              |
| Гарди (`@UseGuards`)                | `@Auth(...)` або проміжне ПЗ через Netron          | Поверхня, специфічна для автентифікації |
| Інтерсептори                        | Проміжне ПЗ RPC (на кожен виклик) + проміжне ПЗ DI (на кожне розв'язання) | Два окремі шари |
| Пайпи (`@UsePipes`)                 | `@Contract(...)` на рівні класу (автоматична валідація вхідних даних RPC) / `@Validate` із `ValidationMiddleware` | Схеми Zod замість class-validator |
| Фільтри (`@UseFilters`)             | Ієрархія класів помилок + проміжне ПЗ              | Помилки є значеннями, а не подіями   |

## Найбільша відмінність — контролери проти сервісів {#the-biggest-delta--controllers-vs-services}

Найбільша зміна мислення: контролери NestJS прив'язані до HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Натомість `@Service` у Titan є **незалежним
від транспорту**. Той самий клас сервісу доступний через HTTP, WebSocket,
TCP та Unix — фреймворк спрямовує виклики до того самого тіла методу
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
Клієнти викликають `users.findById('u_42')` безпосередньо — мережевий
формат передавання даних є турботою фреймворку.

→ Повну семантику контрактів дивіться в розділі [Netron / Сервіси](../netron/services.md).

## Хуки життєвого циклу {#lifecycle-hooks}

| Інтерфейс NestJS             | Еквівалент у Titan                                     | Коли спрацьовує                         |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` на `@Injectable` / `@Service`)    | Після створення екземпляра, перед запуском |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Щойно завершиться `onInit` провайдерів  |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Під час `app.stop()` (у зворотному порядку) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Фінальна фаза очищення DI-контейнера  |

Зверніть увагу, що Nexus DI викликає `onInit()` і `onDestroy()` / `dispose()`
лише для провайдерів `@Injectable()` / `@Service()` — розміщуйте `onStart(app)`
та `onStop(app)` у класах `@Module` або реєструйте колбеки `app.onStart()` /
`app.onStop()`. Ані модульний `onStop(app)`, ані `app.onStop(() => ...)` не
отримують `ShutdownReason`; підписуйтеся на
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, коли вам
потрібна причина завершення роботи.

→ [Застосунок / Життєвий цикл](../application/lifecycle.md)

## Валідація — class-validator → Zod {#validation--class-validator--zod}

У NestJS зазвичай використовується `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan використовує Zod (реекспортований із `@omnitron-dev/titan/validation`):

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

Схема **і є** типом. Без окремого DTO-класу; без нагромадження
декораторів; `z.infer` дає вам точні типи часу компіляції.

→ [Валідація / Контракти](../validation/contracts.md)

## Помилки — фільтри винятків → типізовані помилки {#errors--exception-filters--typed-errors}

NestJS перехоплює помилки через фільтри:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: помилки є значеннями; фреймворк серіалізує їх по мережі,
зберігаючи їхній клас незмінним.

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

Крім того, у Titan є [контекстна ін'єкція](../di/contextual-injection.md) —
один токен, кілька провайдерів, що обираються відповідно до контексту запиту.
Це найближче, що є в Titan до провайдерів із областю видимості запиту в NestJS,
але з ширшими можливостями (на рівні тенанта, прапорця функціональності чи середовища).

## Гарди / проміжне ПЗ {#guards--middleware}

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

Або зареєструйте проміжне ПЗ RPC глобально. Проміжне ПЗ — це звичайна
функція `(ctx, next)`, зареєстрована у `MiddlewarePipeline` HTTP-сервера
(методу `netron.use()` не існує); HTTP-сервер уже підключає автентифікацію —
початкове налаштування застосунку додає решту:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Проміжне ПЗ](../netron/middleware.md) та
[Netron / Автентифікація](../netron/authentication.md)

## Допоміжні засоби модулів {#module-helpers}

NestJS має допоміжні засоби на кшталт `Test.createTestingModule()` для тестів.
У Titan перевизначайте провайдер, уже зареєстрований модулем, за допомогою
`app.register(token, def, { override: true })` перед викликом `app.start()`,
тестового модуля або `createTestModule` із `@omnitron-dev/testing/titan` (зверніть
увагу, що `Application.create({ providers })` додає кореневі провайдери без
`{ override: true }` і викидає `DuplicateRegistrationError` для токенів, які вже
зареєстровані через `modules`):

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
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Тестування / Перевизначення DI](../testing/di-overrides.md)

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Початкове завантаження.** Перенесіть точку входу в `Application.create`;
   підключіть успадковані провайдери через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Оберіть некритичний функціональний модуль; перетворіть
   контролер → `@Service`, DTO → Zod, гарди → `@Auth`.
3. **Життєвий цикл.** Перейменуйте `OnModuleInit` → `OnInit` тощо.
4. **Помилки.** Замініть екземпляри `HttpException` на простір імен `Errors`.
5. **Конфігурація / логування.** Відмовтеся від `@nestjs/config` та `Logger` —
   вбудовані еквіваленти завантажуються автоматично.
6. **Повторюйте модуль за модулем.** Патерн «душителя» (strangler-fig) — без різкого переходу за один раз.

## Що ви отримуєте {#what-you-gain}

- **Незалежний від транспорту RPC.** Той самий сервіс через HTTP / WS / TCP /
  Unix без дублювання обробників.
- **Нативні метрики часових рядів.** Без prom-client; вбудовані сховища
  даних.
- **Наскрізно типізовані помилки.** Помилки передаються як класи, а не
  коди стану.
- **Опційні модульні пакети.** Встановлюйте лише обраний модуль і його задекларовані
  залежності. Ядро Titan уже містить логування, валідацію та транспорти.

## Що інакше (не краще й не гірше, просто інакше) {#whats-different-not-better-or-worse-just-different}

- **Валідація використовує Zod, а не class-validator.** Якщо ваша кодова база
  насичена DTO-класами з декораторами, переписування потребуватиме реальних зусиль.
- **Немає семантики `@Get('/path')`.** Підхід RPC-first означає мислення
  методами сервісів, а не URL-маршрутами.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (без аргументу причини; підписуйтеся на `ApplicationEvent.ShutdownStart`, щоб отримати
  `{ reason, details }`)** — трохи інший API.

## Дивіться також {#see-also}

- [Концепції / Принципи проєктування](../concepts/design-principles.md)
- [Рецепти / Стек API-сервісу](../recipes/api-service.md) — еквівалент
  у Titan канонічного REST API на NestJS
