---
sidebar_position: 3
id: "ru/titan/migrations/from-express"
slug: "/ru/docs/titan/migrations/from-express"
title: "Переход с Express"
description: "Перенос обычного Express-сервиса на Node.js в Titan."
locale: "ru"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "324429efd3ca29f4"
---

# Переход с Express {#from-express}

Сервисы на Express обычно устроены по узнаваемому шаблону: объект приложения, стек middleware, один-два файла с маршрутизаторами, разрозненная конфигурация на уровне процесса через `process.env` и `console.log` для наблюдаемости. В этом нет ничего плохого — просто Titan заменяет ручную связку компонентов на структурированный контейнер с готовыми соглашениями.

Цель этой страницы — не убеждать вас, почему фреймворк лучше, а показать **минимальное конкретное соответствие** между тем, что вы писали на Express, и тем, как его эквивалент выглядит в Titan, чтобы вы могли решить, стоит ли такой переход затраченных усилий.

## Краткий обзор {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Приложение `express()`               | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | RPC-middleware Netron через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` с декоратором `@Public()`           |
| `req.body` / `req.query` / `req.params` | Обычные аргументы метода                          |
| `req.headers`                        | RPC `ExecutionContext` (аутентификация, трассировка) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Встроенный `LoggerService` (под капотом `pino`)      |
| `helmet` / `cors` / `compression`    | Опции на уровне транспорта или middleware для конкретного метода |
| `joi` / `ajv` / `class-validator`    | Схемы Zod + `@Validate({ input: schema })`          |
| Middleware `error-handler`           | Подклассы `TitanError` (автоматическая сериализация) |
| `node-cron`                          | Декоратор `@Cron(...)` из `titan-scheduler`          |
| `prom-client`                        | Счётчики / датчики / гистограммы из `titan-metrics`  |
| `winston-loki` / ротация файлов      | Транспорты логгера (настраиваются декларативно)      |
| Очереди `bull` / `bullmq`            | `titan-notifications` (rotif) или `titan-scheduler`  |
| Ручное подключение к `redis`         | `titan-redis` (кластеры, sentinel, именованные инстансы) |
| Ручные обработчики плавного завершения | Встроенный жизненный цикл (`OnDestroy` у провайдеров, `onStop` у `@Module` / `app.onStop`) |

## Наглядный пример рядом {#a-side-by-side-concrete-example}

Предположим, у вас есть небольшой REST-эндпоинт, который создаёт пользователя.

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

Что вам больше не нужно писать вручную:

- **Разбор тела запроса.** Транспортный слой передаёт вам уже типизированные аргументы.
- **Блоки try/catch в каждом обработчике.** Выбрасывайте типизированную ошибку — фреймворк сам сериализует её для передачи по сети.
- **Сопоставление кодов состояния.** `Errors.notFound(...)` / `Errors.validation(...)` уже несут в себе соответствующие HTTP-коды.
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

### CORS / Helmet / Compression {#cors--helmet--compression}

Эти механизмы относятся к HTTP-**транспорту**, а не к самому сервису. Настраивайте их напрямую в HTTP-транспорте Netron:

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

Titan: включите встроенный логгер, затем зарегистрируйте функцию middleware для логирования запросов в `MiddlewarePipeline` HTTP-сервера:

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

→ Полное описание контракта middleware см. в разделе [Netron / Middleware](../netron/middleware.md).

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

В Express требуются ручные обработчики `SIGTERM` / `SIGINT` и оркестрация `server.close()`. Titan берёт это на себя автоматически:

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

`Application` регистрирует обработчики сигналов, выполняет `app.onStop()` и хуки `onStop` модулей, освобождает провайдеры через `onDestroy()` и корректно завершает процесс.

→ [Application / Завершение работы](../application/shutdown.md)

## Фоновые задачи (cron, очереди) {#background-work-cron-queues}

| Настройка в Express                      | Эквивалент в Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручной обработчик          | `titan-scheduler` `@Cron('0 * * * *')`     |
| Очередь `bullmq` + процесс-воркер        | Магистраль rotif в `titan-notifications`   |
| Ручной setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + ручной учёт               | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
и [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Начальная интеграция.** Оберните ваше приложение `express()` в оболочку `Application`, которая работает параллельно с ним — и постепенно переносите эндпоинты.
2. **Конфигурация + логгер.** Замените обращения к `process.env` и вызовы `console.log`. Выигрыш будет мгновенным (типобезопасность + структурированные логи).
3. **Один эндпоинт.** Выберите эндпоинт с низким риском, преобразуйте его в `@Service` с декоратором `@Public()`. При необходимости поставьте перед ним тонкий прокси на Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Сквозная функциональность.** Заменяйте middleware (аутентификация, ограничение частоты запросов, метрики) на модули Titan по одному.
5. **Фоновые задачи.** Перенесите cron-задачи и очереди в модули планировщика и уведомлений.
6. **Полное переключение.** Когда все эндпоинты будут перенесены, удалите прокси на Express и используйте HTTP-транспорт Netron напрямую.

## Что вы получаете {#what-you-gain}

- **Валидация, ошибки, логирование и метрики как первоклассные возможности** — а не прикрученные поверх решения.
- **Гибкость транспорта.** Один и тот же сервис работает поверх HTTP, WS, TCP и Unix-сокетов без переписывания обработчиков.
- **Настоящее внедрение зависимостей (DI).** Проще писать тесты; чёткое разделение ответственности; контекстные переопределения для мультитенантных сценариев.
- **Эксплуатационная готовность.** Встроенное плавное завершение работы, проверки состояния (health probes), эндпоинт метрик, трассируемые идентификаторы.

## От чего вы отказываетесь {#what-you-give-up}

- **Ощущение «один файл — одно приложение».** Приложения Titan имеют строгую структуру. Если ваш сервис занимает меньше 200 строк на Express, эргономический выигрыш будет скромным.
- **Прямой контроль над циклом запрос/ответ.** Он понадобится вам крайне редко, но если такая необходимость возникнет (например, побайтовая потоковая передача multipart-загрузки), придётся обращаться к низкоуровневым механизмам транспорта.
- **Стиль кода с активным использованием декораторов.** Если ваша команда не любит декораторы, Titan покажется тяжеловесным.

## Смотрите также {#see-also}

- [Рецепты / Приёмник вебхуков](../recipes/webhook-receiver.md) —
  ближайший прямой аналог небольшого сервиса на Express
- [Концепции / Ментальная модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — счётчики, датчики и гистограммы для сервисов, мигрирующих с `prom-client`
