---
sidebar_position: 8
id: "es/auth/token-issuance"
slug: "/es/docs/auth/token-issuance"
title: "Emisión de tokens y transportes"
description: "Elija cómo llega un token firmado a un cliente Netron y cómo lo verifica el servidor en solicitudes posteriores."
locale: "es"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Emisión de tokens y transportes {#token-issuance-transports}

El destino de los tokens tras un inicio de sesión exitoso es una decisión de
**transporte**, no de servicio. El mismo manejador `signin` funciona tanto si
los tokens viajan en el cuerpo de la respuesta para que el cliente los
almacene, como si lo hacen en cookies `HttpOnly` que el cliente nunca ve.

El código de servicio indica *qué* emitir; el `ITokenTransport` configurado
decide *cómo* llega al cliente.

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

Para configuraciones de aplicaciones que utilizan `@omnitron-dev/titan-auth`, el
paquete también exporta `createOmniCookieTransport` y
`createOmniCompositeCookieBearer`; cada uno devuelve
`{ transport, csrf, accessCookieName }` (fallando rápido si se configura
`secure: false` en producción y aplicando automáticamente el prefijo
`__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — en el modo de
producción HTTPS solo de host). Utilice `issueCookie` y `clearCookie` para
cookies auxiliares que no contengan tokens, y `readRequestOrigin` para
inspeccionar el origen de la solicitud entrante dentro de los manejadores.

## Emisión {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Devuelva los tokens en el cuerpo tal como se escribió arriba, incluso en modo
cookie. **El modo cookie los elimina del cuerpo antes de la serialización**; el
modo bearer deja el cuerpo intacto. Escribir el manejador una sola vez para
ambos modos es la clave: un manejador que los omita no podrá cambiarse a
bearer, y uno que omita `issueTokens` no podrá cambiarse a cookies.

`issueTokens` es idempotente: prevalece la última llamada dentro de una
solicitud.

## Limpieza {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

El modo cookie emite `Max-Age=0` para cada cookie registrada. El modo bearer no
realiza ninguna operación: el cliente limpia su propio almacenamiento.

## Lectura de una cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lee del **encabezado `Cookie` de la solicitud actual**
y devuelve `null` cuando el encabezado, o esa cookie, está ausente. Es la única
forma compatible de que el código de servicio vea un valor que el cliente nunca
incluyó en el cuerpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Ese orden de respaldo es deliberado. Un valor explícito en el cuerpo prevalece
para que el mismo manejador atienda a un cliente bearer; la cookie responde en
el caso de un cliente en modo cookie cuyo cuerpo no transporta nada.

## Cómo se obtiene el contexto {#how-the-context-is-found}

Ambos auxiliares utilizan `AsyncLocalStorage` para acceder a los metadatos de
la solicitud actual, por lo que un método `@Public` **no** tiene que aceptar un
argumento de contexto del framework. El transporte HTTP abre ese marco alrededor
de cada invocación del manejador.

Fuera de dicho marco —una prueba unitaria que llama al auxiliar directamente, o
un middleware que mantiene su propio contexto— pase el contexto explícitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Llamar a cualquiera de los dos sin un marco ambiental ni un contexto explícito
**lanza una excepción**, indicando las dos salidas posibles. No se limita a no
hacer nada en silencio, lo que en un cierre de sesión significaría una sesión
que el usuario cree cerrada.

## Los transportes {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` de forma predeterminada.

| Transporte  | `usesCookies` | `extract` lee              | `issue` escribe                      |
| ----------- | ------------- | -------------------------- | ------------------------------------ |
| `bearer`    | `false`       | encabezado `Authorization` | nada — el cuerpo transporta los tokens |
| `cookie`    | `true`        | el encabezado `Cookie`     | `Set-Cookie`, y elimina los tokens del cuerpo |
| `composite` | `true` (cuando algún miembro usa cookies) | cookie o bearer por solicitud | selecciona **un** canal por solicitud mediante `isBrowserRequest(req)`: las solicitudes de navegador (`Origin` o `Sec-Fetch-Site` presentes, o `req === undefined`) reciben solo `Set-Cookie` de cookie con los tokens eliminados del cuerpo; los clientes que no son navegador (CLI, móvil, servidor a servidor) reciben solo el cuerpo bearer sin cookies |

`usesCookies` no es decorativo: **dos middlewares dependen de él** —
`createCsrfMiddleware` (comprobación de doble envío CSRF) y
`createOriginMiddleware` (comprobación de lista de orígenes permitidos). Ambos
se omiten cuando es falso, bajo el razonamiento de que un cliente bearer no
adjunta nada automáticamente y, por lo tanto, una página hostil no puede hacerlo
actuar. Por consiguiente, un transporte que transporte cookies sin declararlo
desactivaría ambas protecciones en silencio.

`CompositeTokenTransport` está pensado para atender a **navegadores mediante
cookies y a clientes que no son navegador (CLI, móvil, servicios) mediante
bearer en el mismo endpoint**, no para migrar una página bearer existente en
navegador (las solicitudes de navegador siempre toman la rama de cookies y se
eliminan los tokens del cuerpo de la respuesta). Informa `usesCookies: true`
siempre que algún miembro utilice cookies, de modo que las protecciones CSRF y
de origen permanezcan activas.

## CSRF consta de dos piezas, y ambas son opcionales {#csrf-is-two-pieces-and-both-are-optional}

El modo cookie no activa la protección CSRF por sí solo. Hay que configurar
dos elementos, y cada uno está ausente de forma predeterminada:

1. un gestor `csrf` en `CookieTokenTransport`, que hace que `issue()` emita una
   cookie CSRF (legible por el JS del cliente, a diferencia de las cookies de
   autenticación) en cada inicio de sesión y renovación, y la elimine al cerrar
   sesión;
2. `createCsrfMiddleware(...)` instalado en el servidor, que aplica la
   validación de doble envío en los RPC protegidos.

| `csrf` del transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | una cookie CSRF que nadie comprueba |
| ausente | instalado | **todas las solicitudes autenticadas por cookie son rechazadas** — nunca se emite una cookie para enviar, por lo que la verificación siempre falla |
| ausente | ausente | **sin protección CSRF**, y nada lo advierte |

La tercera fila falla de forma ruidosa e inmediata, lo cual es el caso
favorable. La cuarta es la que hay que vigilar: un despliegue en modo cookie
sin ninguna de las dos piezas funciona perfectamente hasta que alguien apunta
una página hostil hacia él.

Las propias decisiones del middleware son de fallo seguro, con dos detalles de
configuración que debe conectar explícitamente:

1. **Haga coincidir `accessCookieName` en producción (tanto para el middleware CSRF como para el de Origin):**
   tanto `createCsrfMiddleware` como `createOriginMiddleware` establecen
   `accessCookieName` en `'omni_access'` de forma predeterminada, mientras que
   `createOmniCookieTransport()` y `createOmniCompositeCookieBearer()` añaden
   el prefijo `'__Host-omni_access'` a la cookie en el modo de producción HTTPS
   solo de host. Si `accessCookieName` no coincide con la cookie que su
   transporte establece realmente, ambos middlewares tratan cada solicitud como
   si no tuviera cookies — **omitiendo silenciosamente tanto la validación CSRF
   como la de Origin**. Desestructure siempre
   `{ transport, csrf, accessCookieName }` de la fábrica y reenvíe el mismo
   `accessCookieName` a ambos middlewares:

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

   `createOriginMiddleware` acepta `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (valor predeterminado `'omni_access'`), y
   `alwaysEnforce?: boolean`; falla de forma cerrada cuando falta `Origin` en
   solicitudes de navegador autenticadas por cookie.
2. **Declare `exempt` explícitamente:** `exempt` toma `[]` de forma
   predeterminada (ningún método está exento por defecto). Enumere
   explícitamente los métodos no autenticados que emiten cookies (como inicio
   de sesión, renovación y cierre de sesión) si deben aceptar solicitudes antes
   de que exista una cookie CSRF.

Con el valor predeterminado `alwaysEnforce: false`, una solicitud cuyo objeto
`Request` falte recibe un conjunto de encabezados vacío (y, por lo tanto, ninguna
cookie de acceso coincidente), por lo que toma la ruta de omisión sin cookies
junto con los llamadores bearer y anónimos; establezca `alwaysEnforce: true`
para que un `Request` ausente falle de forma cerrada con `FORBIDDEN` y registre
`auth.csrf_violation` (con el origen y sin bytes de token). Cuando hay una
cookie de acceso presente (o `alwaysEnforce: true`), el fallo de verificación
lanza `FORBIDDEN` y omite únicamente los transportes bearer y los métodos
explícitamente incluidos en `exempt`.

## Qué asume cada modo del cliente {#what-each-mode-assumes-of-the-client}

El modo cookie significa que el navegador guarda credenciales que JavaScript no
puede leer: no hay ningún token en `localStorage` que robar, ni ningún token
que la aplicación deba adjuntar manualmente. A cambio, la solicitud necesita
protección CSRF, porque ahora el navegador adjunta las credenciales por su
cuenta.

El modo bearer representa el compromiso inverso: el cliente es responsable del
almacenamiento y del envío del encabezado, y no se requiere comprobación CSRF
porque nada se adjunta automáticamente.
