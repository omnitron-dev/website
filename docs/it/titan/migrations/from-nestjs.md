---
sidebar_position: 2
id: "it/titan/migrations/from-nestjs"
slug: "/it/docs/titan/migrations/from-nestjs"
title: "Da NestJS"
description: "Mappatura concetto per concetto da NestJS a Titan."
locale: "it"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Da NestJS {#from-nestjs}

NestJS e Titan condividono un approccio basato su decoratori e
incentrato sul container — la maggior parte dei concetti ha una
corrispondenza diretta. Le vere differenze riguardano i punti in cui
Titan ha preso decisioni diverse; questa pagina le evidenzia in modo
esplicito per evitare di lavorare contro il framework.

## Panoramica rapida {#at-a-glance}

| NestJS                                  | Titan                                                    | Nota                                     |
| --------------------------------------- | -------------------------------------------------------- | ---------------------------------------- |
| `@Module()`                             | `@Module()`                                              | Stessa struttura                         |
| `@Injectable()`                         | `@Injectable()`                                          | Identico                                 |
| `@Controller()`                         | `@Service({ name, version })`                            | Contratto RPC, non rotta HTTP            |
| `@Get()` / `@Post()` ecc.               | `@Public()`                                              | Esposizione indipendente dal trasporto   |
| `@Inject(TOKEN)`                        | `@Inject(TOKEN)`                                         | Identico                                 |
| `@Optional()`                           | `@Optional()`                                            | Identico                                 |
| `@Global()`                             | `@Global()` + `global: true` su DynamicModule            | Entrambi disponibili                     |
| `OnModuleInit`                          | `OnInit`                                                 | Nome leggermente diverso                 |
| `OnModuleDestroy`                       | `OnDestroy`                                              | Nome leggermente diverso                 |
| `OnApplicationBootstrap`                | `OnStart`                                                | Nome leggermente diverso                 |
| `OnApplicationShutdown`                 | `OnStop`                                                 | Più `OnDestroy` per la finalizzazione    |
| `ModuleRef.get()`                       | `app.resolve(Token)` o `container.resolve(Token)`        | Stessa idea                              |
| `DynamicModule`                         | `DynamicModule`                                          | Stessa struttura                         |
| `forRoot / forRootAsync`                | `forRoot / forRootAsync`                                 | Stessi pattern                           |
| `HttpException` / `RpcException`        | `TitanError` e sottoclassi                               | Gerarchia diversa                        |
| `ConfigModule` (`@nestjs/config`)       | `ConfigModule` (integrato)                               | Simile, merge multi-sorgente             |
| `Logger`                                | `LoggerService` (integrato basato su pino)               | 4 livelli                                |
| `ScheduleModule` (`@nestjs/schedule`)   | `SchedulerModule` (`titan-scheduler`)                    | Stesso pattern `@Cron` / `@Interval`     |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)                       | Multi-livello nativo (L1/L2)             |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)               | Tre algoritmi                            |
| `BullModule` / `BullMQModule`           | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Scomposizione diversa                    |
| Guard (`@UseGuards`)                    | `@Auth(...)` o middleware tramite Netron                 | Superficie specifica per autenticazione  |
| Interceptor                             | Middleware RPC (per-call) + middleware DI (per-resolution) | Due strati distinti                    |
| Pipe (`@UsePipes`)                      | `@Validate({ input: schema })` / `@Contract(...)`        | Schemi Zod, non class-validator          |
| Filter (`@UseFilters`)                  | Gerarchia delle classi di errore + middleware            | Gli errori sono valori, non eventi       |

## La differenza principale — controller vs service {#the-biggest-delta--controllers-vs-services}

Il cambio di paradigma più grande: i controller NestJS sono legati
a HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Il decoratore `@Service`
di Titan è **indipendente dal trasporto**. La stessa classe di servizio
è raggiungibile tramite HTTP, WebSocket, TCP e Unix — il framework
instrada la chiamata verso lo stesso corpo del metodo in ogni caso.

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
I client invocano direttamente `users.findById('u_42')` — il formato
wire è gestito dal framework.

→ Consulta [Netron / Services](../netron/services.md) per la semantica
completa dei contratti.

## Hook del ciclo di vita {#lifecycle-hooks}

| Interfaccia NestJS           | Interfaccia Titan       | Quando viene eseguita                                    |
| ---------------------------- | ----------------------- | -------------------------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Dopo la costruzione, prima dell'avvio                    |
| `OnApplicationBootstrap`     | `OnStart`               | Al completamento di tutti gli `onInit`                   |
| `OnApplicationShutdown(sig)` | `OnStop`                | Su `app.stop()` (in ordine inverso rispetto alle dip.)   |
| `OnModuleDestroy`            | `OnDestroy`             | Fase finale di pulizia                                   |

Mappa i tuoi hook esistenti di conseguenza. L'argomento `signal` su
`OnApplicationShutdown` diventa un `ShutdownReason` — ma il metodo
dell'interfaccia `OnStop` non accetta argomenti. Se ti serve conoscere
il motivo, registra un handler di arresto tramite `app.onStop((reason,
details) => …)`, che lo riceve.

→ [Application / Lifecycle](../application/lifecycle.md)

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Lo schema **è** il tipo. Nessuna classe DTO separata; nessuna selva di
decoratori; `z.infer` fornisce tipi esatti a compile-time.

→ [Validation / Contracts](../validation/contracts.md)

## Errori — exception filter → errori tipizzati {#errors--exception-filters--typed-errors}

NestJS intercetta gli errori tramite i filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

In Titan gli errori sono valori; il framework li serializza sul wire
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

Non servono classi filter. La classe dell'errore costituisce il contratto wire.

→ [Errors](../errors/overview.md)

## Scope della DI {#di-scopes}

| Scope NestJS       | Equivalente Titan (Nexus) |
| ------------------ | ------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`         |
| `Scope.REQUEST`    | `Scope.Request`           |
| `Scope.TRANSIENT`  | `Scope.Transient`         |
| (nessun analogo)   | `Scope.Scoped`            |

A questo si aggiunge l'[iniezione contestuale](../di/contextual-injection.md)
di Titan — un solo token, più provider, selezionati in base al contesto
della richiesta. È la funzionalità di Titan più vicina ai provider
request-scoped di NestJS, ma copre più casi (per tenant, per feature
flag, per ambiente).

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
semplice funzione `(ctx, next)` registrata sulla `MiddlewarePipeline`
del server HTTP (non esiste `netron.use()`); il server HTTP collega
già l'autenticazione — il bootstrap dell'app aggiunge il resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) e
[Netron / Authentication](../netron/authentication.md)

## Helper per i moduli {#module-helpers}

NestJS offre helper come `Test.createTestingModule()` per i test.
Titan sovrascrive un provider registrandolo **per ultimo** — passa
l'array di tuple `providers` ad `Application.create`; le voci vengono
collegate dopo i provider propri dei moduli, quindi vince l'ultima
registrazione per un determinato token:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Ordine di migrazione consigliato {#migration-order--recommended}

1. **Bootstrap.** Sposta l'entry-point in `Application.create`;
   integra i provider legacy tramite `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un modulo.** Scegli un modulo applicativo a basso impatto; converti
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Ciclo di vita.** Rinomina `OnModuleInit` → `OnInit`, ecc.
4. **Errori.** Sostituisci le istanze di `HttpException` con il namespace
   `Errors`.
5. **Configurazione / logging.** Rimuovi `@nestjs/config` e `Logger` —
   gli equivalenti integrati vengono caricati automaticamente.
6. **Ripeti modulo per modulo.** Approccio strangler-fig — nessuna riscrittura in blocco.

## Cosa ottieni {#what-you-gain}

- **RPC indipendente dal trasporto.** Lo stesso servizio su HTTP / WS / TCP /
  Unix senza duplicare gli handler.
- **Metriche time-series native.** Nessun prom-client; backend di storage
  integrati.
- **Errori tipizzati end-to-end.** Gli errori viaggiano come classi, non
  come codici di stato.
- **Pacchetti di moduli opzionali.** Installa il modulo scelto e le sue
  dipendenze dichiarate. Il core di Titan include già logging, validazione e trasporti.

## Cosa cambia (non meglio o peggio, semplicemente diverso) {#whats-different-not-better-or-worse-just-different}

- **La validazione usa Zod, non class-validator.** Se la tua codebase
  fa ampio uso di DTO decorati con classi, la riscrittura richiede lavoro effettivo.
- **Nessuna semantica `@Get('/path')`.** Un approccio RPC-first significa
  ragionare in termini di metodi di servizio, non di rotte URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (nessun argomento);
  `ShutdownReason` viene passato agli handler registrati tramite
  `app.onStop((reason, details) => …)`** — un'API leggermente diversa.

## Vedi anche {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — l'equivalente
  Titan della canonica REST API di NestJS
