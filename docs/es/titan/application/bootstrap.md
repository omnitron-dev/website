---
sidebar_position: 1
id: "es/titan/application/bootstrap"
slug: "/es/docs/titan/application/bootstrap"
title: "Arranque"
description: "Cómo se ejecutan realmente Application.create y start."
locale: "es"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Arranque {#bootstrap}

El arranque (bootstrap) es el puente entre «tengo una clase» y «tengo un
servicio en ejecución». Son tres pasos, en este orden.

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

Helpers relacionados:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` no es `Application.create`.** Tanto la raíz del paquete como
> `@omnitron-dev/titan/application` exportan el mismo envoltorio síncrono ligero `createApp`
> sobre el constructor (`new Application(options)`). Este **no**
> registra un módulo principal ni los módulos centrales, ni ejecuta el autodescubrimiento; todo eso ocurre
> dentro de la fábrica asíncrona `Application.create` (o de forma diferida durante `start()`).
> Usa `Application.create({ modules: [...] })` cuando quieras todo el cableado
> desde el principio.

Qué ocurre dentro de `create`:

1. **Instancia de la aplicación** — `new Application(options)` construye la
   instancia con su contenedor, máquina de estados del ciclo de vida, registro
   de módulos y coordinador de apagado.
2. **Registro del módulo principal** — si pasaste una clase de módulo como
   primer argumento, se registra.
3. **Servicios centrales** — salvo que `disableCoreModules: true` esté definido,
   se registran `ConfigModule`, `LoggerModule` **y** una instancia singleton de `Netron`
   (`NETRON_TOKEN`, configurada a partir de `config.netron`).
4. **Autodescubrimiento** — si `autoDiscovery: true` o `scanPaths` está
   definido, los módulos se descubren desde el sistema de archivos (desactivado por defecto).
5. **Módulos adicionales** — todo lo incluido en `options.modules` se
   registra a continuación; todo lo incluido en `options.imports` se importa por
   token.
6. **Proveedores de nivel raíz** — si `options.providers` está definido, cada
   tupla `[token, providerDef]` se registra directamente en el contenedor
   (sin `{ override: true }`, por lo que colisionar con un token de módulo existente
   lanza `DuplicateRegistrationError`).
7. **Inicialización temprana de singletons** — se ejecuta `container.eagerlyInitialize()`, que
   resuelve los singletons de inicialización temprana (ejecutando sus hooks `@PostConstruct` / `onInit()`
   aquí mismo: si el `onInit()` de un proveedor temprano lanza una excepción,
   `Application.create()` se rechaza antes de llegar a `app.start()`).

Cuando `create` retorna, el contenedor ya está cableado y los proveedores tempranos están
inicializados, mientras que los hooks `onStart` de los módulos aún no se han disparado. El estado es
`Created`.

## Paso 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Qué ocurre, en orden:

1. **Transición de estado** — `Created → Starting`. La máquina de estados
   del ciclo de vida toma el control.
2. **Fase `onInit` (proveedores)** — los proveedores singleton de inicialización temprana ya ejecutaron
   `onInit` / `@PostConstruct` con fallo rápido en **orden de dependencias** durante
   `eagerlyInitialize()` de `Application.create()`; al final de `start()`,
   `container.initialize()` recorre los hooks restantes aún no inicializados
   de forma concurrente mediante `Promise.all` (capturando y registrando errores de hooks sin
   abortar el inicio).
3. **Fase `onStart` (módulos y hooks de la aplicación)** — cada clase `@Module` registrada
   que implementa `onStart(app)` se ejecuta en orden de dependencias de módulos, seguida
   de los callbacks de `app.onStart()`. (Nexus DI **no** invoca `onStart()` sobre
   proveedores `@Injectable()` / `@Service()` individuales; consulta
   [Ciclo de vida](./lifecycle.md).)
4. **Transición de estado** — `Starting → Started`.

Una vez que `start` se resuelve, los proveedores han ejecutado `onInit` y los módulos han ejecutado
`onStart`. La aplicación está **activa**.

> **Nota de implementación.** Los métodos `onInit` / `@PostConstruct` de los proveedores con fallo rápido y en orden de dependencias
> se ejecutan durante `eagerlyInitialize()` de `Application.create()`, mientras que el barrido
> `container.initialize()` al final de `start()` invoca
> cualquier hook restante sin inicializar de forma concurrente mediante `Promise.all` y registra
> los errores sin abortar el inicio. Los hooks `onStart(app)` de los módulos se ejecutan secuencialmente
> en orden de dependencias durante `start()`. En lo que sí puedes confiar: los singletons tempranos
> completan `onInit` en orden de dependencias antes de que se ejecute cualquier `onStart` de módulo.
> No dependas del entrelazado temporal exacto de las fases de proveedores
> no relacionados.

Un fallo en cualquier fase aborta el inicio, revierte los módulos que
alcanzaron `onStart` (en orden inverso) mediante su `onStop`, desecha el
contenedor, realiza la transición a `Failed` y rechaza la promesa con el error
original.

## Paso 3 — en ejecución {#step-3--running}

Entre `start` y `stop`, la aplicación no hace prácticamente nada por sí
misma. El kernel espera, escuchando:

- Una llamada a `stop()`.
- Una señal vinculada del sistema operativo (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Una excepción no capturada o una promesa rechazada sin manejar (configurable).

Cuando se dispara cualquiera de estos eventos, el kernel pasa a `Stopping` y
ejecuta el coordinador de apagado (consulta [Apagado](./shutdown.md)).

## Variantes útiles {#useful-variants}

### `createAndStartApp` — cuando quieres ambas llamadas juntas {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Firma (del código fuente real):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La función llama a `createApp(...)`, registra cada instancia de `IModule` de la
lista mediante `app.use()` y luego espera `await app.start()`. Pasa aquí objetos `IModule`
ya instanciados (no constructores de clase); para clases decoradas con `@Module` o
módulos dinámicos (`forRoot()`), usa `Application.create({ modules: [AppModule] })`
seguido de `await app.start()`. Usa `createAndStartApp` cuando tengas instancias de `IModule`
y no necesites el estado intermedio `Created`.

### `titan()` — el punto de entrada más simple {#titan--the-simplest-entry-point}

La API simplificada en `@omnitron-dev/titan/application` (la exportación por defecto de
`@omnitron-dev/titan/application`; la raíz del paquete `@omnitron-dev/titan` no tiene
exportación por defecto) envuelve todo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valores predeterminados inteligentes: registro legible (pretty logging) en desarrollo, JSON en producción, apagado
ordenado habilitado y rutas de escaneo configuradas. Úsala para prototipos y aplicaciones pequeñas;
para stacks de producción, usa `Application.create` explícitamente para que la
configuración sea visible.

## Diagnóstico de arranque {#bootstrap-diagnostics}

Establece `debug: true` o `logging: { level: 'debug' }` para ver cada fase
en el registro estructurado. Observa los campos `phase` y `provider` para
rastrear el orden del ciclo de vida.

## Antipatrones {#anti-patterns}

- **Llamar a `start` dos veces.** Una vez que `app.state === 'started'`, una segunda
  llamada a `app.start()` lanza `Conflict` (`409` —
  `'Application is already started or starting'`); solo las llamadas concurrentes mientras
  la aplicación sigue en `Starting` se fusionan sobre la promesa de inicio en curso.
- **Registrar logs desde constructores.** Los constructores se ejecutan durante la
  resolución del contenedor, antes de que `LoggerModule` haya iniciado por completo. Usa `onInit`
  o `onStart` en su lugar.
- **Abrir conexiones en constructores.** Los constructores deben ser
  ligeros. Abre los recursos costosos en `onStart`.
- **Capturar errores de `start` y continuar.** Un `start` fallido
  deja la aplicación en estado `Failed`. Vuelve a lanzar el error y deja que el supervisor
  reinicie el proceso.
