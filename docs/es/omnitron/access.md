---
id: "es/omnitron/access"
slug: "/es/docs/omnitron/access"
title: "Acceso a Console"
description: "Roles humanos, permisos RPC efectivos, administración de cuentas y revocación compartidos por Console y la CLI."
locale: "es"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Acceso a Console {#console-access}

La página **Acceso** (`/access`) muestra los permisos de la cuenta actual. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. `omnitron access` invoca el mismo servicio `OmnitronAccess`. El servicio se ejecuta en un master con PostgreSQL y un servicio de auditoría.

## Una única política entre interfaces {#one-policy-across-interfaces}

El daemon publica métodos con metadatos `@Public({ auth: … })` de Titan. `OmnitronAccess.describe()` lee esos metadatos de los servicios registrados realmente en Netron y los evalúa con el validador de acceso y el gestor de autorización de Titan. El navegador recibe un catálogo de capacidades `service.method`; no mantiene una segunda matriz de roles a acciones.

| Rol | Uso previsto | Ejemplos |
| --- | --- | --- |
| `viewer` | Observar infraestructura | Estado, registros, métricas, salud e historial de despliegues |
| `operator` | Operar aplicaciones | Lecturas de viewer más ciclo de vida, despliegues y operaciones permitidas en nodos |
| `admin` | Administrar el plano de control | Acciones de operator más cuentas, configuración, secretos, terminales SSH y automatización de código arbitrario |

Las lecturas de trazas (`getTrace`, `queryTraces`, `getServiceMap`) permiten el acceso a usuarios viewer.
La ingesta de trazas (`ingestSpan`, `ingestBatch`) escribe datos de monitorización y requiere
`operator` o `admin`; el acceso de viewer no incluye el envío de telemetría.
Estos métodos RPC no otorgan acceso implícitamente a identidades de máquina.

Estos son los roles de daemon existentes, definidos mediante `@omnitron-dev/access/roles`. Los permisos exactos provienen de cada método RPC, no de este resumen. `service_role` es una identidad de máquina independiente y no puede asignarse a una cuenta humana.

El punto de entrada específico `@omnitron-dev/prism/auth` de Prism proporciona guardas sin importar formularios ni diseños de autenticación. Console restringe la navegación, el acceso a páginas, los controles de mutación y los diálogos mediante el catálogo. Se actualiza cada 15 segundos mientras está visible; una actualización fallida limpia los permisos efectivos hasta que la verificación tenga éxito. Un cambio de rol es aplicado por el servidor independientemente de este intervalo de actualización.

Un permiso del catálogo describe una regla a nivel de método. La propiedad de los recursos, las sesiones activas y otras comprobaciones siguen aplicándose durante la invocación. Las políticas dinámicas que requieren argumentos de llamada se marcan como **Condicional**, y la interfaz de usuario no las concede de forma especulativa. Un control oculto nunca sustituye a la autorización del servidor.

## Administrar cuentas {#manage-accounts}

En **Acceso → Cuentas de Console**, cree una cuenta con nombre y el rol adecuado menos privilegiado. De forma predeterminada, la creación asigna el rol viewer. Los nombres de usuario admiten de 1 a 128 letras, dígitos y `. _ @ + -`, comenzando por una letra o un dígito. La contraseña inicial y los cambios de contraseña posteriores utilizan la misma validación: al menos 15 caracteres Unicode y como máximo 256 bytes UTF-8. Los secretos nunca se incluyen en los listados de cuentas ni en los detalles de auditoría.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

En una terminal, `--password-stdin` abre un indicador oculto. Una tubería se lee hasta EOF. No incluya contraseñas en argumentos de shell ni en scripts bajo control de versiones. La creación de cuentas en el navegador requiere HTTPS, con una excepción para loopback en desarrollo local.

Las listas de cuentas contienen como máximo 100 entradas y un cursor de continuación. Utilice `omnitron access users --after <id>` para obtener la página siguiente. Se admite la opción global `--json`.

### Inicios de sesión simultáneos {#concurrent-sign-ins}

Los intentos fallidos de verificación de contraseña para una misma cuenta se acumulan en PostgreSQL incluso cuando llegan varias solicitudes a la vez. Una vez bloqueada, la cuenta rechaza nuevos inicios de sesión hasta el plazo límite registrado. Un inicio de sesión exitoso vuelve a comprobar el registro de contraseña actual, el bloqueo y el rol, y luego crea la sesión y reinicia el contador en una única transacción. Un fallo de la base de datos revierte ambas escrituras. La misma política se aplica cuando una solicitud de Console llega al servicio a través de HTTP o WebSocket.

## Cambiar roles y revocar sesiones {#change-roles-and-revoke-sessions}

Revise primero el rol actual y envíelo después como el valor previo esperado:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Los cambios de rol se serializan en PostgreSQL y vuelven a validar al actor dentro de la transacción. Un rol esperado obsoleto falla en lugar de sobrescribir el cambio de otro administrador. No se puede degradar al último administrador. Un administrador humano no puede cambiar su propio rol; utilice otro administrador. La CLI local exclusiva del propietario conserva su ruta de recuperación autorizada por el sistema operativo.

Al cambiar un rol se eliminan las sesiones de esa cuenta y se registra `account.role.change` en la misma transacción. Crear una cuenta registra `account.create`; la revocación explícita registra `account.sessions.revoke`. Si falla la inserción en la auditoría, la transacción se revierte. Consulte los eventos en **Auditoría** o con `omnitron audit --resource account`.

El registro de auditoría distingue entre un llamador humano o de CLI local (`user`), un par del plano de control (`service`) y trabajo autónomo del daemon (`system`). Un servicio conserva su ID de sujeto autenticado; tener un ID no lo convierte en humano. Console y la CLI muestran el tipo de servicio junto a ese ID. Las filas de auditoría existentes conservan su evidencia original y no se reetiquetan de forma retrospectiva.

Tras la confirmación, el daemon invalida los tokens en caché y retira la autoridad a los pares persistentes admitidos. Una validación que ya esté en curso no puede restaurar un permiso en caché después de la revocación. SSH comprueba la sesión activa en cada operación y durante su barrido de ciclo de vida de dos segundos. La cuenta vuelve a iniciar sesión para obtener su nuevo rol.

Cada invocación autenticada por HTTP, WebSocket y TCP también comprueba su identidad admitida. Los JWT humanos requieren una sesión activa en el master (`sid`); un rol firmado sin sesión es insuficiente. Un cambio de rol rechaza a un par existente en lugar de modificar sus permisos después de la puerta del método. Un JWT caducado debe renovarse aunque su socket permanezca conectado. Una interrupción del almacén de sesiones devuelve `503 SESSION_STORE_UNAVAILABLE`, no una revocación falsa.

Las suscripciones a eventos vuelven a comprobar la autoridad antes de cada entrega. Cada par tiene un envío en curso, como máximo 256 eventos en cola y 1 MiB de carga útil en cola; un evento individual está limitado a 256 KiB. Un fallo de autorización, un tiempo de espera agotado en la entrega o un desbordamiento cierra el flujo para que Console reanude el sondeo. Este es un flujo de notificaciones en vivo, no un diario de eventos reproducible; al reconectar se actualiza el estado autorizado.

La revocación finaliza las sesiones; no deshabilita la cuenta ni cambia su contraseña. El propietario puede volver a iniciar sesión. Al cambiar la propia contraseña se conserva la sesión del llamador y se revocan las demás. Cerrar sesión también invalida la autoridad en caché para la sesión afectada.

## Alcance y puntos de extensión {#scope-and-extension-points}

Los roles de Console rigen la administración de la infraestructura. Los usuarios de aplicación, las membresías de organización y las políticas específicas de inquilino pertenecen a la capa de acceso de la aplicación; véase [Autenticación y autorización](../auth/index.md). Seleccionar un proyecto en Console filtra el espacio de trabajo y **no** constituye un límite de seguridad entre inquilinos.

Esta versión gestiona los tres roles fijos del daemon. No añade edición de roles personalizados, permisos por proyecto, invitaciones, suspensión de cuentas, SSO, llaves de acceso (passkeys) ni registro de MFA. Los campos de segundo factor de la base de datos por sí solos no habilitan estos flujos. Añada dichas funciones a través de la política de acceso compartida y la autorización del servidor antes de exponer controles en Console.

## Activación {#activation}

Actualice el backend del master y Console como una sola versión. Antes de cambiar el
frontend servido, verifique `omnitron access show` frente al master reiniciado.
Un daemon anterior sin `OmnitronAccess` no puede proporcionar el catálogo de permisos;
la nueva interfaz de usuario entonces deniega el acceso en lugar de inventar permisos. Consulte el
[flujo de compilación de Console](./console.md#production-build) para validar activos en entorno de pruebas
sin reemplazar un frontend en ejecución.

## Implementación y validación {#implementation-and-validation}

La implementación se encuentra en `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` y `webapp/src/auth/access.tsx`. Los nuevos métodos públicos aparecen automáticamente en el catálogo; las nuevas acciones de la interfaz de usuario deben usar su permiso RPC tipado.

Las pruebas de integración ejercitan transacciones reales de PostgreSQL y autorización HTTP: límites de rol, ediciones obsoletas, protección del último administrador, reversión por fallo de auditoría y revocación de tokens en caché. Una prueba de regresión HTTP independiente verifica que los usuarios viewer pueden leer trazas pero no
ingestar spans ni lotes, y que las llamadas rechazadas nunca llegan al recolector.
Las pruebas de navegador cubren permisos pendientes, fallos de actualización, cambios de cuenta y aislamiento de viewer. Consulte [Espacio de trabajo SSH](./terminal.md) para conocer la propiedad y los límites específicos de la terminal.

## Automatización y futuros agentes {#automation-and-future-agents}

Los métodos de canalización de Xec requieren `admin`, incluidas las lecturas de definición e historial de ejecuciones. Una ejecución vuelve a validar la sesión humana y requiere una intención de auditoría duradera y la revisión de definición revisada. Los derechos de ciclo de vida de aplicaciones de un operador no otorgan ejecución arbitraria de shell. Véase [Automatización con Xec](./automation.md).

Las compilaciones de lanzamiento siguen el mismo límite: los operadores compilan código de proyecto registrado
usando su configuración declarada. Una fuente de SDK explícita o una anulación de entorno no vacía
requiere un administrador revalidado y una intención de auditoría duradera antes de su
ejecución. Ambas pueden cambiar qué herramientas de código se ejecutan. Los registros de auditoría incluyen únicamente
los nombres de las variables de entorno, no sus valores; la revocación durante la escritura de auditoría
impide que la compilación se inicie.

El servidor MCP local utiliza el socket Unix administrativo del propietario del daemon. La selección de herramientas en un cliente de agente no reduce esa autoridad subyacente. No es una identidad delegada. Los agentes integrados requieren un agente intermediario (broker), trabajadores aislados y permisos con alcance de recurso evaluados por esta misma capa de acceso; el [diseño de agentes](./agents.md) describe el límite y las pruebas de aceptación. Esa ruta delegada aún no está habilitada.
