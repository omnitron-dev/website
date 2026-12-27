---
id: "es/titan/modules/storage"
slug: "/es/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Almacenamiento de objetos local y S3 bajo un único contrato de adaptador de streaming."
locale: "es"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` proporciona `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` y el token de inyección `STORAGE_ADAPTER`.
Gestiona los bytes de los objetos y el ciclo de vida del adaptador. Los registros de cuentas, la autorización,
los inquilinos, las cuotas, los enlaces compartidos y los metadatos de la aplicación permanecen en el código de la aplicación.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

El módulo registra un adaptador seleccionado utilizando las dependencias de configuración y registro de Titan. El paquete incluye actualmente las dependencias del SDK de S3; elegir el backend local evita inicializar un cliente S3, pero no elimina esos paquetes de la instalación. Ambos adaptadores implementan la misma interfaz de streaming del lado del servidor; no se trata de un cliente de carga para navegador.

## Configuración y ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuración |
| --- | --- |
| Local | `storage.local.basePath`; valor predeterminado `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionales `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Si `storage.s3` no está presente, S3 lee `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` y `S3_BUCKET` del entorno. Proporcione las credenciales mediante
la configuración de tiempo de ejecución. La inicialización local resuelve la ruta configurada respecto
al directorio de trabajo de la aplicación sin crear archivos. La primera operación de
almacenamiento crea y valida la raíz; las operaciones concurrentes comparten este trabajo.
Por lo tanto, un adaptador local no utilizado deja el sistema de archivos intacto cuando otro
proveedor da servicio a la aplicación. Una inicialización fallida afecta a cada invocador en
espera y puede reintentarse una vez reparado el problema de almacenamiento.

La inicialización de S3 crea su cliente; el desmontaje lo destruye. La titularidad del ciclo de vida
pertenece a Titan cuando el adaptador se registra como un proveedor de módulo. Un invocador
que construya un adaptador directamente debe invocar su ciclo de vida por sí mismo.

`exists()` devuelve `false` para un objeto ausente. Los errores de permisos, las rutas inseguras
y los metadatos dañados siguen siendo errores. El cálculo de uso falla en directorios ilegibles
en lugar de devolver un total parcial aparentemente completo.
Mantenga los datos persistentes fuera de los entornos de ejecución sellados de la aplicación y del propietario de ejecución.

## Operaciones {#operations}

Pase la clave de objeto original al adaptador de S3 al copiar. Una clave como `каталог/a b%20.png` conserva tanto su espacio como su `%20` literal. El adaptador codifica el encabezado de copia.

| Área | Métodos |
| --- | --- |
| Bytes y metadatos de objetos | `put`, `get`, `head`, `exists` |
| Listado y copia | `list`, `copy` |
| Eliminación | `delete`, `deleteMany` con fallos por clave |
| Entrega temporal | `getSignedUrl` |
| Cargas multiparte | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` acepta un `Readable` o `Buffer` de Node y `PutOptions`; `get` devuelve un
flujo con metadatos de contenido y admite rangos de bytes y lecturas condicionales.
`list` utiliza tokens de continuación y puede agrupar prefijos. Los resultados de copia y carga
incluyen un ETag y pueden incluir un ID de versión del backend. No infiera el control de versiones a partir de
un campo opcional del resultado.

### Lectura/escritura por streaming y URL firmadas {#streaming-and-signed-urls}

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

Para el almacenamiento local, otorgue al servicio acceso exclusivo de escritura a su raíz.
Las operaciones de objetos rechazan las rutas que escapan de la raíz y los enlaces simbólicos por debajo de
ella. El directorio `.uploads` y los archivos complementarios `.meta.json` pertenecen al adaptador.
Un cursor de listado pertenece al prefijo y al delimitador que lo emitieron.
Una página contabiliza tanto los objetos como los prefijos agrupados hacia `maxKeys`.

Un ID de carga multiparte está vinculado a su clave de objeto original. La finalización
valida los números de parte y los ETags proporcionados y ensambla el objeto en
el mismo sistema de archivos antes de reemplazar su contenido. Un recibo de parte erróneo deja
disponible el contenido anterior y las partes cargadas listas para reintentar.

Use `listParts` para obtener los números de parte y ETags autoritativos del backend
antes de completar una carga multiparte. El registro multiparte local reside en memoria
y se pierde al reiniciar el proceso; use un backend duradero cuando esa restricción sea
inaceptable. El comportamiento de URL firmadas del adaptador local también necesita una ruta
de entrega HTTP en la aplicación. El informe de uso de S3 se almacena en caché; no es una puerta de cuota atómica.

## Límite de la aplicación {#application-boundary}

Resuelva una clave de objeto permitida antes de llamar al adaptador. Aplique la titularidad de los recursos,
la política de acceso, los límites de carga y los cambios transaccionales de metadatos en
los servicios de la aplicación. Nunca derive la autorización simplemente de una operación de
almacenamiento exitosa. Los errores de eliminación parcial deben permanecer visibles para los trabajos de limpieza.

Consulte [límites de composición](../../foundations/composition.md),
[política de acceso compartida](../../auth/access-policy.md) y el
[índice de la API](../../reference/api-index.mdx) para conocer todos los tipos exportados.
