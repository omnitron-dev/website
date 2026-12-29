---
sidebar_position: 0
id: "es/auth/index"
slug: "/es/docs/auth"
title: "Autenticación y autorización"
description: "Encuentra las API de acceso y tokens implementadas, y luego explora el modelo de autorización de aplicaciones propuesto."
locale: "es"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Autenticación y autorización {#authentication-authorisation}

:::info{title="Estado de la implementación"}
La [política de acceso compartida](./access-policy.md), los adaptadores de JWT/sesión de Titan y las puertas de autorización de Netron están implementados. Las páginas marcadas explícitamente como RFC de diseño describen arquitectura de aplicación adicional. El daemon actual de Omnitron incluye emisión de JWT, ciclo de vida de sesiones y los roles `admin`, `operator` y `viewer` (consulta `OmnitronAuth` en [la referencia de servicios](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas describen el diseño más amplio de autorización de aplicaciones. Consulta la [autenticación de operadores](../omnitron/auth-rbac.md) para ver las comprobaciones de roles implementadas en el daemon.
:::

La superficie de autenticación de Titan/Omnitron se divide en cuatro capas. Cada
capa se puede componer de forma independiente; la página que leas a continuación
debe elegirse según lo que estés intentando hacer.

| Si quieres…                                                    | Empieza aquí                              |
|----------------------------------------------------------------|-------------------------------------------|
| Compartir roles y permisos entre el servidor y la UI           | [Política de acceso compartida](./access-policy.md) |
| Verificar un JWT y resolver un usuario                         | [Primitivas JWT de `@titan-auth`](../titan/modules/auth.mdx) (más `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` restringido con `service_role` + `sessions.resolve` — y `./owner-recovery` para recuperación con código sin conexión o passkey) |
| Proteger un método RPC por rol / permiso / política            | [Decorador `@Auth` y PolicyEngine](../titan/netron/authentication.md) |
| Componer una cadena de permiso (gramática, comodines, jerarquía) | [Permisos](./permissions.md)            |
| Conceder un permiso a un único usuario además de su rol        | [Anulaciones por usuario](./overrides.md) |
| Aplicar condiciones basadas en atributos (franja horaria, MFA, IP) | [Condiciones ABAC](./abac-conditions.md) |
| Proyectar el contexto de autenticación en una política de `@kysera/rls` | [Puente RLS](./rls-bridge.md)   |
| Capturar cada decisión de autorización para auditoría          | [Registro de auditoría](./audit-trail.md) |
| Entregar tokens al cliente — cookies o bearer, y CSRF          | [Emisión de tokens y transportes](./token-issuance.md) |
| Comprender cómo encajan entre sí las cuatro capas              | [Modelo mental](./mental-model.md)        |
| Migrar de `@RequireRole(...)` a cadenas de permiso             | [Migración: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Orden de lectura para quienes integran por primera vez {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — una página, un diagrama,
   cómo se combinan roles / permisos / condiciones / RLS.
2. **[Permisos](./permissions.md)** — gramática, comodines,
   concesión jerárquica por prefijo. Léela una vez, consúltala siempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configura el
   verificador de JWT y el decorador `@Auth`.
4. **[Condiciones ABAC](./abac-conditions.md)** cuando necesites
   controles más allá de roles/permisos (hora del día, verificación MFA reforzada,
   IP de la solicitud, feature flag).
5. **[Puente RLS](./rls-bridge.md)** cuando tus controles también deban
   aplicarse en la capa de base de datos.
6. **[Registro de auditoría](./audit-trail.md)** cuando necesites demostrar,
   a posteriori, que una decisión se tomó tal como ocurrió.

Cada página enlaza de vuelta con los ejemplos ejecutables en
[`recipes/api-service`](../titan/recipes/api-service.md) y
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
