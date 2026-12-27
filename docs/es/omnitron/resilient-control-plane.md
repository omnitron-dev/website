---
id: "es/omnitron/resilient-control-plane"
slug: "/es/docs/omnitron/resilient-control-plane"
title: "Plano de control resiliente"
description: "Arquitectura objetivo para entornos, promoción verificada, ubicación, recuperación, escalado y operaciones de infraestructura delegadas."
locale: "es"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Plano de control resiliente {#resilient-control-plane}

Omnitron debe convertir la intención operativa en un estado de infraestructura verificado. Un
desarrollador, operador, ingeniero de seguridad o agente elige el resultado y sus restricciones
permitidas. La plataforma se encarga de la planificación, la admisión, la ejecución, la recuperación y la evidencia.
Añadir un botón conveniente alrededor de un comando de shell sin seguimiento no cumple este contrato.

:::info{title="Estado del diseño — 31 de octubre de 2026"}
Esta es la arquitectura objetivo y el contrato de aceptación de la implementación. El
[espacio de trabajo de topología](./topology.md) implementa la observación, los borradores de destino portables,
la validación y la aceptación durable. La verificación de versiones existente, la propiedad de procesos
residentes, la ejecución con Xec y la monitorización son cimientos reutilizables.

La ubicación automática en toda la flota, las migraciones de topología admitidas, la ejecución
delegada por agentes y la conmutación por error con estado no están implementadas en ese espacio de trabajo. Los siguientes
modelos y políticas especifican su desarrollo; no son nuevas opciones de configuración
que ya puedan habilitarse en `omnitron.config.ts`.
:::

## Un ciclo de vida, responsabilidad explícita {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

El bucle de reconciliación está dirigido por eventos, con reparación periódica acotada del inventario.
Un evento perdido debe retrasar la convergencia, no ocultar permanentemente la desviación. Los eventos despiertan al
controlador; el estado autoritativo y el diario de operaciones deciden lo que puede hacer.

Cada mutación sigue el mismo ciclo de vida. Los adaptadores de dominio determinan qué significan la ejecución
y la verificación. Un reinicio de proceso, una promoción de PostgreSQL y un cambio de ruta comparten
autorización, registro en el diario y observabilidad; no comparten una reversión universal ficticia.

| Capa | Posee | No debe duplicar |
| --- | --- | --- |
| Kysera | Transacciones de base de datos, utilidades de consulta y maquinaria de migración | Ubicación de infraestructura o ciclo de vida de nodos |
| Titan database | Integración de aplicaciones, ciclo de vida de bases de datos, fachada de migración y capacidades del proveedor | Un segundo motor de migración |
| Titan core / Netron | Contratos, propagación de entidades principales, transporte, ciclo de vida, diagnósticos y planificación de dependencias reutilizable | Política de proyecto/entorno |
| Titan PM | Procesos locales, grupos de procesos, supervisión, disponibilidad y flujos de trabajo en proceso | Programación de flota o conmutación por error de datos |
| Utilidad opcional de flujo de trabajo durable | Transiciones de operación persistidas, reconciliación de efectos, cancelación y contratos de compensación | Gestión de SSH, SQL o contenedores específica del proveedor |
| Xec | Ejecución local/remota, SSH, streaming, scripts y cancelación | Admisión de despliegues o política de permisos |
| Omnitron | Intención del entorno, recursos, ubicación, admisión de versiones, política de reparación, adaptadores y modelos de lectura para el operador | Otro supervisor de procesos, pila SSH o motor genérico de roles |
| Prism / Console / CLI | Interacción accesible, revisión, progreso y evidencia | Decisiones independientes de programación o autorización |
| Aplicación | Declaraciones de carga de trabajo/recursos, disponibilidad, recuperación de dominio y contratos de compatibilidad | Marcos privados de despliegue o reintento |

Mantén las capacidades opcionales importables de forma independiente. El daemon local básico no debería
requerir un servicio de consenso, un SDK de agentes, una cuenta en la nube ni un entorno de ejecución de contenedores.
Las capacidades no soportadas son descubribles y provocan un rechazo preciso del plan.

## Auditoría de los cimientos existentes {#audit-of-the-existing-foundations}

Estos hallazgos determinan la secuencia de implementación en lugar de una plataforma de reemplazo paralela.

| Implementación existente | Reutilización | Límite a cerrar antes de la ejecución autónoma |
| --- | --- | --- |
| Manifiestos de versión, compuertas, `verifiedOn`, atestaciones y sumas de comprobación de artefactos | Promover artefactos inmutables verificados | Atestar la combinación completa de ubicación/entorno de ejecución; la atestación actual en nodo rechaza deliberadamente la cobertura multinodo que no ha medido |
| Propietario residente y traspaso de backend | Mantener vivos los procesos de aplicación mientras se reemplaza el backend | El aislamiento del propietario local no es evidencia de que un servidor remoto perdido haya dejado de escribir |
| Despliegue de pilas y concesiones de ejecución de nodos | Serializar los efectos existentes de despliegue en el host | La identidad heredada `project/deployed/app` y la configuración de nodos por proyecto no pueden aislar pilas/asignaciones arbitrarias en un mismo host |
| Grupos de Titan PM | Concurrencia local, retroceso exponencial y estado de salud | Los grupos de host no deciden la capacidad de la flota ni la ubicación por dominios de fallo |
| Flujos de trabajo de Titan PM | Etapas, ordenación de dependencias y compensación | El estado de ejecución está en memoria; no es un diario de recuperación durable |
| Ejecución de pipelines | Revisiones evaluadas, salida acotada, cancelación e informes de ejecuciones interrumpidas | Los efectos externos interrumpidos no son reproducibles automáticamente |
| Almacén de estado SQLite y buzones de salida de telemetría | Durabilidad local y entrega confirmada de forma independiente | Un recibo de telemetría no es ni un quórum del plano de control ni prueba de la recuperación de la base de datos de una carga de trabajo |
| Concesión de clúster y sincronización de configuración | Épocas de PostgreSQL, transferencia de liderazgo del administrador y detenciones de pilas gestionadas verificadas por el destinatario y recuperación de aplicaciones retenidas | Cada efecto adicional requiere admisión por parte del propietario de su recurso. La distribución de la configuración y del historial de comandos tiene requisitos separados. |
| Roles existentes y `@omnitron-dev/access` | Jerarquía de roles compartida y coincidencia de permisos | La delegación con alcance por recurso, los presupuestos en vivo y las concesiones por paso necesitan aplicación forzosa; los nombres de roles por sí solos no los proporcionan |

Los límites de código fuente relevantes son `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
y `packages/titan-pm/src/process-workflow.ts`.

La ruta actual de detención remota también necesita un contrato de ciclo de vida confirmado por el nodo: desconectar
el par del maestro o borrar su estado local no puede contar como detener procesos remotos.
Ninguna migración automática puede depender de ese atajo. Todas las ediciones de destino aceptadas están
aisladas de la configuración ejecutable hasta que una ruta de ejecución cumpla estos límites.

## Modelo de recursos {#resource-model}

Usa un único modelo canónico de entorno. Las pilas existentes se convierten en su superficie de compatibilidad;
no mantengas un programador de entornos no relacionado junto al gestor de pilas.

| Recurso | Identidad estable y significado |
| --- | --- |
| Proyecto | Límite de propiedad; los nombres visibles pueden cambiar sin cambiar la identidad |
| Entorno | `dev`, `test`, `stage`, `prod` u otro nombre; política de versiones, cuotas, vinculaciones y objetivos de disponibilidad |
| Carga de trabajo | Aplicación/servicio lógico, referencia de artefacto, adaptador de ejecución, recursos, disponibilidad y contrato de estado |
| Réplica / asignación | Una revisión particular de una carga de trabajo ubicada en una encarnación de nodo con reservas de recursos |
| Nodo | Identidad de máquina registrada, encarnación actual, capacidades verificadas y capacidad medida; su dirección es reemplazable |
| Grupo de nodos | Recursos elegibles, dominios de fallo, política de reserva, límites de confianza y presupuesto de adquisición |
| Vinculación de servicio | Una relación lógica consumidor/proveedor resuelta a puntos de conexión reales y referencias a secretos en la ejecución |
| Recurso de datos | Identidad de almacenamiento, propiedad de replicación/respaldo, evidencia de recuperación, RPO y RTO |
| Ruta | Relación de tráfico o publicación, estrategia de actualización y condiciones de disponibilidad |
| Operación | Intento durable de materializar un plan revisado, con pasos, recibos y estado de recuperación |

El ID de nodo, la encarnación de nodo, el ID de carga de trabajo, la ranura de réplica y el PID del proceso son distintos.
Reutilizar una dirección IP no debe heredar la autoridad de ejecución ni la identidad de escritor de un servidor
muerto. Un nodo de reemplazo se inscribe como una nueva encarnación y se verifica antes de su admisión.

El estado deseado, el admitido y el observado son revisiones separadas:

- **Deseado** describe el objetivo que aceptó un actor autorizado.
- **Admitido** identifica el plan exacto, el conjunto de artefactos, la revisión de política y las reservas
  de recursos autorizados para producir efectos.
- **Observado** contiene evidencia de un propietario/entorno de ejecución, su momento de observación y
  su frescura. La falta de evidencia es `unknown`, no cero, saludable ni detenido.

Cada recurso tiene una propiedad de campos explícita. La intención gestionada en Git no puede ser
reescrita silenciosamente por Console o por un agente. Console puede proponer un cambio sobre ella, u operar
campos asignados a la política en tiempo de ejecución. La admisión resuelve conflictos en lugar de confiar
en el último controlador que escribió.

## De un equipo portátil a producción {#from-a-laptop-to-production}

El desarrollo usa código fuente local y retroalimentación rápida. Test/stage/prod consumen versiones
inmutables bajo la política del entorno. La promoción a producción hace referencia a la misma identidad de
artefacto verificado en lugar de recompilar desde el árbol de trabajo actual del desarrollador.
Reutiliza los contratos existentes de [manifiesto de versión y verificación](./releases.md).

Un conjunto de artefactos debe identificar las revisiones de origen, el bloqueo de dependencias, la plataforma/arquitectura,
la compatibilidad del entorno de ejecución, los artefactos de la aplicación, el conjunto de migraciones y el esquema de configuración.
Los secretos siguen siendo referencias versionadas. Una rotación de secretos o un cambio de política puede invalidar
un plan pendiente sin exponer valores en su resumen criptográfico ni en la interfaz de usuario.

Los frontends estáticos requieren una elección explícita: configuración en tiempo de ejecución con un único paquete
inmutable, o variantes compiladas y atestadas por separado dentro de un mismo manifiesto de versión. Un paquete de
pruebas con puntos de conexión integrados no puede declararse idéntico byte a byte a un paquete de producción
diferente. De manera similar, las compilaciones multiarquitectura mantienen sumas de comprobación distintas en la misma versión.

La promoción avanza mediante compuertas específicas del entorno: verificación de artefactos, capacidad,
compatibilidad de datos, disponibilidad del candidato, pruebas de humo y comprobaciones de tráfico. Un resultado de
un nodo no puede atestar cada réplica. Almacena de forma persistente las mediciones exactas y las condiciones de frescura
usadas para admitir el siguiente entorno.

Ejecuta las migraciones de esquema una sola vez bajo el contrato de coordinación existente de Titan database/Kysera,
no una vez por réplica. Prefiere cambios de expansión/contracción que permitan que las revisiones antigua y nueva
de la aplicación se solapen. Una reversión de versión debe evaluar explícitamente la compatibilidad de esquemas y
datos; cambiar un enlace simbólico de aplicación no puede deshacer una migración irreversible.

## Ubicación y capacidad de reserva {#placement-and-reserve-capacity}

Separe la viabilidad de la clasificación. Una máquina con poca carga pero incompatible no es
una candidata. Esta distinción también aparece en el [modelo de planificación de Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
el trabajo lógico y las asignaciones de nodos están separados, las restricciones de los candidatos preceden a la puntuación
y los planes concurrentes requieren comprobaciones de conflictos de admisión.

Las comprobaciones de viabilidad incluyen:

- Permisos de entorno/pool, identidad y encarnación del nodo, y estado de mantenimiento o cuarentena.
- SO, arquitectura, versión del runtime y capacidades requeridas de ejecución, almacenamiento y red.
- CPU, memoria, disco, E/S y otros recursos declarados, incluidas las reservas pendientes.
- Accesibilidad de los servicios requeridos, localidad de los datos y restricciones de conexión de almacenamiento.
- Distribución entre dominios de fallo, antiafinidad, coubicación requerida, puertos y presupuesto de disponibilidad.
- Evidencia suficientemente reciente de capacidad y salud; la falta de mediciones no significa inactividad.

Clasifique únicamente a los candidatos viables mediante una política versionada y determinista. Considere
el margen efectivo disponible, la presión, la localidad, la distribución entre dominios de fallo, el coste de arranque esperado
y el coste operativo. Exponga cada componente de puntuación y cada restricción rechazada en el plan.
Un desempate estable evita movimientos inexplicables entre nodos equivalentes.

La contabilidad de recursos debe distinguir las reservas gestionadas de la carga no gestionada. No
reste dos veces tanto la reserva como el uso para la misma carga de trabajo. Reserve margen para el sistema
operativo y tenga en cuenta el solapamiento temporal durante el despliegue. Actualice la carga no gestionada
medida y rechace los planes obsoletos antes de confirmar las reservas en el almacén autoritativo.

Un porcentaje de CPU por sí solo es insuficiente: un 90 % en distintos números de núcleos no representa la misma
capacidad, y un servicio limitado por memoria no puede ubicarse solo porque la CPU esté inactiva. Distinga
la aplicación estricta de la contabilidad informativa. Un nodo sin la capacidad requerida de aislamiento o de aplicación
de límites de recursos no puede alojar una carga de trabajo cuya política exija esa garantía.

Los nodos de reserva en caliente están registrados, autenticados, sanos, son compatibles y están incluidos en el
inventario antes de un incidente. Las máquinas en frío o inalcanzables no son capacidad utilizable de forma
inmediata. La política del pool distingue la reserva de emergencia de la capacidad de escalado ordinaria
y registra cuándo la recuperación consume la reserva.

Si ningún nodo preferido cumple los requisitos, una política de emergencia acotada puede permitir la ubicación
temporal en otro nodo elegible con una expiración definida, un techo de recursos y una tarea de remediación.
Aun así, debe satisfacer las restricciones de seguridad, datos y disponibilidad mínima. Nunca desaloje
silenciosamente otro servicio crítico ni exceda su cuota para hacer que el plan parezca exitoso.

## Recuperación sin propietarios competidores {#recovery-without-competing-owners}

La pérdida de RPC implica pérdida de observación. Una partición de red puede dejar la aplicación
original atendiendo a usuarios o escribiendo en su base de datos. Iniciar un escritor único de reemplazo
únicamente a partir de esa evidencia no es seguro. Kubernetes documenta el mismo peligro de identidad
al [forzar la eliminación de una instancia con estado inalcanzable](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

La secuencia de recuperación es explícita:

1. Detectar un SLO incumplido o una observación obsoleta; clasificar el fallo de proceso, fallo de host,
   fallo de dependencia, fallo del plano de control o conectividad desconocida.
2. Aplicar antirrebote (debounce), retroceso exponencial (backoff) y un presupuesto de fallos compartido. Poner en cuarentena una revisión que falla
   o una dependencia caída en lugar de mover repetidamente cada aplicación dependiente.
3. Obtener la autoridad requerida por el contrato de estado de la carga de trabajo. Aislar (fence) al escritor
   anterior cuando sea necesario; un arrendamiento (lease) de controlador expirado por sí solo no demuestra que su
   proceso o escritura externa se hayan detenido.
4. Seleccionar y reservar atómicamente una asignación de reemplazo viable.
5. Materializar los artefactos verificados y la configuración. Recuperar o adjuntar datos únicamente a través
   del adaptador propietario y su evidencia de recuperación declarada.
6. Iniciar y verificar la preparación (readiness), la identidad, las dependencias y la consistencia de los datos.
7. Publicar rutas/endpoints, drenar el tráfico antiguo donde sea alcanzable y confirmar el cambio.
8. Registrar el resultado observado, liberar las reservas obsoletas e informar sobre cualquier recurso
   retenido o efecto sin resolver. La limpieza es una acción admitida por derecho propio.

Un nodo antiguo que regresa de una partición se pone en cuarentena para su reconciliación. No puede
reclamar su antigua asignación ni su autoridad de escritura solo porque tenga la misma dirección.
Evite la oscilación automática de retorno (failback); mover desde una ubicación de emergencia a su destino
final requiere otro plan y otra comprobación del presupuesto de disponibilidad.

### Contratos de estado {#state-contracts}

| Clase de carga de trabajo | Evidencia de recuperación requerida |
| --- | --- |
| Manejador de solicitudes sin estado | Artefacto verificado, réplica lista, pertenencia al enrutamiento y comportamiento de solicitudes seguro frente a duplicados |
| Trabajador de cola o periódico | Propiedad de arrendamiento/reclamación, semántica de confirmación (acknowledgment) e idempotencia o deduplicación de efectos |
| Escritor único | Prueba de aislamiento (fencing) aceptada por la autoridad de datos/recursos antes de que comience otro escritor |
| Base de datos replicada | Término/líder confirmado por el adaptador, posición de replicación, política de quórum y aislamiento del primario anterior |
| Servicio restaurado desde copia de seguridad | Copia de seguridad/suma de verificación verificada, finalización de la restauración, posición de reproducción y límite explícito de pérdida de datos aceptada |
| Estado local del nodo sin fuente de recuperación | Ubicación bloqueada con una razón precisa de datos faltantes |

El RPO y el RTO son objetivos declarados, no promesas inferidas a partir de la salud de un contenedor.
Mida la recuperación alcanzable frente a ellos. PostgreSQL, Redis, el almacenamiento de objetos y otros
servicios con estado conservan sus propios protocolos de recuperación. No reemplace esos protocolos
con una copia genérica de volumen ni confunda la replicación de monitorización con la replicación de datos de aplicación.

## Escalado al nivel correcto {#scaling-at-the-correct-level}

Titan PM controla la concurrencia del pool local. Omnitron controla las asignaciones de la flota y
la capacidad agregada de las cargas de trabajo. Cada variable de decisión tiene un único propietario. La política de flota
establece un presupuesto de trabajadores por asignación para que los controladores locales y globales independientes no puedan
multiplicar entre sí sus decisiones de escalado.

Utilice señales de carga de trabajo además de la presión de recursos: percentiles de latencia, antigüedad/profundidad de cola,
rendimiento (throughput), saturación del bucle de eventos, coste de arranque y presupuesto de errores. Las políticas acotan el mínimo
y máximo de réplicas, la tasa de cambio, las ventanas de estabilización, el tiempo de enfriamiento (cooldown) y el coste total de recursos.
Una cola en crecimiento provocada por una base de datos no disponible no debe activar trabajadores ilimitados.

Las métricas desconocidas u obsoletas bloquean la reducción de escala (scale-down). El calentamiento y la preparación determinan si una nueva
réplica es elegible para ser medida. Múltiples señales requieren reglas de combinación explícitas.
Kubernetes HPA ofrece una útil [referencia sobre el conservadurismo ante métricas faltantes y la estabilización](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron debe exponer sus propias entradas de decisión y límites en lugar de copiar ciegamente una fórmula porcentual.

Separe el escalado de la carga de trabajo de la adquisición de nodos. Utilice primero la capacidad registrada adecuada;
luego consuma las reservas aprobadas. El aprovisionamiento de máquinas específico del proveedor es opcional y
requiere su propia política de costes, credenciales y dominios de fallo. Las cargas de trabajo bare-metal, virtuales y
basadas en contenedores siguen siendo expresables sin una integración obligatoria con la nube.

## Operaciones duraderas y disponibilidad del plano de control {#durable-operations-and-control-plane-availability}

Un diario de operaciones registra la intención inmutable y cada transición de estado. El registro
mínimo incluye identificadores de operación y paso, actor y delegación, identificadores de destino y encarnaciones,
generación deseada, resúmenes criptográficos (digests) de artefactos y argumentos, revisión de política, reservas de recursos,
época de autoridad, fecha límite, intento, efectos esperados y contrato de recuperación.

Persista la admisión, las reservas, el estado de la operación y la entrada de la bandeja de salida de despacho (dispatch-outbox) de forma atómica.
Una respuesta perdida se reconcilia por ID de operación. Reintentar la entrega de transporte puede repetir una
solicitud; el recibo duradero del nodo permite distinguirlo de un efecto nuevo.
No prometa ejecución externa exactamente una vez: los adaptadores deben deduplicar un
ID de efecto estable o determinar su resultado existente antes de realizar otro intento.

Los estados de operación útiles son `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` y
`needs-intervention`. Un vencimiento de plazo puede producir `unknown`. La cancelación es una solicitud hasta que
el ejecutor confirma qué se detuvo. La compensación es una operación separada con sus propios
recibos y fallos; no debe ejecutarse simultáneamente con un efecto sin resolver.

Reutilice y extraiga los mecanismos existentes de flujo de trabajo de Titan hacia una capacidad opcional de
ejecución duradera a medida que se implementen sus contratos de almacenamiento y reconciliación. Mantenga
compatible la fachada PM en proceso existente. No introduzca otro ejecutor de DAG en
Omnitron, otro planificador en Console ni una afirmación de flujo de trabajo persistente respaldada por un mapa en memoria.

El almacén de autoridad admite dos modos explícitos:

| Modo | Garantía y limitación |
| --- | --- |
| Controlador local / único | Transacciones SQLite y recibos duraderos en una autoridad; las cargas de trabajo existentes sobreviven al reinicio del controlador, pero la pérdida de la máquina de autoridad requiere restauración |
| Controlador HA | Un historial transaccional autoritativo, admisión por comparación e intercambio (compare-and-swap), épocas de aislamiento monótonas y semántica de conmutación por error certificada; sin mutaciones sin autoridad |

El proveedor de alta disponibilidad (HA) puede utilizar un despliegue de PostgreSQL operado de forma independiente a través de
la base de datos de Titan / Kysera cuando su configuración de replicación y conmutación por error cumpla ese contrato.
Un proveedor opcional consolidado respaldado por consenso es otra implementación, no una
nueva dependencia obligatoria. No construya un segundo algoritmo de consenso simplificado en torno a
la clase de elección actual. Las capacidades del almacén deben verificarse, no inferirse a partir del
nombre del producto. Las [garantías documentadas de etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/)
ilustran por qué las lecturas autoritativas, las escrituras confirmadas y las observaciones asíncronas son garantías diferentes.

El propietario del efecto verifica y persiste las épocas de ejecución. Un JWT válido o la
creencia de un controlador de que es líder es insuficiente. La reversión de estado en un nodo,
la restauración del almacén de autoridad y la reinscripción de un nodo requieren una reconciliación explícita de encarnación/época.
El almacén de control y su ruta de arranque (bootstrap) no pueden depender únicamente de una
aplicación que el controlador no disponible deba iniciar primero.

## Seguridad y paridad de agentes {#security-and-agent-parity}

Extienda el sistema existente de roles y permisos; no agregue una lista de permitidos exclusiva para agentes. El alcance de los recursos
cubre organización/proyecto, entorno, carga de trabajo, pool de nodos, recurso de datos y
operación. Las capacidades distinguen leer, diseñar, admitir, ejecutar, cancelar,
promover, drenar, cambiar políticas y destruir recursos retenidos.

La autoridad efectiva de un agente es la intersección de los derechos actuales de su propietario,
la delegación, el alcance específico de la ejecución, la expiración, los presupuestos y la política. Una aprobación satisface una condición
de aprobación requerida; no otorga un permiso faltante. Vuelva a comprobar la autoridad en la admisión
y en cada efecto con privilegios. La revocación impide efectos futuros e invoca la política de
contención declarada para el trabajo que ya está en ejecución. Consulte [operaciones delegadas](./agents.md).

El nodo se inscribe con una identidad de máquina y una relación de confianza verificada. Vincule la identidad
de transporte al ID del nodo remitente; autentique los mensajes de elección y control; limite las credenciales
de ejecución de corta duración a la audiencia, los recursos, la operación y la época. Reemplace la dependencia de
reclamaciones de pertenencia anónimas y de secretos de firma de nodos ampliamente reutilizables antes de automatizar la alta disponibilidad.

Los planes exponen los efectos y las identidades de recursos sin valores secretos. El intermediario privilegiado resuelve los secretos
en el momento de la ejecución y los oculta en los registros, recibos y exportaciones. Una
operación arbitraria de SSH o script conlleva la autoridad de sistema operativo de su cuenta de destino; no puede
heredar un permiso restringido de «reparar un servicio» simplemente por estar envuelta en una llamada a la API.

La auditoría de intención precede a los efectos y el resultado sigue a la verificación. Una copia de auditoría consultable
puede no estar disponible temporalmente si el diario duradero de autoridad registra la operación;
el fallo del diario autoritativo bloquea nuevos efectos. Exporte la auditoría de seguridad a un
destino independiente sujeto a una política de retención. Una tabla local de solo anexión (append-only) no es a prueba de manipulaciones
frente a un administrador del host.

## Interacción con el producto {#product-interaction}

El espacio de trabajo de entorno de Console debe mantener visibles el alcance, la generación deseada y el estado de salud actual sin duplicar encabezados grandes. Ofrece vistas lógicas de carga de trabajo, ubicación física, dependencia de datos y rutas sobre el mismo modelo de recursos. Los estilos de línea y la evidencia del inspector distinguen las relaciones declaradas, observadas y desconocidas.

Al seleccionar un entorno se muestra su versión verificada, disponibilidad, presión de capacidad/reserva y operaciones activas. Al editar una carga de trabajo se abre un inspector compacto para réplicas, requisitos de recursos, entorno de ejecución, enlaces y políticas. Arrastrar una ubicación crea una propuesta preliminar; solo un plan revisado y admitido puede ejecutarla.

La revisión presenta los nodos elegidos y rechazados, las diferencias de recursos, el tráfico afectado, el impacto en la disponibilidad, los requisitos de recuperación de datos y los límites de compensación. La ejecución muestra el progreso real de los pasos, las marcas de tiempo y los recibos. El trabajo desconocido permanece visible con la siguiente acción de diagnóstico segura. No hay porcentajes ficticios para una operación cuya duración no se puede estimar.

Utiliza la gestión de foco de Prism/MUI, inspectores adaptables y comandos de teclado. Los mismos identificadores de operación semánticos y errores estructurados impulsan el JSON de la CLI y las herramientas de agentes. Las vistas guardadas, los atajos de teclado y el diseño de la topología son preferencias del usuario; no mutan la infraestructura. Prefiere las actualizaciones incrementales de eventos y las lecturas de inventario consolidadas frente a consultar toda la flota por separado desde cada panel.

## Ingreso distribuido y publicación de servicios {#distributed-ingress-and-service-publication}

El modelo admite puertas de enlace, servicios de origen, trabajadores de protección y controladores de publicación como cargas de trabajo y relaciones tipadas ordinarias. Separa un borde de tráfico de un borde de control/publicación: un publicador Onionbalance no es un proxy HTTP en la ruta de solicitud. Su [diseño](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) fundamenta ese límite del adaptador. Las defensas de punto de introducción de Tor y un desafío de prueba de trabajo HTTP son mecanismos diferentes, con métricas y políticas distintas.

Los adaptadores de ruta declaran comprobaciones seguras de actualización/reversión, propagación y disponibilidad. La capacidad de reserva y los dominios de fallo independientes también se aplican a los trabajadores de protección. La carga de protección no debe consumir los últimos recursos del plano de control ni omitir silenciosamente el aislamiento del origen. Cada adaptador opcional informa las capacidades que realmente implementa.

## Compuertas de entrega {#delivery-gates}

| Etapa | Resultado requerido antes de habilitarla |
| --- | --- |
| Observación y espacio de trabajo objetivo | Evidencia cualificada por nodo; estados desconocidos; esquemas cerrados; protección contra edición concurrente; sin mutación implícita en tiempo de ejecución |
| Ejecución durable | Núcleo de flujo de trabajo compartido, pasos/bandeja de salida/recibos persistidos, incertidumbre explícita, propiedad de efectos autenticada por nodo, nombres seguros para asignación y ciclo de vida remoto acotado |
| Ubicación y reparación sin estado | Reservas, capacidad reciente, dominios de fallo, disponibilidad/enrutamiento, ejecución cercada, uso acotado de reserva y recuperación ante reinicios |
| Recuperación con estado | Adaptadores por servicio; copias de seguridad/replicación probadas; evidencia de RPO/RTO; cercado de escritor antiguo; rechazo cuando la evidencia es insuficiente |
| Autoridad de HA | Semántica de almacenamiento certificada, pruebas de contención multicontrolador, épocas durables, manejo de particiones e inicio/restauración independiente |
| Escalado y adquisición adaptativos | Política multiseñal estabilizada, coordinación de presupuesto local/global, límites de costo, seguridad de reducción de escala y decisiones explicables |

Usa por defecto la observación y los planes revisados. Habilita acciones automáticas acotadas por entorno solo después de que el adaptador y la política correspondientes superen su compuerta. Una operación no admitida sigue siendo un rechazo explícito de capacidad, no un despliegue “exitoso” incompleto.

La matriz de verificación debe incluir solicitudes/respuestas perdidas, entrega duplicada, fallo antes/después de la confirmación, reemplazo de nodo en la misma dirección, particiones y líderes obsoletos, desfase de reloj, discos llenos, concesiones expiradas/revocadas, métricas obsoletas, conflictos de puertos, reservas concurrentes, artefactos defectuosos, migraciones fallidas, manejadores tardíos, compensación fallida y retorno de un escritor antiguo. Ejercita los mismos escenarios mediante CLI y Console, y demuestra que las aplicaciones no relacionadas permanecen en ejecución durante las actualizaciones del plano de control.

Una implementación inicial es publicable cuando su conjunto de capacidades anunciado está verificado, sus casos no admitidos son explícitos y los procedimientos de recuperación reproducen la evidencia almacenada. La calidad industrial radica en la solidez y claridad de esas garantías, no en la cantidad de controles o adaptadores expuestos a la vez.

## Auditoría y diseño de despliegue multiproyecto {#multi-project-deployment-audit-and-design}

El plano de control utiliza un registro de proyecto para la propiedad, un stack para el entorno previsto, un resumen de manifiesto para el artefacto y una identidad de nodo y época de propietario para la ejecución. Los operadores humanos y los agentes usan los mismos métodos Netron autenticados. Un destino puede alojar varios proyectos. La infraestructura compartida necesita un propietario y consumidores explícitos.

| Límite | Comportamiento implementado | Implicación operativa |
| --- | --- | --- |
| Código fuente y compilación | Una compilación enviada fija las revisiones del proyecto y del SDK. El controlador programa distintos proyectos en ranuras acotadas. Cada trabajo es dueño de sus registros, cancelación y directorio de compilación. | Otro equipo puede enviar una solicitud mientras una compilación está en curso. Un envío duplicado para el mismo proyecto identifica su trabajo existente. |
| Capacidad del compilador | Los trabajos esperan en orden FIFO en un controlador con ranuras llenas. El registro del trabajo sobrevive al reemplazo del controlador. | CLI y Console exponen resultados en cola, en ejecución, detenido, fallido, interrumpido y completado. Un recibo de finalización ausente requiere inspección. |
| Transporte de artefactos | Una compilación de controlador puede publicar sus artefactos verificados en un almacén compatible con S3 configurado y registrar el resumen del índice. Una descarga verifica los archivos contra el índice y admite el manifiesto antes de exponer la versión en el catálogo receptor. | Un compilador y un controlador de despliegue deben tener acceso al mismo almacén. Un punto de conexión MinIO de bucle invertido en cada host puede referirse a depósitos diferentes. |
| Admisión de destino | La comprobación de versión y el inicio del stack comparten comprobaciones de fuente, compuerta, entorno de ejecución y ubicación. Una aplicación congelada suministra su propio SDK. | Pruebas y producción pueden tener una ubicación distinta. Diagnostica los bytes de versión faltantes, las entradas de fuente divergentes y un entorno de ejecución incompatible antes de cambiar procesos. |
| Propiedad de mutación | El controlador obtiene concesiones de despliegue renovables para los nodos afectados. Un comando remoto ambiguo conserva su cerco de ejecución ante una pérdida de conexión. | Los nodos distintos admiten escritores independientes. Las mutaciones nativas en un host compartido actualmente se serializan. Un despliegue inmutable puede esperar a un titular identificado mientras libera todas las demás concesiones de destino. Un tiempo de espera agotado requiere observar la operación previa. |
| Datos y reversión | Las sumas de comprobación de migración, el historial de despliegue, la evidencia de lanzamiento en tiempo de ejecución y la disponibilidad de la aplicación son observaciones separadas. | Vuelve a aplicar un artefacto verificado previo solo después de comprobar su compatibilidad de datos. Una migración aditiva puede sobrevivir a la reversión. Un proceso heredado sin atestación se muestra como no reportado. |
| Supervisión | Un propietario residente mantiene vivos los procesos de aplicación durante una transferencia de backend compatible. El reemplazo del propietario tiene su propio ciclo de vida y comprobaciones de capacidad. | Un equipo de aplicaciones puede desplegar en un nodo compatible mientras otro equipo califica una actualización de plataforma. El reemplazo de un propietario compartido requiere su propia ventana de mantenimiento revisada. |

### Aislamiento en un host compartido {#isolation-on-a-shared-host}

El nodo receptor conserva la declaración de infraestructura, el estado observado y las credenciales de servicio para cada proyecto y stack. Los controladores actuales solicitan únicamente las credenciales de base de datos, caché y almacenamiento declaradas para el despliegue. Una solicitud de credenciales sin alcance es rechazada en un nodo que aloja varias asignaciones. Los nombres de contenedores, los puertos publicados superpuestos y un origen de montaje compartido con un usuario con permisos de escritura entran en conflicto con otra asignación registrada. Los montajes compartidos de solo lectura siguen siendo utilizables. Una instancia de infraestructura verificada de alcance único heredada en la transferencia puede continuar sirviendo a su stack original.

Una ranura de compilación aísla la programación, la cancelación y el directorio de compilación. El código del proyecto registrado aún se ejecuta con la cuenta del SO del compilador. Usa compiladores y recursos de prueba separados para proyectos que no confían mutuamente entre sí. Los roles de operador del controlador actualmente abarcan todos los proyectos registrados. El aprovisionamiento de nodos y la infraestructura escribible siguen usando una concesión a nivel de host. La recuperación de aplicaciones retenidas en un clúster inscrito tiene operaciones firmadas separadas. Su adaptador de despliegue requiere cercado del receptor antes de poder admitir una nueva versión remota.

### Requisitos para operaciones independientes en un host compartido {#requirements-for-independent-operations-on-a-shared-host}

La concesión de escritura nativa exclusiva actual también protege operaciones globales del host, como aprovisionar un servicio de ejecución o cambiar el ingreso. Acortarla de forma segura requiere que el receptor demuestre el conjunto de escritura de cada mutación. Las ranuras de aplicación y las credenciales pertenecen a un proyecto y un stack. Un puerto publicado pertenece a una dirección enlazada y un protocolo. Una migración de base de datos pertenece a una base de datos física y a un espacio de nombres de migración. Un servicio del sistema o volumen compartido tiene un propietario declarado. Múltiples controladores deben adquirir esos recursos en un orden determinista y revalidar la propiedad en el receptor antes de aplicar una mutación.

Una operación de despliegue debe conservar su entidad principal iniciadora autenticada, el proyecto y el stack, el manifiesto inmutable y la selección previa, la época de propietario observada, el conjunto de recursos y los recibos por fase. La recuperación primero observa cada efecto completado. Un trabajador puede reintentar una lectura o una carga direccionada por contenido. Repetir una migración incierta, una detención de proceso o un cambio de tráfico requiere reconciliación con el servicio propietario. Los clientes pueden reconectarse de forma segura al mismo identificador de operación.

La compilación actual se ejecuta en el controlador o en un compilador de CI nativo configurado explícitamente. Dirigir una compilación automáticamente a un trabajador Linux inscrito requiere un entorno de compilación declarado, una política de confianza, límites de recursos y una revisión de código fuente portátil. Las máquinas de desarrollo pueden ser la única fuente de una confirmación privada. Un trabajador debe verificar la revisión Git suministrada y el bloqueo del registro antes de ejecutar código del proyecto en su entorno de compilación. Las credenciales de aplicación activas deben permanecer fuera de ese entorno.

### Escenarios de aceptación {#acceptance-scenarios}

* Envía dos proyectos, cancela un tercer trabajo en cola y observa el progreso independiente y los estados de salida en CLI y Console.
* Reemplaza el controlador después de que se haya escrito un manifiesto final y antes de que se entregue el resultado de un trabajo. Recupera el resultado desde el manifiesto. Si el manifiesto está ausente, expón la interrupción.
* Intenta una segunda escritura en un destino ocupado. Informa el titular y el alcance sin emitir otra mutación. Un despliegue en un destino disjunto puede continuar.
* Interrumpe el enlace RPC después de una solicitud que cambia de estado y antes de su respuesta. Conserva el cerco, reconecta e inspecciona el efecto registrado antes de continuar.
* Ejercita las transiciones hacia adelante y hacia atrás en el ejecutable real de Node y la ABI. Verifica de forma independiente el artefacto admitido, la disponibilidad de la aplicación, el registro de migraciones de base de datos y el tráfico restaurado.
