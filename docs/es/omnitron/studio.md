---
id: "es/omnitron/studio"
slug: "/es/docs/omnitron/studio"
title: "Agent Studio y automatización"
description: "Crea un equipo con un modelo líder, conecta adaptadores locales, comparte el trabajo y revisa propuestas de automatización en vivo en el editor de flujos."
locale: "es"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio y automatización {#agent-studio-and-automation}

:::info{title="Disponibilidad"}
Omnitron 0.4.15 incluye salas de equipo, conectores de suscripción local, el editor visual de flujos e iniciadores de proyectos que puedes revisar antes de crearlos. La delegación de agentes entre controladores, los clientes móviles nativos y las operaciones en dispositivos son objetivos de diseño. [Notas de la versión](../community/changelog.md)
:::

El punto de entrada `@omnitron-dev/omnitron/studio/mcp` expone `openStudioMcp` para un endpoint de herramientas local con alcance de turno. El conector proporciona la función de invocación y la señal de cancelación. La sala y su turno delegado determinan qué solicitudes están autorizadas. [Índice de la API](../reference/api-index.mdx)

## Trabaja con un equipo {#team-room}

Abre **Agent Studio → New team** en el espacio de trabajo del proyecto. Asigna un nombre a la sala. Selecciona un líder compatible con herramientas de sala y elige qué otros proveedores pueden participar. Configura un número máximo de miembros, un límite de delegaciones y un nivel de costo. Puedes inspeccionar el equipo vacío antes de enviar el primer mensaje.

Conecta un adaptador instalado mediante `omnitron studio connect <project> --account <id> --provider <name>`. Studio muestra el comando para la cuenta y el espacio de trabajo seleccionados. Ejecuta `omnitron studio doctor` en el controlador para inspeccionar su disponibilidad. Codex y las instalaciones compatibles de Claude Code con sesión iniciada pueden liderar una sala. Antigravity puede completar una asignación mediante su adaptador estricto sin interfaz gráfica. La comprobación integrada de Kimi informa si hay una instalación disponible. Ejecutar Kimi en una sala requiere un conector calificado para esa instalación.

Para conectar tu propio servicio de inferencia, ejecuta un conector en el controlador bajo la autoridad de su administrador. El conector llama a `OmnitronStudio.connectAdapter` y anuncia sus modelos para una cuenta de Console y un proyecto bajo un nombre como `example.org/research`. Selecciónalo como líder cuando proporcione herramientas de sala, o habilítalo en **Team limits → Allowed adapters** antes de asignarle trabajo. Los equipos existentes conservan sus proveedores aprobados a medida que llegan nuevos conectores.

| Quieres | Dónde hacerlo | Qué puedes verificar |
| --- | --- | --- |
| Enviar una pregunta a un miembro | Selecciona el destinatario en **Chat** | El registro indica el remitente, el destinatario y el resultado del proveedor |
| Dividir el trabajo entre dos modelos | **Members → Add member**, luego **Tasks**, o pide al líder que delegue | Asignaciones independientes, estado y resultados devueltos |
| Conservar una restricción acordada | **Memory → Add note** | Autor y revisión, incluido un conflicto si alguien editó la nota primero |
| Convertir una sugerencia en una automatización | **Flows → Open in flow editor** | Espacio de trabajo original, grafo editable, evento de ejemplo y entregas propuestas |

Un líder puede inspeccionar los catálogos de modelos conectados y pedir al controlador que incorpore a un especialista calificado. La elección del modelo respeta los límites de proveedor y precio de la sala. El nombre de modelo anunciado por un conector no proporciona por sí solo información sobre su costo o capacidad. Cuando los trabajadores asignados terminan, sus resultados quedan disponibles para que el líder realice una síntesis en su conversación original con el proveedor.

Los compañeros de equipo pueden leer los turnos y las notas compartidos explícitamente. Las suscripciones locales, las conversaciones con el proveedor y la sesión del operador permanecen privadas. Para entregar una propuesta a otro administrador, elige **Submit for administrator review** en la sala y copia el enlace de revisión. Este abre el grafo compartido en el espacio de trabajo del proyecto. El administrador puede inspeccionar sus parámetros y efectos de ejemplo antes de la activación. [Crea un flujo de espacio en disco](./flows.md)

## Prueba Agent Studio {#try-agent-studio}

1. Abre **Workspace → Agent Studio** como operador o administrador. Selecciona Codex o Antigravity. En **Connection details**, copia el comando de conexión y ejecútalo en el host del demonio como el usuario del sistema operativo propietario de la suscripción. Deja ese proceso en ejecución.
2. Elige **Plan a project** en el espacio de trabajo del sistema. Describe el trabajo y un resultado que puedas observar. Por ejemplo: «Registrar el resultado de una comprobación local para poder inspeccionarlo mañana». El analista solicita los detalles que falten, como si la comprobación se ejecuta bajo demanda o requiere un servicio residente.
3. Abre **Review project starter** cuando la recomendación esté lista. El formulario muestra el destino del espacio de trabajo, las dependencias exactas, los comandos, los efectos y los archivos fuente. Puedes cambiar cualquier selección. El servidor genera una nueva revisión cuando cambia el plan.
4. Un administrador puede seleccionar **Create project** para escribir y registrar los archivos revisados. El archivo README generado proporciona los comandos de instalación y primera ejecución. El mismo formulario está disponible directamente en **Projects**.

Para un proyecto ya registrado, selecciona su espacio de trabajo y abre una conversación allí. El conector descubre los modelos desde la CLI del proveedor instalada. Elige un modelo explícitamente o proporciona una política calificada para el enrutamiento automático por tarea y presupuesto. Cada turno completado registra los recuentos de tokens que informa el proveedor. Un directorio de trabajo temporal privado separa la conversación de los archivos del proyecto. **Attach text** agrega el texto seleccionado al prompt editable. El proveedor recibe el texto enviado a través de la cuenta del suscriptor.

[Cómo elegir entre Xec, Kysera y un servicio](./projects.md#choose-a-project) explica exactamente qué ejecuta cada iniciador.

## Envía un flujo a otro controlador para su revisión {#peer-flow-review}

Omnitron 0.4.15 incluye este flujo de trabajo. Ambos controladores deben alojar **Flows**, y el controlador emisor debe haber inscrito al receptor y aprobado su clave de host SSH.

La transferencia acepta grafos guardados de hasta 64 KiB que contengan nodos **Manual input** y **Local notification**. Comparte el nombre del flujo, los nodos, el texto de notificación y las conexiones. Los mensajes de Studio, la memoria y las credenciales del proveedor permanecen en el controlador de origen. Para una propuesta privada de Studio, usa primero **Submit for administrator review** para que un administrador local pueda abrir la revisión guardada.

1. **Administrador emisor.** Abre el flujo guardado en su proyecto y elige **Share with a controller**. Selecciona el nodo receptor, revisa el grafo y luego elige **Prepare public offer**. Entrega la oferta pública al administrador receptor a través de tu canal establecido.
2. **Administrador receptor.** Abre **Flows** en el proyecto con el mismo nombre y selecciona el mismo stack si el origen usa uno. Elige **Receive a flow**, pega la oferta y verifica con el emisor el ID de transferencia, el registro de origen y el resumen criptográfico del grafo. Elige **Issue invitation** y devuelve la invitación pública. Es válida durante diez minutos y puede retirarse con **Revoke invitation** hasta que llegue el borrador.
3. **Administrador emisor.** Pega la invitación, verifica el registro receptor y elige **Send reviewed graph**. El emisor verifica la instalación emisora en la conexión autentificada de Netron antes de enviar el grafo cifrado. Cada parte comprueba su propio registro de proyecto.
4. **Administrador receptor.** Usa la oferta original con **Check incoming transfer** y luego **Open received draft**. El destino registra juntos un borrador inactivo y su recibo. Previsualiza el grafo y aprueba por separado la activación bajo una sesión local. Cada controlador puede ahora editar y operar su propia copia de forma independiente.

Si se pierde la respuesta, vuelve a abrir el flujo guardado original, selecciona el mismo nodo, pega la invitación original y elige **Check receipt**. Una vez aceptada, una transferencia devuelve su primer ID de borrador de destino y revisión a través de reinicios, vencimiento de la invitación y ediciones posteriores. Si la entrega aún no está confirmada, conserva la invitación original para la siguiente comprobación. Una invitación revocada o vencida sin usar requiere una nueva oferta.

## Flujos de trabajo y sus límites actuales {#the-everyday-experience}

| Flujo de trabajo | Disponible en 0.4.15 | Qué falta por implementar |
| --- | --- | --- |
| Iniciar un proyecto | Analizar requisitos, inspeccionar los archivos y dependencias del iniciador y aprobar la creación en Projects | Ediciones del agente en una copia de trabajo aislada con aceptación independiente |
| Cambiar un proyecto existente | Abrir su sala de Studio, adjuntar texto seleccionado, asignar un revisor y registrar el resultado | Aplicar un parche propuesto por un agente al árbol de trabajo |
| Automatizar una operación | Dibujar un grafo, previsualizar una muestra, revisar la revisión y seguir los recibos de entrega | Editar y activar el grafo de otro controlador desde el mismo editor |
| Observar una malla | Seleccionar un nodo inscrito y un punto de montaje, observar el espacio libre e inspeccionar brechas tras reconectar | Reproducir muestras que nunca recibió el controlador de monitoreo |
| Trabajar desde un teléfono | Usar Console adaptable para seguir tareas y revisar propuestas | Clientes móviles nativos y operaciones en dispositivos con consentimiento |

## Fundamentos y trabajo pendiente {#implementation-baseline}

Revisado frente a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
y [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
el 16 de noviembre de 2026. La tabla describe esa implementación histórica. Los recorridos anteriores describen las salas de equipo, el MCP con alcance de turno y la bandeja de entrada persistente de flujos publicados posteriormente.

| Implementación existente | Reutilización | Brecha antes de poder publicar este diseño |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) y Xec Pipeline | Validación de grafos, ejecución, cancelación, comprobaciones de revisión y registros de ejecución | Solo disparadores manuales; el reinicio marca el trabajo sin terminar como interrumpido; no es un motor de flujos de trabajo arbitrarios duradero |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Paso de datos, ordenamiento de dependencias y ámbitos de comandos propios | El estado de las tareas se mantiene en memoria; las devoluciones de llamada de JavaScript no son reproducibles automáticamente |
| Operaciones de lanzamiento y respaldo de Omnitron | Planes con alcance, identidades de artefactos, diarios de operaciones seleccionadas y reconciliación | No existe un contrato universal de entrega exactamente una vez para efectos externos arbitrarios |
| Netron, Titan y Access | Primitivas de comunicación, ciclo de vida, entidades principales y políticas | Delegación de agentes con alcance de ejecución y cumplimiento en cada límite de herramienta |
| [Puente MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Herramientas locales existentes del operador | El ciclo de vida del protocolo, la validación, la cancelación y la concurrencia acotada necesitan calificación antes de usarse como intermediario de agentes restringido |
| Prism y Lumen | Interfaz compartida, documentación interactiva, búsqueda local y publicación estática | Renderizadores móviles nativos y creación visual para operaciones adicionales de flujo de trabajo |

En esa revisión, el puente MCP anuncia un protocolo y una versión anteriores fijos, envía
la notificación de inicialización por sí mismo e ignora las notificaciones de cancelación.
El acceso local existente del operador no debe representarse como una identidad de agente
en entorno aislado. El [diseño de seguridad de agentes](./agents.md) sigue siendo la autoridad para
la delegación y el aislamiento; este documento añade semántica de creación, federación y flujos de trabajo
sin definir un segundo sistema de permisos.

## Referencias de coordinación y automatización {#reference-systems}

| Referencia | Aporte útil de diseño | Decisión de Omnitron |
| --- | --- | --- |
| [Arquitectura de T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Espacios de trabajo propiedad del servidor, estado de cliente compartido, intención transaccional y manejo de efectos | Mantener estos límites; usar Netron/Titan y el modelo de operaciones existente |
| [Entorno de ejecución de conexiones de T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo de vida de conexión por entorno; separar el estado de salud del transporte de la actualidad de los datos | Colocar la sincronización compartida en la capa de cliente de Netron, no en vistas individuales |
| [Impeccable](https://impeccable.style/docs/) | Contexto del producto, contexto del sistema de diseño, crítica enfocada y comprobaciones deterministas de diseño | Guía de calidad versionada integrada más comprobaciones independientes; la crítica subjetiva permanece etiquetada como criterio |
| [Equipos de Claude Code](https://code.claude.com/docs/en/agent-teams) | Un líder, compañeros con nombre, una lista de tareas y mensajes dirigidos | Cada miembro de la sala puede usar un adaptador local y una conversación de proveedor diferentes |
| [Orquestación de agentes de OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un gestor puede conservar la responsabilidad mientras trabajan los especialistas | Recopilar los resultados de un grupo de asignaciones en un único seguimiento para el mismo líder |
| [Equipos selectores de AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) y [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selección de roles y terminación explícita | Vincular la participación a catálogos verificados y acotar el trabajo secundario por solicitud del operador |
| [Conceptos de Node-RED](https://nodered.org/docs/user-guide/concepts) | Flujos dirigidos por mensajes, subflujos reutilizables y composición comprensible | Puertos tipados y persistencia explícita, contrapresión y política de efectos |
| [Modo de cola de n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separar entrada, trabajo en cola y trabajadores | Colas de proyecto acotadas y admisión explícita; la ejecución permanece en Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Pasos explícitos de agente, estado del flujo y decisiones humanas | Los pasos de agente usan el mismo contrato de tarea y verificador que otros puntos de entrada |
| [Ejecución de Temporal](https://docs.temporal.io/workflow-execution) y [acciones de Restate](https://docs.restate.dev/foundations/actions) | Transiciones de estado duraderas y resultados externos registrados | Adoptar una semántica explícita de durabilidad, sin añadir silenciosamente otro servicio de ejecución |

T3 Code cuenta con [clientes móviles reales en Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
y una [interfaz de escritorio en Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Su [analítica de producto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
y su [límite del sistema de archivos por cuenta de servidor](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
no son los valores predeterminados propuestos aquí. El espacio de trabajo de agentes de Omnitron debe estar aislado
de la cuenta del controlador y de otros proyectos. Este diseño no requiere ningún servicio de analítica
de terceros.

Estos son estudios de referencia, no dependencias seleccionadas para copiarse. T3 Code tiene
[licencia MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licencia Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) de Impeccable
y sus avisos se aplican al material reutilizado. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
y [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) tienen
límites de licenciamiento que varían según el componente. Cualquier reutilización de código requiere una
revisión de licencia específica por archivo y conservar los avisos correspondientes.

## Una única ruta de ejecución {#one-execution-path}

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
| Titan y Access | Ciclo de vida de servicios, propagación de entidad principal y evaluación compartida de políticas |
| Xec Core/Ops | Ámbitos de ejecución, cancelación, destinos, validación de grafos y primitivas reutilizables de ejecución de flujos de trabajo |
| Omnitron | Proyectos, ubicación, admisión de tareas, orquestación duradera, recibos de operación y reconciliación específica del dominio |
| Prism | Controles coherentes de mesa de trabajo, edición de grafos, superficies de revisión, accesibilidad y tokens de diseño compartidos |
| Lumen | Documentación versionada para humanos y agentes, ejemplos y guías de ingeniería |
| Kysera/Titan Database | Repositorios transaccionales y evolución de esquemas; sin segunda capa de persistencia ad hoc |

Mantenga las operaciones deterministas de grafos y la semántica portable de tareas en Xec.
Omnitron proporciona adaptadores de persistencia, entidad principal y recursos a ese motor.
No implemente un planificador de reintentos para el lienzo, otro para los agentes y un
tercero para la CLI. No interprete un script arbitrario de Xec como un flujo de trabajo
reproducible de forma segura: es una actividad explícita con efectos declarados.

## Tarea, ejecución, intento y efecto {#task-run-attempt-and-effect}

Una **tarea** es propietaria del resultado deseado y del contrato de aceptación. Una **ejecución** fija un
plan, una instantánea de origen, una política y un presupuesto. Un **intento** es una ejecución de un
paso. Un **efecto** identifica un cambio externo previsto entre reintentos.
Una conversación de proveedor está adjunta a una ejecución; no es el estado autoritativo de la
ejecución.

Persista la deduplicación de comandos, las comprobaciones de revisión esperada, la transición de estado y la
intención del buzón de salida en una sola transacción. Un trabajador reclama un elemento del buzón de salida bajo una concesión
y generación de aislamiento. Un comando duplicado con el mismo ámbito de actor y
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

Una cancelación solicitada no es una cancelación completada. La compensación es una nueva
operación autorizada con su propio resultado; no borra el historial
original. Restaurar el código fuente no revierte un correo electrónico, un pago ni una migración de base de datos.
La recuperación debe inspeccionar el recibo del receptor antes de reintentar un
efecto no confirmado. Sin soporte de idempotencia o reconciliación, deténgase para solicitar una
decisión en lugar de prometer una ejecución exactamente una vez.

## Registros duraderos y límites de protocolo {#durable-records}

Los siguientes son registros semánticos propuestos, aún no son tipos exportados del SDK. Defina
los esquemas en tiempo de ejecución una vez y derive a partir de ellos los DTO de TypeScript, los formularios de CLI, los formularios de Console y
los adaptadores de protocolos externos.

| Registro | Identidad y vinculaciones requeridas |
| --- | --- |
| Contrato de tarea | ID de tarea, entidad principal responsable, revisión de requisitos, revisión de aceptación, espacio de trabajo y política de datos |
| Plan de ejecución | ID de ejecución, revisión de tarea, resúmenes de código fuente/artefactos, pasos tipados, destinos, revisión de política y reserva de presupuesto |
| Concesión | Emisor, sujeto, audiencia, delegación principal, operaciones/recursos permitidos, expiración y generación de revocación |
| Decisión | Resumen del plan, actor, decisión, expiración, nonce de un solo uso y separación de funciones requerida |
| Intención de efecto | IDs de ejecución/paso/intento, ID de efecto estable, destinatario, resumen de entrada y clase de reproducción |
| Recibo | ID de efecto, identidad del destinatario, generación de autoridad, resultado observado y referencias de evidencia |
| Evento | ID de flujo, secuencia ordenada, versión de esquema, IDs de causalidad/correlación y referencia acotada de carga útil |
| Evidencia | ID de criterio, identidad/versión del verificador, resúmenes de artefacto/entorno, resultado, integridad y referencias de artefactos retenidos |

Un recibo no puede demostrar más de lo que su receptor observó. Utilice resultados distintos
para aceptado, iniciado, exitoso, fallido, cancelado y no confirmado. Nunca
reduzca un tiempo de espera agotado o una respuesta perdida a un fallo sin efecto. Los enteros serializados,
las unidades de tiempo y los campos ausentes/desconocidos tienen esquemas explícitos. Conserve los errores
estructurados y diagnósticos acotados sin enviar secretos al cliente.

El protocolo inicial necesita operaciones de inspección, validación, preparación, admisión, observación, cancelación,
reconciliación y compensación. Los métodos de solo lectura no inician trabajo.
La preparación devuelve los efectos exactos y los requisitos sin resolver. La admisión compara
el resumen revisado con las revisiones relevantes actuales de forma atómica. La reconciliación
consulta la operación existente; no crea otra ejecución en secreto.

Persista el estado de tarea/ejecución, las decisiones, los recibos de comandos y los efectos pendientes a través de
la abstracción de base de datos existente. Las concesiones de recursos y restricciones de unicidad
protegen la admisión concurrente. Mantenga los registros grandes, archivos multimedia y artefactos fuera de las filas de
estado activas; almacene referencias controladas con metadatos de retención y acceso.
La reserva de presupuesto es transaccional en todo el árbol de tareas y se devuelve tras la
finalización confirmada, no según la estimación de un agente. Reserve capacidad para recuperación
y diagnósticos de modo que los trabajadores sobrecargados no puedan bloquear su propia cancelación.

Las suscripciones se reanudan desde una secuencia por flujo y tienen búferes acotados.
Cuando el historial se haya compactado, devuelva un límite de instantánea explícito; un cliente
no debe fusionar una reproducción incompleta en una proyección más reciente. Las copias de seguridad,
la restauración y la compactación del historial de la base de datos deben preservar las concesiones activas, los efectos
pendientes y la deduplicación de comandos durante su horizonte de retención anunciado.

## Los programas visuales y el código fuente son el mismo artefacto {#visual-programs-and-source}

Utilice una representación intermedia versionada y validada por esquema para el
subconjunto portable de flujos de trabajo. Contiene IDs de nodo estables, puertos de entrada/salida
tipados, aristas de dependencia, clase de efecto, referencias de destino, tiempos de espera límite, política de reintento y
compensación, versiones de artefactos y requisitos acotados de recursos.
Las coordenadas del lienzo son metadatos de presentación, no significado ejecutable.

Una declaración TypeScript generada de este subconjunto y el editor visual deben
realizar ida y vuelta a través de la misma representación sin perder semántica. El código TypeScript
arbitrario permanece como una actividad de código fijada con entradas y salidas explícitas;
no se descompila silenciosamente en un grafo editable. Las construcciones no compatibles
se muestran como tales, nunca se aproximan.

Nodos iniciales: entrada, transformación tipada, bifurcación, mapa paralelo acotado, tarea Xec,
operación Netron, tarea de agente, verificación, decisión humana, temporizador y salida.
Los bucles requieren un presupuesto de iteraciones o de tiempo. La semántica de unión distingue entre todos,
primer resultado exitoso y resultados de quórum. Las aristas de fallo y cancelación son
explícitas. Los secretos usan referencias resueltas en el servidor, nunca campos de texto del lienzo.

Una revisión de flujo es inmutable una vez admitida. Editar crea una nueva revisión.
Las ejecuciones activas conservan su definición fijada. La actualización o migración de una ejecución
en espera es una operación revisada con comprobaciones de compatibilidad del esquema de estado. Los futuros
disparadores por cron, webhook y eventos requieren cursores duraderos, deduplicación,
política de disparos fallidos, comportamiento de zona horaria/horario de verano y manejo de sobrecarga antes de su lanzamiento.

El editor proporciona una lista de pasos accesible por teclado equivalente al lienzo,
errores de conexión tipados, deshacer/rehacer, diferencias legibles y evidencia por paso.
Los grafos grandes cargan detalles bajo demanda. Inicialmente, la versión móvil inspecciona y controla
ejecuciones; no se fuerza a una pantalla pequeña a reproducir un lienzo de escritorio.

El [diseño del entorno de ejecución de automatización](./workflow-runtime.md) especifica la semántica de datos y
control, los contratos de conectores, la programación, la depuración y los escenarios comparativos
de aceptación para esta representación compartida.

## La federación de agentes sigue la autoridad humana {#agent-federation}

Cada tarea tiene un responsable humano o una entidad de servicio administrada de
forma explícita. Un agente solo puede crear una tarea hija dentro de una concesión
delegable. La tarea hija recibe la intersección de la autoridad actual de la tarea
padre, la política del proyecto, los destinos permitidos, el alcance de la ejecución,
la expiración y el presupuesto restante. La delegación no puede aumentar permisos,
restablecer presupuestos ni ocultar el linaje.

Cada dominio de confianza valida su propia admisión. Los mensajes firmados vinculan
al remitente, al destinatario, los ID de tarea/ejecución, el resumen de la carga útil,
el nonce y la expiración. El anuncio de capacidades de un nodo remoto describe
compatibilidad; no es una concesión de acceso. Los nodos inscritos fijan su identidad
y mantienen protección contra repetición. El comportamiento ante revocaciones y
particiones de red es explícito: las nuevas mutaciones requieren una autoridad vigente
y aceptable; los efectos ya admitidos requieren contención acotada.

La concurrencia es por espacio de trabajo, pila u otro recurso afectado. Los
proyectos independientes avanzan de forma concurrente. Dos agentes no pueden promover
de forma concurrente revisiones en conflicto del mismo proyecto. Ordene los bloqueos
de manera consistente y use comparación e intercambio (*compare-and-set*) al
confirmar; la contención en cola debe ser visible. Un proyecto colgado no debe retener
un bloqueo de lanzamiento a nivel de toda la flota.

MCP expone herramientas, [ACP](https://agentclientprotocol.com/get-started/introduction)
adapta agentes de programación y [A2A](https://a2a-protocol.org/latest/specification/)
puede proporcionar interoperabilidad externa de tareas. Terminan en un adaptador
consciente de las políticas. La comunicación interna sigue siendo Netron. Los tokens
de proveedor, las sesiones de transporte y las capacidades de Omnitron son credenciales
distintas; ninguna se reenvía como sustituto de otra.

## La privacidad pertenece a cada borde {#privacy-on-each-edge}

El código fuente, los registros, las capturas de pantalla, el contexto del modelo y
los artefactos generados llevan un propietario, una clasificación y destinos permitidos.
La misma política se aplica a las llamadas a modelos, la delegación de agentes, la
carga de artefactos, las vistas previas y las exportaciones de soporte. Los resúmenes
derivados conservan las restricciones de origen, salvo que una operación autorizada
de censura o desclasificación establezca una nueva forma permitida.

Los modelos locales y la inferencia alojada de forma privada son objetivos de primera
clase. Un modelo en la nube es una elección deliberada de salida que muestra el
proveedor, el punto de conexión y el alcance del contenido. El fallo de un modelo
local nunca exporta silenciosamente su tarea a un proveedor en la nube. La salida
del modelo no es confiable incluso cuando la inferencia es local.

Los workers de agentes reciben un espacio de trabajo acotado y herramientas
intermediadas, no el socket Unix del demonio, el socket de Docker, el directorio
personal del host ni el almacén de credenciales heredado. El acceso irrestricto a la
shell con la cuenta del controlador anula los permisos lógicos del proyecto. Deniegue
los montajes del host y la salida no declarada en el entorno real del worker; pruebe
las rutas de escape mediante enlaces simbólicos, procesos hijos y red. El soporte
de aislamiento del sistema operativo y de contenedores debe informarse por plataforma.

## Web, escritorio y móvil {#clients-and-devices}

Comparta esquemas de protocolo, sincronización, estado de dominio normalizado, ID de
comandos y semántica de errores. Asigne a cada entorno un único propietario de
conexión con reintentos acotados y recuperación mediante repetición o instantáneas.
Los clientes muestran por separado el estado de salud de la conexión y la frescura
de los datos. Cambiar de entorno nunca recurre silenciosamente a otro nodo.

La web y el escritorio usan Prism/MUI. Un renderizador móvil nativo debe compartir
los tokens y contratos de interacción de Prism mientras utiliza controles nativos de
la plataforma; los componentes DOM de MUI no son componentes de React Native. Extraiga
el comportamiento compartido antes de crear un renderizador separado. Evalúe el
contenedor de escritorio según requisitos medidos de inicio, memoria, actualización y
aislamiento, en lugar de seleccionarlo por imagen de marca.

Las ejecuciones del lado del servidor sobreviven al cierre o suspensión del cliente.
Los clientes sin conexión pueden leer el estado en caché debidamente etiquetado y
editar borradores. Los comandos destructivos no se encolan silenciosamente para su
ejecución posterior. La aprobación desde un teléfono vuelve a validar en el servidor
el resumen exacto del plan, la revisión de destino, la autoridad del solicitante y la
expiración.

Las notificaciones contienen una referencia de evento opaca, no código fuente ni
secretos. Las notificaciones push nativas mediante APNs/FCM introducen servicios de
plataforma y exposición de metadatos; hágalas opcionales y describa ese límite. Los
despliegues privados pueden usar suscripciones en primer plano o una ruta privada de
notificaciones configurada explícitamente.

**Administrar un dispositivo móvil** es distinto de **usar un cliente móvil**. La
inscripción y un manifiesto de capacidades del dispositivo definen las operaciones
permitidas. Respete los permisos del sistema operativo y el consentimiento; las API
de iOS, Android, escritorio y dispositivos administrados no ofrecen un control
idéntico. Las operaciones de dispositivo no compatibles permanecen no disponibles.

## Velocidad mediante la reutilización de evidencia {#speed-through-evidence-reuse}

La evidencia de calificación solo es reutilizable para el artefacto exacto, el cierre
de dependencias, la versión del verificador y el entorno de ejecución relevante que
probó. Almacene esas identidades junto con el resultado e invalide únicamente el
subgrafo de dependencias afectado. Un árbol de trabajo mutable nunca es intercambiable
con un artefacto sellado. Las comprobaciones de la autoridad de destino actual, la
versión seleccionada y los efectos irreversibles se mantienen actualizadas en la
admisión.

Compile una vez; transfiera artefactos direccionados por contenido; reutilice cierres
instalados verificados; evite escaneos repetidos y copias de dependencias. Planifique
el trabajo de respaldo según la mutación real de datos y el punto de recuperación
requerido. Conserve su política de frescura y consistencia; no desactive los
respaldos para cumplir un objetivo de latencia. Prepare el candidato antes de cualquier
interrupción del servicio.

Perfil de referencia propuesto: un controlador local, diez proyectos independientes,
100 ejecuciones en espera, diez workers activos, 10,000 registros de operación
retenidos, SSD local y rutas LAN/WAN medidas por separado. Objetivos iniciales, no
afirmaciones actuales:

| Medición | Objetivo de aceptación |
| --- | --- |
| `--help` / `--version` local en caché | p95 inferior a 100 ms; sin escaneo del controlador ni del árbol de paquetes |
| Admitir una operación local preparada | p95 inferior a 250 ms, excluyendo la entrada humana explícitamente requerida |
| Respuesta de la UI a la entrada local | p95 inferior a 100 ms; el procesamiento de flujos no debe bloquear la interacción |
| Reconectar y establecer la frescura en LAN | p95 inferior a 2 s con tamaños de instantánea acotados |
| Interferencia entre proyectos independientes | Una ejecución bloqueada no añade serialización global a admisiones no relacionadas |
| Lanzamiento pequeño calificado, candidato instalado hasta aceptación del nodo | Objetivo de 1–5 minutos, con tiempos separados para respaldo, transferencia y reinicio |

Informe las mediciones en frío y en caliente, los tamaños de carga útil, el hardware,
los fallos y los tiempos de espera agotados. No excluya las ejecuciones fallidas ni
mueva el trabajo previo fuera de la ruta cronometrada para fabricar una mejora.

## Reglas de fallo y compatibilidad {#failure-and-compatibility}

| Situación | Comportamiento requerido |
| --- | --- |
| El worker desaparece antes de reclamar | Otro worker elegible puede reclamar la intención sin cambios |
| El worker desaparece después del despacho | Aísle su concesión (*lease*); reconcilie el ID de efecto estable antes de volver a despachar |
| El controlador no puede confirmar la admisión | Ningún efecto puede iniciarse a partir de esa solicitud no confirmada |
| La base de datos deja de estar disponible durante el trabajo | No admita nuevas mutaciones; conserve los resultados observados para su reconciliación sin fabricar éxito |
| Un nodo queda particionado | Acote el trabajo ya admitido; no transfiera el mismo efecto no idempotente a otro nodo sin aislar al destinatario original |
| El cliente o el modelo se desconectan | El trabajo propiedad del servidor y su presupuesto continúan según la política; la reconexión del transporte no crea una nueva tarea |
| Dos revisiones compiten por un espacio de trabajo | Aplique comparación e intercambio (*compare-and-set*) a una revisión; la otra recibe un conflicto con un nuevo requisito de revisión |
| Cambia el tiempo de ejecución o el esquema | Verifique los contratos compatibles y las migraciones antes de la activación; conserve artefactos de recuperación compatibles |
| El oráculo cambia durante una ejecución | Mantenga los criterios fijados de la ejecución; una nueva política de aceptación requiere una nueva evaluación explícita |
| Una devolución de llamada (*callback*) no puede reanudarse de forma segura | Marque su efecto como no confirmado o interrumpido y utilice su reconciliación declarada; no vuelva a ejecutar código arbitrario |

Las puertas de inyección de fallos deben cubrir cada límite entre la intención
durable, el despacho, el efecto externo y la confirmación del recibo. Ejecútelas
contra el receptor y el worker reales, incluyendo respuestas retrasadas o reordenadas
y mensajes duplicados. Las pruebas de aislamiento entre proyectos, cancelación,
revocación y presupuesto también deben ejecutarse bajo concurrencia. Una validación
únicamente con mocks no es suficiente.

## Orden de implementación y puertas de lanzamiento {#implementation-order}

1. **Base de operaciones compartida:** califique el ciclo de vida de MCP y la
   identidad restringida, centralice esquemas y recibos, y añada reconciliación
   durable de efectos y programación acotada. Las pruebas de inyección de fallos
   preceden al acceso de escritura de los agentes.
2. **Estudio de proyectos:** inspección de proyectos existentes y una plantilla de
   proyecto nuevo; adaptador de modelo local/privado; edición aislada, vista previa
   y aceptación independiente. Use el [arnés de verificación](./agent-harness.md)
   como contrato de ejecución.
3. **Automatización visual:** exponga el mismo grafo portable de Xec a través de
   Prism; la CLI y el lienzo producen revisiones canónicas y resultados idénticos.
4. **Federación:** añada pruebas de admisión de destinatarios, reserva de presupuesto,
   revocación y reconexión entre nodos independientes de Omnitron. Sin agentes
   remotos sin restricciones.
5. **Clientes:** primero estado compartido entre web y escritorio, luego inspección
   móvil nativa, decisiones y notificaciones; el control del dispositivo se entrega
   según la capacidad validada.

Cada etapa entrega una ruta vertical completa con diagnósticos y recuperación. No
publique botones incompletos ni oculte un contrato de servidor faltante detrás de
una comprobación solo en el cliente. Las operaciones existentes de la aplicación
siguen disponibles mientras se desarrollan estas capacidades.

## Ideas que demostrar, no eslóganes que entregar {#ideas-to-prove}

- **Revisión por consecuencia:** muestre los recursos afectados, los destinos de
  datos, el tiempo de inactividad y los efectos irreversibles antes de un cambio
  propuesto. Compare ese modelo con el recibo real de la operación tras la ejecución.
- **Reverificación selectiva:** mantenga un grafo de dependencias desde los requisitos
  hasta los artefactos y la evidencia, de modo que un invariante modificado invalide
  exactamente las pruebas que dependían de él. Pruebe el invalidador con aristas
  omitidas deliberadamente.
- **Evidencia portable con contenido privado:** otro nodo puede verificar la identidad
  del artefacto y la procedencia de la aceptación sin recibir código fuente ni
  registros en bruto. El acceso al cuerpo de la evidencia es una concesión separada;
  las firmas demuestran la procedencia, no la veracidad de la afirmación de un
  verificador malicioso.
- **Autonomía ganada dentro de un límite:** las evaluaciones exitosas repetidas
  pueden recomendar un manual de ejecución más acotado y preaprobado. Nunca concede
  nueva autoridad, cambia el oráculo ni aumenta un presupuesto por sí sola.

Estas son combinaciones propuestas de técnicas establecidas. Su valor debe medirse
frente a una implementación más sencilla; no se asumen ni la novedad ni la
superioridad universal.
