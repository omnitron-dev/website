---
sidebar_position: 4
id: "es/titan/configuration/hot-reload"
slug: "/es/docs/titan/configuration/hot-reload"
title: "Recarga en caliente de la configuración"
description: "Cambia la configuración sin reiniciar: cuándo hacerlo, cómo y qué tener en cuenta."
locale: "es"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# Recarga en caliente de la configuración {#configuration-hot-reload}

El servicio `ConfigWatcherService` supervisa las fuentes de archivo para detectar cambios. Cuando se produce un cambio, activa `ConfigService.reload()`, que vuelve a cargar **todas** las fuentes, las revalida opcionalmente frente al esquema y notifica a los suscriptores registrados mediante `ConfigService.onChange()`.

El modelo es deliberadamente sencillo, y conviene conocer su funcionamiento antes de construir sobre él:

- La suscripción se realiza mediante el callback `onChange(listener)` — **no** existe ningún evento `config:changed` en el bus de la aplicación.
- El observador utiliza `fs.watch` de Node; **no** existen opciones de sondeo (*polling*) ni de antirrebote (*debounce*).
- Un cambio de archivo vuelve a cargar y revalidar **toda** la configuración y emite **un solo** evento — no hay comparación (*diffing*) por cada clave hoja.

El resto de esta página explica cada uno de estos puntos en detalle, con referencias al código fuente en [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config).

## Cuándo la recarga en caliente es la herramienta adecuada {#when-hot-reload-is-the-right-tool}

Ahorra un ciclo de reinicio. Es útil para:

- **Banderas de funcionalidades (*feature flags*).** Activa o desactiva una funcionalidad sin volver a desplegar.
- **Umbrales de límite de tasa (*rate limit*).** Ajústalos o relájalos durante un incidente.
- **Niveles de registro (*log levels*).** Súbelo a `debug` para investigar un problema en producción.
- **TTL de caché.** Ajústalos sin invalidar la caché.

Es la herramienta **incorrecta** para:

- **Cadenas de conexión a bases de datos.** No se puede intercambiar un pool de conexiones activo sin interrumpir las llamadas en curso.
- **Identidades de servicio.** Renombrar `users@1.0.0` en caliente rompe todos los clientes conectados.
- **Cambios de esquema.** El framework espera que el esquema sea estable entre el arranque y el apagado.

Para los casos en los que es la «herramienta incorrecta», reinicia el proceso.

## Habilitación {#enabling}

La observación de archivos es **opcional (*opt-in*)**. Actívala con `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omítela (o establécela en `false`) para desactivar la observación. En `onInit`, `ConfigService` solo conecta el observador cuando tanto `watchForChanges` es verdadero (*truthy*) como hay un servicio observador presente; el manejador de cambios del observador es el que llama a `reload()` (la conexión del observador en `ConfigService.initialize` y `ConfigService.handleConfigChange`). Solo se observan las fuentes `file` — `ConfigWatcherService` filtra la lista de fuentes por `type === 'file'` e ignora el resto (`ConfigWatcherService.watch`).

## Suscripción a cambios {#subscribing-to-changes}

Registra un *listener* con `ConfigService.onChange()`. Esto añade el *listener* a un `Set` interno y devuelve una función para cancelar la suscripción que lo elimina (`ConfigService.onChange`) — llámala en `onDestroy` para evitar fugas de memoria. **No** existe ningún evento `config:changed` en el bus de la aplicación; el callback es la única vía de suscripción.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

El *listener* recibe un `IConfigChangeEvent`:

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

Un cambio en un archivo activa un `reload()` completo, que emite **un solo** evento con `path: ''`, `source: 'reload'`, y `oldValue` / `newValue` conteniendo todo el objeto de configuración anterior / nuevo — **no** realiza comparaciones ni emite eventos por cada clave hoja (en `ConfigService.reload`). Una llamada programática a `config.set(path, value)` es la otra vía de emisión: dispara un evento específico para esa ruta `path` con `source: 'runtime'`, llevando el valor anterior y el nuevo en esa ruta (`ConfigService.set`).

Por lo tanto, dentro de un manejador `onChange`, bifurca según `event.source` (o según `event.path === ''`) y vuelve a leer las claves específicas que te interesan desde `ConfigService`, en lugar de esperar un payload por clave tras una recarga de archivo.

## Validación al recargar {#validation-on-reload}

`reload()` solo revalida cuando `validateOnStartup` está habilitado y hay un esquema presente (`validateOnStartup` en `ConfigService`). En ese caso, una recarga que falla la validación es **rechazada** — `reload()` restaura la configuración anterior y lanza una excepción, por lo que la aplicación en ejecución conserva sus últimos valores válidos conocidos (la rama de validación de `ConfigService.reload`). La recarga se activa desde el manejador de cambios del observador (`handleConfigChange`), que espera con `await` a `reload()` dentro de un bloque `try/catch` y registra el fallo en los logs en lugar de propagarlo (`ConfigService.handleConfigChange`).

Esto significa que un error tipográfico en un archivo de configuración no hace fallar la aplicación en ejecución. Ves el error en los logs, corriges el archivo y el siguiente cambio se aplica.

> Nota: si `validateOnStartup` **no** está habilitado, una recarga reemplaza la configuración por la nueva de forma incondicional. Habilita `validateOnStartup` si deseas que las recargas inválidas sean rechazadas.

## Atomicidad {#atomicity}

`reload()` vuelve a cargar y combinar *toda la configuración*, ejecuta la validación y luego intercambia el resultado de forma atómica. No existe ningún estado intermedio en el que la mitad de las claves estén actualizadas y la otra mitad no. Tras el intercambio se emite un único evento `onChange` con toda la configuración.

## Mecanismo de observación {#watch-mechanism}

El observador resuelve la ruta de cada fuente de archivo y abre un `fs.watch` de Node sobre ella, deduplicando las rutas que ya están siendo observadas (`ConfigWatcherService.watch`). Reacciona a los eventos de `fs.watch` cuyo `eventType` es `'change'`, invocando de vuelta a `ConfigService` para recargar. No hay opciones de intervalo de sondeo (*polling*) ni de antirrebote (*debounce*) — el evento de cambio activa una recarga directamente, por lo que una ráfaga rápida de escrituras puede provocar varias recargas. `unwatch()` cierra cada `FSWatcher` y limpia el conjunto rastreado (`ConfigWatcherService.unwatch`); `ConfigService` lo llama tanto en `onStop` como en `onDestroy`. En sistemas de archivos donde `fs.watch` no es fiable (como algunos montajes NFS), opta en su lugar por un despliegue con reinicio ante cambios o por una fuente `remote`.

## Consideraciones multi-pod {#multi-pod-considerations}

La recarga en caliente cambia la configuración **únicamente en el pod donde se modificó el archivo**. Para despliegues multi-pod:

- Utiliza una herramienta de configuración que envíe los cambios a todos los pods (por ejemplo, K8s ConfigMap + reinicio de pods, o una fuente remota que haga sondeo).
- O bien reinicia los pods cuando cambie la configuración — perdiendo la ventaja de la recarga en caliente, pero ganando consistencia entre todos los pods.

El tipo de fuente `remote` (experimental) está diseñado para el caso de distribución a todos los pods; realiza sondeos a un servidor central.

## Antipatrones {#anti-patterns}

- **Tratar el callback `onChange` como transaccional.** Si tu manejador falla a mitad de ejecución, tendrás un estado inconsistente. Haz que los manejadores sean idempotentes.
- **Reiniciar un pool en cada evento de recarga.** Una recarga de archivo emite un evento de configuración completa incluso cuando la clave que te interesa no cambió. Compara el valor que lees con el actual antes de actuar.
- **Singletons mutables leyendo la configuración en rutas críticas (*hot paths*).** Lee una vez en `onInit` y actualiza dentro de `onChange`. Leer en cada llamada supone pagar el coste de búsqueda constantemente.
- **Olvidar cancelar la suscripción.** `onChange` devuelve una función de limpieza (*disposer*); llámala en `onDestroy`.

→ Volver a [Descripción general de la configuración](./overview.md).
