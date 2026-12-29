---
id: "es/omnitron/topology"
slug: "/es/docs/omnitron/topology"
title: "Espacio de trabajo de topología"
description: "Inspecciona ubicaciones físicas y conexiones configuradas, revisa los cambios del objetivo y mantén la intención del objetivo separada de la ejecución en tiempo de ejecución."
locale: "es"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Espacio de trabajo de topología {#topology-workspace}

Usa **Topología** para responder tres preguntas: qué está declarado, dónde se está ejecutando y qué evidencia respalda cada conexión. Usa **Espacio de trabajo** para diseñar y revisar una ubicación objetivo para un proyecto y un stack.

:::note{title="Límite de ejecución"}
El espacio de trabajo guarda la intención del objetivo. **Aceptar objetivo** y `omnitron topology apply` no modifican la configuración ejecutable del proyecto, no inician ni detienen aplicaciones, no migran datos ni afectan la reanudación automática. El despliegue normal de stacks sigue usando los stacks configurados del proyecto. Un objetivo no es una migración admitida en tiempo de ejecución.

El reemplazo automático de nodos, la programación de flota consciente de recursos y la conmutación por error de bases de datos se especifican en el [diseño resiliente del plano de control](./resilient-control-plane.md). No se habilitan al guardar un objetivo.
:::

## Leer el mapa de infraestructura {#read-the-infrastructure-map}

El mapa global combina el inventario real de procesos y contenedores de este daemon con las observaciones remotas de stacks en los proyectos registrados. Una selección de proyecto o stack acota esa vista. Las tarjetas de réplica tienen una identidad de nodo físico: dos nodos que ejecutan la misma aplicación siguen siendo ubicaciones separadas.

| Evidencia | Significado |
| --- | --- |
| Observación de proceso | El daemon propietario respondió con este proceso y su estado |
| Observación de contenedor | El runtime propietario devolvió el estado y la salud de este contenedor |
| Endpoint configurado | La configuración de inicio de la aplicación nombra este destino |
| Dependencia declarada | La aplicación declara una dependencia de inicio |
| Observación desconocida | No se pudo leer esta fuente; no se ha demostrado ausencia ni fallo |

Las conexiones derivadas de la configuración no garantizan tráfico en vivo. Un endpoint de loopback se conecta únicamente a un servicio en el mismo nodo físico. Un endpoint ambiguo no se adjunta arbitrariamente a la primera base de datos coincidente. Un contenedor que se ha detenido no está saludable solo porque su última comprobación de salud haya tenido éxito.

Las observaciones remotas conservan los errores por nodo y las horas de observación. Una réplica inalcanzable no borra una réplica saludable, no se convierte en un inventario vacío ni cuenta como una aplicación detenida confirmada. Los resúmenes lógicos de aplicaciones pueden aparecer degradados mientras el inspector de nodos explica qué ubicación no se pudo leer.

Arrastrar elementos en el gráfico cambia únicamente la disposición de la vista. La búsqueda, la vista de gráfico o lista, el inspector de conexiones y la [navegación por teclado](./console.md#topology) siguen disponibles sin editar la intención de despliegue.

## Aislamiento de servicios de aplicación {#application-service-isolation}

La topología de procesos es el grafo RPC local dentro de un único inicio de aplicación. Cada aplicación que declara `topology.expose` o `topology.access` recibe su propio contexto nativo de Netron y un listener Unix privado, propiedad del dueño del proceso residente. El espacio de nombres de gestión del backend está separado.

Dos proyectos, stacks o instancias pueden exponer el mismo nombre y versión de servicio sin compartir un proveedor. Por ejemplo, `sample/dev/quotes` y `sample/test/quotes` pueden exponer ambos `CollectorWorker`; cada consumidor resuelve el worker de su propia aplicación mediante `createToken('topology:CollectorWorker')`. No se necesita renombrar servicios ni configurar espacios de nombres adicionales.

Dentro de una aplicación, cada par nombre/versión de servicio tiene un único proveedor declarado. Un segundo proveedor produce un error de inicio; Omnitron nunca reemplaza a otro proveedor de forma silenciosa. Los proxies de pool conservan el balanceo de carga de PM, y los proxies singleton resuelven el proceso hijo actual tras un reinicio sin reemplazar las definiciones de servicio de los consumidores.

Las mismas comprobaciones acotadas de descubrimiento se aplican a pools y procesos únicos. Una aplicación permanece en estado `starting` hasta que sus procesos hijos declarados hayan iniciado y la publicación de proveedores se haya completado; un proceso hijo listo por sí solo no puede anunciar en línea una aplicación inacabada. Los servicios invocables faltantes, los metadatos no válidos y los fallos RPC conservan los nombres de la aplicación y del proveedor en el error de inicio. La inspección por CLI y los detalles de la aplicación en Console leen el mismo fallo registrado. Un inicio fallido libera los recursos de esa ejecución; la limpieza incompleta sigue teniendo propietario y puede reintentarse en lugar de reportarse como una detención exitosa.

Detener o reconstruir una aplicación cierra únicamente su listener y sus proveedores. El traspaso del backend preserva estos contextos retenidos por el propietario. Los SDK de aplicaciones selladas existentes siguen usando su contrato de bootstrap y la API `topology.access`. Un propietario anterior debe actualizarse para obtener este aislamiento; la capacidad se reporta como `applicationTopology@1`, y la actualización de un propietario requiere un reinicio planificado de la aplicación.

Las conexiones intencionales hacia los servicios públicos de otra aplicación usan un endpoint explícito de Netron. Una búsqueda simple de hermanos nunca recurre a otra aplicación ni al socket de gestión. Los directorios Unix usan `0700` y los sockets usan `0600`; esto separa los espacios de nombres de enrutamiento, mientras que las cuentas del sistema operativo y los contenedores proporcionan aislamiento entre cargas de trabajo que no confían entre sí.

## Cobertura de declaraciones {#declaration-coverage}

Abre **Declaraciones** para el proyecto seleccionado con el fin de actualizar los metadatos de bootstrap que usa el mapa. Esta acción administrativa lee cada bootstrap único en un proceso separado y confirma sus declaraciones `requires` y `omnitronConfig` en el almacén SQLite del daemon. No llama a hooks del ciclo de vida de la aplicación ni inicia un stack. Las importaciones pueden ejecutar código confiable del proyecto: la actualización es una operación administrativa explícita, mientras que las lecturas ordinarias de visualizador nunca importan código de bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

La ventana de lectura está limitada a 30 segundos por bootstrap y 90 segundos en todo el proyecto. Una declaración fallida o no leída conserva su instantánea anterior y una advertencia visible de cobertura; la CLI finaliza con un código distinto de cero ante resultados parciales. Actualiza después de reconstruir aplicaciones o cambiar sus dependencias. Un timeout HTTP no es una cancelación: recarga el mapa para inspeccionar la cobertura confirmada antes de reintentar.

Expande **declaraciones disponibles** debajo de la barra de herramientas para inspeccionar la fuente y la hora de captura de cada aplicación. El grafo JSON y `topology show` exponen la misma cobertura:

| Fuente | Significado |
| --- | --- |
| `entry` | Sin bootstrap; las dependencias provienen de la entrada de aplicación configurada |
| `launch` | Declaración capturada por el propietario de ejecución al cargar esta aplicación |
| `snapshot` | Declaración persistida a partir de una actualización explícita o preparación de stack |
| `memory` | Metadatos de compatibilidad disponibles solo en una caché o punto de control de proceso anterior |
| `missing` | Declaraciones de bootstrap no disponibles; la configuración explícita por sí sola es insuficiente para una cobertura completa |

Un nuevo propietario transporta las declaraciones de inicio a través de los traspasos del backend. Las instantáneas persistidas también sobreviven a un reinicio en frío del backend. El grafo informa un archivo de bootstrap capturado cambiado o faltante sin ejecutarlo. Su hash cubre el archivo de bootstrap fuente o compilado seleccionado, **no todo el árbol de dependencias importado**. Una instantánea no es un observador continuo de código ni una prueba de conexiones en vivo. El fallo, la fuente y la hora de captura permanecen visibles en lugar de convertir una dependencia desconocida en una ausente. Los registros privados de declaraciones permanecen en el almacén del daemon; las respuestas al visualizador contienen identidades de endpoints saneadas, evidencia de dependencias y cobertura, nunca valores de entorno ni credenciales.

## Diseñar un objetivo {#design-a-target}

1. Selecciona un proyecto y un stack, luego abre **Espacio de trabajo**.
2. En **Ubicación**, elige las aplicaciones habilitadas del proyecto y asígnalas a los nodos registrados de la flota. Un objetivo local no tiene nodos remotos; un objetivo remoto tiene uno; un objetivo de clúster tiene uno o más.
3. Inspecciona **Conexiones**. Los runtimes de servicio provienen de las mismas reglas de normalización y enlace de infraestructura que el aprovisionamiento. La presencia de estado desconocida permanece sin verificar; el diagrama no otorga permiso para reubicar una base de datos.
4. **Guardar borrador** o pulsa Ctrl/Command+S. El guardado está protegido contra ediciones concurrentes desde otra sesión de Console o CLI.
5. **Revisar plan** para inspeccionar adiciones, eliminaciones, metadatos de nodos antes/después y problemas bloqueantes. Un plan está vinculado a la configuración actual y a la revisión del borrador, y expira después de diez minutos.
6. **Aceptar objetivo** almacena ese ID de plan exacto. Deja sin cambios la configuración de despliegue y reinicio. Exporta el objetivo portable con **Exportar JSON**.

Los visualizadores y operadores pueden inspeccionar el espacio de trabajo. Sus mutaciones requieren actualmente el rol de administrador. El servidor aplica la misma restricción para Console y la CLI. Las definiciones de aplicaciones, los valores de entorno y las credenciales SSH no viajan en el documento portable ni en la configuración de stack del visualizador.

Ante una edición concurrente o una configuración de proyecto modificada, recarga el objetivo guardado o elige **Rebasar ediciones**. Rebasar carga la base más reciente conservando tus ediciones localmente; vuelve a guardar y revisar. No fusiona ni aplica silenciosamente un plan en conflicto. Al cerrar un editor con cambios sin guardar, se pregunta antes de descartar las ediciones locales. Las ventanas estrechas usan un diálogo de altura completa con el contenido incluido dentro de su región de desplazamiento.

## Paridad de CLI {#cli-parity}

| Comando | Resultado |
| --- | --- |
| `omnitron topology refresh` | Captura administrativa explícita de declaraciones sin reiniciar cargas de trabajo (pasa `--release <id>` con un stack exacto para inspeccionar una versión local preparada) |
| `omnitron topology show` | Objetivo configurado, objetivo aceptado y brechas de observación |
| `omnitron topology export` | Documento JSON portable |
| `omnitron topology draft` | Guardado de borrador protegido por revisión |
| `omnitron topology plan` | Validación y plan de revisión con expiración |
| `omnitron topology apply` | Acepta un ID de plan objetivo explícito; sin ejecución en tiempo de ejecución |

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

El comando normal `topology export` escribe directamente un documento portable. Con `--json`, el envoltorio estándar de la CLI contiene ese documento en `data`; extráelo antes de importarlo.

El espacio de trabajo JSON contiene `configured`, `desired`, `draft`, `plans`, `observed`, evidencia de servicios/dependencias y opciones de nodos registrados. `configured` es la configuración ejecutable actual del proyecto. `desired` es el objetivo aceptado, o la ubicación configurada cuando no se ha aceptado ninguno. Usa esta distinción en automatización.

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

Los nombres deben identificar aplicaciones habilitadas. Se rechazan campos desconocidos, credenciales incrustadas en el documento, nodos o aplicaciones duplicados, aplicaciones sin asignar y dependencias no válidas. Un `dependsOn` de inicio sigue siendo local: no puede convertirse en disponibilidad entre hosts simplemente colocando su objetivo en otro lugar. El `port` del nodo es el puerto RPC del daemon, no un puerto de base de datos, Redis o gateway.

## Durabilidad y límites {#durability-and-limits}

Los borradores, los objetivos aceptados y el registro de aceptación correspondiente usan el almacén SQLite local del daemon. La comparación de revisiones y la aceptación comparten una transacción inmediata con durabilidad WAL FULL. Esta es durabilidad local, no consenso multicontrolador ni garantía contra la pérdida de la máquina y su disco. Haz copias de seguridad del estado del daemon como parte de la recuperación del plano de control.

La ventana de planes recientes contiene veinte planes. Repetir un plan aceptado retenido devuelve su resultado anterior; un ID de plan desalojado es rechazado y nunca se vuelve a ejecutar. Un plan obsoleto, expirado o no aceptado inválido no puede cambiar el objetivo. La auditoría en PostgreSQL es un registro buscable adicional; no es la autoridad para determinar si la aceptación local se confirmó.

El ejecutor actual admite subconjuntos de aplicaciones por nodo mediante la configuración de stack existente. Una lista explícita `nodes[].apps` tiene prioridad sobre las etiquetas de rol; una lista vacía no asigna ningún proceso de aplicación. Cuando se omite, los nodos de clúster con rol `database` o `cache` conservan su valor predeterminado exclusivo de infraestructura; otras ubicaciones conservan el valor predeterminado de todas las aplicaciones. El planificador, el observador y el ejecutor comparten estas reglas. Las declaraciones de infraestructura siguen aprovisionándose por cada nodo declarado. Esto **no** es ubicación selectiva de servicios, replicación de bases de datos existentes ni movimiento automático de sus volúmenes.

Cambiar la etiqueta de rol de un nodo no crea un clúster de bases de datos. Reemplazar un host en un objetivo no autoriza a asumir una identidad de escritor. Esas operaciones requieren los contratos de recursos, ejecución, aislamiento (fencing) y recuperación de datos del diseño del plano de control.
