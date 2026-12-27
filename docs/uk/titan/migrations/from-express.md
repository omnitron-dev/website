---
sidebar_position: 3
id: "uk/titan/migrations/from-express"
slug: "/uk/docs/titan/migrations/from-express"
title: "Перехід з Express"
description: "Міграція сервісу на чистому Node.js та Express до Titan."
locale: "uk"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Перехід з Express {#from-express}

Сервіси на Express зазвичай мають упізнавану структуру: об'єкт застосунку, стек проміжного ПЗ, файл або два маршрутизатора, ситуативна конфігурація на рівні процесу через `process.env` та `console.log` для спостережуваності. У цьому немає нічого поганого — Titan просто замінює ручне зв'язування на структурований контейнер із чіткими принципами.

Мета цієї сторінки — не читати вам лекції про те, чому фреймворк кращий; вона полягає в тому, щоб показати вам **найменше конкретне зіставлення** між тим, що ви писали на Express, і тим, як виглядає його еквівалент у Titan, щоб ви могли вирішити, чи вартий такий перехід зусиль.

## Короткий огляд {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Застосунок `express()`               | `Application.create({ modules: [...] })`             |
| Проміжне ПЗ `app.use(mw)`            | Проміжне ПЗ Netron RPC через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` з `@Public()`                       |
| `req.body` / `req.query` / `req.params` | Звичайні аргументи методу                         |
| `req.headers`                        | RPC `ExecutionContext` (автентифікація, трасування)  |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Вбудований `LoggerService` (під капотом pino)        |
| `helmet` / `cors` / `compression`    | Параметри рівня транспорту або проміжне ПЗ для окремого методу |
| `joi` / `ajv` / `class-validator`    | Схеми Zod + `@Validate({ input: schema })`           |
| Проміжне ПЗ `error-handler`          | Підкласи `TitanError` (автоматично серіалізуються)   |
| `node-cron`                          | Декоратор `@Cron(...)` із `titan-scheduler`          |
| `prom-client`                        | Лічильники / гейджі / гістограми `titan-metrics`     |
| `winston-loki` / ротація файлів      | Транспорти логера (налаштовуються декларативно)      |
| Черги `bull` / `bullmq`              | `titan-notifications` (rotif) або `titan-scheduler`  |
| Ручне підключення `redis`            | `titan-redis` (кластери, sentinel, іменовані екземпляри) |
| Ручні обробники плавного завершення роботи | Вбудований життєвий цикл (`OnStop` / `OnDestroy`) |

## Конкретний приклад порівняння {#a-side-by-side-concrete-example}

Припустімо, у вас є невеликий REST-ендпоїнт, який створює користувача.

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

Речі, які вам більше не потрібно писати самостійно:

- **Розбір тіла запиту.** Транспортний рівень передає вам типізовані аргументи.
- **Блоки try/catch у кожному обробнику.** Викидайте типізовану помилку; фреймворк сам серіалізує її для передачі мережею.
- **Зіставлення кодів стану.** `Errors.notFound(...)` / `Errors.validation(...)` уже містять відповідні еквівалентні HTTP-коди.
- **Керування прослуховуванням і портами.** Налаштовується декларативно на транспорті Netron.

## Зіставлення проміжного ПЗ {#mapping-middleware}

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

Ці параметри належать до HTTP-**транспорту**, а не до сервісу. Налаштовуйте їх безпосередньо на HTTP-транспорті Netron:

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

→ Див. [Netron / Проміжне ПЗ](../netron/middleware.md), щоб ознайомитися з повним контрактом проміжного ПЗ.

## Конфігурація {#configuration}

Замініть ситуативне читання `process.env` на валідовану схему. Ви отримаєте типобезпеку та єдине джерело правди.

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

## Логування {#logging}

Відмовтеся від `console.log` і `winston`:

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

## Плавне завершення роботи {#graceful-shutdown}

Express потребує ручних обробників `SIGTERM` / `SIGINT` і координації викликів `server.close()`. Titan робить це автоматично:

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

`Application` реєструє обробники сигналів, викликає `OnStop` → `OnDestroy` у зворотному порядку залежностей і коректно завершує роботу.

→ [Application / Завершення роботи](../application/shutdown.md)

## Фонові задачі (cron, черги) {#background-work-cron-queues}

| Налаштування в Express                   | Еквівалент у Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручний обробник            | `@Cron('0 * * * *')` із `titan-scheduler`  |
| Черга `bullmq` + процес-воркер           | Магістраль rotif у `titan-notifications`   |
| Ручний setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + відстеження стану         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
та [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Початкове завантаження.** Обгорніть ваш застосунок `express()` в оболонку Application, яка працює поруч із ним, і поступово переносьте ендпоїнти.
2. **Конфігурація та логер.** Замініть читання `process.env` та виклики `console.log`. Переваги відчутні одразу (типобезпека + структуровані логи).
3. **Один ендпоїнт.** Оберіть ендпоїнт із низьким ризиком, перетворіть його на `@Service` із `@Public()`. За потреби поставте перед ним тонкий проксі на Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Наскрізна функціональність.** Поступово замінюйте проміжне ПЗ (автентифікація, обмеження частоти запитів, метрики) модулями Titan по одному.
5. **Фонові задачі.** Перенесіть cron-задачі та черги до модулів планувальника та сповіщень.
6. **Остаточний перехід.** Коли всі ендпоїнти буде перенесено, видаліть проксі Express і використовуйте HTTP-транспорт Netron напряму.

## Що ви отримуєте {#what-you-gain}

- **Валідація, помилки, логування та метрики як першокласні можливості**, а не прикручені збоку доповнення.
- **Гнучкість транспорту.** Один і той самий сервіс працює через HTTP, WS, TCP та Unix без переписування обробників.
- **Справжнє впровадження залежностей (DI).** Простіше тестування; чистіше розділення відповідальностей; контекстні перевизначення для мультитенантних сценаріїв.
- **Зручність експлуатації.** Вбудоване плавне завершення роботи, перевірки працездатності, ендпоїнт метрик, ідентифікатори для трасування.

## Від чого ви відмовляєтеся {#what-you-give-up}

- **Відчуття «один файл — один застосунок».** Застосунки Titan мають чітку структуру. Якщо ваш сервіс на Express займає менш як 200 рядків, виграш у зручності буде незначним.
- **Прямий контроль над циклом запит/відповідь.** Він знадобиться вам рідко, але якщо все ж буде потрібен (наприклад, для побайтової потокової передачі multipart-завантаження), доведеться звертатися до механізмів рівня транспорту.
- **Стиль коду з активним використанням декораторів.** Якщо ваша команда не любить декоратори, Titan здаватиметься громіздким.

## Дивіться також {#see-also}

- [Рецепти / Отримувач вебхуків](../recipes/webhook-receiver.md) — найближчий прямий аналог невеликого сервісу на Express
- [Концепції / Ментальна модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — лічильники, гейджі та гістограми для сервісів, що мігрують із `prom-client`
