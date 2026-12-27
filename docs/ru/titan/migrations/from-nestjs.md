---
sidebar_position: 2
id: "ru/titan/migrations/from-nestjs"
slug: "/ru/docs/titan/migrations/from-nestjs"
title: "Переход с NestJS"
description: "Пошаговое сопоставление концепций при переходе с NestJS на Titan."
locale: "ru"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Переход с NestJS {#from-nestjs}

NestJS и Titan разделяют подход, основанный на декораторах и DI-контейнере, — большинство концепций сопоставляются напрямую. Реальные отличия возникают там, где в Titan приняты иные архитектурные решения; на этой странице они разобраны явно, чтобы вам не приходилось бороться с фреймворком.

## Краткий обзор {#at-a-glance}

| NestJS                              | Titan                                              | Примечание                           |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Та же форма                          |
| `@Injectable()`                     | `@Injectable()`                                    | То же самое                          |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC-контракт, а не HTTP-маршрут      |
| `@Get()` / `@Post()` и др.          | `@Public()`                                        | Экспозиция, независимая от транспорта |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | То же самое                          |
| `@Optional()`                       | `@Optional()`                                      | То же самое                          |
| `@Global()`                         | `@Global()` + `global: true` в DynamicModule       | Доступны оба варианта                |
| `OnModuleInit`                      | `OnInit`                                           | Немного другое имя                   |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Немного другое имя                   |
| `OnApplicationBootstrap`            | `OnStart`                                          | Немного другое имя                   |
| `OnApplicationShutdown`             | `OnStop`                                           | Плюс `OnDestroy` для финализации     |
| `ModuleRef.get()`                   | `app.resolve(Token)` или `container.resolve(Token)` | Та же идея                           |
| `DynamicModule`                     | `DynamicModule`                                    | Та же форма                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Те же паттерны                       |
| `HttpException` / `RpcException`    | `TitanError` и подклассы                           | Другая иерархия                      |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (встроенный)                        | Похож, слияние из нескольких источников |
| `Logger`                            | `LoggerService` (встроенный, на базе pino)         | 4 уровня                             |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Тот же паттерн `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Нативное многоуровневое кэширование (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Три алгоритма                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Другая декомпозиция            |
| Гарды (`@UseGuards`)                | `@Auth(...)` или middleware через Netron           | Поверхность, ориентированная на аутентификацию |
| Интерцепторы                        | RPC middleware (на вызов) + DI middleware (на разрешение) | Два отдельных слоя             |
| Пайпы (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Схемы Zod вместо class-validator     |
| Фильтры (`@UseFilters`)             | Иерархия классов ошибок + middleware               | Ошибки — это значения, а не события  |

## Главное отличие — контроллеры и сервисы {#the-biggest-delta--controllers-vs-services}

Самое серьёзное изменение в подходе: контроллеры в NestJS привязаны к HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Декоратор `@Service` в Titan **не зависит от
транспорта**. Один и тот же класс сервиса доступен по HTTP, WebSocket,
TCP и Unix-сокетам — фреймворк направляет вызов в одно и то же тело метода
независимо от транспорта.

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

URL-адреса и сопоставление параметров больше не являются частью контракта.
Клиенты напрямую вызывают `users.findById('u_42')` — о формате передачи по сети
заботится фреймворк.

→ Полную семантику контрактов см. в разделе [Netron / Сервисы](../netron/services.md).

## Хуки жизненного цикла {#lifecycle-hooks}

| Интерфейс NestJS             | Интерфейс Titan         | Когда срабатывает                       |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit`               | `OnInit`                | После создания, до запуска              |
| `OnApplicationBootstrap`     | `OnStart`               | После завершения всех `onInit`          |
| `OnApplicationShutdown(sig)` | `OnStop`                | При `app.stop()` (в обратном порядке зависимостей) |
| `OnModuleDestroy`            | `OnDestroy`             | Финальная фаза очистки                  |

Сопоставьте существующие хуки соответствующим образом. Аргумент `signal` в
`OnApplicationShutdown` становится типом `ShutdownReason`, однако метод
интерфейса `OnStop` аргументов не принимает. Если вам нужна причина остановки,
зарегистрируйте обработчик завершения работы через `app.onStop((reason,
details) => …)` — он получит её.

→ [Приложение / Жизненный цикл](../application/lifecycle.md)

## Валидация — class-validator → Zod {#validation--class-validator--zod}

В NestJS обычно используется связка `class-validator` + `class-transformer`:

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

Схема **и есть** тип. Никаких отдельных DTO-классов, никакой мешанины из
декораторов — `z.infer` даёт вам точные типы на этапе компиляции.

→ [Валидация / Контракты](../validation/contracts.md)

## Ошибки — фильтры исключений → типизированные ошибки {#errors--exception-filters--typed-errors}

В NestJS перехват выполняется через фильтры:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

В Titan ошибки — это значения; фреймворк сериализует их при передаче по сети,
сохраняя класс ошибки.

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

Классы фильтров не нужны. Класс ошибки сам служит сетевым контрактом.

→ [Ошибки](../errors/overview.md)

## Области видимости DI {#di-scopes}

| Область видимости NestJS | Эквивалент в Titan (Nexus) |
| ------------------------ | -------------------------- |
| `Scope.DEFAULT`          | `Scope.Singleton`          |
| `Scope.REQUEST`          | `Scope.Request`            |
| `Scope.TRANSIENT`        | `Scope.Transient`          |
| (нет аналога)            | `Scope.Scoped`             |

Плюс [контекстная инъекция](../di/contextual-injection.md) в Titan —
один токен, несколько провайдеров, выбираемых в зависимости от контекста запроса.
Это ближайший аналог провайдеров с областью видимости запроса в NestJS, но с
более широкими возможностями (по арендатору, по фича-флагу, по окружению).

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

Либо зарегистрируйте RPC middleware глобально. Middleware представляет собой обычную
функцию `(ctx, next)`, зарегистрированную в `MiddlewarePipeline` HTTP-сервера
(метода `netron.use()` нет); аутентификацию HTTP-сервер подключает сам —
остальное добавляется при инициализации приложения:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) и
[Netron / Аутентификация](../netron/authentication.md)

## Вспомогательные средства модулей {#module-helpers}

В NestJS для тестов есть вспомогательные утилиты вроде `Test.createTestingModule()`.
Titan переопределяет провайдер, если зарегистрировать его **последним** — передайте
массив кортежей `providers` в `Application.create`; эти записи регистрируются
после собственных провайдеров модулей, поэтому побеждает последняя регистрация для
токена:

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

→ [Тестирование / Переопределение DI](../testing/di-overrides.md)

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Начальная загрузка.** Перенесите точку входа в `Application.create`;
   подключите унаследованные провайдеры через `providers: [[TOKEN, { useValue: ... }]]`.
2. **Один модуль.** Выберите некритичный функциональный модуль; преобразуйте
   контроллер в `@Service`, DTO в Zod, гарды в `@Auth`.
3. **Жизненный цикл.** Переименуйте `OnModuleInit` в `OnInit` и т. д.
4. **Ошибки.** Замените экземпляры `HttpException` на пространство имён `Errors`.
5. **Конфигурация и логирование.** Уберите `@nestjs/config` и `Logger` —
   встроенные аналоги загружаются автоматически.
6. **Повторяйте модуль за модулем.** Постепенная замена по паттерну «душителя» — без одномоментной переделки всего сразу.

## Что вы получаете {#what-you-gain}

- **RPC, независимый от транспорта.** Один и тот же сервис работает по HTTP / WS / TCP /
  Unix без дублирования обработчиков.
- **Нативные метрики временных рядов.** Без prom-client; со встроенными бэкендами
  хранения.
- **Сквозные типизированные ошибки.** Ошибки передаются как классы, а не как
  коды состояния.
- **Опциональные модульные пакеты.** Устанавливайте только выбранный модуль и его
  объявленные зависимости. Само ядро Titan уже включает логирование, валидацию и транспорты.

## Что отличается (не лучше и не хуже, просто иначе) {#whats-different-not-better-or-worse-just-different}

- **Валидация на Zod, а не на class-validator.** Если ваша кодовая база
  сильно завязана на DTO с декораторами классов, переписывание потребует заметных усилий.
- **Нет семантики `@Get('/path')`.** Подход RPC-first означает проектирование в терминах
  методов сервисов, а не URL-маршрутов.
- **`OnApplicationShutdown(signal)` → `OnStop` (без аргументов);
  значение `ShutdownReason` передаётся обработчикам, зарегистрированным через
  `app.onStop((reason, details) => …)`** — немного другой API.

## См. также {#see-also}

- [Концепции / Принципы проектирования](../concepts/design-principles.md)
- [Рецепты / Стек API-сервиса](../recipes/api-service.md) — эквивалент
  канонического REST API из NestJS в Titan
