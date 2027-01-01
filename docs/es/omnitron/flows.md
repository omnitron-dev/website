---
id: "es/omnitron/flows"
slug: "/es/docs/omnitron/flows"
title: "Flujos de eventos"
description: "Observa un host, modela decisiones y envía una notificación, una tarea de mantenimiento revisada o trabajo para un miembro de Studio."
locale: "es"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Flujos de eventos {#event-flows}

Un flujo convierte una observación en una decisión en el controlador propietario del espacio de trabajo. Un administrador puede dibujarlo en **Flujos**. Un líder de Studio puede proponer el mismo grafo en una sala de equipo. Ambos se abren en el mismo editor, con el mismo catálogo de componentes, validador y vista previa de eventos de ejemplo.

:::info{title="Vista previa interactiva"}
Prueba el monitor de disco a continuación con un evento de ejemplo antes de activar un flujo en un host.
:::

El punto de entrada público `@omnitron-dev/omnitron/flows` expone los tipos de grafo, la validación, el registro y el evaluador de vista previa que utiliza el editor. Una vista previa calcula los nodos visitados y los efectos propuestos. La activación autoriza al controlador a entregarlos. [Índice de la API](../reference/api-index.mdx)

## Construye un monitor de espacio en disco {#disk-space}

Comienza con la plantilla de espacio en disco. Elige un volumen en el controlador, establece el intervalo e ingresa un umbral bajo y un umbral de recuperación más alto. Las salidas predeterminadas registran una notificación local cuando el espacio es bajo y otra al recuperarse.

El ejemplo registrado a continuación entra en estado bajo por debajo de 10 GiB y se recupera a los 12 GiB. Recorre las observaciones para ver cuándo corresponde una acción. Las muestras fueron evaluadas por el motor de flujos de Omnitron.

<DiskFlowTrace hydrate="visible" locale="es" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Elige la fuente, ingresa un evento de ejemplo e inspecciona las conexiones resaltadas. La vista previa enumera los datos y efectos que llegarían a cada destino. Guarda el borrador, verifica el espacio de trabajo de destino y activa su revisión aprobada. El controlador registra las observaciones y entregas posteriores en su historial local. Un operador de proyecto puede previsualizar una propuesta de equipo y usar **Enviar para revisión del administrador** para compartir su definición con los administradores de este controlador. El proyecto y el stack determinan dónde aparece el borrador y a qué acciones puede apuntar. El operador recibe un comprobante de esa revisión. La sala privada, las conversaciones con proveedores y los conectores permanecen con el equipo. Un administrador abre el borrador enviado en el espacio de trabajo de destino y lo revisa antes de activarlo.

## Elige una acción {#actions}

| Componente | Resultado |
| --- | --- |
| Notificación local | Registra una notificación visible para el operador en el espacio de trabajo del flujo. |
| Asignar una tarea de Studio | Envía la asignación configurada al equipo y miembro específicos. La entrega identifica el turno resultante. |
| Solicitar revisión de pipeline | Prepara la revisión del pipeline seleccionado para que un administrador la inspeccione. |
| Ejecutar pipeline de lanzamiento aprobado | Inicia el pipeline de mantenimiento del proyecto fijado mediante pasos de lanzamiento locales acotados. Las lecturas de disco y los mensajes entrantes nunca se convierten en parámetros de comando. |

Para automatizar la limpieza, primero publica y califica una tarea de mantenimiento del proyecto que sepa qué datos posee. Vincula su pipeline de lanzamiento local y su revisión a la rama baja. Una segunda señal durante el mismo intervalo de poco espacio mantiene abierto el incidente. La siguiente limpieza pasa a ser elegible después de la recuperación y una nueva caída. Un administrador puede pausar el flujo e inspeccionar entregas individuales. [Ejecución y recuperación de pipelines](./automation.md)

## Conecta una fuente de eventos {#sources}

Una fuente manual acepta una entrada de prueba. Una fuente de eventos entrantes selecciona un tipo de evento. Los clientes Netron autenticados envían un evento a una activación específica, y el controlador puede observar eventos en vivo del ciclo de vida del stack en su espacio de trabajo. Un controlador desconectado pierde las difusiones locales. El controlador informa la contrapresión antes de la admisión. La fuente de disco lee los bytes disponibles del sistema de archivos bajo la cuenta del sistema operativo del controlador.

Un evento identifica su nodo de origen, tipo y valores con nombre. Usa **Seleccionar campos** para limitar los datos que llegan a una salida. Las ramas pueden actuar de forma independiente. El controlador confirma conjuntamente el evento procesado, la condición y los ID de entrega. Repetir el mismo evento enviado devuelve el comprobante original. Cambiar su contenido bajo la misma identidad genera un conflicto.

## Monitorea una malla desde un controlador {#mesh}

Elige **Nodo inscrito** como fuente de disco. Selecciona el nodo del registro de la flota y el punto de montaje exacto reportado por su daemon. La revisión vincula el identificador del nodo, el punto de conexión de administración y la clave de host SSH aprobada. Una lectura reciente y autenticada lleva el ID del nodo, el punto de montaje y los bytes disponibles al grafo. El controlador que activó el flujo es propietario de sus umbrales, notificaciones y comprobantes de entrega.

Un par desconectado, un punto de montaje faltante o una clave de host modificada aparece como un error de fuente. El estado de umbral anterior permanece vigente hasta que llega una muestra válida. Reemplazar el registro o cambiar su identidad de confianza requiere una nueva revisión. Múltiples flujos en el mismo controlador comparten una instantánea de par durante una pasada de muestreo. En pares Linux, `mesh.disk@1` mide `/` mediante `OmnitronInfra.inspectHostServices` fijado (verificando `/etc/os-release` anclado al montaje `/`) y lee los montajes no raíz mediante el método ligero `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abre **Eventos recientes** en un flujo guardado para ver **Muestreo interrumpido** y **Muestreo reanudado**. La primera observación fallida abre una brecha. Los fallos repetidos mantienen abierta esa brecha. Cuando un controlador se reinicia después de omitir un intervalo, el historial también identifica el plazo incumplido. La siguiente medición válida impulsa la decisión. Los valores históricos dentro de una brecha son desconocidos.

Coloca un monitor de disco y su pipeline de limpieza calificado en el propio controlador del volumen cuando la limpieza deba continuar durante una partición de red. Para supervisión centralizada, selecciona el par inscrito como fuente y mantén las notificaciones en el controlador del operador. El despliegue y la recuperación de la flota tienen sus propios comprobantes específicos del destino. Cada sala de Studio y diario de flujo tiene un único controlador propietario. [Arquitectura de nodos y flotas](./architecture.md)

Para permitir que un segundo controlador sea propietario de un flujo de notificación manual, envíale un borrador inactivo para su revisión local. El administrador de destino decide si activarlo. [Enviar un flujo a otro controlador](./studio.md#peer-flow-review)

## Extiende un controlador {#components}

Cada componente declara su versión, campos y puertos de salida. Los desarrolladores pueden instalar un paquete de componentes JSON acotado en `$OMNITRON_HOME/flow-components.json` (propiedad de la cuenta del daemon sin permisos de escritura para grupo u otros; hasta `64` componentes) y cargarlo al iniciar el controlador:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Compón las transformaciones de campo integradas y una decisión final opcional. El componente resultante aparece en el editor humano y en el catálogo MCP del líder. Su huella digital contribuye a la revisión del flujo evaluada.

Por ejemplo, el componente **Reserva de disco** anterior selecciona `freeBytes` y aplica un umbral con valores de piso y recuperación definidos por el operador. Expone los mismos puertos **bajo** y **recuperado** en cada proyecto. Un paquete malformado produce un diagnóstico mientras los componentes integrados siguen disponibles. El registro versionado también está disponible para hosts personalizados mediante `@omnitron-dev/omnitron/flows`.

Sobre RPC, `OmnitronFlows` expone `submitProposal({ project, threadId, proposalId })` para entregar propuestas de Studio a los administradores del proyecto, `list` paginado por cursor y `markNotificationsRead` (con `inboxFor` en `notifications`) para sincronizar los recibos de lectura por usuario junto con `OmnitronAlerts`. Al revertir un controlador a un lanzamiento sellado anterior, asegúrate primero de que las transferencias de flujos activas y los registros de diario más recientes sean compatibles con el entorno de ejecución de destino. [Trabajar con un equipo de Studio](./studio.md#team-room)

## API programática de flujos — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valida, compila y previsualiza flujos sin conexión y sin iniciar un daemon usando
`@omnitron-dev/omnitron/flows` (los grafos admiten hasta `maxFlowNodes` = `64`
nodos acíclicos y `128` aristas):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Exportación | Rol |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Construye el monitor de disco estándar de cuatro nodos (`host.disk@1` → `logic.threshold@1` → dos ramas `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida la estructura, el límite de nodos (`maxFlowNodes = 64`), la aciclicidad y los esquemas de campos por componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila un índice de adyacencia una sola vez o ejecuta una vista previa única que devuelve `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida la identidad del evento y los límites de datos escalares (máx. 32 claves, 16 KiB) y verifica los tipos de eventos reservados del daemon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registran componentes personalizados versionados (`name@version`) e inspeccionan los descriptores de nodos disponibles (`FlowNodeDescriptor`) |
