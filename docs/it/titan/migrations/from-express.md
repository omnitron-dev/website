---
sidebar_position: 3
id: "it/titan/migrations/from-express"
slug: "/it/docs/titan/migrations/from-express"
title: "Da Express"
description: "Migrazione a Titan di un servizio Express su Node puro."
locale: "it"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Da Express {#from-express}

I servizi Express tendono a condividere una struttura riconoscibile: un oggetto
app, uno stack di middleware, uno o due file di router, configurazione ad-hoc
a livello di processo tramite `process.env` e `console.log` per
l'osservabilità. Niente di tutto questo è sbagliato — Titan semplicemente sostituisce il
cablaggio manuale con un container strutturato e opinionated.

Lo scopo di questa pagina non è farvi una lezione sul perché un framework
sia migliore; è mostrarvi la **mappatura concreta più essenziale** tra ciò
che avete scritto in Express e come appare il suo equivalente in Titan, così
potrete valutare se il cambio vale la pena.

## Panoramica rapida {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| App `express()`                      | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC Netron tramite la `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metodo `@Service` con `@Public()`                    |
| `req.body` / `req.query` / `req.params` | Semplici argomenti del metodo                     |
| `req.headers`                        | `ExecutionContext` RPC (autenticazione, tracciamento) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrato (basato su pino)           |
| `helmet` / `cors` / `compression`    | Opzioni a livello di trasporto o middleware per singolo metodo |
| `joi` / `ajv` / `class-validator`    | Schemi Zod + `@Contract(...)` a livello di classe (validazione automatica degli input RPC) oppure `@Validate` con `ValidationMiddleware` |
| Middleware `error-handler`           | Sottoclassi di `TitanError` (serializzate automaticamente) |
| `node-cron`                          | Decoratore `@Cron(...)` di `titan-scheduler`         |
| `prom-client`                        | Counter, gauge e histogram di `titan-metrics`        |
| `winston-loki` / rotazione dei file  | Transport del logger (configurati in modo dichiarativo) |
| Code `bull` / `bullmq`               | `titan-notifications` (rotif) o `titan-scheduler`    |
| Connessione manuale a `redis`        | `titan-redis` (cluster, sentinel, istanze con nome)  |
| Gestori manuali per il graceful shutdown | Ciclo di vita integrato (`OnDestroy` sui provider, `onStop` su `@Module` / `app.onStop`) |

## Un esempio concreto affiancato {#a-side-by-side-concrete-example}

Supponiamo di avere un piccolo endpoint REST che crea un utente.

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

Cose che smettete di scrivere manualmente:

- **Parsing del body.** Il livello di trasporto vi passa argomenti tipizzati.
- **Try/catch per ogni handler.** Lanciate un errore tipizzato; il framework
  lo serializza sulla rete.
- **Mappatura degli status code.** `Errors.notFound(...)` / `Errors.validation(...)`
  portano già con sé i rispettivi codici HTTP equivalenti.
- **Gestione di listen e porte.** Configurata in modo dichiarativo sul
  trasporto Netron.

## Mappatura dei middleware {#mapping-middleware}

### Autenticazione {#authentication}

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

### CORS / Helmet / Compressione {#cors--helmet--compression}

Queste funzionalità appartengono al **trasporto** HTTP, non al servizio. Configuratele
direttamente sul trasporto HTTP di Netron:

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

### Logging delle richieste {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: abilitate il logger integrato, quindi registrate una funzione middleware
di logging delle richieste nella `MiddlewarePipeline` del server HTTP:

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

→ Consultate [Netron / Middleware](../netron/middleware.md) per il
contratto completo dei middleware.

## Configurazione {#configuration}

Sostituite le letture ad-hoc di `process.env` con uno schema validato. Ottenete
type-safety e un'unica fonte di verità.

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

## Logging {#logging}

Abbandonate `console.log` e `winston`:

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

## Arresto controllato {#graceful-shutdown}

Express richiede gestori manuali per `SIGTERM` / `SIGINT` e
l'orchestrazione di `server.close()`. Titan gestisce tutto automaticamente:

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

`Application` registra i gestori dei segnali, esegue `app.onStop()` e
gli hook `onStop` dei moduli, rilascia i provider tramite `onDestroy()` ed esce
in modo pulito.

→ [Applicazione / Arresto](../application/shutdown.md)

## Lavoro in background (cron, code) {#background-work-cron-queues}

| Configurazione Express                   | Equivalente in Titan                       |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + gestore manuale            | `@Cron('0 * * * *')` di `titan-scheduler`  |
| Coda `bullmq` + processo worker          | Dorsale rotif di `titan-notifications`     |
| `setInterval` manuale                    | `@Interval(60_000)`                        |
| `setTimeout` + gestione manuale dello stato | `@Timeout(5_000)`                       |

→ [`SchedulerModule`](../modules/scheduler.mdx)
e [`NotificationsModule`](../modules/notifications.mdx).

## Ordine di migrazione consigliato {#migration-order--recommended}

1. **Bootstrap.** Avvolgete la vostra app `express()` all'interno di uno shell
   `Application` che gira in parallelo — spostate gradualmente gli endpoint.
2. **Config + logger.** Sostituite le letture di `process.env` e le chiamate
   a `console.log`. I vantaggi sono immediati (type-safety + log
   strutturati).
3. **Un endpoint.** Scegliete un endpoint a basso rischio, convertitelo in un
   `@Service` con `@Public()`. Metteteci davanti un sottile proxy Express
   se necessario:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Funzionalità trasversali.** Sostituite i middleware (autenticazione, rate-limit,
   metriche) con i moduli Titan uno alla volta.
5. **Lavoro in background.** Migrate cron e code verso i moduli scheduler e
   notifications.
6. **Tagliate il cordone.** Una volta convertiti tutti gli endpoint, rimuovete il
   proxy Express e usate direttamente il trasporto HTTP di Netron.

## Cosa si guadagna {#what-you-gain}

- **Validazione, errori, logging e metriche come cittadini di prima classe** — non
  aggiunti a posteriori.
- **Flessibilità del trasporto.** Lo stesso servizio funziona su HTTP, WS,
  TCP e Unix senza riscrivere gli handler.
- **Vera Dependency Injection.** Test più semplici; separazione delle responsabilità più netta;
  override contestuali per scenari multi-tenant.
- **Operabilità.** Graceful shutdown integrato, probe di salute,
  endpoint per le metriche, ID tracciabili.

## A cosa si rinuncia {#what-you-give-up}

- **La sensazione "un file, un'app".** Le applicazioni Titan sono
  strutturate. Se il vostro servizio è inferiore a 200 righe di Express, il
  guadagno ergonomico è modesto.
- **Controllo diretto sul ciclo richiesta/risposta.** Ne avrete bisogno
  raramente, ma se dovesse servire (es. streaming byte-per-byte di un upload
  multipart), dovrete ricorrere a soluzioni a livello di trasporto.
- **Stile di codice basato sui decoratori.** Se il vostro team è contrario ai decoratori,
  Titan risulterà pesante.

## Vedi anche {#see-also}

- [Ricette / Ricevitore webhook](../recipes/webhook-receiver.md) —
  l'analogo diretto più vicino a un piccolo servizio Express
- [Concetti / Modello mentale](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge e histogram per servizi in migrazione da `prom-client`
