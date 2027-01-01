---
sidebar_position: 1
id: "es/titan/concepts/design-principles"
slug: "/es/docs/titan/concepts/design-principles"
title: "Principios de diseño"
description: "Las siete decisiones de ingeniería que dan forma a cada API en Titan."
locale: "es"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Principios de diseño {#design-principles}

Todo framework tiene unas pocas decisiones fundamentales. Titan tiene siete. No
son negociables dentro del framework: son la base de su diseño, la razón por la
que sus API tienen la forma que tienen y lo que cambia cuando construyes sobre él.

## 1. Explicitud frente a magia {#1-explicitness-over-magic}

Registra los proveedores e importaciones de la aplicación de forma explícita:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Algunas API también utilizan descubrimiento y convenciones: los decoradores de
programador/eventos escanean los proveedores registrados, el descubrimiento de
módulos puede cargar rutas configuradas y ciertos decoradores de método leen
campos de instancia convencionales o un respaldo ambiental. Inspecciona el
contrato de conexión de cada decorador en lugar de asumir que la inyección por
constructor es la única fuente de una dependencia.

## 2. Paga solo por lo que usas {#2-pay-only-for-what-you-use}

Los módulos de Titan son paquetes de espacio de trabajo separados, pero el
núcleo de Titan ya depende de Pino, Zod, soporte para WebSocket y otras
bibliotecas de tiempo de ejecución. Config y Logger se cargan por defecto a
menos que los módulos principales estén deshabilitados. Una integración que no
se utiliza puede evitar la inicialización sin eliminar su paquete del grafo de
instalación.

Consulta el [inventario de dependencias de módulos](../modules/module-map.mdx#install-footprint)
y los manifiestos de los paquetes para comprender el costo de instalación. La
separación en paquetes por sí sola no garantiza una menor huella en tiempo de
ejecución ni compatibilidad independiente de versiones.

## 3. Las mismas primitivas operan el sistema {#3-the-same-primitives-operate-the-system}

Omnitron se apoya en el ciclo de vida, la DI de Titan y Netron RPC. La CLI y la
Console utilizan servicios publicados del daemon. Los servicios independientes de
Titan siguen necesitando su propia conexión, autenticación e instrumentación; no
adquieren el servidor de métricas HTTP del daemon ni los puentes del
orquestador simplemente importando un módulo.

El RPC de salud y las sondas HTTP son puntos de entrada diferentes. Rastrea la
ruta o el método de servicio real que utiliza un operador antes de atribuir su
comportamiento a un módulo.

## 4. El contrato es un tipo de TypeScript {#4-the-contract-is-a-typescript-type}

El contrato en red entre el servidor y cualquier cliente —navegador, móvil,
servicio a servicio, CLI— es la **propia interfaz de servicio de TypeScript**.
No hay paso de generación de código. No hay una especificación OpenAPI que
mantener sincronizada. No hay compilación de protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Un cambio de firma en el servidor hace fallar la compilación en cada llamador en
la misma invocación de `tsc`. La divergencia es un error de compilación, no una
alerta de producción a las 3 de la mañana.

## 5. Los errores son valores {#5-errors-are-values}

Los métodos de servicio que pueden fallar lanzan errores tipados (`TitanError` y
sus subclases), cada uno con un estado de estilo HTTP, una carga útil `details`
estructurada y un `code` estable. El cliente recibe el mismo error tipado con
la misma carga útil.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Sobre el transporte **HTTP**, las instancias nativas de `Error` que se propagan
desde tu código se convierten mediante `toTitanError` en
`ErrorCode.INTERNAL_ERROR` (estado `500`) y se registran en el servidor. Sobre
**transportes binarios de Netron** (WebSocket, TCP, Unix), las subclases
estándar de `Error` se serializan sobre msgpack ext `126` manteniendo intactos
su identidad de clase y su mensaje (las trazas de pila se omiten por defecto).
Lanza instancias explícitas de `TitanError` con mensajes deliberados para los
errores orientados al cliente en lugar de dejar que mensajes de `Error` sin
procesar crucen la red.

## 6. El ciclo de vida es observable {#6-lifecycle-is-observable}

Los proveedores declaran `onInit` y `onDestroy` (o `@PostConstruct` /
`@PreDestroy`), mientras que las clases `@Module` declaran `onStart(app)` y
`onStop(app)`. Titan ejecuta el inicio y la detención de módulos en orden de
dependencias e inverso de dependencias, y libera las instancias de proveedores de
DI antes de desmontar los módulos. Un fallo durante el arranque aborta la
transición y revierte los módulos iniciados para que no exista un estado de
ejecución «a medio inicializar».

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

El apagado ejecuta los hooks de ciclo de vida en orden inverso con un vigilante
global `gracefulShutdownTimeout`. Una salida forzada garantiza que no queden
procesos zombi.

## 7. El contenedor es la única fuente de verdad {#7-the-container-is-the-single-source-of-truth}

Todo objeto gestionado por Titan pertenece al contenedor Nexus. El contenedor
resuelve dependencias, gestiona alcances, aplica middleware y dispara hooks de
ciclo de vida. Tres corolarios:

- **Sin globales.** Un «servicio global» es un proveedor con alcance singleton
  dentro del contenedor.
- **Sin fugas de instancias.** Las pruebas instancian un contenedor nuevo por
  cada prueba; nada se arrastra entre ellas.
- **Un único lugar donde mirar.** Cuando preguntas «¿qué contiene esta
  aplicación?», la respuesta es «todo lo que guarda el contenedor, en la
  topología declarada por los módulos».

## La forma que producen estas decisiones {#the-shape-these-decisions-produce}

Una aplicación Titan, vista desde fuera, es:

- Un único objeto `Application` que es dueño de todo.
- Un árbol de módulos con importaciones / exportaciones / proveedores declarados.
- Un conjunto de servicios expuestos sobre Netron.
- Un conjunto de módulos opcionales del ecosistema (configuración, logger, base de datos, caché, etc.).
- Cero estado ambiental.

Una aplicación Titan, vista desde dentro de un método de servicio, es:

- `this` es la instancia del servicio, con sus dependencias inyectadas por constructor.
- Los argumentos de entrada se validan automáticamente cuando se declara un
  `@Contract` a nivel de clase encima de `@Service` (o validación completa de
  entrada/salida mediante `ValidationMiddleware`).
- Cuando se conecta en el middleware de entrada (`extractTraceparent` + `withTrace`),
  un contexto de traza W3C permanece vinculado al ámbito asíncrono actual a
  través de `@omnitron-dev/titan/tracing`.
- El registro estructurado se inyecta mediante `LOGGER_TOKEN` (`ILogger`) o `@Logger()`.
- Los errores lanzados se convierten en respuestas estructuradas en la red
  (`TitanError` en todos los transportes; HTTP envuelve los `Error` simples
  como `500 INTERNAL_ERROR`).

Ese es todo el framework. Sigue leyendo para conocer la mecánica.
