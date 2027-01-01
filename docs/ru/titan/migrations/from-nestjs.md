---
sidebar_position: 2
id: "ru/titan/migrations/from-nestjs"
slug: "/ru/docs/titan/migrations/from-nestjs"
title: "Переход с NestJS"
description: "Поконцептуальное сопоставление NestJS и Titan."
locale: "ru"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Переход с NestJS {#from-nestjs}

NestJS и Titan разделяют подход, основанный на декораторах и контейнере зависимостей, — большинство концепций сопоставляются напрямую. Реальные различия возникают там, где в Titan приняты иные архитектурные решения; на этой странице они описаны явно, чтобы вам не приходилось бороться с фреймворком.

## Краткий обзор {#at-a-glance}

| NestJS                              | Titan                                              | Примечание                           |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Та же структура                      |
| `@Injectable()`                     | `@Injectable()`                                    | То же самое                          |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-контракт, а не HTTP-маршрут      |
| `@Get()` / `@Post()` и т. д.        | `@Public()`                                        | Независимая от транспорта публикация |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | То же самое                          |
| `@Optional()`                       | `@Optional()`                                      | То же самое                          |
| `@Global()`                         | `@Global()` + `global: true` в DynamicModule       | Доступны оба варианта                |
| `OnModuleInit`                      | `OnInit` (`onInit()` на провайдерах)               | Немного другое имя                   |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Немного другое имя             |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Уровень модуля / приложения (не провайдеры) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Уровень модуля / приложения (не провайдеры) |
| `ModuleRef.get()`                   | `app.resolve(Token)` или `container.resolve(Token)` | Та же идея                          |
| `DynamicModule`                     | `DynamicModule`                                    | Та же структура                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Те же паттерны                       |
| `HttpException` / `RpcException`    | `TitanError` и подклассы                           | Другая иерархия                      |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (встроенный)                        | Похожий подход, объединение из нескольких источников |
| `Logger`                            | `LoggerService` (встроенный, на базе pino)         | 6 уровней (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Тот же паттерн `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Встроенное многоуровневое кэширование (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритма                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Другая декомпозиция            |
| Гарды (`@UseGuards`)                | `@Auth(...)` или middleware через Netron           | Поверхность API для аутентификации   |
| Интерцепторы                        | RPC middleware (на каждый вызов) + DI middleware (на каждое разрешение) | Два отдельных уровня |
| Пайпы (`@UsePipes`)                 | `@Contract(...)` на уровне класса (автоматическая валидация входных данных RPC) / `@Validate` с `ValidationMiddleware` | Схемы Zod, а не class-validator |
| Фильтры (`@UseFilters`)             | Иерархия классов ошибок + middleware               | Ошибки — это значения, а не события  |

## Главное отличие — контроллеры против сервисов {#the-biggest-delta--controllers-vs-services}

Самый большой сдвиг в мышлении: контроллеры в NestJS привязаны к HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Декоратор `@Service` в Titan **не зависит от
транспорта**. Один и тот же класс сервиса доступен по HTTP, WebSocket,
TCP и Unix — фреймворк направляет вызов в одно и то же тело метода
независимо от протокола.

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

URL-адреса и сопоставление параметров больше не являются частью контракта.
Клиенты вызывают `users.findById('u_42')` напрямую — формат передачи по сети
берёт на себя фреймворк.

→ Подробнее о полной семантике контрактов см. [Netron / Сервисы](../netron/services.md).

## Хуки жизненного цикла {#lifecycle-hooks}

| Интерфейс NestJS             | Эквивалент в Titan                                     | Когда срабатывает                       |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` на `@Injectable` / `@Service`)    | После создания экземпляра, до запуска   |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | После завершения `onInit` у провайдеров |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | При вызове `app.stop()` (в обратном порядке) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Финальная фаза уничтожения DI-контейнера |

Обратите внимание, что Nexus DI вызывает `onInit()` и `onDestroy()` / `dispose()` только у
провайдеров `@Injectable()` / `@Service()` — размещайте `onStart(app)` и `onStop(app)`
в классах `@Module` либо регистрируйте коллбэки `app.onStart()` / `app.onStop()`.
Ни метод модуля `onStop(app)`, ни `app.onStop(() => ...)` не получают
`ShutdownReason`; если вам нужна причина завершения работы, подпишитесь на
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`.

→ [Приложение / Жизненный цикл](../application/lifecycle.md)

## Валидация: class-validator → Zod {#validation--class-validator--zod}

В NestJS обычно используются `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

В Titan используется Zod (реэкспортируется из `@omnitron-dev/titan/validation`):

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

Сама схема **и есть** тип. Никакого отдельного DTO-класса и нагромождения
декораторов; `z.infer` даёт точные типы на этапе компиляции.

→ [Валидация / Контракты](../validation/contracts.md)

## Ошибки: фильтры исключений → типизированные ошибки {#errors--exception-filters--typed-errors}

NestJS перехватывает исключения через фильтры:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

В Titan ошибки — это значения; фреймворк сериализует их при передаче
по сети, сохраняя их класс.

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

Классы фильтров не нужны. Класс ошибки сам является сетевым контрактом.

→ [Ошибки](../errors/overview.md)

## Области видимости DI {#di-scopes}

| Область видимости NestJS | Эквивалент в Titan (Nexus) |
| ------------------------ | -------------------------- |
| `Scope.DEFAULT`          | `Scope.Singleton`          |
| `Scope.REQUEST`          | `Scope.Request`            |
| `Scope.TRANSIENT`        | `Scope.Transient`          |
| (нет аналога)            | `Scope.Scoped`             |

Кроме того, в Titan есть [контекстное внедрение зависимостей](../di/contextual-injection.md) —
один токен и несколько провайдеров, выбираемых в зависимости от контекста запроса. Это
ближайший аналог request-scoped провайдеров из NestJS, но с более широкими
возможностями (по тенанту, по фича-флагу, по окружению).

## Гарды и middleware {#guards--middleware}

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

Или зарегистрируйте RPC middleware глобально. Middleware — это обычная
функция `(ctx, next)`, регистрируемая в `MiddlewarePipeline`
HTTP-сервера (`netron.use()` не существует); HTTP-сервер
уже подключает аутентификацию — инициализация приложения добавляет всё остальное:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) и
[Netron / Аутентификация](../netron/authentication.md)

## Вспомогательные инструменты для модулей {#module-helpers}

В NestJS для тестов есть вспомогательные средства вроде `Test.createTestingModule()`.
В Titan переопределить провайдер, уже зарегистрированный модулем, можно с помощью
`app.register(token, def, { override: true })` до вызова `app.start()`, тестового
модуля или `createTestModule` из `@omnitron-dev/testing/titan` (учтите, что
`Application.create({ providers })` добавляет корневые провайдеры без
`{ override: true }` и выбрасывает `DuplicateRegistrationError` для токенов, уже
зарегистрированных через `modules`):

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

→ [Тестирование / Переопределение DI](../testing/di-overrides.md)

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Инициализация (Bootstrap).** Перенесите точку входа в `Application.create`;
   подключите существующие провайдеры через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Выберите некритичный функциональный модуль; преобразуйте
   контроллер → `@Service`, DTO → Zod, гарды → `@Auth`.
3. **Жизненный цикл.** Переименуйте `OnModuleInit` → `OnInit` и т. д.
4. **Ошибки.** Замените экземпляры `HttpException` на пространство имён `Errors`.
5. **Конфигурация и логирование.** Удалите `@nestjs/config` и `Logger` —
   встроенные аналоги загружаются автоматически.
6. **Повторяйте модуль за модулем.** Паттерн Strangler Fig — без резкого переписывания всего сразу.

## Что вы получаете {#what-you-gain}

- **RPC, не зависящий от транспорта.** Один и тот же сервис поверх HTTP / WS / TCP /
  Unix без дублирования обработчиков.
- **Встроенные метрики временных рядов.** Без prom-client; со встроенными бэкендами
  хранения.
- **Сквозная типизация ошибок.** Ошибки передаются как классы, а не
  как коды состояния.
- **Опциональные пакеты модулей.** Устанавливайте выбранный модуль и его объявленные
  зависимости. Само ядро Titan включает логирование, валидацию и транспорты.

## Что отличается (не лучше и не хуже — просто иначе) {#whats-different-not-better-or-worse-just-different}

- **Валидация на Zod, а не на class-validator.** Если ваша кодовая база
  сильно завязана на DTO-классах с декораторами, переписывание потребует реальных усилий.
- **Нет семантики `@Get('/path')`.** Подход RPC-first означает проектирование в
  терминах методов сервиса, а не URL-маршрутов.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (без аргумента причины; для получения `{ reason, details }` подпишитесь на
  `ApplicationEvent.ShutdownStart`)** — немного другой API.

## Смотрите также {#see-also}

- [Концепции / Принципы проектирования](../concepts/design-principles.md)
- [Рецепты / Стек API-сервиса](../recipes/api-service.md) — эквивалент
  канонического REST API на NestJS в Titan
