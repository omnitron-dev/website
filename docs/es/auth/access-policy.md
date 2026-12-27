---
id: "es/auth/access-policy"
slug: "/es/docs/auth/access-policy"
title: "Política de acceso compartida"
description: "Roles y permisos pequeños y portátiles compartidos por emisores, servidores e interfaces."
locale: "es"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Política de acceso compartida {#shared-access-policy}

`@omnitron-dev/access` es el núcleo de políticas implementado y sin dependencias. Se ejecuta
en navegadores, servidores y workers. Usa tu propio vocabulario de roles y catálogo de
permisos, o importa el ajuste preestablecido opcional de la plataforma. La autenticación, la persistencia,
la propiedad de recursos y la infraestructura siguen siendo decisiones independientes.

Instálalo desde el [registro de paquetes de Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Elige exactamente lo que necesitas {#choose-exactly-what-you-need}

| Punto de entrada | Incluye |
| --- | --- |
| `@omnitron-dev/access` | Fábrica de roles y primitivas de permisos |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Coincidencia, comprobaciones compiladas, utilidades de catálogo y tipos |
| `@omnitron-dev/access/platform` | Ajuste preestablecido opcional de `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Fachada de compatibilidad para el núcleo y el ajuste preestablecido de la plataforma |

El paquete distribuye ESM y declaraciones con `sideEffects: false`. No importa
módulos integrados de Node, bibliotecas JWT, el contenedor de Titan, React ni ningún cliente de red. Tanto las
importaciones específicas como la importación con nombre desde la raíz admiten tree shaking. Importar
utilidades de permisos no construye la jerarquía de la plataforma.

## Define una política de roles {#define-a-role-policy}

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

El rango y la herencia responden a preguntas distintas. `level` ordena la visibilidad,
la moderación y la asignación. `inherits` añade capacidades de forma explícita. Un revisor
tiene un rango superior al de un autor, pero no hereda la autoría. Los roles de
investigación y cliente con el mismo rango pueden mantenerse independientes. La herencia debe ser acíclica;
los padres desconocidos, los rangos inválidos y las definiciones vacías fallan durante la construcción.

Las definiciones se copian y las expansiones se precalculan. Los arreglos devueltos no pueden
mutar la política. Las aplicaciones independientes pueden reutilizar nombres de roles sin configuración
global ni estado compartido.

| Operación | Contrato |
| --- | --- |
| `rolePriority(role)` | Rango conocido; `-1` si es desconocido, nulo o indefinido |
| `effectiveLevel(roles)` | Rango reconocido más alto; `-1` cuando no existe ninguno |
| `canSeeRole(actorRoles, targetRole)` | Destino conocido con rango igual o inferior al del actor |
| `canModerateRole(actorRoles, targetRole)` | Destino conocido con rango estrictamente inferior al del actor |
| `visibleRolesFor(actorRoles, candidates)` | Filtra candidatos según la visibilidad |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidatos conocidos y asignables dentro del rango; excluye el rol actual indicado |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansión de herencia estable y deduplicada |
| `priorities` | Tabla de búsqueda congelada y sin prototipo para adaptadores como la generación de SQL |

Los roles desconocidos nunca se convierten en objetivos de visibilidad, moderación o asignación.
La expansión conserva los reclamos desconocidos para aplicaciones con roles independientes;
conservar una cadena no establece su autoridad. Autentica al sujeto principal
antes de invocar la política y valida las concesiones persistidas contra tu catálogo.

## Comparte un catálogo de permisos {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` conserva el vocabulario de alcances de una aplicación.
`domain`, `category`, `label`, `description` y `risk` dan soporte a las interfaces
administrativas; no modifican la coincidencia. Restringe el catálogo al alcance
correspondiente antes de validar una nueva concesión. El validador acepta `*`, por lo que debes
controlar por separado quién puede delegarlo.

## Selecciona la semántica de coincidencia explícitamente {#select-matching-semantics-explicitly}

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

Los puntos definen jerarquía; los dos puntos son caracteres literales. No existe un lenguaje general
de globs ni expresiones regulares. Solo `*` completo y el sufijo `.*` tienen significado de comodín.
Prefiere claves concretas, validadas y no vacías en el catálogo de una aplicación.

`permissionGrants` compara una sola concesión. `hasPermission` recorre una lista buscando una
clave requerida. `createPermissionChecker` toma una instantánea de las concesiones una vez, usa búsqueda exacta en `Set`
y verifica los límites de puntos de la clave requerida. Por lo tanto, las comprobaciones repetidas
no recorren cada concesión. Reconstruye el verificador después de cambiar el sujeto principal o las concesiones;
no mantengas un verificador global entre solicitudes.

`hasAllPermissions` y `hasAnyPermission` compilan una vez por llamada. Los requisitos vacíos
satisfacen all-of y fallan en any-of. `resolvePermissions` devuelve las claves efectivas reconocidas
en el orden del catálogo. `expandWildcards` es una utilidad de compatibilidad: expande los
comodines pero conserva las concesiones concretas literalmente, incluidas las no registradas.

## Combina autenticación y aplicación de políticas {#compose-authentication-and-enforcement}

- Con sesiones opacas, carga la cuenta y las concesiones desde tu adaptador de sesión y
  luego evalúa la política pura. JWT y Titan Auth son innecesarios.
- Con el [ajuste preestablecido de sesión compartida](../titan/modules/shared-session.md), pasa
  `roleExpander: rolePolicy.expandRoleSet`. Usa la misma definición durante la emisión y
  la verificación de tokens. Mantén el emisor, el espacio de nombres de sesión y la política de
  revocación en el adaptador de autenticación.
- Con la compuerta `@Auth` de Netron, la coincidencia de permisos se mantiene **explícita**. Sus utilidades
  existentes ahora delegan en este núcleo sin cambiar ese contrato de transporte.
- En una interfaz de usuario, usa el mismo catálogo y comparador para decidir qué acciones mostrar.
  Toda mutación sigue requiriendo una decisión del servidor frente a la autoridad vigente.

Antes de asignar un rol, comprueba que el actor pueda moderar el rol actual del
objetivo, valida el rol solicitado contra las opciones permitidas y aplica las
reglas de autoedición y de inquilino. Las opciones de un menú desplegable por sí solas no constituyen una compuerta de acceso.
Para el filtrado SQL, rechaza los rangos de destino desconocidos antes de comparar niveles: `-1 <= 3`
por sí solo expondría incorrectamente roles desconocidos. Si falla la consulta de la política, deniega
el acceso; una lista de exclusión vacía equivale a una concesión sin restricciones.

Las identidades de servicio son independientes del rango de rol humano. Un reclamo llamado
`service_role` no autentica por sí mismo a una máquina ni omite la política de recursos.
Solo un límite de autenticación confiable puede establecer esa identidad.

## Evalúa restricciones de política de sesión {#evaluate-session-policy}

Usa `@omnitron-dev/access/session-policy` para aplicar restricciones independientes del transporte y
del almacenamiento sobre una sesión ya autenticada:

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

`evaluateSessionPolicy` falla de forma segura ante claves desconocidas, duraciones inválidas,
ventanas horarias mal formadas (hasta 64 ventanas, nombres de zona horaria IANA válidos) o
marcas de tiempo `createdAt` futuras. Las ventanas nocturnas (`startHour > endHour`) abarcan
desde `startHour` en cada día listado hasta `endHour` del día siguiente en la zona horaria de esa
ventana. Pasar `null` permite explícitamente la sesión sin restricciones
adicionales.

## Ajuste preestablecido opcional de plataforma y migración {#optional-platform-preset-and-migration}

El ajuste preestablecido exporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` y `expandRoleSet`.

Sus rangos son `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security hereda únicamente de user; admin combina moderación y
seguridad. El reclamo retirado `boss` se expande a `user` por compatibilidad, pero no tiene
rango independiente ni capacidad de asignación. Los reclamos desconocidos atraviesan la expansión
sin convertirse en roles asignables de la plataforma.

Las importaciones existentes de `titan-auth/access` siguen siendo compatibles. Las nuevas políticas compartidas de interfaz de usuario y servidor
deben importar `access/permissions` y `access/roles` o
`access/platform` directamente. El endurecimiento relevante es que los roles de destino desconocidos
son rechazados. Los roles válidos existentes de la plataforma y los patrones de permisos conservan
su comportamiento. Mantén intencionales el modo explícito de Netron y el modo jerárquico de la aplicación
al migrar.

## Verificación y presupuesto de compilación {#verification-and-build-budget}

Ejecuta `pnpm --filter @omnitron-dev/access test` y
`pnpm --filter @omnitron-dev/access check:bundle` en el espacio de trabajo fuente.
La verificación de paquete compila ESM para navegador, rechaza módulos de tiempo de ejecución externos y
ajustes de roles no deseados, y aplica un presupuesto de 8 KiB minificados por cada punto de entrada probado.
Con esbuild 0.28.2, el fixture del verificador de permisos pesa 328 bytes minificados / 242
bytes con gzip; el fixture de la fábrica de roles pesa 1,651 / 797 bytes. Estos son fixtures
aislados, no tamaños de paquete de aplicación ni mediciones de latencia.

La suite de regresión cubre jerarquías independientes, ciclos, nombres con forma de prototipo,
roles desconocidos, instantáneas inmutables y concordancia exhaustiva entre la
coincidencia compilada y la de concesión única en ambos modos. Las pruebas del consumidor también deben
cubrir la propiedad por inquilino, la revocación de tokens/sesiones y la aplicación en base de datos.
