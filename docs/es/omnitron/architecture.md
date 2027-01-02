---
sidebar_position: 2
id: "es/omnitron/architecture"
slug: "/es/docs/omnitron/architecture"
title: "Arquitectura"
description: "Guía ilustrada de un nodo Omnitron, su owner y guardian, la gestión de flotas privadas, los flujos de datos y los límites de actualización."
locale: "es"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Dentro de un nodo. En toda tu flota. {#inside-a-node-across-your-fleet}

Un **nodo** es una máquina que ejecuta una instancia de Omnitron. Un **stack** es un conjunto seleccionado de aplicaciones e infraestructura para un proyecto. Tu estación de trabajo puede gestionar sus propios stacks y nodos remotos; un servidor de gestión dedicado puede hacer lo mismo sin depender de un portátil abierto.

El plano de control pertenece a tu instalación. No se requiere ninguna nube operada por Omnitron entre tú y esas máquinas. Consulta [privacidad y propiedad](../foundations/privacy.md) para saber adónde van los datos operativos, y el [mapa de pila completa](../foundations/architecture.md) para ver cómo encajan Titan, Netron, Prism y Lumen alrededor del supervisor.

## Un nodo, tres funciones distintas {#component-map}

En **modo residente**, el backend acepta solicitudes de gestión, el owner supervisa las aplicaciones y el guardian supervisa al backend. Separar estas funciones permite que una actualización compatible del backend conserve los procesos de aplicación en ejecución.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

El cilindro de estado agrupa varios almacenes; no es una única transacción compartida. Cada componente es propietario de sus propios registros duraderos. Docker, PostgreSQL y los datos de las aplicaciones tienen sus propios ciclos de vida.

| Componente | Función en lenguaje sencillo | Lo que no significa |
| --- | --- | --- |
| **Backend** | Recibe comandos, verifica autoridad, gestiona proyectos, releases y diagnósticos | El proceso que debe ser el padre de cada aplicación |
| **Owner** | Mantiene los procesos de aplicación, workers, pools y observadores de desarrollo | Una cuenta de administrador o un propietario de proyecto |
| **Guardian** | Mantiene supervisada la generación de backend seleccionada y coordina su reemplazo | Una segunda máquina o un clúster de alta disponibilidad |
| **Gestor de servicios del SO** | Supervisa el owner y el guardian de forma independiente en el host | Protección contra la pérdida del host o de su disco |
| **Console** | Muestra observaciones del backend y envía solicitudes autorizadas | Una fuente independiente del estado de la aplicación |

El **modo acoplado** predeterminado mantiene la ejecución dentro del proceso del backend. No cuenta con el reemplazo de backend que preserva aplicaciones propio del modo residente. Habilitar inicialmente el modo residente requiere reiniciar las aplicaciones. Actualmente, la supervisión residente gestionada está orientada a macOS y Linux. Lee el [contrato de traspaso](./backend-handoff.md) antes de elegir una ruta de actualización.

## Explora los límites de fallo {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="es" />

Estos son escenarios explicativos, no una conexión en vivo con tus máquinas. Una conexión de control perdida significa **desconocido**, no detenido. Reemplazar el owner es una operación distinta de reemplazar solo el backend y requiere una ventana de mantenimiento de las aplicaciones.

## Lee la tarjeta de ejecución en Console {#console-execution-card}

Para una tarjeta como `Owner PID 12871 · epoch 134 · active`:

| Campo | Significado | Cómo usarlo |
| --- | --- | --- |
| **Owner PID** | El ID del proceso owner en esa máquina | Diagnosticar ese proceso; un PID por sí solo no es una identidad duradera |
| **Epoch** | Una generación de la concesión local de autoridad del owner/controlador | Distinguir una autoridad antigua de la concesión aceptada actualmente; no es una versión de paquete ni un contador de reinicios de la aplicación |
| **Active** | La fase de esa concesión de control de ejecución | No demuestra que todas las aplicaciones estén saludables |
| **Supervisión independiente del SO** | El owner y el guardian tienen una supervisión de servicio independiente en el host | Un reinicio del backend no tiene por qué derribar el árbol de procesos de la aplicación |
| **Guardian PID** | El proceso local que supervisa las generaciones del backend | Diagnosticar la supervisión del backend por separado de la supervisión de aplicaciones |
| **Última observación del owner** | Cuándo obtuvo el backend por última vez una observación del owner | Evaluar la actualidad de los datos; una observación desactualizada no es evidencia de que los procesos se hayan detenido |

Los nombres de aplicaciones y stacks los eligen sus proyectos. No son roles adicionales en este diagrama. El estado de salud de la aplicación, la confirmación de la release y la conectividad del controlador son observaciones independientes.

## De una estación de trabajo a una flota privada {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Estas son opciones de ubicación, no una instrucción para crear dos controladores en competencia. Elige una topología de controlador y una política de autoridad. Un controlador en una DMZ necesita rutas de firewall explícitas hacia sus nodos inscritos; colocar un host en una DMZ no crea por sí mismo un límite de seguridad.

**Fleet** proporciona el inventario y las operaciones remotas. La **coordinación de clúster** proporciona opcionalmente un arrendamiento de autoridad respaldado por PostgreSQL. Ninguno de los dos mueve automáticamente una base de datos, migra procesos en ejecución a otro host ni hace que todas las operaciones sean seguras ante una partición de red. Cada operación necesita comprobaciones de autoridad en el lado receptor y un resultado observado. La [guía de clúster](./cluster.md) describe los contratos implementados.

Cerrar un navegador o perder la conexión de una estación de trabajo no detiene por sí solo las aplicaciones residentes en un nodo remoto. La gestión y las observaciones en vivo necesitan que la conexión regrese. Las aplicaciones también siguen sujetas a sus propias dependencias de datos y de red.

## Sigue una solicitud de lanzamiento {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

El orquestador resuelve el grafo de aplicaciones seleccionado y lanza sus procesos. El modo de desarrollo puede compilar el código fuente y observar cambios; una release seleccionada ejecuta su artefacto retenido. Un fork exitoso, una sonda de salud aprobada y una release confirmada son afirmaciones distintas. Utiliza las observaciones resultantes en lugar de dar por hecho que un comando enviado equivale a un éxito.

## Conexiones al nodo {#the-three-planes}

Netron proporciona los contratos RPC. Los transportes y la identidad del llamante determinan cómo llega un cliente a ellos; un servicio RPC de aplicación y la API de gestión tienen límites de autoridad separados.

### Socket de gestión local {#1-management-plane--unixomnitrondaemonsock}

La ruta de gestión local suele ser `~/.omnitron/daemon.sock`. Sus permisos del sistema de archivos restringen el acceso a la cuenta de la instancia. El acceso al socket local es privilegiado; no lo compartas con un proceso no confiable simplemente porque ese proceso sea local.

### RPC remoto {#2-public-tcp-plane--tcp00009700}

El listener TCP configurado atiende a clientes remotos autenticados. Cuando se omite `host`, `effectiveBindHost()` usa `127.0.0.1` de forma predeterminada para `master` (el rol predeterminado) y `0.0.0.0` para `slave`; un despliegue remoto utilizable requiere un listener y una política de red intencionales. La autenticación RPC no es cifrado de transporte: configura la red o el transporte seguro apropiado para el despliegue.

### RPC desde el navegador {#3-http--ws-plane--http00009800}

En la configuración estándar de Console alojada, nginx sirve el paquete web y hace de proxy de las solicitudes HTTP y WebSocket de Netron hacia el backend. Con `httpPort: 9800`, la Console pública está en `9800` y los puertos puente del backend son `9801` y `9802`. Usa la [guía de configuración](./configuration.md) para el host y los puertos seleccionados; estos números no prescriben la exposición pública en Internet.

### Autenticación y roles {#auth-model--three-roles}

Los roles `viewer`, `operator` y `admin` del daemon controlan los métodos de gestión. Los endpoints de autenticación tienen su propia política. Se aplican las mismas comprobaciones del backend tanto si la solicitud se origina en la CLI, en Console o en un adaptador de agente. Consulta [autenticación y RBAC](./auth-rbac.md).

## Iniciar, reemplazar y recuperar {#daemon-lifecycle}

Un inicio residente establece el owner, el guardian y el backend seleccionado, reconcilia la intención persistente del proyecto y observa las aplicaciones. Un traspaso compatible del backend verifica al candidato, registra un punto de control, transfiere el control y verifica la recuperación mientras el owner permanece activo.

Una **actualización del owner** detiene y vuelve a crear el host de ejecución de aplicaciones. Su plan debe nombrar los stacks a reiniciar, los que deben permanecer detenidos, la infraestructura a conservar y los artefactos previos necesarios para la recuperación. Un rollback del backend no puede deshacer una migración de base de datos de una aplicación. Un fallo completo del host requiere restaurar el host y sus datos duraderos, no solo volver a conectar Console.

### Identidad de procesos {#pid-manager}

Los archivos PID y los registros privados de tiempo de ejecución identifican los procesos locales. Las operaciones también se vinculan a la identidad del owner, a la generación de autoridad y a la evidencia en tiempo de ejecución. Un PID reutilizado no debe tratarse como prueba de que el proceso anterior sobrevivió.

### Estado persistente {#state-store--statejson}

El estado de control está respaldado por SQLite. El archivo `data/daemon-state.db` del backend almacena los registros y la intención; la ejecución residente tiene su propio `execution/state.db`. El selector de tiempo de ejecución tiene un `runtime/state.db` independiente. La entrega de registros utiliza diarios separados. La antigua configuración `state.json` es una ruta de importación para estado heredado, no el modelo de almacenamiento autoritativo actual.

La intención persistida indica qué debería ejecutarse. Las observaciones de procesos indican qué se vio realmente. Una observación guardada no puede demostrar que un proceso siga vivo ahora. No borres el estado de control para resolver un resultado desconocido.

### Tareas programadas {#daemon-scheduler}

Los diagnósticos programados, las copias de seguridad y la reconciliación tienen sus propios costes de ejecución y de recursos. La admisión de actualizaciones comprueba las operaciones pendientes antes de retirar su controlador. El trabajo de larga duración necesita una ejecución acotada y un resultado registrado; un temporizador periódico por sí solo no constituye una programación duradera.

## La infraestructura mantiene un ciclo de vida separado {#infrastructure-subsystem}

El backend resuelve los recursos declarados y llama a su proveedor de infraestructura. Docker gestiona contenedores y volúmenes; una base de datos gestiona sus propios registros duraderos. El owner de aplicaciones gestiona la ejecución de las aplicaciones.

Un reinicio de aplicación revisado puede conservar los contenedores y datos existentes. Un cambio en la declaración de infraestructura puede requerir una actualización de contenedor por separado. Verifica la identidad nativa del recurso, la retención de volúmenes y la recuperación de copias de seguridad en el plan en lugar de asumir que todos los reinicios tienen el mismo efecto. Consulta [infraestructura](./infrastructure.md) y [preparación de releases](./release-readiness.md).

## Servicios de operador y Console {#built-in-rpc-services}

Los servicios de proyecto, release, copia de seguridad, archivos, terminal y monitorización exponen operaciones del backend con alcance definido. La [referencia de servicios](./services-reference.md) enumera sus contratos de métodos; la disponibilidad depende del rol y la configuración del daemon.

### Alojamiento de Console {#webapp-host}

Console es un cliente Prism/React. Su frontend puede reemplazarse de forma independiente de una release de aplicación, pero el contrato entre frontend y backend debe seguir siendo compatible. Sus tablas y tarjetas de salud muestran observaciones del backend, incluido si dichas observaciones están actualizadas.

## Sigue los datos operativos {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Los consumidores de entrega confirman su propio progreso. Los registros deben permanecer hasta que los consumidores requeridos confirmen la entrega. Por lo tanto, un recolector desconectado puede dejar trabajo acumulado y consumir espacio en disco. Se trata de datos operativos bajo tu política de almacenamiento, no de un flujo de analítica obligatorio de proveedor.

### Métricas {#data-flow--metrics-aggregation}

Las observaciones de procesos entran en el historial local y en una bandeja de salida de replicación. El controlador extrae los registros pendientes y persiste el historial resultante. Un gráfico debe distinguir las muestras faltantes de un cero saludable. La [guía de observabilidad](./observability.md) cubre la recolección, la retención y los diagnósticos de almacenamiento.

### Autoridad del clúster {#data-flow--leader-election-cluster-mode}

Cuando está habilitado, PostgreSQL serializa la adquisición y renovación del arrendamiento del controlador. Su epoch pertenece a la autoridad del clúster y es distinto del epoch local del owner mostrado en Console. Los receptores compatibles validan la autoridad antes de ejecutar efectos protegidos. Esto no es un quórum de consenso independiente ni una garantía general de conmutación por error automática. Consulta [autoridad y cercado de efectos](./cluster.md#authority-and-effect-fencing).

### Almacenamiento de control y almacenamiento de aplicaciones {#database-and-diagnostics-boundaries}

Una base de datos del plano de control almacena operaciones y observaciones. Una base de datos de aplicación almacena los registros de esa aplicación. Selecciona el proyecto y el stack al diagnosticar una base de datos; una base de datos del controlador en verde no establece que la base de datos de un proyecto sea accesible, esté saludable o tenga copia de seguridad.

## Integra todas las piezas {#putting-it-together}

Comienza con la [configuración](./configuration.md) y el [modelo de proyecto/stack](./projects.md), y luego elige un [flujo de trabajo de releases](./releases.md). Usa [reemplazo del backend](./backend-handoff.md) para las actualizaciones del controlador y su procedimiento separado de transición del owner cuando deba cambiar el host de ejecución. El [diseño del plano de control resiliente](./resilient-control-plane.md) marca explícitamente las propuestas y las brechas de capacidad; no es una lista de garantías ya proporcionadas por cada instalación.
