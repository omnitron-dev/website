---
sidebar_position: 9
id: "es/frontend/netron/errors"
slug: "/es/docs/frontend/netron/errors"
title: "Manejo de errores"
description: "Errores tipados a través de la red, clasificación de reintentos y patrones de recuperación."
locale: "es"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# Manejo de errores {#error-handling}

Las formas de los errores remotos difieren entre el `HttpClient` predeterminado del navegador y los transportes binarios o entre pares:

- **El `HttpClient` predeterminado** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, `MultiBackendClient` HTTP) lanza un `Error` simple que coincide con la interfaz `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportada **solo como tipo**, no como clase en tiempo de ejecución) para rechazos del servidor, con un `code` de tipo string (la cadena del estado HTTP como `'404'` o el `details.errorCode` de negocio). Los tiempos de espera agotados y los fallos de `fetch` lanzan un `Error` simple con `code: 'TIMEOUT'` o `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` binario** y los componentes de más bajo nivel **`HttpRemotePeer` / `HttpConnection`** reconstruyen instancias de `TitanError` (con `ErrorCode` numérico) y lanzan `NetworkError` / `TimeoutError`.

Bifurca según el estado HTTP (`errorStatus(e)` de `@omnitron-dev/netron-browser/middleware`) o comprueba `code` en lugar de asumir `instanceof TitanError` en clientes HTTP.

## TitanError y `errorStatus` {#titanerror}

`TitanError` y `ErrorCode` provienen del subcamino `/errors`, no
de la raíz del paquete. La raíz exporta los errores de nivel de transporte
(`NetronError`, `ConnectionError`, `TimeoutError`, …) usados por
`WebSocketClient` y `HttpRemotePeer`, mientras que `/errors` contiene
`TitanError`, `ErrorCode`, la fábrica `Errors` y `toTitanError`.

El uso de `errorStatus(e)` funciona de forma idéntica tanto en `HttpClient`
(`HttpRefusalError`) como en `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

El enum `ErrorCode` completo refleja los códigos de estado HTTP — consulta el
[Catálogo de Titan / Errors](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa.

## Contrato de errores HTTP {#http-error-contract}

Los clientes HTTP de Node y del navegador comparten el decodificador en `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Las rutas de par,
conexión y sugerencia por petición preservan los códigos numéricos, las cadenas de código decimales
y los códigos simbólicos compartidos como `FORBIDDEN`. Los símbolos específicos de la aplicación permanecen
en `details.errorCode`; su categoría numérica proviene del estado HTTP.
`TitanError.responseStatus` registra el estado real del transporte HTTP por separado
del `httpStatus` mapeado (se omite de los sobres RPC en la red para que un
código de límite de tasa dentro de una carga útil HTTP 503 no pueda hacerse pasar por un rechazo
429 previo a la ejecución). En respuestas HTTP `429` y `503`, `decodeHttpError` analiza
`Retry-After` mediante `parseRetryAfterMs` y combina la ventana más larga en
`details.retryAfter`; `retryDelayFloorMs(error)` calcula el límite mínimo combinado en milisegundos
(devolviendo `Infinity` ante valores malformados o negativos para que quienes reintentan nunca
programen un temporizador inmediato), y `TitanError.getRetryStrategy()` rechaza retrasos
superiores a `2_147_483_647` ms. `HttpClient` también exporta la interfaz TypeScript `HttpRefusalError` (desde
`@omnitron-dev/netron-browser` y `/client`), que representa rechazos de `Error`
simples, incluidos los rechazos HTTP `429`/`503` de puerta de enlace no correlacionados
(`{ success: false, error }` sin `id`/`data`/`result`) con `retryAfterMs`
opcional, mientras rechaza estrictamente sobres RPC mixtos con
`InvalidResponseError`.
Los códigos malformados recurren a una categoría de fallo, nunca a `NaN` ni a un estado de éxito.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` y `X-Span-Id` permanecen disponibles en
el error para diagnóstico, incluidos los fallos de autenticación y de límite de tasa.

Un rechazo de permisos sigue siendo 403; una interrupción de autoridad sigue siendo 503. Esta distinción
controla tanto el mensaje mostrado a un operador como la decisión que puede tomar un agente.
No repitas una mutación denegada ni interpretes un tiempo de espera agotado como prueba de cancelación.
El plazo de la petición incluye la lectura del cuerpo, no solo la recepción de sus cabeceras;
una petición expirada no cancela otra petición en la misma conexión.

## Errores de nivel de transporte {#transport-level-errors}

Errores que no provienen del sistema `TitanError` del servidor:

| Clase | Cuándo | ¿Recuperable? |
| ----- | ------ | :-----------: |
| `NetworkError` | Fallo de DNS, conexión rechazada, navegador sin conexión | ✓ (a menudo) |
| `TimeoutError` | La petición superó `timeout` | ⚠ (a veces) |
| `ConnectionError` | Falló la actualización a WS; certificado HTTP inválido | ✗ |
| `TransportError` | Fallo genérico de la capa de transporte | ⚠ |

Estos se exportan desde la raíz del paquete junto con las demás
clases de error de Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **No** existe una clase `CircuitOpenError`. Cuando el circuit breaker de la
> interfaz HTTP fluida está abierto, lanza un `TitanError`
> con `code: ErrorCode.SERVICE_UNAVAILABLE` (mensaje
> `"Circuit breaker is open"`) — comprueba el código, no una clase.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Errores en `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Los errores llegan en `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Para mutaciones:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Errores de validación en el servidor {#server-side-validation-errors}

Cuando un servicio envuelto en `ValidationMiddleware` rechaza con `ValidationError`
(`422`), el error incluye detalles a nivel de campo bajo `details.errors` (ten en cuenta que
la validación de entrada `@Contract` integrada de Netron sin `ValidationMiddleware`
devuelve `400 INVALID_ARGUMENT` con un mensaje mínimo — consulta
[Titan / Validation](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Asígnalos a los campos del formulario:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

El error aparece debajo del `<Field>` correspondiente exactamente igual que
los errores del lado del cliente — sin una ruta de UI especial.

## Clasificación de reintentos {#retry-classification}

El reintento de la interfaz HTTP fluida (`RetryOptions`, mediante
`.retry({ ... })`) incluye un `shouldRetry` predeterminado que clasifica
los fallos según si la petición de forma demostrable nunca llegó al
servidor frente a un fallo *ambiguo* en el que pudo haberse
procesado. Los fallos ambiguos se reintentan **solo cuando marcas
la llamada con `idempotent: true`**, de modo que una mutación nunca se
vuelva a ejecutar silenciosamente:

| Fallo | ¿Se reintenta por defecto? | Por qué |
| ----- | :------------------------: | ------- |
| Conexión rechazada / DNS / inalcanzable | ✓ | La petición de forma demostrable nunca llegó al servidor |
| `429 TOO_MANY_REQUESTS` | solo si `idempotent` | Un manejador o hook posterior a la invocación puede devolver `429` tras confirmar una escritura; respeta `Retry-After` (`retryDelayFloorMs`) |
| Reinicio de conexión / tiempo de espera agotado | solo si `idempotent` | Ambiguo — pudo haberse procesado |
| `5xx` (servidor) / `408` | solo si `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo si `idempotent` | Ambiguo |
| Otros `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Error determinista del cliente — no cambiará |
| `TypeError` / `ReferenceError` | ✗ | Error de programación |
| `401 UNAUTHORIZED` | especial | Un middleware de error de autenticación actualiza el token y vuelve a invocar una vez (separado del reintento) |

El `responseStatus` de transporte (cuando está presente) tiene prioridad sobre los códigos
de error decodificados al clasificar los reintentos, y cualquier retraso `Retry-After` que supere `maxDelay`
o `2_147_483_647` ms rechaza de inmediato en lugar de esperar indefinidamente.

Un `shouldRetry` personalizado anula la puerta por completo — tú tienes el control de la
decisión (firma `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## Integración del circuit breaker {#circuit-breaker-integration}

El circuit breaker **no** es un middleware — reside en un
`RetryManager` (la interfaz HTTP fluida) configurado con
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

El circuit breaker se comprueba **antes de cada intento**: mientras está abierto,
las llamadas fallan rápido — el `RetryManager` lanza un `TitanError` con
`code: ErrorCode.SERVICE_UNAVAILABLE` (mensaje `"Circuit breaker
is open"`) sin intentar la petición. Tras `cooldownTime`
se ejecuta una sonda; si tiene éxito, cierra el circuit breaker. No existe una clase
`CircuitOpenError` — compara usando el código.

## Patrones de UI para errores {#error-ui-patterns}

### Errores en línea de formulario (mutaciones) {#inline-form-errors-mutations}

`FormAlert` recibe el mensaje como **children** — no existe
una prop `error`. La distinción importa más de lo que parece: el
componente se renderiza con children vacíos en lugar de desmontarse (de modo que
un espacio condicional no provoca desplazamiento de diseño), y se anuncia
con `role="alert"`, `aria-live="assertive"` y
`aria-atomic="true"`. Por lo tanto, pasar el objeto de error a una prop que
no existe produce una alerta que un lector de pantalla
anuncia como vacía — silencio donde debería estar el fallo.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Error a nivel de página (fallo de consulta) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (fallo en segundo plano) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Usa toasts para **eventos en segundo plano** (falló el autoguardado, el webhook
dio error); tarjetas a nivel de página para contenido principal; alertas en línea
para envíos de formularios.

## Límites de error (error boundaries) {#error-boundaries}

Para errores síncronos de renderizado (poco frecuentes con una obtención de datos adecuada):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

El límite captura únicamente errores **en tiempo de renderizado** — los fallos asíncronos
siguen el flujo estándar de `error` de `useQuery`.

## Manejo global de errores {#global-error-handling}

`NetronClient` y `HttpClient` no exponen un escuchador `.on('error', ...)`
(y `WebSocketClient` / `NetronReactClient` emiten `'error'` solo para errores de conexión
de socket sin contexto RPC). Para observar fallos RPC globalmente en
todas las llamadas, registra un manejador `MiddlewareStage.ERROR` (o
`createAuthErrorMiddleware` para manejar 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Úsalo con moderación — la mayoría de los errores deben manejarse en el punto de llamada,
donde el contexto es más rico.

## Envío de reportes a Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Filtra el ruido — no reportes `NOT_FOUND` ni `UNAUTHORIZED`,
no son errores de programación.

## Antipatrones {#anti-patterns}

- **Capturar `Error` de forma genérica sin inspeccionar el estado/código.** Usa `errorStatus(e)` (o comprueba `e instanceof TitanError` en transportes binarios/entre pares y `(e as HttpRefusalError).status` en `HttpClient`) para enrutar con precisión los códigos 401/403/404/422/503.
- **Mapear cada error a "Algo salió mal".** Los usuarios no obtienen
  información accionable; comprueba `code` y enruta en consecuencia.
- **Reintentar en `4xx`.** No servirá de nada; agota toda la
  paciencia del usuario.
- **Registrar en el cliente todos los detalles de `TitanError`.** Los detalles del
  servidor pueden ser sensibles; registra `code` + `message`.
- **Lanzar clases de error personalizadas sin registrarlas.**
  El formato de red solo conserva las clases que el receptor conoce;
  para errores específicos de la aplicación, extiende `TitanError` y asegúrate de que ambos
  lados importen la misma definición.
- **Sin UI de error para `useQuery`.** Los usuarios ven un indicador de carga infinito
  cuando falla el backend; maneja siempre `isError`.

## Mejores prácticas {#best-practices}

- **Haz `switch` sobre `code`, no sobre `message`.** Los mensajes son
  legibles por humanos; los códigos son estables.
- **Muestra los errores a nivel de campo junto a los campos**; los errores a nivel de
  formulario encima del formulario; los errores transitorios o en segundo plano en toasts.
- **Conecta `sentryMiddleware` una sola vez** para el reporte global; deja que
  los puntos de llamada manejen la UI.
- **Combina el reintento con el circuit breaker.** Configura el
  `RetryManager` con `circuitBreaker` para que los reintentos no amplifiquen
  la carga de fallos en un backend degradado.
- **Marca las llamadas idempotentes con `idempotent: true`.** El reintento
  fluido predeterminado solo reintenta fallos ambiguos (`429`, `5xx`, `408`,
  reinicio, tiempo de espera agotado) para llamadas idempotentes — las mutaciones siguen siendo seguras.
- **Respeta `Retry-After`** en `TOO_MANY_REQUESTS` — el `RetryManager`
  fluido lo lee automáticamente; hazlo manualmente si
  escribes tu propio bucle de reintentos.

## Véase también {#see-also}

- [Catálogo de Titan / Errors](../../titan/modules/errors-catalog.mdx) — referencia completa de errores del lado del servidor
- [Cliente de navegador / Interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — reintentos fluidos y circuit breaking
- [Middleware / No es middleware](./middleware.md#not-middleware) — por qué el reintento, la caché y el circuit breaking no son middleware
- [Auth / Manejo de 401](./auth.md#auto-refresh-flow)
