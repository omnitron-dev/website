---
sidebar_position: 8
id: "es/auth/token-issuance"
slug: "/es/docs/auth/token-issuance"
title: "Emisión y transportes de tokens"
description: "Elija cómo llega un token firmado a un cliente de Netron y cómo lo verifica el servidor en las solicitudes posteriores."
locale: "es"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Emisión y transportes de tokens {#token-issuance-transports}

A dónde van los tokens después de un inicio de sesión exitoso es una decisión de
**transporte**, no de servicio. El mismo manejador `signin` funciona tanto si
los tokens viajan en el cuerpo de la respuesta para que el cliente los almacene,
como si viajan en cookies `HttpOnly` que el cliente nunca ve.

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
`createOmniCompositeCookieBearer` (que fallan inmediatamente si se configura
`secure: false` en producción y aplican automáticamente el prefijo `__Host-` —
`__Host-omni_access` / `__Host-omni_refresh` — en modo de producción HTTPS
solo de host). Utilice `issueCookie` y `clearCookie` para cookies auxiliares
que no sean de token, y `readRequestOrigin` para inspeccionar el origen de la
solicitud entrante dentro de los manejadores.

## Emisión {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Devuelva los tokens en el cuerpo tal como está escrito arriba, incluso en modo
cookie. **El modo cookie los elimina del cuerpo antes de la serialización**; el
modo bearer deja el cuerpo intacto. Escribir el manejador una sola vez, para
ambos, es el objetivo: un manejador que los omite no puede cambiarse a bearer, y
uno que omite `issueTokens` no puede cambiarse a cookies.

`issueTokens` es idempotente: gana la última llamada en una solicitud.

## Limpieza {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

El modo cookie emite `Max-Age=0` para cada cookie registrada. El modo bearer es
una operación nula: el cliente limpia su propio almacenamiento.

## Lectura de una cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lee del **encabezado `Cookie` de la solicitud actual**
y devuelve `null` cuando el encabezado, o esa cookie, está ausente. Es la única
forma admitida para que el código de servicio vea un valor que el cliente nunca
colocó en el cuerpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Ese orden de respaldo es deliberado. Un valor explícito en el cuerpo prevalece
para que el mismo manejador sirva a un cliente bearer; la cookie responde para
un cliente en modo cookie cuyo cuerpo no transporta nada.

## Cómo se encuentra el contexto {#how-the-context-is-found}

Ambos ayudantes utilizan `AsyncLocalStorage` para acceder a los metadatos de la
solicitud actual, por lo que un método `@Public` **no** tiene que aceptar un
argumento de contexto del framework. El transporte HTTP abre ese marco alrededor
de cada invocación de manejador.

Fuera de un marco así —una prueba unitaria que llama al ayudante directamente, o
un middleware que mantiene su propio contexto— pase el contexto explícitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Llamar a cualquiera de los dos sin un marco ambiental y sin un contexto
explícito **lanza una excepción**, nombrando las dos salidas posibles. No se
queda sin hacer nada silenciosamente, lo que para un cierre de sesión
significaría una sesión que el usuario cree cerrada.

## Los transportes {#the-transports}

`Netron.tokenTransport` utiliza `BearerTokenTransport` de forma predeterminada.

| Transporte  | `usesCookies` | `extract` lee               | `issue` escribe                      |
| ----------- | ------------- | --------------------------- | ------------------------------------ |
| `bearer`    | `false`       | encabezado `Authorization`  | nada — el cuerpo transporta los tokens |
| `cookie`    | `true`        | el encabezado `Cookie`      | `Set-Cookie`, y elimina los tokens del cuerpo |
| `composite` | `true` (cuando algún miembro usa cookies) | cookie o bearer por solicitud | selecciona **un** canal por solicitud mediante `isBrowserRequest(req)`: las solicitudes de navegador (`Origin` o `Sec-Fetch-Site` presentes, o `req === undefined`) reciben solo `Set-Cookie` de cookie con el cuerpo despojado de tokens; los clientes que no son navegadores (CLI, móvil, servidor a servidor) reciben solo el cuerpo bearer sin cookies |

`usesCookies` no es decorativo: **dos middlewares dependen de él** —
`createCsrfMiddleware` (verificación de doble envío CSRF) y
`createOriginMiddleware` (verificación de lista de orígenes permitidos). Ambos
se omiten cuando es falso, bajo el razonamiento de que un cliente bearer no
adjunta nada automáticamente y, por lo tanto, no puede ser inducido a actuar
por una página hostil. Un transporte que lleva cookies sin declararlo
desactivaría ambas protecciones en silencio.

`CompositeTokenTransport` sirve para atender a **navegadores mediante cookies y
a clientes que no son navegadores (CLI, móvil, servicios) mediante bearer en el
mismo endpoint**, no para migrar una página bearer de navegador existente (las
solicitudes de navegador siempre toman la rama de cookies y se les eliminan los
tokens del cuerpo de la respuesta). Informa `usesCookies: true` siempre que algún
miembro use cookies para que las protecciones CSRF y de origen permanezcan
activas.

## CSRF consta de dos partes, y ambas son opcionales {#csrf-is-two-pieces-and-both-are-optional}

El modo cookie no activa la protección CSRF por sí solo. Se deben configurar dos
elementos, y cada uno está ausente de forma predeterminada:

1. un gestor `csrf` en `CookieTokenTransport`, que hace que `issue()` emita una
   cookie CSRF (legible por el JS del cliente, a diferencia de las cookies de
   autenticación) en cada inicio de sesión y actualización, y la limpie al
   cerrar sesión;
2. `createCsrfMiddleware(...)` instalado en el servidor, que aplica el doble
   envío en las RPC protegidas.

| `csrf` del transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | una cookie CSRF que nadie verifica |
| ausente | instalado | **todas las solicitudes autenticadas por cookie son rechazadas** — nunca se emite una cookie para enviar, por lo que la verificación siempre falla |
| ausente | ausente | **sin protección CSRF**, y nada lo indica |

La tercera fila falla de forma ruidosa e inmediata, lo cual es el caso bueno.
La cuarta es la que hay que vigilar: un despliegue en modo cookie sin ninguno de
los dos elementos funciona perfectamente hasta que alguien dirige una página
hostil hacia él.

Las decisiones propias del middleware fallan de forma cerrada (*fail-closed*),
con dos detalles de configuración que debe conectar explícitamente:

1. **Coincidir con `accessCookieName` en producción:** `createCsrfMiddleware`
   usa `'omni_access'` como valor predeterminado para `accessCookieName`,
   mientras que `createOmniCookieTransport()` antepone el prefijo a la cookie
   como `'__Host-omni_access'` en modo de producción HTTPS solo de host. Si
   `accessCookieName` no coincide con la cookie que su transporte realmente
   establece, `hasAccessCookie` se evalúa como `false` y el middleware trata
   cada solicitud como carente de cookie — **omitiendo silenciosamente CSRF en
   cada solicitud**. Pase siempre el nombre exacto de la cookie de acceso del
   transporte a `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Declarar `exempt` explícitamente:** `exempt` toma `[]` por defecto
   (ningún método está exento de forma predeterminada). Enumere explícitamente
   los métodos no autenticados que emiten cookies (como inicio de sesión,
   actualización y cierre de sesión) si deben aceptar solicitudes antes de que
   exista una cookie CSRF.

Una solicitud cuyo objeto `Request` falte recibe un conjunto de encabezados
vacío en lugar de una omisión; un fallo de verificación lanza `FORBIDDEN` y
registra `auth.csrf_violation` con el origen y sin bytes de token. Solo omite
transportes bearer, métodos explícitamente en `exempt` y solicitudes que llegan
sin una cookie de acceso coincidente (llamadores bearer o anónimos).

## Qué asume cada modo del cliente {#what-each-mode-assumes-of-the-client}

El modo cookie significa que el navegador guarda credenciales que JavaScript no
puede leer: no hay ningún token en `localStorage` que robar, ni ningún token que
la aplicación deba adjuntar manualmente. A cambio, la solicitud necesita
protección CSRF, porque ahora el navegador adjunta las credenciales por su
cuenta.

El modo bearer es el intercambio inverso: el cliente es responsable del
almacenamiento y de enviar el encabezado, y no se requiere ninguna verificación
CSRF porque nada se adjunta automáticamente.
