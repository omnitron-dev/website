---
sidebar_position: 0
id: "es/auth/index"
slug: "/es/docs/auth"
title: "Autenticación y autorización"
description: "Encuentra las API de acceso y tokens implementadas y explora el modelo de autorización de aplicaciones propuesto."
locale: "es"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Autenticación y autorización {#authentication-authorisation}

:::info{title="Estado de la implementación"}
La [política de acceso compartida](./access-policy.md), los adaptadores de JWT/sesión de Titan y las puertas de autorización de Netron están implementados. Las páginas marcadas explícitamente como RFC de diseño describen arquitectura de aplicaciones adicional. El daemon actual de Omnitron incluye emisión de JWT, ciclo de vida de sesiones y los roles `admin`, `operator` y `viewer` (consulta `OmnitronAuth` en [referencia de servicios](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas describen el diseño más amplio de autorización de aplicaciones. Consulta [autenticación de operadores](../omnitron/auth-rbac.md) para ver las comprobaciones de roles implementadas en el daemon.
:::

La superficie de autenticación y autorización de Titan/Omnitron se divide en cuatro capas. Cada
capa es componible de forma independiente; la página que leas a continuación
debe elegirse según lo que estés intentando hacer.

| Si quieres…                                                    | Empieza aquí                              |
|----------------------------------------------------------------|-------------------------------------------|
| Compartir roles y permisos entre servidor e interfaz de usuario | [Política de acceso compartida](./access-policy.md) |
| Verificar un JWT y resolver un usuario                         | [Primitivas JWT de `@titan-auth`](../titan/modules/auth.mdx) (más `./preset/shared-session`, `./preset/session-authority` y `./owner-recovery`) |
| Restringir un método RPC según un rol / permiso / política     | [Decorador `@Auth` y PolicyEngine](../titan/netron/authentication.md) |
| Componer una cadena de permisos (gramática, comodines, jerarquía) | [Permisos](./permissions.md)           |
| Conceder un permiso a un único usuario además de su rol        | [Anulaciones por usuario](./overrides.md) |
| Aplicar condiciones basadas en atributos (ventana horaria, MFA, IP) | [Condiciones ABAC](./abac-conditions.md) |
| Proyectar el contexto de autenticación sobre una política de `@kysera/rls` | [Puente RLS](./rls-bridge.md) |
| Registrar cada decisión de autorización para auditoría         | [Registro de auditoría](./audit-trail.md) |
| Enviar tokens al cliente: cookies o bearer, y CSRF             | [Emisión y transporte de tokens](./token-issuance.md) |
| Entender cómo encajan las cuatro capas                         | [Modelo mental](./mental-model.md)        |
| Migrar de `@RequireRole(...)` a cadenas de permisos            | [Migración: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Orden de lectura para nuevos integradores {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — una página, un diagrama,
   cómo se combinan roles, permisos, condiciones y RLS.
2. **[Permisos](./permissions.md)** — gramática, comodines,
   concesión jerárquica por prefijo. Léelo una vez, consúltalo siempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configura el
   verificador de JWT y el decorador `@Auth`.
4. **[Condiciones ABAC](./abac-conditions.md)** cuando necesites
   controles más allá de rol/permiso (hora del día, MFA reforzado,
   IP de la solicitud, feature flag).
5. **[Puente RLS](./rls-bridge.md)** cuando tus controles también deban
   aplicarse en la capa de base de datos.
6. **[Registro de auditoría](./audit-trail.md)** cuando necesites demostrar,
   a posteriori, por qué se tomó una decisión de la forma en que se tomó.

Cada página enlaza de vuelta a los ejemplos ejecutables en
[`recipes/api-service`](../titan/recipes/api-service.md) y
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
