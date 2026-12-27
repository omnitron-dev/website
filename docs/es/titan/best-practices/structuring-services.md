---
sidebar_position: 1
id: "es/titan/best-practices/structuring-services"
slug: "/es/docs/titan/best-practices/structuring-services"
title: "Estructuración de servicios"
description: "Cómo dimensionar, organizar y componer servicios a medida que crece la base de código."
locale: "es"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Estructuración de servicios {#structuring-services}

Un servicio es la unidad de comportamiento. Un módulo es la unidad de
composición. Si aciertas con sus tamaños, la base de código escala; si no,
no lo hace.

## Dimensiona un servicio según su contexto delimitado {#size-a-service-by-its-bounded-context}

Un servicio debe corresponder a un *contexto delimitado* (*bounded context*): un área cohesiva de
significado de negocio. No a una tabla de base de datos, ni a un endpoint HTTP, ni
a una pantalla. A un contexto delimitado.

| Dimensionamiento incorrecto                 | Mejor                                    |
| ------------------------------------------- | ---------------------------------------- |
| `UsersTableService` (una tabla)             | `UsersService` (el concepto de usuario)  |
| `LoginEndpointService` (una ruta)           | `AuthService` (autenticación en general) |
| `OrderListPageService` (una pantalla)       | `OrdersService` (pedidos en general)     |

Un servicio demasiado pequeño ahoga la base de código en código repetitivo
de coordinación. Un servicio demasiado grande se vuelve incómodo de probar
y refactorizar.

Regla práctica: entre 5 y 15 métodos `@Public` es saludable. Por encima de 20, empieza
a dividir.

## Llamadas entre aplicaciones {#calls-across-applications}

Dentro de un mismo proceso, inyecta el servicio. Entre aplicaciones Titan, expón un servicio Netron versionado y llama a su interfaz tipada a través del cliente de Netron. Asigna una sola vez la política de autorización al método del servicio. El servicio evalúa la misma política para invocadores desde el navegador, la CLI y otros servicios. Concede el acceso según la identidad autenticada de cada invocador.

Usa un transporte de Netron adecuado para la conexión. Por ejemplo, un navegador puede usar HTTP para una solicitud y WebSocket para una suscripción. Netron gestiona el handshake, la invocación de métodos y el entramado de eventos en esas conexiones. Al integrar un proveedor con su propio protocolo de red, mantén ese cliente en el adaptador del proveedor y expón la operación de la aplicación a través de Netron. [Transportes de Netron](../netron/transports.md)

## Agrupa los servicios en módulos por dominio, no por capa {#group-services-into-modules-by-domain-not-by-layer}

**Incorrecto** — por capa:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

El «módulo de controladores» no tiene nada en común: agrupa funcionalidades
sin relación entre sí solo porque comparten el nombre de una capa.

**Correcto** — por dominio:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Ahora `UsersModule` es autocontenido. Refactorizarlo no afecta a
código no relacionado.

## Mantén pequeños los métodos `@Public` {#keep-public-methods-small}

Un método `@Public` es un contrato de red. Debe:

- Recibir una entrada tipada (validada en la frontera).
- Delegar el trabajo en auxiliares privados.
- Devolver una salida tipada.

La mayor parte de la lógica debe residir en métodos privados o en auxiliares inyectados
(repositorios, validadores, calculadoras). El método `@Public` es un
envoltorio.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Leer el método `@Public` muestra al lector el contrato de red y
el flujo de alto nivel. Los auxiliares completan los detalles.

## Evita las llamadas de servicio a servicio en el mismo proceso cuando puedas {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Dos servicios en el mismo proceso pueden llamarse directamente mediante
DI. Esto funciona, pero puede ocultar acoplamiento. Dos patrones preferibles:

- **Repositorio compartido.** Si tanto `UsersService` como `OrdersService`
  necesitan buscar usuarios, ambos inyectan `UsersRepository`. No
  necesitan `UsersService` en sí.
- **Eventos de dominio.** Si `OrdersService` necesita reaccionar a un cambio
  de usuario, suscríbete a `user.updated` en lugar de llamar directamente a
  `UsersService`.

Esto reduce las dependencias directas entre servicios y facilita
dividirlos en procesos separados (más adelante).

## Usa proveedores privados del módulo con libertad {#use-module-private-providers-liberally}

Un proveedor en `providers` pero no en `exports` es invisible para otros
módulos. Úsalo para:

- Repositorios internos (`UsersRepository`).
- Validadores (`UsersValidator`).
- Mapeadores (`UsersDtoMapper`).
- Auxiliares que utiliza la API pública pero que nadie más necesita.

Superficies de exportación más pequeñas implican menos acoplamiento.

## Evita el patrón de «servicio que hereda de servicio» {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Dos problemas:

- **Acoplamiento oculto.** Un cambio en `BaseService` afecta a cada
  subclase.
- **Confusión con la DI.** ¿Qué se inyecta en `BaseService`? ¿Lo
  mismo o cosas distintas según la subclase?

Prefiere la composición: extrae la lógica compartida a un servicio auxiliar
e inyéctalo.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Antipatrones {#anti-patterns}

- **Servicios dios (*God services*).** Un único `AppService` con 30 métodos que abarca todos los
  dominios. Siempre se puede dividir.
- **Servicios anémicos.** Un servicio formado por un solo método que delega en
  una única llamada a un repositorio. Intégralo directamente; el servicio no aporta valor.
- **Acceso directo a la base de datos en métodos `@Public`.** Acopla el contrato
  de red al esquema. Usa un repositorio (aunque sea mínimo).
- **Estado en servicios singleton.** El estado de instancia se comparte entre
  todas las llamadas. Muévelo a un servicio con alcance `Request` o guárdalo
  en la base de datos.
