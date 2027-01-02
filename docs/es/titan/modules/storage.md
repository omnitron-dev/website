---
id: "es/titan/modules/storage"
slug: "/es/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Almacenamiento de objetos local y en S3 bajo un único contrato de adaptador de streaming."
locale: "es"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` proporciona `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` y el token de inyección `STORAGE_ADAPTER`. Gestiona los bytes de
los objetos y el ciclo de vida del adaptador. Los registros de cuentas, la
autorización, los tenants, las cuotas, los enlaces compartidos y los metadatos
de la aplicación siguen formando parte del código de la aplicación.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

El módulo proporciona `StorageModule.forRoot({ backend: 's3' | 'local' })` (sin
opción `forRootAsync` ni `isGlobal`) y registra un adaptador seleccionado usando
las dependencias de configuración y registro (logger) de Titan. Actualmente, el
paquete incluye las dependencias del SDK de S3; elegir el backend local evita
inicializar un cliente de S3, pero no elimina esos paquetes de la instalación.
Ambos adaptadores implementan la misma interfaz de streaming del lado del
servidor; no se trata de un cliente de carga para navegador.

## Configuración y ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuración |
| --- | --- |
| Local | `storage.local.basePath`; el valor predeterminado es `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionales: `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Si `storage.s3` no está presente, S3 lee `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` y `S3_BUCKET` del entorno; las cuatro variables deben estar
definidas o la inicialización lanzará un error. Proporciona las credenciales
mediante la configuración en tiempo de ejecución. La inicialización local
resuelve la ruta configurada respecto al directorio de trabajo de la aplicación
sin crear archivos. La primera operación de almacenamiento crea y valida el
directorio raíz; las operaciones concurrentes comparten este trabajo. Por lo
tanto, un adaptador local sin uso deja intacto el sistema de archivos cuando
otro proveedor da servicio a la aplicación. Una inicialización fallida llega a
todos los llamadores en espera y puede reintentarse una vez solucionado el
problema de almacenamiento.

La inicialización de S3 crea dos clientes del SDK que comparten un único grupo
(pool) de sockets HTTP —el cliente estándar con reintentos y un cliente dedicado
de un solo intento para escrituras con `singleAttempt: true`— y no registra en
los logs ningún valor de bucket ni de endpoint. `toJSON()` devuelve
`{ backend: 's3' }`, por lo que serializar el adaptador no puede filtrar la
configuración, las credenciales ni los clientes. `onDestroy()` destruye ambos
clientes y limpia el destino activo. La propiedad del ciclo de vida pertenece a
Titan cuando el adaptador se registra como proveedor del módulo. Un llamador que
construya un adaptador directamente debe invocar su ciclo de vida por sí mismo.

### Fijación de un destino S3 {#pinning-an-s3-destination}

Cuando las operaciones de almacenamiento deban dirigirse a un bucket y un
endpoint revisados —nunca a un endpoint ambiental de AWS ni a una configuración
modificada en tiempo de ejecución—, fija un `S3Destination` (`endpoint`,
`bucket`, `region`, `forcePathStyle`) cargado desde un plan independiente de
confianza:

- `S3Adapter.createVerified(config, logger, expected)` inicializa un adaptador
  nuevo y verifica su ruta activa sin realizar llamadas de red, destruyendo el
  adaptador si la verificación falla (el llamador sigue siendo responsable de
  `onDestroy()`).
- En un adaptador inyectado por DI, acota con `storage instanceof S3Adapter` y
  llama a `storage.assertDestination(expected)` después de la inicialización.
- `endpoint` debe ser un origen HTTP o HTTPS explícito y sin credenciales (sin
  información de usuario, prefijo de ruta, cadena de consulta ni fragmento);
  `bucket`, `region` (predeterminado `'us-east-1'`) y `forcePathStyle`
  (predeterminado `true`) deben coincidir exactamente.
- Una vez fijado, el middleware verifica tanto la configuración actual como la
  solicitud HTTP resuelta (`protocol`, `hostname`, `port` y el prefijo de ruta
  del bucket) antes de cada envío del SDK —**incluidos los reintentos**,
  `getSignedUrl()` y `getStorageInfo()` (incluso antes de devolver el uso
  almacenado en caché)—. En las operaciones de un solo intento
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()` y
  `scanPrefix()`, el adaptador fijado exige además claves de objeto inequívocas
  (sin segmentos de punto, barras invertidas ni caracteres de control), verifica
  con exactitud el método HTTP serializado, la ruta escapada, `host`, los
  parámetros de consulta y la ausencia de `x-amz-copy-source` justo antes del
  transporte, y vuelve a comprobar la fijación activa al retornar (evitando
  envíos duplicados en `putOnce` y destruyendo respuestas tardías de
  `GET`/`HEAD` si se produce una desviación del destino).
- Cualquier discrepancia de destino, ruta inválida o desviación de configuración
  lanza el error saneado `S3 destination is unavailable or has changed` sin
  filtrar credenciales, URL ni nombres de bucket. Un adaptador fijado rechaza la
  reinicialización (`onInit()` lanza un error incluso después de
  `onDestroy()`); construye un nuevo `S3Adapter` después de cambiar los ajustes
  o rotar las credenciales.

La fijación verifica la ruta de solicitud resuelta frente a tu plan esperado;
no puede identificar qué hay detrás de un nombre DNS o un proxy, cancelar una
solicitud ya enviada ni demostrar la autorización del llamador.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Tanto `LocalAdapter.exists()` como `S3Adapter.exists()` devuelven `false`
**únicamente** cuando falta un objeto (`ENOENT` en local; HTTP 404 `NotFound` o
`NoSuchKey` en S3), dejando que se propaguen los errores de permisos (403), las
rutas inseguras, los fallos de conexión y los errores ambiguos. El cálculo de uso
falla ante directorios ilegibles en lugar de devolver un total parcial
aparentemente completo. Mantén los datos persistentes fuera de los entornos de
ejecución sellados de la aplicación y del propietario de ejecución.

## Operaciones {#operations}

Pase la clave original del objeto al adaptador S3 al copiar. Una clave como `каталог/a b%20.png` conserva tanto su espacio como su `%20` literal. El adaptador codifica el encabezado de copia.

| Superficie | Métodos |
| --- | --- |
| Bytes y metadatos de objetos | `put`, `get`, `head`, `exists` |
| Listado y copia | `list`, `copy` |
| Eliminación | `delete`, `deleteMany` con fallos por clave, `deleteVersionOnce` (S3 con versionado) |
| Entrega temporal | `getSignedUrl` |
| Cargas multiparte | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo`, `scanPrefix` (inventario S3 acotado sin caché) |

`put` acepta un `Readable` o `Buffer` de Node y `PutOptions`; `get` devuelve un
flujo con metadatos de contenido y admite rangos de bytes y lecturas condicionales.
`list` utiliza tokens de continuación y puede agrupar prefijos. Los resultados de copia y carga
incluyen un ETag y pueden incluir un ID de versión del backend. No infiera el versionado a partir
de un campo de resultado opcional.

| Contrato de opciones | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` y `head(key, { signal })` aceptan un `AbortSignal` tanto
en `S3Adapter` como en `LocalAdapter`: abortar cancela las solicitudes pendientes del SDK o del
sistema de archivos, destruye un flujo S3 no reclamado a mitad de encabezados y detiene el flujo
devuelto (incluidas las lecturas por rango de bytes).

`S3Adapter` almacena en caché los resultados de `getStorageInfo()` durante `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
fusiona los escaneos fríos simultáneos de buckets entre llamadores (poblando la caché únicamente
al completar el recorrido, devolviendo copias superficiales y abortando los escaneos activos en
`onDestroy()` o en la reinicialización), rechaza tokens de paginación de S3 faltantes, en blanco, cíclicos o que no avanzan
en `list()`, `listParts()` y `getStorageInfo()`, y
devuelve `contentType: ''` en las entradas de `list()` (use `head()` para el tipo de contenido
almacenado). Inspeccione los contadores de transporte de lectura de S3 y las colas de sockets del agente HTTP mediante el
método de instancia `storage.getReadMetrics(): S3ReadMetrics` en un `S3Adapter`
inicializado (exponiendo valores numéricos `S3ReadCounters` para `GET`/`HEAD`/`LIST` más
`pool: { active, idle, queued }`, excluyendo `ListParts` y los elementos en espera cancelados,
sin claves, buckets, endpoints ni encabezados; lanza un error si se llama antes de `onInit()`). En `LocalAdapter`, `put()` calcula un ETag MD5 e ignora
`checksumSHA256`, `contentLength` y `singleAttempt`; `get()` lanza `new Error('Not Modified')`
cuando hay discrepancia condicional; `list()` establece `maxKeys` en `1000` por defecto (lanzando
`RangeError` para valores no válidos); `uploadPart()` valida `partNumber` en `1..10000`; y `getSignedUrl()`
devuelve un URI local `file` de marcador de posición con `?expires=<ms>`.

### Cargas S3 de intento único {#single-attempt-s3-uploads}

Pase `singleAttempt: true` en `PutOptions` cuando una carga pertenezca a un
trabajo con control de capacidad o seguimiento de idempotencia y el SDK de S3 no deba reintentar
`PutObject` automáticamente. El adaptador envía esa solicitud a través de su cliente
aislado (`maxAttempts: 1`, `followRegionRedirects: false`) sin afectar a los
PUT ordinarios, lecturas, copias, cargas multiparte o llamadores concurrentes.

- **Rechazos previos al envío o explícitos** se propagan sin cambios: fallos de validación,
  firma o destino fijado antes del envío por red, HTTP `3xx`
  (incluidos `301`/`307` sin seguir redirecciones), `4xx` explícitos excepto
  `408`, HTTP `507` y `XMinioStorageFull`.
- **Fallos ambiguos posteriores al envío** (conexiones caídas, `408`, `5xx` distintos
  de `507`/`XMinioStorageFull`) lanzan `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preservado; `error.key` devuelve la
  clave del objeto manteniéndola fuera de `error.message` y de la serialización JSON).
- **ETag faltante o en blanco** en un éxito con `singleAttempt: true` lanza
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, no es un
  `S3PutOutcomeUnknownError`). Los PUT ordinarios conservan su comportamiento existente de devolución de
  `{ etag }`.

Registre la clave única del objeto, el ID de operación y el resumen esperado antes del envío,
concilie los resultados inciertos con `head(key)` y `get(key)` en el mismo
adaptador y confíe en evidencia duradera de la aplicación en lugar de tratar un error de carga
o una lectura posterior como prueba de confirmación en la aplicación. `singleAttempt` acota
únicamente los reintentos del SDK; no impide reenvíos del llamador ni reintentos de proxy.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Eliminación de versión de intento único (`deleteVersionOnce`) {#single-attempt-version-deletion}

En un bucket S3 fijado y con versionado, llame a
`storage.deleteVersionOnce(expected, key, versionId)` para eliminar una versión de objeto
inmutable revisada a través del cliente aislado de intento único
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Rechaza **antes del envío** (`Invalid S3 version deletion target`) ante un
  `versionId` vacío, con espacios en blanco, no imprimible o demasiado largo (`> 1024`), los literales
  `'null'`/`'undefined'`/`'*'` (sin distinción entre mayúsculas y minúsculas), o una `key` ambigua (segmentos
  de punto, barras invertidas, caracteres de control, `> 1024` bytes UTF-8, Unicode no
  válido).
- Verifica `expected` frente a la fijación activa, comprueba exactamente el método
  `DELETE` serializado, el host, la ruta escapada y la consulta `versionId` (rechazando parámetros
  de consulta adicionales distintos de `x-id=DeleteObject`) justo antes del transporte, y
  vuelve a comprobar la fijación activa al regresar.
- Resuelve `{ versionId }` **únicamente** en HTTP `204` con coincidencia de
  `VersionId === versionId` y `!DeleteMarker`. Cualquier otro estado posterior al envío,
  recibo faltante o no coincidente, desviación de destino o fallo de transporte
  lanza `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Nunca reintente a ciegas ni recurra
  a `delete()` solo por clave; concilie exactamente `(key, versionId)` antes de
  liberar cuota.

### Inventario de prefijo acotado (`scanPrefix`) {#bounded-prefix-inventory}

Para la conciliación de cuotas frente al estado real de S3, llame a
`storage.scanPrefix(expected, prefix, { signal, maxPages })` en un `S3Adapter`
fijado. A diferencia de `getStorageInfo()`, `scanPrefix` nunca se une a la caché
de uso de 60 segundos:

- Valida un `prefix` no vacío y bien formado (`<= 1024` bytes UTF-8) y un entero
  seguro `maxPages >= 1` (`Invalid S3 prefix scan bounds`), y verifica la
  solicitud `GET` de `ListObjectsV2` exactamente serializada (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, sin `delimiter` ni parámetros adicionales) en cada página.
- Exige HTTP `200` (`$metadata.httpStatusCode === 200`, rechazando respuestas
  parciales como `206`), rechaza respuestas con `StartAfter` o
  `Delimiter` no vacíos de modo que los listados parciales o acotados por límite inferior no puedan demostrar un prefijo vacío
  antes de liquidar la cuota de almacenamiento, impone un orden estricto de claves por bytes UTF-8 y
  falla explícitamente ante tamaños faltantes, negativos o inseguros, `CommonPrefixes`,
  claves repetidas o paginación incompleta / excedida (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  devolviendo `{ usedBytes, objectCount }` solo después de verificar la página final.

### Recibos de eliminación masiva {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` toma una instantánea y elimina duplicados de `keys` por adelantado (mutar
el arreglo de entrada después de llamar no tiene efecto; se conserva la grafía literal exacta de las claves)
y valida que cada entrada sea una cadena no vacía antes de enviar
cualquier lote (`Invalid S3 deletion key`). Las claves se envían en lotes de `1_000` claves
(`S3_DELETE_BATCH`, `Quiet: false`) y cada clave solicitada en cada lote debe
aparecer **exactamente una vez** entre `Deleted` y `Errors` con grafía coincidente:

- Las claves faltantes rechazan con `Incomplete S3 deletion result`.
- Las claves en blanco, duplicadas, contradictorias (tanto en `Deleted` como en `Errors`) o no relacionadas
  rechazan con `Unexpected or repeated S3 deletion result`.
- Los errores por clave recurren a `Message || Code || 'Deletion failed'`.

Un rechazo se detiene de inmediato antes de enviar cualquier lote posterior. Es posible que lotes anteriores
ya hayan eliminado objetos, por lo que los llamadores deben conciliar las claves anteriores en caso de
rechazo y seguir inspeccionando `errors` siempre que la promesa se resuelva.

### Lectura/escritura por flujo y URL firmadas {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Flujo de carga multiparte {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Para el almacenamiento local, otorgue al servicio acceso de escritura exclusivo a su raíz.
Las operaciones de objetos rechazan las rutas que escapan de la raíz y los enlaces simbólicos por debajo de
ella. El directorio `.uploads` y los archivos complementarios `.meta.json` pertenecen al adaptador.
Un cursor de listado pertenece al prefijo y al delimitador que lo emitieron.
Una página cuenta tanto los objetos como los prefijos agrupados hacia `maxKeys`.

Un ID de carga multiparte está vinculado a su clave de objeto original. La finalización
valida los números de parte y los ETag proporcionados y ensambla el objeto en
el mismo sistema de archivos antes de reemplazar su contenido. Un recibo de parte incorrecto deja
el contenido anterior disponible y las partes cargadas listas para reintentar.

Use `listParts` para obtener los números de parte y los ETag autorizados del backend
antes de completar una carga multiparte. El registro multiparte local reside en memoria
y se pierde al reiniciar el proceso; use un backend duradero cuando esa restricción sea
inaceptable. El comportamiento de URL firmada del adaptador local también requiere una ruta HTTP
de entrega en la aplicación. El informe de uso de S3 se almacena en caché; no es una puerta de cuota atómica.

## Límite de la aplicación {#application-boundary}

Resuelva una clave de objeto permitida antes de llamar al adaptador. Haga cumplir la
propiedad de los recursos, la política de acceso, los límites de carga y los cambios transaccionales de metadatos en
los servicios de la aplicación. Nunca derive la autorización simplemente de una operación de
almacenamiento exitosa. Los errores de eliminación parcial deben permanecer visibles para las tareas de limpieza.

Consulte [límites de composición](../../foundations/composition.md),
[política de acceso compartida](../../auth/access-policy.md) y el
[índice de API](../../reference/api-index.mdx) para ver todos los tipos exportados.
