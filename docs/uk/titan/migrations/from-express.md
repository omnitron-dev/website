---
sidebar_position: 3
id: "uk/titan/migrations/from-express"
slug: "/uk/docs/titan/migrations/from-express"
title: "Перехід з Express"
description: "Перенесення сервісу Express на чистому Node.js на Titan."
locale: "uk"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Перехід з Express {#from-express}

Сервіси на Express зазвичай мають упізнавану структуру: об'єкт застосунку, стек проміжного ПЗ (middleware), один-два файли маршрутизатора, ситуативну конфігурацію рівня процесу через `process.env` та `console.log` для спостережуваності. У цьому немає нічого поганого — просто Titan замінює ручне зв'язування компонентів на структурований контейнер із чіткими конвенціями.

Мета цієї сторінки — не читати вам лекції про те, чому фреймворк кращий, а показати **найменшу конкретну відповідність** між тим, що ви писали в Express, і тим, як виглядає його еквівалент у Titan, щоб ви могли вирішити, чи вартий такий перехід зусиль.

## Короткий огляд {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Застосунок `express()`               | `Application.create({ modules: [...] })`             |
| Проміжне ПЗ `app.use(mw)`            | Проміжне ПЗ Netron RPC через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` з `@Public()`                       |
| `req.body` / `req.query` / `req.params` | Звичайні аргументи методу                         |
| `req.headers`                        | RPC `ExecutionContext` (автентифікація, трасування)  |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Вбудований `LoggerService` (pino під капотом)        |
| `helmet` / `cors` / `compression`    | Параметри рівня транспорту або проміжне ПЗ для окремих методів |
| `joi` / `ajv` / `class-validator`    | Схеми Zod + `@Contract(...)` рівня класу (автоматична валідація вхідних даних RPC) або `@Validate` з `ValidationMiddleware` |
| Проміжне ПЗ `error-handler`          | Підкласи `TitanError` (автоматично серіалізуються)   |
| `node-cron`                          | Декоратор `@Cron(...)` у `titan-scheduler`           |
| `prom-client`                        | Лічильники / датчики / гістограми `titan-metrics`    |
| `winston-loki` / ротація файлів      | Транспорти логера (налаштовуються декларативно)      |
| Черги `bull` / `bullmq`              | `titan-notifications` (rotif) або `titan-scheduler`  |
| Ручне підключення до `redis`         | `titan-redis` (кластери, sentinel, іменовані екземпляри) |
| Ручні обробники коректного завершення роботи | Вбудований життєвий цикл (`OnDestroy` у провайдерах, `onStop` у `@Module` / `app.onStop`) |

## Конкретний приклад для порівняння {#a-side-by-side-concrete-example}

Припустімо, у вас є невелика REST-кінцева точка, яка створює користувача.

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

Речі, які вам більше не потрібно писати самостійно:

- **Розбір тіла запиту (body parsing).** Транспортний рівень передає вам типізовані аргументи.
- **Блоки try/catch у кожному обробнику.** Викидайте типізовану помилку — фреймворк сам серіалізує її для передачі по мережі.
- **Зіставлення кодів стану.** `Errors.notFound(...)` / `Errors.validation(...)` вже містять відповідні еквівалентні HTTP-коди.
- **Керування прослуховуванням / портом.** Налаштовується декларативно на рівні транспорту Netron.

## Зіставлення проміжного ПЗ (middleware) {#mapping-middleware}

### Автентифікація {#authentication}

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

### CORS / Helmet / Стиснення {#cors--helmet--compression}

Вони належать до HTTP-**транспорту**, а не до сервісу. Налаштовуйте їх безпосередньо на HTTP-транспорті Netron:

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

### Логування запитів {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: увімкніть вбудований логер, а потім зареєструйте функцію проміжного ПЗ для логування запитів у `MiddlewarePipeline` HTTP-сервера:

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

→ Повний контракт проміжного ПЗ дивіться в розділі [Netron / Проміжне ПЗ](../netron/middleware.md).

## Конфігурація {#configuration}

Замініть ситуативні звернення до `process.env` схемою з валідацією. Ви отримаєте типобезпеку та єдине джерело правди.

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

## Логування {#logging}

Відмовтеся від `console.log` та `winston`:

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

## Коректне завершення роботи {#graceful-shutdown}

Express вимагає ручних обробників `SIGTERM` / `SIGINT` та оркестрації `server.close()`. Titan обробляє це автоматично:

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

`Application` реєструє обробники сигналів, запускає хуки `app.onStop()`, вивільняє провайдери через `onDestroy()`, виконує хуки модулів `onStop` у зворотному порядку залежностей і коректно завершує роботу.

→ [Застосунок / Завершення роботи](../application/shutdown.md)

## Фонові задачі (cron, черги) {#background-work-cron-queues}

| Налаштування Express                     | Еквівалент у Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручний обробник            | `titan-scheduler` `@Cron('0 * * * *')`     |
| Черга `bullmq` + процес-воркер           | Основа rotif у `titan-notifications`       |
| Ручний setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + відстеження стану         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx) та [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Початкове завантаження (Bootstrap).** Обгорніть свій застосунок `express()` в оболонку Application, яка працює паралельно з ним — поступово переносьте кінцеві точки.
2. **Конфігурація + логер.** Замініть зчитування `process.env` та виклики `console.log`. Переваги відчутні одразу (типобезпека + структуровані логи).
3. **Одна кінцева точка.** Оберіть кінцеву точку з низьким ризиком, перетворіть її на `@Service` з `@Public()`. За потреби поставте перед нею тонкий проксі на Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Наскрізна функціональність.** По черзі замініть проміжне ПЗ (автентифікацію, обмеження частоти запитів, метрики) на модулі Titan.
5. **Фонові задачі.** Перенесіть cron та черги до модулів планувальника (scheduler) та сповіщень (notifications).
6. **Повний перехід.** Коли всі кінцеві точки буде перенесено, видаліть проксі Express і використовуйте HTTP-транспорт Netron напряму.

## Що ви отримуєте {#what-you-gain}

- **Валідація, помилки, логування, метрики як першокласні можливості** — а не прикручені нашвидкуруч доповнення.
- **Гнучкість транспорту.** Той самий сервіс працює поверх HTTP, WS, TCP, Unix без переписування обробників.
- **Справжній DI.** Простіше тестування; чистіше розділення відповідальності; контекстні перевизначення для мультитенантних сценаріїв.
- **Зручність експлуатації.** Вбудоване коректне завершення роботи, перевірки працездатності (health probes), кінцева точка метрик, ідентифікатори для трасування.

## Від чого доведеться відмовитися {#what-you-give-up}

- **Відчуття «один файл — один застосунок».** Застосунки Titan мають чітку структуру. Якщо ваш сервіс займає менше ніж 200 рядків на Express, виграш в ергономіці буде незначним.
- **Прямий контроль над циклом запиту/відповіді.** Він знадобиться вам рідко, але якщо все ж буде потрібен (наприклад, для побайтової потокової передачі multipart-завантаження), доведеться використовувати виходи на рівень транспорту.
- **Стиль коду з активним використанням декораторів.** Якщо ваша команда не любить декоратори, Titan може здаватися громіздким.

## Дивіться також {#see-also}

- [Рецепти / Обробник вебхуків](../recipes/webhook-receiver.md) — найближчий прямий аналог невеликого сервісу на Express
- [Концепції / Ментальна модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — лічильники, датчики та гістограми для сервісів, що переходять з `prom-client`
