---
sidebar_position: 2
id: "uk/titan/migrations/from-nestjs"
slug: "/uk/docs/titan/migrations/from-nestjs"
title: "Перехід із NestJS"
description: "Поконцептуальне зіставлення NestJS та Titan."
locale: "uk"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Перехід із NestJS {#from-nestjs}

NestJS і Titan поділяють підхід на основі декораторів та орієнтований на контейнер — більшість концепцій зіставляються напряму. Справжні відмінності полягають там, де Titan ухвалив інші архітектурні рішення; на цій сторінці їх виокремлено явно, щоб вам не доводилося боротися з фреймворком.

## Короткий огляд {#at-a-glance}

| NestJS                              | Titan                                              | Примітка                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Та сама структура                           |
| `@Injectable()`                     | `@Injectable()`                                    | Те саме                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-контракт, а не HTTP-маршрут         |
| `@Get()` / `@Post()` тощо           | `@Public()`                                        | Експонування незалежно від транспорту          |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Те саме                                 |
| `@Optional()`                       | `@Optional()`                                      | Те саме                                 |
| `@Global()`                         | `@Global()` + `global: true` у DynamicModule      | Доступні обидва варіанти                       |
| `OnModuleInit`                      | `OnInit` (`onInit()` на провайдерах)                 | Трохи інша назва              |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Трохи інша назва          |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | На рівні модуля / застосунку (не провайдерів)   |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | На рівні модуля / застосунку (не провайдерів)   |
| `ModuleRef.get()`                   | `app.resolve(Token)` або `container.resolve(Token)` | Та сама ідея                            |
| `DynamicModule`                     | `DynamicModule`                                    | Та сама структура                           |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Ті самі патерни                        |
| `HttpException` / `RpcException`    | `TitanError` та підкласи                        | Інша ієрархія                  |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (вбудований)                          | Подібний, об’єднання з кількох джерел          |
| `Logger`                            | `LoggerService` (вбудований на базі pino)              | 6 рівнів (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Той самий патерн `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Нативне багаторівневе кешування (L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритми                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Інша декомпозиція       |
| Гарди (`@UseGuards`)               | `@Auth(...)` або middleware через Netron              | Інтерфейс, орієнтований на автентифікацію                |
| Інтерсептори                        | RPC middleware (на виклик) + DI middleware (на резолвінг) | Два окремі шари          |
| Пайпи (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`             | Схеми Zod, а не class-validator     |
| Фільтри (`@UseFilters`)               | Ієрархія класів помилок + middleware                 | Помилки є значеннями, а не подіями        |

## Найбільша відмінність — контролери проти сервісів {#the-biggest-delta--controllers-vs-services}

Найбільша зміна мислення: контролери NestJS прив’язані до HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). У Titan `@Service` **не залежить від
транспорту**. Той самий клас сервісу доступний через HTTP, WebSocket,
TCP та Unix — фреймворк спрямовує виклики до того самого тіла методу
незалежно від протоколу.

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

URL-адреси та зіставлення параметрів більше не є частиною контракту.
Клієнти викликають `users.findById('u_42')` напряму — мережевий формат
є турботою фреймворку.

→ Докладніше про повну семантику контрактів див. у розділі
[Netron / Сервіси](../netron/services.md).

## Хуки життєвого циклу {#lifecycle-hooks}

| Інтерфейс NestJS             | Еквівалент у Titan                                       | Коли спрацьовує                              |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` на `@Injectable` / `@Service`)    | Після конструювання, перед запуском        |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Щойно завершиться `onInit` провайдерів        |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Під час `app.stop()` (у зворотному порядку)      |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Фінальна фаза знищення DI-контейнера       |

Зауважте, що Nexus DI викликає `onInit()` та `onDestroy()` / `dispose()` лише на
провайдерах `@Injectable()` / `@Service()` — розміщуйте `onStart(app)` і `onStop(app)`
у класах `@Module` або реєструйте колбеки `app.onStart()` / `app.onStop()`.
Ані `onStop(app)` модуля, ані `app.onStop(() => ...)` не отримують
`ShutdownReason`; підпишіться на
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

У Titan використовується Zod (реекспортований із `@omnitron-dev/titan/validation`):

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

Схема **і є** типом. Жодного окремого класу DTO; жодної купи
декораторів; `z.infer` надає вам точні типи на етапі компіляції.

→ [Валідація / Контракти](../validation/contracts.md)

## Помилки — фільтри винятків → типізовані помилки {#errors--exception-filters--typed-errors}

NestJS перехоплює помилки через фільтри:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: помилки є значеннями; фреймворк серіалізує їх для передачі мережею,
зберігаючи їхній клас.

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

Жодні класи фільтрів не потрібні. Клас помилки і є мережевим контрактом.

→ [Помилки](../errors/overview.md)

## Області видимості DI {#di-scopes}

| Область видимості NestJS       | Еквівалент у Titan (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (немає аналога)      | `Scope.Scoped`           |

До того ж у Titan є [контекстне впровадження](../di/contextual-injection.md) —
один токен, кілька провайдерів, які обираються залежно від контексту запиту. Це
найближчий аналог request-scoped провайдерів NestJS у Titan, але з ширшими
можливостями (на рівні тенанта, фіча-прапорця чи середовища).

## Гарди / middleware {#guards--middleware}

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
функція `(ctx, next)`, зареєстрована в `MiddlewarePipeline`
HTTP-сервера (`netron.use()` не існує); HTTP-сервер
уже підключає автентифікацію, а ініціалізація застосунку додає решту:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) та
[Netron / Автентифікація](../netron/authentication.md)

## Хелпери модулів {#module-helpers}

У NestJS для тестів є допоміжні засоби на кшталт `Test.createTestingModule()`.
Titan перевизначає провайдер, реєструючи його **останнім** — передайте
масив кортежів `providers` до `Application.create`; ці записи підключаються
після власних провайдерів модулів, тож перемагає остання реєстрація для
певного токена:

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

→ [Тестування / Перевизначення DI](../testing/di-overrides.md)

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Ініціалізація.** Перенесіть точку входу в `Application.create`;
   підключіть застарілі провайдери через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Оберіть некритичний функціональний модуль; перетворіть
   контролер → `@Service`, DTO → Zod, гарди → `@Auth`.
3. **Життєвий цикл.** Перейменуйте `OnModuleInit` → `OnInit` тощо.
4. **Помилки.** Замініть екземпляри `HttpException` на простір імен
   `Errors`.
5. **Конфігурація / логування.** Відмовтеся від `@nestjs/config` та `Logger` —
   вбудовані еквіваленти завантажуються автоматично.
6. **Повторюйте модуль за модулем.** Патерн «удушника» (strangler-fig) — без різкого переходу.

## Що ви отримуєте {#what-you-gain}

- **Незалежний від транспорту RPC.** Той самий сервіс через HTTP / WS / TCP /
  Unix без дублювання обробників.
- **Нативні метрики часових рядів.** Без prom-client; із вбудованими
  бекендами зберігання.
- **Наскрізно типізовані помилки.** Помилки передаються як класи, а не
  коди стану.
- **Опціональні пакетні модулі.** Встановлюйте лише потрібний модуль та його оголошені
  залежності. Ядро Titan уже містить логування, валідацію та транспорти.

## Що інакше (не краще й не гірше, просто по-іншому) {#whats-different-not-better-or-worse-just-different}

- **Валідація — це Zod, а не class-validator.** Якщо ваша кодова база
  насичена DTO із декораторами класів, переписування потребуватиме відчутної роботи.
- **Немає семантики `@Get('/path')`.** Підхід RPC-first означає мислення в категоріях
  методів сервісу, а не URL-маршрутів.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (без аргументу причини; підпишіться на `ApplicationEvent.ShutdownStart` для отримання
  `{ reason, details }`)** — дещо інший API.

## Див. також {#see-also}

- [Концепції / Принципи проєктування](../concepts/design-principles.md)
- [Рецепти / Стек API-сервісу](../recipes/api-service.md) — еквівалент
  у Titan для канонічного REST API на NestJS
