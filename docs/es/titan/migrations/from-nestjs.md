---
sidebar_position: 2
id: "es/titan/migrations/from-nestjs"
slug: "/es/docs/titan/migrations/from-nestjs"
title: "Desde NestJS"
description: "Mapeo concepto por concepto de NestJS a Titan."
locale: "es"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Desde NestJS {#from-nestjs}

NestJS y Titan comparten un enfoque basado en decoradores y centrado
en el contenedor: la mayoría de los conceptos se corresponden directamente.
Las diferencias reales están donde Titan tomó decisiones distintas; esta
página las señala explícitamente para que no luches contra el framework.

## Vista rápida {#at-a-glance}

| NestJS                              | Titan                                              | Nota                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Misma forma                          |
| `@Injectable()`                     | `@Injectable()`                                    | Igual                                |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, no ruta HTTP           |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposición agnóstica al transporte   |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Igual                                |
| `@Optional()`                       | `@Optional()`                                      | Igual                                |
| `@Global()`                         | `@Global()` + `global: true` en DynamicModule      | Ambos disponibles                    |
| `OnModuleInit`                      | `OnInit` (`onInit()` en proveedores)               | Nombre ligeramente diferente         |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` en proveedores) | Nombre ligeramente diferente   |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Nivel de módulo / aplicación (no proveedores) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Nivel de módulo / aplicación (no proveedores) |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Misma idea                           |
| `DynamicModule`                     | `DynamicModule`                                    | Misma forma                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mismos patrones                      |
| `HttpException` / `RpcException`    | `TitanError` y subclases                           | Jerarquía diferente                  |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Similar, fusión multifuente          |
| `Logger`                            | `LoggerService` (integrado basado en pino)         | 6 niveles (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mismo patrón `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multinivel nativo (L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tres algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Descomposición diferente       |
| Guards (`@UseGuards`)               | `@Auth(...)` o middleware mediante Netron          | Superficie específica de autenticación |
| Interceptors                        | Middleware RPC (por llamada) + middleware de DI (por resolución) | Dos capas distintas      |
| Pipes (`@UsePipes`)                 | `@Contract(...)` a nivel de clase (validación automática de entrada RPC) / `@Validate` con `ValidationMiddleware` | Esquemas de Zod, no class-validator |
| Filters (`@UseFilters`)             | Jerarquía de clases de error + middleware          | Los errores son valores, no eventos  |

## La mayor diferencia: controladores vs. servicios {#the-biggest-delta--controllers-vs-services}

El mayor cambio de mentalidad: los controladores de NestJS conocen HTTP
(`@Get`, `@Post`, `@Param`, `@Body`). El `@Service` de Titan es **agnóstico
al transporte**. La misma clase de servicio es accesible por HTTP, WebSocket,
TCP y Unix; el framework despacha al mismo cuerpo de método en todos los
casos.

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

Las URL y el mapeo de parámetros ya no forman parte del contrato.
Los clientes llaman a `users.findById('u_42')` directamente; el formato
de transmisión es responsabilidad del framework.

→ Consulta [Netron / Servicios](../netron/services.md) para ver la semántica
completa del contrato.

## Hooks de ciclo de vida {#lifecycle-hooks}

| Interfaz de NestJS           | Equivalente en Titan                                   | Cuándo se ejecuta                        |
| ---------------------------- | ------------------------------------------------------ | ---------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` en `@Injectable` / `@Service`)    | Después de la construcción, antes del inicio |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Una vez que `onInit` del proveedor termina |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | En `app.stop()` (en orden inverso)       |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` en proveedores) | Fase final de liberación del contenedor de DI |

Ten en cuenta que Nexus DI solo invoca `onInit()` y `onDestroy()` / `dispose()` en
proveedores `@Injectable()` / `@Service()`; coloca `onStart(app)` y `onStop(app)`
en clases `@Module` o registra callbacks `app.onStart()` / `app.onStop()`.
Ni `onStop(app)` del módulo ni `app.onStop(() => ...)` reciben `ShutdownReason`;
suscríbete a
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` cuando
necesites el motivo del apagado.

→ [Aplicación / Ciclo de vida](../application/lifecycle.md)

## Validación: class-validator → Zod {#validation--class-validator--zod}

NestJS suele usar `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan usa Zod (reexportado desde `@omnitron-dev/titan/validation`):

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

El esquema **es** el tipo. Sin clase DTO separada; sin sopa de
decoradores; `z.infer` te proporciona tipos exactos en tiempo de compilación.

→ [Validación / Contratos](../validation/contracts.md)

## Errores: filtros de excepciones → errores tipados {#errors--exception-filters--typed-errors}

NestJS captura excepciones mediante filtros:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: los errores son valores; el framework los serializa a través de la
red manteniendo intacta su clase.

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

No hacen falta clases de filtro. La clase de error es el contrato de red.

→ [Errores](../errors/overview.md)

## Ámbitos de DI {#di-scopes}

| Ámbito en NestJS   | Equivalente en Titan (Nexus) |
| ------------------ | ---------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`            |
| `Scope.REQUEST`    | `Scope.Request`              |
| `Scope.TRANSIENT`  | `Scope.Transient`            |
| (sin equivalente)  | `Scope.Scoped`               |

Además de la [inyección contextual](../di/contextual-injection.md) de Titan:
un único token, múltiples proveedores, elegidos según el contexto de cada
solicitud. Esto es lo más cercano que tiene Titan a los proveedores con
ámbito de solicitud de NestJS, pero abarca más casos (por inquilino, por
feature flag, por entorno).

## Guards y middleware {#guards--middleware}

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

O registra middleware RPC de forma global. Un middleware es una función simple
`(ctx, next)` registrada en el `MiddlewarePipeline` del servidor HTTP
(no existe `netron.use()`); el servidor HTTP ya conecta la autenticación;
el arranque de la aplicación añade el resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) y
[Netron / Autenticación](../netron/authentication.md)

## Helpers de módulos {#module-helpers}

NestJS tiene helpers como `Test.createTestingModule()` para pruebas.
En Titan, sobrescribe un proveedor ya registrado por un módulo usando
`app.register(token, def, { override: true })` antes de `app.start()`, un módulo
de pruebas o `createTestModule` de `@omnitron-dev/testing/titan` (ten en cuenta que
`Application.create({ providers })` añade proveedores raíz sin
`{ override: true }` y lanza `DuplicateRegistrationError` sobre tokens ya
registrados por `modules`):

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

→ [Pruebas / Sobrescrituras de DI](../testing/di-overrides.md)

## Orden de migración recomendado {#migration-order--recommended}

1. **Arranque (Bootstrap).** Mueve el punto de entrada a `Application.create`;
   conecta los proveedores heredados mediante `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un módulo.** Elige un módulo funcional de bajo riesgo; convierte
   el controlador → `@Service`, los DTO → Zod y los guards → `@Auth`.
3. **Ciclo de vida.** Renombra `OnModuleInit` → `OnInit`, etc.
4. **Errores.** Sustituye las instancias de `HttpException` por el espacio de nombres
   `Errors`.
5. **Configuración / logging.** Elimina `@nestjs/config` y `Logger`; los
   equivalentes integrados se cargan automáticamente.
6. **Repite módulo por módulo.** Patrón strangler-fig, sin big bang.

## Qué ganas {#what-you-gain}

- **RPC agnóstico al transporte.** El mismo servicio por HTTP / WS / TCP /
  Unix sin duplicar manejadores.
- **Métricas nativas de series temporales.** Sin prom-client; backends de
  almacenamiento integrados.
- **Errores tipados de extremo a extremo.** Los errores viajan como clases, no
  como códigos de estado.
- **Paquetes de módulos opcionales.** Instala el módulo seleccionado y sus
  dependencias declaradas. El núcleo de Titan ya incluye logging, validación y transportes.

## Qué es diferente (ni mejor ni peor, solo diferente) {#whats-different-not-better-or-worse-just-different}

- **La validación es con Zod, no con class-validator.** Si tu base de código
  depende en gran medida de DTO decorados con clases, la reescritura requiere trabajo real.
- **Sin semántica de `@Get('/path')`.** Un enfoque RPC-first implica pensar en
  métodos de servicio, no en rutas URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (sin argumento de motivo; suscríbete a `ApplicationEvent.ShutdownStart` para
  `{ reason, details }`)** — una API ligeramente diferente.

## Véase también {#see-also}

- [Conceptos / Principios de diseño](../concepts/design-principles.md)
- [Recetas / Pila de servicio API](../recipes/api-service.md) — el
  equivalente en Titan de la API REST canónica de NestJS
