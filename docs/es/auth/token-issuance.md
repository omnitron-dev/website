---
sidebar_position: 8
id: "es/auth/token-issuance"
slug: "/es/docs/auth/token-issuance"
title: "Emisión de tokens y transportes"
description: "Elige cómo llega un token firmado a un cliente Netron y cómo lo verifica el servidor en las solicitudes posteriores."
locale: "es"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Emisión de tokens y transportes {#token-issuance-transports}

El destino de los tokens tras un inicio de sesión exitoso es una decisión de **transporte**, no de servicio. El mismo manejador `signin` funciona tanto si los tokens viajan en el cuerpo de la respuesta para que el cliente los almacene, como si viajan en cookies `HttpOnly` que el cliente nunca ve.

El código de servicio indica *qué* emitir; el `ITokenTransport` configurado decide *cómo* llega al cliente.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Para configuraciones de aplicaciones que usan `@omnitron-dev/titan-auth`, el paquete también exporta `createOmniCookieTransport` y `createOmniCompositeCookieBearer`, cada uno devolviendo `{ transport, csrf, accessCookieName }` (fallando de inmediato si se configura `secure: false` en producción y aplicando automáticamente el prefijo `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — en modo de producción HTTPS solo para el host). Usa `issueCookie` y `clearCookie` para cookies auxiliares que no sean de tokens, y `readRequestOrigin` para inspeccionar el origen de la solicitud entrante dentro de los manejadores.

## Emisión {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Devuelve los tokens en el cuerpo tal como está escrito arriba, incluso en modo cookie. **El modo cookie los elimina del cuerpo antes de la serialización**; el modo bearer deja el cuerpo intacto. Escribir el manejador una sola vez, para ambos modos, es precisamente el objetivo: un manejador que los omita no puede cambiarse a bearer, y uno que omita `issueTokens` no puede cambiarse a cookies.

`issueTokens` es idempotente: prevalece la última llamada dentro de una solicitud.

## Limpieza {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

El modo cookie emite `Max-Age=0` para cada cookie registrada. El modo bearer no realiza ninguna operación: el cliente limpia su propio almacenamiento.

## Lectura de una cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lee del **encabezado `Cookie` de la solicitud actual** y devuelve `null` cuando el encabezado, o esa cookie, está ausente. Es la única forma soportada para que el código de servicio vea un valor que el cliente nunca incluyó en el cuerpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Ese orden de respaldo es intencionado. Un valor explícito en el cuerpo prevalece para que el mismo manejador sirva a un cliente bearer; la cookie responde por un cliente en modo cookie cuyo cuerpo no transporta nada.

## Cómo se encuentra el contexto {#how-the-context-is-found}

Ambos helpers usan `AsyncLocalStorage` para acceder a los metadatos de la solicitud actual, por lo que un método `@Public` **no** tiene que aceptar un argumento de contexto del framework. El transporte HTTP abre ese marco alrededor de cada invocación del manejador.

Fuera de dicho marco —una prueba unitaria que llama al helper directamente, o un middleware que mantiene su propio contexto— pasa el contexto de forma explícita:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Llamar a cualquiera de los dos sin un marco ambiental ni un contexto explícito **lanza una excepción**, indicando las dos posibles soluciones. No permanece en silencio sin hacer nada, lo que en un cierre de sesión significaría una sesión que el usuario cree cerrada.

## Los transportes {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` de forma predeterminada.

| Transporte  | `usesCookies` | `extract` lee           | `issue` escribe                      |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | encabezado `Authorization` | nada — el cuerpo transporta los tokens |
| `cookie`    | `true`        | el encabezado `Cookie`  | `Set-Cookie`, y elimina el cuerpo    |
| `composite` | `true` (cuando algún miembro usa cookies) | cookie o bearer por solicitud | selecciona **un** canal por solicitud mediante `isBrowserRequest(req)`: las solicitudes de navegador (`Origin` o `Sec-Fetch-Site` presentes, o `req === undefined`) reciben solo `Set-Cookie` de cookie con el cuerpo eliminado; los clientes que no son navegadores (CLI, móvil, servidor a servidor) reciben solo cuerpo bearer sin cookies |

`usesCookies` no es decorativo: **dos middlewares dependen de él** — `createCsrfMiddleware` (comprobación de doble envío CSRF) y `createOriginMiddleware` (comprobación de lista de orígenes permitidos). Ambos se omiten cuando es falso, bajo el criterio de que un cliente bearer no adjunta nada automáticamente y, por lo tanto, una página hostil no puede hacerlo actuar. Un transporte que transporte cookies sin declararlo desactivaría silenciosamente ambas protecciones.

`CompositeTokenTransport` está pensado para atender a **navegadores mediante cookies y a clientes que no son navegadores (CLI, móvil, servicios) mediante bearer en el mismo endpoint** — no para migrar una página de navegador bearer existente (las solicitudes de navegador siempre toman la rama de cookies y se les eliminan los tokens del cuerpo de la respuesta). Informa `usesCookies: true` siempre que algún miembro use cookies para que las protecciones CSRF y de origen permanezcan activas.

## CSRF consta de dos piezas, y ambas son opcionales {#csrf-is-two-pieces-and-both-are-optional}

El modo cookie no activa la protección CSRF por sí solo. Deben configurarse dos elementos, y ambos están ausentes de forma predeterminada:

1. un gestor `csrf` en `CookieTokenTransport`, que hace que `issue()` emita una cookie CSRF (legible por el JS del cliente, a diferencia de las cookies de autenticación) en cada inicio de sesión y actualización, y la limpie al cerrar sesión;
2. `createCsrfMiddleware(...)` instalado en el servidor, que exige el doble envío en las RPC protegidas.

| `csrf` del transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | una cookie CSRF que nadie verifica |
| ausente | instalado | **toda solicitud autenticada por cookie es rechazada** — nunca se emite una cookie para enviar, por lo que la verificación siempre falla |
| ausente | ausente | **sin protección CSRF**, y nada lo advierte |

La tercera fila falla de inmediato y de forma explícita, lo cual es el caso favorable. La cuarta es la que hay que vigilar: un despliegue en modo cookie sin ninguna de las dos piezas funciona perfectamente hasta que alguien apunta una página hostil hacia él.

Las decisiones propias del middleware son de fallo cerrado (fail-closed), con dos detalles de configuración que debes conectar explícitamente:

1. **Haz coincidir `accessCookieName` en producción (tanto para el middleware CSRF como para el de Origin):**
   tanto `createCsrfMiddleware` como `createOriginMiddleware` usan `'omni_access'` como valor predeterminado de `accessCookieName`, mientras que `createOmniCookieTransport()` y `createOmniCompositeCookieBearer()` anteponen el prefijo `'__Host-omni_access'` en el modo de producción HTTPS solo para el host. Si `accessCookieName` no coincide con la cookie que realmente establece tu transporte, ambos middlewares tratan cada solicitud como si no tuviera cookies — **omitiendo silenciosamente tanto la aplicación de CSRF como la de Origin**. Desestructura siempre `{ transport, csrf, accessCookieName }` de la fábrica y pasa el mismo `accessCookieName` a ambos middlewares:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` acepta `OriginMiddlewareOptions`: `allowedOrigins: true | string[]`, `exempt?: string[]`, `accessCookieName?: string` (predeterminado `'omni_access'`) y `alwaysEnforce?: boolean`; falla en modo cerrado cuando falta `Origin` en solicitudes de navegador autenticadas por cookie.
2. **Declara `exempt` explícitamente:** `exempt` tiene como valor predeterminado `[]` (ningún método está exento de forma predeterminada). Enumera explícitamente los métodos no autenticados que emiten cookies (como inicio de sesión, actualización y cierre de sesión) si deben aceptar solicitudes antes de que exista una cookie CSRF.

Una solicitud cuyo objeto `Request` falte recibe un conjunto de encabezados vacío en lugar de una omisión; un fallo de verificación lanza `FORBIDDEN` y registra `auth.csrf_violation` con el origen y sin bytes de token. Solo omite transportes bearer, métodos explícitamente marcados en `exempt` y solicitudes que llegan sin una cookie de acceso coincidente (llamadores bearer o anónimos).

## Qué asume cada modo del cliente {#what-each-mode-assumes-of-the-client}

El modo cookie significa que el navegador conserva credenciales que JavaScript no puede leer: sin tokens en `localStorage` que robar y sin tokens que la aplicación deba adjuntar manualmente. A cambio, la solicitud necesita protección CSRF, porque ahora el navegador adjunta las credenciales por sí mismo.

El modo bearer es el compromiso inverso: el cliente es responsable del almacenamiento y de enviar el encabezado, y no se requiere comprobación CSRF porque nada se adjunta automáticamente.
