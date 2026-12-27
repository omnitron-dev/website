---
sidebar_position: 3
id: "ru/titan/migrations/from-express"
slug: "/ru/docs/titan/migrations/from-express"
title: "Переход с Express"
description: "Перенос обычного Express-сервиса на Node.js в Titan."
locale: "ru"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Переход с Express {#from-express}

Сервисы на Express обычно устроены узнаваемым образом: объект приложения, стек middleware, пара файлов маршрутизации, ситуативная конфигурация уровня процесса через `process.env` и `console.log` для наблюдаемости. В этом нет ничего плохого — просто Titan заменяет ручную сборку на структурированный контейнер с чёткими соглашениями.

Цель этой страницы — не убеждать вас, почему фреймворк лучше, а показать **минимальное конкретное соответствие** между тем, что вы писали в Express, и тем, как выглядит эквивалент в Titan, чтобы вы могли решить, стоит ли такой обмен усилий.

## Краткое сравнение {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Приложение `express()`               | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | RPC-middleware Netron через HTTP-конвейер `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` с декоратором `@Public()`           |
| `req.body` / `req.query` / `req.params` | Обычные аргументы метода                          |
| `req.headers`                        | RPC `ExecutionContext` (аутентификация, трассировка) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Встроенный `LoggerService` (под капотом — pino)      |
| `helmet` / `cors` / `compression`    | Параметры транспортного уровня или middleware на уровне метода |
| `joi` / `ajv` / `class-validator`    | Схемы Zod + `@Validate({ input: schema })`           |
| Middleware `error-handler`           | Подклассы `TitanError` (сериализуются автоматически) |
| `node-cron`                          | Декоратор `@Cron(...)` из `titan-scheduler`          |
| `prom-client`                        | Счётчики, измерители и гистограммы `titan-metrics`   |
| `winston-loki` / ротация файлов      | Транспорты логгера (настраиваются декларативно)      |
| Очереди `bull` / `bullmq`            | `titan-notifications` (rotif) или `titan-scheduler`  |
| Ручное подключение к `redis`         | `titan-redis` (кластеры, sentinel, именованные экземпляры) |
| Ручные обработчики корректного завершения работы | Встроенный жизненный цикл (`OnStop` / `OnDestroy`) |

## Конкретный пример бок о бок {#a-side-by-side-concrete-example}

Допустим, у вас есть небольшой REST-эндпоинт, который создаёт пользователя.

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
import { Application, Module, Service, Injectable, Inject }
  from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

@Injectable()
class UserRepo { /* ... */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Что вам больше не придётся писать самостоятельно:

- **Разбор тела запроса.** Транспортный слой передаёт вам типизированные аргументы.
- **Блоки try/catch в каждом обработчике.** Выбросите типизированную ошибку — фреймворк сам сериализует её для передачи по сети.
- **Сопоставление кодов состояния.** `Errors.notFound(...)` / `Errors.validation(...)` уже несут в себе соответствующие HTTP-эквиваленты кодов.
- **Управление прослушиванием и портом.** Настраивается декларативно в транспорте Netron.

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

### CORS / Helmet / Сжатие {#cors--helmet--compression}

Эти параметры относятся к HTTP-**транспорту**, а не к сервису. Настраивайте их непосредственно в HTTP-транспорте Netron:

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

Titan: включите встроенный логгер, а затем зарегистрируйте middleware-функцию логирования запросов в конвейере `MiddlewarePipeline` HTTP-сервера:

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

→ Подробный контракт middleware см. в разделе [Netron / Middleware](../netron/middleware.md).

## Конфигурация {#configuration}

Замените разрозненные обращения к `process.env` на валидируемую схему. Вы получите типобезопасность и единый источник истины.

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
  schema:  AppConfigSchema,
  sources: [{ type: 'env', prefix: 'APP_' }],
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
// Titan
@Injectable()
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Корректное завершение работы {#graceful-shutdown}

В Express требуются ручные обработчики `SIGTERM` / `SIGINT` и оркестрация `server.close()`. Titan делает это автоматически:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan
@Injectable()
class FlushBuffersOnShutdown implements OnStop {
  async onStop() { await this.bufferedWriter.flush(); }
}
```

`Application` регистрирует обработчики сигналов, вызывает `OnStop` → `OnDestroy` в обратном порядке зависимостей и корректно завершает работу.

→ [Application / Завершение работы](../application/shutdown.md)

## Фоновые задачи (cron, очереди) {#background-work-cron-queues}

| Вариант в Express                        | Эквивалент в Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручной обработчик          | `titan-scheduler` `@Cron('0 * * * *')`     |
| Очередь `bullmq` + процесс-воркер        | Магистраль rotif в `titan-notifications`   |
| Ручной setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + ручной учёт               | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
и [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Первичная обёртка (Bootstrap).** Оберните ваше приложение `express()` в оболочку Application, которая работает параллельно с ним, и постепенно переносите эндпоинты.
2. **Конфигурация и логгер.** Замените обращения к `process.env` и вызовы `console.log`. Выигрыш будет мгновенным (типобезопасность + структурированные логи).
3. **Один эндпоинт.** Выберите эндпоинт с низким риском и преобразуйте его в `@Service` с `@Public()`. При необходимости поставьте перед ним тонкий прокси Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Сквозная функциональность.** По очереди замените middleware (аутентификацию, ограничение частоты запросов, метрики) на модули Titan.
5. **Фоновые задачи.** Перенесите cron и очереди на модули планировщика и уведомлений.
6. **Отказ от старого слоя.** Когда все эндпоинты будут перенесены, удалите прокси Express и используйте HTTP-транспорт Netron напрямую.

## Что вы приобретаете {#what-you-gain}

- **Валидация, ошибки, логирование и метрики как первоклассные возможности** — а не прикрученные поверх решения.
- **Гибкость транспортов.** Один и тот же сервис работает по HTTP, WS, TCP и Unix-сокетам без переписывания обработчиков.
- **Настоящий DI.** Упрощённое тестирование, более чистое разделение ответственности и контекстные переопределения для мультитенантных сценариев.
- **Эксплуатационная готовность.** Встроенное корректное завершение работы, проверки работоспособности (health probes), эндпоинт метрик и сквозные идентификаторы трассировки.

## От чего вы отказываетесь {#what-you-give-up}

- **Ощущение «один файл — одно приложение».** Приложения Titan структурированы. Если ваш сервис на Express занимает меньше 200 строк, выигрыш в эргономике будет скромным.
- **Прямой контроль над циклом запрос/ответ.** Он требуется редко, но если понадобится (например, побайтовая потоковая передача multipart-загрузки), придётся обращаться к низкоуровневым механизмам транспортного уровня.
- **Стиль кода с обилием декораторов.** Если ваша команда не любит декораторы, Titan может показаться тяжеловесным.

## Смотрите также {#see-also}

- [Рецепты / Приёмник вебхуков](../recipes/webhook-receiver.md) — ближайший прямой аналог небольшого сервиса на Express
- [Концепции / Ментальная модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — счётчики, измерители и гистограммы для сервисов, мигрирующих с `prom-client`
