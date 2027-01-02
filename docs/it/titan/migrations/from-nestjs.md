---
sidebar_position: 2
id: "it/titan/migrations/from-nestjs"
slug: "/it/docs/titan/migrations/from-nestjs"
title: "Da NestJS"
description: "Mappatura concetto per concetto da NestJS a Titan."
locale: "it"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# Da NestJS {#from-nestjs}

NestJS e Titan condividono un approccio guidato dai decoratori e incentrato sul container: la maggior parte dei concetti si mappa direttamente. Le vere differenze riguardano i punti in cui Titan ha preso decisioni diverse; questa pagina le evidenzia esplicitamente per evitare di andare contro il framework.

## Panoramica rapida {#at-a-glance}

| NestJS                              | Titan                                              | Nota                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Stessa struttura                     |
| `@Injectable()`                     | `@Injectable()`                                    | Uguale                               |
| `@Controller()`                     | `@Service({ name, version })`                      | Contratto RPC, non rotta HTTP        |
| `@Get()` / `@Post()` ecc.           | `@Public()`                                        | Esposizione indipendente dal trasporto |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Uguale                               |
| `@Optional()`                       | `@Optional()`                                      | Uguale                               |
| `@Global()`                         | `@Global()` + `global: true` su DynamicModule      | Entrambi disponibili                 |
| `OnModuleInit`                      | `OnInit` (`onInit()` sui provider)                 | Nome leggermente diverso             |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Nome leggermente diverso         |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Livello modulo / app (non provider)  |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Livello modulo / app (non provider)  |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Stessa idea                          |
| `DynamicModule`                     | `DynamicModule`                                    | Stessa struttura                     |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Stessi pattern                       |
| `HttpException` / `RpcException`    | `TitanError` e sottoclassi                         | Gerarchia diversa                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrato)                         | Simile, merge multi-sorgente         |
| `Logger`                            | `LoggerService` (integrato, basato su pino)        | 6 livelli (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Stesso pattern `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-livello nativo (L1/L2)         |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tre algoritmi                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Decomposizione diversa         |
| Guard (`@UseGuards`)                | `@Auth(...)` o middleware tramite Netron           | Superficie specifica per l'autenticazione |
| Interceptor                         | Middleware RPC (per chiamata) + middleware DI (per risoluzione) | Due livelli distinti       |
| Pipe (`@UsePipes`)                  | `@Contract(...)` a livello di classe (validazione automatica dell'input RPC) / `@Validate` con `ValidationMiddleware` | Schemi Zod, non class-validator |
| Filter (`@UseFilters`)              | Gerarchia di classi di errore + middleware         | Gli errori sono valori, non eventi   |

## La differenza principale — controller vs servizi {#the-biggest-delta--controllers-vs-services}

Il cambio di paradigma più grande: i controller di NestJS conoscono
il protocollo HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Il decoratore
`@Service` di Titan è **indipendente dal trasporto**. La stessa classe
di servizio è raggiungibile tramite HTTP, WebSocket, TCP e Unix: il
framework smista comunque la chiamata allo stesso corpo del metodo.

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

Gli URL e il mapping dei parametri non fanno più parte del contratto.
I client chiamano direttamente `users.findById('u_42')`: il formato di
trasporto è gestito dal framework.

→ Consulta [Netron / Servizi](../netron/services.md) per la semantica
completa dei contratti.

## Hook del ciclo di vita {#lifecycle-hooks}

| Interfaccia NestJS          | Equivalente Titan                                      | Quando viene eseguito                   |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` su `@Injectable` / `@Service`)    | Dopo la costruzione, prima dell'avvio   |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Al completamento di `onInit` dei provider |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Alla chiamata di `app.stop()` (prima `app.onStop()`, poi `onDestroy()` dei provider, quindi `onStop()` dei moduli in ordine inverso) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` sui provider) | Alla chiamata di `app.stop()`, dopo `app.onStop()` e **prima** di `onStop(app)` del modulo |

Nota che Nexus DI invoca `onInit()` e `onDestroy()` / `dispose()` solo sui
provider `@Injectable()` / `@Service()`: definisci `onStart(app)` e
`onStop(app)` sulle classi `@Module` oppure registra callback
`app.onStart()` / `app.onStop()`. Né `onStop(app)` del modulo né
`app.onStop(() => ...)` ricevono `ShutdownReason`; sottoscriviti a
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` quando
ti serve conoscere il motivo dello spegnimento.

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

Titan utilizza Zod (riesportato da `@omnitron-dev/titan/validation`):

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

Lo schema **è** il tipo. Nessuna classe DTO separata, nessuna selva
di decoratori: `z.infer` ti fornisce tipi esatti a compile-time.

→ [Validazione / Contratti](../validation/contracts.md)

## Errori — exception filter → errori tipizzati {#errors--exception-filters--typed-errors}

NestJS intercetta gli errori tramite filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: gli errori sono valori tipizzati `TitanError`; il framework li
serializza lungo il canale mantenendo intatti `code`, `httpStatus` e
`details`.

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

Non servono classi filter. La classe di errore è il contratto sul wire.

→ [Errori](../errors/overview.md)

## Scope della DI {#di-scopes}

| Scope NestJS       | Equivalente Titan (Nexus) |
| ------------------ | ------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`         |
| `Scope.REQUEST`    | `Scope.Request`           |
| `Scope.TRANSIENT`  | `Scope.Transient`         |
| (nessun analogo)   | `Scope.Scoped`            |

Inoltre Titan offre l'[iniezione contestuale](../di/contextual-injection.md):
un unico token, più provider, selezionati in base al contesto della richiesta.
È ciò che in Titan si avvicina di più ai provider request-scoped di NestJS,
ma copre più scenari (per tenant, per feature flag, per ambiente).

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

Oppure registra un middleware RPC a livello globale. Un middleware è una
semplice funzione `(ctx, next)` registrata sulla `MiddlewarePipeline` del
server HTTP (non esiste `netron.use()`); il server HTTP collega già
l'autenticazione, mentre il bootstrap dell'applicazione aggiunge il resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Autenticazione](../netron/authentication.md)

## Helper per i moduli {#module-helpers}

NestJS dispone di helper come `Test.createTestingModule()` per i test.
In Titan puoi sovrascrivere un provider già registrato da un modulo usando
`app.register(token, def, { override: true })` prima di `app.start()`, un
modulo di test oppure `createTestModule` da `@omnitron-dev/testing/titan`
(nota che `Application.create({ providers })` aggiunge i provider root senza
`{ override: true }` e lancia `DuplicateRegistrationError` sui token già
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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Testing / Override DI](../testing/di-overrides.md)

## Ordine di migrazione consigliato {#migration-order--recommended}

1. **Bootstrap.** Sposta l'entry-point in `Application.create`;
   collega i provider legacy tramite `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un modulo.** Scegli un modulo applicativo a basso rischio; converti
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Ciclo di vita.** Rinomina `OnModuleInit` → `OnInit`, ecc.
4. **Errori.** Sostituisci le istanze di `HttpException` con il namespace
   `Errors`.
5. **Configurazione / logging.** Rimuovi `@nestjs/config` e `Logger`:
   gli equivalenti integrati vengono caricati automaticamente.
6. **Ripeti modulo per modulo.** Approccio strangler-fig, senza big bang.

## Cosa ci guadagni {#what-you-gain}

- **RPC indipendente dal trasporto.** Lo stesso servizio su HTTP / WS /
  TCP / Unix senza duplicare gli handler.
- **Metriche time-series native.** Niente prom-client; backend di storage
  integrati.
- **Errori tipizzati end-to-end.** Gli errori viaggiano come istanze
  tipizzate di `TitanError` con `code`, `httpStatus` e `details` intatti,
  non come semplici status code grezzi.
- **Pacchetti di moduli opzionali.** Installa il modulo scelto e le sue
  dipendenze dichiarate. Il core di Titan include già logging, validazione
  e trasporti.

## Cosa cambia (né meglio né peggio, semplicemente diverso) {#whats-different-not-better-or-worse-just-different}

- **La validazione usa Zod, non class-validator.** Se la tua codebase
  fa largo uso di DTO con decoratori di classe, la riscrittura richiede
  un lavoro effettivo.
- **Nessuna semantica `@Get('/path')`.** Un approccio RPC-first significa
  ragionare in termini di metodi di servizio, non di rotte URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (nessun argomento reason; sottoscriviti a `ApplicationEvent.ShutdownStart` per
  `{ reason, details }`)** — API leggermente diversa.

## Vedi anche {#see-also}

- [Concetti / Principi di progettazione](../concepts/design-principles.md)
- [Ricette / Stack per servizi API](../recipes/api-service.md) — l'equivalente
  Titan della classica API REST in NestJS
