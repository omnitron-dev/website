---
id: "es/omnitron/access"
slug: "/es/docs/omnitron/access"
title: "Acceso a Console"
description: "Roles humanos, permisos efectivos de RPC, administración de cuentas y revocación compartidos por Console y la CLI."
locale: "es"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Acceso a Console {#console-access}

La página **Acceso** (`/access`) muestra los permisos de la cuenta actual. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. `omnitron access` invoca el mismo servicio `OmnitronAccess`. El servicio se ejecuta en un maestro con PostgreSQL y un servicio de auditoría.

## Una sola política en todas las interfaces {#one-policy-across-interfaces}

El daemon publica métodos con metadatos `@Public({ auth: … })` de Titan. `OmnitronAccess.describe()` lee esos metadatos de los servicios registrados realmente en Netron y los evalúa con el validador de acceso y el gestor de autorizaciones de Titan. El navegador recibe un catálogo de capacidades `service.method`; no mantiene una segunda matriz de roles a acciones.

| Rol | Uso previsto | Ejemplos |
| --- | --- | --- |
| `viewer` | Observar la infraestructura | Estado, registros, métricas, salud e historial de despliegues |
| `operator` | Operar aplicaciones | Lecturas de viewer más ciclo de vida, despliegue y operaciones permitidas en nodos |
| `admin` | Administrar el plano de control | Acciones de operator más cuentas, configuración, secretos, terminales SSH y automatización de código arbitrario |

Las lecturas de trazas (`getTrace`, `queryTraces`, `getServiceMap`) permiten usuarios con rol viewer.
La ingesta de trazas (`ingestSpan`, `ingestBatch`) escribe datos de monitoreo y requiere
`operator` o `admin`; el acceso de viewer no incluye el envío de telemetría.
Estos métodos RPC no otorgan implícitamente acceso a identidades de máquina.

Estos son los roles existentes del daemon, definidos mediante `@omnitron-dev/access/roles`. Los permisos exactos provienen de cada método RPC, no de este resumen. `service_role` es una identidad de máquina independiente y no puede asignarse a una cuenta humana.

El punto de entrada específico `@omnitron-dev/prism/auth` de Prism proporciona guardias sin importar formularios ni diseños de autenticación. Console restringe la navegación, la entrada a páginas, los controles de mutación y los cuadros de diálogo usando el catálogo. Se actualiza cada 15 segundos mientras está visible; una actualización fallida borra los permisos efectivos hasta que la verificación tenga éxito. El servidor aplica un cambio de rol de forma independiente a este intervalo de actualización.

Un permiso del catálogo describe una regla a nivel de método. La propiedad de los recursos, las sesiones activas y otras comprobaciones siguen aplicándose durante la invocación. Las políticas dinámicas que necesitan argumentos de llamada se marcan como **Condicional**, y la interfaz de usuario no las otorga de forma especulativa. Un control oculto nunca reemplaza la autorización del servidor.

## Administrar cuentas {#manage-accounts}

En **Acceso → Cuentas de Console**, cree una cuenta con nombre asignándole el rol adecuado menos privilegiado. De forma predeterminada, la creación asigna el rol viewer. Los nombres de usuario admiten entre 1 y 128 letras, dígitos y `. _ @ + -`, comenzando con una letra o un dígito. La contraseña inicial y los cambios de contraseña posteriores utilizan la misma validación: al menos 15 caracteres Unicode y como máximo 256 bytes UTF-8. Los secretos nunca se incluyen en los listados de cuentas ni en los detalles de auditoría.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

En una terminal, `--password-stdin` abre un indicador oculto. Una tubería se lee hasta EOF. No incluya contraseñas en argumentos de shell ni en scripts guardados en el repositorio. La creación de cuentas en el navegador requiere HTTPS, con una excepción de loopback para el desarrollo local.

Las listas de cuentas contienen como máximo 100 entradas y un cursor de continuación. Use `omnitron access users --after <id>` para obtener la página siguiente. Se admite la opción global `--json`.

### Inicios de sesión simultáneos {#concurrent-sign-ins}

Las comprobaciones de contraseña fallidas para la misma cuenta se acumulan en PostgreSQL incluso cuando llegan varias solicitudes juntas. Una vez bloqueada, la cuenta rechaza nuevos inicios de sesión hasta el plazo registrado. Un inicio de sesión exitoso vuelve a comprobar el registro de contraseña actual, el bloqueo y el rol, luego crea la sesión y reinicia el contador en una sola transacción. Un fallo de la base de datos revierte ambas escrituras. Se aplica la misma política cuando una solicitud de Console llega al servicio mediante HTTP o WebSocket.

## Cambiar roles y revocar sesiones {#change-roles-and-revoke-sessions}

Revise primero el rol actual y luego envíelo como el valor anterior esperado:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Los cambios de rol se serializan en PostgreSQL y revalidan al actor dentro de la transacción. Un rol esperado obsoleto falla en lugar de sobrescribir el cambio de otro administrador. No se puede degradar al último administrador. Un administrador humano no puede cambiar su propio rol; utilice otro administrador. La CLI local exclusiva del propietario conserva su ruta de recuperación autorizada por el sistema operativo.

Cambiar un rol elimina las sesiones de esa cuenta y registra `account.role.change` en la misma transacción. Crear una cuenta registra `account.create`; la revocación explícita registra `account.sessions.revoke`. Si la inserción de auditoría falla, la transacción se revierte. Lea los eventos en **Auditoría** o con `omnitron audit --resource account`.

El registro de auditoría distingue entre un llamante humano o de CLI local (`user`), un par del plano de control (`service`) y trabajo autónomo del daemon (`system`). Un servicio conserva su ID de sujeto autenticado; tener un ID no lo convierte en un humano. Console y la CLI muestran el tipo de servicio junto a ese ID. Las filas de auditoría existentes conservan su evidencia original y no se reetiquetan de forma retrospectiva.

Después de confirmar la transacción, el daemon invalida los tokens en caché y retira la autoridad de los pares persistentes admitidos. Una validación que ya esté en curso no puede restaurar un permiso en caché después de la revocación. SSH comprueba la sesión activa en cada operación y durante su barrido de ciclo de vida de dos segundos. La cuenta vuelve a iniciar sesión para obtener su nuevo rol.

Cada invocación autenticada de HTTP, WebSocket y TCP también comprueba su identidad admitida. Los JWT humanos requieren una sesión maestra activa (`sid`); un rol firmado sin una sesión es insuficiente. Un cambio de rol rechaza a un par existente en lugar de cambiar sus permisos después de la puerta de método. Un JWT caducado debe renovarse incluso si su socket permanece conectado. Una interrupción del almacén de sesiones devuelve `503 SESSION_STORE_UNAVAILABLE`, no una revocación falsa.

Las suscripciones a eventos vuelven a comprobar la autoridad antes de cada entrega. Cada par tiene un envío en curso, como máximo 256 eventos en cola y 1 MiB de carga útil en cola; un evento individual está limitado a 256 KiB. Un fallo de autorización, un tiempo de espera de entrega agotado o un desbordamiento cierra el flujo para que Console reanude el sondeo. Se trata de un flujo de notificaciones en vivo, no de un diario de eventos reproducible; reconectar actualiza el estado autorizado.

La revocación finaliza las sesiones; no deshabilita una cuenta ni cambia su contraseña. El propietario puede volver a iniciar sesión. Cambiar la propia contraseña conserva la sesión del llamante y revoca las demás. Cerrar sesión también invalida la autoridad en caché de la sesión afectada.

## Alcance y puntos de extensión {#scope-and-extension-points}

Los roles de Console rigen la administración de la infraestructura. Los usuarios de la aplicación, las membresías de organizaciones y las políticas específicas de inquilinos pertenecen a la capa de acceso de la aplicación; consulte [Autenticación y autorización](../auth/index.md). Seleccionar un proyecto en Console filtra el espacio de trabajo y **no** constituye un límite de seguridad de inquilino.

Esta versión gestiona los tres roles fijos del daemon. No añade edición de roles personalizados, permisos por proyecto, invitaciones, suspensión de cuentas, SSO, claves de acceso (passkeys) de inicio de sesión generales de usuarios de Console ni inscripción de MFA (la recuperación del propietario de la instalación utiliza una ceremonia de clave de acceso comisionada aparte bajo `/auth/owner-recovery/enroll`; consulte [Recuperación del propietario de la instalación](./auth-rbac.md#installation-owner-recovery)). Los campos de segundo factor de la base de datos por sí solos no habilitan esos flujos. Agregue dichas funciones mediante la política de acceso compartida y la autorización del servidor antes de exponer controles en Console.

## Activación {#activation}

Actualice el backend maestro y Console como una única versión. Antes de cambiar el
frontend servido, verifique `omnitron access show` contra el maestro reiniciado.
Un daemon anterior sin `OmnitronAccess` no puede proporcionar el catálogo de permisos;
la nueva interfaz de usuario entonces deniega el acceso en lugar de inventar permisos. Consulte el
[flujo de compilación de Console](./console.md#production-build) para preparar activos de
validación sin reemplazar un frontend en ejecución.

## Implementación y validación {#implementation-and-validation}

La implementación se encuentra en `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` y `webapp/src/auth/access.tsx`. Los nuevos métodos públicos aparecen automáticamente en el catálogo; las nuevas acciones de la interfaz de usuario deben usar su permiso RPC tipado.

Las pruebas de integración ejercitan transacciones reales de PostgreSQL y autorización HTTP: límites de rol, ediciones obsoletas, protección del último administrador, reversión por fallo de auditoría y revocación de tokens en caché. Una prueba de regresión HTTP independiente verifica que los usuarios con rol viewer puedan leer trazas pero no
ingerir tramos o lotes, y que las llamadas rechazadas nunca lleguen al recopilador.
Las pruebas de navegador cubren permisos pendientes, actualización fallida, cambios de cuenta y aislamiento de viewer. Consulte [Espacio de trabajo SSH](./terminal.md) para conocer la propiedad y los límites específicos de la terminal.

## Automatización y agentes futuros {#automation-and-future-agents}

Los métodos de canalización de Xec requieren `admin`, incluidas las lecturas de definiciones e historial de ejecuciones. Una ejecución revalida la sesión humana y requiere una intención de auditoría duradera y la revisión de definición examinada. Los derechos de ciclo de vida de aplicaciones de un operador no otorgan ejecución arbitraria en shell. Consulte [Automatización con Xec](./automation.md).

Las compilaciones de lanzamiento siguen el mismo límite: los operadores compilan código de proyecto registrado
usando su configuración declarada. Una fuente de SDK explícita o una anulación de entorno
no vacía requiere un administrador revalidado y una intención de auditoría duradera antes de
la ejecución. Ambas pueden cambiar qué herramientas de código se ejecutan. Los registros de auditoría incluyen solo
los nombres de las variables de entorno, no sus valores; la revocación durante la escritura de auditoría
impide que la compilación comience.

El servidor MCP local utiliza el socket Unix administrativo del propietario del daemon. La selección de herramientas en un cliente de agente no reduce esa autoridad subyacente. No es una identidad delegada. Los agentes integrados requieren un agente intermediario (broker), trabajadores aislados y permisos con alcance de recurso evaluados por esta misma capa de acceso; el [diseño de agentes](./agents.md) describe el límite y las pruebas de aceptación. Esa ruta delegada aún no está habilitada.
