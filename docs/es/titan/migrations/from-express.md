---
sidebar_position: 3
id: "es/titan/migrations/from-express"
slug: "/es/docs/titan/migrations/from-express"
title: "Desde Express"
description: "Migración de un servicio Express en Node puro a Titan."
locale: "es"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Desde Express {#from-express}

Los servicios Express suelen compartir una estructura reconocible: un
objeto de aplicación, una pila de middleware, uno o dos archivos de
enrutador, configuración ad-hoc a nivel de proceso mediante `process.env`
y `console.log` para observabilidad. Nada de esto está mal; Titan
simplemente cambia el cableado manual por un contenedor con criterios
definidos.

El propósito de esta página no es darte un sermón sobre por qué un
framework es mejor, sino mostrarte la **correspondencia concreta mínima**
entre lo que escribías en Express y su equivalente en Titan, para que
puedas decidir si el cambio merece la pena.

## De un vistazo {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplicación `express()`               | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC de Netron a través de `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Método de `@Service` con `@Public()`                 |
| `req.body` / `req.query` / `req.params` | Argumentos de método simples                      |
| `req.headers`                        | `ExecutionContext` de RPC (autenticación, trazabilidad) |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrado (usa pino internamente)    |
| `helmet` / `cors` / `compression`    | Opciones a nivel de transporte o middleware por método |
| `joi` / `ajv` / `class-validator`    | Esquemas Zod + `@Contract(...)` a nivel de clase (validación automática de entrada RPC) o `@Validate` con `ValidationMiddleware` |
| Middleware `error-handler`           | Subclases de `TitanError` (serializadas automáticamente) |
| `node-cron`                          | Decorador `@Cron(...)` de `titan-scheduler`          |
| `prom-client`                        | Contadores / medidores / histogramas de `titan-metrics` |
| `winston-loki` / rotación de archivos | Transportes de logger (configurados de forma declarativa) |
| Colas `bull` / `bullmq`              | `titan-notifications` (rotif) o `titan-scheduler`    |
| Conexión manual a `redis`            | `titan-redis` (clústeres, sentinel, instancias con nombre) |
| Manejadores manuales de apagado ordenado | Ciclo de vida integrado (`OnDestroy` en proveedores, `onStop` en `@Module` / `app.onStop`) |

## Un ejemplo concreto lado a lado {#a-side-by-side-concrete-example}

Supón que tienes un pequeño endpoint REST que crea un usuario.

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

Cosas que dejas de escribir tú mismo:

- **Análisis del cuerpo (body parsing).** La capa de transporte te entrega argumentos tipados.
- **Try/catch por manejador.** Lanza un error tipado; el framework lo
  serializa en la transmisión.
- **Mapeo de códigos de estado.** `Errors.notFound(...)` / `Errors.validation(...)`
  llevan sus propios códigos equivalentes de HTTP.
- **Gestión de escucha y puerto.** Se configura de forma declarativa en
  el transporte de Netron.

## Equivalencia de middleware {#mapping-middleware}

### Autenticación {#authentication}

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

### CORS / Helmet / Compresión {#cors--helmet--compression}

Estos pertenecen al **transporte** HTTP, no al servicio. Configúralos
directamente en el transporte HTTP de Netron:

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

### Registro de solicitudes {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: habilita el logger integrado y luego registra una función de
middleware de registro de solicitudes en el `MiddlewarePipeline` del
servidor HTTP:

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

→ Consulta [Netron / Middleware](../netron/middleware.md) para ver el
contrato completo de middleware.

## Configuración {#configuration}

Reemplaza las lecturas ad-hoc de `process.env` por un esquema validado.
Obtienes seguridad de tipos y una única fuente de verdad.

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

## Registro (logging) {#logging}

Deja atrás `console.log` y `winston`:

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

## Apagado ordenado {#graceful-shutdown}

Express requiere manejadores manuales de `SIGTERM` / `SIGINT` y
orquestación de `server.close()`. Titan gestiona esto automáticamente:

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

La clase `Application` registra manejadores de señales, ejecuta los hooks
`app.onStop()`, libera proveedores mediante `onDestroy()`, ejecuta los
hooks `onStop` de los módulos en orden inverso de dependencias y sale
limpiamente.

→ [Application / Apagado](../application/shutdown.md)

## Tareas en segundo plano (cron, colas) {#background-work-cron-queues}

| Configuración en Express                 | Equivalente en Titan                       |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + manejador manual           | `@Cron('0 * * * *')` de `titan-scheduler`  |
| Cola `bullmq` + proceso worker           | Infraestructura rotif de `titan-notifications` |
| `setInterval` manual                     | `@Interval(60_000)`                        |
| `setTimeout` + gestión de estado         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
y [`NotificationsModule`](../modules/notifications.mdx).

## Orden de migración recomendado {#migration-order--recommended}

1. **Arranque inicial.** Envuelve tu aplicación `express()` dentro de un
   contenedor de Application que se ejecute junto a ella y ve moviendo
   los endpoints gradualmente.
2. **Configuración + logger.** Reemplaza las lecturas de `process.env` y
   las llamadas a `console.log`. Los beneficios son inmediatos (seguridad
   de tipos + logs estructurados).
3. **Un endpoint.** Elige un endpoint de bajo riesgo y conviértelo en un
   `@Service` con `@Public()`. Coloca un proxy ligero de Express delante
   si es necesario:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Aspectos transversales.** Reemplaza el middleware (autenticación,
   límite de tasa, métricas) con módulos de Titan uno por uno.
5. **Tareas en segundo plano.** Migra los cron / colas a los módulos de
   scheduler / notifications.
6. **Corta el cordón.** Una vez convertidos todos los endpoints, elimina
   el proxy de Express y usa directamente el transporte HTTP de Netron.

## Qué ganas {#what-you-gain}

- **Validación, errores, logging y métricas de primera clase**, no
  añadidos a la fuerza.
- **Flexibilidad de transporte.** El mismo servicio funciona sobre HTTP,
  WS, TCP o Unix sin reescribir los manejadores.
- **Inyección de dependencias real.** Pruebas más sencillas, separación
  de responsabilidades más limpia y anulaciones contextuales para
  escenarios multi-tenant.
- **Operabilidad.** Apagado ordenado integrado, sondas de salud, endpoint
  de métricas e IDs trazables.

## A qué renuncias {#what-you-give-up}

- **La sensación de "un archivo, una aplicación".** Las aplicaciones Titan
  son estructuradas. Si tu servicio tiene menos de 200 líneas de Express,
  la ganancia ergonómica es modesta.
- **Control directo sobre el ciclo de solicitud/respuesta.** Rara vez lo
  necesitarás, pero si lo haces (por ejemplo, transmitir byte a byte una
  carga multipart), deberás recurrir a vías de escape a nivel de transporte.
- **Estilo de código intensivo en decoradores.** Si tu equipo es reacio a
  los decoradores, Titan se sentirá pesado.

## Véase también {#see-also}

- [Recetas / Receptor de webhooks](../recipes/webhook-receiver.md) —
  el análogo directo más cercano a un pequeño servicio Express
- [Conceptos / Modelo mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — contadores, medidores e histogramas para servicios que migran desde `prom-client`
