---
sidebar_position: 2
id: "ru/titan/migrations/from-nestjs"
slug: "/ru/docs/titan/migrations/from-nestjs"
title: "Переход с NestJS"
description: "Сопоставление концепций NestJS и Titan."
locale: "ru"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Переход с NestJS {#from-nestjs}

NestJS и Titan разделяют подход, основанный на декораторах и центральном DI-контейнере, — большинство концепций сопоставляются напрямую. Реальные различия возникают там, где в Titan приняты иные архитектурные решения; на этой странице они разобраны явно, чтобы вам не приходилось бороться с фреймворком.

## Краткий обзор {#at-a-glance}

| NestJS | Titan | Примечание |
| --------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| `@Module()` | `@Module()` | Та же структура |
| `@Injectable()` | `@Injectable()` | То же самое |
| `@Controller()` | `@Service({ name, version })` | RPC-контракт, а не HTTP-маршрут |
| `@Get()` / `@Post()` и т. д. | `@Public()` | Независимая от транспорта публикация |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | То же самое |
| `@Optional()` | `@Optional()` | То же самое |
| `@Global()` | `@Global()` + `global: true` в DynamicModule | Доступны оба варианта |
| `OnModuleInit` | `OnInit` (`onInit()` на провайдерах) | Немного другое название |
| `OnModuleDestroy` | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Немного другое название |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | На уровне модуля / приложения (не провайдеров) |
| `OnApplicationShutdown` | `@Module` `onStop(app)` / `app.onStop()` | На уровне модуля / приложения (не провайдеров) |
| `ModuleRef.get()` | `app.resolve(Token)` или `container.resolve(Token)` | Та же идея |
| `DynamicModule` | `DynamicModule` | Та же структура |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | Те же паттерны |
| `HttpException` / `RpcException` | `TitanError` и подклассы | Другая иерархия |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule` (встроенный) | Похожий подход, слияние из нескольких источников |
| `Logger` | `LoggerService` (встроенный, на базе pino) | 6 уровней (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`) | Тот же паттерн `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`) | Нативный многоуровневый кэш (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`) | Три алгоритма |
| `BullModule` / `BullMQModule` | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Другая декомпозиция |
| Guards (`@UseGuards`) | `@Auth(...)` или middleware через Netron | Специфичный для авторизации интерфейс |
| Interceptors | RPC middleware (на вызов) + DI middleware (на разрешение зависимости) | Два отдельных слоя |
| Pipes (`@UsePipes`) | `@Validate({ input: schema })` / `@Contract(...)` | Схемы Zod вместо class-validator |
| Filters (`@UseFilters`) | Иерархия классов ошибок + middleware | Ошибки — это значения, а не события |

## Главное отличие — контроллеры против сервисов {#the-biggest-delta--controllers-vs-services}

Главный сдвиг в подходе: контроллеры NestJS привязаны к HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Декоратор `@Service` в Titan **не зависит от транспорта**. Один и тот же класс сервиса доступен по HTTP, WebSocket, TCP и Unix — фреймворк направляет вызов в одно и то же тело метода независимо от протокола.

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

URL-адреса и сопоставление параметров больше не являются частью контракта. Клиенты вызывают `users.findById('u_42')` напрямую — сетевым форматом занимается сам фреймворк.

→ Полную семантику контрактов см. в разделе [Netron / Сервисы](../netron/services.md).

## Хуки жизненного цикла {#lifecycle-hooks}

| Интерфейс NestJS | Эквивалент в Titan | Когда срабатывает |
| ---------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `OnModuleInit` | `OnInit` (`onInit()` на `@Injectable` / `@Service`) | После создания экземпляра, до запуска |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | После завершения `onInit` у провайдеров |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()` | При `app.stop()` (в обратном порядке) |
| `OnModuleDestroy` | `OnDestroy` (`onDestroy()` / `dispose()` на провайдерах) | Финальный этап уничтожения DI-контейнера |

Обратите внимание, что Nexus DI вызывает `onInit()` и `onDestroy()` / `dispose()` только на провайдерах `@Injectable()` / `@Service()` — размещайте `onStart(app)` и `onStop(app)` на классах `@Module` или регистрируйте колбэки `app.onStart()` / `app.onStop()`. Ни метод модуля `onStop(app)`, ни `app.onStop(() => ...)` не получают `ShutdownReason`; если вам нужна причина завершения работы, подпишитесь на `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`.

→ [Приложение / Жизненный цикл](../application/lifecycle.md)

## Валидация — class-validator → Zod {#validation--class-validator--zod}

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Схема **и есть** тип. Никаких отдельных классов DTO и нагромождения декораторов; `z.infer` даёт точные типы на этапе компиляции.

→ [Валидация / Контракты](../validation/contracts.md)

## Ошибки — фильтры исключений → типизированные ошибки {#errors--exception-filters--typed-errors}

NestJS перехватывает ошибки через фильтры:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: ошибки — это значения; фреймворк сериализует их при передаче по сети с сохранением класса.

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

Классы фильтров не нужны. Сам класс ошибки является сетевым контрактом.

→ [Ошибки](../errors/overview.md)

## Области видимости DI {#di-scopes}

| Область видимости NestJS | Эквивалент в Titan (Nexus) |
| ----------------------- | -------------------------- |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| (нет аналога) | `Scope.Scoped` |

Кроме того, в Titan есть [контекстное внедрение зависимостей](../di/contextual-injection.md) — один токен, несколько провайдеров, выбор по контексту запроса. Это ближайший аналог request-scoped провайдеров из NestJS, но с более широкими возможностями (разделение по арендатору, фича-флагу, окружению).

## Гарды / middleware {#guards--middleware}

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

Или зарегистрируйте RPC middleware глобально. Middleware — это обычная функция `(ctx, next)`, регистрируемая в `MiddlewarePipeline` HTTP-сервера (метода `netron.use()` не существует); HTTP-сервер уже подключает аутентификацию — загрузка приложения добавляет всё остальное:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) и [Netron / Аутентификация](../netron/authentication.md)

## Вспомогательные утилиты модулей {#module-helpers}

В NestJS для тестов предусмотрены утилиты вроде `Test.createTestingModule()`. В Titan провайдер переопределяется путём регистрации **последним** — передайте массив кортежей `providers` в `Application.create`; эти записи подключаются после собственных провайдеров модулей, поэтому побеждает последняя регистрация для токена:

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

→ [Тестирование / Переопределение DI](../testing/di-overrides.md)

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Инициализация.** Перенесите точку входа в `Application.create`; подключите устаревшие провайдеры через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Выберите некритичный функциональный модуль; преобразуйте контроллер → `@Service`, DTO → Zod, guards → `@Auth`.
3. **Жизненный цикл.** Переименуйте `OnModuleInit` → `OnInit` и т. д.
4. **Ошибки.** Замените экземпляры `HttpException` на пространство имён `Errors`.
5. **Конфигурация и логирование.** Уберите `@nestjs/config` и `Logger` — встроенные аналоги загружаются автоматически.
6. **Повторяйте модуль за модулем.** Паттерн «душитель» (strangler-fig) — без резкого переписывания всего сразу.

## Что вы получаете {#what-you-gain}

- **Независимый от транспорта RPC.** Один и тот же сервис по HTTP / WS / TCP / Unix без дублирования обработчиков.
- **Нативные метрики временных рядов.** Без `prom-client`; встроенные хранилища метрик.
- **Сквозные типизированные ошибки.** Ошибки передаются как классы, а не просто коды состояния.
- **Опциональные пакеты модулей.** Устанавливайте только выбранный модуль и его объявленные зависимости. Само ядро Titan уже включает логирование, валидацию и транспорты.

## Что устроено иначе (не лучше и не хуже, просто по-другому) {#whats-different-not-better-or-worse-just-different}

- **Валидация построена на Zod, а не на class-validator.** Если ваша кодовая база плотно завязана на DTO с декораторами классов, переписывание потребует реальных усилий.
- **Отсутствие семантики `@Get('/path')`.** Подход RPC-first означает мышление в терминах методов сервиса, а не URL-маршрутов.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (без аргумента причины; для получения `{ reason, details }` подпишитесь на `ApplicationEvent.ShutdownStart`)** — немного иной API.

## См. также {#see-also}

- [Концепции / Принципы проектирования](../concepts/design-principles.md)
- [Рецепты / Стек API-сервиса](../recipes/api-service.md) — эквивалент канонического REST API на NestJS в мире Titan
