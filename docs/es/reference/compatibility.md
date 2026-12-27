---
id: "es/reference/compatibility"
slug: "/es/docs/reference/compatibility"
title: "Compatibilidad y estado"
description: "Requisitos del entorno de ejecución, límites de los paquetes, versionado y la distinción entre APIs implementadas y propuestas de diseño."
locale: "es"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Compatibilidad y estado {#compatibility-and-status}

El [índice de API](./api-index.mdx) registra una instantánea en Git de las exportaciones públicas. Comprueba el commit que allí se muestra con la compilación que utilizas. Para una instalación desde el registro, consulta las declaraciones incluidas y la etiqueta correspondiente a la versión exacta de tu paquete. Las [notas de la versión](../community/changelog.md) enlazan con las funcionalidades publicadas y sus guías.

| Superficie | Requisito o límite |
| --- | --- |
| Titan | Node.js 22 o superior, ESM |
| CLI y daemon de Omnitron | Node.js 22.14+ en 22.x, 23.6+ en 23.x o 24+ ([requisitos de instalación](../getting-started/installation.md#prerequisites)) |
| Espacio de trabajo desde el código fuente | pnpm 12.16.1; usa la versión indicada en el campo `packageManager` de la raíz |
| Aplicaciones TypeScript | Decoradores heredados y metadatos de decoradores; consulta la [guía de inicio rápido](../getting-started/quickstart.md) |
| RPC en navegador | `netron-browser`; HTTP y WebSocket, independiente del framework de interfaz de usuario |
| Integración con React | `netron-react` y Prism; consulta sus `peerDependencies` para las dependencias de React y de interfaz de usuario |
| Otros entornos de ejecución | Las [pruebas entre entornos de ejecución](../testing/cross-runtime.md) cubren paquetes seleccionados; no garantizan soporte del daemon en Bun o Deno |
| IPC del daemon | Sockets Unix; valida tu sistema operativo y destino de despliegue antes de adoptar el daemon |
| Aprovisionamiento de infraestructura | Docker para infraestructura respaldada por contenedores; [bare-metal](../deployment/bare-metal.md) tiene requisitos independientes |
| Sitio de documentación | Un consumidor independiente de Lumen con su propio manifiesto y versión de TypeScript; usa el puente canónico del SDK para código fuente no publicado y un bloqueo de registro para paquetes publicados |

## API implementada frente a diseño {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) y [Flujos de eventos](../omnitron/flows.md) incluyen flujos de trabajo que puedes usar en la versión 0.4.15. Las páginas marcadas como **Design proposal** o **Design RFC** describen garantías adicionales o comportamiento a nivel de aplicación. La [sección de autorización](../auth/index.md) incluye diseños de ese tipo; no es un interruptor que instale un sistema completo de permisos.

El daemon define los roles de operador `admin`, `operator` y `viewer`. El acceso se comprueba frente a la lista explícita de roles de cada método. Las credenciales del plano de control utilizan una identidad de servicio independiente. Consulta [Auth & RBAC](../omnitron/auth-rbac.md) para conocer los límites; las aplicaciones definen sus propios roles de usuario final.

## Versionado {#versioning}

Omnitron es previo a la versión 1.0. Una versión menor puede cambiar un contrato público. Antes de actualizar:

1. Lee el [registro de cambios](../community/changelog.md) y la guía de migración correspondiente.
2. Confirma en Git el archivo de bloqueo de paquetes y compila a partir de ese grafo exacto de dependencias.
3. Compila tanto el servidor como el cliente contra el contrato previsto.
4. Prueba una llamada RPC real, la autenticación y tu procedimiento de recuperación.
5. Conserva el artefacto de la aplicación anterior y un plan de recuperación de la base de datos.

Un tipo compartido detecta código incompatible durante la compilación. No puede evitar que un cliente más antiguo, ya desplegado, llame a un servidor más reciente. Planifica la compatibilidad hacia atrás o un despliegue coordinado para ese caso.

## Informar de un problema de compatibilidad {#reporting-a-compatibility-problem}

Incluye la versión del paquete, la versión de Node.js, el sistema operativo, el transporte, la configuración del compilador y una reproducción mínima en un [issue](https://github.com/omnitron-dev/omni/issues).
