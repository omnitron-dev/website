---
id: "es/frontend/prism/http"
slug: "/es/docs/frontend/prism/http"
title: "Cliente HTTP"
description: "Peticiones REST tipadas, cancelación, interceptores y reintentos explícitos."
locale: "es"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Cliente HTTP {#http-client}

`@omnitron-dev/prism/http` proporciona `createHttpClient` y la instancia
compartida `http` para API HTTP convencionales. Es independiente del cliente
RPC de Netron. Úsalo para endpoints REST y descargas; usa los
[enlaces de Netron de Prism](./index.md#netron-integration--omnitron-devprismnetron)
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

El resultado es `HttpResponse<T>` con `data`, `status`, `statusText`, `headers`
y la propiedad original `config`. El tipo genérico describe la carga útil
esperada; no valida JSON en tiempo de ejecución. Valida las cargas útiles no
confiables en la frontera de la aplicación.

## Superficie de peticiones {#request-surface}

| Método | Argumentos |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL y configuración opcional de la petición |
| `post`, `put`, `patch` | URL, cuerpo y configuración opcional de la petición |
| `request` | Un `HttpRequestConfig` completo |
| `extend` | Crea otro cliente con la configuración combinada |
| `getConfig` | Lee la configuración actual del cliente |

Usa `params` para parámetros de consulta, `headers` para encabezados por
petición y `responseType` para `json`, `text`, `blob` o `arraybuffer`.
`withCredentials` controla las credenciales basadas en cookies; configura
también la política CORS y CSRF del servidor cuando las credenciales crucen
un origen.

## Cancelar trabajo al liberar recursos {#cancel-work-on-disposal}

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

`HttpError` expone campos opcionales `status`, `data`, `headers`, `cancelled` y
`timeout`, además de la propiedad `config` de la petición. Un fallo de red puede
no tener código de estado HTTP. Reduce el tipo del valor capturado antes de
leer esas propiedades.

## Interceptores y reintentos {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` y `addErrorInterceptor`
devuelven funciones de eliminación. Instala interceptores de larga duración una
sola vez; elimina los temporales cuando se libere su propietario.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

La configuración de reintentos acepta `maxRetries`, `retryDelay` y
`retryCondition(error, attempt)`. Define la política de reintentos
explícitamente para la operación: reejecutar una petición de pago o creación
puede duplicar un efecto secundario. Se requieren una clave de idempotencia y
soporte en el servidor antes de que sea seguro reintentar una petición así.

El cliente proporciona la mecánica de transporte, no una caché de React. Usa
los [hooks de consulta de Netron](../netron/react.md) para el estado del
servidor de Netron, o deja que la aplicación consumidora gestione el
almacenamiento en caché y la invalidación para una API REST.
