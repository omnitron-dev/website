---
id: "es/omnitron/studio"
slug: "/es/docs/omnitron/studio"
title: "Agent Studio y automatización"
description: "Crea un equipo con un modelo líder, conecta adaptadores locales, comparte trabajo y revisa propuestas de automatización en vivo en el editor de flujos."
locale: "es"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio y automatización {#agent-studio-and-automation}

:::info{title="Disponibilidad"}
Omnitron 0.4.15 incluye salas de equipo, conectores de suscripción locales, el editor visual de flujos y plantillas iniciales de proyecto que puedes revisar antes de crearlos. La delegación de agentes entre controladores, los clientes móviles nativos y las operaciones de dispositivos son objetivos de diseño. [Notas de la versión](../community/changelog.md)
:::

El punto de entrada `@omnitron-dev/omnitron/studio/mcp` expone `openStudioMcp` para un endpoint de herramientas local con alcance limitado al turno. El conector proporciona la función de invocación y la señal de cancelación. La sala y su turno delegado determinan qué solicitudes están autorizadas. [Índice de la API](../reference/api-index.mdx)

## Trabajar con un equipo {#team-room}

Abre **Agent Studio → Nuevo equipo** en el espacio de trabajo del proyecto. Asigna un nombre a la sala. Selecciona un líder con compatibilidad para herramientas de sala y elige qué otros proveedores pueden participar. Establece un número máximo de miembros, un límite de delegaciones y un nivel de costo. Puedes inspeccionar el equipo vacío antes de enviar el primer mensaje.

Conecta un adaptador instalado con `omnitron studio connect <project> --account <id> --provider <name>`. Studio muestra el comando para la cuenta y el espacio de trabajo seleccionados. Ejecuta `omnitron studio doctor` en el controlador para inspeccionar su disponibilidad. Codex y las instalaciones compatibles de Claude Code con sesión iniciada pueden liderar una sala. Antigravity puede completar una asignación usando su adaptador estricto sin interfaz gráfica. La comprobación integrada de Kimi informa si hay una instalación disponible. Ejecutar Kimi en una sala requiere un conector calificado para esa instalación.

Para conectar tu propio servicio de inferencia, ejecuta un conector en el controlador bajo la autoridad de su administrador. El conector llama a `OmnitronStudio.connectAdapter` y anuncia sus modelos para una cuenta de Console y un proyecto bajo un nombre como `example.org/research`. Selecciónalo como líder cuando proporcione herramientas de sala, o habilítalo en **Límites del equipo → Adaptadores permitidos** antes de asignarle trabajo. Los equipos existentes conservan sus proveedores aprobados a medida que llegan nuevos conectores.

| Qué quieres hacer | Dónde hacerlo | Qué puedes verificar |
| --- | --- | --- |
| Enviar una pregunta a un miembro | Selecciona el destinatario en **Chat** | El registro indica el remitente, el destinatario y el resultado del proveedor |
| Dividir el trabajo entre dos modelos | **Miembros → Agregar miembro**, luego **Tareas**, o pide al líder que delegue | Asignaciones independientes, estado y resultados devueltos |
| Conservar una restricción acordada | **Memoria → Agregar nota** | Autor y revisión, incluido un conflicto si alguien editó la nota primero |
| Convertir una sugerencia en una automatización | **Flujos → Abrir en el editor de flujos** | Espacio de trabajo original, grafo editable, evento de ejemplo y entregas propuestas |

Un líder puede inspeccionar los catálogos de modelos conectados y pedir al controlador que incorpore a un especialista calificado. La elección del modelo respeta los límites de proveedor y precio de la sala. El nombre del modelo anunciado por un conector por sí solo no proporciona información sobre su costo ni su capacidad. Cuando los trabajadores asignados terminan, sus resultados quedan disponibles para que el líder realice una síntesis en su conversación original con el proveedor.

Los compañeros de equipo pueden leer los turnos y las notas compartidos explícitamente. Las suscripciones locales, las conversaciones con los proveedores y la sesión del operador permanecen privadas. Para entregar una propuesta a otro administrador, elige **Enviar para revisión del administrador** en la sala y copia el enlace de revisión. Este abre el grafo compartido en el espacio de trabajo del proyecto. El administrador puede inspeccionar sus parámetros y efectos de ejemplo antes de activarlo. [Construir un flujo de espacio en disco](./flows.md)

### CLI de conectores locales, política de modelos y adaptadores personalizados {#studio-cli-and-model-policy}

Inspecciona las CLI de proveedores instaladas y conecta un adaptador de suscripción local desde el host del controlador:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Límites de concurrencia y carga útil:** `--jobs` acepta `1–8` turnos simultáneos
  (por defecto `1` activo y `16` en cola). Los mensajes individuales y los fragmentos de texto
  adjuntos están limitados a `32 KiB`. Los turnos interrumpidos exponen controles explícitos:
  **Detener turno**, **Reintentar la misma solicitud** y **Retirar solicitud**.
- **Responsabilidades y política de selección de modelos:** cada asignación de Studio
  declara una responsabilidad — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) u `operator` (`general`/`reasoning`).
  Estas determinan el entregable esperado (`analysis`, `patch`, `review`,
  `runbook`) y nunca reemplazan al RBAC de Omnitron. Los helpers compartidos seguros para navegador
  exportados desde `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  requieren un techo explícito de `maxPrice` o `maxCostTier` para la selección
  automática, desempatan por ID de modelo en orden de puntos de código, conservan como `null`
  (nunca `0`) los contadores faltantes de tokens o cargos, y rechazan el respaldo silencioso al reintentar.
- **Adaptadores de proveedor personalizados:** un proceso local de administrador se conecta mediante
  `UnixSocketTransport`, anuncia hasta `32` catálogos por cuenta bajo un ID de proveedor
  con espacio de nombres (como `example.org/research`) y ejecuta el ciclo
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` en `OmnitronStudio`, sirviendo herramientas con alcance al turno mediante
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Probar Agent Studio {#try-agent-studio}

1. Abre **Espacio de trabajo → Agent Studio** como operador o administrador. Selecciona Codex o Antigravity. En **Detalles de conexión**, copia el comando de conexión y ejecútalo en el host del daemon como el usuario del sistema operativo propietario de la suscripción. Deja ese proceso en ejecución.
2. Elige **Planificar un proyecto** en el espacio de trabajo del sistema. Describe el trabajo y un resultado que puedas observar. Por ejemplo: «Registrar el resultado de una comprobación local para poder inspeccionarlo mañana». El analista solicita los detalles faltantes, como si la comprobación se ejecuta bajo demanda o necesita un servicio residente.
3. Abre **Revisar plantilla inicial del proyecto** cuando la recomendación esté lista. El formulario muestra el destino del espacio de trabajo, las dependencias exactas, los comandos, los efectos y los archivos de código fuente. Puedes cambiar cualquier selección. El servidor genera una nueva revisión cuando cambia el plan.
4. Un administrador puede seleccionar **Crear proyecto** para escribir y registrar los archivos revisados. El README generado incluye los comandos de instalación y primera ejecución. El mismo formulario está disponible directamente en **Proyectos**.

Para un proyecto ya registrado, selecciona su espacio de trabajo y abre una conversación allí. El conector descubre los modelos desde la CLI del proveedor instalada. Elige un modelo explícitamente o proporciona una política calificada para el enrutamiento automático según la tarea y el presupuesto. Cada turno completado registra el recuento de tokens que informa el proveedor. Un directorio de trabajo temporal privado separa la conversación de los archivos del proyecto. **Adjuntar texto** agrega el texto seleccionado al prompt editable. El proveedor recibe el texto enviado a través de la cuenta del suscriptor.

[Elegir entre Xec, Kysera y un servicio](./projects.md#choose-a-project) explica exactamente qué ejecuta cada plantilla inicial.

## Enviar un flujo a otro controlador para su revisión {#peer-flow-review}

Omnitron 0.4.15 incluye este flujo de trabajo. Ambos controladores deben alojar **Flujos**, y el controlador remitente debe haber inscrito al receptor y aprobado su clave SSH de host.

La transferencia acepta grafos guardados de hasta 64 KiB que contengan nodos de **Entrada manual** y **Notificación local**. Comparte el nombre del flujo, los nodos, el texto de notificación y las conexiones. Los mensajes de Studio, la memoria y las credenciales de proveedores permanecen en el controlador de origen. Para una propuesta privada de Studio, usa primero **Enviar para revisión del administrador** para que un administrador local pueda abrir la revisión guardada.

1. **Administrador remitente.** Abre el flujo guardado en su proyecto y elige **Compartir con un controlador**. Selecciona el nodo receptor, revisa el grafo y luego elige **Preparar oferta pública**. Entrega la oferta pública al administrador receptor a través de tu canal establecido.
2. **Administrador receptor.** Abre **Flujos** en el proyecto con el mismo nombre y selecciona el mismo stack si el origen utiliza uno. Elige **Recibir un flujo**, pega la oferta y verifica el ID de transferencia, el registro de origen y el resumen criptográfico del grafo con el remitente. Elige **Emitir invitación** y devuelve la invitación pública. Es válida durante diez minutos y puede retirarse con **Revocar invitación** hasta que llegue el borrador.
3. **Administrador remitente.** Pega la invitación, verifica el registro receptor y elige **Enviar grafo revisado**. El remitente verifica la instalación emisora en la conexión autenticada de Netron antes de enviar el grafo cifrado. Cada lado comprueba su propio registro de proyecto.
4. **Administrador receptor.** Usa la oferta original con **Comprobar transferencia entrante** y luego **Abrir borrador recibido**. El destino registra juntos un borrador inactivo y su comprobante. Previsualiza el grafo y aprueba la activación por separado bajo una sesión local. Cada controlador ahora puede editar y operar su propia copia de forma independiente.

Si la respuesta se pierde, vuelve a abrir el flujo guardado original, selecciona el mismo nodo, pega la invitación original y elige **Comprobar comprobante**. Una vez aceptada, una transferencia devuelve su primer ID de borrador de destino y revisión a través de reinicios, vencimientos de la invitación y ediciones posteriores. Si la entrega aún no está confirmada, conserva la invitación original para la siguiente comprobación. Una invitación no utilizada revocada o vencida requiere una nueva oferta.

## Flujos de trabajo y sus límites actuales {#the-everyday-experience}

| Flujo de trabajo | Disponible en 0.4.15 | Qué falta por implementar |
| --- | --- | --- |
| Iniciar un proyecto | Analizar requisitos, inspeccionar los archivos y dependencias de la plantilla inicial y aprobar la creación en Proyectos | Ediciones del agente en una copia de trabajo aislada con aceptación independiente |
| Cambiar un proyecto existente | Abrir su sala de Studio, adjuntar texto seleccionado, asignar un revisor y registrar el resultado | Aplicar el parche propuesto por un agente al árbol de trabajo |
| Automatizar una operación | Dibujar un grafo, previsualizar un ejemplo, revisar la revisión y seguir los comprobantes de entrega | Editar y activar el grafo de otro controlador desde el mismo editor |
| Observar una malla | Seleccionar un nodo inscrito y un punto de montaje, observar el espacio libre e inspeccionar brechas tras reconectarse | Reproducir muestras que nunca fueron recibidas por el controlador de monitoreo |
| Trabajar desde un teléfono | Usar la Console adaptable para seguir tareas y revisar propuestas | Clientes móviles nativos y operaciones de dispositivos con consentimiento |

## Fundamentos y trabajo pendiente {#implementation-baseline}

Revisado frente a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
y [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
el 16 de noviembre de 2026. La tabla describe esa implementación histórica. Los recorridos anteriores describen las salas de equipo, el MCP con alcance de turno y la bandeja de entrada de flujo persistente publicados posteriormente.

| Implementación existente | Reutilización | Brecha antes de poder publicar este diseño |
| --- | --- | --- |
| [PipelineService de Omnitron](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) y Xec Pipeline | Validación de grafos, ejecución, cancelación, comprobaciones de revisión y registros de ejecución | Solo disparadores manuales; el reinicio marca el trabajo inconcluso como interrumpido; no es un motor de flujos de trabajo arbitrarios durable |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Paso de datos, ordenamiento de dependencias y ámbitos de comandos propios | El estado de las tareas se mantiene en memoria; los callbacks de JavaScript no son reproducibles automáticamente |
| Operaciones de lanzamiento y respaldo de Omnitron | Planes acotados, identidades de artefactos, diarios de operaciones seleccionadas y reconciliación | Sin contrato universal de exactamente una vez para efectos externos arbitrarios |
| Netron, Titan y Access | Primitivas de comunicación, ciclo de vida, entidad principal y políticas | Delegación de agentes con alcance de ejecución y aplicación en cada límite de herramienta |
| [Puente MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Herramientas locales existentes del operador | El ciclo de vida del protocolo, la validación, la cancelación y la concurrencia acotada necesitan calificación antes de usarse como un intermediario de agentes restringido |
| Prism y Lumen | UI compartida, documentación interactiva, búsqueda local y publicación estática | Renderizadores móviles nativos y creación visual para operaciones de flujo de trabajo adicionales |

El puente MCP en esa revisión anuncia un protocolo y una versión anteriores fijos, envía
la notificación de inicialización por sí mismo e ignora las notificaciones de cancelación.
El acceso local existente del operador no debe representarse como una identidad de agente
en entorno aislado (sandbox). El [diseño de seguridad de agentes](./agents.md) sigue siendo la autoridad para
la delegación y el aislamiento; este documento añade semántica de creación, federación y flujo de trabajo
sin definir un segundo sistema de permisos.

## Referencias de coordinación y automatización {#reference-systems}

| Referencia | Aporte de diseño útil | Decisión de Omnitron |
| --- | --- | --- |
| [Arquitectura de T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Espacios de trabajo propiedad del servidor, estado compartido del cliente, intención transaccional y manejo de efectos | Mantener estos límites; usar Netron/Titan y el modelo de operación existente |
| [Entorno de ejecución de conexión de T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo de vida de conexión por entorno; separar el estado del transporte de la frescura de los datos | Colocar la sincronización compartida en la capa de cliente de Netron, no en vistas individuales |
| [Impeccable](https://impeccable.style/docs/) | Contexto de producto, contexto de sistema de diseño, crítica enfocada y comprobaciones deterministas de diseño | Guía de calidad versionada integrada más comprobaciones independientes; la crítica subjetiva sigue etiquetada como juicio |
| [Equipos de Claude Code](https://code.claude.com/docs/en/agent-teams) | Un líder, compañeros con nombre, una lista de tareas y mensajes dirigidos | Cada miembro de la sala puede usar un adaptador local diferente y una conversación de proveedor distinta |
| [Orquestación de agentes de OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un gestor puede mantener la responsabilidad mientras trabajan los especialistas | Recopilar los resultados de un grupo de asignación en un único seguimiento para el mismo líder |
| [Equipos selectores de AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) y [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selección de roles y terminación explícita | Vincular la participación a catálogos verificados y acotar el trabajo hijo por solicitud del operador |
| [Conceptos de Node-RED](https://nodered.org/docs/user-guide/concepts) | Flujos dirigidos por mensajes, subflujos reutilizables y composición comprensible | Puertos tipados y política explícita de persistencia, contrapresión y efectos |
| [Modo de colas de n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separar entrada, trabajo en cola y trabajadores | Colas de proyecto acotadas y admisión explícita; la ejecución permanece en Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Pasos de agente explícitos, estado del flujo y decisiones humanas | Los pasos de agente usan el mismo contrato de tarea y verificador que otros puntos de entrada |
| [Ejecución de Temporal](https://docs.temporal.io/workflow-execution) y [acciones de Restate](https://docs.restate.dev/foundations/actions) | Transiciones de estado durables y resultados externos registrados | Adoptar semántica explícita de durabilidad, sin añadir silenciosamente otro servicio de ejecución |

T3 Code cuenta con [clientes móviles reales en Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
y un [entorno de escritorio en Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Su [analítica de producto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
y su [límite del sistema de archivos de cuenta de servidor](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
no son los valores predeterminados propuestos aquí. El espacio de trabajo de agentes de Omnitron debe estar aislado
de la cuenta del controlador y de otros proyectos. Este diseño no requiere
ningún servicio de analítica de proveedores.

Estos son estudios de referencia, no dependencias seleccionadas para copiarse. T3 Code tiene
[licencia MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licencia Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
y los avisos de Impeccable se aplican al material reutilizado. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
y [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) tienen
límites de licencia que varían según el componente. Cualquier reutilización de código requiere una
revisión de licencia específica por archivo y la conservación de los avisos.

## Una sola ruta de ejecución {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Capa | Responsabilidad única |
| --- | --- |
| Netron | Transporte tipado, solicitudes autenticadas, suscripciones y contrapresión; los protocolos externos se adaptan en el borde |
| Titan y Access | Ciclo de vida de servicios, propagación de entidades principales y evaluación compartida de políticas |
| Xec Core/Ops | Ámbitos de ejecución, cancelación, destinos, validación de grafos y primitivas reutilizables de ejecución de flujos de trabajo |
| Omnitron | Proyectos, ubicación, admisión de tareas, orquestación durable, recibos de operación y reconciliación específica de dominio |
| Prism | Controles coherentes del banco de trabajo, edición de grafos, superficies de revisión, accesibilidad y tokens de diseño compartidos |
| Lumen | Documentación versionada para humanos y agentes, ejemplos y guía de ingeniería |
| Kysera/Titan Database | Repositorios transaccionales y evolución de esquemas; sin una segunda capa de persistencia ad hoc |

Mantenga las operaciones deterministas de grafos y la semántica portable de tareas en Xec.
Omnitron proporciona a ese motor adaptadores de persistencia, entidades principales y recursos.
No implemente un planificador de reintentos para el lienzo, otro para agentes y un
tercero para la CLI. No interprete un script arbitrario de Xec como un flujo de trabajo
reproducible de forma segura: es una actividad explícita con efectos declarados.

## Tarea, ejecución, intento y efecto {#task-run-attempt-and-effect}

Una **tarea** posee el resultado deseado y el contrato de aceptación. Una **ejecución** fija un
plan, una instantánea de origen, una política y un presupuesto. Un **intento** es una ejecución de un
paso. Un **efecto** identifica un cambio externo previsto a través de los reintentos.
Una conversación de proveedor se adjunta a una ejecución; no es el estado autoritativo
de la ejecución.

Persista la deduplicación de comandos, las comprobaciones de revisión esperada, la transición de estado y
la intención de bandeja de salida (outbox) en una sola transacción. Un trabajador reclama un elemento de outbox bajo una concesión (lease)
y una generación de aislamiento (fencing). Un comando duplicado con el mismo alcance de actor y
resumen de carga útil devuelve su recibo original; el mismo ID con una carga útil diferente
se rechaza. Nunca realice E/S externa dentro de esa transacción.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

La cancelación solicitada no es una cancelación completada. La compensación es una nueva
operación autorizada con su propio resultado; no borra el historial
original. Restaurar el origen no revierte un correo electrónico, un pago o una migración
de base de datos. La recuperación debe inspeccionar el recibo del receptor antes de reintentar un
efecto no confirmado. Sin soporte de idempotencia o reconciliación, deténgase para tomar una
decisión en lugar de prometer una ejecución exactamente una vez.

## Registros durables y límites del protocolo {#durable-records}

Los siguientes son registros semánticos propuestos, aún no son tipos exportados del SDK. Defina
los esquemas en tiempo de ejecución una sola vez y derive de ellos los DTO de TypeScript, los formularios de la CLI, los formularios de la Console y
los adaptadores de protocolos externos.

| Registro | Identidad y vinculaciones requeridas |
| --- | --- |
| Contrato de tarea | ID de tarea, entidad principal responsable, revisión de requisitos, revisión de aceptación, espacio de trabajo y política de datos |
| Plan de ejecución | ID de ejecución, revisión de tarea, resúmenes de origen/artefacto, pasos tipados, destinos, revisión de política y reserva de presupuesto |
| Concesión | Emisor, sujeto, audiencia, delegación padre, operaciones/recursos permitidos, expiración y generación de revocación |
| Decisión | Resumen del plan, actor, decisión, expiración, nonce de un solo uso y separación de funciones requerida |
| Intención de efecto | IDs de ejecución/paso/intento, ID de efecto estable, receptor, resumen de entrada y clase de reproducción |
| Recibo | ID de efecto, identidad del receptor, generación de autoridad, resultado observado y referencias de evidencia |
| Evento | ID de flujo, secuencia ordenada, versión de esquema, IDs de causalidad/correlación y referencia de carga útil acotada |
| Evidencia | ID de criterio, identidad/versión del verificador, resúmenes de artefacto/entorno, resultado, completitud y referencias de artefactos retenidos |

Un recibo no puede demostrar más de lo que observó su receptor. Use resultados distintos
para aceptado, iniciado, exitoso, fallido, cancelado y no confirmado. Nunca
reduzca un tiempo de espera agotado o una respuesta perdida a un fallo sin efecto. Los enteros serializados,
las unidades de tiempo y los campos ausentes/desconocidos tienen esquemas explícitos. Conserve errores
estructurados y diagnósticos acotados sin enviar secretos al cliente.

El protocolo inicial necesita operaciones de inspección, validación, preparación, admisión, observación, cancelación,
reconciliación y compensación. Los métodos de solo lectura no inician trabajo.
La preparación devuelve los efectos exactos y los requisitos sin resolver. La admisión compara
de forma atómica el resumen revisado con las revisiones relevantes actuales. La reconciliación
consulta la operación existente; no crea otra ejecución de forma oculta.

Persista el estado de tarea/ejecución, las decisiones, los recibos de comandos y los efectos pendientes a través de
la abstracción de base de datos existente. Las concesiones de recursos y las restricciones de unicidad
protegen la admisión concurrente. Mantenga los registros grandes, los archivos multimedia y los artefactos fuera de las filas
de estado activo; almacene referencias controladas con metadatos de retención y acceso.
La reserva de presupuesto es transaccional en todo el árbol de tareas y se devuelve al
completarse de forma confirmada, no según la estimación de un agente. Reserve capacidad para recuperación
y diagnósticos de modo que los trabajadores sobrecargados no puedan bloquear su propia cancelación.

Las suscripciones se reanudan desde una secuencia por flujo y tienen búferes acotados.
Cuando el historial se haya compactado, devuelva un límite de instantánea explícito; un cliente
no debe fusionar una reproducción incompleta en una proyección más reciente. Las copias de seguridad de bases de datos,
la restauración y la compactación del historial deben preservar las concesiones activas, los efectos
pendientes y la deduplicación de comandos durante su horizonte de retención anunciado.

## Los programas visuales y el código fuente son el mismo artefacto {#visual-programs-and-source}

Utilice una única representación intermedia versionada y validada por esquema para el subconjunto portátil de flujos de trabajo. Contiene identificadores de nodo estables, puertos de entrada/salida tipados, aristas de dependencia, clase de efecto, referencias de destino, tiempos de espera, política de reintentos y compensación, versiones de artefactos y requisitos de recursos acotados. Las coordenadas del lienzo son metadatos de presentación, no significado ejecutable.

Una declaración de TypeScript generada a partir de este subconjunto y el editor visual deben realizar el recorrido de ida y vuelta a través de la misma representación sin perder semántica. El código TypeScript arbitrario sigue siendo una actividad de código fijada con entradas y salidas explícitas; no se descompila de forma silenciosa en un grafo editable. Las construcciones no compatibles se muestran como tales, nunca se aproximan.

Nodos iniciales: entrada, transformación tipada, bifurcación, mapa paralelo acotado, tarea de Xec, operación de Netron, tarea de agente, verificación, decisión humana, temporizador y salida. Los bucles requieren un presupuesto de iteraciones o de tiempo. La semántica de unión distingue entre todos los resultados, el primero exitoso y resultados por quórum. Las aristas de fallo y cancelación son explícitas. Los secretos utilizan referencias resueltas en el servidor, nunca campos de texto del lienzo.

Una revisión de flujo es inmutable una vez admitida. La edición crea una nueva revisión. Las ejecuciones activas conservan su definición fijada. La actualización o migración de una ejecución en espera es una operación revisada con comprobaciones de compatibilidad del esquema de estado. Los futuros disparadores cron, webhook y de eventos requieren cursores durables, deduplicación, política ante disparos omitidos, comportamiento de zona horaria/DST y manejo de sobrecarga antes de su lanzamiento.

El editor ofrece una lista de pasos accesible mediante teclado equivalente al lienzo, errores de conexión tipados, deshacer/rehacer, diferencias legibles y evidencia por paso. Los grafos grandes cargan los detalles bajo demanda. La versión móvil inicialmente inspecciona y controla ejecuciones; no se obliga a una pantalla pequeña a reproducir un lienzo de escritorio.

El [diseño del entorno de ejecución de automatización](./workflow-runtime.md) especifica la semántica de datos y control, los contratos de conectores, la programación, la depuración y los escenarios comparativos de aceptación para esta representación compartida.

## La federación de agentes sigue la autoridad humana {#agent-federation}

Cada tarea tiene un responsable humano o una entidad de servicio administrada explícitamente. Un agente solo puede crear una tarea hija dentro de una concesión delegable. La tarea hija recibe la intersección de la autoridad actual de la tarea padre, la política del proyecto, los destinos permitidos, el alcance de la ejecución, el vencimiento y el presupuesto restante. La delegación no puede aumentar permisos, restablecer presupuestos ni ocultar el linaje.

Cada dominio de confianza valida su propia admisión. Los mensajes firmados vinculan al remitente, destinatario, identificadores de tarea/ejecución, resumen de carga útil, nonce y vencimiento. El anuncio de capacidades de un nodo remoto describe compatibilidad; no es una concesión de acceso. Los nodos inscritos fijan su identidad y mantienen protección contra repetición. El comportamiento ante revocación y partición de red es explícito: las nuevas mutaciones requieren autoridad vigente aceptable; los efectos ya admitidos requieren contención acotada.

La concurrencia es por espacio de trabajo, pila u otro recurso afectado. Los proyectos independientes avanzan de forma concurrente. Dos agentes no pueden promover concurrentemente revisiones en conflicto del mismo proyecto. Ordene los bloqueos de manera consistente y utilice compare-and-set al confirmar; la contención en la cola debe ser visible. Un proyecto colgado no debe retener un bloqueo de lanzamiento para toda la flota.

MCP expone herramientas, [ACP](https://agentclientprotocol.com/get-started/introduction) adapta agentes de programación y [A2A](https://a2a-protocol.org/latest/specification/) puede proporcionar interoperabilidad externa de tareas. Todos terminan en un adaptador consciente de las políticas. La comunicación interna sigue siendo Netron. Los tokens de proveedor, las sesiones de transporte y las capacidades de Omnitron son credenciales distintas; ninguna se reenvía como sustituto de otra.

## La privacidad pertenece a cada borde {#privacy-on-each-edge}

El código fuente, los registros, las capturas de pantalla, el contexto del modelo y los artefactos generados llevan un propietario, una clasificación y destinos permitidos. La misma política se aplica a las llamadas a modelos, la delegación de agentes, la carga de artefactos, las vistas previas y las exportaciones de soporte. Los resúmenes derivados conservan las restricciones de origen, a menos que una operación autorizada de censura/desclasificación establezca una nueva forma permitida.

Los modelos locales y la inferencia alojada de forma privada son destinos de primera clase. Un modelo en la nube es una elección deliberada de salida que muestra el proveedor, el punto de conexión y el alcance del contenido. El fallo de un modelo local nunca exporta silenciosamente su tarea a un proveedor en la nube. La salida del modelo no es confiable incluso cuando la inferencia es local.

Los trabajadores de agentes reciben un espacio de trabajo acotado y herramientas intermediadas, no el socket Unix del demonio, el socket de Docker, el directorio personal del anfitrión ni el almacén de credenciales heredado. El acceso de shell sin restricciones como la cuenta del controlador anula los permisos lógicos del proyecto. Deniegue los montajes del anfitrión y las salidas no declaradas en el entorno real del trabajador; pruebe las rutas de escape mediante enlaces simbólicos, procesos hijos y red. El soporte de aislamiento del sistema operativo y de contenedores debe informarse por plataforma.

## Web, escritorio y móvil {#clients-and-devices}

Comparta esquemas de protocolo, sincronización, estado de dominio normalizado, identificadores de comandos y semántica de errores. Asigne a cada entorno un único propietario de conexión con reintentos acotados y recuperación mediante reproducción o instantánea. Los clientes muestran el estado de la conexión y la frescura de los datos por separado. Cambiar de entorno nunca recurre silenciosamente a otro nodo.

La web y el escritorio utilizan Prism/MUI. Un renderizador móvil nativo debe compartir los tokens y contratos de interacción de Prism mientras utiliza controles nativos de la plataforma; los componentes DOM de MUI no son componentes de React Native. Extraiga el comportamiento compartido antes de crear un renderizador separado. Evalúe el contenedor de escritorio con requisitos medidos de inicio, memoria, actualización y aislamiento, en lugar de seleccionarlo por marca.

Las ejecuciones del lado del servidor sobreviven al cierre o suspensión del cliente. Los clientes sin conexión pueden leer el estado en caché etiquetado y editar borradores. Los comandos destructivos no se encolan silenciosamente para su ejecución posterior. La aprobación desde un teléfono revalida en el servidor el resumen exacto del plan, la revisión de destino, la autoridad del invocador y el vencimiento.

Las notificaciones contienen una referencia opaca de evento, no código fuente ni secretos. Las notificaciones push nativas mediante APNs/FCM introducen servicios de plataforma y exposición de metadatos; hágalas opcionales y describa ese límite. Los despliegues privados pueden usar suscripciones en primer plano o una ruta privada de notificación configurada explícitamente.

**Administrar un dispositivo móvil** es distinto de **usar un cliente móvil**. La inscripción y un manifiesto de capacidades del dispositivo definen las operaciones permitidas. Respete los permisos del sistema operativo y el consentimiento; las API de iOS, Android, escritorio y dispositivos administrados no ofrecen un control idéntico. Las operaciones de dispositivo no compatibles permanecen no disponibles.

## Velocidad mediante la reutilización de evidencia {#speed-through-evidence-reuse}

La evidencia de calificación solo es reutilizable para el artefacto exacto, el cierre de dependencias, la versión del verificador y el entorno de ejecución relevante que probó. Almacene esas identidades junto con el resultado e invalide únicamente el subgrafo de dependencias afectado. Un árbol de trabajo mutable nunca es intercambiable con un artefacto sellado. Las comprobaciones de la autoridad de destino vigente, la versión seleccionada y los efectos irreversibles siguen manteniéndose actualizadas en la admisión.

Compile una sola vez; transfiera artefactos direccionados por contenido; reutilice cierres instalados verificados; evite escaneos repetidos y copias de dependencias. Planifique las tareas de respaldo según la mutación real de los datos y el punto de recuperación requerido. Conserve su política de frescura y consistencia; no desactive los respaldos para cumplir un objetivo de latencia. Prepare el candidato antes de cualquier interrupción del servicio.

Perfil de referencia propuesto: un controlador local, diez proyectos independientes, 100 ejecuciones en espera, diez trabajadores activos, 10,000 registros de operación retenidos, SSD local y rutas LAN/WAN medidas por separado. Objetivos iniciales, no afirmaciones actuales:

| Medición | Objetivo de aceptación |
| --- | --- |
| `--help` / `--version` local en caché | p95 inferior a 100 ms; sin escaneo del controlador ni del árbol de paquetes |
| Admitir una operación local preparada | p95 inferior a 250 ms, excluyendo la entrada humana requerida explícitamente |
| Respuesta de la interfaz a la entrada local | p95 inferior a 100 ms; el procesamiento de flujos no debe bloquear la interacción |
| Reconectar y establecer frescura en LAN | p95 inferior a 2 s con tamaños de instantánea acotados |
| Interferencia entre proyectos independientes | Una ejecución bloqueada no añade serialización global a admisiones no relacionadas |
| Lanzamiento pequeño calificado, de candidato instalado a aceptación del nodo | Objetivo de 1 a 5 minutos, con tiempos separados de respaldo, transferencia y reinicio |

Informe mediciones en frío y en caliente, tamaños de carga útil, hardware, fallos y tiempos de espera agotados. No excluya ejecuciones fallidas ni mueva trabajo previo fuera de la ruta medida para fabricar una mejora.

## Reglas de fallo y compatibilidad {#failure-and-compatibility}

| Situación | Comportamiento requerido |
| --- | --- |
| El trabajador desaparece antes de reclamar la tarea | Otro trabajador elegible puede reclamar la intención sin cambios |
| El trabajador desaparece después del despacho | Cerque su concesión; concilie el identificador de efecto estable antes de reenviar |
| El controlador no puede confirmar la admisión | Ningún efecto puede iniciarse a partir de esa solicitud no confirmada |
| La base de datos deja de estar disponible durante el trabajo | No admita nuevas mutaciones; conserve los resultados observados para conciliación sin fabricar éxito |
| Un nodo queda particionado | Acote el trabajo ya admitido; no transfiera el mismo efecto no idempotente a otro nodo sin cercar al destinatario original |
| El cliente o el modelo se desconecta | El trabajo propiedad del servidor y su presupuesto continúan según la política; la reconexión del transporte no crea una nueva tarea |
| Dos revisiones compiten por un espacio de trabajo | Aplique compare-and-set a una revisión; la otra recibe un conflicto con un nuevo requisito de revisión |
| Cambia el entorno de ejecución o el esquema | Compruebe los contratos y migraciones compatibles antes de la activación; conserve artefactos de recuperación compatibles |
| El oráculo cambia durante una ejecución | Mantenga los criterios de ejecución fijados; una nueva política de aceptación requiere una nueva evaluación explícita |
| Una devolución de llamada no puede reanudarse de forma segura | Marque su efecto como no confirmado o interrumpido y utilice su conciliación declarada; no reproduzca código arbitrario |

Las puertas de inyección de fallos deben cubrir cada límite entre la intención durable, el despacho, el efecto externo y la confirmación del recibo. Ejecútelas contra el receptor y el trabajador reales, incluyendo respuestas retrasadas o reordenadas y mensajes duplicados. Las pruebas de aislamiento entre proyectos, cancelación, revocación y presupuesto también deben ejecutarse bajo concurrencia. Una validación solo con simulacros no es suficiente.

## Orden de implementación y puertas de lanzamiento {#implementation-order}

1. **Base de operaciones compartida:** calificar el ciclo de vida de MCP y la identidad restringida, centralizar esquemas y recibos, añadir conciliación durable de efectos y programación acotada. Las pruebas de inyección de fallos preceden al acceso de escritura del agente.
2. **Estudio de proyectos:** inspección de proyectos existentes y una plantilla de proyecto nuevo; adaptador de modelo local/privado; edición aislada, vista previa y aceptación independiente. Utilice el [arnés de verificación](./agent-harness.md) como contrato de ejecución.
3. **Automatización visual:** exponer el mismo grafo portátil de Xec a través de Prism; la CLI y el lienzo producen revisiones canónicas y resultados idénticos.
4. **Federación:** añadir pruebas de admisión de destinatarios, reserva de presupuesto, revocación y reconexión entre nodos independientes de Omnitron. Sin agentes remotos sin restricciones.
5. **Clientes:** estado compartido web/escritorio primero, luego inspección móvil nativa, decisiones y notificaciones; el control de dispositivos se entrega por capacidad validada.

Cada etapa entrega una ruta vertical completa con diagnósticos y recuperación. No publique botones incompletos ni oculte la falta de un contrato de servidor detrás de una validación solo en el cliente. Las operaciones de aplicación existentes permanecen disponibles mientras se desarrollan estas capacidades.

## Ideas que demostrar, no eslóganes para publicar {#ideas-to-prove}

- **Revisión por consecuencia:** mostrar los recursos afectados, los destinos de
  datos, el tiempo de inactividad y los efectos irreversibles antes de un cambio
  propuesto. Comparar ese modelo con el recibo real de la operación después de
  la ejecución.
- **Reverificación selectiva:** mantener un grafo de dependencias desde los
  requisitos hasta los artefactos y la evidencia, de modo que un invariante
  modificado invalide con precisión las pruebas que dependían de él. Probar el
  invalidador con aristas omitidas deliberadamente.
- **Evidencia portátil con contenido privado:** otro nodo puede verificar la
  identidad del artefacto y la procedencia de la aceptación sin recibir el código
  fuente ni los registros sin procesar. El acceso al cuerpo de la evidencia es
  una concesión independiente; las firmas demuestran la procedencia, no la
  veracidad de la afirmación de un verificador malicioso.
- **Autonomía obtenida dentro de un límite:** la evaluación exitosa repetida
  puede recomendar un manual de procedimientos preaprobado y más acotado. Nunca
  otorga nueva autoridad, modifica el oráculo ni aumenta un presupuesto por sí
  sola.

Estas son combinaciones propuestas de técnicas establecidas. Su valor debe
medirse frente a una implementación más sencilla; no se asumen ni la novedad ni
la superioridad universal.
