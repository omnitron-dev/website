---
sidebar_position: 8
id: "es/titan/recipes/oauth-callback"
slug: "/es/docs/titan/recipes/oauth-callback"
title: "Callback de OAuth"
description: "Límites de estado de OAuth y de sesión gestionados por la aplicación en torno a las primitivas de autenticación de Titan."
locale: "es"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback de OAuth {#oauth-callback}

Titan proporciona verificación de JWT, tokens de recursos firmados, limitación de tasa y
bloques de construcción de almacenamiento. No implementa un cliente OAuth completo ni un
almacén de estado OAuth de un solo uso. Esta página describe los límites de la aplicación
necesarios en torno a esas primitivas; importar los módulos por sí solo no establece un
flujo de inicio de sesión funcional ni protegido contra ataques de repetición.

## Estructura {#shape}

- Genere un estado aleatorio y un verificador PKCE; envíe únicamente el desafío en la solicitud de autorización.
- Vincule el estado al navegador o sesión iniciadora y consúmalo de forma atómica con una comprobación de expiración.
- Intercambie el código en el proveedor configurado; valide el token de identidad frente a las claves y los claims de ese proveedor.
- Cree la sesión local mediante la autoridad de sesiones de la aplicación y la política de cookies elegida.

`titan-cache` no tiene una API atómica de comparación y consumo. Las llamadas separadas a
`get` y `delete` pueden sufrir condiciones de carrera y no vinculan la solicitud a un navegador.
Un token de recurso firmado tiene una expiración y un ID único, pero no cuenta con un almacén
integrado de consumo de un solo uso.

## Arquitectura {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Configuración {#setup}

Configure un verificador de JWT para el algoritmo real, la URL de JWKS, el emisor
y la audiencia del proveedor. Un secreto simétrico de sesión local no es la clave de
verificación del proveedor externo. No reutilice una única configuración de verificador
para emisores o audiencias no relacionados.

La aplicación también proporciona un almacén de estado autoritativo con consumo atómico,
rutas HTTP/cookies, configuración del proveedor, intercambio de tokens y creación de sesiones
locales. Persista el estado en almacenamiento compartido cuando los callbacks puedan llegar a
otra réplica. Una caché LRU puede desalojar el estado y no ofrece garantías de consumo entre réplicas.

Aplique límites de tasa a los manejadores HTTP/RPC reales. Registrar
`TitanRateLimitModule` por sí solo no protege un endpoint sin instrumentar.

## Implementación {#implementation}

La generación de PKCE es código de la aplicación que utiliza las primitivas criptográficas de Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

El siguiente es un **contrato propiedad de la aplicación**, no una exportación de Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implemente y pruebe esa operación atómica en la base de datos o el script de Redis elegido.
El callback rechaza un resultado ausente antes del intercambio de tokens. Ni `get` seguido
de `delete` ni `createSignedToken` implementan este contrato.

Tras el intercambio, verifique el token de identidad del proveedor y los claims específicos
de la aplicación antes de emitir una sesión local. `JWTService.createSignedToken` firma un
payload de recurso (`resourceId`, `resourcePath`, `operation`, `transform` opcional); no es
una API general de emisión de inicios de sesión o sesiones. Si una aplicación opta por un
enlace de arranque, debe almacenar y consumir de forma atómica su concesión de un solo uso.
Una expiración corta por sí sola no impide la reutilización.

## Notas de integración entre módulos {#cross-module-wiring-notes}

| Aspecto | Límite |
| --- | --- |
| Estado y PKCE | Generación por la aplicación, vinculación al navegador, expiración compartida y consumo atómico |
| JWT del proveedor | `JWTService.verify` con claves/emisor/audiencia específicos del proveedor; el comportamiento completo del cliente OAuth sigue siendo código de la aplicación |
| Almacenamiento en caché del estado | El TTL de la caché y `get`/`delete` no garantizan un solo uso |
| Token de recurso firmado | Firma y expiración, no creación de sesiones ni prevención de repetición |
| Limitación de tasa | Aplicar a los manejadores reales de inicio y callback |
| Sesión | La autoridad de la aplicación valida la identidad y crea/revoca su sesión |
| Tokens de actualización | Mantener en el almacén protegido del lado del servidor de la aplicación |

## Lista de verificación para producción {#production-checklist}

- Pruebe callbacks concurrentes: solo uno puede consumir el mismo estado vinculado al navegador.
- Rechace el estado expirado y cualquier callback procedente de un navegador o sesión iniciadora diferente.
- Verifique el token de identidad del proveedor elegido antes de crear la sesión local.
- Mantenga el URI de redirección y los endpoints del proveedor en una configuración de aplicación de confianza.
- Verifique el enrutamiento de callbacks y el almacenamiento de estado entre réplicas y reinicios.
- Si utiliza concesiones de arranque, pruebe el consumo atómico y el rechazo de repetición por separado de la verificación de firma.

## Véase también {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + URLs firmadas
- [`titan-cache`](../modules/cache.mdx) — almacenamiento de estado
- [`titan-ratelimit`](../modules/ratelimit.mdx) — proteja ambos endpoints
- [Pila de servicio de API](./api-service.md) — lo que se ejecuta después de que el usuario se autentica
