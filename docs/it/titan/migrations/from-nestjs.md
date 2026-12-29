---
sidebar_position: 2
id: "it/titan/migrations/from-nestjs"
slug: "/it/docs/titan/migrations/from-nestjs"
title: "Da NestJS"
description: "Mappatura concetto per concetto da NestJS a Titan."
locale: "it"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Da NestJS {#from-nestjs}

NestJS e Titan condividono un approccio basato su decoratori e incentrato
sul container — la maggior parte dei concetti si mappa direttamente. Le differenze
reali riguardano le scelte architetturali specifiche di Titan; questa pagina le
evidenzia esplicitamente per evitare di scontrarsi con il framework.

## A colpo d'occhio {#at-a-glance}

| NestJS                              | Titan                                              | Nota                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Stessa struttura                     |
| `@Injectable()`                     | `@Injectable()`                                    | Identico                             |
| `@Controller()`                     | `@Service({ name, version })`                      | Contratto RPC, non route HTTP        |
| `@Get()` / `@Post()` ecc.           | `@Public()`                                        | Esposizione agnostica rispetto al trasporto |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Identico                             |
| `@Optional()`                       | `@Optional()`                                      | Identico                             |
| `@Global()`                         | `@Global()` + `global: true` su DynamicModule      | Entrambi disponibili                 |
| `OnModuleInit`                      | `OnInit` (`onInit()` sui provider)                 | Nome leggermente diverso             |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Nome leggermente diverso         |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | A livello di modulo / app (non provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | A livello di modulo / app (non provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Stessa idea                          |
| `DynamicModule`                     | `DynamicModule`                                    | Stessa struttura                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Stessi pattern                       |
| `HttpException` / `RpcException`    | `TitanError` e sottoclassi                         | Gerarchia diversa                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrato)                         | Simile, merge multi-sorgente         |
| `Logger`                            | `LoggerService` (integrato, basato su pino)        | 6 livelli (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Stesso pattern `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-tier nativo (L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tre algoritmi                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Scomposizione diversa          |
| Guards (`@UseGuards`)               | `@Auth(...)` o middleware tramite Netron           | Superficie specifica per l'auth      |
| Interceptors                        | Middleware RPC (per chiamata) + middleware DI (per risoluzione) | Due livelli distinti       |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Schemi Zod, non class-validator      |
| Filters (`@UseFilters`)             | Gerarchia di classi di errore + middleware         | Gli errori sono valori, non eventi   |

## La differenza principale — controller vs service {#the-biggest-delta--controllers-vs-services}

Il cambiamento di prospettiva più grande: i controller di NestJS sono legati a HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Il decoratore `@Service` di Titan è **agnostico rispetto
al trasporto**. La stessa classe di servizio è raggiungibile tramite HTTP, WebSocket,
TCP e Unix — il framework smista le chiamate allo stesso metodo indipendentemente dal protocollo.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

Gli URL e il mapping dei parametri non fanno più parte del contratto.
I client chiamano direttamente `users.findById('u_42')` — il formato
di trasmissione è gestito dal framework.

→ Consulta [Netron / Services](../netron/services.md) per la semantica
completa dei contratti.

## Hook del ciclo di vita {#lifecycle-hooks}

| Interfaccia NestJS           | Equivalente Titan                                      | Si attiva quando                                |
| ---------------------------- | ------------------------------------------------------ | ----------------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` su `@Injectable` / `@Service`)    | Dopo la costruzione, prima dell'avvio           |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Al completamento di `onInit` dei provider       |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Su `app.stop()` (in ordine inverso)             |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Fase finale di rilascio del container DI        |

Nota che Nexus DI invoca `onInit()` e `onDestroy()` / `dispose()` solo sui
provider `@Injectable()` / `@Service()` — inserisci `onStart(app)` e `onStop(app)`
nelle classi `@Module` oppure registra i callback `app.onStart()` / `app.onStop()`.
Né `onStop(app)` del modulo né `app.onStop(() => ...)` ricevono
`ShutdownReason`; iscriviti a
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` quando ti
serve il motivo dello shutdown.

→ [Application / Lifecycle](../application/lifecycle.md)

## Validazione — class-validator → Zod {#validation--class-validator--zod}

NestJS usa comunemente `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan usa Zod (riesportato da `@omnitron-dev/titan/validation`):

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Lo schema **è** il tipo. Nessuna classe DTO separata; nessuna giungla
di decoratori; `z.infer` fornisce tipi esatti a compile-time.

→ [Validation / Contracts](../validation/contracts.md)

## Errori — exception filter → errori tipizzati {#errors--exception-filters--typed-errors}

NestJS intercetta gli errori tramite filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: gli errori sono valori; il framework li serializza lungo la
comunicazione mantenendo intatta la loro classe.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

Non servono classi filter. La classe di errore è il contratto di comunicazione.

→ [Errors](../errors/overview.md)

## Scope DI {#di-scopes}

| Scope NestJS       | Equivalente Titan (Nexus) |
| ------------------ | ------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`         |
| `Scope.REQUEST`    | `Scope.Request`           |
| `Scope.TRANSIENT`  | `Scope.Transient`         |
| (nessun analogo)   | `Scope.Scoped`            |

In più, Titan offre l'[iniezione contestuale](../di/contextual-injection.md) —
un singolo token, più provider, selezionati in base al contesto della richiesta. È
la funzionalità di Titan più vicina ai provider request-scoped di NestJS, ma
copre molti più scenari (per tenant, per feature flag, per ambiente).

## Guard / middleware {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Oppure registra i middleware RPC globalmente. Un middleware è una semplice
funzione `(ctx, next)` registrata sulla `MiddlewarePipeline` del server HTTP
(non esiste `netron.use()`); il server HTTP gestisce già il collegamento per
l'autenticazione — il bootstrap dell'app aggiunge il resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Authentication](../netron/authentication.md)

## Helper per i moduli {#module-helpers}

NestJS offre helper come `Test.createTestingModule()` per i test.
Titan sovrascrive un provider registrandolo **per ultimo** — passa l'array
di tuple `providers` ad `Application.create`; le voci vengono collegate
dopo i provider propri dei moduli, quindi vince l'ultima registrazione per un
token:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Ordine di migrazione — consigliato {#migration-order--recommended}

1. **Bootstrap.** Sposta l'entry point in `Application.create`;
   collega i provider legacy tramite `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un modulo.** Scegli un modulo applicativo a basso rischio; converti
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Ciclo di vita.** Rinomina `OnModuleInit` → `OnInit`, ecc.
4. **Errori.** Sostituisci le istanze di `HttpException` con il namespace
   `Errors`.
5. **Configurazione / logging.** Rimuovi `@nestjs/config` e `Logger` —
   gli equivalenti integrati vengono caricati automaticamente.
6. **Ripeti modulo per modulo.** Approccio strangler-fig — nessun big bang.

## Cosa ci guadagni {#what-you-gain}

- **RPC agnostico rispetto al trasporto.** Lo stesso servizio su HTTP / WS / TCP /
  Unix senza duplicare gli handler.
- **Metriche time-series native.** Niente prom-client; backend di storage
  integrati.
- **Errori tipizzati end-to-end.** Gli errori viaggiano come classi, non come
  codici di stato.
- **Pacchetti modulo opzionali.** Installi solo il modulo scelto e le relative
  dipendenze dichiarate. Il core di Titan include già logging, validazione e trasporti.

## Cosa è diverso (né migliore né peggiore, semplicemente diverso) {#whats-different-not-better-or-worse-just-different}

- **La validazione usa Zod, non class-validator.** Se la tua codebase
  fa largo uso di DTO con decoratori di classe, la riscrittura richiede un lavoro concreto.
- **Nessuna semantica `@Get('/path')`.** Un approccio RPC-first significa ragionare
  per metodi di servizio, non per route URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (nessun argomento `reason`; iscriviti a `ApplicationEvent.ShutdownStart` per
  `{ reason, details }`)** — API leggermente diversa.

## Vedi anche {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — l'equivalente
  Titan della classica API REST di NestJS
