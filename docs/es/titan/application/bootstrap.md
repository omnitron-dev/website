---
sidebar_position: 1
id: "es/titan/application/bootstrap"
slug: "/es/docs/titan/application/bootstrap"
title: "Arranque"
description: "Cómo se ejecutan realmente Application.create + start."
locale: "es"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Arranque {#bootstrap}

El arranque es el puente entre "tengo una clase" y "tengo un servicio en
ejecución". Tres pasos, en este orden.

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

Funciones auxiliares relacionadas:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` no es `Application.create`.** Tanto la raíz del paquete como
> `@omnitron-dev/titan/application` exportan el mismo envoltorio síncrono
> ligero `createApp` sobre el constructor (`new Application(options)`). **No**
> registra un módulo principal, módulos del núcleo ni ejecuta
> autodescubrimiento — todo eso ocurre dentro de la fábrica asíncrona
> `Application.create` (o de forma diferida durante `start()`).
> Usa `Application.create({ modules: [...] })` cuando quieras toda la
> configuración de dependencias lista desde el principio.

Qué ocurre dentro de `create`:

1. **Instancia de aplicación** — `new Application(options)` construye la
   instancia con su contenedor, máquina de estados del ciclo de vida,
   registro de módulos y coordinador de cierre.
2. **Registro del módulo principal** — si pasaste una clase de módulo como
   primer argumento, se registra.
3. **Servicios del núcleo** — salvo que `disableCoreModules: true` esté
   establecido, se registran `ConfigModule`, `LoggerModule` **y** una
   instancia singleton de `Netron` (`NETRON_TOKEN`, configurada a partir de
   `config.netron`).
4. **Autodescubrimiento** — si `autoDiscovery: true` o `scanPaths` está
   configurado, se descubren módulos desde el sistema de archivos
   (desactivado por defecto).
5. **Módulos adicionales** — lo que haya en `options.modules` se registra
   a continuación; lo que haya en `options.imports` se importa por token.
6. **Proveedores a nivel raíz** — si `options.providers` está definido,
   cada tupla `[token, providerDef]` se registra directamente en el
   contenedor (sin `{ override: true }`, por lo que colisionar con un token
   de módulo existente lanza `DuplicateRegistrationError`).
7. **Inicialización temprana de singletons** — se ejecuta
   `container.eagerlyInitialize()` y resuelve los singletons tempranos
   (ejecutando aquí mismo sus hooks `@PostConstruct` / `onInit()` — si el
   `onInit()` de un proveedor temprano lanza un error, la propia llamada a
   `Application.create()` se rechaza antes de llegar a `app.start()`).

Cuando `create` retorna, el contenedor está conectado y los proveedores
tempranos están inicializados, mientras que los hooks `onStart` de los
módulos aún no se han disparado. El estado es `Created`.

## Paso 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Qué ocurre, en orden:

1. **Transición de estado** — `Created → Starting`. La máquina de estados
   del ciclo de vida toma el control.
2. **Fase `onInit` (proveedores)** — todo proveedor que implementa `OnInit`
   (o tiene un método `@PostConstruct`) se ejecuta en **orden de
   dependencias**.
3. **Fase `onStart` (módulos y hooks de aplicación)** — toda clase `@Module`
   registrada que implementa `onStart(app)` se ejecuta en orden de
   dependencias de módulos, seguida de los callbacks `app.onStart()`.
   (Nexus DI **no** llama a `onStart()` en proveedores individuales
   `@Injectable()` / `@Service()` — consulta
   [Ciclo de vida](./lifecycle.md).)
4. **Transición de estado** — `Starting → Started`.

Cuando `start` se resuelve, los proveedores ya ejecutaron `onInit` y los
módulos ya ejecutaron `onStart`. La aplicación está **activa**.

> **Nota de implementación.** Las fases anteriores son el *contrato* que
> garantiza el framework, no una correspondencia literal 1:1 del orden de
> llamadas dentro de `_doStart`. En la práctica, el contenedor de Nexus
> dispara la mayoría de los hooks `onInit` / `@PostConstruct` de los
> proveedores durante la inicialización temprana de singletons que se
> ejecuta dentro de `Application.create` (y un barrido final de
> `container.initialize()` al final de `start`), mientras que los hooks
> `onStart` de los módulos se ejecutan durante `start`. En lo que sí
> puedes confiar: el `onInit` de un proveedor se completa antes que su
> propio `onStart`, y ambos respetan el orden de dependencias. No dependas
> del intercalado temporal absoluto entre fases de proveedores no
> relacionados.

Un fallo en cualquier fase aborta el arranque, revierte los módulos que
alcanzaron `onStart` (en orden inverso) mediante su `onStop`, libera el
contenedor, cambia al estado `Failed` y rechaza la promesa con el error
original.

## Paso 3 — en ejecución {#step-3--running}

Entre `start` y `stop`, la aplicación casi no hace nada por sí misma. El
núcleo espera escuchando:

- Una llamada a `stop()`.
- Una señal del sistema operativo vinculada (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Una excepción no capturada o un rechazo de promesa no manejado
  (configurable).

Cuando alguno de estos eventos se dispara, el núcleo pasa al estado
`Stopping` y ejecuta el coordinador de cierre (consulta
[Cierre](./shutdown.md)).

## Variantes útiles {#useful-variants}

### `createAndStartApp` — cuando quieres ambas llamadas juntas {#createandstartapp--when-you-want-both-calls-together}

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

La función llama a `createApp(...)`, registra cualquier módulo de la lista
mediante `app.use()` y luego espera a `app.start()`. Úsala cuando no
necesites el estado intermedio `Created`.

### `titan()` — el punto de entrada más sencillo {#titan--the-simplest-entry-point}

La API Simple en `@omnitron-dev/titan/application` (la exportación por
defecto de `@omnitron-dev/titan/application`; la raíz del paquete
`@omnitron-dev/titan` no tiene exportación por defecto) lo envuelve todo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valores predeterminados inteligentes: registro legible (*pretty*) en
desarrollo, JSON en producción, cierre ordenado habilitado y rutas de
escaneo configuradas. Úsalo para prototipos y aplicaciones pequeñas; para
pilas de producción, utiliza `Application.create` de forma explícita para
que la configuración sea visible.

## Diagnóstico del arranque {#bootstrap-diagnostics}

Establece `debug: true` o `logging: { level: 'debug' }` para ver cada fase
en el registro estructurado. Busca los campos `phase` y `provider` para
trazar el orden del ciclo de vida.

## Antipatrones {#anti-patterns}

- **Llamar a `start` dos veces.** Una vez que `app.state === 'started'`,
  una segunda llamada a `app.start()` lanza `Conflict` (`409` —
  `'Application is already started or starting'`); solo las llamadas
  concurrentes mientras la aplicación sigue en `Starting` se fusionan en
  la promesa de arranque en curso.
- **Registrar logs desde constructores.** Los constructores se ejecutan
  durante la resolución del contenedor, antes de que `LoggerModule` haya
  arrancado por completo. Usa `onInit` o `onStart` en su lugar.
- **Abrir conexiones en constructores.** Los constructores deben ser
  ligeros. Abre los recursos costosos en `onStart`.
- **Capturar errores de `start` y continuar.** Un `start` fallido deja
  la aplicación en estado `Failed`. Vuelve a lanzar el error y deja que el
  supervisor reinicie el proceso.
