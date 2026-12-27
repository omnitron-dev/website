---
id: "es/omnitron/flows"
slug: "/es/docs/omnitron/flows"
title: "Flujos de eventos"
description: "Observa un host, modela decisiones y envía una notificación, una tarea de mantenimiento revisada o trabajo para un miembro de Studio."
locale: "es"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Flujos de eventos {#event-flows}

Un flujo convierte una observación en una decisión en el controlador propietario del espacio de trabajo. Un administrador puede diseñarlo en **Flujos**. Un líder de Studio puede proponer el mismo grafo en una sala de equipo. Ambos se abren en el mismo editor, con el mismo catálogo de componentes, validador y vista previa con eventos de muestra.

:::info{title="Vista previa interactiva"}
Prueba el monitor de disco siguiente con un evento de muestra antes de activar un flujo en un host.
:::

El punto de entrada público `@omnitron-dev/omnitron/flows` expone los tipos de grafo, la validación, el registro y el evaluador de vistas previas que utiliza el editor. Una vista previa calcula los nodos visitados y los efectos propuestos. La activación autoriza al controlador a entregarlos. [Índice de la API](../reference/api-index.mdx)

## Crea un monitor de espacio en disco {#disk-space}

Comienza con la plantilla de espacio en disco. Elige un volumen en el controlador, establece el intervalo e introduce un umbral bajo y un umbral de recuperación más alto. Las salidas predeterminadas registran una notificación local cuando el espacio escasea y otra al recuperarse.

El ejemplo grabado a continuación entra en el estado bajo por debajo de 10 GiB y se recupera a los 12 GiB. Recorre las observaciones para ver cuándo corresponde ejecutar una acción. Las muestras fueron evaluadas por el motor de flujos de Omnitron.

<DiskFlowTrace hydrate="visible" locale="es" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Elige la fuente, introduce un evento de muestra e inspecciona las conexiones resaltadas. La vista previa enumera los datos y efectos que llegarían a cada destino. Guarda el borrador, verifica el espacio de trabajo de destino y activa su revisión aprobada. El controlador registra las observaciones y entregas posteriores en su historial local. Un operador de proyecto puede previsualizar una propuesta del equipo y usar **Enviar para revisión del administrador** para compartir su definición con los administradores de este controlador. El proyecto y la pila determinan dónde aparece el borrador y a qué acciones puede apuntar. El operador recibe un comprobante de esa revisión. La sala privada, las conversaciones con proveedores y los conectores permanecen con el equipo. Un administrador abre el borrador enviado en el espacio de trabajo de destino y lo revisa antes de activarlo.

## Elige una acción {#actions}

| Componente | Resultado |
| --- | --- |
| Notificación local | Registra una notificación visible para el operador en el espacio de trabajo del flujo. |
| Asignar una tarea de Studio | Envía la asignación configurada al equipo y miembro específicos. La entrega identifica el turno resultante. |
| Solicitar revisión de pipeline | Prepara la revisión del pipeline seleccionada para que la inspeccione un administrador. |
| Ejecutar pipeline de lanzamiento aprobado | Inicia el pipeline de mantenimiento del proyecto fijado mediante pasos de lanzamiento locales acotados. Las lecturas de disco y los mensajes entrantes nunca se convierten en parámetros de comando. |

Para automatizar la limpieza, primero publica y califica una tarea de mantenimiento del proyecto que conozca qué datos posee. Vincula su pipeline de lanzamiento local y su revisión a la rama baja. Una segunda señal durante el mismo intervalo de poco espacio mantiene abierto el incidente. La siguiente limpieza vuelve a ser elegible después de la recuperación y una nueva caída. Un administrador puede pausar el flujo e inspeccionar las entregas individuales. [Ejecución y recuperación de pipelines](./automation.md)

## Conecta una fuente de eventos {#sources}

Una fuente manual acepta una entrada de prueba. Una fuente de eventos entrantes selecciona un tipo de evento. Los clientes Netron autenticados envían un evento a una activación específica, y el controlador puede observar eventos del ciclo de vida de pilas en vivo dentro de su espacio de trabajo. Un controlador sin conexión pierde las transmisiones locales. El controlador informa la contrapresión antes de la admisión. La fuente de disco lee los bytes disponibles del sistema de archivos bajo la cuenta del sistema operativo del controlador.

Un evento identifica su nodo de origen, su tipo y sus valores con nombre. Usa **Seleccionar campos** para limitar los datos que llegan a una salida. Las ramas pueden actuar de forma independiente. El controlador confirma conjuntamente el evento procesado, la condición y los ID de entrega. Repetir el mismo evento enviado devuelve el comprobante original. Cambiar su contenido bajo la misma identidad genera un conflicto.

## Supervisa una malla desde un controlador {#mesh}

Elige **Nodo inscrito** como fuente de disco. Selecciona el nodo en el registro de flota y el punto de montaje exacto informado por su demonio. La revisión vincula el identificador del nodo, el punto de conexión de gestión y la clave de host SSH aprobada. Una lectura reciente y autenticada lleva el ID del nodo, el montaje y los bytes disponibles al grafo. El controlador que activó el flujo es propietario de sus umbrales, notificaciones y comprobantes de entrega.

Un par desconectado, un montaje ausente o una clave de host modificada aparecen como un error de origen. El estado de umbral anterior permanece vigente hasta que llega una muestra válida. Reemplazar el registro o cambiar su identidad de confianza requiere una nueva revisión. Varios flujos en el mismo controlador comparten una instantánea del par durante una pasada de muestreo.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abre **Eventos recientes** en un flujo guardado para ver **Muestreo interrumpido** y **Muestreo reanudado**. La primera observación fallida abre una brecha. Los fallos repetidos mantienen abierta esa brecha. Cuando un controlador se reinicia tras omitir un intervalo, el historial también identifica el plazo incumplido. La siguiente medición válida guía la decisión. Los valores históricos dentro de una brecha son desconocidos.

Coloca un monitor de disco y su pipeline de limpieza calificado en el propio controlador del volumen cuando la limpieza deba continuar durante una partición de red. Para una supervisión centralizada, selecciona el par inscrito como fuente y mantén las notificaciones en el controlador del operador. El despliegue y la recuperación de la flota tienen sus propios comprobantes específicos del destino. Cada sala de Studio y diario de flujo tiene un único controlador propietario. [Arquitectura de nodos y flotas](./architecture.md)

Para permitir que un segundo controlador sea propietario de un flujo de notificación manual, envíale un borrador inactivo para su revisión local. El administrador de destino decide si lo activa. [Enviar un flujo a otro controlador](./studio.md#peer-flow-review)

## Extiende un controlador {#components}

Cada componente declara su versión, campos y puertos de salida. Los desarrolladores pueden instalar un paquete de componentes JSON acotado en `$OMNITRON_HOME/flow-components.json` y cargarlo al iniciar el controlador. Combina las transformaciones de campos integradas y una decisión final opcional. El componente resultante aparece en el editor humano y en el catálogo MCP del líder. Su huella digital contribuye a la revisión aprobada del flujo.

Por ejemplo, un componente **Reserva de disco** puede seleccionar `freeBytes` y aplicar un umbral con valores mínimo y de recuperación definidos por el operador. Expone los mismos puertos **low** y **recovered** en cada proyecto. Un paquete mal formado genera un diagnóstico mientras los componentes integrados siguen disponibles. El registro versionado también está disponible para hosts personalizados a través de `@omnitron-dev/omnitron/flows`. [Trabajar con un equipo de Studio](./studio.md#team-room)

## API programática de flujos — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valida, compila y previsualiza flujos sin conexión y sin iniciar un demonio usando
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

| Exportación | Función |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Construye el monitor de disco estándar de cuatro nodos (`host.disk@1` → `logic.threshold@1` → dos ramas `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida la estructura, el límite de nodos (`maxFlowNodes = 64`), la aciclicidad y los esquemas de campos por componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila un índice de adyacencia una sola vez o ejecuta una vista previa única que devuelve `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida la identidad del evento y los límites de datos escalares (máximo 32 claves, 16 KiB) y comprueba los tipos de eventos reservados del demonio (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registra componentes versionados personalizados (`name@version`) e inspecciona los descriptores de nodo disponibles (`FlowNodeDescriptor`) |
