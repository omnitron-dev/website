---
id: "es/omnitron/flows"
slug: "/es/docs/omnitron/flows"
title: "Flujos de eventos"
description: "Observa un host, modela decisiones y envía una notificación, una tarea de mantenimiento revisada o trabajo para un miembro de Studio."
locale: "es"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Flujos de eventos {#event-flows}

Un flujo convierte una observación en una decisión en el controlador propietario del espacio de trabajo. Un administrador puede diseñarlo en **Flows**. Un líder de Studio puede proponer el mismo grafo en una sala de equipo. Ambos se abren en el mismo editor, con el mismo catálogo de componentes, validador y vista previa de eventos de muestra.

:::info{title="Disponibilidad"}
Omnitron 0.4.15 incluye el editor y el entorno de ejecución del controlador. Prueba el monitor de disco a continuación con un evento de muestra antes de activarlo en un host.
:::

El punto de entrada público `@omnitron-dev/omnitron/flows` expone los tipos de grafo, la validación, el registro y el evaluador de vista previa que utiliza el editor. Una vista previa calcula los nodos visitados y los efectos propuestos. La activación autoriza al controlador a entregarlos. [Índice de la API](../reference/api-index.mdx)

## Construye un monitor de espacio en disco {#disk-space}

Comienza con la plantilla de espacio en disco. Elige un volumen en el controlador, establece el intervalo e introduce un umbral bajo y un umbral de recuperación más alto. Las salidas predeterminadas registran una notificación local cuando el espacio es bajo y otra al recuperarse.

El ejemplo registrado a continuación entra en estado bajo por debajo de 10 GiB y se recupera a los 12 GiB. Desplázate por las observaciones para ver cuándo corresponde ejecutar una acción. Las muestras fueron evaluadas por el motor de flujos de Omnitron.

<DiskFlowTrace hydrate="visible" locale="es" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Elige el origen, introduce un evento de muestra e inspecciona las conexiones resaltadas. La vista previa enumera los datos y efectos que llegarían a cada destino. Guarda el borrador, comprueba el espacio de trabajo de destino y activa su versión revisada. El controlador registra las observaciones y entregas posteriores en su historial local. Un operador del proyecto puede previsualizar una propuesta del equipo y usar **Enviar para revisión del administrador** para compartir su definición con los administradores de este controlador. El proyecto y la pila determinan dónde aparece el borrador y a qué acciones puede apuntar. El operador recibe un recibo de esa revisión. La sala privada, las conversaciones con proveedores y los conectores permanecen en el equipo. Un administrador abre el borrador enviado en el espacio de trabajo de destino y lo revisa antes de activarlo.

## Elige una acción {#actions}

| Componente | Resultado |
| --- | --- |
| Notificación local | Registra una notificación visible para el operador en el espacio de trabajo del flujo. |
| Asignar una tarea de Studio | Envía la asignación configurada al equipo y miembro específicos. La entrega identifica el turno resultante. |
| Solicitar revisión del pipeline | Prepara la revisión del pipeline seleccionada para que un administrador la inspeccione. |
| Ejecutar pipeline de lanzamiento aprobado | Inicia el pipeline de mantenimiento del proyecto fijado mediante pasos de lanzamiento locales acotados. Las lecturas de disco y los mensajes entrantes nunca se convierten en parámetros de comando. |

Para automatizar la limpieza, primero publica y califica una tarea de mantenimiento del proyecto que sepa qué datos posee. Vincula su pipeline de lanzamiento local y su revisión a la rama de nivel bajo. Una segunda señal durante el mismo intervalo de poco espacio mantiene abierto el incidente. La siguiente limpieza pasa a ser elegible después de la recuperación y de una nueva caída. Un administrador puede pausar el flujo e inspeccionar las entregas individuales. [Ejecución y recuperación de pipelines](./automation.md)

## Conecta un origen de eventos {#sources}

Un origen manual acepta una entrada de prueba. Un origen de eventos entrantes selecciona un tipo de evento. Los clientes Netron autenticados envían un evento a una activación específica, y el controlador puede observar en tiempo real los eventos del ciclo de vida de la pila en su espacio de trabajo. Un controlador desconectado pierde las difusiones locales. El controlador informa de la contrapresión previa a la admisión. El origen de disco lee los bytes disponibles del sistema de archivos bajo la cuenta del sistema operativo del controlador.

Un evento identifica su nodo de origen, su tipo y valores con nombre. Usa **Seleccionar campos** para limitar los datos que llegan a una salida. Las ramas pueden actuar de forma independiente. El controlador confirma de forma conjunta el evento procesado, la condición y los ID de entrega. Repetir el mismo evento enviado devuelve el recibo original. Cambiar su contenido bajo la misma identidad genera un conflicto.

## Supervisa una malla desde un controlador {#mesh}

Elige **Nodo inscrito** como origen de disco. Selecciona el nodo del registro de la flota y el punto de montaje exacto reportado por su demonio. La revisión vincula el identificador del nodo, el endpoint de gestión y la clave de host SSH aprobada. Una lectura reciente y autenticada introduce en el grafo el ID del nodo, el punto de montaje y los bytes disponibles. El controlador que activó el flujo es propietario de sus umbrales, notificaciones y recibos de entrega.

Un par desconectado, un punto de montaje faltante o una clave de host modificada aparecen como un error de origen. El estado de umbral anterior se mantiene vigente hasta que llega una muestra válida. Reemplazar el registro o cambiar su identidad de confianza requiere una nueva revisión. Varios flujos en el mismo controlador comparten una instantánea del par durante una pasada de muestreo.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abre **Eventos recientes** en un flujo guardado para ver **Muestreo interrumpido** y **Muestreo reanudado**. La primera observación fallida abre un vacío. Los fallos repetidos mantienen abierto ese vacío. Cuando un controlador se reinicia tras omitir un intervalo, el historial también identifica el plazo incumplido. La siguiente medición válida impulsa la decisión. Los valores históricos dentro de un vacío son desconocidos.

Coloca un monitor de disco y su pipeline de limpieza calificado en el propio controlador del volumen cuando la limpieza deba continuar durante una partición de red. Para una supervisión centralizada, selecciona el par inscrito como origen y mantén las notificaciones en el controlador del operador. El despliegue y la recuperación de la flota tienen sus propios recibos específicos del destino. Cada sala de Studio y diario de flujo tiene un único controlador propietario. [Arquitectura de nodos y flota](./architecture.md)

Para permitir que un segundo controlador sea propietario de un flujo de notificación manual, envíale un borrador inactivo para su revisión local. El administrador de destino decide si lo activa. [Enviar un flujo a otro controlador](./studio.md#peer-flow-review)

## Amplía un controlador {#components}

Cada componente declara su versión, campos y puertos de salida. Los desarrolladores pueden instalar un paquete de componentes JSON acotado en `$OMNITRON_HOME/flow-components.json` y cargarlo al iniciar el controlador. Compón las transformaciones de campos integradas y una decisión final opcional. El componente resultante aparece en el editor humano y en el catálogo MCP del líder. Su huella digital contribuye a la revisión del flujo evaluada.

Por ejemplo, un componente **Reserva de disco** puede seleccionar `freeBytes` y aplicar un umbral con valores mínimos y de recuperación definidos por el operador. Expone los mismos puertos **bajo** y **recuperado** en todos los proyectos. Un paquete mal formado produce un diagnóstico mientras los componentes integrados siguen disponibles. El registro versionado también está disponible para hosts personalizados a través de `@omnitron-dev/omnitron/flows`. [Trabajar con un equipo de Studio](./studio.md#team-room)
