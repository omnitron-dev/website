---
sidebar_position: 1
id: "es/titan/concepts/design-principles"
slug: "/es/docs/titan/concepts/design-principles"
title: "Principios de diseño"
description: "Las siete decisiones de ingeniería que dan forma a cada API en Titan."
locale: "es"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Principios de diseño {#design-principles}

Todo framework tiene unas cuantas decisiones estructurales fundamentales. Titan tiene siete. No son negociables dentro del framework: son la forma en que fue diseñado, la razón por la que las API tienen el aspecto que tienen y lo que cambia cuando construyes sobre él.

## 1. Explicitud sobre magia {#1-explicitness-over-magic}

Registra explícitamente los proveedores e importaciones de la aplicación:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Algunas API también utilizan descubrimiento y convenciones: los decoradores de programador/eventos escanean los proveedores registrados, el descubrimiento de módulos puede cargar rutas configuradas y ciertos decoradores de método leen campos de instancia convencionales o un respaldo ambiental. Inspecciona el contrato de cableado de cada decorador en lugar de asumir que la inyección por constructor es la única fuente de una dependencia.

## 2. Paga solo por lo que usas {#2-pay-only-for-what-you-use}

Los módulos de Titan son paquetes independientes del espacio de trabajo, pero el núcleo de Titan ya depende de Pino, Zod, soporte para WebSocket y otras bibliotecas de tiempo de ejecución. Config y Logger se cargan por defecto a menos que se desactiven los módulos del núcleo. Una integración no utilizada puede evitar la inicialización sin eliminar su paquete del grafo de instalación.

Usa el [inventario de dependencias de módulos](../modules/module-map.mdx#install-footprint) y los manifiestos de paquetes para comprender el costo de instalación. La separación de paquetes por sí sola no garantiza una huella de tiempo de ejecución menor ni compatibilidad de versiones independiente.

## 3. Las mismas primitivas operan el sistema {#3-the-same-primitives-operate-the-system}

Omnitron se construye sobre el ciclo de vida, la DI de Titan y Netron RPC. La CLI y Console utilizan servicios publicados del demonio. Los servicios independientes de Titan aún necesitan su propio cableado, autenticación e instrumentación; no adquieren el servidor HTTP de métricas del demonio ni los puentes del orquestador por importar un módulo.

Las sondas RPC de salud y las HTTP son puntos de entrada diferentes. Rastrea la ruta real o el método de servicio utilizado por un operador antes de atribuir su comportamiento a un módulo.

## 4. El contrato es un tipo de TypeScript {#4-the-contract-is-a-typescript-type}

El contrato de red entre el servidor y cualquier llamador —navegador, móvil, servicio a servicio, CLI— es la **propia interfaz de servicio de TypeScript**. No hay paso de generación de código. No hay especificación OpenAPI que mantener sincronizada. No hay compilación de protobuf.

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

Un cambio de firma en el servidor hace fallar la compilación en cada llamador en la misma invocación de `tsc`. La divergencia es un error de compilación, no una alerta de producción a las 3 AM.

## 5. Los errores son valores {#5-errors-are-values}

Los métodos de servicio que pueden fallar lanzan errores tipados (`TitanError` y sus subclases), cada uno con un estado de estilo HTTP, un payload estructurado `details` y un `code` estable. El cliente recibe el mismo error tipado con el mismo payload.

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

Las instancias nativas de `Error` que se propagan desde tu código se envuelven con `ErrorCode.INTERNAL_ERROR` (estado 500) y se registran en el servidor con la traza de pila original. El cliente nunca ve un 500 opaco sin estructura.

## 6. El ciclo de vida es observable {#6-lifecycle-is-observable}

Cada servicio puede declarar `onInit`, `onStart`, `onStop`, `onDestroy`. El contenedor los ejecuta en **orden de dependencias**: los servicios con más dependencias se inicializan después de sus dependencias y se detienen antes que ellas. Un fallo en cualquier fase aborta la transición correspondiente con un error tipado. No existe un estado «medio inicializado» donde algunos servicios están listos y otros no.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

El apagado ejecuta los hooks del ciclo de vida en orden inverso con un temporizador de vigilancia global `gracefulShutdownTimeout`. Una salida forzada garantiza que no queden procesos zombis.

## 7. El contenedor es la única fuente de verdad {#7-the-container-is-the-single-source-of-truth}

Cada objeto gestionado por Titan pertenece al contenedor Nexus. El contenedor resuelve dependencias, gestiona ámbitos, aplica middleware y ejecuta los hooks del ciclo de vida. Tres corolarios:

- **Sin globales.** Un «servicio global» es un proveedor con ámbito singleton en el contenedor.
- **Sin fugas de instancias.** Las pruebas instancian un contenedor nuevo por cada prueba; nada se filtra entre ellas.
- **Un único lugar donde mirar.** Cuando preguntas «¿qué contiene esta aplicación?», la respuesta es «todo lo que alberga el contenedor, en la topología declarada por los módulos».

## La forma que producen estas decisiones {#the-shape-these-decisions-produce}

Una aplicación Titan, vista desde fuera, es:

- Un único objeto `Application` que es dueño de todo.
- Un árbol de módulos con importaciones / exportaciones / proveedores declarados.
- Un conjunto de servicios expuestos sobre Netron.
- Un conjunto de módulos opcionales del ecosistema (config, logger, db, cache, etc.).
- Cero estado ambiental.

Una aplicación Titan, vista desde dentro de un método de servicio, es:

- `this` es la instancia del servicio, inyectada por constructor con sus dependencias.
- Los parámetros del método se validan contra el esquema que declaraste.
- El contexto de traza está adjunto al ámbito asíncrono actual.
- El logger accesible mediante `this.logger` está vinculado al nombre del servicio.
- Los errores lanzados se convierten en respuestas tipadas en la red.

Ese es todo el framework. Sigue leyendo para conocer la mecánica.
