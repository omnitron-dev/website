---
id: "es/foundations/privacy"
slug: "/es/docs/foundations/privacy"
title: "Privacidad y propiedad"
description: "Una plataforma full-stack autoalojada: dónde viven tu código, datos operativos, credenciales y plano de control, y qué conexiones eliges."
locale: "es"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Tu sistema. Tu límite. {#your-system-your-boundary}

Omnitron existe para quienes desean construir y operar un sistema completo
sin ceder su plano de control ni sus datos operativos a un proveedor de software.
Tú eliges las máquinas, el almacenamiento, la red y las personas que pueden administrarlo.
El plano de control se ejecuta en tu infraestructura. Al instalar el SDK, tu gestor de paquetes envía solicitudes de paquetes al [registro de Omnitron](../getting-started/package-registry.md). Las descargas son públicas. Mantén las credenciales de publicación separadas de los entornos de instalación y ejecución.

Esta es la razón de ser de la pila completa. **Titan** ejecuta la lógica de la aplicación,
**Netron** la conecta, **Prism** construye su interfaz, **Lumen** publica su
conocimiento y el **supervisor de Omnitron** opera sus procesos e
infraestructura. El mismo sistema puede ejecutarse en una máquina de desarrollo, servidores
privados o máquinas en la nube que tú administres. La elección del alojamiento sigue siendo tuya.

## La privacidad es un límite arquitectónico {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

La telemetría operativa integrada está destinada a **tus operadores**: registros
de aplicación, mediciones de procesos e historial de despliegues. El retransmisor local escribe en
el recopilador de registros de Omnitron configurado. La replicación de flota envía registros a tu
controlador configurado. Estas rutas no requieren una cuenta de analítica de producto
ni un endpoint de recopilación operado por Omnitron.

El autoalojamiento hace que este límite sea inspeccionable; no mantiene automáticamente
privada cada aplicación. El código de tu aplicación, las integraciones, el proveedor de
alojamiento y la política de red determinan el resto de sus flujos de datos.

## Conoce adónde va cada tipo de dato {#know-where-each-kind-of-data-goes}

| Datos | Propietario y destino | Qué decides |
| --- | --- | --- |
| Registros y archivos multimedia de la aplicación | La base de datos y el almacenamiento de objetos de tu aplicación | Acceso, retención, cifrado y copias de seguridad |
| Salida stdout, stderr y eventos del ciclo de vida de la aplicación | Diario de entrega local, almacenamiento de registros configurado y replicación de flota opcional | Qué emite la aplicación, quién puede leerlo y cuánto tiempo se conserva |
| Métricas de procesos e historial de control | Almacenamiento del nodo y la base de datos del controlador configurada | Pertenencia a la flota, acceso y retención |
| Código fuente y artefactos de lanzamiento | Árboles de trabajo, directorios de ejecución instalados y almacenamiento de lanzamientos configurado | Registro, máquinas de compilación, acceso a artefactos y selección de lanzamientos |
| Copias de seguridad | El destino seleccionado en tu configuración de copias de seguridad | Programación, retención, acceso de recuperación y eliminación |
| Credenciales | El proveedor de secretos configurado y las credenciales necesarias para los procesos autorizados | Proveedor, claves, rotación y acceso de procesos |
| Búsqueda de documentación | El índice de búsqueda estático en el navegador del lector | Qué contenido se publica; el contenido privado debe excluirse antes de la publicación |

Los registros operativos pueden contener datos sensibles. Un destino privado no
hace que sea seguro registrar una contraseña. Limita la captura en el origen y concede acceso de
diagnóstico de forma deliberada. Consulta [observabilidad](../omnitron/observability.md),
[secretos](../omnitron/cli.md#secrets-encrypted-at-rest) y [copias de seguridad](../omnitron/cli.md#backups).

## Las conexiones forman parte del diseño {#connections-are-part-of-the-design}

Ejecutar el plano de control no requiere contacto con una nube de Omnitron.
Otras conexiones tienen propósitos específicos:

- **Instalación y aprovisionamiento**: pueden descargar paquetes, Node.js, código fuente o
  imágenes de contenedor desde los registros configurados y los servicios de distribución
  ascendentes. Un entorno de ejecución autoalojado no es lo mismo que un instalador sin conexión.
- **Administración remota**: se conecta a los nodos que registras. La identidad de host SSH
  y la autoridad RPC son comprobaciones independientes. Un inicio de sesión SSH exitoso por sí solo no
  autoriza todas las operaciones en Console.
- **Observabilidad de flota**: conecta los nodos con el controlador y el almacenamiento que
  configuras. Un controlador puede ser una estación de trabajo o un servidor en una red de
  gestión; su ubicación no viene impuesta por el proveedor de software.
- **Integraciones opcionales**: pueden contactar con servicios externos de correo, almacenamiento, monitorización o
  aplicación cuando están configuradas. Revisa sus destinos como parte de
  tu propio despliegue.

Este manual sirve sus fuentes tipográficas y su índice de búsqueda junto con el sitio. La búsqueda se ejecuta
localmente. Seguir un enlace de código fuente externo abandona el sitio, y abrir un
ejemplo de mapa puede contactar con el proveedor de teselas seleccionado por ese ejemplo. El alojamiento
estático también tiene su propia política de registros de acceso.

## El control debe rendir cuentas {#control-must-remain-accountable}

La privacidad, la seguridad y la fiabilidad abordan preguntas diferentes:

| Pregunta | Mecanismo |
| --- | --- |
| ¿Quién recibe los datos? | Destinos de almacenamiento y de red explícitos bajo tu control |
| ¿Quién puede modificar el sistema? | RPC autenticado, roles de operador, sockets locales privados e identidades de nodo de confianza |
| ¿Qué modificó realmente una operación? | Planes con ámbito definido, revisiones registradas, identidades de lanzamiento y recibos de operación |
| ¿Qué sobrevive a una interrupción del plano de control? | En modo residente, propiedad independiente de la aplicación, diarios duraderos y recuperación supervisada del backend |
| ¿Cómo nos recuperamos de una actualización? | Artefactos retenidos, reversión revisada y disponibilidad observada; las migraciones de datos de aplicación necesitan su propio plan de recuperación |

La CLI, Console y las integraciones de agentes utilizan los mismos servicios de backend. Un agente
debe recibir la autoridad adecuada para su tarea. Conectar un agente o
usar RPC tipado no hace que sus instrucciones sean fiables ni que sus acciones sean
infalibles. El [modelo de acceso](../omnitron/auth-rbac.md) y los
[ámbitos de operación](../omnitron/projects.md) definen los límites concretos.

## Pila completa, sin adopción obligatoria de cada capa {#full-stack-without-mandatory-adoption-of-every-layer}

Usa la plataforma completa cuando quieras una ruta coherente desde el código de la
aplicación hasta la operación. Usa paquetes individuales cuando resuelvan un problema más acotado:
un servicio Titan puede ejecutarse directamente bajo Node.js, y un manual de Lumen puede servirse
como archivos estáticos. El supervisor es opcional para esos usos.

La plataforma utiliza dependencias de código abierto y recursos del sistema; no
pretende eliminar la cadena de suministro de software ni la necesidad de asegurar el host.
Su responsabilidad es hacer que sus propios límites sean explícitos y revisables.
El [mapa de la pila completa](./architecture.md) muestra cómo encajan los paquetes entre sí;
[dentro de un nodo](../omnitron/architecture.md) muestra dónde viven el control y la ejecución.
