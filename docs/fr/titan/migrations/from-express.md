---
sidebar_position: 3
id: "fr/titan/migrations/from-express"
slug: "/fr/docs/titan/migrations/from-express"
title: "Depuis Express"
description: "Migration d'un service Express Node.js standard vers Titan."
locale: "fr"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Depuis Express {#from-express}

Les services Express partagent généralement une structure reconnaissable : un objet
`app`, une pile de middlewares, un ou deux fichiers de routeurs, une configuration
ad hoc au niveau du processus via `process.env` et des appels à `console.log` pour
l'observabilité. Rien de tout cela n'est mauvais — Titan remplace simplement ce
câblage manuel par un conteneur structuré et opinionné.

L'objectif de cette page n'est pas de vous faire la leçon sur les raisons pour
lesquelles un framework serait meilleur, mais de vous montrer la **correspondance
concrète la plus simple** entre ce que vous écriviez avec Express et son
équivalent dans Titan, afin que vous puissiez décider si le compromis en vaut la
peine.

## En un coup d'œil {#at-a-glance}

| Express | Titan |
| ------------------------------------ | ---------------------------------------------------- |
| Application `express()` | `Application.create({ modules: [...] })` |
| Middleware `app.use(mw)` | Middleware RPC Netron via le `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)` | Méthode `@Service` avec `@Public()` |
| `req.body` / `req.query` / `req.params` | Arguments de méthode classiques |
| `req.headers` | `ExecutionContext` RPC (authentification, traçage) |
| `process.env` | `ConfigModule.forRoot({ schema, sources })` |
| `console.log` / `winston` / `pino` | `LoggerService` intégré (basé sur pino) |
| `helmet` / `cors` / `compression` | Options au niveau du transport ou middleware par méthode |
| `joi` / `ajv` / `class-validator` | Schémas Zod + `@Validate({ input: schema })` |
| Middleware `error-handler` | Sous-classes de `TitanError` (sérialisées automatiquement) |
| `node-cron` | Décorateur `@Cron(...)` de `titan-scheduler` |
| `prom-client` | Compteurs / jauges / histogrammes de `titan-metrics` |
| `winston-loki` / rotation de fichiers | Transports de journalisation (configurés de manière déclarative) |
| Files d'attente `bull` / `bullmq` | `titan-notifications` (rotif) ou `titan-scheduler` |
| Connexion `redis` manuelle | `titan-redis` (clusters, sentinel, instances nommées) |
| Gestionnaires manuels d'arrêt gracieux | Cycle de vie intégré (`OnStop` / `OnDestroy`) |

## Un exemple concret côte à côte {#a-side-by-side-concrete-example}

Supposons que vous ayez un petit point de terminaison REST qui crée un utilisateur.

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

Ce que vous cessez d'écrire vous-même :

- **Analyse du corps de requête (body parsing).** La couche de transport vous transmet directement des arguments typés.
- **Blocs try/catch dans chaque gestionnaire.** Lancez une erreur typée ; le framework la sérialise sur le réseau.
- **Correspondance des codes de statut.** `Errors.notFound(...)` / `Errors.validation(...)` portent leurs propres codes HTTP équivalents.
- **Gestion de l'écoute et du port.** Configurée de manière déclarative sur le transport Netron.

## Correspondance des middlewares {#mapping-middleware}

### Authentification {#authentication}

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

Ces éléments relèvent du **transport** HTTP, pas du service. Configurez-les
directement sur le transport HTTP Netron :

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

### Journalisation des requêtes {#logging-requests}

Express :

```typescript
app.use(morgan('combined'));
```

Titan : activez le logger intégré, puis enregistrez une fonction middleware de
journalisation des requêtes sur le `MiddlewarePipeline` du serveur HTTP :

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

→ Consultez [Netron / Middlewares](../netron/middleware.md) pour le contrat
complet des middlewares.

## Configuration {#configuration}

Remplacez les lectures ad hoc de `process.env` par un schéma validé. Vous obtenez
la sûreté de typage et une source de vérité unique.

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

## Journalisation {#logging}

Abandonnez `console.log` et `winston` :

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

## Arrêt gracieux {#graceful-shutdown}

Express nécessite des gestionnaires manuels pour `SIGTERM` / `SIGINT` ainsi que
l'orchestration de `server.close()`. Titan gère cela automatiquement :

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

L'`Application` enregistre les gestionnaires de signaux, déclenche
`OnStop` → `OnDestroy` dans l'ordre inverse des dépendances et quitte
proprement.

→ [Application / Arrêt](../application/shutdown.md)

## Tâches en arrière-plan (cron, files d'attente) {#background-work-cron-queues}

| Configuration Express | Équivalent Titan |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + gestionnaire manuel | `@Cron('0 * * * *')` de `titan-scheduler` |
| File `bullmq` + processus worker | Infrastructure rotif de `titan-notifications` |
| `setInterval` manuel | `@Interval(60_000)` |
| `setTimeout` + suivi manuel | `@Timeout(5_000)` |

→ [`SchedulerModule`](../modules/scheduler.mdx)
et [`NotificationsModule`](../modules/notifications.mdx).

## Ordre de migration recommandé {#migration-order--recommended}

1. **Amorçage (bootstrap).** Enveloppez votre application `express()` dans une coque `Application` qui s'exécute en parallèle — déplacez les points de terminaison progressivement.
2. **Configuration + journalisation.** Remplacez les lectures de `process.env` et les appels à `console.log`. Les bénéfices sont immédiats (sûreté de typage + journaux structurés).
3. **Un premier point de terminaison.** Choisissez un point de terminaison à faible risque et convertissez-le en `@Service` avec `@Public()`. Placez un léger proxy Express devant si nécessaire :
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Préoccupations transversales.** Remplacez les middlewares (authentification, limitation de débit, métriques) par les modules Titan un par un.
5. **Tâches en arrière-plan.** Migrez les tâches cron et files d'attente vers les modules scheduler et notifications.
6. **Coupez le cordon.** Une fois tous les points de terminaison convertis, supprimez le proxy Express et utilisez directement le transport HTTP Netron.

## Ce que vous gagnez {#what-you-gain}

- **Validation, erreurs, journalisation et métriques de première classe** — et non ajoutées après coup.
- **Flexibilité du transport.** Le même service fonctionne sur HTTP, WS, TCP ou Unix sans réécrire les gestionnaires.
- **Une véritable injection de dépendances (DI).** Des tests plus simples, une séparation des responsabilités plus nette et des surcharges contextuelles pour les scénarios multi-tenants.
- **Exploitabilité.** Arrêt gracieux intégré, sondes de santé, point de terminaison de métriques et identifiants de traçabilité.

## Ce à quoi vous renoncez {#what-you-give-up}

- **La sensation « un fichier, une application ».** Les applications Titan sont structurées. Si votre service fait moins de 200 lignes d'Express, le gain ergonomique reste modeste.
- **Le contrôle direct sur le cycle requête/réponse.** Vous en aurez rarement besoin, mais si c'est le cas (par exemple, diffuser octet par octet un envoi multipart), vous devrez recourir aux échappatoires au niveau du transport.
- **Un style de code riche en décorateurs.** Si votre équipe est réticente aux décorateurs, Titan pourra paraître lourd.

## Voir aussi {#see-also}

- [Recettes / Récepteur de webhook](../recipes/webhook-receiver.md) — l'équivalent direct le plus proche d'un petit service Express
- [Concepts / Modèle mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — compteurs, jauges et histogrammes pour les services migrant depuis `prom-client`
