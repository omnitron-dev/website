---
id: "es/auth/access-policy"
slug: "/es/docs/auth/access-policy"
title: "Política de acceso compartida"
description: "Roles y permisos pequeños y portables compartidos por emisores, servidores e interfaces."
locale: "es"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Política de acceso compartida {#shared-access-policy}

`@omnitron-dev/access` es el núcleo de políticas ya implementado y sin dependencias.
Se ejecuta en navegadores, servidores y workers. Use su propio vocabulario de roles
y catálogo de permisos, o importe el preajuste opcional de la plataforma. La autenticación,
la persistencia, la propiedad de recursos y la infraestructura siguen siendo decisiones independientes.

Instálelo desde el [registro de paquetes de Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Elija exactamente lo que necesita {#choose-exactly-what-you-need}

| Punto de entrada | Incluye |
| --- | --- |
| `@omnitron-dev/access` | Fábrica de roles y primitivas de permisos |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Coincidencia, comprobaciones compiladas, utilidades de catálogo y tipos |
| `@omnitron-dev/access/platform` | Preajuste opcional de `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Fachada de compatibilidad para el núcleo y el preajuste de plataforma |

El paquete distribuye ESM y declaraciones de tipos con `sideEffects: false`. No
importa módulos integrados de Node, bibliotecas JWT, contenedores de Titan,
React ni clientes de red. Tanto las importaciones específicas por subruta como
las importaciones con nombre desde la raíz admiten tree shaking. Importar las
utilidades de permisos no construye la jerarquía de la plataforma.

## Defina una política de roles {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

El rango y la herencia responden a preguntas diferentes. `level` ordena la visibilidad,
la moderación y la asignación. `inherits` añade capacidades de forma explícita. Un revisor
tiene un rango superior al de un autor, pero no hereda la autoría. Los roles de investigación
y de cliente con el mismo rango pueden mantenerse independientes. La herencia debe ser
acíclica; los roles padre desconocidos, los rangos inválidos y las definiciones vacías
fallan durante la construcción.

Las definiciones se copian y las expansiones se calculan de antemano. Los arreglos
devueltos no pueden mutar la política. Las aplicaciones independientes pueden reutilizar
nombres de roles sin configuración global ni estado compartido.

| Operación | Contrato |
| --- | --- |
| `rolePriority(role)` | Rango conocido; `-1` para desconocido, null o undefined |
| `effectiveLevel(roles)` | Rango reconocido más alto; `-1` cuando no existe ninguno |
| `canSeeRole(actorRoles, targetRole)` | Objetivo conocido en el rango del actor o por debajo de este |
| `canModerateRole(actorRoles, targetRole)` | Objetivo conocido estrictamente por debajo del rango del actor |
| `visibleRolesFor(actorRoles, candidates)` | Filtra candidatos por visibilidad |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidatos conocidos y asignables dentro del rango; excluye el rol actual proporcionado |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansión de herencia estable y sin duplicados |
| `priorities` | Consulta congelada y sin prototipo para adaptadores como la generación de SQL |

Los roles desconocidos nunca se convierten en objetivos de visibilidad, moderación o
asignación. La expansión conserva los claims desconocidos para aplicaciones con roles
independientes; conservar una cadena no establece su autoridad. Autentique al
principal antes de invocar la política y valide las concesiones persistidas frente a
su catálogo.

## Comparta un catálogo de permisos {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` preserva el vocabulario de ámbitos (`scope`) de una aplicación.
`domain`, `category`, `label`, `description` y `risk` dan soporte a las interfaces
administrativas; no modifican la coincidencia. Restrinja el catálogo al ámbito pertinente
antes de validar una nueva concesión. El validador acepta `*`, por lo que debe controlar
por separado quién puede delegarlo.

## Seleccione explícitamente la semántica de coincidencia {#select-matching-semantics-explicitly}

| Concesión → requerido | `explicit` | `hierarchical` (predeterminado) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilidad de transporte | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → cualquier clave | true | true |

Los puntos definen la jerarquía; los dos puntos son caracteres literales. No existe un
lenguaje general de glob ni de expresiones regulares. Solo `*` completo y el sufijo
`.*` tienen significado de comodín. Prefiera claves concretas no vacías y validadas
en el catálogo de la aplicación.

`permissionGrants` compara una concesión. `hasPermission` recorre una lista en busca
de una clave requerida. `createPermissionChecker` toma una instantánea de las concesiones
una sola vez, usa búsqueda exacta en Set y comprueba los límites de puntos de la clave requerida.
Por lo tanto, las comprobaciones repetidas no recorren todas las concesiones. Reconstruya
el verificador después de cambiar el principal o las concesiones; no mantenga un verificador
global entre solicitudes.

`hasAllPermissions` y `hasAnyPermission` compilan una vez por llamada. Los requisitos
vacíos satisfacen la condición «todos» (all-of) y fallan en «cualquiera» (any-of).
`resolvePermissions` devuelve las claves efectivas reconocidas en el orden del catálogo.
`expandWildcards` es una utilidad de compatibilidad: expande los comodines, pero conserva
las concesiones concretas literalmente, incluidas las no registradas.

## Componga la autenticación y la aplicación de políticas {#compose-authentication-and-enforcement}

- Con sesiones opacas, cargue la cuenta y las concesiones desde su adaptador de sesión
  y luego evalúe la política pura. JWT y Titan Auth no son necesarios.
- Con el [preajuste shared-session](../titan/modules/shared-session.md), pase
  `roleExpander: rolePolicy.expandRoleSet`. Use la misma definición durante la emisión
  y la verificación del token. Mantenga el emisor, el espacio de nombres de la sesión y
  la política de revocación en el adaptador de autenticación.
- Con la barrera `@Auth` de Netron, la coincidencia de permisos sigue siendo **explícita**.
  Sus utilidades existentes ahora delegan en este núcleo sin cambiar ese contrato de transporte.
- En una interfaz de usuario, use el mismo catálogo y comparador para decidir qué acciones
  mostrar. Toda mutación sigue requiriendo una decisión del servidor frente a la autoridad vigente.

Antes de asignar un rol, verifique que el actor pueda moderar el rol actual del
objetivo, valide el rol solicitado frente a las opciones permitidas y haga cumplir
las reglas de autoedición y de inquilino (tenant). Las opciones de un menú desplegable
por sí solas no constituyen una barrera de acceso. Para el filtrado en SQL, rechace
los rangos de destino desconocidos antes de comparar niveles: `-1 <= 3` por sí solo
expondría incorrectamente roles desconocidos. Si falla la consulta de la política,
deniegue el acceso; una lista de exclusión vacía equivale a una concesión sin restricciones.

Las identidades de servicio están separadas del rango de roles humanos. Un claim llamado
`service_role` no autentica por sí mismo a una máquina ni omite la política de recursos.
Solo un límite de autenticación confiable puede establecer esa identidad.

## Evalúe las restricciones de la política de sesión {#evaluate-session-policy}

Use `@omnitron-dev/access/session-policy` para aplicar restricciones independientes del
transporte y del almacenamiento sobre una sesión ya autenticada:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` falla de forma segura (fail closed) ante claves desconocidas,
duraciones inválidas, ventanas horarias mal formadas (hasta 64 ventanas, nombres válidos
de zona horaria IANA) o marcas de tiempo `createdAt` futuras (comprobadas siempre que
`maxSessionDuration` esté definido). Las ventanas nocturnas (`startHour > endHour`) abarcan
desde `startHour` en cada día indicado hasta `endHour` del día siguiente en la zona horaria
de esa ventana. Pasar `null` permite explícitamente la sesión sin restricciones adicionales.

## Preajuste opcional de plataforma y migración {#optional-platform-preset-and-migration}

El preajuste exporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` y `expandRoleSet`.

Sus rangos son `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. El rol security solo hereda de user; admin combina moderación y
seguridad. El claim retirado `boss` se expande a `user` por compatibilidad, pero no
tiene rango independiente ni capacidad de asignación. Los claims desconocidos pasan
a través de la expansión sin convertirse en roles asignables de la plataforma.

Las importaciones existentes de `titan-auth/access` siguen siendo compatibles. Las
nuevas políticas compartidas entre interfaz y servidor deben importar directamente
`access/permissions` y `access/roles` o `access/platform`. El endurecimiento más
relevante es que los roles de destino desconocidos son rechazados. Los roles de
plataforma válidos existentes y los patrones de permisos conservan su comportamiento.
Mantenga de forma intencionada el modo explícito de Netron y el modo jerárquico de
la aplicación al migrar.

## Verificación y presupuesto de compilación {#verification-and-build-budget}

Ejecute `pnpm --filter @omnitron-dev/access test` y
`pnpm --filter @omnitron-dev/access check:bundle` en el espacio de trabajo de origen.
La comprobación del paquete compila ESM para navegador, rechaza módulos externos en
tiempo de ejecución y preajustes de roles no deseados, y exige un presupuesto de 8 KiB
minificados por cada punto de entrada probado. Con esbuild 0.28.2, el fixture del
verificador de permisos ocupa 328 bytes minificados / 242 bytes con gzip; el fixture de
la fábrica de roles ocupa 1,651 / 797 bytes. Estos son fixtures aislados, no tamaños
de paquetes de aplicación ni mediciones de latencia.

La suite de regresión cubre jerarquías independientes, ciclos, nombres con forma de
prototipo, roles desconocidos, instantáneas inmutables y concordancia exhaustiva entre
la coincidencia compilada y la de concesión única en ambos modos. Las pruebas del
consumidor también deben cubrir la propiedad por inquilino, la revocación de
tokens/sesiones y la aplicación en la base de datos.
