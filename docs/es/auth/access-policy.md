---
id: "es/auth/access-policy"
slug: "/es/docs/auth/access-policy"
title: "Política de acceso compartida"
description: "Roles y permisos pequeños y portátiles compartidos por emisores, servidores e interfaces."
locale: "es"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Política de acceso compartida {#shared-access-policy}

`@omnitron-dev/access` es el núcleo de políticas implementado y sin dependencias. Se ejecuta
en navegadores, servidores y workers. Usa tu propio vocabulario de roles y catálogo de
permisos, o importa el preajuste opcional de la plataforma. La autenticación, la persistencia,
la propiedad de recursos y la infraestructura siguen siendo decisiones independientes.

Esta guía sigue el espacio de trabajo fuente actual. Para una versión del registro que
incluya el paquete, instálalo normalmente:

```bash
pnpm add @omnitron-dev/access
```

Antes de esa publicación, compílalo y empaquétalo desde el espacio de trabajo del framework, luego agrega
el archivo resultante a tu aplicación y confirma su archivo de bloqueo:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Para una copia de trabajo reproducible, copia el archivo en el directorio `vendor/`
de la aplicación y usa una dependencia relativa `file:vendor/...tgz`. El espacio de trabajo
del framework y la versión instalada del registro pueden diferir; verifica los `exports` del paquete
instalado antes de adoptar un nuevo punto de entrada.

## Elige exactamente lo que necesitas {#choose-exactly-what-you-need}

| Punto de entrada | Incluye |
| --- | --- |
| `@omnitron-dev/access` | Fábrica de roles y primitivas de permisos |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Coincidencia, comprobaciones compiladas, auxiliares de catálogo y tipos |
| `@omnitron-dev/access/platform` | Preajuste opcional `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Fachada de compatibilidad para el núcleo y el preajuste de plataforma |

El paquete distribuye ESM y declaraciones con `sideEffects: false`. No importa
módulos integrados de Node, librerías JWT, el contenedor de Titan, React ni clientes de red. Tanto las
importaciones específicas como una importación con nombre desde la raíz admiten tree shaking. Importar
los auxiliares de permisos no construye la jerarquía de plataforma.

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

El rango y la herencia responden a preguntas diferentes. `level` ordena la visibilidad,
la moderación y la asignación. `inherits` añade capacidades de forma explícita. Un revisor
tiene un rango mayor que un autor, pero no hereda la autoría. Los roles de investigación
y de cliente con el mismo rango pueden mantenerse independientes. La herencia debe ser acíclica;
los padres desconocidos, los rangos no válidos y las definiciones vacías fallan durante la construcción.

Las definiciones se copian y las expansiones se precalculan. Los arreglos devueltos no pueden
mutar la política. Las aplicaciones independientes pueden reutilizar nombres de roles sin configuración
global ni estado compartido.

| Operación | Contrato |
| --- | --- |
| `rolePriority(role)` | Rango conocido; `-1` para desconocido, nulo o indefinido |
| `effectiveLevel(roles)` | Rango reconocido más alto; `-1` cuando no existe ninguno |
| `canSeeRole(actorRoles, targetRole)` | Objetivo conocido en el rango del actor o por debajo de este |
| `canModerateRole(actorRoles, targetRole)` | Objetivo conocido estrictamente por debajo del rango del actor |
| `visibleRolesFor(actorRoles, candidates)` | Filtra candidatos usando la visibilidad |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidatos conocidos y asignables dentro del rango; excluye el rol actual proporcionado |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansión de herencia estable y deduplicada |
| `priorities` | Búsqueda congelada y sin prototipo para adaptadores como la generación de SQL |

Los roles desconocidos nunca se convierten en objetivos de visibilidad, moderación o asignación.
La expansión conserva los claims desconocidos para aplicaciones con roles independientes;
conservar una cadena no establece su autoridad. Autentica al sujeto principal
antes de invocar la política y valida las concesiones persistidas frente a tu catálogo.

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

`PermissionDefinition<Scope>` conserva el vocabulario de ámbitos de una aplicación.
`domain`, `category`, `label`, `description` y `risk` dan soporte a las interfaces
administrativas; no modifican la coincidencia. Restringe el catálogo al ámbito
pertinente antes de validar una nueva concesión. El validador acepta `*`, por lo que debes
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

Los puntos definen la jerarquía; los dos puntos son caracteres literales. No existe un lenguaje general
de glob ni de expresiones regulares. Solo un `*` completo y el sufijo `.*` tienen significado de comodín.
Prefiere claves concretas validadas y no vacías en el catálogo de una aplicación.

`permissionGrants` compara una concesión. `hasPermission` recorre una lista buscando una
clave requerida. `createPermissionChecker` toma una instantánea de las concesiones una vez, usa búsqueda exacta en Set
y sondea los límites de puntos de la clave requerida. Por lo tanto, las comprobaciones repetidas
no recorren cada concesión. Reconstruye el verificador después de cambiar el sujeto principal o las concesiones;
no mantengas un verificador global entre solicitudes.

`hasAllPermissions` y `hasAnyPermission` se compilan una vez por llamada. Los requisitos vacíos
satisfacen la comprobación de todos y fallan la comprobación de cualquiera. `resolvePermissions` devuelve las claves
efectivas reconocidas en el orden del catálogo. `expandWildcards` es un auxiliar de compatibilidad: expande
los comodines, pero conserva las concesiones concretas literalmente, incluidas las no registradas.

## Compón la autenticación y la aplicación de políticas {#compose-authentication-and-enforcement}

- Con sesiones opacas, carga la cuenta y las concesiones desde tu adaptador de sesión,
  y luego evalúa la política pura. JWT y Titan Auth son innecesarios.
- Con el [preajuste de sesión compartida](../titan/modules/shared-session.md), pasa
  `roleExpander: rolePolicy.expandRoleSet`. Usa la misma definición durante la emisión
  y la verificación de tokens. Mantén el emisor, el espacio de nombres de sesión y la política
  de revocación en el adaptador de autenticación.
- Con la puerta `@Auth` de Netron, la coincidencia de permisos sigue siendo **explícita**. Sus auxiliares existentes
  ahora delegan en este núcleo sin cambiar ese contrato de transporte.
- En una interfaz de usuario, usa el mismo catálogo y comparador para decidir qué acciones mostrar.
  Cada mutación sigue requiriendo una decisión del servidor frente a la autoridad actual.

Antes de asignar un rol, comprueba que el actor pueda moderar el rol actual del
objetivo, valida el rol solicitado frente a las opciones permitidas y aplica las reglas
de autoedición e inquilino. Las opciones de un menú desplegable por sí solas no constituyen una puerta de acceso.
Para el filtrado SQL, rechaza los rangos de objetivo desconocidos antes de comparar niveles: `-1 <= 3`
por sí solo expondría incorrectamente roles desconocidos. Ante un fallo al consultar la política, deniega
el acceso; una lista de exclusión vacía equivale a una concesión sin restricciones.

Las identidades de servicio son independientes del rango de roles humanos. Un claim llamado
`service_role` no autentica por sí mismo a una máquina ni omite la política de recursos.
Solo un límite de autenticación de confianza puede establecer esa identidad.

## Preajuste de plataforma opcional y migración {#optional-platform-preset-and-migration}

El preajuste exporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` y `expandRoleSet`.

Sus rangos son `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security hereda únicamente de user; admin combina moderación y
seguridad. El claim retirado `boss` se expande a `user` por compatibilidad, pero no tiene
rango independiente ni capacidad de asignación. Los claims desconocidos pasan por la expansión
sin convertirse en roles asignables de la plataforma.

Las importaciones existentes de `titan-auth/access` siguen siendo compatibles. Las nuevas políticas compartidas de interfaz/servidor
deben importar `access/permissions` y `access/roles` o
`access/platform` directamente. El endurecimiento relevante es que los roles de objetivo desconocidos
son rechazados. Los roles de plataforma válidos existentes y los patrones de permisos conservan
su comportamiento. Mantén de forma intencional el modo explícito de Netron y el modo jerárquico de la aplicación
al migrar.

## Verificación y presupuesto de compilación {#verification-and-build-budget}

Ejecuta `pnpm --filter @omnitron-dev/access test` y
`pnpm --filter @omnitron-dev/access check:bundle` en el espacio de trabajo fuente.
La comprobación del paquete compila ESM para navegador, rechaza módulos de tiempo de ejecución externos y
preajustes de roles no deseados, y exige un presupuesto de 8 KiB minificados por cada entrada probada.
Con esbuild 0.28.2, el fixture de permission-checker ocupa 328 bytes minificados / 242
bytes gzip; el fixture de role-factory ocupa 1,651 / 797 bytes. Estos son fixtures
aislados, no tamaños de paquetes de aplicación ni mediciones de latencia.

La suite de regresión cubre jerarquías independientes, ciclos, nombres con forma de
prototipo, roles desconocidos, instantáneas inmutables y concordancia exhaustiva entre
la coincidencia compilada y la de una sola concesión en ambos modos. Las pruebas de consumidor también deben
cubrir la propiedad de inquilinos, la revocación de tokens/sesiones y la aplicación en base de datos.
