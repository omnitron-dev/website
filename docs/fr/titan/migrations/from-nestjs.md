---
sidebar_position: 2
id: "fr/titan/migrations/from-nestjs"
slug: "/fr/docs/titan/migrations/from-nestjs"
title: "Depuis NestJS"
description: "Correspondance concept par concept de NestJS vers Titan."
locale: "fr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Depuis NestJS {#from-nestjs}

NestJS et Titan partagent une approche pilotée par les décorateurs et centrée sur le conteneur — la plupart des concepts correspondent directement. Les véritables différences résident là où Titan a fait d'autres choix ; cette page les met explicitement en évidence afin que vous ne luttiez pas contre le framework.

## En un coup d'œil {#at-a-glance}

| NestJS                              | Titan                                              | Remarque                             |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Même structure                       |
| `@Injectable()`                     | `@Injectable()`                                    | Identique                            |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrat RPC, pas une route HTTP      |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposition indépendante du transport |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Identique                            |
| `@Optional()`                       | `@Optional()`                                      | Identique                            |
| `@Global()`                         | `@Global()` + `global: true` sur DynamicModule     | Les deux disponibles                 |
| `OnModuleInit`                      | `OnInit` (`onInit()` sur les fournisseurs)         | Nom légèrement différent             |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` sur les fournisseurs) | Nom légèrement différent |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Niveau module / app (pas fournisseurs) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Niveau module / app (pas fournisseurs) |
| `ModuleRef.get()`                   | `app.resolve(Token)` ou `container.resolve(Token)` | Même principe                        |
| `DynamicModule`                     | `DynamicModule`                                    | Même structure                       |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mêmes patterns                       |
| `HttpException` / `RpcException`    | `TitanError` et sous-classes                       | Hiérarchie différente                |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (intégré)                           | Similaire, fusion multi-sources      |
| `Logger`                            | `LoggerService` (intégré, basé sur pino)           | 6 niveaux (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Même pattern `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-niveaux natif (L1/L2)          |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Trois algorithmes                    |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Décomposition différente       |
| Guards (`@UseGuards`)               | `@Auth(...)` ou middleware via Netron              | Surface dédiée à l'authentification  |
| Intercepteurs (`Interceptors`)      | Middleware RPC (par appel) + middleware DI (par résolution) | Deux couches distinctes     |
| Pipes (`@UsePipes`)                 | `@Contract(...)` au niveau de la classe (validation automatique des entrées RPC) / `@Validate` avec `ValidationMiddleware` | Schémas Zod, pas class-validator |
| Filtres (`@UseFilters`)             | Hiérarchie de classes d'erreurs + middleware       | Les erreurs sont des valeurs, pas des événements |

## La plus grande différence : contrôleurs vs services {#the-biggest-delta--controllers-vs-services}

Le changement de paradigme le plus important : les contrôleurs NestJS sont liés à HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Le `@Service` de Titan est **indépendant du transport**. La même classe de service est accessible via HTTP, WebSocket, TCP et Unix — le framework achemine les appels vers le même corps de méthode dans tous les cas.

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

Les URL et le mapping des paramètres ne font plus partie du contrat.
Les clients appellent directement `users.findById('u_42')` — le format sur le réseau relève du framework.

→ Consultez [Netron / Services](../netron/services.md) pour la sémantique complète des contrats.

## Hooks de cycle de vie {#lifecycle-hooks}

| Interface NestJS             | Équivalent Titan                                       | Se déclenche quand                      |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` sur `@Injectable` / `@Service`)   | Après la construction, avant le démarrage |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Une fois que `onInit` des fournisseurs est terminé |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Lors de `app.stop()` (dans l'ordre inverse) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` sur les fournisseurs) | Phase finale de libération du conteneur DI |

Notez que Nexus DI n'invoque `onInit()` et `onDestroy()` / `dispose()` que sur les fournisseurs `@Injectable()` / `@Service()` — placez `onStart(app)` et `onStop(app)` sur les classes `@Module` ou enregistrez des callbacks `app.onStart()` / `app.onStop()`.
Ni `onStop(app)` du module ni `app.onStop(() => ...)` ne reçoivent `ShutdownReason` ; abonnez-vous à `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` lorsque vous avez besoin de la raison de l'arrêt.

→ [Application / Cycle de vie](../application/lifecycle.md)

## Validation : class-validator → Zod {#validation--class-validator--zod}

NestJS utilise couramment `class-validator` + `class-transformer` :

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan utilise Zod (réexporté depuis `@omnitron-dev/titan/validation`) :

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

Le schéma **est** le type. Aucune classe DTO séparée ; aucune accumulation de décorateurs ; `z.infer` vous donne les types exacts à la compilation.

→ [Validation / Contrats](../validation/contracts.md)

## Erreurs : filtres d'exception → erreurs typées {#errors--exception-filters--typed-errors}

NestJS intercepte les erreurs via des filtres :

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan : les erreurs sont des valeurs ; le framework les sérialise sur le réseau en conservant leur classe intacte.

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

Aucune classe de filtre n'est nécessaire. La classe d'erreur constitue le contrat réseau.

→ [Erreurs](../errors/overview.md)

## Portées d'injection de dépendances {#di-scopes}

| Portée NestJS      | Équivalent Titan (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (aucun équivalent) | `Scope.Scoped`           |

À cela s'ajoute l'[injection contextuelle](../di/contextual-injection.md) de Titan — un seul jeton, plusieurs fournisseurs, sélectionnés selon le contexte de la requête. C'est ce qui se rapproche le plus des fournisseurs à portée de requête de NestJS, tout en couvrant davantage de cas (par locataire, par feature flag, par environnement).

## Guards / middleware {#guards--middleware}

NestJS :

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan :

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Ou enregistrez un middleware RPC globalement. Un middleware est une simple fonction `(ctx, next)` enregistrée sur le `MiddlewarePipeline` du serveur HTTP (il n'existe pas de `netron.use()`) ; le serveur HTTP câble déjà l'authentification — l'amorçage de l'application ajoute le reste :

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) et [Netron / Authentification](../netron/authentication.md)

## Assistants de module {#module-helpers}

NestJS propose des assistants comme `Test.createTestingModule()` pour les tests.
Dans Titan, surchargez un fournisseur déjà enregistré par un module à l'aide de `app.register(token, def, { override: true })` avant `app.start()`, d'un module de test ou de `createTestModule` depuis `@omnitron-dev/testing/titan` (notez que `Application.create({ providers })` ajoute des fournisseurs racines sans `{ override: true }` et lève `DuplicateRegistrationError` sur les jetons déjà enregistrés par `modules`) :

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

→ [Tests / Surcharges DI](../testing/di-overrides.md)

## Ordre de migration recommandé {#migration-order--recommended}

1. **Amorçage.** Déplacez le point d'entrée dans `Application.create` ; intégrez les anciens fournisseurs via `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un module.** Choisissez un module fonctionnel à faible enjeu ; convertissez le contrôleur → `@Service`, les DTO → Zod, les guards → `@Auth`.
3. **Cycle de vie.** Renommez `OnModuleInit` → `OnInit`, etc.
4. **Erreurs.** Remplacez les instances de `HttpException` par l'espace de noms `Errors`.
5. **Configuration / journalisation.** Supprimez `@nestjs/config` et `Logger` — les équivalents intégrés sont chargés automatiquement.
6. **Répétez module par module.** Approche strangler-fig — sans refonte brutale.

## Ce que vous y gagnez {#what-you-gain}

- **RPC indépendant du transport.** Le même service sur HTTP / WS / TCP / Unix sans dupliquer les gestionnaires.
- **Métriques de séries temporelles natives.** Pas de `prom-client` ; backends de stockage intégrés.
- **Erreurs typées de bout en bout.** Les erreurs circulent sous forme de classes, pas de codes d'état.
- **Paquets de modules optionnels.** Installez le module choisi et ses dépendances déclarées. Le cœur de Titan inclut déjà la journalisation, la validation et les transports.

## Ce qui est différent (ni mieux ni pire, juste différent) {#whats-different-not-better-or-worse-just-different}

- **La validation repose sur Zod, pas sur class-validator.** Si votre base de code contient énormément de DTO décorés par classes, la réécriture représente un vrai travail.
- **Pas de sémantique `@Get('/path')`.** Une approche RPC-first implique de raisonner en méthodes de service plutôt qu'en routes URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (sans argument de raison ; abonnez-vous à `ApplicationEvent.ShutdownStart` pour obtenir `{ reason, details }`)** — une API légèrement différente.

## Voir aussi {#see-also}

- [Concepts / Principes de conception](../concepts/design-principles.md)
- [Recettes / Pile de service API](../recipes/api-service.md) — l'équivalent Titan de l'API REST NestJS canonique
