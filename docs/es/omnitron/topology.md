---
id: "es/omnitron/topology"
slug: "/es/docs/omnitron/topology"
title: "Espacio de trabajo de topología"
description: "Inspecciona las ubicaciones físicas y las conexiones configuradas, revisa los cambios de destino y mantén la intención de destino separada de la ejecución en tiempo de ejecución."
locale: "es"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Espacio de trabajo de topología {#topology-workspace}

Usa **Topología** para responder tres preguntas: qué está declarado, dónde se está ejecutando
y qué evidencia respalda cada conexión. Usa **Espacio de trabajo** para diseñar y revisar
una ubicación de destino para un proyecto y un stack.

:::note{title="Límite de ejecución"}
El espacio de trabajo guarda la intención de destino. **Aceptar destino** y `omnitron topology apply`
no modifican la configuración ejecutable del proyecto, no inician ni detienen aplicaciones, no migran
datos ni afectan a la reanudación automática. El despliegue habitual de stacks continúa utilizando los
stacks configurados del proyecto. Un destino no es una migración admitida en tiempo de ejecución.

El reemplazo automático de nodos, la programación de flotas basada en recursos y la conmutación por error
de bases de datos se especifican en el [diseño del plano de control resiliente](./resilient-control-plane.md).
No se habilitan al guardar un destino.
:::

## Leer el mapa de infraestructura {#read-the-infrastructure-map}

El mapa global combina el inventario real de procesos y contenedores de este demonio con
observaciones remotas de stacks en todos los proyectos registrados. La selección de un proyecto o stack
acota esa vista. Las tarjetas de réplica tienen una identidad de nodo físico: dos nodos que ejecutan
la misma aplicación siguen siendo ubicaciones independientes.

| Evidencia | Significado |
| --- | --- |
| Observación de proceso | El demonio propietario respondió con este proceso y su estado |
| Observación de contenedor | El entorno de ejecución propietario devolvió el estado y la salud de este contenedor |
| Endpoint configurado | La configuración de lanzamiento de la aplicación nombra este destino |
| Dependencia declarada | La aplicación declara una dependencia de inicio |
| Observación desconocida | No se pudo leer esta fuente; no se ha demostrado ausencia ni fallo |

Las conexiones derivadas de la configuración no garantizan tráfico activo. Un endpoint
de loopback se conecta únicamente a un servicio en el mismo nodo físico. Un endpoint ambiguo
no se asocia arbitrariamente a la primera base de datos coincidente. Un contenedor que se ha
detenido no está saludable solo porque su última comprobación de estado haya tenido éxito.

Las observaciones remotas conservan los errores por nodo y las horas de observación. Una réplica
inalcanzable no borra una réplica saludable, no se convierte en un inventario vacío ni cuenta como
una aplicación detenida confirmada. Los resúmenes lógicos de aplicaciones pueden mostrarse degradados mientras
el inspector de nodos explica qué ubicación no pudo leerse.

Arrastrar el grafo cambia únicamente la disposición de la vista. La búsqueda, la vista de grafo o lista, el inspector
de conexiones y la [navegación por teclado](./console.md#topology) siguen disponibles sin
editar la intención de despliegue.

## Aislamiento de servicios de aplicación {#application-service-isolation}

La topología de procesos es el grafo RPC local dentro de un lanzamiento de aplicación. Cada
aplicación que declara `topology.expose` o `topology.access` recibe su propio
contexto nativo de Netron y un listener Unix privado, propiedad del propietario del proceso
residente. El espacio de nombres de administración del backend es independiente.

Dos proyectos, stacks o instancias pueden exponer el mismo nombre y versión de servicio
sin compartir un proveedor. Por ejemplo, `sample/dev/quotes` y
`sample/test/quotes` pueden exponer ambos `CollectorWorker`; cada consumidor resuelve
el worker de su propia aplicación mediante `createToken('topology:CollectorWorker')`.
No se necesita renombrar servicios ni configurar espacios de nombres adicionales.

Dentro de una aplicación, cada par nombre/versión de servicio tiene un proveedor declarado.
Un segundo proveedor produce un error de inicio; Omnitron nunca reemplaza a otro proveedor
de forma silenciosa. Los proxies de pool conservan el balanceo de carga de PM, y los proxies singleton resuelven
el proceso hijo actual tras un reinicio sin reemplazar las definiciones de servicio de los consumidores.

Las mismas comprobaciones acotadas de descubrimiento se aplican a pools y procesos individuales. Una aplicación
permanece en estado `starting` hasta que sus procesos hijos declarados hayan iniciado y la publicación
de proveedores haya finalizado; un proceso hijo listo por sí solo no puede anunciar en línea una aplicación inacabada. Los servicios
invocables faltantes, los metadatos inválidos y los fallos de RPC conservan los nombres de la aplicación y del
proveedor en el error de inicio. La inspección mediante la CLI y los detalles de la aplicación en la Console
leen el mismo fallo registrado. Un inicio fallido libera los recursos de ese lanzamiento;
una limpieza incompleta permanece bajo propiedad y puede reintentarse en lugar de
notificarse como una detención exitosa.

Detener o recompilar una aplicación cierra únicamente su listener y sus proveedores.
El traspaso del backend conserva estos contextos mantenidos por el propietario. Los SDK de aplicaciones selladas
existentes siguen utilizando su contrato de bootstrap y la API `topology.access`. Un propietario anterior
debe actualizarse para obtener este aislamiento; la capacidad se notifica como
`applicationTopology@1`, y la actualización de un propietario requiere un reinicio planificado de la aplicación.

Las conexiones intencionales hacia los servicios públicos de otra aplicación utilizan un endpoint
de Netron explícito. Una búsqueda simple entre hermanos nunca recurre a otra aplicación ni
al socket de administración. Los directorios Unix usan permisos `0700` y los sockets usan `0600`;
esto separa los espacios de nombres de enrutamiento, mientras que las cuentas del sistema operativo y los contenedores proporcionan
aislamiento entre cargas de trabajo que no confían mutuamente entre sí.

## Cobertura de declaraciones {#declaration-coverage}

Abre **Declaraciones** para el proyecto seleccionado para actualizar los metadatos de bootstrap
que utiliza el mapa. Esta acción administrativa lee cada bootstrap único en un
proceso separado y confirma sus declaraciones `requires` y `omnitronConfig` en
el almacén SQLite del demonio. No invoca hooks de ciclo de vida de la aplicación ni inicia
un stack. Las importaciones pueden ejecutar código confiable del proyecto: la actualización es una operación
explícita de administración, mientras que las lecturas habituales de un lector nunca importan código de bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

La ventana de lectura está acotada a 30 segundos por bootstrap y a 90 segundos para todo el
proyecto. Una declaración fallida o no leída conserva su instantánea anterior y una advertencia de
cobertura visible; la CLI finaliza con un código distinto de cero ante resultados parciales. Actualiza después de recompilar
aplicaciones o cambiar sus dependencias. Un tiempo de espera agotado de HTTP no equivale a una cancelación:
recarga el mapa para inspeccionar la cobertura confirmada antes de reintentar.

Expande **declaraciones disponibles** debajo de la barra de herramientas para inspeccionar la fuente
y la hora de captura de cada aplicación. El grafo JSON y `topology show` exponen la misma cobertura:

| Fuente | Significado |
| --- | --- |
| `entry` | Sin bootstrap; las dependencias provienen de la entrada de aplicación configurada |
| `launch` | Declaración capturada por el propietario de ejecución al cargar esta aplicación |
| `snapshot` | Declaración persistida procedente de una actualización explícita o de la preparación del stack |
| `memory` | Metadatos de compatibilidad disponibles únicamente en una caché o punto de control de un proceso anterior |
| `missing` | Declaraciones de bootstrap no disponibles; la configuración explícita por sí sola es insuficiente para una cobertura completa |

Un nuevo propietario transporta las declaraciones de lanzamiento a través de traspasos del backend. Las instantáneas persistidas
también sobreviven a un reinicio en frío del backend. El grafo informa de un archivo de bootstrap
capturado modificado o faltante sin ejecutarlo. Su hash cubre el archivo de bootstrap fuente o compilado
seleccionado, **no todo el árbol de dependencias importadas**. Una instantánea no es un
observador continuo de código ni una prueba de conexiones activas. El fallo, la fuente y la hora
de captura permanecen visibles en lugar de convertir una dependencia desconocida en una ausente.
Los registros de declaraciones privadas permanecen en el almacén del demonio; las respuestas de visualización contienen
identidades de endpoint saneadas, evidencia de dependencias y cobertura, nunca valores de entorno
ni credenciales.

## Diseñar un destino {#design-a-target}

1. Selecciona un proyecto y un stack, luego abre **Espacio de trabajo**.
2. En **Ubicación**, elige las aplicaciones habilitadas del proyecto y asígnalas a los
   nodos de flota registrados. Un destino local no tiene nodos remotos; un destino remoto tiene
   uno; un destino en clúster tiene uno o más.
3. Inspecciona **Conexiones**. Los entornos de ejecución de los servicios provienen de las mismas reglas de
   normalización y enlace de infraestructura que el aprovisionamiento. Si se desconoce si un servicio mantiene estado, permanece
   sin verificar; el diagrama no otorga permiso para reubicar una base de datos.
4. **Guardar borrador** o pulsa Ctrl/Command+S. El guardado está protegido frente a ediciones concurrentes
   desde otra sesión de la Console o de la CLI.
5. **Revisar plan** para inspeccionar adiciones, eliminaciones, metadatos de nodo anteriores/posteriores y problemas bloqueantes. Un plan está
   vinculado a la configuración actual y a la revisión del borrador, y caduca después de diez minutos.
6. **Aceptar destino** almacena ese ID de plan exacto. Deja sin cambios la configuración de despliegue y reinicio.
   Exporta el destino portátil con **Exportar JSON**.

Los lectores y operadores pueden inspeccionar el espacio de trabajo. Sus mutaciones requieren actualmente
el rol de administrador. El servidor aplica la misma restricción para la Console y la CLI.
Las definiciones de aplicaciones, los valores de entorno y las credenciales SSH no viajan en
el documento portátil ni en la configuración de stack para visualización.

Ante una edición concurrente o una configuración de proyecto modificada, recarga el destino guardado o
elige **Rebasar ediciones**. Rebasar carga la base más reciente conservando tus ediciones
localmente; guarda y revisa de nuevo. No fusiona ni aplica silenciosamente un plan en conflicto.
Cerrar un editor con cambios sin guardar pregunta antes de descartar las ediciones locales. Las ventanas estrechas utilizan un
diálogo de altura completa con el contenido alojado dentro de su región de desplazamiento.

## Paridad con la CLI {#cli-parity}

| Comando | Resultado |
| --- | --- |
| `omnitron topology refresh` | Captura administrativa explícita de declaraciones sin reiniciar cargas de trabajo |
| `omnitron topology show` | Destino configurado, destino aceptado y brechas de observación |
| `omnitron topology export` | Documento JSON portátil |
| `omnitron topology draft` | Guardado de borrador protegido por revisión |
| `omnitron topology plan` | Validación y plan de revisión con caducidad |
| `omnitron topology apply` | Acepta un ID de plan de destino explícito; sin ejecución en tiempo de ejecución |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Un `topology export` normal escribe un documento portátil directamente. Con `--json`, la
envoltura estándar de la CLI contiene ese documento en `data`; extráelo antes de importarlo.

El espacio de trabajo JSON contiene `configured`, `desired`, `draft`, `plans`, `observed`,
evidencia de servicios y dependencias, y opciones de nodos registrados. `configured` es la
configuración ejecutable actual del proyecto. `desired` es el destino aceptado, o la ubicación
configurada cuando no se ha aceptado ninguno. Usa esta distinción en la automatización.

El documento portátil v1 es deliberadamente pequeño:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Los nombres deben identificar aplicaciones habilitadas. Se rechazan los campos desconocidos, las credenciales incrustadas en
el documento, los nodos o aplicaciones duplicados, las aplicaciones sin asignar y las dependencias inválidas.
Un `dependsOn` de inicio sigue siendo local: no puede convertirse en disponibilidad entre hosts
simplemente colocando su destino en otro lugar. El `port` del nodo es el puerto RPC del demonio,
no un puerto de base de datos, Redis o gateway.

## Durabilidad y límites {#durability-and-limits}

Los borradores, los destinos aceptados y el registro de aceptación correspondiente utilizan el almacén
SQLite del demonio local. La comparación de revisiones y la aceptación comparten una transacción
inmediata con durabilidad FULL WAL. Esto es durabilidad local, no consenso entre múltiples controladores
ni una garantía frente a la pérdida de la máquina y su disco. Haz copias de seguridad del estado del demonio
como parte de la recuperación del plano de control.

La ventana de planes recientes contiene veinte planes. Repetir un plan aceptado retenido
devuelve su resultado anterior; un ID de plan expulsado se rechaza y nunca se vuelve a ejecutar. Un plan obsoleto,
caducado o no aceptado inválido no puede cambiar el destino. La auditoría de PostgreSQL es un
registro adicional con capacidad de búsqueda; no es la autoridad sobre si la aceptación local
se confirmó.

El ejecutor actual admite subconjuntos de aplicaciones por nodo mediante la configuración de stack
existente. Una lista explícita `nodes[].apps` tiene prioridad sobre las etiquetas de rol;
una lista vacía no asigna ningún proceso de aplicación. Cuando se omite, los nodos de clúster
con rol `database` o `cache` conservan su valor predeterminado exclusivo de infraestructura; otras
ubicaciones conservan el valor predeterminado de todas las aplicaciones. El planificador, el observador y el ejecutor
comparten estas reglas. Las declaraciones de infraestructura siguen aprovisionándose por nodo declarado.
Esto **no** es ubicación selectiva de servicios, replicación de bases de datos existentes ni traslado automático de sus volúmenes.

Cambiar la etiqueta de rol de un nodo no crea un clúster de bases de datos. Reemplazar un host en
un destino no autoriza asumir una identidad de escritor. Esas operaciones requieren
los contratos de recursos, ejecución, aislamiento (fencing) y recuperación de datos del diseño del plano de control.
