---
sidebar_position: 4
id: "es/titan/configuration/hot-reload"
slug: "/es/docs/titan/configuration/hot-reload"
title: "Recarga en caliente de la configuración"
description: "Cambia la configuración sin reiniciar: cuándo hacerlo, cómo funciona y qué errores evitar."
locale: "es"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "c9e4ef599bb384a0"
---

# Recarga en caliente de la configuración {#configuration-hot-reload}

`ConfigWatcherService` observa las fuentes de archivo en busca de cambios. Ante un cambio, activa `ConfigService.reload()`, que vuelve a cargar **todas** las fuentes, opcionalmente las revalida contra el esquema y notifica a los suscriptores registrados mediante `ConfigService.onChange()`.

El modelo es deliberadamente simple y conviene conocer su forma antes de construir sobre él:

- La suscripción se realiza mediante el callback `onChange(listener)`: las recargas de `ConfigService` notifican a `onChange()` y **no** emiten `ApplicationEvent.ConfigChanged` en el bus de la aplicación (`ApplicationEvent.ConfigChanged` solo lo emiten `app.configure()` / `app.setConfig()`).
- El observador utiliza `fs.watch` de Node; **no** hay opciones de sondeo (polling) ni de antirrebote (debounce).
- Un cambio de archivo recarga y revalida **toda** la configuración y dispara **un** único evento; no hay comparación diferencial por clave hoja.

El resto de esta página recorre cada uno de estos puntos en detalle, con referencias al código fuente en [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.47/packages/titan/src/modules/config).

## Cuándo la recarga en caliente es la herramienta adecuada {#when-hot-reload-is-the-right-tool}

Ahorra un ciclo de reinicio. Es útil para:

- **Feature flags.** Activar o desactivar una funcionalidad sin volver a desplegar.
- **Umbrales de limitación de tasa.** Endurecerlos o relajarlos durante un incidente.
- **Niveles de registro.** Subir a `debug` para investigar un problema en producción.
- **TTLs de caché.** Ajustarlos sin invalidar la caché.

Es la herramienta **equivocada** para:

- **Cadenas de conexión a bases de datos.** No se puede intercambiar un pool de conexiones activo sin cortar llamadas en curso.
- **Identidades de servicio.** Renombrar `users@1.0.0` en caliente rompe todos los clientes conectados.
- **Cambios de esquema.** El framework espera que el esquema sea estable entre el arranque y el apagado.

Para los casos de "herramienta equivocada", reinicia el proceso.

## Habilitación {#enabling}

La observación de archivos es **opcional (opt-in)**. Actívala con `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omítelo (o establécelo en `false`) para desactivar la observación. En `onInit`, `ConfigService` solo adjunta el observador cuando tanto `watchForChanges` es verdadero (truthy) como existe un servicio observador presente; el manejador de cambios del observador es el que llama a `reload()` (el cableado del observador en `ConfigService.onInit` y `ConfigService.handleConfigChange`). Solo se observan las fuentes de tipo `file`: `ConfigWatcherService` filtra la lista de fuentes a `type === 'file'` e ignora el resto (`ConfigWatcherService.watch`).

## Suscripción a los cambios {#subscribing-to-changes}

Registra un listener con `ConfigService.onChange()`. Este añade el listener a un `Set` interno y devuelve una función de cancelación de suscripción que lo elimina (`ConfigService.onChange`); llámala en `onDestroy` para evitar fugas de memoria. `ConfigService` no emite `ApplicationEvent.ConfigChanged`, por lo que `onChange()` es la vía de suscripción para las recargas de archivos y las actualizaciones mediante `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

El listener recibe un `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Qué se emite {#what-gets-emitted}

Un cambio de archivo activa un `reload()` completo, que dispara **un** evento con `path: ''`, `source: 'reload'` y `oldValue` / `newValue` conteniendo todo el objeto de configuración anterior / nuevo; **no** calcula diferencias ni emite por cada clave hoja (en `ConfigService.reload`). Un `config.set(path, value)` programático es la otra vía de emisión: dispara un evento específico para ese `path` con `source: 'runtime'`, llevando el valor anterior y el nuevo en esa ruta (`ConfigService.set`).

Por lo tanto, dentro de un manejador `onChange`, bifurca según `event.source` (o según `event.path === ''`) y vuelve a leer desde `ConfigService` las claves específicas que te interesan, en lugar de depender de una carga útil por clave proveniente de una recarga de archivo.

## Validación en la recarga {#validation-on-reload}

`reload()` solo revalida cuando `validateOnStartup` está configurado y existe un esquema (`validateOnStartup` en `ConfigService`). En ese caso, una recarga que falla la validación es **rechazada**: `reload()` restaura la configuración anterior y lanza un error, de modo que la aplicación en ejecución conserva sus últimos valores válidos conocidos (la rama de validación de `ConfigService.reload`). La recarga se activa desde el manejador de cambios del observador (`handleConfigChange`), que espera con `await` a `reload()` dentro de un `try/catch` y registra el fallo en lugar de propagarlo (`ConfigService.handleConfigChange`).

Esto significa que un error tipográfico en un archivo de configuración no hace caer la aplicación en ejecución. Verás el error en los registros, corregirás el archivo y el siguiente cambio se aplicará.

> Nota: si `validateOnStartup` **no** está habilitado, una recarga sustituye la nueva configuración de forma incondicional. Habilita `validateOnStartup` si quieres que las recargas incorrectas sean rechazadas.

## Atomicidad {#atomicity}

`reload()` vuelve a cargar y fusionar *toda la configuración*, ejecuta la validación y luego intercambia el resultado de forma atómica. No existe ningún estado intermedio en el que la mitad de las claves estén actualizadas y la otra mitad no. Tras el intercambio se dispara un único evento `onChange` para toda la configuración.

## Mecanismo de observación {#watch-mechanism}

El observador resuelve la ruta de cada fuente de archivo y abre un `fs.watch` de Node sobre ella, deduplicando las rutas que ya están siendo observadas (`ConfigWatcherService.watch`). Reacciona a los eventos de `fs.watch` cuyo `eventType` sea `'change'`, llamando de vuelta a `ConfigService` para recargar. No existen opciones de intervalo de sondeo ni de antirrebote: el evento de cambio activa directamente una recarga, por lo que una ráfaga rápida de escrituras puede provocar varias recargas. `unwatch()` cierra cada `FSWatcher` y limpia el conjunto rastreado (`ConfigWatcherService.unwatch`); `ConfigService` lo invoca tanto en `onStop` como en `onDestroy`. En sistemas de archivos donde `fs.watch` no es fiable (algunos montajes NFS), es preferible un despliegue con reinicio ante cambios o una fuente `remote`.

## Consideraciones multipod {#multi-pod-considerations}

La recarga en caliente cambia la configuración **únicamente en el pod donde se modificó el archivo**. Para despliegues multipod:

- Utiliza una herramienta de configuración que envíe los cambios a todos los pods (por ejemplo, K8s ConfigMap + reinicio de pods), o combina una fuente `remote` con una llamada explícita a `config.reload()` programada o activada mediante webhook.
- O bien reinicia los pods ante un cambio de configuración, perdiendo el beneficio de la recarga en caliente pero ganando consistencia entre pods.

Ten en cuenta que el tipo de fuente `remote` obtiene los datos una vez por cada `load()` / `reload()` (**no** realiza sondeo automático, y `ConfigWatcherService` ignora las fuentes que no son `file`).

## Antipatrones {#anti-patterns}

- **Tratar el callback `onChange` como transaccional.** Si tu manejador falla a mitad de camino, quedarás con un estado inconsistente. Haz que los manejadores sean idempotentes.
- **Reiniciar un pool en cada evento de recarga.** Una recarga de archivo dispara un evento de toda la configuración incluso cuando la clave que te interesa no cambió. Compara el valor que lees con el actual antes de actuar.
- **Singletons mutables que leen la configuración en rutas críticas (hot paths).** Lee una vez en `onInit` y actualiza dentro de `onChange`. Leer en cada llamada paga el coste de búsqueda indefinidamente.
- **Olvidar cancelar la suscripción.** `onChange` devuelve una función de limpieza; llámala en `onDestroy`.

→ Volver a [Resumen de configuración](./overview.md).
