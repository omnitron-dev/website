---
id: "es/frontend/prism/http"
slug: "/es/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Peticiones REST tipadas, cancelación, interceptores y reintentos explícitos."
locale: "es"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` proporciona `createHttpClient` y la instancia compartida `http`
para APIs HTTP estándar. Es independiente del cliente RPC de Netron.
Úsalo para endpoints REST y descargas; usa
[los enlaces de Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron)
para servicios RPC con nombre.

## Realizar una petición {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

El resultado es `HttpResponse<T>` con `data`, `status`, `statusText`,
`headers` y el `config` original. El genérico describe el payload
esperado; no valida el JSON en tiempo de ejecución. Valida los payloads
no confiables en la frontera de la aplicación.

## Superficie de peticiones {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL y configuración de petición opcional |
| `post`, `put`, `patch` | URL, cuerpo y configuración de petición opcional |
| `request` | Un objeto `HttpRequestConfig` completo |
| `extend` | Crea otro cliente con la configuración combinada |
| `getConfig` | Lee la configuración actual del cliente |

Usa `params` para parámetros de consulta, `headers` para cabeceras por petición y
`responseType` para `json`, `text`, `blob` o `arraybuffer`. `withCredentials`
controla las credenciales de cookies; configura también la política CORS y CSRF
del servidor cuando las credenciales crucen un origen.

## Cancelar el trabajo al liberar recursos {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` expone los campos opcionales `status`, `data`, `headers`, `cancelled` y
`timeout`, además del `config` de la petición. Un fallo de red puede no tener
estado HTTP. Haz narrowing del valor capturado antes de leer esas propiedades.

## Interceptores y reintentos {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` y `addErrorInterceptor`
devuelven funciones de eliminación. Instala los interceptores de larga duración una sola vez;
elimina los temporales cuando su propietario sea liberado.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuración de reintentos acepta `maxRetries` (por defecto `0`), `retryDelay`
(por defecto retroceso exponencial `Math.min(1000 * 2 ** attempt, 30_000)` ms) y
`retryCondition(error, attempt)` (por defecto reintenta errores de red, `5xx` y
`429`, pero nunca reintenta peticiones canceladas o que agotaron el tiempo de espera). El
`timeout` por defecto de la petición es de `30_000` ms. Define explícitamente la política de reintentos para la
operación: repetir una petición de pago o creación puede duplicar un efecto
secundario. Se requiere una clave de idempotencia y soporte en el servidor antes de que
sea seguro reintentar una petición de ese tipo.

El cliente proporciona mecanismos de transporte, no una caché de React. Usa
[los hooks de consulta de Netron](../netron/react.md) para el estado del servidor de Netron, o deja que
la aplicación consumidora gestione el almacenamiento en caché y la invalidación para una API REST.
