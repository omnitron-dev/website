---
sidebar_position: 3
id: "es/titan/concepts/mental-model"
slug: "/es/docs/titan/concepts/mental-model"
title: "Modelo mental"
description: "Cómo pensar en una aplicación de Titan en ejecución."
locale: "es"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "017ad18cc1971322"
---

# Modelo mental {#mental-model}

Una imagen de una aplicación de Titan en ejecución, desde tres puntos de vista:

## Punto de vista 1 — Desde fuera del proceso {#viewpoint-1--from-outside-the-process}

Un servicio de Titan, visto desde la red, es **un conjunto de métodos con nombre
detrás de un identificador versionado**. El identificador es `name@semver`, los
métodos son todo lo que esté marcado con `@Public` y el formato en la red es
Netron — elige tu transporte.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

A un cliente no le importa qué contenedor de inyección de dependencias instanció el servicio,
qué módulo lo declaró ni qué fase del ciclo de vida se está ejecutando. Le importa
el contrato de red. **El contrato de red es la interfaz de TypeScript.**

## Punto de vista 2 — Desde dentro de un método de servicio {#viewpoint-2--from-inside-a-service-method}

Dentro del cuerpo de un método, tu servicio es una clase común de TypeScript:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Lo que *no* es visible desde el cuerpo del método — pero es real:

- El contenedor instanció este objeto exactamente una vez (alcance predeterminado:
  Singleton) y lo reutiliza en cada llamada.
- `this.logger` proviene de `LoggerModule` (y puede acotarse mediante
  `logger.child({ service: 'orders' })` o `@Logger('orders')`).
- Debido a que `@Contract(OrdersContract)` se encuentra sobre `@Service`, Netron valida
  el argumento `id` contra `IdSchema` *antes* de que se ejecute el cuerpo del método (lanzando
  `TitanError` `400 INVALID_ARGUMENT` en caso de discrepancia; para `@Validate` o validación de `output`
  con `422 ValidationError`, envuelve con `ValidationMiddleware`).
- Si instalas `@omnitron-dev/titan/tracing` en tu middleware de entrada
  (`extractTraceparent` + `withTrace`), `currentTrace()` permanece vinculado en todo el
  alcance asíncrono (ten en cuenta que Netron no propaga automáticamente las cabeceras `traceparent` en
  `v0.4.49` — conecta explícitamente las cabeceras salientes mediante `formatTraceparent`).
- El comportamiento de los errores en la red depende del transporte:
  - Un `TitanError` (incluidas subclases como `NetronError`, `HttpError`,
    `ValidationError`) viaja intacto con su `code`, `httpStatus`, `message`
    y `details` a través de todos los transportes.
  - Un `Error` / `TypeError` simple lanzado sobre **HTTP** pasa por
    `toTitanError` y se devuelve como `500 INTERNAL_ERROR`. Sobre **transportes
    binarios** (WebSocket, TCP, Unix), el serializador msgpack codifica
    las subclases estándar de `Error` mediante ext `126`, preservando la identidad de la clase y
    el mensaje mientras elimina los seguimientos de pila de forma predeterminada (consulta
    [Serialización](../netron/serialization.md)).

  Esto importa para lo que pones en un mensaje: en transportes binarios **el
  mensaje cruza literalmente**, por lo que `throw new Error(\`bad password for ${user}\`)`
  envía esa cadena al llamador. Lanza un `TitanError` con un mensaje deliberado
  orientado al cliente para fallos esperados, y registra los detalles sensibles
  por separado.

Escribes el método como si todo esto no estuviera ahí. El framework lo conecta
automáticamente.

## Punto de vista 3 — Desde la perspectiva del ciclo de vida {#viewpoint-3--from-the-lifecycles-perspective}

La máquina de estados del ciclo de vida ve la aplicación como **un conjunto de proveedores
ordenados topológicamente**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

El framework garantiza:

- El `onInit` de un proveedor solo se llama después de que se haya resuelto el
  `onInit` de cada dependencia.
- Los proveedores se desmontan (`onDestroy` / `dispose` / `@PreDestroy`) antes de que
  sus módulos propietarios ejecuten `onStop` / `onDestroy` en orden inverso de dependencia
  de módulos.
- Un fallo durante `onInit` temprano rechaza `Application.create()`; un fallo
  durante `onStart` del módulo revierte los módulos iniciados mediante `onStop` y desecha
  el contenedor.
- Un fallo durante `onStop` / `onDestroy` (sin tiempo de espera agotado) se registra y
  la limpieza continúa para los módulos y proveedores restantes.

Esta es la misma garantía que ofrecen los frameworks modernos de DI (Spring, Guice, Dagger).
La implementación del estado del ciclo de vida está disponible en el
[repositorio fuente](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/titan/src/application/_internal/lifecycle-state.ts).
Ese archivo fuente no es una importación de paquete compatible; usa las
[API públicas de aplicación y ciclo de vida](../../reference/api-index.mdx).

## Tres cosas que interiorizar {#three-things-to-internalise}

### 1. El contenedor es el mundo {#1-the-container-is-the-world}

Cuando te preguntes «¿de dónde viene X?», la respuesta es «el
contenedor lo resolvió a partir de un proveedor declarado en algún módulo». Siempre.
No hay globales. No hay singletons almacenados en `Object` ni
importados desde un archivo `state.ts`. Si te encuentras recurriendo a
estado a nivel de módulo, estás saliendo del modelo de Titan.

### 2. Los métodos son simplemente métodos {#2-methods-are-just-methods}

Un método `@Public` no se diferencia de un método privado salvo en que
Netron puede despachar hacia él. Puedes llamar a `this.findById(...)` desde
dentro de la misma clase; es una llamada a método normal. Puedes llamar a
`other.findById(...)` desde otro servicio en el mismo proceso; es
una llamada a método normal. Solo cuando la llamada cruza la red interviene Netron
— y la intervención de Netron es invisible para el cuerpo del método.

Por eso probar servicios de Titan es fácil: instancia la clase con
dependencias simuladas (mocks) y llama a los métodos directamente. No se necesita ningún «cliente de pruebas»
a menos que estés probando la capa de red en sí.

### 3. El framework se aparta del camino {#3-the-framework-gets-out-of-the-way}

Una vez que una `Application` ha arrancado, el framework no hace casi nada
durante una petición. Netron decodifica un paquete, busca un servicio en un
mapa, valida parámetros, llama al método y codifica el resultado. El
contenedor no se consulta en cada llamada (los servicios son singletons por
defecto; sus instancias ya están en memoria). El ciclo de vida no se
consulta (ha terminado `onStart` y está esperando `onStop`).

Estás ejecutando un método de TypeScript en un proceso de Node.js. El
framework es el andamiaje circundante, no un intérprete por cada llamada.

## Qué significa esto para el rendimiento {#what-this-means-for-performance}

La ruta crítica de un servicio de Titan es:

1. El transporte recibe bytes.
2. msgpack deserializa en una petición.
3. Búsqueda del descriptor de servicio (una búsqueda en un Map).
4. Validación de parámetros (validador Zod precompilado).
5. Invocación del método.
6. Serialización del resultado.
7. El transporte envía bytes.

Los pasos 3–6 son código del framework. Son O(1) por llamada. El contenedor de DI
no está en la ruta crítica. El ciclo de vida no está en la ruta crítica. El
bus de eventos no está en la ruta crítica.

Cuando ajustas Titan para mejorar el rendimiento, estás ajustando el cuerpo de tu método,
tus esquemas de validación y la configuración de tu transporte. El
framework en sí es prácticamente invisible en tiempo de ejecución.

Consulta [arranque de la aplicación](../application/bootstrap.md) para ver el orden en que Titan construye el contenedor e inicia los transportes.
