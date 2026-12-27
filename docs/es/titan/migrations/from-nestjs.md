---
sidebar_position: 2
id: "es/titan/migrations/from-nestjs"
slug: "/es/docs/titan/migrations/from-nestjs"
title: "Desde NestJS"
description: "Mapeo concepto por concepto de NestJS a Titan."
locale: "es"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Desde NestJS {#from-nestjs}

NestJS y Titan comparten un enfoque basado en decoradores y centrado en
contenedores: la mayoría de los conceptos tienen un mapeo directo. Las
diferencias reales están donde Titan tomó decisiones distintas; esta
página las señala explícitamente para que no luches contra el framework.

## De un vistazo {#at-a-glance}

| NestJS                              | Titan                                              | Nota                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Misma forma                          |
| `@Injectable()`                     | `@Injectable()`                                    | Igual                                |
| `@Controller()`                     | `@Service({ name, version })`                      | Contrato RPC, no ruta HTTP           |
| `@Get()` / `@Post()` etc.           | `@Public()`                                        | Exposición independiente del transporte |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Igual                                |
| `@Optional()`                       | `@Optional()`                                      | Igual                                |
| `@Global()`                         | `@Global()` + `global: true` en DynamicModule      | Ambos disponibles                    |
| `OnModuleInit`                      | `OnInit`                                           | Nombre ligeramente distinto          |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Nombre ligeramente distinto          |
| `OnApplicationBootstrap`            | `OnStart`                                          | Nombre ligeramente distinto          |
| `OnApplicationShutdown`             | `OnStop`                                           | Más `OnDestroy` para finalización    |
| `ModuleRef.get()`                   | `app.resolve(Token)` o `container.resolve(Token)`  | Misma idea                           |
| `DynamicModule`                     | `DynamicModule`                                    | Misma forma                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Mismos patrones                      |
| `HttpException` / `RpcException`    | `TitanError` y subclases                           | Jerarquía diferente                  |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (integrado)                         | Similar, fusión de múltiples fuentes |
| `Logger`                            | `LoggerService` (integrado basado en pino)         | 4 niveles                            |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Mismo patrón `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Multicapa nativa (L1/L2)             |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Tres algoritmos                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Descomposición diferente       |
| Guards (`@UseGuards`)               | `@Auth(...)` o middleware vía Netron               | Superficie específica de autenticación |
| Interceptors                        | Middleware RPC (por llamada) + middleware DI (por resolución) | Dos capas distintas       |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Esquemas Zod, no class-validator     |
| Filters (`@UseFilters`)             | Jerarquía de clases de error + middleware          | Los errores son valores, no eventos  |

## La mayor diferencia — controladores frente a servicios {#the-biggest-delta--controllers-vs-services}

El mayor cambio mental: los controladores de NestJS conocen HTTP
(`@Get`, `@Post`, `@Param`, `@Body`). El `@Service` de Titan es
**independiente del transporte**. La misma clase de servicio es
accesible por HTTP, WebSocket, TCP y Unix: el framework despacha al
mismo cuerpo de método en todos los casos.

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

Las URL y el mapeo de parámetros ya no forman parte del contrato. Los
clientes llaman directamente a `users.findById('u_42')`: el formato de
transmisión en red es responsabilidad del framework.

→ Consulta [Netron / Servicios](../netron/services.md) para conocer la
semántica completa del contrato.

## Hooks del ciclo de vida {#lifecycle-hooks}

| Interfaz de NestJS           | Interfaz de Titan       | Cuándo se ejecuta                                      |
| ---------------------------- | ----------------------- | ------------------------------------------------------ |
| `OnModuleInit`               | `OnInit`                | Después de la construcción, antes del arranque         |
| `OnApplicationBootstrap`     | `OnStart`               | Una vez que completan todos los `onInit`               |
| `OnApplicationShutdown(sig)` | `OnStop`                | En `app.stop()` (en orden inverso de dependencias)     |
| `OnModuleDestroy`            | `OnDestroy`             | Fase final de limpieza                                 |

Mapea tus hooks existentes según corresponda. El argumento `signal` en
`OnApplicationShutdown` pasa a ser un `ShutdownReason`, pero el método
de la interfaz `OnStop` no recibe ningún argumento. Si necesitas el
motivo, registra un manejador de apagado mediante `app.onStop((reason,
details) => …)`, que sí lo recibe.

→ [Aplicación / Ciclo de vida](../application/lifecycle.md)

## Validación — class-validator → Zod {#validation--class-validator--zod}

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

El esquema **es** el tipo. Sin clases DTO separadas; sin exceso de
decoradores; `z.infer` te proporciona tipos exactos en tiempo de
compilación.

→ [Validación / Contratos](../validation/contracts.md)

## Errores — filtros de excepciones → errores tipados {#errors--exception-filters--typed-errors}

NestJS captura mediante filtros:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: los errores son valores; el framework los serializa a través de
la red manteniendo intacta su clase.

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

No hacen falta clases de filtro. La clase de error es el contrato de
transmisión.

→ [Errores](../errors/overview.md)

## Ámbitos de DI {#di-scopes}

| Ámbito de NestJS   | Equivalente en Titan (Nexus) |
| ------------------ | ---------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`            |
| `Scope.REQUEST`    | `Scope.Request`              |
| `Scope.TRANSIENT`  | `Scope.Transient`            |
| (sin análogo)      | `Scope.Scoped`               |

Además, la [inyección contextual](../di/contextual-injection.md) de
Titan —un token, múltiples proveedores, elegidos por contexto de
solicitud— es lo más cercano que tiene Titan a los proveedores con
ámbito de solicitud de NestJS, pero cubre más casos (por inquilino,
por feature flag, por entorno).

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

O registra middleware RPC de forma global. Un middleware es una función
simple `(ctx, next)` registrada en el `MiddlewarePipeline` del servidor
HTTP (no existe `netron.use()`); el servidor HTTP ya conecta la
autenticación y el arranque de la aplicación añade el resto:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) y
[Netron / Autenticación](../netron/authentication.md)

## Utilidades de módulos {#module-helpers}

NestJS dispone de utilidades como `Test.createTestingModule()` para
pruebas. Titan sobrescribe un proveedor registrándolo **al final**: pasa
el arreglo de tuplas `providers` a `Application.create`; las entradas se
conectan después de los propios proveedores de los módulos, de modo que
prevalece el último registro para un token:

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

→ [Pruebas / Sobrescrituras de DI](../testing/di-overrides.md)

## Orden de migración — recomendado {#migration-order--recommended}

1. **Arranque.** Mueve el punto de entrada a `Application.create`;
   integra los proveedores heredados mediante `providers: [[TOKEN, { useValue: ... }]]`.
2. **Un módulo.** Elige un módulo funcional de bajo riesgo; convierte
   el controlador → `@Service`, los DTO → Zod y los guards → `@Auth`.
3. **Ciclo de vida.** Renombra `OnModuleInit` → `OnInit`, etc.
4. **Errores.** Sustituye las instancias de `HttpException` por el
   espacio de nombres `Errors`.
5. **Configuración / logging.** Prescinde de `@nestjs/config` y
   `Logger`: los equivalentes integrados se cargan automáticamente.
6. **Repite módulo por módulo.** Patrón strangler-fig, sin cambios de
   golpe.

## Qué ganas {#what-you-gain}

- **RPC independiente del transporte.** El mismo servicio por HTTP / WS /
  TCP / Unix sin duplicar manejadores.
- **Métricas de series temporales nativas.** Sin prom-client; backends
  de almacenamiento integrados.
- **Errores tipados de extremo a extremo.** Los errores viajan como
  clases, no como códigos de estado.
- **Paquetes de módulos opcionales.** Instala el módulo seleccionado y
  sus dependencias declaradas. El núcleo de Titan ya incluye logging,
  validación y transportes.

## Qué es diferente (ni mejor ni peor, solo diferente) {#whats-different-not-better-or-worse-just-different}

- **La validación es con Zod, no con class-validator.** Si tu base de
  código tiene muchos DTO con decoradores de clase, la reescritura
  requiere trabajo real.
- **Sin semántica de `@Get('/path')`.** Un enfoque RPC-first implica
  pensar en métodos de servicio, no en rutas URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (sin argumento); el
  `ShutdownReason` se entrega a los manejadores registrados mediante
  `app.onStop((reason, details) => …)`** — una API ligeramente distinta.

## Véase también {#see-also}

- [Conceptos / Principios de diseño](../concepts/design-principles.md)
- [Recetas / Pila de servicio API](../recipes/api-service.md) — el
  equivalente en Titan de la API REST canónica de NestJS
