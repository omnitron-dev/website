---
sidebar_position: 3
id: "es/titan/concepts/mental-model"
slug: "/es/docs/titan/concepts/mental-model"
title: "Modelo mental"
description: "Cómo pensar sobre una aplicación Titan en ejecución."
locale: "es"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "98a1714eb0fb7fa5"
---

# Modelo mental {#mental-model}

Una imagen de una aplicación Titan en ejecución, desde tres puntos de vista:

## Punto de vista 1: desde fuera del proceso {#viewpoint-1--from-outside-the-process}

Un servicio de Titan, visto desde la red, es **un conjunto de métodos con
nombre detrás de un identificador versionado**. El identificador es `name@semver`,
los métodos son todo aquello marcado con `@Public` y el formato de transmisión
es Netron (elige tu transporte).

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

A un cliente no le importa qué contenedor de inyección de dependencias (DI)
instanció el servicio, qué módulo lo declaró ni qué fase del ciclo de vida
se está ejecutando. Le importa el contrato de transmisión. **El contrato de
transmisión es la interfaz de TypeScript.**

## Punto de vista 2: desde dentro de un método de servicio {#viewpoint-2--from-inside-a-service-method}

Dentro del cuerpo de un método, tu servicio es una clase normal de TypeScript:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

Lo que *no* es visible desde el cuerpo del método, pero es real:

- El contenedor instanció este objeto exactamente una vez (ámbito por defecto:
  `Singleton`) y lo reutiliza en cada llamada.
- `this.logger` está vinculado al nombre del servicio, por lo que cada línea
  de registro incluye `service: 'orders'` automáticamente.
- El parámetro `id` se ha validado contra `IdSchema` *antes* de que se
  ejecute el cuerpo del método.
- Hay un contexto de traza adjunto al ámbito asíncrono actual; las llamadas
  desde este método a otros servicios lo propagan.
- Todo lo que lance este método llega al cliente **como su propia clase**.
  Un `TitanError` llega como un `TitanError` con su `code`, `message` y
  detalles; un `Error` común llega como un `Error` y un `TypeError` como un
  `TypeError`: el serializador registra los errores estándar junto con
  `TitanError`, por lo que la identidad de clase sobrevive a la transmisión.
  No existe ninguna clase `NetronError` ni ningún envoltorio `InternalError`.

  Esto importa para lo que pones en un mensaje: **el mensaje cruza tal cual**,
  así que `throw new Error(\`bad password for ${user}\`)` envía esa cadena al
  llamador. Las trazas de pila son la parte que se elimina por defecto (véase
  [Serialización](../netron/serialization.md)); el mensaje no. Lanza un
  `TitanError` con un mensaje deliberado para cualquier cosa que deba ver un
  cliente y registra el detalle por separado.

Escribes el método como si todo esto no estuviera ahí. El framework se encarga
de conectarlo.

## Punto de vista 3: desde la perspectiva del ciclo de vida {#viewpoint-3--from-the-lifecycles-perspective}

La máquina de estados del ciclo de vida ve la aplicación como **un conjunto de
proveedores ordenados topológicamente**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

El framework garantiza que:

- El método `onInit` de un proveedor solo se llama después de que se haya
  resuelto el `onInit` de cada una de sus dependencias.
- El método `onStop` de un proveedor se llama antes que el `onStop` de
  cualquiera de sus dependencias.
- Un fallo durante `onInit` aborta todo el arranque; en la limpieza se llama
  al `onStop` de los proveedores inicializados parcialmente.
- Un fallo durante `onStop` no aborta el apagado; el fallo se registra y se
  ejecuta el `onStop` del siguiente proveedor.

Esta es la misma garantía que ofrecen los frameworks modernos de DI (Spring,
Guice, Dagger). La implementación del estado del ciclo de vida está disponible
en el [repositorio de código fuente](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/titan/src/application/_internal/lifecycle-state.ts).
Ese archivo fuente no es una importación de paquete compatible; usa las
[API públicas de aplicación y ciclo de vida](../../reference/api-index.mdx).

## Tres cosas para interiorizar {#three-things-to-internalise}

### 1. El contenedor es el mundo {#1-the-container-is-the-world}

Cuando te preguntes «¿de dónde viene X?», la respuesta es «el contenedor lo
resolvió a partir de un proveedor declarado en algún módulo». Siempre. No hay
variables globales. No hay singletons guardados en `Object` ni importados desde
un archivo `state.ts`. Si te ves recurriendo a estado a nivel de módulo, te
estás saliendo del modelo de Titan.

### 2. Los métodos son solo métodos {#2-methods-are-just-methods}

Un método `@Public` no se diferencia en nada de un método privado salvo en que
Netron puede despachar llamadas hacia él. Puedes llamar a `this.findById(...)`
desde dentro de la misma clase; es una llamada a método normal. Puedes llamar
a `other.findById(...)` desde otro servicio en el mismo proceso; es una
llamada a método normal. Solo cuando la llamada cruza la red interviene
Netron, y la intervención de Netron es invisible para el cuerpo del método.

Por eso probar los servicios de Titan es fácil: instancia la clase con
dependencias simuladas y llama directamente a los métodos. No hace falta ningún
«cliente de pruebas» a menos que estés probando la capa de transmisión en sí.

### 3. El framework se quita de en medio {#3-the-framework-gets-out-of-the-way}

Una vez que una `Application` ha arrancado, el framework casi no hace nada
durante una petición. Netron decodifica un paquete, busca un servicio en un
mapa, valida los parámetros, llama al método y codifica el resultado. No se
consulta al contenedor en cada llamada (los servicios son singletons por
defecto; sus instancias ya están en memoria). No se consulta al ciclo de vida
(ya terminó `onStart` y está esperando `onStop`).

Estás ejecutando un método de TypeScript en un proceso de Node.js. El
framework es el andamiaje que lo rodea, no un intérprete por llamada.

## Qué significa esto para el rendimiento {#what-this-means-for-performance}

La ruta crítica de un servicio Titan es:

1. El transporte recibe los bytes.
2. msgpack deserializa en una petición.
3. Búsqueda del descriptor de servicio (una búsqueda en un `Map`).
4. Validación de parámetros (validador Zod precompilado).
5. Invocación del método.
6. Serialización del resultado.
7. El transporte envía los bytes.

Los pasos 3 a 6 son código del framework. Son O(1) por llamada. El contenedor
de DI no está en la ruta crítica. El ciclo de vida no está en la ruta crítica.
El bus de eventos no está en la ruta crítica.

Cuando ajustas Titan para mejorar el rendimiento, estás ajustando el cuerpo
de tu método, tus esquemas de validación y la configuración de tu transporte.
El framework en sí es prácticamente invisible en tiempo de ejecución.

Consulta [arranque de la aplicación](../application/bootstrap.md) para conocer el orden en el que Titan construye el contenedor e inicia los transportes.
