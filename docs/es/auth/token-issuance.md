---
sidebar_position: 8
id: "es/auth/token-issuance"
slug: "/es/docs/auth/token-issuance"
title: "Emisión de tokens y transportes"
description: "Elige cómo llega un token firmado a un cliente de Netron y cómo lo verifica el servidor en las solicitudes posteriores."
locale: "es"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Emisión de tokens y transportes {#token-issuance-transports}

A dónde van los tokens tras un inicio de sesión exitoso es una decisión de
**transporte**, no de servicio. El mismo controlador `signin` funciona tanto si
los tokens viajan en el cuerpo de la respuesta para que el cliente los almacene,
como si lo hacen en cookies `HttpOnly` que el cliente nunca ve.

El código del servicio indica *qué* emitir; el `ITokenTransport` configurado
decide *cómo* llega al cliente.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Emisión {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Devuelve los tokens en el cuerpo tal como se escribió arriba, incluso en modo
cookie. **El modo cookie los elimina del cuerpo antes de la serialización**; el
modo bearer deja el cuerpo intacto. Escribir el controlador una sola vez para
ambos modos es precisamente el objetivo: un controlador que los omite no puede
cambiarse a bearer, y uno que omite `issueTokens` no puede cambiarse a cookies.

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

`readRequestCookie(name)` lee desde la **cabecera `Cookie` de la solicitud
actual** y devuelve `null` cuando la cabecera, o esa cookie, está ausente. Es
la única forma admitida para que el código del servicio vea un valor que el
cliente nunca incluyó en el cuerpo:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Ese orden de respaldo es deliberado. Un valor explícito en el cuerpo prevalece
para que el mismo controlador atienda a un cliente bearer; la cookie responde en
el caso de un cliente en modo cookie cuyo cuerpo no transporta nada.

## Cómo se obtiene el contexto {#how-the-context-is-found}

Ambos helpers usan `AsyncLocalStorage` para acceder a los metadatos de la
solicitud actual, de modo que un método `@Public` **no** tiene que aceptar un
argumento de contexto del framework. El transporte HTTP abre ese marco
alrededor de cada invocación del controlador.

Fuera de ese marco —por ejemplo, una prueba unitaria que llama al helper
directamente o un middleware que mantiene su propio contexto— pasa el contexto
explícitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Llamar a cualquiera de los dos sin un marco ambiental y sin un contexto
explícito **lanza un error** indicando las dos soluciones posibles. No falla
silenciosamente sin hacer nada, lo que en un cierre de sesión implicaría una
sesión que el usuario cree cerrada cuando en realidad no lo está.

## Los transportes {#the-transports}

`Netron.tokenTransport` utiliza `BearerTokenTransport` de forma predeterminada.

| Transporte  | `usesCookies`     | `extract` lee               | `issue` escribe                              |
| ----------- | ----------------- | --------------------------- | -------------------------------------------- |
| `bearer`    | `false`           | la cabecera `Authorization` | nada — el cuerpo transporta los tokens       |
| `cookie`    | `true`            | la cabecera `Cookie`        | `Set-Cookie`, y elimina los tokens del cuerpo |
| `composite` | si alguno lo hace | ambas, en orden             | delega                                       |

`usesCookies` no es decorativo: **dos middlewares dependen de él**: la
comprobación CSRF de doble envío (*double-submit*) y la comprobación de origen.
Ambos se omiten cuando es falso, bajo el principio de que un cliente bearer no
adjunta nada automáticamente y, por lo tanto, una página hostil no puede hacerlo
actuar. Un transporte que envíe cookies sin declararlo desactivaría ambas
protecciones en silencio.

`composite` existe para facilitar una migración: aceptar ambos mientras los
clientes migran y luego retirar uno. Informa `usesCookies` como verdadero si
cualquiera de sus miembros lo hace, de modo que la comprobación CSRF permanece
activa durante toda la ventana de transición en lugar de solo para la mitad que
la necesita.

## CSRF consta de dos piezas, y ambas son opcionales {#csrf-is-two-pieces-and-both-are-optional}

El modo cookie no activa la protección CSRF por sí solo. Hay que configurar dos
elementos, y ambos están ausentes de forma predeterminada:

1. un gestor `csrf` en `CookieTokenTransport`, que hace que `issue()` emita una
   cookie CSRF (legible por el JS del cliente, a diferencia de las cookies de
   autenticación) en cada inicio de sesión y renovación, y la limpie al cerrar
   sesión;
2. `createCsrfMiddleware(...)` instalado en el servidor, que exige el doble
   envío (*double-submit*) en los RPC protegidos.

| `csrf` del transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | una cookie CSRF que nadie comprueba |
| ausente | instalado | **todas las solicitudes autenticadas con cookie son rechazadas** — nunca se emite una cookie para enviar, por lo que la verificación siempre falla |
| ausente | ausente | **sin protección CSRF**, y nada lo advierte |

La tercera fila falla de forma evidente e inmediata, lo cual es el caso
favorable. La cuarta es la que requiere atención: un despliegue en modo cookie
sin ninguna de las dos piezas funciona perfectamente hasta que alguien apunta
una página hostil hacia él.

Todas las decisiones del propio middleware siguen un enfoque *fail-closed*
(fallar de forma segura cerrando el acceso). Una solicitud cuyo objeto
`Request` falta recibe un conjunto vacío de cabeceras en lugar de una omisión;
un fallo de verificación lanza `FORBIDDEN` y registra `auth.csrf_violation` con
el origen pero sin bytes del token. Solo se omite donde CSRF no puede aplicarse:
transportes bearer, la lista exenta (inicio de sesión, renovación, cierre de
sesión — las llamadas que aún no tienen cookie) y solicitudes que llegan sin
ninguna cookie de acceso, que son bearer o anónimas.

## Qué asume cada modo sobre el cliente {#what-each-mode-assumes-of-the-client}

El modo cookie implica que el navegador almacena credenciales que JavaScript no
puede leer: no hay ningún token en `localStorage` que robar ni ningún token que
la aplicación deba adjuntar manualmente. A cambio, la solicitud necesita
protección CSRF, porque ahora el navegador adjunta las credenciales por sí
mismo.

El modo bearer es la contrapartida inversa: el cliente es responsable del
almacenamiento y de enviar la cabecera, y no se requiere ninguna comprobación
CSRF porque nada se adjunta automáticamente.
