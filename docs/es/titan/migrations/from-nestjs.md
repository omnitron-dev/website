---
sidebar_position: 2
id: "es/titan/migrations/from-nestjs"
slug: "/es/docs/titan/migrations/from-nestjs"
title: "Desde NestJS"
description: "Mapeo concepto por concepto de NestJS a Titan."
locale: "es"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Desde NestJS {#from-nestjs}

NestJS y Titan comparten un enfoque basado en decoradores y centrado
en el contenedor; la mayoría de los conceptos se corresponden directamente.
Las diferencias reales están en los puntos donde Titan tomó decisiones distintas;
esta página las señala explícitamente para que no luches contra el framework.

## Vista rápida {#at-a-glance}

| NestJS                              | Titan                                              | Nota                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Misma forma                          |
| `@Injectable()`                     | `@Injectable()`                                    | Igual                                |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, no ruta HTTP           |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposición independiente del transporte |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Igual                                |
| `@Optional()`                       | `@Optional()`                                      | Igual                                |
| `@Global()`                         | `@Global()` + `global: true` en DynamicModule      | Ambos disponibles                    |
| `OnModuleInit`                      | `OnInit` (`onInit()` en proveedores)               | Nombre ligeramente distinto          |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` en proveedores) | Nombre ligeramente distinto      |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Nivel de módulo / aplicación (no proveedores) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Nivel de módulo / aplicación (no proveedores) |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Misma idea                           |
| `DynamicModule`                     | `DynamicModule`                                    | Misma forma                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mismos patrones                      |
| `HttpException` / `RpcException`    | `TitanError` y subclases                           | Jerarquía diferente                  |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Similar, fusión multifuente          |
| `Logger`                            | `LoggerService` (integrado basado en pino)         | 6 niveles (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mismo patrón `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multicapa nativa (L1/L2)             |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tres algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Descomposición diferente       |
| Guards (`@UseGuards`)               | `@Auth(...)` o middleware vía Netron               | Superficie específica de autenticación |
| Interceptors                        | Middleware RPC (por llamada) + middleware de DI (por resolución) | Dos capas distintas      |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Esquemas Zod, no class-validator     |
| Filters (`@UseFilters`)             | Jerarquía de clases de error + middleware          | Los errores son valores, no eventos  |

## La mayor diferencia: controladores frente a servicios {#the-biggest-delta--controllers-vs-services}

El mayor cambio de mentalidad: los controladores de NestJS conocen HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). El `@Service` de Titan es **independiente del
transporte**. La misma clase de servicio es accesible por HTTP, WebSocket,
TCP y Unix: el framework despacha al mismo cuerpo del método
en todos los casos.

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

Las URL y el mapeo de parámetros ya no forman parte del contrato.
Los clientes llaman directamente a `users.findById('u_42')`; el formato de transmisión
es responsabilidad del framework.

→ Consulta [Netron / Servicios](../netron/services.md) para ver la semántica
completa del contrato.

## Hooks del ciclo de vida {#lifecycle-hooks}

| Interfaz de NestJS           | Equivalente en Titan                                   | Se ejecuta cuando                                |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| `OnModuleInit`               | `OnInit` (`onInit()` en `@Injectable` / `@Service`)    | Tras la construcción, antes del inicio           |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Una vez que finaliza `onInit` de los proveedores |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | En `app.stop()` (en orden inverso)               |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` en proveedores) | Fase final de eliminación del contenedor DI    |

Ten en cuenta que Nexus DI solo invoca `onInit()` y `onDestroy()` / `dispose()` en
proveedores `@Injectable()` / `@Service()`; coloca `onStart(app)` y `onStop(app)`
en clases `@Module` o registra callbacks `app.onStart()` / `app.onStop()`.
Ni `onStop(app)` del módulo ni `app.onStop(() => ...)` reciben el
`ShutdownReason`; suscríbete a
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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

El esquema **es** el tipo. Sin clase DTO separada; sin exceso de
decoradores; `z.infer` te da tipos exactos en tiempo de compilación.

→ [Validación / Contratos](../validation/contracts.md)

## Errores: filtros de excepciones → errores tipados {#errors--exception-filters--typed-errors}

NestJS captura los errores mediante filtros:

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

No se necesitan clases de filtro. La clase de error es el contrato de transmisión.

→ [Errores](../errors/overview.md)

## Ámbitos de DI {#di-scopes}

| Ámbito en NestJS   | Equivalente en Titan (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (sin análogo)      | `Scope.Scoped`           |

Además de la [inyección contextual](../di/contextual-injection.md) de Titan:
un token, múltiples proveedores, elegidos según el contexto de cada solicitud. Esto es
lo más cercano que tiene Titan a los proveedores con ámbito de solicitud de NestJS, pero
cubre más casos (por tenant, por feature flag, por entorno).

## Guards / middleware {#guards--middleware}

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
(no existe `netron.use()`); el servidor HTTP
ya conecta la autenticación y el arranque de la aplicación añade el resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) y
[Netron / Autenticación](../netron/authentication.md)

## Utilidades de módulos {#module-helpers}

NestJS tiene utilidades como `Test.createTestingModule()` para pruebas.
Titan sobrescribe un proveedor registrándolo **al final**: pasa el
array de tuplas `providers` a `Application.create`; las entradas se conectan
después de los propios proveedores de los módulos, por lo que prevalece el último registro para un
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

→ [Pruebas / Sobrescrituras de DI](../testing/di-overrides.md)

## Orden de migración recomendado {#migration-order--recommended}

1. **Arranque.** Mueve el punto de entrada a `Application.create`;
   adapta proveedores heredados mediante `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un módulo.** Elige un módulo de funcionalidades de bajo riesgo; convierte
   el controlador → `@Service`, los DTO → Zod y los guards → `@Auth`.
3. **Ciclo de vida.** Renombra `OnModuleInit` → `OnInit`, etc.
4. **Errores.** Reemplaza las instancias de `HttpException` por el espacio de nombres
   `Errors`.
5. **Configuración / logging.** Elimina `@nestjs/config` y `Logger`:
   los equivalentes integrados se cargan automáticamente.
6. **Repite módulo por módulo.** Estrategia strangler-fig, sin cambios de golpe.

## Lo que ganas {#what-you-gain}

- **RPC independiente del transporte.** El mismo servicio por HTTP / WS / TCP /
  Unix sin duplicar manejadores.
- **Métricas de series temporales nativas.** Sin prom-client; backends de almacenamiento
  integrados.
- **Errores tipados de extremo a extremo.** Los errores viajan como clases, no como
  códigos de estado.
- **Paquetes de módulos opcionales.** Instala el módulo elegido y sus dependencias
  declaradas. El núcleo de Titan ya incluye logging, validación y transportes.

## Lo que es diferente (ni mejor ni peor, simplemente distinto) {#whats-different-not-better-or-worse-just-different}

- **La validación usa Zod, no class-validator.** Si tu base de código
  depende mucho de DTO con decoradores de clase, la reescritura lleva trabajo real.
- **Sin semántica `@Get('/path')`.** Un enfoque RPC-first implica pensar en
  métodos de servicio, no en rutas URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (sin argumento de motivo; suscríbete a `ApplicationEvent.ShutdownStart` para obtener
  `{ reason, details }`)** — una API ligeramente distinta.

## Véase también {#see-also}

- [Conceptos / Principios de diseño](../concepts/design-principles.md)
- [Recetas / Pila de servicios API](../recipes/api-service.md): el
  equivalente en Titan de la API REST canónica de NestJS
