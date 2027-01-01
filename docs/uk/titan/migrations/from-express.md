---
sidebar_position: 3
id: "uk/titan/migrations/from-express"
slug: "/uk/docs/titan/migrations/from-express"
title: "Перехід з Express"
description: "Міграція звичайного Node.js-сервісу на Express до Titan."
locale: "uk"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Перехід з Express {#from-express}

Сервіси на Express зазвичай мають впізнавану структуру: об'єкт застосунку, стек проміжного ПЗ (middleware), один-два файли маршрутизатора, ситуативну конфігурацію на рівні процесу через `process.env` та `console.log` для спостережуваності. У цьому немає нічого поганого — Titan просто замінює ручне зв'язування компонентів на продуманий контейнер.

Мета цієї сторінки — не читати вам лекцію про те, чому фреймворк кращий, а показати **мінімальне конкретне зіставлення** між тим, що ви писали в Express, і тим, як його еквівалент виглядає в Titan, щоб ви могли вирішити, чи вартий такий перехід зусиль.

## Стислий огляд {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Застосунок `express()`               | `Application.create({ modules: [...] })`             |
| Проміжне ПЗ `app.use(mw)`            | Проміжне ПЗ Netron RPC через HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Метод `@Service` із `@Public()`                      |
| `req.body` / `req.query` / `req.params` | Звичайні аргументи методу                         |
| `req.headers`                        | Контекст виконання RPC `ExecutionContext` (автентифікація, трасування) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Вбудований `LoggerService` (під капотом — pino)      |
| `helmet` / `cors` / `compression`    | Параметри рівня транспорту або проміжне ПЗ для окремих методів |
| `joi` / `ajv` / `class-validator`    | Схеми Zod + `@Contract(...)` на рівні класу (автоматична валідація вхідних даних RPC) або `@Validate` з `ValidationMiddleware` |
| Проміжне ПЗ `error-handler`          | Підкласи `TitanError` (автоматично серіалізуються)   |
| `node-cron`                          | Декоратор `@Cron(...)` із `titan-scheduler`          |
| `prom-client`                        | Лічильники / датчики / гістограми `titan-metrics`    |
| `winston-loki` / ротація файлів      | Транспорти логера (налаштовуються декларативно)      |
| Черги `bull` / `bullmq`              | `titan-notifications` (rotif) або `titan-scheduler`  |
| Ручне підключення `redis`            | `titan-redis` (кластери, sentinel, іменовані екземпляри) |
| Ручні обробники коректного завершення роботи | Вбудований життєвий цикл (`OnDestroy` у провайдерах, `onStop` у `@Module` / `app.onStop`) |

## Конкретний приклад пліч-о-пліч {#a-side-by-side-concrete-example}

Припустімо, у вас є невеликий REST-ендпоінт, який створює користувача.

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

Речі, які ви більше не пишете вручну:

- **Розбір тіла запиту.** Транспортний рівень передає вам типізовані аргументи.
- **Try/catch у кожному обробнику.** Викиньте типізовану помилку — фреймворк сам серіалізує її для передачі мережею.
- **Зіставлення кодів стану.** `Errors.notFound(...)` / `Errors.validation(...)` уже містять відповідні HTTP-коди.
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

### CORS / Helmet / стиснення {#cors--helmet--compression}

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

→ Повний контракт проміжного ПЗ дивіться в розділі [Netron / Проміжне ПЗ](../netron/middleware.md).

## Конфігурація {#configuration}

Замініть ситуативне читання `process.env` на провалідовану схему. Ви отримаєте типобезпечність і єдине джерело правди.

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

Відмовтеся від `console.log` і `winston`:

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

Express вимагає ручних обробників `SIGTERM` / `SIGINT` та координації `server.close()`. Titan робить це автоматично:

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

`Application` реєструє обробники сигналів, запускає `app.onStop()` і хуки `onStop` модулів, звільняє провайдери через `onDestroy()` та коректно завершує роботу.

→ [Застосунок / Завершення роботи](../application/shutdown.md)

## Фонові завдання (cron, черги) {#background-work-cron-queues}

| Конфігурація Express                     | Еквівалент у Titan                         |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ручний обробник            | `titan-scheduler` `@Cron('0 * * * *')`     |
| Черга `bullmq` + воркер-процес           | `titan-notifications` на базі rotif        |
| Ручний setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + облік стану               | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
та [`NotificationsModule`](../modules/notifications.mdx).

## Рекомендований порядок міграції {#migration-order--recommended}

1. **Початкове налаштування.** Обгорніть ваш застосунок `express()` в оболонку `Application`, яка працює паралельно з ним — поступово переносьте ендпоінти.
2. **Конфігурація + логер.** Замініть читання `process.env` і виклики `console.log`. Переваги відчутні одразу (типобезпечність + структуровані логи).
3. **Один ендпоінт.** Оберіть ендпоінт із низьким ризиком, перетворіть його на `@Service` з `@Public()`. За потреби поставте перед ним тонкий Express-проксі:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Наскрізні аспекти.** Поступово, по одному, замініть проміжне ПЗ (автентифікацію, обмеження частоти запитів, метрики) модулями Titan.
5. **Фонові завдання.** Перенесіть cron і черги до модулів планувальника (`scheduler`) та сповіщень (`notifications`).
6. **Остаточний перехід.** Коли всі ендпоінти буде перенесено, приберіть Express-проксі й використовуйте HTTP-транспорт Netron напряму.

## Що ви отримуєте {#what-you-gain}

- **Валідація, помилки, логування, метрики як першокласні можливості** — а не прикручені збоку надбудови.
- **Гнучкість транспорту.** Той самий сервіс працює через HTTP, WS, TCP і Unix без переписування обробників.
- **Справжнє впровадження залежностей (DI).** Простіші тести; чіткіше розділення відповідальності; контекстні перевизначення для мультитенантних сценаріїв.
- **Зручність експлуатації.** Вбудоване коректне завершення роботи, перевірки справності (health probes), ендпоінт метрик, ідентифікатори трасування.

## Від чого ви відмовляєтеся {#what-you-give-up}

- **Відчуття «один файл — один застосунок».** Застосунки Titan мають чітку структуру. Якщо ваш сервіс займає менше ніж 200 рядків на Express, виграш в ергономіці буде помірним.
- **Прямий контроль над циклом запиту/відповіді.** Він знадобиться вам рідко, але якщо це станеться (наприклад, для побайтової потокової передачі multipart-завантаження), доведеться скористатися обхідними механізмами рівня транспорту.
- **Стиль коду з активним використанням декораторів.** Якщо ваша команда не любить декоратори, Titan може здатися важкуватим.

## Дивіться також {#see-also}

- [Рецепти / Приймач вебхуків](../recipes/webhook-receiver.md) —
  найближчий прямий аналог невеликого сервісу на Express
- [Концепції / Ментальна модель](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — лічильники, датчики та гістограми для сервісів, що мігрують з `prom-client`
