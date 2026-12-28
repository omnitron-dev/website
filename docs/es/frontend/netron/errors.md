---
sidebar_position: 9
id: "es/frontend/netron/errors"
slug: "/es/docs/frontend/netron/errors"
title: "Manejo de errores"
description: "Errores tipados en la comunicación por red, clasificación de reintentos y patrones de recuperación."
locale: "es"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Manejo de errores {#error-handling}

Los fallos remotos utilizan `TitanError` y un `code` numérico estable. El RPC binario puede
restaurar un constructor registrado; los clientes HTTP no garantizan la subclase
original del lado del servidor. Bifurca según `code`, no según el nombre de un constructor ni el mensaje.

## TitanError {#titanerror}

`TitanError` y `ErrorCode` provienen de la subruta `/errors`, no
de la raíz del paquete. La raíz exporta los errores de nivel de transporte
(`NetronError`, `ConnectionError`, `TimeoutError`, …) —los que lanza
el propio cliente—, mientras que `/errors` transporta lo que envió
el servidor, incluidos `ErrorCode`, la fábrica `Errors` y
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

El enum completo `ErrorCode` refleja los códigos de estado HTTP — consulta
[Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa.

## Contrato de errores HTTP {#http-error-contract}

Los clientes HTTP de Node y del navegador comparten el decodificador en `netron-protocol`. Las rutas
de par, conexión e indicios por solicitud conservan códigos numéricos, cadenas de códigos decimales
y códigos simbólicos compartidos como `FORBIDDEN`. Los símbolos específicos de la aplicación permanecen
en `details.errorCode`; su categoría numérica proviene del estado HTTP.
Los códigos malformados recurren a una categoría de fallo, nunca a `NaN` ni a un estado de éxito.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` y `X-Span-Id` siguen disponibles en
el error para diagnóstico, incluidos los fallos de autenticación y de límite de tasa.

Una denegación de permisos sigue siendo 403; una interrupción de la autoridad sigue siendo 503. Esta distinción
controla tanto el mensaje que se muestra a un operador como la decisión que puede tomar un agente.
No repitas una mutación denegada ni interpretes un tiempo de espera agotado como prueba de cancelación.
El plazo de la solicitud incluye la lectura del cuerpo, no solo la recepción de sus encabezados;
una solicitud expirada no cancela otra solicitud en la misma conexión.

## Errores de nivel de transporte {#transport-level-errors}

Errores que no provienen del sistema `TitanError` del servidor:

| Clase | Cuándo | ¿Recuperable? |
| ----- | ------ | :-----------: |
| `NetworkError` | Fallo de DNS, conexión rechazada, navegador sin conexión | ✓ (a menudo) |
| `TimeoutError` | La solicitud superó `timeout` | ⚠ (a veces) |
| `ConnectionError` | Falló la actualización de WS; certificado HTTP inválido | ✗ |
| `TransportError` | Fallo genérico de la capa de transporte | ⚠ |

Estos se exportan desde la raíz del paquete junto con las demás
clases de error de Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **No** existe ninguna clase `CircuitOpenError`. Cuando el circuit breaker de la interfaz HTTP
> fluida está abierto, lanza un `TitanError`
> con `code: ErrorCode.SERVICE_UNAVAILABLE` (mensaje
> `"Circuit breaker is open"`) — comprueba el código, no una clase.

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

Los errores llegan en `error`:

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

## Errores de validación del lado del servidor {#server-side-validation-errors}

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

Asigna estos detalles a los campos del formulario:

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
los errores del lado del cliente — sin una ruta de UI especial.

## Clasificación de reintentos {#retry-classification}

El reintento de la interfaz HTTP fluida (`RetryOptions`, mediante
`.retry({ ... })`) incluye un `shouldRetry` predeterminado que clasifica
los fallos según si la solicitud de forma demostrable nunca llegó al
servidor frente a un fallo *ambiguo* en el que pudo haberse
procesado. Los fallos ambiguos se reintentan **solo cuando marcas
la llamada con `idempotent: true`**, de modo que una mutación nunca
se vuelva a ejecutar silenciosamente:

| Fallo | ¿Se reintenta por defecto? | Por qué |
| ----- | :------------------------: | ------- |
| Conexión rechazada / DNS / inalcanzable | ✓ | La solicitud de forma demostrable nunca llegó al servidor |
| `429 TOO_MANY_REQUESTS` | ✓ | El servidor rechazó sin procesar; respeta `Retry-After` |
| Restablecimiento de conexión / tiempo de espera agotado | solo si `idempotent` | Ambiguo — pudo haberse procesado |
| `5xx` (servidor) / `408` | solo si `idempotent` | Ambiguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | solo si `idempotent` | Ambiguo |
| Otros `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Error determinista del cliente — no cambiará |
| `TypeError` / `ReferenceError` | ✗ | Error de programación |
| `401 UNAUTHORIZED` | especial | Un middleware de error de autenticación actualiza el token y vuelve a invocar una vez (independiente del reintento) |

Un `shouldRetry` personalizado anula la puerta por completo — tú tienes el control
de la decisión (firma `(error, attempt) => boolean | Promise<boolean>`):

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

El circuit breaker **no** es un middleware — vive en un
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

El disyuntor se comprueba **antes de cada intento**: mientras está abierto,
las llamadas fallan rápido — el `RetryManager` lanza un `TitanError` con
`code: ErrorCode.SERVICE_UNAVAILABLE` (mensaje `"Circuit breaker
is open"`) sin intentar la solicitud. Después de `cooldownTime`
se ejecuta una sonda; si tiene éxito, cierra el disyuntor. No existe la clase
`CircuitOpenError` — haz la comprobación por el código.

## Patrones de UI para errores {#error-ui-patterns}

### Errores en línea en formularios (mutaciones) {#inline-form-errors-mutations}

`FormAlert` recibe el mensaje como **children** — no existe ninguna
prop `error`. La distinción importa más de lo que parece: el
componente se renderiza con children vacíos en lugar de desmontarse (de modo
que un espacio condicional no provoca desplazamiento de diseño), y se anuncia
a sí mismo con `role="alert"`, `aria-live="assertive"` y
`aria-atomic="true"`. Pasar el objeto de error a una prop que no
existe produce por lo tanto una alerta que un lector de pantalla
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

Toasts para **eventos en segundo plano** (falló el autoguardado, error de
webhook); tarjetas a nivel de página para el contenido principal; alertas en línea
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

El límite captura únicamente errores en **tiempo de renderizado** — los fallos asíncronos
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

- **Capturar `Error` de forma genérica.** Pierde la identidad tipada;
  comprueba siempre `instanceof TitanError`.
- **Mapear todos los errores a "Algo salió mal".** Los usuarios no reciben
  información accionable; comprueba `code` y enruta en consecuencia.
- **Reintentar en `4xx`.** No ayudará; agota la paciencia del
  usuario.
- **Registrar los detalles completos de `TitanError` en el lado del cliente.** Los detalles
  del servidor pueden ser sensibles; registra `code` + `message`.
- **Lanzar clases de error personalizadas sin registrarlas.**
  El formato de transmisión solo conserva las clases que el receptor conoce;
  para errores específicos de la aplicación, extiende `TitanError` y asegúrate de que ambos
  lados importen la misma definición.
- **No mostrar UI de error para `useQuery`.** Los usuarios ven un indicador de carga infinito
  ante un fallo del backend; maneja siempre `isError`.

## Buenas prácticas {#best-practices}

- **Bifurca según `code`, no según `message`.** Los mensajes son
  legibles para humanos; los códigos son estables.
- **Muestra los errores a nivel de campo junto a los campos**; los errores a nivel de
  formulario encima del formulario; los errores transitorios o en segundo plano en toasts.
- **Conecta `sentryMiddleware` una sola vez** para el reporte global; deja que
  los lugares de llamada manejen la UI.
- **Combina los reintentos con un circuit breaker.** Configura el
  `RetryManager` con `circuitBreaker` para que los reintentos no amplifiquen
  la carga de fallos sobre un backend afectado.
- **Marca las llamadas idempotentes con `idempotent: true`.** El reintento
  fluido predeterminado solo reintenta fallos ambiguos (5xx / restablecimiento /
  tiempo de espera agotado) para llamadas idempotentes — las mutaciones permanecen seguras.
- **Respeta `Retry-After`** en `TOO_MANY_REQUESTS` — el
  `RetryManager` fluido lo lee automáticamente; hazlo manualmente si
  escribes tu propio bucle de reintentos.

## Véase también {#see-also}

- [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx) — referencia completa de errores del lado del servidor
- [Cliente de navegador / Interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — reintentos fluidos y circuit breaking
- [Middleware / No es middleware](./middleware.md#not-middleware) — por qué el reintento, la caché y el circuit breaking no son middleware
- [Auth / Manejo de 401](./auth.md#auto-refresh-flow)
