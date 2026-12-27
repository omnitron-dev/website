---
sidebar_position: 0
id: "es/auth/index"
slug: "/es/docs/auth"
title: "Autenticación y autorización"
description: "Encuentra las APIs de acceso y tokens implementadas y explora luego el modelo de autorización de aplicaciones propuesto."
locale: "es"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Autenticación y autorización {#authentication-authorisation}

:::info{title="Estado de la implementación"}
La [política de acceso compartida](./access-policy.md), los adaptadores de JWT/sesión de Titan y las compuertas de autorización de Netron están implementados. Las páginas marcadas explícitamente como Design RFC describen arquitectura de aplicación adicional. El demonio actual de Omnitron incluye emisión de JWT, ciclo de vida de sesiones y los roles `admin`, `operator` y `viewer` (consulta `OmnitronAuth` en la [referencia de servicios](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas describen el diseño más amplio de autorización de aplicaciones. Consulta [autenticación de operadores](../omnitron/auth-rbac.md) para ver las comprobaciones de rol implementadas en el demonio.
:::

La superficie de autenticación de Titan/Omnitron se divide en cuatro capas. Cada
capa se puede componer de forma independiente; la siguiente página que leas
debe elegirse según lo que estés intentando hacer.

| Si deseas…                                                     | Empieza aquí                              |
|----------------------------------------------------------------|-------------------------------------------|
| Compartir roles y permisos entre el servidor y la UI           | [Política de acceso compartida](./access-policy.md) |
| Verificar un JWT y resolver un usuario                         | [Primitivas JWT de `@titan-auth`](../titan/modules/auth.mdx) |
| Proteger un método RPC mediante un rol / permiso / política    | [Decorador `@Auth` y PolicyEngine](../titan/netron/authentication.md) |
| Componer una cadena de permiso (gramática, comodines, jerarquía) | [Permisos](./permissions.md)          |
| Conceder un permiso a un único usuario por encima de su rol    | [Anulaciones por usuario](./overrides.md) |
| Aplicar condiciones basadas en atributos (ventana horaria, MFA, IP) | [Condiciones ABAC](./abac-conditions.md) |
| Proyectar el contexto de autenticación sobre una política de `@kysera/rls` | [Puente RLS](./rls-bridge.md) |
| Capturar cada decisión de autorización para auditoría          | [Registro de auditoría](./audit-trail.md) |
| Enviar tokens al cliente — cookies o bearer, y CSRF            | [Emisión de tokens y transportes](./token-issuance.md) |
| Comprender cómo encajan las cuatro capas entre sí              | [Modelo mental](./mental-model.md)        |
| Migrar de `@RequireRole(...)` a cadenas de permisos            | [Migración: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Orden de lectura para quienes integran por primera vez {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — una página, un diagrama:
   cómo se combinan roles / permisos / condiciones / RLS.
2. **[Permisos](./permissions.md)** — gramática, comodines,
   concesión jerárquica por prefijo. Léelo una vez, consúltalo siempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configura el
   verificador de JWT y el decorador `@Auth`.
4. **[Condiciones ABAC](./abac-conditions.md)** cuando necesites
   compuertas más allá de rol/permiso (hora del día, MFA reforzado,
   IP de la solicitud, feature flag).
5. **[Puente RLS](./rls-bridge.md)** cuando tus compuertas también deban
   aplicarse en la capa de base de datos.
6. **[Registro de auditoría](./audit-trail.md)** cuando necesites demostrar,
   a posteriori, que una decisión se tomó de la forma en que se hizo.

Cada página enlaza de vuelta a los ejemplos ejecutables en
[`recipes/api-service`](../titan/recipes/api-service.md) y
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
