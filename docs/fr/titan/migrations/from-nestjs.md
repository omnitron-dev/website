---
sidebar_position: 2
id: "fr/titan/migrations/from-nestjs"
slug: "/fr/docs/titan/migrations/from-nestjs"
title: "Depuis NestJS"
description: "Correspondance concept par concept de NestJS vers Titan."
locale: "fr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Depuis NestJS {#from-nestjs}

NestJS et Titan partagent une approche pilotée par les décorateurs et centrée sur le conteneur — la plupart des concepts se correspondent directement. Les véritables différences se situent là où Titan a fait d'autres choix ; cette page les met explicitement en évidence afin que vous n'ayez pas à lutter contre le framework.

## Aperçu rapide {#at-a-glance}

| NestJS                              | Titan                                              | Note                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Même structure                       |
| `@Injectable()`                     | `@Injectable()`                                    | Identique                            |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrat RPC, pas de route HTTP       |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposition indépendante du transport |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Identique                            |
| `@Optional()`                       | `@Optional()`                                      | Identique                            |
| `@Global()`                         | `@Global()` + `global: true` sur DynamicModule     | Les deux disponibles                 |
| `OnModuleInit`                      | `OnInit`                                           | Nom légèrement différent             |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Nom légèrement différent             |
| `OnApplicationBootstrap`            | `OnStart`                                          | Nom légèrement différent             |
| `OnApplicationShutdown`             | `OnStop`                                           | Plus `OnDestroy` pour la finalisation |
| `ModuleRef.get()`                   | `app.resolve(Token)` ou `container.resolve(Token)` | Même principe                        |
| `DynamicModule`                     | `DynamicModule`                                    | Même structure                       |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mêmes modèles                        |
| `HttpException` / `RpcException`    | `TitanError` et sous-classes                       | Hiérarchie différente                |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (intégré)                           | Similaire, fusion multi-sources      |
| `Logger`                            | `LoggerService` (intégré, basé sur pino)           | 4 niveaux                            |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Même modèle `@Cron` / `@Interval`    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multi-niveaux natif (L1/L2)          |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Trois algorithmes                    |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Décomposition différente       |
| Guards (`@UseGuards`)               | `@Auth(...)` ou middleware via Netron              | Surface spécifique à l'authentification |
| Intercepteurs                       | Middleware RPC (par appel) + middleware DI (par résolution) | Deux couches distinctes    |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Schémas Zod, pas class-validator     |
| Filtres (`@UseFilters`)             | Hiérarchie de classes d'erreurs + middleware       | Les erreurs sont des valeurs, pas des événements |

## La plus grande différence — contrôleurs vs services {#the-biggest-delta--controllers-vs-services}

Le plus grand changement d'approche : les contrôleurs NestJS sont liés à HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Le décorateur `@Service` de Titan est **indépendant du
transport**. La même classe de service est accessible via HTTP, WebSocket,
TCP et Unix — le framework redirige vers le même corps de méthode
dans tous les cas.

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

Les URL et le mappage des paramètres ne font plus partie du contrat.
Les clients appellent directement `users.findById('u_42')` — le format de transfert
sur le réseau relève du framework.

→ Consultez [Netron / Services](../netron/services.md) pour la sémantique
complète du contrat.

## Hooks de cycle de vie {#lifecycle-hooks}

| Interface NestJS             | Interface Titan         | Déclenchement                              |
| ---------------------------- | ----------------------- | ------------------------------------------ |
| `OnModuleInit`               | `OnInit`                | Après construction, avant le démarrage     |
| `OnApplicationBootstrap`     | `OnStart`               | Une fois tous les `onInit` terminés        |
| `OnApplicationShutdown(sig)` | `OnStop`                | Lors de `app.stop()` (dans l'ordre inverse des dépendances) |
| `OnModuleDestroy`            | `OnDestroy`             | Phase finale de nettoyage                  |

Faites correspondre vos hooks existants en conséquence. L'argument `signal` de
`OnApplicationShutdown` devient un `ShutdownReason` — mais la méthode de
l'interface `OnStop` ne prend aucun argument. Si vous avez besoin de la
raison, enregistrez un gestionnaire d'arrêt via `app.onStop((reason,
details) => …)`, qui la reçoit.

→ [Application / Cycle de vie](../application/lifecycle.md)

## Validation — class-validator → Zod {#validation--class-validator--zod}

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Le schéma **est** le type. Pas de classe DTO distincte ; pas d'accumulation de
décorateurs ; `z.infer` vous fournit les types exacts à la compilation.

→ [Validation / Contrats](../validation/contracts.md)

## Erreurs — filtres d'exceptions → erreurs typées {#errors--exception-filters--typed-errors}

NestJS intercepte via des filtres :

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan : les erreurs sont des valeurs ; le framework les sérialise sur le
réseau en conservant leur classe intacte.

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

Aucune classe de filtre nécessaire. La classe d'erreur constitue le contrat réseau.

→ [Erreurs](../errors/overview.md)

## Portées DI {#di-scopes}

| Portée NestJS      | Équivalent Titan (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (aucun équivalent) | `Scope.Scoped`           |

S'y ajoute l'[injection contextuelle](../di/contextual-injection.md) de Titan —
un jeton unique, plusieurs fournisseurs, sélectionnés selon le contexte de la requête.
C'est ce qui se rapproche le plus dans Titan des fournisseurs à portée de requête de NestJS,
tout en couvrant davantage de cas (par locataire, par feature flag, par environnement).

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

Ou enregistrez un middleware RPC globalement. Un middleware est une simple
fonction `(ctx, next)` enregistrée sur le `MiddlewarePipeline` du serveur
HTTP (il n'existe pas de `netron.use()`) ; le serveur HTTP
câble déjà l'authentification — le démarrage de l'application ajoute le reste :

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) et
[Netron / Authentification](../netron/authentication.md)

## Utilitaires de module {#module-helpers}

NestJS dispose d'utilitaires comme `Test.createTestingModule()` pour les tests.
Titan remplace un fournisseur en l'enregistrant **en dernier** — passez le
tableau de tuples `providers` à `Application.create` ; les entrées sont câblées
après les propres fournisseurs des modules, de sorte que le dernier enregistrement pour un
jeton l'emporte :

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

→ [Tests / Surcharges DI](../testing/di-overrides.md)

## Ordre de migration — recommandé {#migration-order--recommended}

1. **Amorçage.** Déplacez le point d'entrée dans `Application.create` ;
   intégrez les fournisseurs existants via `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un module.** Choisissez un module fonctionnel à faible enjeu ; convertissez
   contrôleur → `@Service`, DTOs → Zod, guards → `@Auth`.
3. **Cycle de vie.** Renommez `OnModuleInit` → `OnInit`, etc.
4. **Erreurs.** Remplacez les instances de `HttpException` par l'espace de noms
   `Errors`.
5. **Configuration / journalisation.** Supprimez `@nestjs/config` et `Logger` —
   les équivalents intégrés sont chargés automatiquement.
6. **Répétez module par module.** Approche strangler-fig — sans big bang.

## Ce que vous y gagnez {#what-you-gain}

- **RPC indépendant du transport.** Un même service sur HTTP / WS / TCP /
  Unix sans dupliquer les gestionnaires.
- **Métriques de séries temporelles natives.** Pas de prom-client ; backends de stockage
  intégrés.
- **Erreurs typées de bout en bout.** Les erreurs circulent comme des classes, et non
  comme des codes d'état.
- **Packages de modules optionnels.** Installez le module choisi et ses dépendances
  déclarées. Le cœur de Titan inclut déjà la journalisation, la validation et les transports.

## Ce qui est différent (ni meilleur ni pire, simplement différent) {#whats-different-not-better-or-worse-just-different}

- **La validation repose sur Zod, pas sur class-validator.** Si votre base de code
  repose fortement sur des DTO décorés par classes, la réécriture représente un réel travail.
- **Pas de sémantique `@Get('/path')`.** Une approche RPC-first implique de raisonner en
  méthodes de service plutôt qu'en routes URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (sans argument) ;
  le `ShutdownReason` est transmis aux gestionnaires enregistrés via
  `app.onStop((reason, details) => …)`** — une API légèrement différente.

## Voir aussi {#see-also}

- [Concepts / Principes de conception](../concepts/design-principles.md)
- [Recettes / Pile de services API](../recipes/api-service.md) — l'équivalent
  Titan de l'API REST NestJS canonique
