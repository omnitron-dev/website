---
id: "es/omnitron/topology"
slug: "/es/docs/omnitron/topology"
title: "Espacio de trabajo de topología"
description: "Inspeccione ubicaciones físicas y conexiones configuradas, revise cambios de destino y mantenga la intención de destino separada de la ejecución en tiempo de ejecución."
locale: "es"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Espacio de trabajo de topología {#topology-workspace}

Use **Topología** para responder tres preguntas: qué está declarado, dónde se está
ejecutando y qué evidencia respalda cada conexión. Use **Espacio de trabajo** para
diseñar y revisar una ubicación de destino para un proyecto y stack.

:::note{title="Límite de ejecución"}
El espacio de trabajo guarda la intención de destino. **Aceptar destino** y
`omnitron topology apply` no modifican la configuración ejecutable del proyecto, no
inician ni detienen aplicaciones, no migran datos ni afectan a la reanudación
automática. El despliegue habitual de stacks continúa usando los stacks configurados
del proyecto. Un destino no es una migración admitida en tiempo de ejecución.

El reemplazo automático de nodos, la programación de flotas basada en recursos y la
conmutación por error de bases de datos se especifican en el
[diseño del plano de control resiliente](./resilient-control-plane.md).
No se habilitan al guardar un destino.
:::

## Leer el mapa de infraestructura {#read-the-infrastructure-map}

El mapa global combina el inventario real de procesos/contenedores de este daemon con
las observaciones de stacks remotos en todos los proyectos registrados. Una selección
de proyecto o stack reduce esa vista. Las tarjetas de réplica tienen una identidad de
nodo físico: dos nodos que ejecutan la misma aplicación siguen siendo ubicaciones
separadas.

| Evidencia | Significado |
| --- | --- |
| Observación de proceso | El daemon propietario respondió con este proceso y su estado |
| Observación de contenedor | El entorno de ejecución propietario devolvió el estado y la salud de este contenedor |
| Punto de conexión configurado | La configuración de inicio de la aplicación nombra este destino |
| Dependencia declarada | La aplicación declara una dependencia de inicio |
| Observación desconocida | No se pudo leer esta fuente; no se ha comprobado ausencia ni fallo |

Las conexiones derivadas de la configuración no implican tráfico activo. Un punto de
conexión loopback solo se conecta a un servicio en el mismo nodo físico. Un punto de
conexión ambiguo no se adjunta arbitrariamente a la primera base de datos coincidente.
Un contenedor que se ha detenido no está saludable solo porque su última comprobación de
estado haya tenido éxito.

Las observaciones remotas conservan los errores por nodo y las horas de observación.
Una réplica inalcanzable no borra una réplica saludable, no se convierte en un
inventario vacío ni cuenta como una aplicación detenida confirmada. Los resúmenes
lógicos de aplicaciones pueden mostrarse degradados mientras el inspector de nodos
explica qué ubicación no pudo leerse.

Arrastrar el grafo cambia únicamente la disposición de la vista. La búsqueda, la vista
de grafo/lista, el inspector de conexiones y la
[navegación por teclado](./console.md#topology) siguen disponibles sin editar la
intención de despliegue.

## Aislamiento de servicios de aplicación {#application-service-isolation}

La topología de procesos es el grafo RPC local dentro de un lanzamiento de aplicación.
Cada aplicación que declara `topology.expose` o `topology.access` recibe su propio
contexto nativo de Netron y su listener Unix privado, propiedad del propietario del
proceso residente. El espacio de nombres de gestión del backend es independiente.

Dos proyectos, stacks o instancias pueden exponer el mismo nombre y versión de servicio
sin compartir un proveedor. Por ejemplo, `sample/dev/quotes` y `sample/test/quotes`
pueden exponer ambos `CollectorWorker`; cada consumidor resuelve el worker de su
propia aplicación mediante `createToken('topology:CollectorWorker')`. No se necesita
renombrar servicios ni configurar espacios de nombres adicionales.

Dentro de una aplicación, cada nombre/versión de servicio tiene un único proveedor
declarado. Un segundo proveedor produce un error de inicio; Omnitron nunca reemplaza a
otro proveedor de forma silenciosa. Los proxies de pool conservan el balanceo de carga
de PM, y los proxies singleton resuelven el proceso hijo actual después de un reinicio
sin reemplazar las definiciones de servicio de los consumidores.

Las mismas comprobaciones de descubrimiento acotadas se aplican a pools y procesos
individuales. Una aplicación permanece en `starting` hasta que sus procesos hijos
declarados hayan iniciado y la publicación de proveedores haya finalizado; un proceso
hijo listo por sí solo no puede anunciar en línea una aplicación inacabada. Los
servicios invocables faltantes, los metadatos no válidos y los fallos de RPC conservan
los nombres de la aplicación y del proveedor en el error de inicio. La inspección por
CLI y los detalles de la aplicación en Console leen el mismo fallo registrado. Un
inicio fallido libera los recursos de ese lanzamiento; una limpieza incompleta permanece
asignada a su propietario y puede reintentarse en lugar de notificarse como una
detención exitosa.

Detener o reconstruir una aplicación cierra únicamente su listener y sus proveedores.
El traspaso del backend conserva estos contextos mantenidos por el propietario. Los SDK
de aplicaciones sellados existentes siguen usando su contrato de arranque y la API
`topology.access`. Un propietario anterior debe actualizarse para obtener este
aislamiento; la capacidad se notifica como `applicationTopology@1`, y la actualización
de un propietario requiere un reinicio planificado de la aplicación.

Las conexiones intencionales hacia los servicios públicos de otra aplicación usan un
punto de conexión de Netron explícito. Una búsqueda simple entre hermanos nunca recurre
a otra aplicación ni al socket de gestión. Los directorios Unix usan `0700` y los
sockets usan `0600`; esto separa los espacios de nombres de enrutamiento, mientras que
las cuentas del sistema operativo y los contenedores proporcionan aislamiento entre
cargas de trabajo que no confían mutuamente entre sí.

## Cobertura de declaraciones {#declaration-coverage}

Abra **Declaraciones** para el proyecto seleccionado para actualizar los metadatos de
arranque usados por el mapa. Esta acción administrativa lee cada arranque único en un
proceso independiente y confirma sus declaraciones `requires` y `omnitronConfig` en el
almacén SQLite del daemon. No invoca ganchos de ciclo de vida de la aplicación ni inicia
un stack. Las importaciones pueden ejecutar código de proyecto de confianza: la
actualización es una operación explícita de administración, mientras que las lecturas
ordinarias de visualizadores nunca importan código de arranque.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

La ventana de lectura está acotada a 30 segundos por arranque y 90 segundos en todo el
proyecto. Una declaración fallida o no leída conserva su instantánea anterior y una
advertencia de cobertura visible; la CLI finaliza con código distinto de cero ante
resultados parciales. Actualice después de reconstruir aplicaciones o cambiar sus
dependencias. Un tiempo de espera HTTP agotado no es una cancelación: recargue el mapa
para inspeccionar la cobertura confirmada antes de reintentar.

Expanda **declaraciones disponibles** debajo de la barra de herramientas para
inspeccionar el origen y la hora de captura de cada aplicación. El grafo JSON y
`topology show` exponen la misma cobertura:

| Origen | Significado |
| --- | --- |
| `entry` | Sin arranque; las dependencias provienen de la entrada de aplicación configurada |
| `launch` | Declaración capturada por el propietario de ejecución al cargar esta aplicación |
| `snapshot` | Declaración persistida a partir de una actualización explícita o preparación de stack |
| `memory` | Metadatos de compatibilidad disponibles solo en una caché o punto de control de un proceso anterior |
| `missing` | Declaraciones de arranque no disponibles; la configuración explícita por sí sola es insuficiente para una cobertura completa |

Un nuevo propietario transporta las declaraciones de lanzamiento a través de los
traspasos de backend. Las instantáneas persistidas también sobreviven a un reinicio en
frío del backend. El grafo informa un archivo de arranque capturado modificado o
faltante sin ejecutarlo. Su hash cubre el archivo de arranque fuente o compilado
seleccionado, **no todo el árbol de dependencias importado**. Una instantánea no es un
observador continuo de código ni prueba de conexiones activas. El fallo, el origen y la
hora de captura permanecen visibles en lugar de convertir una dependencia desconocida
en una ausente. Los registros de declaraciones privadas permanecen en el almacén del
daemon; las respuestas para visualizadores contienen identidades de puntos de conexión
saneadas, evidencia de dependencias y cobertura, nunca valores de entorno ni
credenciales.

## Diseñar un destino {#design-a-target}

1. Seleccione un proyecto y un stack, luego abra **Espacio de trabajo**.
2. En **Ubicación**, elija las aplicaciones habilitadas del proyecto y asígnelas a
   nodos registrados de la flota (`availableNodes[].draining` marca los nodos bajo
   una retención de ubicación de Fleet). Cuando el stack declara `capacity`, el panel
   **Capacidad de réplicas** compara las réplicas configuradas, listas y planificadas
   frente al presupuesto de tráfico y ofrece **Agregar réplicas al borrador** para los
   nodos elegibles. Un destino local no tiene nodos remotos; un destino remoto tiene
   uno; un destino en clúster tiene uno o más.
3. Inspeccione **Conexiones**. Los entornos de ejecución de servicios provienen de las
   mismas reglas de normalización y enlace de infraestructura que el aprovisionamiento.
   El carácter con estado desconocido permanece sin verificar; el diagrama no otorga
   permiso para reubicar una base de datos.
4. **Guardar borrador** o presione Ctrl/Command+S. El guardado está protegido contra
   ediciones concurrentes desde otra sesión de Console o de la CLI.
5. **Revisar plan** para inspeccionar incorporaciones, eliminaciones, metadatos de nodo
   antes/después y problemas bloqueantes. Un plan está vinculado a la configuración
   actual y a la revisión del borrador y caduca después de diez minutos.
6. **Aceptar destino** almacena ese ID de plan exacto. Deja sin cambios la configuración
   de despliegue y reinicio. Exporte el destino portable con **Exportar JSON**.

Los visualizadores y operadores pueden inspeccionar el espacio de trabajo. Sus
mutaciones requieren actualmente el rol de administrador. El servidor aplica la misma
restricción para Console y la CLI. Las definiciones de aplicaciones, los valores de
entorno y las credenciales SSH no viajan en el documento portable ni en la configuración
de stack para visualizadores.

Ante una edición concurrente o una configuración de proyecto modificada, recargue el
destino guardado o elija **Rebasar ediciones**. Rebasar carga la base más reciente
conservando sus ediciones localmente; guarde y vuelva a revisar. No fusiona ni aplica
de forma silenciosa un plan en conflicto. Al cerrar un editor con cambios sin guardar,
se pregunta antes de descartar las ediciones locales. Las ventanas estrechas usan un
diálogo de altura completa con el contenido contenido dentro de su región de
desplazamiento.

## Paridad con la CLI {#cli-parity}

| Comando | Resultado |
| --- | --- |
| `omnitron topology refresh` | Captura administrativa explícita de declaraciones sin reiniciar cargas de trabajo (pase `--release <id>` con un stack exacto para inspeccionar una versión local preparada) |
| `omnitron topology capacity` | Compara la política `capacity` declarada del stack frente a las réplicas configuradas/listas/planificadas (pase `--draft` para preparar incorporaciones elegibles) |
| `omnitron topology show` | Destino configurado, destino aceptado y brechas de observación |
| `omnitron topology export` | Documento JSON portable |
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

El comando `topology export` normal escribe directamente un documento portable. Con
`--json`, el envoltorio estándar de la CLI contiene ese documento en `data`; extráigalo
antes de importarlo.

El espacio de trabajo JSON contiene `configured`, `desired`, `draft`, `plans`,
`observed`, `capacity` opcional (`CapacityReport`), evidencia de
servicios/dependencias y opciones de nodos registrados (`availableNodes[]`, incluido
`draining`). `configured` es la configuración ejecutable actual del proyecto. `desired`
es el destino aceptado, o la ubicación configurada cuando no se ha aceptado ninguno.
Use esta distinción en la automatización.

El documento portable v1 es deliberadamente pequeño:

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

Los nombres deben identificar aplicaciones habilitadas. Se rechazan campos
desconocidos, credenciales incrustadas en el documento, nodos/aplicaciones duplicados,
aplicaciones sin asignar y dependencias no válidas. Un `dependsOn` de inicio sigue
siendo local: no puede convertirse en disponibilidad entre hosts simplemente ubicando
su destino en otro lugar. El `port` del nodo es el puerto RPC del daemon, no un puerto
de base de datos, Redis o puerta de enlace.

## Durabilidad y límites {#durability-and-limits}

Los borradores, los objetivos aceptados y el registro de aceptación correspondiente utilizan el almacenamiento SQLite local del daemon. La comparación de revisiones y la aceptación comparten una transacción inmediata con durabilidad FULL WAL. Se trata de durabilidad local, no de un consenso multicontrolador ni de una garantía frente a la pérdida de la máquina y su disco. Haz una copia de seguridad del estado del daemon como parte de la recuperación del plano de control.

La ventana de planes recientes contiene veinte planes. Repetir un plan aceptado retenido devuelve su resultado anterior; un ID de plan expulsado se rechaza y nunca se vuelve a ejecutar. Un plan no aceptado obsoleto, vencido o inválido no puede modificar el objetivo. La auditoría de PostgreSQL es un registro adicional consultable; no es la autoridad para determinar si se confirmó la aceptación local.

El ejecutor actual admite subconjuntos de aplicaciones por nodo mediante la configuración del stack existente. Una lista explícita `nodes[].apps` tiene prioridad sobre las etiquetas de rol; una lista vacía no asigna ningún proceso de aplicación. Cuando se omite, los nodos del clúster con rol `database` o `cache` conservan su valor predeterminado de solo infraestructura; otras ubicaciones conservan el valor predeterminado de todas las aplicaciones. El planificador, el observador y el ejecutor comparten estas reglas. Las declaraciones de infraestructura se siguen aprovisionando por cada nodo declarado. Esto **no** es una ubicación selectiva de servicios, ni una replicación de bases de datos existentes, ni un movimiento automático de sus volúmenes.

Cambiar la etiqueta de rol de un nodo no crea un clúster de base de datos. Reemplazar un host en un objetivo no autoriza a asumir una identidad de escritura. Esas operaciones requieren los contratos de recursos, ejecución, fencing y recuperación de datos del diseño del plano de control.
