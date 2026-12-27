---
sidebar_position: 6
id: "es/auth/mental-model"
slug: "/es/docs/auth/mental-model"
title: "Modelo mental"
description: "Sigue el recorrido de una decisión de acceso propuesta en la aplicación, desde un actor autenticado hasta un permiso y un recurso."
locale: "es"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Modelo mental {#mental-model}

:::caution{title="RFC de diseño"}
Esta página describe el modelo de autorización objetivo. Hoy en día, Omnitron incluye únicamente la superficie base de autenticación; la arquitectura en capas de roles, permisos, condiciones y RLS que se muestra a continuación es una referencia de diseño.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Cuatro capas. Comparten **una** identidad (el `AuthContext` resuelto a partir del JWT), **un** evaluador de permisos (`permissionMatches` / `hasPermission` en `netron/auth/utils.ts`), **un** contador (`perm-v:{userId}`) y **un** destino de auditoría (`audit_logs`).

## Capa 1 — Roles {#layer-1--roles}

Un usuario tiene uno o más roles. Cada rol designa un conjunto de permisos predeterminado. Los roles son de granularidad gruesa: menos de diez en toda la plataforma y unos pocos por organización. Los predicados de nivel (`canModerateUserWithRole`) residen en `@yourorg/auth-utils/role-hierarchy` y son el único consumidor de los números de prioridad de rol; las compuertas que verifican capacidades específicas comprueban **permisos**, no roles.

## Capa 2 — Permisos {#layer-2--permissions}

Cadenas en el registro canónico, evaluadas mediante `permissionMatches` e incorporadas en el JWT en el momento de su emisión. El comodín `.*` se expande al conjunto de claves bajo su prefijo (un prefijo simple sin el asterisco *no* constituye una concesión jerárquica: coincide únicamente con la clave exacta). El evaluador es la **única fuente de verdad** para responder a «¿este conjunto concedido autoriza este permiso requerido?», y se utiliza sin cambios tanto en el ámbito de plataforma como en el de organización, en el decorador `@Auth` del servidor, en el ctx de políticas de @kysera/rls y en el frontend con `<PermissionGuard>` / `usePermission()`.

## Capa 3 — Condiciones ABAC {#layer-3--abac-conditions}

Cuando el rol junto con el permiso no bastan, una `PolicyDefinition` adjunta una comprobación de atributos: ventana temporal, MFA de refuerzo reciente, IP de la solicitud, feature flag o límite de tasa. Las factorías integradas cubren los casos habituales; las políticas personalizadas son objetos planos registrados en el `PolicyEngine`. La composición se realiza mediante `{and|or|not}`.

## Capa 4 — RLS {#layer-4--rls}

Las políticas de @kysera/rls se ejecutan en cada consulta a la base de datos y consumen el MISMO `AuthContext` que ven las compuertas del lado de la aplicación. El nivel STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) falla de forma cerrada cuando falta el contexto de autenticación: el SQL sin procesar y sin contexto no puede filtrarse. El resto de las tablas operan en modo permisivo para lecturas anónimas.

## Propagación en vivo {#live-propagation}

Cada modificación en el conjunto efectivo de permisos de un usuario incrementa `perm-v:{userId}`. El envoltorio de invocación compara la instantánea `pv` del JWT con el contador en vivo en cada llamada; si no coinciden ⇒ flujo de actualización de token ⇒ nuevo JWT con el conjunto actualizado. La ventana de propagación está acotada a un único viaje de ida y vuelta RPC, sin necesidad de volver a iniciar sesión.

## ¿Por qué un único modelo mental? {#why-one-mental-model}

Antes de la unificación:

- El evaluador de ámbito de plataforma (`shared/permissions.ts`) solo aceptaba comodines `.*`.
- El evaluador de ámbito de organización (`dynamic-policy.service.ts`) recorría comodines por segmento Y respetaba la concesión jerárquica por prefijo.
- Dos registros (`shared/permissions.ts` + el JSON de roles de organización) podían discrepar.
- Tres copias en el frontend de `ADMIN_ROLES = ['admin','superadmin']` divergían entre sí.
- `audit_logs` tenía una política RLS permisiva de paso directo.
- La ruta `/admin` restringía el acceso con un conjunto de roles codificado manualmente que excluía de forma silenciosa los niveles de moderación y seguridad.

Cada uno de esos casos fue un error real. La arquitectura anterior los corrige haciendo que las capas compartan un sustrato común: existe exactamente un único lugar donde revisar cuando algo autoriza (o deja de hacerlo) de forma inesperada.

## Véase también {#see-also}

- [Permisos](./permissions.md) — gramática, evaluador, registro.
- [Anulaciones por usuario](./overrides.md) — concesiones aditivas y propagación en vivo.
- [Condiciones ABAC](./abac-conditions.md) — compuertas no basadas en permisos.
- [Puente RLS](./rls-bridge.md) — aplicación en la capa de base de datos y conexión de permVer.
- [Registro de auditoría](./audit-trail.md) — capa de trazabilidad y responsabilidad.
