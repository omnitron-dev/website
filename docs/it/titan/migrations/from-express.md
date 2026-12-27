---
sidebar_position: 3
id: "it/titan/migrations/from-express"
slug: "/it/docs/titan/migrations/from-express"
title: "Da Express"
description: "Migrazione a Titan di un servizio Express in Node.js puro."
locale: "it"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Da Express {#from-express}

I servizi Express tendono a condividere una struttura riconoscibile: un oggetto app, uno stack di middleware, uno o due file di router, una configurazione ad hoc a livello di processo tramite `process.env` e `console.log` per l'osservabilità. Non c'è nulla di sbagliato in tutto questo — Titan si limita a sostituire il cablaggio manuale con un container strutturato.

Lo scopo di questa pagina non è farvi la predica sul perché un framework sia migliore; è mostrarvi il **più piccolo mapping concreto** tra ciò che avete scritto in Express e l'aspetto del suo equivalente in Titan, così da poter decidere se il compromesso valga la pena.

## In sintesi {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| App `express()`                      | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC Netron tramite la `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metodo `@Service` con `@Public()`                    |
| `req.body` / `req.query` / `req.params` | Semplici argomenti del metodo                     |
| `req.headers`                        | `ExecutionContext` RPC (autenticazione, tracing)     |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrato (basato su pino)           |
| `helmet` / `cors` / `compression`    | Opzioni a livello di trasporto o middleware per singolo metodo |
| `joi` / `ajv` / `class-validator`    | Schemi Zod + `@Validate({ input: schema })`          |
| Middleware `error-handler`           | Sottoclassi di `TitanError` (serializzate automaticamente) |
| `node-cron`                          | Decoratore `@Cron(...)` di `titan-scheduler`         |
| `prom-client`                        | Counter / gauge / histogram di `titan-metrics`       |
| `winston-loki` / rotazione dei file  | Transport di logging (configurati in modo dichiarativo) |
| Code `bull` / `bullmq`               | `titan-notifications` (rotif) o `titan-scheduler`    |
| Connessione `redis` manuale          | `titan-redis` (cluster, sentinel, istanze con nome)  |
| Gestori manuali per il graceful shutdown | Ciclo di vita integrato (`OnStop` / `OnDestroy`) |

## Un esempio concreto affiancato {#a-side-by-side-concrete-example}

Supponete di avere un piccolo endpoint REST che crea un utente.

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

Cose che smettete di scrivere manualmente:

- **Parsing del body.** Il livello di trasporto vi consegna argomenti tipizzati.
- **Blocco try/catch per ogni handler.** Lanciate un errore tipizzato; il framework lo serializza sul wire.
- **Mapping degli status code.** `Errors.notFound(...)` / `Errors.validation(...)` portano con sé i rispettivi codici equivalenti HTTP.
- **Gestione di listen / porta.** Configurata in modo dichiarativo sul trasporto Netron.

## Mapping dei middleware {#mapping-middleware}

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

Questi appartengono al **trasporto** HTTP, non al servizio. Configurateli direttamente sul trasporto HTTP di Netron:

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

Titan: abilitate il logger integrato, quindi registrate una funzione middleware di logging delle richieste nella `MiddlewarePipeline` del server HTTP:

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

→ Consultate [Netron / Middleware](../netron/middleware.md) per il contratto completo dei middleware.

## Configurazione {#configuration}

Sostituite le letture ad hoc di `process.env` con uno schema validato. Otterrete type-safety e un'unica fonte di verità.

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

## Logging {#logging}

Abbandonate `console.log` e `winston`:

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

## Graceful shutdown {#graceful-shutdown}

Express richiede gestori manuali per `SIGTERM` / `SIGINT` e l'orchestrazione di `server.close()`. Titan gestisce tutto questo automaticamente:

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

L'`Application` registra i gestori di segnale, attiva `OnStop` → `OnDestroy` in ordine inverso rispetto alle dipendenze e termina in modo pulito.

→ [Application / Arresto](../application/shutdown.md)

## Lavoro in background (cron, code) {#background-work-cron-queues}

| Configurazione Express                   | Equivalente Titan                          |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manuale            | `titan-scheduler` `@Cron('0 * * * *')`     |
| Coda `bullmq` + processo worker          | Backbone rotif di `titan-notifications`    |
| setInterval manuale                      | `@Interval(60_000)`                        |
| `setTimeout` + tracciamento manuale      | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
e [`NotificationsModule`](../modules/notifications.mdx).

## Ordine di migrazione consigliato {#migration-order--recommended}

1. **Bootstrap.** Avvolgete la vostra app `express()` all'interno di una shell Application che viene eseguita in parallelo — spostate gradualmente gli endpoint.
2. **Configurazione + logger.** Sostituite le letture di `process.env` e le chiamate a `console.log`. I vantaggi sono immediati (type-safety + log strutturati).
3. **Un singolo endpoint.** Scegliete un endpoint a basso rischio, convertitelo in un `@Service` con `@Public()`. Se necessario, esponetelo tramite un sottile proxy Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Funzionalità trasversali.** Sostituite i middleware (autenticazione, rate-limit, metriche) con i moduli Titan uno alla volta.
5. **Lavoro in background.** Migrate i job cron / le code verso i moduli scheduler / notifications.
6. **Tagliate il cordone.** Una volta convertiti tutti gli endpoint, eliminate il proxy Express e utilizzate direttamente il trasporto HTTP di Netron.

## Cosa guadagnate {#what-you-gain}

- **Validazione, errori, logging e metriche come elementi di prima classe** — non aggiunti in un secondo momento.
- **Flessibilità di trasporto.** Lo stesso servizio funziona su HTTP, WS, TCP e Unix senza dover riscrivere gli handler.
- **Vera DI.** Test più semplici; separazione delle responsabilità più pulita; override contestuali per scenari multi-tenant.
- **Operabilità.** Graceful shutdown integrato, health probe, endpoint per le metriche e ID tracciabili.

## A cosa rinunciate {#what-you-give-up}

- **La sensazione "un file, un'app".** Le applicazioni Titan sono strutturate. Se il vostro servizio ha meno di 200 righe di Express, il guadagno ergonomico è modesto.
- **Controllo diretto sul ciclo richiesta/risposta.** Ne avrete raramente bisogno, ma qualora accadesse (ad esempio, per lo streaming byte per byte di un upload multipart), dovrete ricorrere alle vie di fuga a livello di trasporto.
- **Stile di codice basato sui decoratori.** Se il vostro team non ama i decoratori, Titan potrebbe risultare pesante.

## Vedi anche {#see-also}

- [Ricette / Ricevitore webhook](../recipes/webhook-receiver.md) — l'analogo più diretto di un piccolo servizio Express
- [Concetti / Modello mentale](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge e histogram per i servizi che migrano da `prom-client`
