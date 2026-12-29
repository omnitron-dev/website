---
id: "es/frontend/prism/http"
slug: "/es/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Peticiones REST tipadas, cancelación, interceptores y reintentos explícitos."
locale: "es"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` proporciona `createHttpClient` y la instancia compartida `http`
para APIs HTTP convencionales. Está separado del cliente RPC de Netron.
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
`headers` (normalizados con claves en minúsculas) y el `config` original. El genérico
describe el payload esperado; no valida el JSON en tiempo de ejecución. Valida los
payloads no confiables en la frontera de la aplicación.

El campo `data` de la petición siempre se serializa con `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` y los cuerpos de cadena sin procesar no se transfieren de forma literal (usa
`fetch` nativo para cargas multiparte o cuerpos de petición binarios). La comprobación automática
de `Content-Type: application/json` evalúa `headers['content-type']` en minúsculas.
Cuando `responseType` es `'json'`, un cuerpo de respuesta que no sea JSON se resuelve silenciosamente con
`data: null` en lugar de lanzar un error.

## Superficie de peticiones {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL y configuración de petición opcional |
| `post`, `put`, `patch` | URL, cuerpo y configuración de petición opcional |
| `request` | Un `HttpRequestConfig` completo |
| `extend` | Crea otro cliente con la configuración combinada |
| `getConfig` | Lee la configuración actual del cliente |

`createHttpClient` acepta `baseUrl`, `headers`, `timeout` (`30_000` ms por defecto),
`retry`, `withCredentials` (`false` por defecto, que se asigna a `credentials: 'same-origin'`),
e interceptores iniciales `requestInterceptors`, `responseInterceptors` y `errorInterceptors`.
La configuración por petición (`HttpRequestConfig`) añade `params` para los parámetros de consulta,
`headers`, `responseType` (`json`, `text`, `blob` o `arraybuffer`),
`rawResponse` (omitir el análisis de la respuesta) y `tags` (metadatos del llamador). Configura
la política de CORS y CSRF del servidor siempre que `withCredentials: true` cruce un
origen. `extend()` toma una instantánea de los interceptores actuales del cliente padre y realiza una fusión superficial de
`headers` (no realiza una fusión profunda de las opciones anidadas de `retry`).

## Cancelar trabajo al descartar {#cancel-work-on-disposal}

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

`HttpError` es una interfaz de TypeScript en lugar de una clase en tiempo de ejecución (acota los valores
capturados con `err instanceof Error && err.name === 'HttpError'`), y expone los campos
opcionales `status`, `statusText`, `data`, `headers`, `cancelled` y `timeout`,
además del `config` de la petición. Un fallo de red puede no tener estado HTTP.
Acota el tipo del valor capturado antes de leer esas propiedades.

## Interceptores y reintentos {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` y `addErrorInterceptor`
devuelven funciones de eliminación. Instala los interceptores de larga duración una sola vez; elimina
los temporales cuando se descarte su propietario. Los interceptores de petición se vuelven a ejecutar en cada
intento de reintento; los interceptores de error solo se ejecutan después de agotar los reintentos y
siempre vuelven a lanzar el error (no pueden sustituir una respuesta de recuperación).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuración de reintentos acepta `maxRetries` (`0` por defecto), `retryDelay`
(retroceso exponencial por defecto `Math.min(1000 * 2 ** attempt, 30_000)` ms) y
`retryCondition(error, attempt)` (por defecto reintenta errores de red, `5xx` y
`429`, sin reintentar nunca peticiones canceladas ni expiradas por tiempo de espera). El `timeout`
por defecto de las peticiones es `30_000` ms. Define la política de reintentos explícitamente para cada
operación: repetir una petición de pago o creación puede duplicar un efecto
secundario. Se necesita una clave de idempotencia y soporte del servidor antes de que sea seguro reintentar una petición de este tipo.

El cliente proporciona la mecánica de transporte, no una caché de React. Usa los
[hooks de consulta de Netron](../netron/react.md) para el estado del servidor Netron, o deja que
la aplicación consumidora gestione el almacenamiento en caché y la invalidación para una API REST.
