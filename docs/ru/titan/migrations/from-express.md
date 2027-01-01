---
sidebar_position: 3
id: "ru/titan/migrations/from-express"
slug: "/ru/docs/titan/migrations/from-express"
title: "Переход с Express"
description: "Миграция обычного Node-сервиса на Express в Titan."
locale: "ru"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Переход с Express {#from-express}

Сервисы на Express обычно имеют узнаваемую структуру: объект
приложения, стек middleware, один-два файла маршрутизатора,
разовая конфигурация на уровне процесса через `process.env` и
`console.log` для наблюдаемости. В этом нет ничего плохого —
Titan просто заменяет ручную связку компонентов на готовый
контейнер с чёткой архитектурой.

Цель этой страницы — не читать вам нотации о том, почему
фреймворк лучше, а показать **минимальное конкретное
соответствие** между тем, что вы писали в Express, и тем, как
выглядит его эквивалент в Titan, чтобы вы могли решить, стоит
ли переходить.

## Краткий обзор {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Приложение `express()`               | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | RPC-middleware Netron через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` с декоратором `@Public()`           |
| `req.body` / `req.query` / `req.params` | Обычные аргументы метода                          |
| `req.headers`                        | RPC `ExecutionContext` (аутентификация, трассировка) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Встроенный `LoggerService` (под капотом pino)        |
| `helmet` / `cors` / `compression`    | Опции уровня транспорта или middleware для конкретных методов |
| `joi` / `ajv` / `class-validator`    | Схемы Zod + `@Contract(...)` на уровне класса (автоматическая валидация входных данных RPC) или `@Validate` с `ValidationMiddleware` |
| Middleware `error-handler`           | Подклассы `TitanError` (автоматическая сериализация) |
| `node-cron`                          | Декоратор `@Cron(...)` из `titan-scheduler`          |
| `prom-client`                        | Счётчики / датчики / гистограммы `titan-metrics`     |
| `winston-loki` / ротация файлов      | Транспорты логгера (настраиваются декларативно)      |
| Очереди `bull` / `bullmq`            | `titan-notifications` (rotif) или `titan-scheduler`  |
| Ручное подключение к `redis`         | `titan-redis` (кластеры, sentinel, именованные экземпляры) |
| Ручные обработчики корректного завершения работы | Встроенный жизненный цикл (`OnDestroy` у провайдеров, `onStop` у `@Module` / `app.onStop`) |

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

Что вам больше не нужно писать самостоятельно:

- **Разбор тела запроса.** Транспортный слой передаёт вам типизированные аргументы.
- **try/catch в каждом обработчике.** Выбрасывайте типизированную ошибку; фреймворк сам сериализует её при передаче по сети.
- **Сопоставление кодов состояния.** `Errors.notFound(...)` / `Errors.validation(...)` уже содержат соответствующие HTTP-эквивалентные коды.
- **Управление listen и портами.** Настраивается декларативно в транспорте Netron.

## Сопоставление middleware {#mapping-middleware}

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

Эти механизмы относятся к HTTP-**транспорту**, а не к сервису. Настраивайте их напрямую в HTTP-транспорте Netron:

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

Titan: включите встроенный логгер, а затем зарегистрируйте функцию middleware для логирования запросов в `MiddlewarePipeline` HTTP-сервера:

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

→ Полный контракт middleware см. в разделе [Netron / Middleware](../netron/middleware.md).

## Конфигурация {#configuration}

Замените разрозненное чтение `process.env` на валидируемую схему. Вы получите типобезопасность и единый источник истины.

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

## Корректное завершение работы {#graceful-shutdown}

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

`Application` регистрирует обработчики сигналов, запускает `app.onStop()` и хуки `onStop` у модулей, освобождает провайдеры через `onDestroy()` и корректно завершает работу.

→ [Application / Завершение работы](../application/shutdown.md)

## Фоновые задачи (cron, очереди) {#background-work-cron-queues}

| Настройка в Express                      | Эквивалент в Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручной обработчик          | `@Cron('0 * * * *')` из `titan-scheduler`  |
| Очередь `bullmq` + процесс-воркер        | Магистраль rotif в `titan-notifications`   |
| Ручной setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + учёт состояния            | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
и [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендуемый порядок миграции {#migration-order--recommended}

1. **Начальная интеграция.** Оберните ваше приложение `express()` в оболочку Application, которая работает параллельно с ним — постепенно переносите эндпоинты.
2. **Конфигурация и логгер.** Замените чтение `process.env` и вызовы `console.log`. Преимущества заметны сразу (типобезопасность и структурированные логи).
3. **Один эндпоинт.** Выберите эндпоинт с низким риском и преобразуйте его в `@Service` с декоратором `@Public()`. При необходимости поставьте перед ним тонкий Express-прокси:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Сквозная функциональность.** Заменяйте middleware (аутентификация, ограничение частоты запросов, метрики) на модули Titan по одному за раз.
5. **Фоновые задачи.** Перенесите cron-задачи и очереди в модули scheduler и notifications.
6. **Отказ от старого кода.** Когда все эндпоинты будут перенесены, удалите Express-прокси и используйте HTTP-транспорт Netron напрямую.

## Что вы получаете {#what-you-gain}

- **Валидация, ошибки, логирование и метрики из коробки** — а не прикрученные поверх костыли.
- **Гибкость транспорта.** Один и тот же сервис работает поверх HTTP, WS, TCP и Unix-сокетов без переписывания обработчиков.
- **Настоящее внедрение зависимостей (DI).** Упрощённое тестирование, более чистое разделение ответственности, контекстные переопределения для мультитенантных сценариев.
- **Готовность к эксплуатации.** Встроенное корректное завершение работы, проверки состояния (health probes), эндпоинт метрик, трассируемые идентификаторы.

## От чего вы отказываетесь {#what-you-give-up}

- **Ощущение «один файл — одно приложение».** Приложения Titan структурированы. Если ваш сервис занимает меньше 200 строк на Express, выигрыш в эргономике будет скромным.
- **Прямой контроль над циклом запроса и ответа.** Он редко требуется, но если понадобится (например, побайтовая потоковая передача multipart-загрузки), придётся обращаться к низкоуровневым лазейкам транспорта.
- **Стиль кода с обилием декораторов.** Если ваша команда не любит декораторы, Titan может показаться тяжеловесным.

## См. также {#see-also}

- [Рецепты / Приёмник вебхуков](../recipes/webhook-receiver.md) — ближайший прямой аналог небольшого сервиса на Express
- [Концепции / Ментальная модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — счётчики, датчики и гистограммы для сервисов, переходящих с `prom-client`
