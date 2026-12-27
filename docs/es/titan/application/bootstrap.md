---
sidebar_position: 1
id: "es/titan/application/bootstrap"
slug: "/es/docs/titan/application/bootstrap"
title: "Arranque"
description: "Cómo se ejecutan realmente Application.create + start."
locale: "es"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Arranque {#bootstrap}

El arranque es el puente entre «tengo una clase» y «tengo un servicio en ejecución». Tres pasos, en este orden.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Paso 1 — `Application.create(...)` {#step-1--applicationcreate}

Dos sobrecargas:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Auxiliares relacionados:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` no es `Application.create`.** El `createApp` exportado
> desde la raíz del paquete es un envoltorio síncrono ligero sobre el
> constructor (`new Application(options)`). **No** registra un módulo
> principal ni módulos centrales, ni ejecuta el autodescubrimiento; eso
> ocurre dentro de la fábrica asíncrona `Application.create` (o de
> forma diferida durante `start()`). Usa
> `Application.create({ modules: [...] })` cuando quieras toda la conexión
> desde el principio. (Existe otro `createApp` en la Simple API de
> `@omnitron-dev/titan/application` que *sí* está enlazado a
> `Application.create`, pero la exportación del archivo barril raíz es
> la síncrona.)

Qué ocurre dentro de `create`:

1. **Instancia de aplicación** — `new Application(options)` construye la
   instancia con su contenedor, máquina de estados del ciclo de vida,
   registro de módulos y coordinador de cierre.
2. **Registro del módulo principal** — si pasaste una clase de módulo
   como primer argumento, se registra.
3. **Módulos centrales** — salvo que `disableCoreModules: true`, se
   registran `ConfigModule` y `LoggerModule`.
4. **Autodescubrimiento** — si `autoDiscovery: true` o `scanPaths` está
   definido, los módulos se descubren desde el sistema de archivos
   (desactivado por defecto).
5. **Módulos adicionales** — todo lo que esté en `options.modules` se
   registra a continuación; todo lo que esté en `options.imports` se
   importa por token.
6. **Proveedores a nivel raíz** — si `options.providers` está definido,
   un módulo raíz sintético los envuelve y registra cada uno en el
   contenedor.
7. **Inicialización temprana de singletons** — se ejecuta
   `container.eagerlyInitialize()` para que las dependencias entre
   módulos puedan resolverse cuando se disparen los hooks del ciclo de
   vida.

Después de que `create` retorna, el contenedor está completamente
conectado, pero **ningún hook de ciclo de vida se ha disparado**. El
estado es `Created`.

## Paso 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Qué ocurre, en orden:

1. **Transición de estado** — `Created → Starting`. La máquina de
   estados del ciclo de vida toma el control.
2. **Fase `onInit`** — cada proveedor que implementa `OnInit` (o tiene
   un método `@PostConstruct`) se ejecuta en **orden de dependencias**.
3. **Fase `onStart`** — cada proveedor que implementa `OnStart` se
   ejecuta en orden de dependencias. Aquí es donde la mayoría de los
   módulos abren conexiones externas.
4. **Transición de estado** — `Starting → Started`.

Después de que `start` se resuelve, se han invocado `onInit` y `onStart`
en cada proveedor. La aplicación está **activa**.

> **Nota de implementación.** Las fases anteriores son el *contrato* que
> garantiza el framework, no una correspondencia literal 1:1 del orden de
> llamadas dentro de `_doStart`. En la práctica, el contenedor Nexus
> dispara la mayoría de los hooks `onInit` / `@PostConstruct` de los
> proveedores durante la inicialización temprana de singletons que se
> ejecuta dentro de `Application.create` (y un barrido final de
> `container.initialize()` al final de `start`), mientras que los hooks
> `onStart` de los módulos se ejecutan durante `start`. En lo que sí
> puedes confiar: el `onInit` de un proveedor finaliza antes que su
> propio `onStart`, y ambos respetan el orden de dependencias. No
> dependas del entrelazado temporal absoluto entre las fases de
> proveedores no relacionados.

Un fallo en cualquier fase aborta el arranque, revierte los módulos que
alcanzaron `onStart` (en orden inverso) mediante su `onStop`, libera el
contenedor, transiciona a `Failed` y rechaza la promesa con el error
original.

## Paso 3 — en ejecución {#step-3--running}

Entre `start` y `stop`, la aplicación prácticamente no hace nada por sí
misma. El núcleo espera, escuchando por:

- Una llamada a `stop()`.
- Una señal del sistema operativo vinculada (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Una excepción no capturada o una promesa rechazada no manejada (configurable).

Cuando se dispara alguna de estas condiciones, el núcleo transiciona a
`Stopping` y ejecuta el coordinador de cierre (consulta
[Cierre](./shutdown.md)).

## Variantes útiles {#useful-variants}

### `createAndStartApp` — cuando necesitas ambas llamadas juntas {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Firma (tomada del código fuente real):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La función llama a `createApp(...)`, registra cualquier módulo de la
lista mediante `app.use()` y luego espera a `app.start()`. Úsala cuando
no necesites el estado intermedio `Created`.

### `titan()` — el punto de entrada más simple {#titan--the-simplest-entry-point}

La Simple API en `@omnitron-dev/titan/application` (reexportada como la
exportación por defecto del paquete) lo envuelve todo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valores predeterminados inteligentes: registro legible en desarrollo,
JSON en producción, cierre ordenado habilitado y rutas de escaneo
configuradas. Úsala para prototipos y aplicaciones pequeñas; para
entornos de producción, usa `Application.create` explícitamente para que
la configuración sea visible.

## Diagnósticos de arranque {#bootstrap-diagnostics}

Establece `debug: true` o `logging: { level: 'debug' }` para ver cada
fase en el registro estructurado. Busca los campos `phase` y `provider`
para rastrear el orden del ciclo de vida.

## Antipatrones {#anti-patterns}

- **Llamar a `start` dos veces.** Es una operación nula después del
  primer arranque exitoso, pero depender de la idempotencia oculta
  errores.
- **Registrar logs desde los constructores.** Los constructores se
  ejecutan durante la resolución del contenedor, antes de que
  `LoggerModule` haya arrancado por completo. Usa `onInit` o `onStart`
  en su lugar.
- **Abrir conexiones en los constructores.** Los constructores deben ser
  ligeros. Abre los recursos costosos en `onStart`.
- **Capturar errores de `start` y continuar.** Un `start` fallido deja
  la aplicación en estado `Failed`. Relanza el error y deja que el
  supervisor reinicie el proceso.
