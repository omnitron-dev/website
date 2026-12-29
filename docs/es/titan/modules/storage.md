---
id: "es/titan/modules/storage"
slug: "/es/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Almacenamiento de objetos local y en S3 bajo un único contrato de adaptador de streaming."
locale: "es"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` proporciona `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` y el token de inyección `STORAGE_ADAPTER`.
Gestiona los bytes de los objetos y el ciclo de vida del adaptador. Los registros de cuentas, la autorización,
los inquilinos, las cuotas, los enlaces compartidos y los metadatos de la aplicación siguen siendo responsabilidad del código de la aplicación.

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
las opciones `forRootAsync` ni `isGlobal`) y registra un adaptador seleccionado mediante
las dependencias de configuración y registro (logger) de Titan. El paquete incluye actualmente las
dependencias del SDK de S3; elegir el backend local evita inicializar un cliente S3,
pero no elimina esos paquetes de la instalación. Ambos adaptadores implementan
la misma interfaz de streaming del lado del servidor; no se trata de un cliente de carga para navegador.

## Configuración y ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuración |
| --- | --- |
| Local | `storage.local.basePath`; por defecto es `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionalmente `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Si `storage.s3` no está presente, S3 lee `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` y `S3_BUCKET` desde el entorno; las cuatro variables deben
estar definidas o la inicialización lanzará un error. Proporciona las credenciales mediante la
configuración en tiempo de ejecución. La inicialización local resuelve la ruta configurada respecto al
directorio de trabajo de la aplicación sin crear archivos. La primera operación de
almacenamiento crea y valida la raíz; las operaciones concurrentes comparten esta tarea.
Por lo tanto, un adaptador local sin uso deja el sistema de archivos intacto cuando otro
proveedor da servicio a la aplicación. Una inicialización fallida afecta a cada llamador en espera
y puede reintentarse una vez reparado el problema de almacenamiento.

La inicialización de S3 crea su cliente; el desmontaje lo destruye. La titularidad del ciclo de vida
pertenece a Titan cuando el adaptador se registra como proveedor de módulo. Un llamador
que construya un adaptador directamente debe invocar su ciclo de vida por sí mismo.

`LocalAdapter.exists()` devuelve `false` para un objeto ausente, mientras que permite que los
errores de permisos, rutas inseguras y metadatos corruptos se propaguen como errores.
`S3Adapter.exists()` devuelve `false` ante cualquier error de `HeadObject` (incluidos fallos de autenticación,
permisos o red), así que consulta `head()` directamente cuando debas
distinguir los objetos ausentes de los errores de transporte o credenciales. El cálculo de
uso falla en directorios ilegibles en lugar de devolver un total parcial aparentemente
completo. Mantén los datos persistentes fuera de los entornos de ejecución sellados de la aplicación y del
propietario de ejecución.

## Operaciones {#operations}

Pasa la clave original del objeto al adaptador S3 al copiar. Una clave como `каталог/a b%20.png` conserva tanto su espacio como su `%20` literal. El adaptador codifica el encabezado de copia.

| Superficie | Métodos |
| --- | --- |
| Bytes y metadatos del objeto | `put`, `get`, `head`, `exists` |
| Listado y copia | `list`, `copy` |
| Eliminación | `delete`, `deleteMany` con fallos por clave |
| Entrega temporal | `getSignedUrl` |
| Cargas multiparte | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` acepta un `Readable` o `Buffer` de Node y `PutOptions`; `get` devuelve un
flujo (stream) con metadatos de contenido y admite rangos de bytes y lecturas condicionales.
`list` utiliza tokens de continuación y puede agrupar prefijos. Los resultados de copia y carga
incluyen un ETag y pueden incluir un ID de versión del backend. No infieras el versionado a partir de
un campo opcional del resultado.

| Contrato de opciones | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` almacena en caché los resultados de `getStorageInfo()` durante `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
agrupa las llamadas a `deleteMany` en lotes de `1_000` claves (`S3_DELETE_BATCH`) y
devuelve `contentType: ''` en las entradas de `list()` (usa `head()` para obtener el tipo de contenido
almacenado). En `LocalAdapter`, `put()` calcula un ETag MD5 e ignora
`checksumSHA256` / `contentLength`; `get()` lanza `new Error('Not Modified')`
cuando hay discrepancia condicional; `list()` usa `1000` como valor predeterminado para `maxKeys` (y lanza
`RangeError` ante valores no válidos); `uploadPart()` valida `partNumber` en el rango `1..10000`; y `getSignedUrl()`
devuelve un URI `file` local provisional con `?expires=<ms>`.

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

Para el almacenamiento local, otorga al servicio acceso de escritura exclusivo a su raíz.
Las operaciones sobre objetos rechazan las rutas que escapan de la raíz y los enlaces simbólicos debajo de
ella. El directorio `.uploads` y los archivos auxiliares `.meta.json` pertenecen al adaptador.
Un cursor de listado pertenece al prefijo y al delimitador que lo emitieron.
Una página contabiliza tanto los objetos como los prefijos agrupados hacia `maxKeys`.

Un ID de carga multiparte está vinculado a su clave de objeto original. La finalización
valida los números de parte y los ETag proporcionados y ensambla el objeto en
el mismo sistema de archivos antes de reemplazar su contenido. Una confirmación de parte incorrecta deja
el contenido anterior disponible y las partes cargadas listas para reintentar.

Usa `listParts` para obtener los números de parte y los ETag autorizados del backend
antes de completar una carga multiparte. El registro multiparte local se mantiene en memoria
y se pierde al reiniciar el proceso; usa un backend duradero cuando esa limitación sea
inaceptable. El comportamiento de URL firmada del adaptador local también requiere una ruta de
entrega HTTP en la aplicación. El informe de uso de S3 se almacena en caché; no es una barrera atómica de cuota.

## Límite de la aplicación {#application-boundary}

Resuelve una clave de objeto permitida antes de llamar al adaptador. Haz cumplir la propiedad de los
recursos, la política de acceso, los límites de carga y los cambios transaccionales de metadatos en
los servicios de la aplicación. Nunca derives la autorización únicamente de una operación de
almacenamiento exitosa. Los errores de eliminación parcial deben permanecer visibles para los trabajos de limpieza.

Consulta [límites de composición](../../foundations/composition.md),
[política de acceso compartida](../../auth/access-policy.md) y el
[índice de la API](../../reference/api-index.mdx) para ver los tipos exportados completos.
