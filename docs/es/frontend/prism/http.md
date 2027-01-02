---
id: "es/frontend/prism/http"
slug: "/es/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Solicitudes REST tipadas, cancelación, interceptores y reintentos explícitos."
locale: "es"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` proporciona `createHttpClient` y la instancia compartida `http` para API HTTP convencionales. Es independiente del cliente RPC de Netron. Úsalo para endpoints REST y descargas; utiliza los [enlaces de Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron) para servicios RPC con nombre.

## Realizar una solicitud {#make-a-request}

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

El resultado es `HttpResponse<T>` con `data`, `status`, `statusText`, `headers` (normalizados a claves en minúsculas) y el `config` original. El tipo genérico describe la carga útil esperada; no valida el JSON en tiempo de ejecución. Valida las cargas útiles no confiables en el límite de la aplicación.

El campo `data` de la solicitud siempre se serializa con `JSON.stringify`: `FormData`, `Blob`, `URLSearchParams` y los cuerpos de cadena sin procesar no se transfieren de forma literal (usa `fetch` nativo para cargas multiparte o cuerpos de solicitud binarios). La comprobación automática de `Content-Type: application/json` evalúa `headers['content-type']` en minúsculas. Cuando `responseType` es `'json'`, un cuerpo de respuesta ilegible o que no sea JSON ahora se rechaza con un `HttpError` que incluye el estado HTTP (sin devolver `data: null` de forma silenciosa ni reintentar nunca una respuesta 2xx).

## Superficie de solicitudes {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL y configuración de solicitud opcional |
| `post`, `put`, `patch` | URL, cuerpo y configuración de solicitud opcional |
| `request` | Un `HttpRequestConfig` completo |
| `extend` | Crea otro cliente con la configuración combinada |
| `getConfig` | Lee la configuración actual del cliente |

`createHttpClient` acepta `baseUrl`, `headers`, `timeout` (`30_000` ms por defecto), `retry`, `withCredentials` (`false` por defecto, que corresponde a `credentials: 'same-origin'`), así como `requestInterceptors`, `responseInterceptors` y `errorInterceptors` iniciales. La configuración por solicitud (`HttpRequestConfig`) añade `params` para los parámetros de consulta, `headers`, `responseType` (`json`, `text`, `blob` o `arraybuffer`), `rawResponse` (omite el análisis de la respuesta) y `tags` (metadatos del llamador). Configura la política de CORS y CSRF del servidor siempre que `withCredentials: true` cruce un origen. `extend()` toma una instantánea de los interceptores actuales del cliente padre y realiza una fusión superficial de `headers` (no fusiona en profundidad las opciones anidadas de `retry`).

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

`HttpError` es una interfaz de TypeScript en lugar de una clase en tiempo de ejecución (restringe los valores capturados con `err instanceof Error && err.name === 'HttpError'`), y expone los campos opcionales `status`, `statusText`, `data`, `headers`, `cancelled` y `timeout`, además del `config` de la solicitud. `timeout` se aplica por cada intento (cubre `fetch` y la lectura del cuerpo de la respuesta, y se limpia antes de las esperas de retroceso entre reintentos), mientras que `signal` permanece activo durante la lectura del cuerpo de la respuesta y las esperas de retroceso entre reintentos. Un fallo de red puede no tener un estado HTTP. Restringe el valor capturado antes de leer esas propiedades.

## Interceptores y reintentos {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` y `addErrorInterceptor` devuelven funciones de eliminación. Instala los interceptores de larga duración una sola vez; elimina los temporales cuando se libere su propietario. Los interceptores de solicitud se vuelven a ejecutar en cada intento de reintento; los interceptores de error solo se ejecutan después de que se agotan los reintentos y siempre vuelven a lanzar el error (no pueden sustituirlo por una respuesta de recuperación).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuración de reintentos acepta `maxRetries` (`0` por defecto), `retryDelay` (retroceso exponencial por defecto `Math.min(1000 * 2 ** attempt, 30_000)` ms) y `retryCondition(error, attempt)`. Cuando los reintentos están habilitados, el `retryCondition` predeterminado reintenta **únicamente los métodos HTTP seguros (`GET`, `HEAD`, `OPTIONS`)** ante errores de red, `5xx` y `429` (sin reintentar nunca solicitudes canceladas o agotadas por tiempo de espera, fallos al analizar el cuerpo en respuestas 2xx ni fallos en interceptores de respuesta). Las escrituras (`POST`, `PUT`, `PATCH`, `DELETE`) requieren un `retryCondition` explícito del llamador y soporte de idempotencia en el servidor antes de que su repetición sea segura. El `timeout` de solicitud predeterminado es de `30_000` ms.

El cliente proporciona la mecánica de transporte, no una caché de React. Usa los [hooks de consulta de Netron](../netron/react.md) para el estado del servidor de Netron, o deja que la aplicación consumidora gestione el almacenamiento en caché y la invalidación para una API REST.
