---
sidebar_position: 3
id: "ru/titan/migrations/from-express"
slug: "/ru/docs/titan/migrations/from-express"
title: "Переход с Express"
description: "Перенос обычного Node.js-сервиса на Express на платформу Titan."
locale: "ru"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Переход с Express {#from-express}

Сервисы на Express обычно имеют узнаваемую структуру: объект приложения
`app`, стек middleware, один-два файла с маршрутизаторами, разовые чтения
конфигурации уровня процесса через `process.env` и `console.log` для
наблюдаемости. В этом нет ничего плохого — Titan просто заменяет ручную
сборку всех компонентов на контейнер с готовыми соглашениями.

Задача этой страницы — не читать вам лекции о том, почему фреймворк лучше,
а показать **минимальное конкретное соответствие** между тем, что вы писали
на Express, и тем, как его эквивалент выглядит в Titan, чтобы вы могли
решить, стоит ли такой переход усилий.

## Краткий обзор {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Приложение `express()`               | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | RPC-middleware Netron через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` с декоратором `@Public()`           |
| `req.body` / `req.query` / `req.params` | Обычные аргументы метода                          |
| `req.headers`                        | `ExecutionContext` RPC (аутентификация, трассировка) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Встроенный `LoggerService` (на базе `pino`)          |
| `helmet` / `cors` / `compression`    | Параметры уровня транспорта или middleware для конкретных методов |
| `joi` / `ajv` / `class-validator`    | Схемы Zod + `@Contract(...)` на уровне класса (автоматическая валидация входных данных RPC) или `@Validate` с `ValidationMiddleware` |
| Middleware `error-handler`           | Подклассы `TitanError` (сериализуются автоматически) |
| `node-cron`                          | Декоратор `@Cron(...)` из `titan-scheduler`          |
| `prom-client`                        | Счётчики, датчики и гистограммы из `titan-metrics`   |
| `winston-loki` / ротация файлов      | Транспорты логгера (настраиваются декларативно)      |
| Очереди `bull` / `bullmq`            | `titan-notifications` (rotif) или `titan-scheduler`  |
| Ручное подключение к `redis`         | `titan-redis` (кластеры, Sentinel, именованные экземпляры) |
| Ручные обработчики плавного завершения работы | Встроенный жизненный цикл (`OnDestroy` у провайдеров, `onStop` у `@Module` / `app.onStop`) |

## Наглядный пример бок о бок {#a-side-by-side-concrete-example}

Предположим, у вас есть небольшой REST-эндпоинт, создающий пользователя.

```typescript
// Express — index.ts
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const CreateUserSchema = z.object({ email: z.string().email() });

app.post('/users', async (req, res, next) => {
  try {
    const input = CreateUserSchema.parse(req.body);
    const user  = await repo.create(input);
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: 'internal' });
});

app.listen(3000);
```

```typescript
// Titan — equivalent
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';
import { Contract, Public } from '@omnitron-dev/titan/decorators';
import { contract, z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Injectable()
class UserRepo { /* ... */ }

@Contract(UsersContract)          // place above @Service for automatic RPC input validation
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Что вам больше не нужно писать вручную:

- **Разбор тела запроса.** Транспортный слой сам передаёт вам типизированные аргументы.
- **Блоки `try/catch` в каждом обработчике.** Выбросите типизированную ошибку — фреймворк сам сериализует её для передачи по сети.
- **Сопоставление кодов состояния.** `Errors.notFound(...)` / `Errors.validation(...)` уже содержат соответствующие HTTP-эквиваленты кодов.
- **Управление портом и `listen`.** Настраивается декларативно на уровне транспорта Netron.

## Перенос middleware {#mapping-middleware}

### Аутентификация {#authentication}

```typescript
// Express
app.use((req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).end();
  req.user = verifyJwt(token);
  next();
});
```

```typescript
// Titan — use titan-auth
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Module({
  imports: [TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET })],
})
class AppModule {}

// In your service — @Auth declares the requirement; the verified
// AuthContext is carried on the RPC ExecutionContext, not a parameter.
@Service('users@1.0.0')
class UsersService {
  @Public()
  @Auth({ roles: ['user'] })
  async me() { /* … */ }
}
```

### CORS / Helmet / сжатие {#cors--helmet--compression}

Эти механизмы относятся к HTTP-**транспорту**, а не к самому сервису.
Настраивайте их напрямую на HTTP-транспорте Netron:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api-http',
  options: {
    port: 3000,
    cors: { origin: 'https://example.com' },
    // compression, helmet-style headers, etc.
  },
});
```

### Логирование запросов {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: включите встроенный логгер, а затем зарегистрируйте функцию
middleware для логирования запросов в `MiddlewarePipeline` HTTP-сервера:

```typescript
LoggerModule.forRoot({ level: 'info' });

// A middleware is a plain (ctx, next) function, registered on the
// pipeline — there is no netron.use().
const requestLogging: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();
  logger.info({ method: ctx.methodName, ms: performance.now() - t0 });
};
pipeline.use(requestLogging);
```

→ Полный контракт middleware смотрите в разделе [Netron / Middleware](../netron/middleware.md).

## Конфигурация {#configuration}

Замените разрозненные обращения к `process.env` на схему с валидацией.
Вы получите типобезопасность и единый источник истины.

```typescript
// Express — typical
const PORT      = parseInt(process.env.PORT ?? '3000', 10);
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
```

```typescript
// Titan
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { z } from 'zod';

const AppConfigSchema = z.object({
  port:     z.coerce.number().default(3000),
  redisUrl: z.string().url(),
});

ConfigModule.forRoot({
  schema:            AppConfigSchema,
  validateOnStartup: true,
  sources:           [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Логирование {#logging}

Откажитесь от `console.log` и `winston`:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan — LoggerModule registers LOGGER_TOKEN and LOGGER_SERVICE_TOKEN (not the LoggerService class)
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Injectable()
class UsersService {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Плавное завершение работы {#graceful-shutdown}

В Express требуется вручную регистрировать обработчики `SIGTERM` / `SIGINT`
и координировать вызов `server.close()`. Titan берёт это на себя автоматически:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan — providers implement OnDestroy (`onDestroy()`), while @Module classes and app.onStop() handle stop hooks
@Injectable()
class FlushBuffersOnShutdown implements OnDestroy {
  async onDestroy() { await this.bufferedWriter.flush(); }
}
```

`Application` регистрирует обработчики сигналов, запускает хуки
`app.onStop()`, освобождает провайдеры через `onDestroy()`, выполняет
модульные хуки `onStop` в обратном порядке зависимостей и корректно
завершает процесс.

→ [Application / Завершение работы](../application/shutdown.md)

## Фоновые задачи (cron, очереди) {#background-work-cron-queues}

| Настройка в Express                      | Эквивалент в Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручной обработчик          | `@Cron('0 * * * *')` из `titan-scheduler`  |
| Очередь `bullmq` + воркер-процесс        | Шина `rotif` из `titan-notifications`      |
| Ручной `setInterval`                     | `@Interval(60_000)`                        |
| `setTimeout` + ручной учёт таймеров      | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
и [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Начальная интеграция.** Оберните ваше приложение `express()` в оболочку
   `Application`, работающую параллельно с ним, и постепенно переносите эндпоинты.
2. **Конфигурация и логгер.** Замените обращения к `process.env` и вызовы
   `console.log`. Выигрыш будет мгновенным (типобезопасность и структурированные логи).
3. **Один эндпоинт.** Выберите эндпоинт с низким уровнем риска и преобразуйте
   его в `@Service` с `@Public()`. При необходимости прикройте его тонким
   прокси на Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Сквозная функциональность.** Последовательно замените middleware
   (аутентификацию, ограничение частоты запросов, метрики) на модули Titan.
5. **Фоновые задачи.** Перенесите cron-задачи и очереди на модули планировщика
   и уведомлений.
6. **Полный отказ от прокси.** Когда все эндпоинты будут перенесены, удалите
   прокси на Express и используйте HTTP-транспорт Netron напрямую.

## Что вы получаете {#what-you-gain}

- **Валидация, ошибки, логирование и метрики как первоклассные возможности**,
  а не прикрученные поверх костыли.
- **Гибкость транспорта.** Один и тот же сервис работает поверх HTTP, WS,
  TCP и Unix-сокетов без переписывания обработчиков.
- **Настоящий DI.** Более простые тесты, чёткое разделение ответственности и
  контекстные переопределения для мультитенантных сценариев.
- **Удобство эксплуатации.** Встроенное плавное завершение работы, проверки
  работоспособности, эндпоинт метрик и трассируемые идентификаторы.

## От чего вы отказываетесь {#what-you-give-up}

- **Ощущение «один файл — одно приложение».** Приложения на Titan имеют чёткую
  структуру. Если ваш сервис занимает менее 200 строк на Express, выигрыш в
  эргономике будет скромным.
- **Прямой контроль над циклом запрос/ответ.** Он требуется редко, но если всё же
  понадобится (например, для побайтовой потоковой передачи multipart-загрузки),
  придётся использовать механизмы уровня транспорта.
- **Стиль кода с активным использованием декораторов.** Если ваша команда
  избегает декораторов, Titan может показаться громоздким.

## Смотрите также {#see-also}

- [Рецепты / Приёмник вебхуков](../recipes/webhook-receiver.md) —
  наиболее близкий прямой аналог небольшого сервиса на Express
- [Концепции / Ментальная модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — счётчики, датчики и гистограммы для сервисов, мигрирующих с `prom-client`
