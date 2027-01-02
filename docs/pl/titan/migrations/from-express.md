---
sidebar_position: 3
id: "pl/titan/migrations/from-express"
slug: "/pl/docs/titan/migrations/from-express"
title: "Migracja z Express"
description: "Migracja zwykłej usługi Express w Node do Titan."
locale: "pl"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Migracja z Express {#from-express}

Usługi w Express mają zazwyczaj rozpoznawalną strukturę: obiekt aplikacji, stos middleware, plik lub dwa z routerami, doraźna konfiguracja na poziomie procesu przez `process.env` oraz `console.log` do obserwowalności. Nie ma w tym nic złego — Titan po prostu zamienia ręczne łączenie komponentów na kontener o jasno określonej konwencji.

Celem tej strony nie jest prawienie wykładów o wyższości frameworka, lecz pokazanie **najmniejszego konkretnego odwzorowania** między tym, co pisałeś w Express, a jego odpowiednikiem w Titan, abyś mógł ocenić, czy taka zamiana jest warta zachodu.

## W skrócie {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| aplikacja `express()`                | `Application.create({ modules: [...] })`             |
| middleware `app.use(mw)`             | Middleware Netron RPC przez HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | metoda `@Service` z dekoratorem `@Public()`          |
| `req.body` / `req.query` / `req.params` | zwykłe argumenty metody                           |
| `req.headers`                        | kontekst RPC `ExecutionContext` (uwierzytelnianie, śledzenie) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | wbudowany `LoggerService` (oparty na pino)           |
| `helmet` / `cors` / `compression`    | opcje na poziomie transportu lub middleware dla pojedynczej metody |
| `joi` / `ajv` / `class-validator`    | schematy Zod + `@Contract(...)` na poziomie klasy (automatyczna walidacja danych wejściowych RPC) lub `@Validate` z `ValidationMiddleware` |
| middleware `error-handler`           | podklasy `TitanError` (serializowane automatycznie)  |
| `node-cron`                          | dekorator `@Cron(...)` z `titan-scheduler`           |
| `prom-client`                        | liczniki / wskaźniki / histogramy w `titan-metrics`  |
| `winston-loki` / rotacja plików      | transporty loggera (konfigurowane deklaratywnie)     |
| kolejki `bull` / `bullmq`            | `titan-notifications` (rotif) lub `titan-scheduler`  |
| ręczne połączenie `redis`            | `titan-redis` (klastry, sentinel, nazwane instancje) |
| ręczna obsługa łagodnego zamykania   | wbudowany cykl życia (`OnDestroy` dla providerów, `onStop` w `@Module` / `app.onStop`) |

## Konkretny przykład porównawczy {#a-side-by-side-concrete-example}

Załóżmy, że masz prosty endpoint REST tworzący użytkownika.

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

Rzeczy, których przestajesz pisać samodzielnie:

- **Parsowanie body.** Warstwa transportu przekazuje Ci typowane argumenty.
- **Bloki try/catch w każdym handlerze.** Rzucasz typowany błąd, a framework serializuje go po stronie sieciowej.
- **Mapowanie kodów statusu.** `Errors.notFound(...)` / `Errors.validation(...)` niosą własne odpowiedniki kodów HTTP.
- **Zarządzanie nasłuchiwaniem / portem.** Konfigurowane deklaratywnie w transporcie Netron.

## Odwzorowanie middleware {#mapping-middleware}

### Uwierzytelnianie {#authentication}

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

### CORS / Helmet / Kompresja {#cors--helmet--compression}

Należą one do **transportu** HTTP, a nie do samej usługi. Konfiguruje się je bezpośrednio w transporcie HTTP Netron:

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

### Logowanie żądań {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: włącz wbudowany logger, a następnie zarejestruj funkcję middleware logującą żądania w `MiddlewarePipeline` serwera HTTP:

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

→ Zobacz [Netron / Middleware](../netron/middleware.md), aby poznać pełny kontrakt middleware.

## Konfiguracja {#configuration}

Zastąp doraźne odczyty `process.env` walidowanym schematem. Zyskujesz bezpieczeństwo typów i jedno źródło prawdy.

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

## Logowanie {#logging}

Porzuć `console.log` i bibliotekę `winston`:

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

## Łagodne zamykanie {#graceful-shutdown}

Express wymaga ręcznych handlerów `SIGTERM` / `SIGINT` i orkiestracji `server.close()`. Titan obsługuje to automatycznie:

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

`Application` rejestruje obsługę sygnałów, uruchamia hooki `app.onStop()`, zwalnia zasoby providerów przez `onDestroy()`, uruchamia hooki `onStop` modułów w odwrotnej kolejności zależności i czysto kończy działanie.

→ [Aplikacja / Zamykanie](../application/shutdown.md)

## Zadania w tle (cron, kolejki) {#background-work-cron-queues}

| Konfiguracja w Express                   | Odpowiednik w Titan                        |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ręczny handler             | `titan-scheduler` `@Cron('0 * * * *')`     |
| kolejka `bullmq` + proces workera        | szkielet rotif w `titan-notifications`     |
| ręczny setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + zarządzanie stanem        | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
oraz [`NotificationsModule`](../modules/notifications.mdx).

## Zalecana kolejność migracji {#migration-order--recommended}

1. **Inicjalizacja.** Opakuj swoją aplikację `express()` w powłokę Application działającą równolegle z nią — stopniowo przenoś kolejne endpointy.
2. **Konfiguracja + logger.** Zastąp odczyty `process.env` oraz wywołania `console.log`. Korzyści są natychmiastowe (bezpieczeństwo typów + logi strukturalne).
3. **Jeden endpoint.** Wybierz endpoint niskiego ryzyka i przekonwertuj go na `@Service` z `@Public()`. W razie potrzeby wystaw go przez cienkie proxy w Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Zagadnienia przekrojowe.** Zastępuj middleware (uwierzytelnianie, ograniczanie liczby żądań, metryki) modułami Titan po kolei.
5. **Zadania w tle.** Przenieś zadania cron / kolejki do modułów schedulera / powiadomień.
6. **Odcięcie.** Gdy wszystkie endpointy zostaną już przeniesione, usuń proxy Express i używaj bezpośrednio transportu HTTP Netron.

## Co zyskujesz {#what-you-gain}

- **Walidacja, błędy, logowanie i metryki jako mechanizmy pierwszej klasy** — a nie doklejone rozwiązania.
- **Elastyczność transportu.** Ta sama usługa działa przez HTTP, WS, TCP i Unix bez przepisywania handlerów.
- **Prawdziwe DI.** Łatwiejsze testy, czystsza separacja odpowiedzialności oraz nadpisania kontekstowe w scenariuszach multi-tenant.
- **Operacyjność.** Wbudowane łagodne zamykanie, sondy kondycji, endpoint metryk oraz identyfikatory śledzenia.

## Z czego rezygnujesz {#what-you-give-up}

- **Poczucie „jeden plik, jedna aplikacja”.** Aplikacje Titan mają określoną strukturę. Jeśli Twoja usługa ma poniżej 200 linii kodu w Express, zysk ergonomiczny jest niewielki.
- **Bezpośrednia kontrola nad cyklem żądanie/odpowiedź.** Rzadko będzie Ci potrzebna, ale jeśli zajdzie taka potrzeba (np. strumieniowanie przesyłania multipart bajt po bajcie), sięgasz po obejścia na poziomie transportu.
- **Styl kodu oparty na dekoratorach.** Jeśli Twój zespół nie przepada za dekoratorami, Titan może sprawiać wrażenie ciężkiego.

## Zobacz także {#see-also}

- [Przepisy / Odbiornik webhooków](../recipes/webhook-receiver.md) — najbliższy bezpośredni odpowiednik małej usługi Express
- [Koncepcje / Model mentalny](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — liczniki, wskaźniki i histogramy dla usług migrujących z `prom-client`
