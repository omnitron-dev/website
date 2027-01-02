---
id: "es/omnitron/projects"
slug: "/es/docs/omnitron/projects"
title: "Proyectos y stacks"
description: "Crea o registra proyectos de Xec y Kysera, ejecuta comandos de un solo uso y supervisa aplicaciones en entornos con nombre."
locale: "es"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Proyectos y stacks {#projects-and-stacks}

Registra un repositorio una sola vez. Un proyecto es propietario de sus aplicaciones y bibliotecas internas;
un stack selecciona las aplicaciones, la infraestructura y la ubicación para un entorno con nombre.
`local`, `test`, `stage` y `prod` son nombres ordinarios de stacks, no proyectos separados.
Un stack puede ejecutarse en una sola máquina o abarcar varios nodos, combinando procesos, contenedores
y servicios externos configurados explícitamente.

| Límite | Qué posee | Qué no implica |
| --- | --- | --- |
| Proyecto | Repositorio, definiciones de aplicaciones, bibliotecas internas, configuraciones de stacks | Un único servidor o un único entorno |
| Stack | Selección de aplicaciones, sobrescrituras de servicios, nodos, política de despliegue | Un nuevo proyecto o una copia del código fuente |
| Ubicación | Una aplicación o servicio particular en un nodo físico | La propiedad de todo el stack |
| Conexión de servicio | El destino explícito y las credenciales de un consumidor | Permiso para desplegar o detener al proveedor |

Mantén el código interno compartido en paquetes del espacio de trabajo. Obtén las bibliotecas con versionado independiente
desde el [registro de paquetes de Omnitron](../getting-started/package-registry.md) y fija sus versiones. Una copia de trabajo de desarrollo es una
sobrescritura local explícita, no una dependencia de producción sobre el sistema de archivos de otro repositorio.

## Elige un proyecto según su carga de trabajo {#choose-a-project}

Omnitron 0.4.15 ofrece opciones independientes para automatización, almacenamiento y supervisión en **Projects → Create project**. Elige una tarea a continuación para ver el comando de CLI correspondiente. Ejecuta cada ejemplo en su propio directorio vacío.

:::tabs{label="Elige un proyecto independiente"}
:::tab{label="Xec" value="xec"}
Usa Xec para realizar una comprobación de repositorio bajo demanda. La plantilla inicial tiene una sola dependencia en tiempo de ejecución, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

El comando comprueba los programas generados con Node, imprime los nombres de archivo y finaliza. Amplía `starter-task.js` con el trabajo que debe realizar tu comprobación.
:::
:::tab{label="Kysera" value="kysera"}
Usa Kysera cuando un script necesite almacenar y recuperar datos. SQLite te permite probar todo el flujo en tu máquina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

El comando crea `starter_events` en `starter.sqlite`, inserta un evento mediante el ejecutor de Kysera y lo vuelve a leer por su ID. Para una base de datos PostgreSQL o MySQL existente, selecciona `--database postgresql` o `--database mysql` al crear el proyecto y proporciona `PROJECT_OBSERVATIONS_DATABASE_URL` al ejecutar el comando. Usa una base de datos en la que el ejemplo pueda crear una tabla y escribir una fila.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combínalos para una tarea que deba dejar un resultado persistente, como registrar el resultado de una comprobación local.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec comprueba los programas e invoca el comando de datos. La salida incluye el ID del evento guardado. Cada nueva invocación escribe una fila. El manifiesto incluye Xec, el ejecutor de Kysera, Kysely y el controlador de SQLite. Añade tus consultas de informes y tu programación cuando la carga de trabajo lo requiera.
:::
:::

Cada ejemplo se ejecuta hasta completarse y no declara ningún stack. Si un proceso necesita permanecer en línea, selecciona `--service node` para un worker sencillo o `--service titan` para el ciclo de vida de aplicaciones de Titan. En ese caso, Omnitron declara un stack `dev` y supervisa la disponibilidad del worker. Puedes combinar cualquiera de los dos servicios con las mismas opciones de automatización y almacenamiento.

Para operar la tarea a través del controlador, genera su definición en el directorio del proyecto con `npm run --silent pipeline`. El README generado te guía para comprobar, guardar, revisar e iniciar esa definición exacta. Su ejecución y salida aparecen en **Pipelines** dentro del espacio de trabajo del sistema. La revisión fija el grafo y el directorio de trabajo. La ejecución utiliza el código fuente y las dependencias presentes allí cuando comienza la ejecución.

La [entrevista de Studio](./studio.md#try-agent-studio) ofrece una forma guiada de elegir las mismas capacidades e inspeccionar sus efectos antes de crear archivos.

## Incorporar un proyecto existente de Xec o Kysera {#bring-an-existing-project}

Desde el repositorio o miembro del espacio de trabajo que quieras gestionar, inspecciona las declaraciones de paquetes detectadas, genera la configuración y luego registra el directorio.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

La vista previa lee los manifiestos de paquetes y los miembros declarados de espacios de trabajo de npm, Yarn o pnpm. La escritura solo añade `omnitron.config.ts` con `apps` y `stacks` vacíos. Tus scripts, dependencias, archivo de bloqueo y base de datos existentes conservan su ciclo de vida actual. Si el repositorio ya tiene una configuración, revísala y pasa directamente al registro.

## Empieza con una sola configuración {#start-with-one-configuration}

Define las aplicaciones una sola vez en el archivo `omnitron.config.ts` raíz y describe los entornos
en su mapa `stacks`. Registra la raíz y luego utiliza la misma identidad de proyecto en todas partes:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulta [configuración](./configuration.md), [sobrescrituras de infraestructura](./infrastructure.md#stack-level-overrides)
y [admisión de versiones](./releases.md). Promover una versión no crea otro proyecto.

## Componer configuraciones en un repositorio grande {#compose-configurations-in-a-large-repository}

Un directorio de configuración mantenido de forma independiente dentro del mismo repositorio puede
aportar stacks a su propietario. Sigue siendo una fuente de configuración, no otro
espacio de trabajo en el menú de proyectos. Cada stack de origen recibe un nombre explícito y único en
el proyecto propietario:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console expone la misma operación mediante **Projects → Import stacks**. El directorio
debe resolverse dentro del repositorio registrado; los enlaces simbólicos no pueden escapar de ese límite.
Asigna todos los stacks de origen configurados y creados por el usuario. Se rechaza cualquier colisión de nombres.
La configuración es código ejecutable del proyecto: importarla es una operación de administrador.

Un nuevo `project add` para un directorio que ya pertenece a un proyecto registrado se rechaza
indicando que se importen sus stacks. La configuración del proyecto muestra las fuentes de configuración;
la navegación sigue siendo **project → stack**.

## Consolidar un registro anterior sin interrumpir las aplicaciones {#consolidate-an-older-registration-without-interrupting-applications}

Si un subdirectorio del repositorio se registró anteriormente como `sample-research`, vincula
explícitamente su identidad de ejecución existente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Esto elimina de forma atómica el proyecto independiente del catálogo y asigna su configuración
a `sample`. No detiene, reinicia ni renombra procesos. La configuración de inicio automático, los secretos,
los puntos de control, las identidades de registros y métricas y los registros de experimentos existentes conservan sus
espacios de nombres originales. Las operaciones de stack de la CLI resuelven los nombres públicos a esos espacios de nombres.
`omnitron logs sample/research/api` resuelve la misma aplicación que su nombre anterior.
Los diagnósticos de procesos de bajo nivel pueden seguir mostrando el nombre de ejecución conservado.

Los registros y métricas a nivel de proyecto incluyen las fuentes de configuración propias; al seleccionar un
stack se restringen a esa fuente. Console restaura una selección guardada del registro anterior
dentro del proyecto propietario. El mapa de infraestructura utiliza la misma propiedad.

La RPC requiere `expectedRevision`; la CLI y Console proporcionan la revisión del catálogo que
leen. Un cambio concurrente rechaza la operación en lugar de sobrescribirla. La propiedad de la configuración
y la eliminación de la fila del proyecto anterior se confirman juntas en SQLite con durabilidad síncrona
FULL. La recuperación y la enumeración de copias de seguridad de la base de datos incluyen cada fuente.

Para deshacer solo el cambio de propiedad, sin revertir el historial más reciente:

```bash
omnitron project configuration detach sample research
```

Esto restaura el registro independiente anterior y conserva su estado de ejecución.
No restaures una base de datos completa antigua del daemon sobre telemetría más reciente para deshacer una importación.
Un propietario con configuraciones importadas no puede eliminarse hasta que se desvinculen.

## Reutilizar un servicio entre límites de proyectos {#reuse-a-service-across-project-boundaries}

Un proyecto consumidor no importa la configuración del proveedor ni comparte su ciclo de vida.
Declara un destino externo usando `serviceOverrides.external` de un stack; vincula
las credenciales del consumidor mediante las funciones de secretos del proyecto. El proveedor sigue siendo
responsable de su despliegue, datos y disponibilidad. Detener al consumidor no debe
detener a ese proveedor ni eliminar sus datos. Usa credenciales separadas y con privilegios mínimos para
cada stack consumidor, con una versión explícita de API o protocolo y una política de compatibilidad.

Actualmente estas conexiones son endpoints explícitos. Una sobrescritura externa deshabilita el
aprovisionamiento local de ese servicio; la topología informa evidencia de configuración, no prueba
de tráfico en vivo ni de estado de salud. El descubrimiento de contratos entre proyectos, la selección automática de proveedores
y el despliegue consciente del consumidor son capacidades futuras del plano de control, no
permisos implícitos en un endpoint o un nombre visible compartido.

Consulta el [espacio de trabajo de topología](./topology.md) y el
[contrato del plano de control resiliente](./resilient-control-plane.md) para conocer la distinción
entre ubicación deseada, estado observado y ejecución admitida.


## Verificar el inicio de un stack independiente {#verify-a-standalone-stack-start}

Para mantener un stack local en código revisado mientras cambia la copia de trabajo del desarrollador,
[prepara y selecciona una versión local](./releases.md#pin-a-local-stack). Registra la
selección para cada stack. Sus directorios de trabajo y datos persistentes siguen
vinculados al proyecto registrado.
Una ruta de copia de trabajo no es prueba del modo de desarrollo: inspecciona la identidad de versión
de la aplicación en ejecución. Consulta [modo de desarrollo y una versión seleccionada](./releases.md#development-mode-and-a-selected-release)
para conocer el límite actual de selección a nivel de stack y el comportamiento de HMR.

Antes de iniciar un stack local, abre **Stacks → Diagnose** o ejecuta
`omnitron stack diagnose sample local`. Esta comprobación de solo lectura muestra quién gestiona
cada servicio y qué requisitos previos pueden verificarse mientras las aplicaciones están detenidas.

Cuando vayas a iniciar el stack, ejecuta `omnitron --json stack start sample local`.
Comprueba el código de salida, `data.outcome` y los recuentos `data.online` y `data.total`.
Un inicio parcial devuelve el código de salida 1. Si se pierde la conexión, lee el estado actual
antes de enviar otro inicio.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Abre la sección **Applications** del stack en Console o lee las filas **Apps**
en el estado de la CLI. **Process** y **Health** son columnas separadas: los procesos en línea
pueden haber fallado comprobaciones de dominio. El resumen de salud del stack identifica advertencias,
fallos y observaciones faltantes; el detalle conserva la aplicación y el nodo.
**Start prerequisites** comprueba la configuración y el aprovisionamiento sin iniciar
nada. Consulta [lecturas de procesos y salud](./diagnostics.md#process-health-and-start-prerequisites).

Los despliegues independientes utilizan el flujo de trabajo de inicio ordinario. En un clúster HA
inscrito, un operador que recupere una instalación detenida previamente puede
[reanudar su versión verificada](#resume-installed-applications).

## Detenciones confirmadas de stacks {#confirmed-stack-stops}

En Console, seleccione **Review stop…** en la tarjeta de un stack o en su página de detalles. Los observadores disponen del mismo inventario de solo lectura mediante `omnitron --json stack stop <project> <stack> --dry-run`. Cada fila identifica el nodo, el registro del entorno de ejecución, las aplicaciones y los contenedores. Un propietario no disponible o un enlace de origen ausente aparece con su motivo e impide la confirmación. Abrir o cerrar la revisión no modifica la reanudación automática ni crea una operación de detención.

Elija si desea detener **las aplicaciones y la infraestructura** (opción predeterminada) o **solo las aplicaciones**, conservando los contenedores del stack. Para esto último, utilice `--keep-infrastructure` tanto en la revisión como en la ejecución:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Los operadores pueden confirmar el inventario revisado en Console. Para la automatización, pase el `data.digest` devuelto al mismo comando con `--review <digest>`. Los administradores locales que preparen una transición en frío del entorno de ejecución también pueden pasar `--for-runtime <artifact>` (conservando la infraestructura en frío y manteniendo las copias de seguridad) y `--backup-window-minutes <1-60>` (valor predeterminado `15`). El resumen vincula el modo elegido, así como el inventario de aplicaciones y recursos. Cambiar el modo, la generación de procesos, la asignación o la lista de recursos requiere una nueva revisión. Un estado de salida distinto de cero y un resumen nulo significan que no se pudo verificar el impacto completo. Tras una caída incierta de la red, inspeccione el estado de detención general, local o con `--keep-infrastructure` mediante `omnitron stack status <project> <stack>` (comprobando `stopOperation`). Para detenciones remotas **completas** (sin `--keep-infrastructure`), confirme el estado con `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; para lanzamientos inmutables seleccionados en destinatarios inscritos, confirme los inicios con `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (consulte [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara un plan con verificación de propiedad en **cada nodo participante antes de enviar cualquier detención**. Cada nodo registra una identidad de operación en su diario privado de SQLite, las generaciones actuales de las aplicaciones y los ID inmutables de los contenedores Docker. Los planes caducan tras diez minutos antes de su ejecución. La preparación no detiene aplicaciones ni elimina contenedores.

Una vez admitido, el controlador deshabilita de forma duradera la reanudación automática del stack. El propietario del proceso persiste una barrera de ejecución independiente antes de finalizar cualquier elemento. Esa barrera también rechaza reinicios del observador, escalado e inicios de recuperación automática. Un nuevo inicio explícito del stack solo podrá borrarla después de confirmar la detención precedente.

En el modo predeterminado, las aplicaciones finalizan antes que su infraestructura. La conciliación de infraestructura y el aprovisionamiento ya admitido se drenan antes de la eliminación ordenada de los contenedores. Los volúmenes de Docker se conservan. Una salida fallida de un proceso impide la eliminación de la infraestructura en ese nodo.

Con `--keep-infrastructure`, la finalización de las aplicaciones y su barrera de ejecución son idénticas, pero se mantienen los contenedores existentes, la propiedad de la infraestructura y el inventario de destinos remotos. El lanzamiento seleccionado no cambia. La reanudación automática de aplicaciones queda deshabilitada en ambos modos: conservar los contenedores no vuelve a habilitar las aplicaciones tras un reinicio del backend o del propietario. Utilice un inicio explícito del stack cuando finalice el mantenimiento. Por lo tanto, un stack de aplicaciones detenido puede tener infraestructura en ejecución; inspeccione `stack runtime` y los diagnósticos de infraestructura por separado. Otros stacks y conexiones RPC de nodos permanecen disponibles.

El nodo devuelve un recibo duradero solo después de confirmar la finalización del proceso, la retirada de los servicios RPC y el resultado solicitado para la infraestructura: ausencia de contenedores para una detención completa, o los mismos ID de contenedores conservados para una detención exclusiva de aplicaciones. Un cambio en el inventario de contenedores conservados deja la operación sin confirmar. Reintentar una identidad de operación concilia su recibo; un recibo antiguo no puede confirmar una generación de aplicación posterior. Un tiempo de espera agotado o una conexión perdida permanece **sin confirmar**. No significa que las aplicaciones se hayan detenido ni activa un mecanismo de respaldo que termine procesos por nombre simple de aplicación, puerto o directorio.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

La respuesta incluye `stopOperation`: su identidad, fase, intención confirmada, resultados por nodo y motivos de diagnóstico. Console utiliza el mismo estado persistido, incluso después de recargar la página o el backend. Una detención fallida conserva los recursos necesarios para la conciliación; complétela antes de iniciar un nuevo despliegue. Cada detención de usuario registra el éxito o el fallo en el registro de auditoría.

### Reanudar aplicaciones instaladas {#resume-installed-applications}

Después de que un operador confirme una detención firmada, el controlador elegido puede reanudar las mismas aplicaciones instaladas en sus nodos originales. Utilice **Resume installed apps** en Console o ejecute:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Cada nodo debe seguir vinculado al stack de origen y conservar las generaciones de procesos detenidas y los artefactos de lanzamiento verificados. La detención debe identificar la operación exacta de cada nodo y no debe haber eliminado ningún contenedor. Una ubicación modificada, una capacidad de propietario ausente, un recibo anterior sin un ID de operación de nodo o una instalación ausente impiden la recuperación. Revise una nueva detención para reemplazar un recibo anterior. Utilice el despliegue cuando una aplicación necesite un lanzamiento o una configuración diferentes.

El propietario del proceso vincula la generación de la aplicación, la configuración de inicio, el manifiesto, el archivo y el árbol instalado en el lanzamiento verificado. Una actualización del backend por sí sola no puede reconstruir esta evidencia para un propietario antiguo. Las aplicaciones Node clásicas deben confirmar su disponibilidad por IPC en un plazo de 30 segundos (por ejemplo, `process.send?.("ready")`).

La preparación comprueba cada nodo antes del primer lanzamiento. Cada propietario reanuda sus aplicaciones en orden de dependencias. Un nodo confirma el éxito solo después de observarlas todas en línea. El resultado identifica la operación, los nodos individuales, las aplicaciones observadas, la hora y el motivo del fallo. Una confirmación perdida desencadena la lectura del recibo duradero del nodo. El controlador deja de enviar instrucciones en el primer destino incierto. La CLI devuelve un código de salida distinto de cero ante un resultado parcial o no confirmado.

Utilice el estado del stack para inspeccionar la `resumeOperation` persistida tras una desconexión. Una observación describe las aplicaciones en ese instante. Para conocer el estado de salud actual, inspeccione las ubicaciones en vivo del stack y los diagnósticos de las aplicaciones. Tras un inicio parcial, inspeccione los nodos afectados y luego revise y complete una nueva detención antes de otro intento de recuperación. La recuperación mantiene vigente la política de inicio automático previamente deshabilitada.

### Asignaciones existentes y despliegue gradual {#existing-allocations-and-rollout}

Las configuraciones de nodo generadas incluyen `managedOrigin: { project, stack }` e `infrastructureOwnership: 'controller'`. El stack de origen es propietario del aprovisionamiento y las migraciones; la asignación local generada utiliza conexiones resueltas explícitas e inicia las aplicaciones sin crear otro stack de infraestructura. Consulte [propiedad de infraestructura](./infrastructure.md#infrastructure-ownership). Tanto la detención remota desde el controlador como una detención directa de ese stack local generado utilizan el mismo protocolo vinculado al origen, incluida su infraestructura. La publicación conserva el enlace y rechaza sobrescribir una asignación perteneciente a otro stack. Una asignación existente sin vincular requiere una migración explícita y verificada mediante evidencia; un nuevo controlador nunca deduce la propiedad a partir del nombre del proyecto. Los propietarios y nodos antiguos que carezcan de este protocolo deben actualizarse antes de que la detención remota confirmada esté disponible. Un destinatario debe confirmar explícitamente `keepInfrastructure: true` en su inventario/plan y recibo para una detención exclusiva de aplicaciones. Un destinatario heredado que ignore el campo es rechazado durante la preparación, antes de detener cualquier nodo; el controlador nunca sustituye silenciosamente por una detención completa. Este es un requisito previo de activación, no un modo de compatibilidad automático.

El espacio de nombres heredado `project/deployed/app` sigue admitiendo un stack de origen por proyecto en un nodo. Los stacks de origen concurrentes en el mismo nodo requieren el modelo de asignación canónico descrito en [G09](./release-readiness.md); mientras tanto, las colisiones se rechazan. Los destinos de despliegue se registran de forma duradera antes de que comience el trabajo remoto. La detención combina ese diario con la declaración actual y conserva los destinos eliminados entre reinicios del controlador; las obligaciones solo se borran tras recibir cada recibo y una revisión coincidente del diario. Incluso un cambio de una declaración remota a una local no borra las obligaciones remotas. Los despliegues realizados antes de que existiera este diario requieren un inventario inicial auditado; los orígenes históricos no disponibles permanecen como brechas explícitas. El inventario de Docker debe ser legible en cada nodo participante; un demonio de Docker no disponible no se interpreta como un inventario vacío. Para stacks remotos en hosts con gestor de usuario de Linux, `omnitron stack maintenance --user-hold` se fija estrictamente al lanzamiento remoto seleccionado del stack y al destinatario inscrito (consulte [entrega en sistemas Linux](./cluster.md#linux-system-delivery)), y los despliegues remotos confirmados en el almacén privado predeterminado del controlador retiran automáticamente los archivos de aplicaciones obsoletos sin referencias una vez que se hayan confirmado dos reemplazos, conservando al mismo tiempo la reversión (consulte [retiro de archivos posterior a la confirmación](./releases.md#post-confirmation-archive-retirement)). Estos límites mantienen abierta la puerta del ciclo de vida completo hasta que se superen la migración de asignaciones y la aceptación de la flota.
