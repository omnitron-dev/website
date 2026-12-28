---
id: "es/titan/modules/storage"
slug: "/es/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Almacenamiento de objetos local y en S3 bajo un único contrato de adaptador de streaming."
locale: "es"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` proporciona `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` y el token de inyección `STORAGE_ADAPTER`.
Es responsable de los bytes de los objetos y del ciclo de vida del adaptador. Los registros de cuentas, la autorización,
los inquilinos, las cuotas, los enlaces compartidos y los metadatos de la aplicación siguen siendo código de la aplicación.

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

El módulo registra un adaptador seleccionado mediante las dependencias de configuración y registro (*logger*) de Titan. El paquete incluye actualmente las dependencias del SDK de S3; elegir el backend local evita inicializar un cliente de S3, pero no elimina esos paquetes de la instalación. Ambos adaptadores implementan la misma interfaz de streaming del lado del servidor; no se trata de un cliente de carga para navegador.

## Configuración y ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuración |
| --- | --- |
| Local | `storage.local.basePath`; su valor predeterminado es `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionales `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Si `storage.s3` no está presente, S3 lee `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` y `S3_BUCKET` del entorno. Proporciona las credenciales mediante la configuración en tiempo de ejecución. La inicialización local resuelve la ruta configurada respecto al directorio de trabajo de la aplicación sin crear archivos. La primera operación de almacenamiento crea y valida la raíz; las operaciones concurrentes comparten este trabajo. Por lo tanto, un adaptador local sin uso deja intacto el sistema de archivos cuando otro proveedor da servicio a la aplicación. Una inicialización fallida se propaga a cada llamador en espera y puede reintentarse una vez reparado el problema de almacenamiento.

La inicialización de S3 crea su cliente; el desmontaje lo destruye. La titularidad del ciclo de vida pertenece a Titan cuando el adaptador se registra como proveedor del módulo. Quien construya un adaptador directamente debe invocar su ciclo de vida por su cuenta.

`exists()` devuelve `false` para un objeto inexistente. Los errores de permisos, las rutas inseguras y los metadatos corruptos siguen siendo errores. El cálculo de uso falla en directorios ilegibles en lugar de devolver un total parcial aparentemente completo. Mantén los datos persistentes fuera de los entornos de ejecución sellados de la aplicación y del propietario de ejecución.

## Operaciones {#operations}

Pasa la clave de objeto original al adaptador de S3 al copiar. Una clave como `каталог/a b%20.png` conserva tanto su espacio como su `%20` literal. El adaptador codifica el encabezado de copia.

| Superficie | Métodos |
| --- | --- |
| Bytes y metadatos de objetos | `put`, `get`, `head`, `exists` |
| Listado y copia | `list`, `copy` |
| Eliminación | `delete`, `deleteMany` con fallos por clave |
| Entrega temporal | `getSignedUrl` |
| Cargas multiparte | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` acepta un `Readable` o `Buffer` de Node y `PutOptions`; `get` devuelve un
flujo (*stream*) con metadatos de contenido y admite rangos de bytes y lecturas condicionales.
`list` utiliza tokens de continuación y puede agrupar prefijos. Los resultados de copia y carga
llevan un ETag y pueden incluir un ID de versión del backend. No infieras el versionado a partir
de un campo de resultado opcional.

| Contrato de opciones | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` almacena en caché los resultados de `getStorageInfo()` durante `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
y agrupa las llamadas a `deleteMany` en lotes de `1_000` claves (`S3_DELETE_BATCH`).

### Lectura y escritura en streaming y URL firmadas {#streaming-and-signed-urls}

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
Las operaciones de objetos rechazan las rutas que escapan de la raíz y los enlaces simbólicos por debajo
de ella. El directorio `.uploads` y los archivos auxiliares `.meta.json` pertenecen al adaptador.
Un cursor de listado pertenece al prefijo y al delimitador que lo emitieron.
Una página cuenta tanto los objetos como los prefijos agrupados hacia `maxKeys`.

Un ID de carga multiparte está vinculado a su clave de objeto original. La finalización
valida los números de parte y los ETags proporcionados y ensambla el objeto en
el mismo sistema de archivos antes de reemplazar su contenido. Un recibo de parte incorrecto deja
disponible el contenido anterior y las partes cargadas listas para reintentarse.

Usa `listParts` para obtener los números de parte y los ETags autoritativos del backend
antes de completar una carga multiparte. El registro multiparte local reside en memoria
y se pierde al reiniciar el proceso; usa un backend duradero cuando esa restricción sea
inaceptable. El comportamiento de URL firmadas del adaptador local también requiere una ruta de
entrega HTTP en la aplicación. El informe de uso de S3 se almacena en caché; no es una barrera de cuota atómica.

## Límite de la aplicación {#application-boundary}

Resuelve una clave de objeto permitida antes de llamar al adaptador. Aplica la titularidad
de recursos, la política de acceso, los límites de carga y los cambios transaccionales de metadatos en
los servicios de la aplicación. Nunca derives la autorización únicamente a partir de una operación
de almacenamiento exitosa. Los errores de eliminación parcial deben seguir siendo visibles para los trabajos de limpieza.

Consulta [límites de composición](../../foundations/composition.md),
[política de acceso compartido](../../auth/access-policy.md) y el
[índice de la API](../../reference/api-index.mdx) para conocer todos los tipos exportados.
