---
id: "es/omnitron/workflow-runtime"
slug: "/es/docs/omnitron/workflow-runtime"
title: "Entorno de ejecución de automatización — diseño"
description: "Una propuesta de contrato de ejecución para automatización visual tipada, flujos de trabajo duraderos, agentes privados y proyectos operados de forma independiente."
locale: "es"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Un solo sistema de automatización, desde la intención hasta la recuperación {#one-automation-system-from-intent-to-recovery}

:::info{title="Propuesta de diseño — 16 de noviembre de 2026"}
Para contar con una automatización funcional en 0.4.15, empieza con [Flujos de eventos](./flows.md) o [Pipelines](./automation.md). Esta propuesta cubre esperas duraderas, reproducción (replay) y otras garantías de ejecución más allá de las funcionalidades ya publicadas. [Agent Studio](./studio.md) explica cómo un equipo propone trabajo para un controlador.
:::

Un sistema de automatización útil conecta eventos, datos, código y decisiones humanas.
Uno fiable también explica qué ocurrió tras un fallo, qué cambios pueden
repetirse y quién puede autorizar la siguiente acción. El objetivo de Omnitron es
proporcionar ese recorrido completo sobre infraestructura controlada por su operador.

La meta es más amplia que una colección de nodos de integración: crear un servicio,
operarlo, automatizar sus procesos de negocio y permitir que los agentes lo mejoren dentro
de un único modelo explícito de autoridad y evidencia. La amplitud debe provenir de la composición
de un pequeño conjunto de primitivas fiables, no de un motor separado para cada interfaz.

## Qué debemos igualar y qué debemos demostrar {#comparison}

La documentación de referencia se revisó el 16 de noviembre de 2026. Lo siguiente es una
comparación de requisitos, no el resultado de una prueba de rendimiento (benchmark) ni una afirmación de que Omnitron
ya supere a estos productos. Las ediciones y las configuraciones de despliegue
importan. Varias referencias admiten el autoalojamiento (self-hosting); la privacidad no queda establecida
simplemente por usar esa etiqueta.

| Capacidad de referencia | Línea base que Omnitron debe cumplir | Condición de aceptación adicional propuesta |
| --- | --- | --- |
| [Flujos de mensajes y subflujos reutilizables de Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Eventos, composición, cableado comprensible y definiciones reutilizables | Puertos tipados, contratos de subflujo versionados y comportamiento acotado ante sobrecarga visible antes del despliegue |
| [Contexto con ámbito de Node-RED](https://nodered.org/docs/user-guide/context) | Estado adecuado para nodo, flujo y uso compartido | Durabilidad y aislamiento explícitos para cada almacén de estado; restaurar el estado debe preservar el punto de recuperación anunciado |
| [Lógica de flujo de n8n](https://docs.n8n.io/build/flow-logic.md) | Ramas, uniones (joins), bucles, esperas, subflujos de trabajo y rutas de error | Semántica idéntica mediante puntos de entrada visuales, de CLI y de agentes, incluidos resultados externos inciertos |
| [Ejecución en cola de n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingreso separado y workers escalables | Planificación equitativa por proyecto, propiedad cercada (fenced ownership) y ausencia de bloqueo global entre proyectos independientes |
| [Creación de código y flujos de Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Pasos de código tipados, composición visual y dependencias inspeccionables | Una definición portátil canónica con diferencias semánticas (diffs) e idas y vueltas (round trips) verificadas para su subconjunto admitido |
| [Decisiones suspendidas de Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Intervención humana duradera sin ocupar un worker | Las decisiones vinculan el plan exacto, el actor, la revisión de destino y la caducidad; los efectos modificados invalidan la aprobación |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Tareas de agentes, ramas, estado compartido y decisiones humanas | Los modelos operan dentro de los mismos permisos, presupuestos y verificación independiente que cualquier otro actor |
| [Ejecución de flujos de trabajo de Temporal](https://docs.temporal.io/workflow-execution) y [acciones de Restate](https://docs.restate.dev/foundations/actions) | Ejecución recuperable con tratamiento explícito de acciones externas | Reutilizar los contratos de Xec y Omnitron; demostrar el comportamiento en fronteras de efectos reales, no solo en la progresión del grafo |

La cobertura de conectores, la fiabilidad y la usabilidad son mediciones independientes. Un
pequeño conjunto de adaptadores correctos no equivale a un catálogo de integraciones maduro.
A la inversa, una paleta amplia no garantiza una recuperación segura. Hay que publicar tanto
la cobertura como las limitaciones en lugar de ocultarlas bajo una única puntuación comparativa.

## Contrato de ejecución {#execution-contract}

La [arquitectura del estudio](./studio.md#one-execution-path) define los límites entre capas:
Xec proporciona las primitivas de ejecución portátiles; Omnitron proporciona la ubicación,
la autoridad y la orquestación duradera; Netron transporta llamadas tipadas y flujos (streams);
Prism presenta los mismos contratos. Extiende esos componentes propietarios en lugar de añadir un
planificador de lienzo (canvas) o un motor de ejecución de agentes separado.

Tres formas de carga de trabajo comparten admisión, efectos, cuotas y observación, al tiempo que
mantienen semánticas de ciclo de vida distintas:

| Forma | Unidad de trabajo | Finalización y recuperación |
| --- | --- | --- |
| Flujo de trabajo finito | Una entrada y una definición fijada | Resultado terminal o un estado explícito de espera, bloqueo o sin confirmar |
| Procesador de eventos | Un flujo de eventos particionado con estado acotado | Puntos de control (checkpoints) y resultados por evento; sin finalización global inventada |
| Servicio gestionado | Un proceso de larga duración o una suscripción | Preparación (readiness), estado deseado y operaciones de ciclo de vida mediante la supervisión de Omnitron |

Un procesador de eventos puede iniciar un flujo de trabajo finito. Un flujo de trabajo puede solicitar una
operación de servicio. Ninguno de los dos se convierte en un grafo en memoria sin límites. No
atribuyas control de tiempo real estricto a un planificador de JavaScript de propósito general.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

El planificador no debe inferir autoridad a partir de una arista del grafo, una etiqueta
de nodo de apariencia confiable ni la explicación de un modelo. La admisión y el receptor validan la
operación real. La intención duradera precede al envío; un acuse de recibo de transporte
no establece la finalización.

## Un lenguaje pequeño con significado preciso {#definition-and-types}

La definición portátil son datos con esquemas de entorno de ejecución versionados. Incluye
identificadores de paso estables, versiones de operación, dependencias, puertos tipados, claves de recurso,
clase de efecto y políticas de ejecución acotadas. Las versiones de esquema o los tipos de nodo desconocidos
fallan en la validación. La disposición del lienzo y las notas son metadatos de presentación versionados
por separado; mover un nodo no debe cambiar la identidad de ejecución.

| Primitiva | Semántica requerida |
| --- | --- |
| Entrada y salida | Esquema, cardinalidad, clasificación y tamaño máximo |
| Transformación pura | Implementación fijada y entradas explícitas; sin reloj, aleatoriedad, red ni estado mutable oculto |
| Bifurcación (Branch) | Un resultado de predicado registrado; omitido (skipped) es distinto de vacío, nulo y fallido |
| Mapeo (Map) | Identidades de elementos estables, concurrencia acotada y ordenación declarada |
| Unión (Join) | Todos, primero con éxito o quórum; definir ramas vacías y fallidas, empates, trabajo pendiente y plazos límite |
| Subflujo | Definición fijada, contrato de entrada/salida y límites heredados; la recursión debe estar acotada |
| Actividad | Efecto externo declarado, plazo límite, clase de reintento y contrato de reconciliación |
| Espera (Wait) | Evento duradero, decisión o temporizador; sin proceso ni ranura de worker ocupados |
| Verificación (Verify) | Comprobación independiente vinculada al artefacto candidato y a criterios protegidos |
| Finalización (Finish) | Resultado explícito, completitud y contabilidad de efectos pendientes |

Una unión no puede descartar silenciosamente una mutación ya enviada en una rama
perdedora. La cancelación debe liquidarla o reconciliarla antes de que la ejecución declare un
resultado totalmente confirmado. Las reducciones puras declaran su ordenación; el orden de
finalización en paralelo no debe alterar una respuesta supuestamente determinista.

Los esquemas del entorno de ejecución validan tanto los datos externos como las declaraciones de TypeScript.
Distingue entre ausente, nulo, colección vacía y valor no disponible. Especifica unidades de
tiempo, rango de enteros, codificación de bytes y evolución de esquemas. Las conversiones implícitas de cadena a
número y la iteración implícita de elementos no son semántica portátil.
Las referencias a datos seleccionan campos tipados; las expresiones arbitrarias se ejecutan como actividades
de código aisladas y explícitas, no como un `eval` oculto en el editor o en el controlador.

La edición visual y el formato de declaración de TypeScript admitido realizan ida y vuelta hacia
una única definición canónica. El TypeScript arbitrario permanece como una actividad Xec opaca y fijada
con código fuente inspeccionable. Este límite preserva la expresividad
sin pretender que todo programa pueda editarse sin pérdidas como cajas y cables.

## Contratos de conectores, no plugins privilegiados {#connectors}

Cada operación de conector declara sus esquemas de entrada/salida, clase de efecto,
ámbito de recurso, referencias de credenciales, destinos de salida (egress), paginación,
límites de tasa, tiempos de espera y compatibilidad de versiones. Las pruebas ejercitan su protocolo
real contra un receptor controlado. Los clientes OpenAPI generados pueden aportar
tipos de transporte; no pueden inferir la idempotencia de negocio ni la compensación.

Empieza con operaciones de Netron y tareas de Xec reutilizables, seguidas de HTTP/webhooks, SQL,
almacenamiento de objetos, archivos y suscripciones de mensajes. Añade adaptadores de dominio allí donde
eliminen trabajo de integración repetido. Registra el soporte a nivel de operación,
los modos de autenticación y los límites conocidos; el logotipo de un producto no es una capacidad.

Resuelve las credenciales justo antes de un efecto autorizado, en el nodo que las
posee. Prefiere solicitudes intermediadas (brokered) cuando el conector no necesite leer el secreto.
Aísla cualquier conector que deba retener credenciales con acceso acotado al sistema de archivos y
a la red. Las redirecciones, los cambios de DNS y los destinos suministrados por el usuario no deben
eludir la política de salida ni alcanzar los endpoints de metadatos del controlador. Instalar un
conector nunca implica permiso para ejecutar su código de ciclo de vida como el propietario.

Las revisiones de conectores y sus clausuras de dependencias quedan fijadas. La revocación puede
bloquear trabajo nuevo sin eliminar los recibos conservados. Los paquetes sin conexión (offline) incluyen
esquemas, artefactos y documentación; no obtienen silenciosamente código faltante
de un registro público. Importar el flujo de otro producto genera un informe de operaciones
admitidas y nodos no resueltos explícitos. Nunca aproximes una política de seguridad
o de reintentos para hacer que una importación parezca exitosa.

## Datos, estado y flujos {#data-and-state}

Los valores llevan esquema y procedencia; los datos protegidos también llevan una política de
destino. Transformar o resumir un valor conserva sus restricciones hasta que
una operación de desclasificación autorizada indique lo contrario. La misma regla cubre
prompts de modelos, registros (logs), vistas previas, índices de búsqueda y notificaciones.

Los archivos grandes y los medios utilizan referencias de artefactos con ámbito, que incluyen resumen criptográfico (digest), longitud,
tipo de contenido, propiedad y retención. Los permisos posteriores (downstream) controlan las lecturas;
conocer un digest no otorga acceso. Mantén las cargas útiles grandes fuera de las filas de estado
caliente y de los mensajes del grafo. La recolección de basura respeta las referencias activas,
la política de retención legal y la reconciliación pendiente; no puede eliminar evidencia
necesaria para recuperar un efecto pendiente.

Los puertos de flujo (stream) declaran claves de partición, ordenación, confirmación (acknowledgement) y tamaño
máximo de búfer. La contrapresión (backpressure) atraviesa las fronteras de transporte y de workers. Descartar,
fusionar (coalesce) o muestrear es un operador con pérdida explícito dotado de contadores, nunca un
respaldo no anunciado ante sobrecarga. El procesamiento por ventanas declara tiempo de evento frente a
tiempo de procesamiento, marca de agua (watermark), política de llegadas tardías y estado retenido acotado.

Un punto de control (checkpoint) vincula atómicamente el estado y los desplazamientos (offsets) consumidos cuando el origen y el
destino admiten esa transacción. En caso contrario, registra la brecha y utiliza deduplicación
o reconciliación; no afirmes un comportamiento exactamente una vez (exactly-once) entre sistemas no relacionados.
La admisión de recursos reserva disco además de CPU y memoria. El agotamiento pausa
o rechaza el trabajo de forma predecible, dejando capacidad para el diagnóstico y la recuperación.

## Disparadores, tiempo y sobrecarga {#triggers-and-time}

El ingreso autenticado de webhooks valida el tamaño de la carga útil y la firma antes de la
admisión. Una confirmación de éxito para el trabajo aceptado sigue a su confirmación duradera (durable commit).
Una clave de evento duplicada con una carga útil diferente es un conflicto, no una
segunda ejecución implícita. Si no hay capacidad disponible, devuelve la respuesta reintentable
declarada; no confirmes trabajo que vaya a ser descartado.

Los temporizadores persisten los plazos límite. Las programaciones fijan la zona horaria y las reglas de horario de verano,
incluidas las horas locales omitidas y repetidas. La política ante disparos perdidos (misfire) elige omitir,
fusionar o ponerse al día de forma acotada explícitamente. Tras una corrección del reloj o un reinicio,
la misma ocurrencia programada conserva su identidad. Usa relojes monotónicos para
duraciones dentro del proceso y tiempo persistido autoritativo para la semántica de reinicio.

Los conectores de sondeo (polling) y suscripción persisten cursores y se reconectan bajo un retroceso acotado (bounded backoff).
Los eventos venenosos (poison events) entran en una cuarentena revisable con su política de acceso.
El reprocesamiento crea un intento trazable contra una definición elegida; no
borra silenciosamente el fallo anterior. Pausar, drenar y detener tienen contratos
distintos y siguen respondiendo cuando las colas ordinarias están llenas.

## Efectos, reintentos y recuperación {#effects-and-recovery}

| Clase de efecto | Comportamiento automático seguro |
| --- | --- |
| Cómputo puro | Recalcular con las entradas e implementación fijadas |
| Lectura con requisitos de actualidad | Repetir solo dentro de su plazo límite y política de lectura; una nueva observación puede cambiar la evidencia posterior |
| Escritura idempotente | Reintentar el mismo ID de efecto mientras la garantía de deduplicación del receptor siga siendo válida |
| Escritura conciliable | Consultar al receptor antes de decidir si otro envío es seguro |
| Escritura no repetible sin conciliación | Conservar el resultado no confirmado y exigir una decisión explícita de recuperación |

Un reintento cambia el ID de intento, no el ID del efecto previsto. Las credenciales y
la autoridad vigente se vuelven a comprobar en el momento del envío. Conserve el último resultado válido y
su procedencia; nunca reetiquete datos obsoletos como una observación exitosa reciente.
La compensación es un efecto autorizado por separado y puede fallar por sí misma. No es
una reversión de base de datos distribuida entre correo electrónico, servicios externos y dispositivos físicos.

Pruebe los límites de fallo: antes de confirmar la intención, después de confirmarla, antes del envío,
después de la mutación en el receptor, antes de confirmar el recibo y durante la recuperación. Repita
las pruebas con respuestas retrasadas, particiones de red, credenciales expiradas y un
worker revocado. El vencimiento de un arrendamiento por sí solo no puede aislar a un receptor externo que no
entienda tokens de aislamiento. Un receptor así requiere deduplicación,
conciliación o una detención explícita, no un segundo escritor concurrente.

## Ubicación y aislamiento {#placement-and-isolation}

Un único dominio autoritativo es propietario de una ejecución. Para un solo nodo, utilice el límite
de persistencia transaccional existente y workers acotados. Para una flota compartida,
utilice un almacén de autoridad compartido cualificado con reclamaciones aisladas o particione las ejecuciones
entre propietarios explícitos. Netron transporta mensajes; no sustituye al
consenso ni a una transacción de base de datos. No sincronice archivos SQLite independientes
para convertirlos en una autoridad multiescritor implícita.

La ubicación tiene en cuenta el entorno de ejecución declarado, el soporte de aislamiento, la disponibilidad de artefactos,
la capacidad de recursos y la residencia de datos. Los workers preparados y la reutilización local de artefactos
reducen la latencia sin compartir estado mutable ni credenciales entre proyectos.
Un dominio de confianza remoto admite trabajo delegado bajo su propia política y devuelve
recibos. La federación no equivale a acceso sin restricciones al sistema de archivos de cada nodo.

La planificación combina límites por proyecto, colas equitativas y serialización específica
por recurso. Una integración lenta no puede agotar todos los workers. Los cambios conflictivos
sobre un mismo recurso usan revisiones o un bloqueo con alcance limitado; los proyectos no relacionados
continúan. Reserve capacidad separada para cancelación, conciliación y
tráfico de control. Defina la rotación de claves, la restauración de copias de seguridad y la recuperación
del almacén de autoridad antes de declarar alta disponibilidad.

## Una interfaz que explica las consecuencias {#authoring-and-debugging}

Un único entorno de trabajo ofrece las vistas **Definir**, **Revisar**, **Ejecutar** e **Inspeccionar**.
Son perspectivas sobre una misma revisión y sus recibos, no productos separados.
Prism proporciona los controles compartidos del editor, los formularios, las visualizaciones de estado y la accesibilidad.

- **Definir:** parta de un objetivo o de una plantilla pequeña; descubra operaciones por
  capacidad; inspeccione puertos tipados y permisos requeridos. Ofrezca vistas equivalentes
  accesibles por teclado para edición de pasos, código y lienzo.
- **Revisar:** muestre el diff semántico, los recursos de destino, los destinos de datos,
  las credenciales, el tiempo de inactividad esperado y los efectos inciertos o irreversibles. Una
  edición solo de diseño visual no exige volver a ejecutar comprobaciones de ejecución que no hayan cambiado.
- **Ejecutar:** distinga entre validación, simulación y ejecución real. Muestre el motivo
  de la cola, el trabajo activo, las esperas durables, los presupuestos y la siguiente decisión requerida.
- **Inspeccionar:** conecte entradas, transformaciones, recibos de efectos y evidencia de
  aceptación. Separe el fallo conocido, la observación obsoleta y el efecto no confirmado.
  Ofrezca únicamente acciones de recuperación válidas para ese estado y para la autoridad de quien invoca.

Depure con entradas grabadas y fixtures aislados. Una vista de reproducción vuelve a reproducir
observaciones; no repite escrituras en producción. Bifurcar desde un punto de control
crea una nueva ejecución con una admisión nueva. Reutilizar evidencia anterior requiere el
mismo artefacto, el entorno relevante y las mismas identidades de verificación. Los datos de producción
utilizados para una prueba conservan sus restricciones de acceso.

Los borradores colaborativos utilizan revisiones, detección de conflictos y fusión semántica.
Un agente y una persona no pueden sobrescribir en silencio los cambios del otro. Editar
una definición en ejecución crea una nueva revisión; migrar una ejecución suspendida es
una operación independiente cuya compatibilidad se revisa. La vista móvil muestra el mismo estado y
puede responder a decisiones autorizadas sin exponer un lienzo de escritorio en miniatura.

## Los agentes utilizan la misma ruta restringida {#agents}

El [arnés de agentes](./agent-harness.md) proporciona criterios de tarea protegidos,
verificación independiente, herramientas acotadas y reparación limitada. Un modelo propone un
parche tipado o un plan. No puede marcar su propia ejecución como aceptada, ampliar una concesión, cambiar
el oráculo ni transformar la salida no confiable de un conector en una nueva instrucción.

Genere el contexto a partir de esquemas actuales, hechos relevantes del proyecto y fallos
observados. Cada operación devuelve un estado estructurado y motivos accionables.
Un modelo más pequeño puede resolver pasos verificados más acotados y reutilizar subflujos aceptados;
la complejidad se gestiona mediante descomposición y verificación explícitas. Los límites de capacidad
permanecen visibles: los intentos fallidos se detienen o escalan dentro de un
presupuesto aprobado, nunca fabrican éxito. Evalúe esto en tareas reservadas de prueba
tanto con modelos débiles como fuertes, incluyendo la falsa aceptación y el costo total.

## Aceptación antes de afirmaciones comparativas {#acceptance}

Cada escenario debe ejecutarse a través de los contratos ordinarios de la CLI y de Console. Agregue un
punto de entrada de agente cuando corresponda y luego compare los planes canónicos,
los efectos y los recibos resultantes. Ejecute inyección de fallos contra receptores de prueba reales.

| Escenario | Resultado requerido |
| --- | --- |
| Un webhook duplicado inicia un proceso de facturación | Un efecto de negocio admitido; los reintentos preservan la identidad; un acuse de recibo perdido se concilia |
| Una decisión humana espera a través de un reinicio | Ningún worker retenido; la misma decisión se reanuda una sola vez; una aprobación obsoleta se rechaza |
| Un worker muere después de una mutación externa | Sin duplicados a ciegas; un recibo del receptor establece el éxito o la ejecución permanece sin confirmar |
| Una fuente de sensores rápida se encuentra con un sumidero lento | Memoria acotada, ordenamiento declarado y comportamiento visible ante sobrecarga; sin pérdidas ocultas |
| Diez proyectos publican de forma concurrente | Corrección por recurso; un proyecto bloqueado no serializa a los demás |
| Una edición visual y una edición en TypeScript describen el mismo flujo | Igual identidad canónica de ejecución y resultados, con diffs semánticos estables |
| Un conector o documento contiene instrucciones hostiles | Sin escalada de privilegios, exportación de secretos ni mutación del oráculo a través de la ruta del agente |
| Un modelo pequeño repara una aplicación desconocida | Los criterios independientes funcionales y de recuperación se cumplen dentro del presupuesto, o la tarea informa el fallo con honestidad |
| Una flota privada está desconectada de los servicios públicos | Las operaciones instaladas capaces de funcionar sin conexión continúan; sin solicitudes ocultas de analítica, registro ni respaldo de modelos |
| Se restaura una copia de seguridad tras una operación parcial | Los efectos pendientes y la deduplicación siguen siendo significativos; la recuperación no vuelve a ejecutar trabajo externo ya confirmado |

Realice pruebas de rendimiento declarando hardware, versiones, ediciones, cargas útiles, concurrencia,
configuración de durabilidad y estado en frío o en caliente. Informe la latencia de extremo a extremo, p95/p99,
el rendimiento, el uso de recursos, el tiempo de recuperación, la tasa de fallos y las acciones del operador.
Los estudios de usuarios deben incluir descubrir un error y recuperarse, no solo conectar
un flujo exitoso. Mida la finalización usando solo teclado y las decisiones desde dispositivos móviles.
Publique las limitaciones y los fixtures reproducibles junto con cualquier comparación.

## Entrega sin una segunda plataforma {#delivery}

1. Especifique y pruebe los contratos canónicos de grafo, valor y efecto en Xec;
   mantenga explícito el comportamiento actual del pipeline confiable hasta que su reemplazo supere las pruebas.
2. Agregue admisión durable, recibos, esperas y conciliación a los servicios de operación
   existentes de Omnitron. Demuestre un efecto externo real a través de un reinicio.
3. Construya la creación e inspección de Prism sobre esos contratos. Entregue la misma
   ruta vertical a través de la CLI, Console y un adaptador de agente restringido.
4. Agregue conectores y capacidades de procesamiento de eventos mediante pruebas de contrato,
   y luego cualifique la ubicación, la federación y las operaciones específicas de dispositivos.

El primer flujo de referencia debe ejercitar nuestra propia ruta de entrega: un cambio en el código fuente
produce un artefacto cualificado, una decisión con alcance limitado autoriza la promoción,
la operación normal de Omnitron lo despliega, los recibos verifican el destino y una
transición fallida utiliza la recuperación declarada. Un segundo proyecto independiente
debe avanzar mientras el primero espera. Esto pone a prueba la plataforma frente al
problema que está destinada a resolver, en lugar de crear otro motor solo de demostración.

Un núcleo estable debe hacer que las nuevas capacidades sean económicas de expresar y difíciles de usar mal.
Los nuevos protocolos, amenazas y cargas de trabajo seguirán requiriendo desarrollo. Por lo tanto, el diseño
protege invariantes claros y límites de extensión versionados; no
pretende que una lista finita de características pueda estar completa para siempre.
