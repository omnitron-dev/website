---
sidebar_position: 9
id: "es/frontend/netron/errors"
slug: "/es/docs/frontend/netron/errors"
title: "Manejo de errores"
description: "Errores tipados a través de la red, clasificación de reintentos y patrones de recuperación."
locale: "es"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# Manejo de errores {#error-handling}

Los fallos remotos utilizan `TitanError` y un `code` numérico estable. El RPC binario puede
restaurar un constructor registrado; los clientes HTTP no garantizan la subclase
original del servidor. Ramifica según `code`, no según el nombre del constructor ni el mensaje.

## TitanError {#titanerror}

`TitanError` y `ErrorCode` provienen de la subruta `/errors`, no
de la raíz del paquete. La raíz exporta los errores a nivel de transporte
(`NetronError`, `ConnectionError`, `TimeoutError`, …) —los que
lanza el propio cliente—, mientras que `/errors` incluye lo que
envió el servidor, incluidos `ErrorCode`, la fábrica `Errors` y
`toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

La enumeración `ErrorCode` completa refleja los códigos de estado HTTP; consulta
[Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa.

## Contrato de errores HTTP {#http-error-contract}

Los clientes HTTP de Node y del navegador comparten el decodificador en `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Las rutas de pares,
de conexión y de sugerencias por solicitud conservan los códigos numéricos, las cadenas de códigos decimales
y los códigos simbólicos compartidos como `FORBIDDEN`. Los símbolos específicos de la aplicación permanecen
en `details.errorCode`; su categoría numérica proviene del estado HTTP.
`TitanError.responseStatus` registra el estado real del transporte HTTP por separado
del `httpStatus` mapeado (se omite en los sobres RPC de red para que un
código de límite de tasa dentro de una carga útil HTTP 503 no pueda hacerse pasar por un rechazo
429 previo a la ejecución). En las respuestas HTTP `429` y `503`, `decodeHttpError` analiza
`Retry-After` mediante `parseRetryAfterMs` y fusiona la ventana más larga en
`details.retryAfter`; `retryDelayFloorMs(error)` calcula el límite mínimo combinado en
milisegundos (devolviendo `Infinity` en valores malformados o negativos para que quienes reintentan nunca
programen un temporizador inmediato), y `TitanError.getRetryStrategy()` rechaza retrasos
superiores a `2_147_483_647` ms. `HttpClient` también exporta `HttpRefusalError` (desde
`@omnitron-dev/netron-browser` y `/client`), aceptando rechazos HTTP
`429`/`503` no correlacionados de la puerta de enlace (`{ success: false, error }` sin
`id`/`data`/`result`) con `retryAfterMs` opcional, mientras rechaza estrictamente
los sobres RPC mixtos con `InvalidResponseError`.
Los códigos malformados recurren a una categoría de fallo, nunca a `NaN` ni a un estado de éxito.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` y `X-Span-Id` permanecen disponibles en
el error para diagnósticos, incluidos los fallos de autenticación y de límite de tasa.

Un rechazo de permisos sigue siendo 403; una caída de la autoridad sigue siendo 503. Esta distinción
controla tanto el mensaje mostrado a un operador como la decisión que puede tomar un agente.
No repitas una mutación denegada ni interpretes un tiempo de espera agotado como prueba de cancelación.
El plazo límite de la solicitud incluye la lectura del cuerpo, no solo la recepción de sus encabezados;
una solicitud expirada no cancela otra solicitud en la misma conexión.

## Errores a nivel de transporte {#transport-level-errors}

Errores que no provienen del sistema `TitanError` del servidor:

| Clase | Cuándo | ¿Recuperable? |
| ----- | ---- | :----------: |
| `NetworkError` | Fallo de DNS, conexión rechazada, navegador sin conexión | ✓ (a menudo) |
| `TimeoutError` | La solicitud superó `timeout` | ⚠ (a veces) |
| `ConnectionError` | Falló la actualización de WS; certificado HTTP no válido | ✗ |
| `TransportError` | Fallo genérico de la capa de transporte | ⚠ |

Estos se exportan desde la raíz del paquete junto con las demás
clases de error de Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **No** existe una clase `CircuitOpenError`. Cuando el circuit breaker de la interfaz HTTP
> fluida está abierto, lanza un `TitanError`
> con `code: ErrorCode.SERVICE_UNAVAILABLE` (mensaje
> `"Circuit breaker is open"`); comprueba el código, no una clase.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Errores en `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Los errores llegan a `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Para mutaciones:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Errores de validación en el servidor {#server-side-validation-errors}

Cuando `@Validate({ input: schema })` del servidor rechaza la entrada, el error
incluye detalles a nivel de campo:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

El error aparece debajo del `<Field>` correspondiente exactamente igual que
los errores del lado del cliente, sin una ruta de interfaz especial.

## Clasificación de reintentos {#retry-classification}

Los reintentos de la interfaz HTTP fluida (`RetryOptions`, mediante
`.retry({ ... })`) incluyen un `shouldRetry` predeterminado que clasifica
los fallos según si es demostrable que la solicitud nunca llegó al
servidor frente a un fallo *ambiguo* en el que pudo haberse
procesado. Los fallos ambiguos se reintentan **solo cuando marcas
la llamada con `idempotent: true`**, de modo que una mutación nunca se
vuelva a ejecutar de forma silenciosa:

| Fallo | ¿Se reintenta por defecto? | Por qué |
| ------- | :-----------------: | --- |
| Conexión rechazada / DNS / inalcanzable | ✓ | Es demostrable que la solicitud nunca llegó al servidor |
| `429 TOO_MANY_REQUESTS` | solo si `idempotent` | Un manejador o hook posterior a la invocación puede devolver `429` tras confirmar una escritura; respeta `Retry-After` (`retryDelayFloorMs`) |
| Restablecimiento de conexión / tiempo de espera agotado | solo si `idempotent` | Ambiguo — puede haberse procesado |
| `5xx` (servidor) / `408` | solo si `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo si `idempotent` | Ambiguo |
| Otros `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Error determinista del cliente — no cambiará |
| `TypeError` / `ReferenceError` | ✗ | Error de programación |
| `401 UNAUTHORIZED` | especial | Un middleware de error de autenticación actualiza el token y vuelve a invocar una vez (independiente de los reintentos) |

El `responseStatus` del transporte (cuando está presente) tiene prioridad sobre los códigos de error
decodificados al clasificar reintentos, y cualquier retraso de `Retry-After` que supere `maxDelay`
o `2_147_483_647` ms se rechaza de inmediato en lugar de esperar indefinidamente.

Un `shouldRetry` personalizado anula la compuerta por completo — tú tomas la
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
is open"`) sin intentar la solicitud. Después de `cooldownTime`,
se ejecuta una sonda; si tiene éxito, el circuit breaker se cierra. No existe una
clase `CircuitOpenError` — comprueba el código.

## Patrones de interfaz de usuario para errores {#error-ui-patterns}

### Errores de formulario en línea (mutaciones) {#inline-form-errors-mutations}

`FormAlert` recibe el mensaje como **children** — no existe una
prop `error`. Esta distinción importa más de lo que parece: el
componente se renderiza con children vacíos en lugar de desmontarse (de modo que
un espacio condicional no provoca desplazamiento del diseño) y se anuncia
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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Usa toasts para **eventos en segundo plano** (falló el autoguardado, error en un webhook);
tarjetas a nivel de página para contenido principal; y alertas en línea
para envíos de formularios.

## Límites de error {#error-boundaries}

Para errores de renderizado síncronos (poco frecuentes con una obtención de datos adecuada):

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

El límite de error captura únicamente errores en **tiempo de renderizado** — los fallos asíncronos
pasan por el flujo estándar `error` de `useQuery`.

## Manejo global de errores {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Úsalo con moderación — la mayoría de los errores deben manejarse en el lugar de la llamada,
donde el contexto es más rico.

## Reporte a Sentry {#reporting-to-sentry}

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

- **Capturar `Error` de forma genérica.** Se pierde la identidad tipada;
  comprueba siempre `instanceof TitanError`.
- **Mapear cada error a «Algo salió mal».** Los usuarios no obtienen
  información procesable; comprueba `code` y actúa en consecuencia.
- **Reintentar en `4xx`.** No ayudará y agotará la paciencia
  del usuario.
- **Registrar todos los detalles de `TitanError` en el cliente.** Los detalles
  del servidor pueden ser confidenciales; registra `code` + `message`.
- **Lanzar clases de error personalizadas sin registrarlas.**
  El formato de red solo conserva las clases que el receptor conoce;
  para errores específicos de la aplicación, extiende `TitanError` y asegúrate de que ambos
  lados importen la misma definición.
- **No mostrar interfaz de error para `useQuery`.** Los usuarios ven un indicador de carga infinito
  cuando falla el backend; maneja siempre `isError`.

## Buenas prácticas {#best-practices}

- **Bifurca según `code`, no según `message`.** Los mensajes están
  pensados para lectura humana; los códigos son estables.
- **Muestra los errores de campo junto a los campos**; los errores de formulario
  encima del formulario; y los errores transitorios o en segundo plano en toasts.
- **Conecta `sentryMiddleware` una sola vez** para el reporte global; deja
  que cada lugar de llamada gestione la interfaz de usuario.
- **Combina los reintentos con un circuit breaker.** Configura
  `RetryManager` con `circuitBreaker` para que los reintentos no amplifiquen
  la carga de fallos sobre un backend degradado.
- **Marca las llamadas idempotentes con `idempotent: true`.** El reintento fluido
  predeterminado solo reintenta fallos ambiguos (`429`, `5xx`, `408`,
  restablecimiento, tiempo de espera agotado) en llamadas idempotentes — las mutaciones permanecen seguras.
- **Respeta `Retry-After`** en `TOO_MANY_REQUESTS` — el `RetryManager`
  fluido lo lee automáticamente; hazlo manualmente si
  escribes tu propio bucle de reintentos.

## Véase también {#see-also}

- [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx) — referencia completa de errores del lado del servidor
- [Cliente de navegador / Interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — reintentos fluidos y circuit breaker
- [Middleware / No es middleware](./middleware.md#not-middleware) — por qué los reintentos, la caché y el circuit breaker no son middleware
- [Autenticación / Manejo de 401](./auth.md#auto-refresh-flow)
