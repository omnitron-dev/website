---
sidebar_position: 3
id: "es/titan/concepts/mental-model"
slug: "/es/docs/titan/concepts/mental-model"
title: "Modelo mental"
description: "Comprende una aplicación Titan en ejecución desde tres puntos de vista: el contrato de red de Netron, el funcionamiento interno de los servicios de inyección de dependencias (DI) y el ciclo de vida de los módulos."
locale: "es"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Modelo mental {#mental-model}

Una visión de una aplicación Titan en ejecución desde tres puntos de vista:

## Punto de vista 1 — Desde fuera del proceso {#viewpoint-1--from-outside-the-process}

Un servicio Titan, visto desde la red, es **un conjunto de métodos con
nombre detrás de un identificador con versión**. El identificador es
`name@semver`, los métodos son todo lo que esté marcado con `@Public` y
el formato de transmisión es Netron; tú eliges el transporte.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

A un cliente no le importa qué contenedor de DI instanció el servicio,
qué módulo lo declaró ni qué fase del ciclo de vida se está ejecutando.
Le importa el contrato de red. **El contrato de red es la interfaz de
TypeScript.**

## Punto de vista 2 — Desde dentro de un método de servicio {#viewpoint-2--from-inside-a-service-method}

Dentro del cuerpo de un método, tu servicio es una clase normal de TypeScript:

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

Lo que *no* es visible desde el cuerpo del método, pero sí ocurre en realidad:

- El contenedor instanció este objeto exactamente una vez (ámbito por
  defecto: Singleton) y lo reutiliza en cada llamada.
- `this.logger` proviene de `LoggerModule` (y puede acotarse mediante
  `logger.child({ service: 'orders' })` o `@Logger('orders')`).
- Como `@Contract(OrdersContract)` está situado encima de `@Service`, Netron
  valida el argumento `id` frente a `IdSchema` *antes* de que se ejecute el
  cuerpo del método (lanzando `TitanError` `400 INVALID_ARGUMENT` si no
  coincide; para validación con `@Validate` o de `output` con
  `422 ValidationError`, envuelve con `ValidationMiddleware`).
- Si instalas `@omnitron-dev/titan/tracing` en tu middleware de entrada
  (`extractTraceparent` + `withTrace`), `currentTrace()` permanece vinculado
  a lo largo del ámbito asíncrono (ten en cuenta que Netron no propaga
  automáticamente las cabeceras `traceparent` en `v0.4.51`: configura
  explícitamente las cabeceras salientes mediante `formatTraceparent`).
- El comportamiento de los errores en la red depende del transporte:
  - Un `TitanError` (incluidas subclases como `NetronError`, `HttpError` y
    `ValidationError`) viaja intacto con su `code`, `httpStatus`, `message`
    y `details` a través de todos los transportes.
  - Un `Error` / `TypeError` estándar lanzado sobre **HTTP** pasa por
    `toTitanError` y se devuelve como `500 INTERNAL_ERROR`. Sobre
    **transportes binarios** (WebSocket, TCP, Unix), el serializador msgpack
    codifica las subclases estándar de `Error` mediante ext `126`,
    conservando la identidad de la clase y el mensaje mientras elimina las
    trazas de pila por defecto (consulta
    [Serialización](../netron/serialization.md)).

  Esto importa por lo que incluyes en un mensaje: en los transportes binarios
  **el mensaje viaja literalmente**, de modo que
  `throw new Error(\`bad password for ${user}\`)` envía esa cadena al
  llamador. Lanza un `TitanError` con un mensaje pensado específicamente para
  el cliente en los fallos esperados y registra aparte los detalles
  sensibles.

Escribes el método como si nada de esto estuviera ahí. El framework se
encarga de conectarlo.

## Punto de vista 3 — Desde la perspectiva del ciclo de vida {#viewpoint-3--from-the-lifecycles-perspective}

La máquina de estados del ciclo de vida ve la aplicación como **un
conjunto de proveedores ordenados topológicamente**:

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

El framework garantiza que:

- El `onInit` de un proveedor solo se invoca después de que se haya
  resuelto el `onInit` de cada una de sus dependencias.
- Los proveedores se desmontan (`onDestroy` / `dispose` / `@PreDestroy`)
  antes de que sus módulos propietarios ejecuten `onStop` / `onDestroy` en
  orden inverso al de las dependencias entre módulos.
- Un fallo durante el `onInit` temprano rechaza `Application.create()`; un
  fallo durante el `onStart` de un módulo revierte los módulos iniciados
  mediante `onStop` y libera el contenedor.
- Un fallo durante `onStop` / `onDestroy` (sin tiempo de espera agotado) se
  registra y la limpieza continúa para los módulos y proveedores restantes.

Es la misma garantía que ofrecen los frameworks modernos de DI (Spring,
Guice, Dagger). La implementación del estado del ciclo de vida está
disponible en el
[repositorio de código fuente](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts).
Ese archivo de código fuente no es una importación de paquete compatible;
utiliza las
[API de aplicación y ciclo de vida](../../reference/api-index.mdx) públicas.

## Tres ideas clave que interiorizar {#three-things-to-internalise}

### 1. El contenedor es el mundo {#1-the-container-is-the-world}

Cuando te preguntes «¿de dónde viene X?», la respuesta es «el contenedor lo
resolvió a partir de un proveedor declarado en algún módulo». Siempre. No
hay variables globales. No hay singletons almacenados en `Object` ni
importados desde un archivo `state.ts`. Si te descubres recurriendo a un
estado a nivel de módulo, te estás saliendo del modelo de Titan.

### 2. Los métodos son simplemente métodos {#2-methods-are-just-methods}

Un método `@Public` no se diferencia en nada de un método privado salvo
en que Netron puede despachar llamadas hacia él. Puedes llamar a
`this.findById(...)` desde dentro de la misma clase; es una llamada a
método normal. Puedes llamar a `other.findById(...)` desde otro servicio en
el mismo proceso; es una llamada a método normal. Solo cuando la llamada
cruza la red interviene Netron, y la intervención de Netron es invisible
para el cuerpo del método.

Por eso probar servicios Titan es sencillo: instancia la clase con
dependencias simuladas (mocks) y llama directamente a los métodos. No hace
falta ningún «cliente de pruebas» a menos que estés probando la capa de
red en sí.

### 3. El framework se aparta del camino {#3-the-framework-gets-out-of-the-way}

Una vez que una `Application` ha arrancado, el framework casi no hace
nada durante una petición. Netron decodifica un paquete, busca un servicio
en un mapa, valida los parámetros, invoca el método y codifica el
resultado. No se consulta el contenedor en cada llamada (los servicios son
singletons por defecto; sus instancias ya están en memoria). No se
consulta el ciclo de vida (ya terminó `onStart` y está esperando a
`onStop`).

Estás ejecutando un método de TypeScript sobre un proceso de Node.js. El
framework es el andamiaje que lo rodea, no un intérprete por llamada.

## Qué significa esto para el rendimiento {#what-this-means-for-performance}

La ruta crítica de un servicio Titan es:

1. El transporte recibe bytes.
2. msgpack deserializa en una petición.
3. Búsqueda del descriptor del servicio (una búsqueda en un `Map`).
4. Validación de parámetros (validador Zod precompilado).
5. Invocación del método.
6. Serialización del resultado.
7. El transporte envía bytes.

Los pasos 3–6 son código del framework. Son O(1) por llamada. El
contenedor de DI no está en la ruta crítica. El ciclo de vida no está en
la ruta crítica. El bus de eventos no está en la ruta crítica.

Cuando optimizas Titan para obtener mayor rendimiento (throughput), estás
optimizando el cuerpo de tu método, tus esquemas de validación y la
configuración de tu transporte. El framework en sí es prácticamente
invisible en tiempo de ejecución.

Consulta [arranque de la aplicación](../application/bootstrap.md) para ver el orden en que Titan construye el contenedor e inicia los transportes.
