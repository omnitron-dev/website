---
sidebar_position: 2
id: "it/titan/migrations/from-nestjs"
slug: "/it/docs/titan/migrations/from-nestjs"
title: "Da NestJS"
description: "Mappatura concetto per concetto da NestJS a Titan."
locale: "it"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Da NestJS {#from-nestjs}

NestJS e Titan condividono un approccio basato su decoratori e centrato
sul container: la maggior parte dei concetti ha una corrispondenza diretta.
Le differenze reali sono i punti in cui Titan ha preso decisioni diverse;
questa pagina le evidenzia in modo esplicito per evitare che tu debba
lottare contro il framework.

## In sintesi {#at-a-glance}

| NestJS                              | Titan                                              | Note                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Stessa struttura                     |
| `@Injectable()`                     | `@Injectable()`                                    | Uguale                               |
| `@Controller()`                     | `@Service({ name, version })`                      | Contratto RPC, non rotta HTTP        |
| `@Get()` / `@Post()` ecc.           | `@Public()`                                        | Esposizione agnostica rispetto al trasporto |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Uguale                               |
| `@Optional()`                       | `@Optional()`                                      | Uguale                               |
| `@Global()`                         | `@Global()` + `global: true` su DynamicModule      | Entrambi disponibili                 |
| `OnModuleInit`                      | `OnInit` (`onInit()` sui provider)                 | Nome leggermente diverso             |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Nome leggermente diverso         |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | A livello di modulo / app (non di provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | A livello di modulo / app (non di provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Stessa idea                          |
| `DynamicModule`                     | `DynamicModule`                                    | Stessa struttura                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Stessi pattern                       |
| `HttpException` / `RpcException`    | `TitanError` e sottoclassi                         | Gerarchia diversa                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrato)                         | Simile, fusione da più sorgenti      |
| `Logger`                            | `LoggerService` (integrato, basato su pino)        | 6 livelli (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Stesso pattern `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-livello nativo (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tre algoritmi                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Suddivisione diversa           |
| Guard (`@UseGuards`)                | `@Auth(...)` o middleware tramite Netron           | Superficie specifica per l'autenticazione |
| Interceptor                         | Middleware RPC (per chiamata) + middleware DI (per risoluzione) | Due livelli distinti       |
| Pipe (`@UsePipes`)                  | `@Contract(...)` a livello di classe (validazione automatica degli input RPC) / `@Validate` con `ValidationMiddleware` | Schemi Zod, non class-validator |
| Filter (`@UseFilters`)              | Gerarchia di classi di errore + middleware         | Gli errori sono valori, non eventi   |

## La differenza principale — controller e servizi {#the-biggest-delta--controllers-vs-services}

Il cambio di mentalità più grande: i controller di NestJS sono consapevoli
di HTTP (`@Get`, `@Post`, `@Param`, `@Body`). `@Service` di Titan invece è
**agnostico rispetto al trasporto**. La stessa classe di servizio è
raggiungibile tramite HTTP, WebSocket, TCP e Unix: il framework instrada
la chiamata allo stesso corpo di metodo in ogni caso.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL e mappatura dei parametri non fanno più parte del contratto.
I client chiamano direttamente `users.findById('u_42')`: il formato
di trasmissione sul filo è responsabilità del framework.

→ Vedi [Netron / Servizi](../netron/services.md) per la semantica
completa dei contratti.

## Hook del ciclo di vita {#lifecycle-hooks}

| Interfaccia NestJS           | Equivalente Titan                                      | Quando viene eseguito                   |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` su `@Injectable` / `@Service`)    | Dopo la costruzione, prima dell'avvio   |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Al completamento di `onInit` dei provider |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Su `app.stop()` (in ordine inverso)     |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Fase finale di rilascio del container DI |

Nota che Nexus DI invoca `onInit()` e `onDestroy()` / `dispose()` solo
sui provider `@Injectable()` / `@Service()` — inserisci `onStart(app)` e
`onStop(app)` nelle classi `@Module` oppure registra i callback
`app.onStart()` / `app.onStop()`. Né `onStop(app)` del modulo né
`app.onStop(() => ...)` ricevono `ShutdownReason`; sottoscriviti a
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` quando
hai bisogno del motivo dello spegnimento.

→ [Applicazione / Ciclo di vita](../application/lifecycle.md)

## Validazione — class-validator → Zod {#validation--class-validator--zod}

NestJS utilizza comunemente `class-validator` + `class-transformer`:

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

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

Lo schema **è** il tipo. Nessuna classe DTO separata, nessuna giungla di
decoratori; `z.infer` fornisce tipi esatti a compile-time.

→ [Validazione / Contratti](../validation/contracts.md)

## Errori — filtri delle eccezioni → errori tipizzati {#errors--exception-filters--typed-errors}

NestJS intercetta tramite filtri:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: gli errori sono valori; il framework li serializza sul filo
mantenendo intatta la loro classe.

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

Non servono classi filter. La classe di errore è il contratto di trasporto.

→ [Errori](../errors/overview.md)

## Scope della DI {#di-scopes}

| Scope NestJS       | Equivalente Titan (Nexus) |
| ------------------ | ------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`         |
| `Scope.REQUEST`    | `Scope.Request`           |
| `Scope.TRANSIENT`  | `Scope.Transient`         |
| (nessun equivalente) | `Scope.Scoped`          |

In più, Titan offre l'[injection contestuale](../di/contextual-injection.md):
un unico token, più provider, selezionati in base al contesto della
richiesta. È ciò che in Titan si avvicina di più ai provider request-scoped
di NestJS, ma copre più scenari (per tenant, per feature flag, per ambiente).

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

Oppure registra il middleware RPC globalmente. Un middleware è una semplice
funzione `(ctx, next)` registrata sulla `MiddlewarePipeline` del server HTTP
(non esiste `netron.use()`); il server HTTP collega già l'autenticazione,
mentre il bootstrap dell'app aggiunge il resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Autenticazione](../netron/authentication.md)

## Helper per i moduli {#module-helpers}

NestJS offre helper come `Test.createTestingModule()` per i test.
In Titan puoi sovrascrivere un provider già registrato da un modulo usando
`app.register(token, def, { override: true })` prima di `app.start()`, un modulo
di test oppure `createTestModule` da `@omnitron-dev/testing/titan` (nota che
`Application.create({ providers })` aggiunge provider di root senza
`{ override: true }` e lancia `DuplicateRegistrationError` per i token già
registrati da `modules`):

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Testing / Override DI](../testing/di-overrides.md)

## Ordine di migrazione consigliato {#migration-order--recommended}

1. **Bootstrap.** Sposta l'entry-point dentro `Application.create`;
   collega i provider legacy tramite `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un modulo.** Scegli un modulo applicativo a basso impatto; converti
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Ciclo di vita.** Rinomina `OnModuleInit` → `OnInit`, ecc.
4. **Errori.** Sostituisci le istanze di `HttpException` con il namespace
   `Errors`.
5. **Configurazione / logging.** Rimuovi `@nestjs/config` e `Logger`:
   gli equivalenti integrati vengono caricati automaticamente.
6. **Ripeti modulo per modulo.** Approccio strangler-fig, niente big bang.

## Cosa ottieni {#what-you-gain}

- **RPC agnostica rispetto al trasporto.** Lo stesso servizio su HTTP / WS / TCP /
  Unix senza duplicare gli handler.
- **Metriche time-series native.** Nessun prom-client; backend di storage
  integrati.
- **Errori tipizzati end-to-end.** Gli errori viaggiano come classi, non
  come codici di stato.
- **Pacchetti di moduli opzionali.** Installa il modulo scelto e le sue
  dipendenze dichiarate. Il core di Titan include già logging, validazione e trasporti.

## Cosa cambia (né meglio né peggio, solo diverso) {#whats-different-not-better-or-worse-just-different}

- **La validazione è con Zod, non con class-validator.** Se la tua codebase
  fa largo uso di DTO decorati con classi, la riscrittura richiede un impegno reale.
- **Nessuna semantica `@Get('/path')`.** Un approccio RPC-first significa
  ragionare per metodi di servizio, non per rotte URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (nessun argomento per il motivo; sottoscriviti a `ApplicationEvent.ShutdownStart` per
  `{ reason, details }`)** — API leggermente diversa.

## Vedi anche {#see-also}

- [Concetti / Principi di progettazione](../concepts/design-principles.md)
- [Ricette / Stack di servizi API](../recipes/api-service.md) — l'equivalente
  Titan della classica API REST di NestJS
