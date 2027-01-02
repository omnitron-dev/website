---
id: "es/reference/compatibility"
slug: "/es/docs/reference/compatibility"
title: "Compatibilidad y estado"
description: "Requisitos de tiempo de ejecución, límites de los paquetes, control de versiones y la distinción entre las API implementadas y las propuestas de diseño."
locale: "es"
canonicalId: "reference/compatibility"
canonicalSha256: "197194b997575c7c"
---

# Compatibilidad y estado {#compatibility-and-status}

El [índice de la API](./api-index.mdx) registra una instantánea de Git de las exportaciones públicas. Comprueba el commit que se muestra allí frente a la compilación que utilizas. Para una instalación desde el registro, consulta las declaraciones incluidas y la etiqueta correspondiente a la versión exacta de tu paquete. Las [notas de la versión](../community/changelog.md) enlazan con las funcionalidades publicadas y sus guías.

| Superficie | Requisito o límite |
| --- | --- |
| Titan | Node.js 22 o superior (Bun `>=1.2.0` opcional), ESM |
| Lumen, `titan-lumen`, `netron-react` y `testing` | Node.js 22.12 o superior (`>=22.12.0`) |
| CLI y daemon de Omnitron | Node.js 22.14+ en 22.x, 23.6+ en 23.x o 24+ ([requisitos de instalación](../getting-started/installation.md#prerequisites)) |
| Diario de trabajos de almacenamiento (`openStorageJournal`) | Host POSIX y `node:sqlite` de Node.js con `enableDefensive` y `StatementSync.prototype.iterate` (línea base probada: Node.js 24.13.0) |
| Espacio de trabajo del código fuente | pnpm 12.31.0; usa la versión del campo `packageManager` de la raíz |
| Aplicaciones TypeScript | Decoradores heredados y metadatos de decoradores; consulta la [guía de inicio rápido](../getting-started/quickstart.md) |
| RPC en el navegador | `netron-browser`; HTTP y WebSocket, independiente del framework de interfaz de usuario |
| Integración con React | `netron-react` y Prism; consulta sus `peerDependencies` para las dependencias de React y de interfaz de usuario |
| Otros entornos de ejecución | Las [pruebas entre entornos de ejecución](../testing/cross-runtime.md) cubren paquetes seleccionados; no establecen soporte para el daemon en Bun o Deno |
| IPC del daemon | Sockets Unix; valida tu sistema operativo y objetivo de despliegue antes de adoptar el daemon |
| Aprovisionamiento de infraestructura | Docker para infraestructura respaldada por contenedores; [bare-metal](../deployment/bare-metal.md) tiene requisitos independientes |
| Sitio de documentación | Un consumidor de Lumen independiente con su propio manifiesto y versión de TypeScript; usa el puente canónico del SDK para el código fuente sin publicar y un bloqueo del registro para los paquetes publicados |

## API implementada frente a diseño {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) y [Flujos de eventos](../omnitron/flows.md) incluyen flujos de trabajo disponibles desde la versión 0.4.15 (versión actual: `0.4.49`). Las páginas marcadas como **Propuesta de diseño** o **RFC de diseño** describen garantías adicionales o comportamiento a nivel de aplicación. La
[sección de autorización](../auth/index.md) incluye este tipo de diseños; no es
un interruptor que instale un sistema completo de permisos.

El daemon define los roles de operador `admin`, `operator` y `viewer`. El acceso se
comprueba frente a la lista explícita de roles de cada método. Las credenciales del plano de control
utilizan una identidad de servicio independiente. Consulta [Autenticación y RBAC](../omnitron/auth-rbac.md)
para conocer los límites; las aplicaciones definen sus propios roles de usuario final.

## Control de versiones {#versioning}

Omnitron se encuentra en fase previa a la versión 1.0. Una versión menor puede cambiar un contrato público.
Antes de actualizar:

1. Lee el [registro de cambios](../community/changelog.md) y la guía de migración correspondiente.
2. Confirma en el repositorio el archivo de bloqueo de paquetes y compila a partir de ese grafo de dependencias exacto.
3. Compila tanto el servidor como el cliente frente al contrato previsto.
4. Prueba una llamada RPC real, la autenticación y tu procedimiento de recuperación.
5. Conserva el artefacto anterior de la aplicación y un plan de recuperación de la base de datos.

Un tipo compartido detecta código incompatible durante la compilación. No puede
evitar que un cliente más antiguo, ya desplegado, llame a un servidor más reciente.
Planifica la compatibilidad hacia atrás o un despliegue coordinado para ese caso.

## Informar de un problema de compatibilidad {#reporting-a-compatibility-problem}

Incluye la versión del paquete, la versión de Node.js, el sistema operativo, el transporte,
la configuración del compilador y una reproducción mínima en un
[issue](https://github.com/omnitron-dev/omni/issues).
