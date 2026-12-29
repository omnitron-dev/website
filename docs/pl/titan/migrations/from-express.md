---
sidebar_position: 3
id: "pl/titan/migrations/from-express"
slug: "/pl/docs/titan/migrations/from-express"
title: "Migracja z Express"
description: "Migracja zwykłego serwisu Express w Node do Titan."
locale: "pl"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "324429efd3ca29f4"
---

# Migracja z Express {#from-express}

Serwisy oparte na Express mają zazwyczaj rozpoznawalną strukturę: obiekt
aplikacji, stos middleware, plik lub dwa z routerem, doraźną konfigurację
na poziomie procesu przez `process.env` oraz `console.log` do
obserwowalności. Nie ma w tym nic złego — Titan po prostu zamienia ręczne
spinanie tych elementów na kontener o jasno określonej architekturze.

Celem tej strony nie jest przekonywanie Cię, dlaczego framework jest
lepszy; chodzi o pokazanie **najmniejszego konkretnego mapowania**
między tym, co pisałeś w Express, a tym, jak wygląda jego odpowiednik
w Titan, abyś mógł zdecydować, czy taka zamiana ma sens.

## W skrócie {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| aplikacja `express()`                | `Application.create({ modules: [...] })`             |
| middleware `app.use(mw)`             | Middleware RPC Netron przez `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metoda `@Service` z `@Public()`                      |
| `req.body` / `req.query` / `req.params` | Zwykłe argumenty metody                           |
| `req.headers`                        | Kontekst RPC `ExecutionContext` (uwierzytelnianie, śledzenie) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Wbudowany `LoggerService` (oparty na pino)           |
| `helmet` / `cors` / `compression`    | Opcje na poziomie transportu lub middleware per metoda |
| `joi` / `ajv` / `class-validator`    | Schematy Zod + `@Validate({ input: schema })`        |
| middleware `error-handler`           | Podklasy `TitanError` (automatycznie serializowane)  |
| `node-cron`                          | Dekorator `@Cron(...)` z `titan-scheduler`           |
| `prom-client`                        | Liczniki / wskaźniki / histogramy `titan-metrics`    |
| `winston-loki` / rotacja plików      | Transporty loggera (konfigurowane deklaratywnie)     |
| kolejki `bull` / `bullmq`            | `titan-notifications` (rotif) lub `titan-scheduler`  |
| Ręczne połączenie `redis`            | `titan-redis` (klastry, sentinel, nazwane instancje) |
| Ręczna obsługa graceful shutdown     | Wbudowany cykl życia (`OnDestroy` na providerach, `onStop` w `@Module` / `app.onStop`) |

## Konkretny przykład porównawczy {#a-side-by-side-concrete-example}

Załóżmy, że masz mały endpoint REST tworzący użytkownika.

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

Rzeczy, których przestajesz pisać samodzielnie:

- **Parsowanie body.** Warstwa transportu przekazuje Ci typowane argumenty.
- **Bloki try/catch w każdym handlerze.** Rzucasz typowany błąd, a framework
  serializuje go w warstwie komunikacji.
- **Mapowanie kodów statusu.** `Errors.notFound(...)` / `Errors.validation(...)`
  niosą ze sobą własne kody będące odpowiednikami kodów HTTP.
- **Zarządzanie nasłuchem / portem.** Konfigurowane deklaratywnie w
  transporcie Netron.

## Mapowanie middleware {#mapping-middleware}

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

### CORS / Helmet / Compression {#cors--helmet--compression}

Należą one do **transportu** HTTP, a nie do serwisu. Skonfiguruj je
bezpośrednio w transporcie HTTP Netron:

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

Titan: włącz wbudowany logger, a następnie zarejestruj funkcję middleware
logującą żądania w `MiddlewarePipeline` serwera HTTP:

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

→ Zobacz [Netron / Middleware](../netron/middleware.md), aby poznać
pełny kontrakt middleware.

## Konfiguracja {#configuration}

Zastąp doraźne odczyty `process.env` walidowanym schematem. Zyskujesz
bezpieczeństwo typów oraz jedno źródło prawdy.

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

Porzuć `console.log` i `winston`:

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

## Graceful shutdown {#graceful-shutdown}

Express wymaga ręcznych handlerów `SIGTERM` / `SIGINT` oraz
orkiestracji `server.close()`. Titan obsługuje to automatycznie:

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

`Application` rejestruje handlery sygnałów, uruchamia hooki `app.onStop()`
oraz `onStop` modułów, zwalnia zasoby providerów przez `onDestroy()` i
kończy działanie w kontrolowany sposób.

→ [Application / Zamykanie](../application/shutdown.md)

## Praca w tle (cron, kolejki) {#background-work-cron-queues}

| Konfiguracja w Express                   | Odpowiednik w Titan                        |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + ręczny handler             | `titan-scheduler` `@Cron('0 * * * *')`     |
| kolejka `bullmq` + proces workera        | szkielet rotif w `titan-notifications`     |
| Ręczny `setInterval`                     | `@Interval(60_000)`                        |
| `setTimeout` + ręczne śledzenie stanu    | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
oraz [`NotificationsModule`](../modules/notifications.mdx).

## Zalecana kolejność migracji {#migration-order--recommended}

1. **Inicjalizacja.** Opakuj swoją aplikację `express()` w powłokę
   Application działającą równolegle z nią — stopniowo przenoś kolejne
   endpointy.
2. **Konfiguracja + logger.** Zastąp odczyty `process.env` oraz wywołania
   `console.log`. Korzyści są natychmiastowe (bezpieczeństwo typów +
   ustrukturyzowane logi).
3. **Jeden endpoint.** Wybierz endpoint niskiego ryzyka, przekonwertuj go
   na `@Service` z `@Public()`. W razie potrzeby wystaw go przez cienkie
   proxy Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Zagadnienia przekrojowe.** Zastępuj middleware (uwierzytelnianie,
   rate-limit, metryki) modułami Titan po jednym na raz.
5. **Praca w tle.** Przenieś zadania cron / kolejki do modułów
   harmonogramu / powiadomień.
6. **Odcięcie Express.** Gdy wszystkie endpointy zostaną przeniesione, usuń
   proxy Express i korzystaj bezpośrednio z transportu HTTP Netron.

## Co zyskujesz {#what-you-gain}

- **Walidację, błędy, logowanie i metryki jako elementy pierwszej klasy** —
  a nie doklejone na doczepkę.
- **Elastyczność transportu.** Ten sam serwis działa przez HTTP, WS, TCP
  i Unix bez przepisywania handlerów.
- **Prawdziwe DI.** Łatwiejsze testy, czystszy podział odpowiedzialności,
  kontekstowe nadpisania dla scenariuszy multi-tenant.
- **Operacyjność.** Wbudowany graceful shutdown, sondy kondycji (health
  probes), endpoint metryk i identyfikatory śledzenia.

## Z czego rezygnujesz {#what-you-give-up}

- **Poczucia „jeden plik, jedna aplikacja”.** Aplikacje Titan mają
  określoną strukturę. Jeśli Twój serwis ma < 200 linii w Express, zysk
  ergonomiczny jest niewielki.
- **Bezpośredniej kontroli nad cyklem żądania i odpowiedzi.** Rzadko
  będziesz jej potrzebować, ale gdy zajdzie taka potrzeba (np. strumieniowe
  przesyłanie uploadu multipart bajt po bajcie), sięgasz po mechanizmy
  poziomu transportu.
- **Stylu kodu opartego na dekoratorach.** Jeśli Twój zespół nie przepada
  za dekoratorami, Titan może wydawać się ciężki.

## Zobacz także {#see-also}

- [Przepisy / Odbiornik webhooków](../recipes/webhook-receiver.md) —
  najbliższy bezpośredni odpowiednik małego serwisu Express
- [Koncepcje / Model mentalny](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — liczniki, wskaźniki i histogramy dla serwisów migrujących z `prom-client`
