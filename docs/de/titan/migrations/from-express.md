---
sidebar_position: 3
id: "de/titan/migrations/from-express"
slug: "/de/docs/titan/migrations/from-express"
title: "Von Express"
description: "Migration eines reinen Node-Express-Service zu Titan."
locale: "de"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Von Express {#from-express}

Express-Services weisen meist eine gut erkennbare Struktur auf: ein App-Objekt, ein Stack aus Middleware, ein oder zwei Router-Dateien, Ad-hoc-Konfiguration auf Prozessebene über `process.env` sowie `console.log` für Observability. Daran ist nichts verkehrt — Titan tauscht lediglich diese manuelle Verdrahtung gegen einen meinungsstarken Container ein.

Auf dieser Seite geht es nicht darum, Sie darüber zu belehren, warum ein Framework besser ist; vielmehr zeigt sie Ihnen die **kleinste konkrete Zuordnung** zwischen dem, was Sie in Express geschrieben haben, und dem entsprechenden Gegenstück in Titan, damit Sie selbst entscheiden können, ob sich der Wechsel lohnt.

## Auf einen Blick {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()`-App                      | `Application.create({ modules: [...] })`             |
| `app.use(mw)`-Middleware             | Netron-RPC-Middleware über die HTTP-`MiddlewarePipeline` |
| `app.get('/path', handler)`          | `@Service`-Methode mit `@Public()`                   |
| `req.body` / `req.query` / `req.params` | Einfache Methodenargumente                         |
| `req.headers`                        | RPC-`ExecutionContext` (Auth, Tracing)               |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Integrierter `LoggerService` (intern basiert auf pino) |
| `helmet` / `cors` / `compression`    | Optionen auf Transport-Ebene oder Middleware pro Methode |
| `joi` / `ajv` / `class-validator`    | Zod-Schemas + `@Contract(...)` auf Klassenebene (automatische RPC-Eingabevalidierung) oder `@Validate` mit `ValidationMiddleware` |
| `error-handler`-Middleware           | `TitanError`-Unterklassen (automatisch serialisiert)  |
| `node-cron`                          | `@Cron(...)`-Decorator aus `titan-scheduler`         |
| `prom-client`                        | Counter / Gauges / Histograms aus `titan-metrics`    |
| `winston-loki` / Datei-Rotation      | Logger-Transports (deklarativ konfiguriert)          |
| `bull` / `bullmq`-Queues             | `titan-notifications` (rotif) oder `titan-scheduler` |
| Manuelle `redis`-Verbindung          | `titan-redis` (Cluster, Sentinel, benannte Instanzen) |
| Manuelle Handler für kontrolliertes Herunterfahren | Integrierter Lebenszyklus (`OnDestroy` auf Providern, `onStop` auf `@Module` / `app.onStop`) |

## Ein konkretes Beispiel im direkten Vergleich {#a-side-by-side-concrete-example}

Angenommen, Sie haben einen kleinen REST-Endpunkt, der einen Benutzer erstellt.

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

Dinge, die Sie nicht mehr selbst schreiben müssen:

- **Body-Parsing.** Die Transport-Schicht übergibt Ihnen typisierte Argumente.
- **Try/catch pro Handler.** Werfen Sie einen typisierten Fehler; das Framework serialisiert ihn für die Übertragung.
- **Statuscode-Zuordnung.** `Errors.notFound(...)` / `Errors.validation(...)` bringen ihre eigenen HTTP-äquivalenten Statuscodes mit.
- **Listen- / Port-Verwaltung.** Wird deklarativ am Netron-Transport konfiguriert.

## Middleware übertragen {#mapping-middleware}

### Authentifizierung {#authentication}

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

Diese gehören zum HTTP-**Transport**, nicht zum Service. Konfigurieren Sie sie direkt am Netron-HTTP-Transport:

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

### Requests protokollieren {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: Aktivieren Sie den integrierten Logger und registrieren Sie anschließend eine Middleware-Funktion für das Request-Logging in der `MiddlewarePipeline` des HTTP-Servers:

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

→ Den vollständigen Middleware-Vertrag finden Sie unter [Netron / Middleware](../netron/middleware.md).

## Konfiguration {#configuration}

Ersetzen Sie Ad-hoc-Zugriffe auf `process.env` durch ein validiertes Schema. So erhalten Sie Typsicherheit und eine Single Source of Truth.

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

Verzichten Sie auf `console.log` und `winston`:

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

## Kontrolliertes Herunterfahren {#graceful-shutdown}

Express erfordert manuelle `SIGTERM`- / `SIGINT`-Handler und die Orchestrierung von `server.close()`. Titan übernimmt dies automatisch:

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

Die `Application` registriert Signal-Handler, führt `app.onStop()` sowie die `onStop`-Hooks der Module aus, gibt Provider über `onDestroy()` frei und beendet den Prozess sauber.

→ [Application / Herunterfahren](../application/shutdown.md)

## Hintergrundaufgaben (Cron, Queues) {#background-work-cron-queues}

| Express-Setup                            | Titan-Gegenstück                           |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + manueller Handler          | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq`-Queue + Worker-Prozess          | `titan-notifications` rotif-Backbone       |
| Manuelles `setInterval`                  | `@Interval(60_000)`                        |
| `setTimeout` + eigene Verwaltung         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
und [`NotificationsModule`](../modules/notifications.mdx).

## Empfohlene Migrationsreihenfolge {#migration-order--recommended}

1. **Bootstrap.** Betten Sie Ihre `express()`-App in eine Application-Shell ein, die parallel dazu läuft — und ziehen Sie Endpunkte schrittweise um.
2. **Konfiguration + Logger.** Ersetzen Sie `process.env`-Zugriffe und `console.log`-Aufrufe. Die Vorteile zeigen sich sofort (Typsicherheit + strukturierte Logs).
3. **Ein einzelner Endpunkt.** Wählen Sie einen risikoarmen Endpunkt und wandeln Sie ihn in einen `@Service` mit `@Public()` um. Schalten Sie bei Bedarf einen schlanken Express-Proxy davor:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Querschnittsfunktionen.** Ersetzen Sie Middleware (Auth, Rate-Limiting, Metriken) Stück für Stück durch Titan-Module.
5. **Hintergrundaufgaben.** Migrieren Sie Cron-Jobs und Queues auf die Scheduler- bzw. Notifications-Module.
6. **Den alten Strang kappen.** Sobald alle Endpunkte konvertiert sind, entfernen Sie den Express-Proxy und nutzen direkt den Netron-HTTP-Transport.

## Was Sie gewinnen {#what-you-gain}

- **Validierung, Fehlerbehandlung, Logging und Metriken als First-Class-Funktionen** — nicht nachträglich angeflanscht.
- **Transport-Flexibilität.** Derselbe Service funktioniert über HTTP, WS, TCP und Unix, ohne dass Handler umgeschrieben werden müssen.
- **Echte Dependency Injection.** Einfachere Tests, klarere Trennung der Zuständigkeiten und kontextbezogene Overrides für Multi-Tenant-Szenarien.
- **Betriebsfähigkeit.** Integriertes kontrolliertes Herunterfahren, Health-Probes, Metrik-Endpunkt und nachverfolgbare IDs.

## Worauf Sie verzichten {#what-you-give-up}

- **Das „Eine Datei, eine App“-Gefühl.** Titan-Anwendungen sind strukturiert. Wenn Ihr Service weniger als 200 Zeilen Express-Code umfasst, hält sich der ergonomische Gewinn in Grenzen.
- **Direkte Kontrolle über den Request-/Response-Zyklus.** Sie werden sie selten brauchen, aber falls doch (z. B. um einen Multipart-Upload Byte für Byte zu streamen), greifen Sie auf Ausstiegspunkte auf Transport-Ebene zurück.
- **Decorator-lastiger Programmierstil.** Wenn Ihr Team Decorators ablehnt, wird sich Titan schwerfällig anfühlen.

## Siehe auch {#see-also}

- [Rezepte / Webhook-Empfänger](../recipes/webhook-receiver.md) — das direkteste Gegenstück zu einem kleinen Express-Service
- [Konzepte / Mentales Modell](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — Counter, Gauges und Histograms für Services, die von `prom-client` migrieren
