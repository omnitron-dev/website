---
sidebar_position: 3
id: "it/titan/migrations/from-express"
slug: "/it/docs/titan/migrations/from-express"
title: "Da Express"
description: "Migrazione di un servizio Express in Node puro a Titan."
locale: "it"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Da Express {#from-express}

I servizi Express tendono a condividere una struttura riconoscibile: un oggetto
app, una pila di middleware, uno o due file di router, configurazione ad-hoc
a livello di processo tramite `process.env` e `console.log` per l'osservabilità.
Nulla di tutto ciò è sbagliato — Titan sostituisce semplicemente il cablaggio
manuale con un container opinabile e strutturato.

Lo scopo di questa pagina non è farti una predica sul perché un framework sia
migliore; è mostrarti la **mappatura concreta minima** tra ciò che scrivevi in
Express e il suo equivalente in Titan, così da poter decidere se il compromesso
vale la pena.

## A colpo d'occhio {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| app `express()`                      | `Application.create({ modules: [...] })`             |
| middleware `app.use(mw)`             | Middleware RPC Netron tramite `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metodo `@Service` con `@Public()`                    |
| `req.body` / `req.query` / `req.params` | Semplici argomenti di metodo                      |
| `req.headers`                        | `ExecutionContext` RPC (auth, tracing)               |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrato (basato su pino)           |
| `helmet` / `cors` / `compression`    | Opzioni a livello di trasporto o middleware per metodo |
| `joi` / `ajv` / `class-validator`    | Schemi Zod + `@Contract(...)` a livello di classe (validazione automatica input RPC) o `@Validate` con `ValidationMiddleware` |
| middleware `error-handler`           | Sottoclassi di `TitanError` (serializzate automaticamente) |
| `node-cron`                          | Decoratore `@Cron(...)` di `titan-scheduler`         |
| `prom-client`                        | Contatori / gauge / istogrammi di `titan-metrics`    |
| `winston-loki` / rotazione file      | Trasporti del logger (configurati in modo dichiarativo) |
| code `bull` / `bullmq`               | `titan-notifications` (rotif) o `titan-scheduler`    |
| connessione `redis` manuale          | `titan-redis` (cluster, sentinel, istanze nominate)  |
| handler manuali per graceful shutdown | Ciclo di vita integrato (`OnDestroy` sui provider, `onStop` su `@Module` / `app.onStop`) |

## Un esempio concreto fianco a fianco {#a-side-by-side-concrete-example}

Supponi di avere un piccolo endpoint REST che crea un utente.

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

Cose che smetti di scrivere manualmente:

- **Parsing del body.** Il livello di trasporto ti passa argomenti tipizzati.
- **Try/catch per ogni handler.** Lancia un errore tipizzato; il framework lo
  serializza sul canale di trasporto.
- **Mappatura dei codici di stato.** `Errors.notFound(...)` / `Errors.validation(...)`
  portano con sé i relativi codici HTTP equivalenti.
- **Gestione di listen / porta.** Configurata in modo dichiarativo sul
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

Questi appartengono al **trasporto** HTTP, non al servizio. Configurali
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

Titan: abilita il logger integrato, quindi registra una funzione middleware di
logging delle richieste nella `MiddlewarePipeline` del server HTTP:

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

→ Consulta [Netron / Middleware](../netron/middleware.md) per il
contratto completo dei middleware.

## Configurazione {#configuration}

Sostituisci le letture ad-hoc di `process.env` con uno schema validato. Ottieni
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

Abbandona `console.log` e `winston`:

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

Express richiede handler manuali per `SIGTERM` / `SIGINT` e l'orchestrazione di
`server.close()`. Titan gestisce tutto questo automaticamente:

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

`Application` registra i gestori di segnale, esegue gli hook `app.onStop()`,
rilascia i provider tramite `onDestroy()`, esegue gli hook `onStop` dei moduli
in ordine inverso rispetto alle dipendenze ed esce in modo pulito.

→ [Application / Shutdown](../application/shutdown.md)

## Lavori in background (cron, code) {#background-work-cron-queues}

| Configurazione Express                   | Equivalente Titan                          |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manuale            | `titan-scheduler` `@Cron('0 * * * *')`     |
| coda `bullmq` + processo worker          | backbone rotif di `titan-notifications`    |
| `setInterval` manuale                    | `@Interval(60_000)`                        |
| `setTimeout` + gestione manuale          | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
e [`NotificationsModule`](../modules/notifications.mdx).

## Ordine di migrazione — consigliato {#migration-order--recommended}

1. **Bootstrap.** Avvolgi la tua app `express()` dentro una shell Application
   che gira in parallelo — sposta gradualmente gli endpoint uno alla volta.
2. **Config + logger.** Sostituisci le letture di `process.env` e le chiamate
   `console.log`. I vantaggi sono immediati (type-safety + log strutturati).
3. **Un endpoint.** Scegli un endpoint a basso rischio, convertilo in un
   `@Service` con `@Public()`. Se necessario, mettigli davanti un sottile proxy
   Express:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Aspetti trasversali.** Sostituisci i middleware (auth, rate-limit, metriche)
   con i moduli Titan uno alla volta.
5. **Lavori in background.** Migra i cron / le code sui moduli scheduler /
   notifications.
6. **Taglia il cordone.** Una volta convertiti tutti gli endpoint, elimina il
   proxy Express e usa direttamente il trasporto HTTP di Netron.

## Cosa ci guadagni {#what-you-gain}

- **Validazione, errori, logging e metriche di prima classe** — non aggiunti
  a posteriori.
- **Flessibilità di trasporto.** Lo stesso servizio funziona su HTTP, WS, TCP e
  Unix senza riscrivere gli handler.
- **Vera DI.** Test più semplici; separazione delle responsabilità più pulita;
  override contestuali per scenari multi-tenant.
- **Operabilità.** Arresto controllato integrato, probe di health, endpoint per
  le metriche, ID tracciabili.

## A cosa rinunci {#what-you-give-up}

- **La sensazione "un file, un'app".** Le applicazioni Titan sono strutturate.
  Se il tuo servizio ha meno di 200 righe di Express, il guadagno ergonomico è
  modesto.
- **Controllo diretto sul ciclo richiesta/risposta.** Ne avrai bisogno
  raramente, ma se dovesse servire (es. streaming byte per byte di un upload
  multipart), dovrai ricorrere alle vie di uscita a livello di trasporto.
- **Stile di codice ricco di decoratori.** Se il tuo team non ama i decoratori,
  Titan risulterà pesante.

## Vedi anche {#see-also}

- [Ricette / Ricevitore webhook](../recipes/webhook-receiver.md) —
  l'analogo più diretto a un piccolo servizio Express
- [Concetti / Modello mentale](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — contatori, gauge e istogrammi per servizi che migrano da `prom-client`
