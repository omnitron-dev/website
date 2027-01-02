---
id: "es/omnitron/backend-handoff"
slug: "/es/docs/omnitron/backend-handoff"
title: "Reemplazo del backend"
description: "Reemplaza un plano de control mientras un propietario residente conserva los procesos de las aplicaciones."
locale: "es"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Reemplazo del backend {#backend-replacement}

La ejecución residente separa el backend del proceso que posee las aplicaciones. `omnitron backend upgrade` reemplaza el backend mientras el propietario residente conserva los PID de las aplicaciones, los pools, las rutas de topología local, los observadores y la captura de registros en disco. Las solicitudes de la CLI y de Console se pausan durante el reemplazo y se reconectan después; esto no constituye disponibilidad ininterrumpida del plano de control.

La ejecución residente es opcional (opt-in) en POSIX. Admite operación no gestionada y servicios del sistema operativo independientes para el propietario de ejecución y el guardián del backend. Se rechaza una disposición heredada de un solo servicio: desacoplar un proceso hijo no establece una propiedad de servicio independiente. Reemplazar el propietario o su entorno de ejecución Node sigue requiriendo una ventana de mantenimiento de las aplicaciones.

Para una introducción visual a la terminología del propietario, el guardián, la topología de nodos y Console,
comienza con [la guía de arquitectura](./architecture.md).

## Elegir el mecanismo de actualización {#choose-the-update-mechanism}

| Propósito | Punto de entrada | Límite |
| --- | --- | --- |
| Actualizar la supervisión local, Console y los stacks registrados | `runtime update prepare` / `apply` | Revisa el plan local completo y puede reiniciar las aplicaciones listadas; consulta [actualizaciones locales del entorno de ejecución](./cli.md#local-runtime-updates). |
| Reemplazar el backend residente local | `backend upgrade <sealed-dist>` a través de su supervisor local | Conserva el propietario y los procesos de las aplicaciones. La flota no puede actualizar su controlador iniciador. |
| Reemplazar backends gestionados remotos | `fleet rollout` o en Console **Nodos → Actualizaciones de backend gestionado** | Utiliza compilaciones selladas y un recibo único, compartido y duradero entre la CLI y Console. |
| Inicializar un guardián independiente anterior | `backend guardian prepare` nativo y `apply` revisado | Una ventana separada y calificada antes de usar `kernelHandoff@1`. Conserva el backend y el propietario seleccionados. |
| Reemplazar el paquete de espacio de trabajo de un host acoplado | `fleet upgrade` o en Console **Avanzado · actualizaciones del paquete fuente del espacio de trabajo** | Usa el contrato heredado host/aplicación y puede reiniciar aplicaciones. Los hosts supervisados de forma independiente requieren la ruta de backend gestionado. |

La primera transición de un daemon acoplado a un propietario independiente sigue requiriendo
una ventana de mantenimiento de las aplicaciones. Ni un plan de flota ni una actualización del guardián
transfieren la propiedad de las aplicaciones a un nuevo proceso propietario.

Para una actualización local del entorno de ejecución, el estado de salud de cada aplicación registrado por `prepare` sigue siendo
el umbral mínimo de aceptación durante `apply` y la aceptación final; la verificación del artefacto del entorno de ejecución de reversión
se superpone con las revisiones del SDK de consumo y de los observadores de código fuente para que
los artefactos retenidos permanezcan verificados sin serializar la inspección. Si al volver a comprobar se detecta un estado de salud peor,
la actualización se rechaza antes de la admisión o de los cambios de proceso y deja el plan
revisado intacto. Un mejor estado de salud por sí solo no cambia el resumen (digest) de la revisión. Las comprobaciones de generación,
configuración, rol de ejecución e infraestructura siguen aplicándose; una rotación
de workers aún puede invalidar la generación o el inventario revisados.

La aceptación final cubre todos los roles, la disponibilidad de las aplicaciones, los observadores de código fuente, los lanzamientos
retenidos, Console y la infraestructura nativa bajo un único plazo límite de observación.
La disponibilidad transitoria de inicio difiere de una propiedad en conflicto y de un resultado
desconocido. Una observación agotada por tiempo o perdida conserva el recibo sin confirmar; usa
`runtime update reconcile <digest>` para aceptar un candidato en servicio completamente observado
sin otro reinicio. Consulta [actualizaciones locales del entorno de ejecución](./cli.md#local-runtime-updates)
para conocer la decisión y los comandos de recuperación.

La instalación del servicio nativo retorna antes de que el RPC del backend esté listo. Durante la
observación de inicio revisada, el `status` en JSON informa `DAEMON_UNAVAILABLE` y una
ausencia estructurada (`stopped`, `stale`, `silent` o `unknown`). Las tres primeras
permanecen pendientes dentro del plazo límite compartido; los fallos de transporte desconocidos y las
identidades en conflicto detienen la aceptación. La falta de RPC nunca se trata como éxito
ni como permiso para iniciar otro propietario.

En la rama `main` actual, el arranque en frío se encarga de la creación de Console a través del mismo servicio
de ciclo de vida que los comandos explícitos de la CLI. El plan revisado selecciona la Console de destino
para una actualización y la Console anterior exacta para la restauración, incluso cuando el
backend de recuperación temporal tiene otra versión. Una Console previamente deshabilitada
permanece deshabilitada. La actualización del entorno de ejecución observa este resultado en lugar de lanzar un
`webapp start` competidor. Los traspasos en caliente del backend conservan la Console en servicio.
Cuando la recuperación necesita recursos de Console de una versión diferente, el iniciador en frío
debe anunciar `coldConsoleProtocol: 1`. La recuperación verifica esa capacidad y el
artefacto de Console retenido antes de detener al candidato; un iniciador anterior no compatible
deja el recibo y los procesos disponibles para su inspección.

La recuperación también debe funcionar cuando el backend nunca llegó a estar listo. `xec update local-stage`
compila e instala una CLI de reparación sellada sin seleccionarla ni requerir un backend en
servicio. Esta CLI puede recuperar un recibo exacto anterior sin activar su propio entorno de ejecución. En
macOS, una ruta de recuperación acotada verifica de forma independiente un propietario candidato vacío, inactivo y no reclamado,
su guardián, el artefacto seleccionado y la evidencia de procesos nativos.
Registra ese propietario saliente antes de detener sus servicios y luego utiliza la
restauración del plan original. Un backend activo, aplicación, worker, operación pendiente
o identidad de proceso desconocida rechaza esta ruta. El recibo nunca se
edita manualmente, y las comprobaciones normales de recuperación del backend en servicio permanecen vigentes.

La admisión de copias de seguridad de la actualización local sigue al recibo nativo duradero a través del reemplazo
y la restauración del backend. Las programaciones se reanudan después de que se persiste un recibo terminal,
sin una notificación de liberación independiente. Las operaciones de copia de seguridad desconocidas
conservan sus reclamos de recursos; una actualización del entorno de ejecución finalizada no las resuelve.

Verifica que la herramienta de actualización en ejecución implemente este contrato e inspecciona los
roles de ejecución observados de forma independiente;
preparar o instalar un artefacto por sí solo no lo activa.

## Compatibilidad del propietario {#owner-compatibility}

Un envoltorio RPC compatible no implica un comportamiento de ciclo de vida compatible. Un backend
sellado declara los contratos de propietario que requiere; el propietario anuncia los
contratos que implementa. El contrato `stackControl@1` actual incluye la intención
duradera del stack, las barreras de admisión y la terminación confirmada de procesos.
La detención del stack y la admisión de lanzamientos cubren el mismo prefijo completo del stack, incluidas
las aplicaciones retenidas con nombres anidados heredados. La observación y la recuperación no pueden reiniciar
una aplicación de este tipo mientras su stack padre esté bloqueado por una barrera.

El contrato opcional de propietario `executionScopes@1` reutiliza ese mecanismo duradero para
`{ project, stack, application? }`. Las operaciones privadas de Netron
`inspectExecution`, `stopExecution` y `enableExecution` vinculan la detención de una aplicación
a su generación de lanzamiento y a la revisión del stack padre. Una barrera hija sobrevive a un
reinicio del propietario; habilitar el padre no puede borrarla. Reanudar el hijo requiere
su revisión de intención observada. La recuperación de stacks instalados rechaza un hijo
bloqueado por separado antes de lanzar cualquier proceso. Los propietarios anteriores son rechazados antes de que se produzcan cambios en el RPC
o en el estado de recuperación.

Este contrato es una primitiva del propietario. La operación pública con nombre `stop` sigue
controlando la ejecución actual sin confirmar esta barrera hija duradera; no debe
usarse para garantizar la exclusión tras la recuperación de arranque. Tampoco existe un selector en Console ni en la
CLI para cambiar una aplicación entre su árbol de trabajo y una versión.
Activarlo requiere una transición del propietario, independientemente de una actualización del backend.
Antes de degradar el propietario, reconcilia explícitamente las barreras hijas: un propietario heredado
no las entiende.

El contrato opcional `stoppedStackReconciliation@1` permite que un inicio de stack local
explícito reconcilie el grafo completo de aplicaciones de un stack detenido, ya sea que
su origen sea una versión seleccionada o la configuración de desarrollo registrada. El
propietario valida la revisión padre actual, cada generación retenida y la
ausencia de identificadores de procesos activos. Revoca los observadores de código fuente obsoletos y retira
únicamente los registros ausentes en el grafo seleccionado. Los registros (logs), los archivos de versiones,
la infraestructura y otros stacks permanecen intactos. La detención y la reconciliación comparten
un único límite de ejecución en curso; un inicio en paralelo no puede reabrir el stack.

El controlador confirma su selección de versión SQLite existente detrás de la barrera
de detención duradera. Una escritura fallida, una respuesta perdida o un fallo del observador deja el stack bloqueado
para su inspección y reintento o reversión explícitos. El arranque/reanudación automático nunca
retira registros retenidos. Este contrato es opcional para el traspaso del backend;
los propietarios anteriores continúan admitiendo una pertenencia de stack sin cambios y rechazan un cambio de grafo
antes de que el controlador modifique la selección. Actualizar el propietario en sí
sigue necesitando una ventana de mantenimiento de las aplicaciones. Consulta
[cambiar las aplicaciones de un stack local](./releases.md#changing-a-local-stacks-applications).

Ejecuta la **CLI del candidato** con `backend upgrade <sealed-dist> --check` antes de
planificar la activación. Valida la identidad del propietario y los contratos de la instancia seleccionada
antes de delegar en un guardián o drenar el backend. La comprobación se ejecuta
de nuevo antes de preparar un traspaso, y el candidato verifica de forma independiente su
propietario antes de adquirir el control. Un propietario anterior sin declaración de capacidades
no puede satisfacer un nuevo requisito. También se rechaza una discrepancia de versión; no se asume
que un número de versión mayor sea compatible hacia atrás.

`backend status --json` expone `execution.ownerCapabilities`. Un campo ausente
significa que el backend no informa estos contratos; un objeto vacío significa que su
propietario no anunció ninguno. `handoffSupported: true` describe el mecanismo de transferencia,
no la compatibilidad con cada backend futuro. Si falta un contrato requerido,
mantén el backend actual en ejecución y prepara una transición controlada del propietario con
inventario de aplicaciones, presupuestos de disponibilidad y reversión. Nunca omitas el rechazo
reemplazando los archivos activos o modificando una capacidad anunciada.

La comprobación previa del candidato tiene un plazo límite de 30 segundos. Los fallos conservan un código
estructurado `BACKEND_PREFLIGHT_*` con el hash del entorno de ejecución, el PID del proceso hijo, el tiempo transcurrido, la última
fase de carga informada, el estado de salida y un stderr acotado. El JSON de la CLI conserva los mismos
detalles de error transportados por Netron. Un mensaje de progreso de carga es solo de diagnóstico:
la admisión sigue requiriendo una respuesta de protocolo exitosa. Un tiempo de espera agotado con fase
`not-reported` significa que no se recibió ningún progreso válido; no establece una
causa particular ni justifica activar el candidato.

Una actualización en caliente requiere `backendHandoffReviewProtocol: 1` en el backend en servicio
y en su guardián. `--check --json` devuelve una admisión de solo lectura que contiene la
identidad del controlador, el resumen (digest) de configuración efectiva y los intentos de copia de seguridad exactos.
Puede inspeccionar una copia de seguridad propia conocida mientras la recuperación está en `pending`; no
publica un certificado de disponibilidad, no cancela el trabajo ni autoriza el retiro. Los resultados
desconocidos, las restauraciones y las operaciones ajenas siguen bloqueando la revisión.

Un `backend upgrade` independiente es una operación inmediata: obtiene una admisión
nueva en esa invocación. Un `--check` separado es una inspección, no una aprobación
guardada. Los planes de flota y local-sync conservan su admisión revisada entre llamadas.

La aplicación de la admisión utiliza las comprobaciones de revisión de comparación e intercambio (compare-and-set) del diario de operaciones
de copias de seguridad. Un intento revisado completado se observa sin repetición. Un nuevo
intento o una revisión activa modificada requiere un plan nuevo. Después del drenaje, el
controlador congela su punto de control y compara el registro, las definiciones efectivas,
las declaraciones de infraestructura resueltas y los ID nativos, el entorno de ejecución, la concesión del propietario
y el inventario de aplicaciones con la revisión.
El candidato comprueba la infraestructura nativa frente a ese punto de control congelado exacto
antes del retiro. Un acuse de recibo de preparación perdido no se reintenta: inspecciona el
ticket original y el punto de control antes de continuar.

## Primera transición {#first-transition}

Ejecute `omnitron backend status --json` antes de planificar una actualización. `mode: coupled` significa que el backend es propietario directo de sus workers. Esos forks e hilos en ejecución no pueden transferirse a otro proceso padre sin cambiar su ciclo de vida. **La primera transición requiere un reinicio controlado de la aplicación.** El comando de actualización rechaza un daemon heredado antes de drenar o detener cualquier proceso.

Durante una ventana de mantenimiento aprobada, conserve la configuración actual, los registros de proyectos, el inventario en ejecución y la compilación anterior. Combine lo siguiente en la configuración existente del daemon; no reemplace sus ajustes de autenticación ni de acceso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

El directorio debe pertenecer al usuario del daemon, tener modo `0700` y ser lo suficientemente corto para las rutas de sockets Unix (el socket generado más largo debe caber en 100 bytes). Los puntos de control y los sockets usan `0600`. La configuración debe ser serializable; los hooks ejecutables pertenecen a los módulos de arranque de la aplicación.

Parta de un artefacto de backend sellado y verifique la salud de la aplicación, la disponibilidad, los PID hijos, la pertenencia al pool y la integridad del runtime registrado. Los workers de arranque de la aplicación utilizan el adaptador de Omnitron y la instancia de Titan instalados en su aplicación, preservando la identidad de DI de forma independiente del árbol de dependencias del backend (las entradas de módulo de clase también reciben el constructor exacto cargado `RootModule` en `afterCreate(app, RootModule)`, y los propietarios de confianza adjuntan ejecutores de almacenamiento dedicados de reclamo único a través de `@omnitron-dev/omnitron/storage-bootstrap`). Un adaptador incompatible o faltante se rechaza con un error explícito.

## Compilación y sellado {#build-and-seal}

Compile y pruebe en un checkout separado o en un directorio de staging. Nunca recompile dependencias debajo de una aplicación en ejecución. El árbol de código fuente debe estar limpio y el backend debe contener un archivo `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

El congelador copia el cierre de dependencias de runtime instalado y el ejecutable de Node actual en un nuevo árbol propiedad de la cuenta de la instancia (copiando paquetes numerados con concurrencia de 4 vías mientras preserva el binario de Node 22 y rechaza fusionarse en un directorio raíz existente), reescribe los enlaces de paquetes dentro del artefacto y registra los hashes de archivos en `RUNTIME.json`. No ejecuta scripts de instalación, actualizaciones de paquetes ni operaciones de red. Los argumentos opcionales `package=compiled-package-directory` seleccionan paquetes del espacio de trabajo compilados explícitamente; sus versiones deben coincidir con el grafo instalado. Conserve el artefacto sellado actual para una reversión. Si el paquete incluye Console, su salida completa debe estar presente en `webapp/dist/index.html`; se rechaza un directorio `webapp` parcial. Los paquetes sin interfaz gráfica omiten el directorio. Incluya el frontend antes de sellar en lugar de modificar un artefacto instalado.

Utilice el ejecutable de Node y la CLI del artefacto al iniciar esa versión:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalación permanente y arranque en frío {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto la versión candidata como la de reversión en el almacén permanente de la instancia antes de drenar el backend. Cada directorio se direcciona mediante su SHA-256 completo bajo `$OMNITRON_HOME/runtime/releases/`. La copia nunca mueve ni reescribe una versión en ejecución. El ejecutable de Node copiado, el backend y el cierre de dependencias se revalidan antes de la publicación y la ejecución; se rechaza un directorio existente con contenido diferente.

El selector de arranque se almacena de forma transaccional en `runtime/state.db`, utilizando el almacén de estado existente del daemon con durabilidad completa de SQLite. Registra la versión actual, la versión anterior, la revisión del selector y una versión de lanzador fijada por separado. Una concesión exclusiva de instalación impide actualizadores o selectores concurrentes; la concesión de un instalador muerto puede recuperarse. El arranque en frío comparte esa concesión hasta que el daemon se haya inicializado, cerrando la condición de carrera entre la selección de versión y el archivo PID.

Después de la primera actualización exitosa, utilice el punto de entrada estable:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para un `OMNITRON_HOME` diferente, el lanzador reside en el directorio `runtime/bin` de esa instancia y conserva la ruta de la instancia. Sigue a la versión seleccionada y utiliza el propio Node de esa versión. Las rutas normales de arranque desacoplado y en primer plano también respetan el selector. Un artefacto seleccionado faltante, modificado o incompatible es un error, nunca un respaldo implícito a un checkout de código fuente.

El arranque en primer plano libera la concesión de instalación después de la inicialización mientras mantiene en ejecución el proceso del daemon. Un lanzador que reenvía al runtime seleccionado espera a ese proceso y preserva su estado de salida. La cualificación nativa de la CLI cubre el arranque desacoplado, el arranque en primer plano instalado y el reenvío desde otro runtime, incluido el apagado por RPC y una invocación repetida contra un daemon que ya está en ejecución.

Para preparar una instalación mientras el backend y el propietario de ejecución están detenidos:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` solo copia y verifica. `select` rechaza un backend o propietario en ejecución, una activación inconclusa y una transición de migración incompatible. Utilice `upgrade` para una instalación residente en ejecución. Seleccionar una versión no reproduce un punto de control de traspaso antiguo: un arranque en frío normal lee el registro de proyectos y la configuración actuales. Un propietario vivo con aplicaciones existentes sigue requiriendo una recuperación validada en lugar de una reconciliación de arranque.

La intención de activación es durable antes del retiro; el selector realiza el commit solo después de las comprobaciones públicas de disponibilidad e identidad de la aplicación. Si el coordinador muere o la publicación falla, la activación inconclusa bloquea el arranque en frío. `backend recover` puede verificar y confirmar un sucesor ya listo sin lanzar un segundo controlador; de lo contrario, restaura la reversión verificada después de demostrar que el backend está ausente y el inventario del propietario no ha cambiado. Los diagnósticos administrativos y la recuperación siguen siendo accesibles a través del lanzador estable durante este estado. Tras una activación exitosa, la versión de gestión comprobada se convierte en el arranque de recuperación; una candidata fallida no puede reemplazarla. Una reversión heredada posterior conserva esa versión de gestión capaz.

`execution/active-backend.json` sigue siendo un recibo de diagnóstico. La base de datos de instalación es el selector de arranque. No hay eliminación automática de versiones: conserve las versiones seleccionada, de reversión y del lanzador, así como todo artefacto que siga siendo utilizado por un propietario o una aplicación. En particular, instalar un backend permanente no reubica a un propietario que ya está en ejecución desde su artefacto original.

## Reemplazar el backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto los artefactos candidatos como los de reversión sin drenar solicitudes.
Cuando hay infraestructura preservada (incluidas las generaciones retenidas de gateway de checkout de proyecto), el reemplazo verifica la adopción **tanto** del candidato como de la reversión antes de delegar a un guardian existente y nuevamente contra el punto de control congelado antes del retiro, distinguiendo los rechazos de contenedor frente a los de pares mediante códigos de incidencia tipados (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante la aceptación posterior al inicio en una asignación en ejecución sin cambios y completamente coincidente, `probe-pending` (sonda nativa obsoleta o fallida en una generación aún saludable) difiere la aceptación dentro del plazo de observación en lugar de fallar de inmediato. `omnitron backend select <sha256> --check`
admite adicionalmente `--check-return <selected-sha256>` (incompatible con
`--schema-plan`) para verificar los runtimes de despliegue y de retorno, las migraciones
bidireccionales y las vistas previas en vivo de infraestructura de arranque en frío en una sola
inspección de solo lectura (`returnCheck`), e informa `directPairRestartProtocol: 1` cuando
se admite el reemplazo directo en frío A→C e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) para aplicaciones gestionadas por un controlador como servicio de usuario que
necesitan una nueva entrega o inspección de recibo antes de un cambio de propietario.
`omnitron --json backend install` informa `receiverRetentionProtocol: 1` en
las instalaciones administrativas del receptor y emite `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) cuando las comprobaciones previas de reserva rechazan la operación antes de
copiar. La activación repite la validación antes del retiro. Por defecto se rechazan los archivos de migración de base de datos modificados. Una expansión compatible del esquema maestro requiere el plan exacto y separado que se describe a continuación. Un reemplazo también inspecciona el registro de migraciones existente a través del ejecutor compartido Kysera de Omnitron antes de abrir el ingreso público. Las migraciones pendientes, modificadas o desconocidas sin aprobar rechazan la disponibilidad; esta comprobación nunca crea historial ni aplica migraciones. Los registros heredados sin sumas de comprobación permanecen explícitamente sin verificar por `omnitron migrate verify --daemon`. Aplicar una migración por separado no omite la comprobación de compatibilidad de artefactos.

El reemplazo avanza a través de estos límites:

1. Rechazar sesiones SSH activas, transferencias de archivos, pipelines y compilaciones de lanzamiento. Drenar las llamadas RPC admitidas, operaciones de propiedades, tareas de Netron y conciliación de infraestructura hasta completar sus respuestas.
2. Verificar e instalar los artefactos candidato y de reversión; validar la identidad y las especificaciones nativas de los contenedores. Capturar la propiedad del proyecto, el retroceso de reintentos, la configuración de monitoreo y las identidades de aplicación en un punto de control privado.
3. Pausar el sondeo de métricas y la evaluación de alertas. Terminar de recopilar las muestras secundarias solicitadas y persistir el lote aceptado. Esperar a que se complete el trabajo de alertas ya en curso. Una vez que estos pasos tengan éxito, registrar la nueva concesión del controlador antes de permitir su primera mutación. El propietario comprueba la época en las escrituras y los acuses de recibo.
4. Retirar únicamente los servicios del backend. El propietario continúa ejecutando las aplicaciones y capturando los registros.
5. Iniciar el candidato y adoptar la infraestructura existente. Abrir el RPC público y reanudar el sondeo de métricas una vez que el candidato esté listo.
6. Verificar la disponibilidad pública, la identidad del propietario, la época, los PID de las aplicaciones, las horas de inicio y los recuentos de reinicios. Solo entonces completar el retiro.

**Si el traspaso agota el tiempo de espera antes del retiro.** El backend en servicio reanuda el sondeo.
Compruebe `omnitron --json backend installation` para ver si hay una activación sin terminar y
`omnitron --json status` para las generaciones del propietario y de las aplicaciones.
`omnitron --json metrics` muestra la última escritura confirmada, las muestras en cola y
el recuento descartado en este proceso.

Un backend en servicio compilado a partir de `0f4b697b` o un descendiente informa qué estaba
esperando al cumplirse el plazo de 30 segundos. Por ejemplo, `child metric sampling` identifica una
extracción pendiente, `metric storage flush` identifica la persistencia y
`writing the firing delivery receipt` identifica una escritura en la base de datos después de enviar una alerta.
`pendingSamples` y `writing` muestran la cola de métricas en ese instante.
La persistencia de métricas puede finalizar mientras una notificación aún se está entregando.
Las compilaciones anteriores informaban un único tiempo de espera agotado de métricas para todas estas esperas.

Un grupo puede reemplazar un worker después del traspaso según su política normal de reciclaje. Compare primero el inventario capturado en el momento de la transferencia. Para un cambio posterior de PID, haga coincidir el ID del worker en el registro del propietario con su motivo de reciclaje (por ejemplo, `max_lifetime`) y su código de salida.

Un candidato fallido se detiene y el artefacto anterior se inicia bajo una nueva época. La reversión no reutiliza una concesión antigua. La incapacidad de demostrar la preservación de la identidad o del inventario detiene la recuperación automática en lugar de adivinar qué procesos terminar o relanzar.

Un servicio que falló antes de crear un contenedor puede transferir su estado fallido cuando la inspección nativa de Docker confirma que el contenedor está ausente. El punto de control vincula esa ausencia por separado del servicio deseado y su error; el candidato lo verifica nuevamente y preserva el fallo. Un demonio de Docker no disponible no constituye evidencia de ausencia. Un contenedor previamente observado que falte, una identidad o especificación de contenedor modificada o un punto de control heredado sin esta evidencia siguen rechazando la transferencia. El traspaso no repara infraestructura ni vuelve saludable un servicio fallido.

### Verificar un recibo de montaje anterior {#historical-mounts}

Algunos backends anteriores registraban los montajes en el orden devuelto por Docker.
Durante el traspaso, el candidato comprueba cada contenedor retenido una vez. Si la
comparación canónica difiere, el candidato puede comparar el recibo anterior
completo frente a las mismas observaciones en su orden original.
No puede mezclar formatos de comparación entre servicios ni probar ordenamientos alternativos.

Tras una coincidencia, el monitor utiliza comparaciones canónicas. Conserva la aprobación
original para la recuperación y vuelve a comprobar los recursos al retornar. Si falta evidencia
requerida, el traspaso se detiene. Un archivo de gateway modificado necesita una
[actualización de configuración revisada](./releases.md#prepare-gateway) por separado. Un contenedor
en ejecución por sí solo no puede demostrar qué configuración cargaron sus workers.

## Recuperación tras una caída del backend {#recovery-after-a-backend-crash}

Un backend residente sellado mantiene un diario de recuperación privado junto al socket del propietario, en `execution/recovery.db`. Reutiliza el almacén SQLite del demonio con `synchronous=FULL`. Antes de cambiar la contabilidad de propiedad, invalida de forma duradera el certificado anterior; una escritura fallida rechaza la mutación. La última instantánea permanece disponible de forma privada para diagnóstico, pero nunca se acepta como un certificado de recuperación vigente.

Cada cinco segundos, un backend inactivo lee su propietario, registro de proyectos y contabilidad de infraestructura sin drenar el ingreso, aprovisionar contenedores ni pausar aplicaciones. Publica únicamente una generación estable sin mutaciones de ejecución ni operaciones de ciclo de vida sin terminar. Las sesiones SSH activas, transferencias, pipelines y compilaciones impiden la certificación. Las instantáneas sin cambios no se reescriben. `execution.recovery` informa `pending`, `ready` o `unavailable` con el motivo; una operación pendiente no es un fallo de salud de la aplicación.

Ejecute `omnitron backend recover` sin un punto de control para restaurar un backend caído a partir de su certificado actual. Rechaza un controlador vivo, una activación sin terminar, un artefacto seleccionado sin verificar o diferente, un registro de proyectos modificado externamente, una concesión de propietario/controlador modificada o cualquier diferencia en el inventario de aplicaciones registrado. La adopción de infraestructura comprueba las especificaciones reales de los contenedores antes de la disponibilidad pública. La recuperación obtiene una nueva concesión cercada y utiliza la misma ruta de reemplazo validada que una actualización planificada; nunca vuelve a reproducir el inicio de aplicaciones ni las migraciones.

Una caída durante una mutación puede dejar la recuperación sin certificar. Un inventario de procesos modificado, incluido un reinicio de aplicación posterior al certificado, también requiere conciliación en lugar de adopción automática. Utilice el motivo informado y el diario privado para investigar; no detenga un propietario vivo para hacer que la comprobación pase. Si la propia recuperación se interrumpe después de preparar su concesión, la instalación del runtime registra el punto de control de traspaso explícito para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionales de recuperación y actualización dirigidos:

- **Reversión de candidato certificado:** si un backend candidato ya publicó su
  propio certificado de recuperación antes de que fallara una comprobación final de inventario, previsualice y
  aplique la reversión con
  `omnitron backend recover <checkpoint> --certified-candidate --check` y
  `--review <sha256>`.
- **Recuperación en frío del estado actual:** después de que un escritor revisado finalice bajo una
  retención `unconfirmed`, inspeccione `omnitron backend installation --recovery`
  (`userServiceBinding`) y revise la recuperación con
  `omnitron backend recover --current-state --check` seguido de
  `--review <digest>`.
- **Punto de control del guardian y actualización precomprobada:** prepare un reemplazo de guardian
  a partir de un punto de control de recuperación existente con
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  o ejecute una actualización vinculada a un archivo de comprobación guardado con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Informe de progreso, revalidación y sincronización local automatizada:** establezca
  `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progreso delimitados por saltos de línea en
  stderr durante `omnitron --json runtime update`. Para un ámbito de desarrollo local
  sin cambios, utilice `pnpm exec xec update local-auto --status` y
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (espera hasta 60s
  en cada lado por certificados de recuperación transitorios `pending` con
  `code: 'execution-busy'` durante el apagado/arranque; reutiliza un runtime instalado
  verificado y un plan preparado coincidente de un `--dry-run` anterior, verifica cualquier
  traspaso `stack-reattest` (`scopedReview`) aceptado por separado para un commit de consumidor limpio
  modificado mediante `omnitron --json sdk status --project-dir <root> --stack <stack>`
  antes de la preparación y nuevamente antes de la activación, compila el
  controlador incrementalmente mediante Turbo mientras resuelve el verificador del controlador
  desde su propio paquete, respeta `OMNITRON_DEV_BUILD_ENV` para variables de entorno del
  compilador explícitamente incluidas en la lista de permitidas y, tras la aceptación, delega la limpieza
  a un worker en segundo plano desacoplado registrado en `runtime/accepted-cleanup.json`,
  liberando las referencias de rol obsoletas en `runtime/local-updates/` únicamente
  a través de una cadena ininterrumpida de traspasos de propietario aceptados, informando motivos
  de retención estructurados bajo `policy` / `reasons` y retirando las referencias de Console
  reemplazadas tras la verificación),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) al hacer puente con un backend local anterior
  que precede a la recuperación de reinicio del gateway de checkout, o
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` para actualizaciones de host
  (incluidos los traspasos residentes `kind: 'user'` del gestor de usuarios de Linux preparados
  con `xec host-operator --user-pair`, donde `verifyManagedBoot` vuelve a demostrar
  los recibos instalados, ejecutables, infraestructura y árboles de lanzamiento entre
  reinicios residentes; tras actualizaciones en frío confirmadas de ámbito de sistema o de usuario en Linux,
  el controlador despacha automáticamente un arrendamiento de retención separado para retirar
  los runtimes reemplazados tras verificar los cuatro almacenes SQLite locales y auditar
  `node.runtime.retention`).
- **Compatibilidad de reversión de Studio y Flows:** antes de revertir un controlador
  a una versión sellada anterior, compruebe `shared/controller-journal-formats.json`
  (`studioProviders: 1`) y drene o cerque los turnos activos del equipo de Studio, las sesiones
  concurrentes de adaptadores y las transferencias de flujos entre pares; un controlador anterior que precede a un
  formato de diario no puede reabrir de forma segura registros más recientes de salas o de transferencias de flujos.

El diario no instala por sí mismo un supervisor del sistema operativo ni promete recuperación ante fallos del propietario o del host. El modo no gestionado aún necesita que un operador o un controlador externo invoque la recuperación tras demostrar que el backend está inactivo.

## Supervisión independiente del SO {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` escribe un plan revisable en `runtime/supervision-plan` sin detener procesos ni cargar servicios del SO. El plan contiene la configuración privada del runtime y ambas definiciones de servicio. Para un backend en ejecución, la preparación requiere su certificado de recuperación actual y toma el entorno de ese proceso. Espera hasta 15 segundos por un certificado pendiente, liberando la concesión de instalación entre intentos para que el publicador pueda avanzar. Cada intento repite las comprobaciones de admisión; el certificado debe coincidir tanto con el PID del backend actual como con el runtime seleccionado. Una espera expirada informa el rechazo concreto y no publica ningún plan parcial. Esta espera nunca detiene procesos ni omite la validación de recuperación. La instalación conserva el entorno preparado durante la pausa en lugar de reemplazarlo con los valores del shell desde el que se instala. Un propietario activo no gestionado no puede cambiar la propiedad del servicio del SO en caliente: complete un apagado inicial controlado antes de ejecutar `omnitron service install`. La instalación rechaza un backend o propietario en ejecución en lugar de detenerlos implícitamente.

El plan predeterminado fija ambos roles al runtime seleccionado. Para preparar un propietario instalado diferente, utilice `omnitron service install --prepare --owner-runtime <sha256>`. El verificador de artefactos habitual comprueba sus bytes sellados, su compatibilidad nativa y sus capacidades de ejecución frente al backend seleccionado. El plan registra ambos hashes y genera cada rol a partir de su propio ejecutable; la instalación exige los mismos hashes del propietario y del backend seleccionado, así como el mismo ámbito de servicio. Esto permite una combinación de recuperación calificada explícitamente sin editar los archivos de servicio generados. No establece compatibilidad de aplicaciones ni de esquemas de datos: califíquelas por separado, incluida cualquier limitación de observación de código fuente.

Después de detener la instancia, repita `omnitron service install --prepare` para revisar un propietario instalado diferente o un backend recién seleccionado. La preparación valida la estructura del plan guardado, la instancia, el directorio de ejecución, el ámbito de servicio y las identidades nativas de los roles. Copia exactamente el entorno privado guardado, incluidos sus secretos, incluso cuando el shell que prepara no tiene las variables correspondientes. Se rechaza un registro guardado no válido; la preparación no lo reemplaza por los valores predeterminados del shell. Revise el nuevo plan antes de instalar. La instalación sigue rechazando las selecciones modificadas de propietario o backend hasta que una preparación explícita haya registrado esas vinculaciones.

La preparación y la instalación comparten el bloqueo de operación del runtime. La instalación también exige que los trabajos de launchd estén descargados, o que las unidades de systemd estén inactivas sin trabajos en cola, y vuelve a comprobar la evidencia de procesos antes de escribir los archivos activos. Los resultados desconocidos de consultas al SO provocan el rechazo de la instalación. Para una ventana planificada del propietario, exija primero un certificado de recuperación listo, un guardián listo sin operaciones pendientes y una selección de runtime estabilizada; un certificado puede quedar listo antes de que finalice un traspaso.

Para una ventana de mantenimiento del propietario, revise y detenga cada pila de aplicaciones con `stack stop <project> <stack> --keep-infrastructure --dry-run` y luego ejecute el mismo modo con su resumen de revisión. Esto conserva las bases de datos, las cachés, otros contenedores de la pila, la propiedad y las versiones seleccionadas, al tiempo que deshabilita de forma duradera la reanudación de aplicaciones y bloquea el inicio de observadores y recuperaciones. Confirme la finalización de los procesos y cada comprobante por nodo antes de apagar los servicios nativos del propietario. No lo sustituya por una detención completa de la pila cuando el plan requiera que la infraestructura permanezca disponible. Los contenedores retenidos por sí solos no demuestran la seguridad de recuperación de la aplicación o del esquema de datos; califique por separado las versiones exactas y la recuperación del dominio. Una vez verificado el nuevo propietario, inicie explícitamente las versiones revisadas y compruebe su estado de salud. Un reinicio del backend o del propietario no debe deshacer silenciosamente la detención por mantenimiento.

El propietario se ejecuta en `dev.omnitron.owner` en macOS o en `omnitron-owner.service` en Linux. El servicio de demonio existente ejecuta un guardián, que es propietario de todas las generaciones del backend. Utiliza las mismas funciones de reemplazo y recuperación certificada que la CLI. Las actualizaciones y la recuperación desde la CLI delegan a través de su socket Unix privado, de modo que un sucesor iniciado desde el shell no puede escapar de la supervisión del SO. La identidad de control privada del backend seleccionado determina el directorio raíz de su instancia antes de buscar el supervisor; un socket público personalizado nunca se redirige a la instancia predeterminada del shell invocador. La recuperación obtiene la instancia desde el punto de control validado o el diario certificado y comprueba su directorio de ejecución. Un guardián rechaza la actualización o recuperación de otra instancia. Ningún endpoint HTTP público expone este socket.

Una inspección periódica de salud del guardián no representa una operación de operador. Un comando puede reservar la admisión mientras finaliza esa inspección de solo lectura, durante un máximo de diez segundos. Se rechaza un segundo comando, una recuperación activa o un apagado. La admisión repite las comprobaciones de aislamiento antes de iniciar el trabajo. Un comando cuyo tiempo de espera haya expirado nunca se ejecuta más tarde, y `operationPending` incluye el comando reservado. La corrección reside en el guardián: reemplazar solo el backend no puede actualizar el comportamiento de admisión de un guardián más antiguo.

Antes de aceptar al propietario gestionado, el backend verifica los PID principales nativos de launchd/systemd, su proceso padre guardián y, en Linux, los cgroups separados de propietario y backend. La configuración o las banderas de entorno por sí solas no pueden establecer el aislamiento. Los puntos de entrada del servicio verifican su artefacto fijado antes de importar el runtime. Los candidatos de backend permanecen en el grupo de procesos del guardián; los procesos del propietario y de las aplicaciones permanecen en su servicio separado.

Si un backend muere, el guardián lo restaura únicamente a partir de un punto de control certificado o de una activación interrumpida registrada. Si el guardián muere, el SO lo reinicia y se aplican las mismas comprobaciones de propiedad. Los reintentos de recuperación utilizan retroceso acotado y conservan el motivo cuando no se puede demostrar el estado. `omnitron service status` lee los diagnósticos del guardián incluso mientras el backend no está disponible; los archivos privados `execution/supervisor.log`, `supervisor-state.json` y `backend-startup.log` proporcionan la evidencia subyacente. Un backend activo no verificado nunca se duplica ni se termina automáticamente.

El servicio del propietario deliberadamente no se reinicia tras un fallo en el mismo arranque del host. Algunas aplicaciones clásicas utilizan grupos de procesos separados, por lo que un nuevo propietario no puede asumir que todos los procesos de su predecesor desaparecieron. Un comprobante duradero distingue entre un apagado limpio, un nuevo arranque del host y una propiedad incierta. Concilie los procesos supervivientes antes de recuperar el propietario; cambiar el comprobante por sí solo no constituye una conciliación. El comando normal `omnitron down` detiene tanto los servicios como las aplicaciones, y `omnitron up` los inicia de nuevo. Los reinicios del SO limitados solo al backend conservan las aplicaciones cuando hay un punto de control certificado disponible.

Para el ámbito de sistema, realice la preparación como el usuario no root propietario de la instancia con `omnitron service install --scope system --prepare` y luego haga que un administrador instale los archivos de unidad revisados en sus rutas informadas. Las unidades del sistema nombran esa cuenta explícitamente. No prepare el runtime de la aplicación como root ni copie secretos en las directivas de entorno de la unidad. El registro privado de supervisión conserva los valores de entorno requeridos por el runtime; las definiciones de unidad solo contienen la ruta de la instancia.

### Migración de un nodo Linux existente {#migrating-an-existing-linux-node}

Un demonio acoplado es propietario de sus procesos de aplicación. Su primera transición a servicios de sistema independientes requiere un reinicio controlado de las aplicaciones. Los reemplazos posteriores del **backend** conservan el propietario, los PID de las aplicaciones y las vinculaciones de dependencias del runtime. Reemplazar al propio propietario sigue requiriendo una ventana de mantenimiento.

Prepare una copia sellada utilizando el ejecutable de Node y las dependencias instaladas de ese nodo. Antes de detener nada, valide sus lectores de arranque de aplicaciones, su estado operativo, los permisos del socket privado, la identidad del supervisor nativo y el entorno guardado. Guarde la configuración anterior, las definiciones de unidad, los registros de proyectos y las copias de seguridad en línea de SQLite; prepare las nuevas unidades de propietario/backend y un procedimiento concreto de reversión junto con la instalación en ejecución.

Un reemplazo del propietario también requiere comprobaciones de recuperación en frío de las aplicaciones en ambas direcciones. Ejecute la admisión de versiones habitual contra los registros de proyectos reales, las entradas de configuración y los archivos seleccionados para el candidato y para la reversión. El identificador de lanzamiento retenido de una aplicación en ejecución no demuestra que un nuevo propietario pueda cargar su versión después de que cambien esas entradas. Las comprobaciones exitosas de traspaso del backend por sí solas no califican esa recuperación. Resuelva las desviaciones de declaración antes de la ventana; no omita la verificación de resúmenes durante la recuperación.

Los procesos hijos de arranque y los pools utilizan el `cwd` declarado de la aplicación, recurriendo como alternativa a su directorio de proyecto. Los archivos persistentes pertenecen allí o a un directorio de datos configurado explícitamente, nunca al runtime sellado del propietario. Valide este límite con procesos hijos reales; un hash de paquete sin cambios no justifica escrituras inesperadas en un árbol de runtime instalado.

Conserve la cuenta de instancia existente, su directorio principal y las vinculaciones de dependencias de la aplicación. Cambiar una instalación heredada propiedad de root a otra cuenta es una migración separada: puede afectar a los archivos de la aplicación, las credenciales y el acceso a los contenedores. El flujo automático de `service install --prepare` sigue requiriendo una cuenta no root para las nuevas instalaciones de sistema. Una migración revisada por un administrador de una instancia existente propiedad de root debe conservar explícitamente esa identidad y las rutas de control privadas; no autoriza un segundo demonio ni sockets compartidos.

Durante la ventana aprobada, deshabilite la observación de archivos, detenga las aplicaciones de forma controlada, verifique que sus procesos hayan finalizado y luego retire el antiguo demonio. Habilite la ejecución residente, seleccione el runtime sellado e instale los dos servicios supervisados de forma independiente. Inicie el propietario antes que el backend. Confirme el inventario original de aplicaciones, el estado operativo, el certificado de recuperación listo, los cgroups nativos separados y la entrega duradera de registros antes de pasar a otro nodo.

Planifique el inicio de los procesos y la disponibilidad del dominio por separado. Un procesador de flujos puede estar en línea mientras reconstruye una ventana de observación completa; una conexión saludable o un PID en ejecución no es evidencia de que sus salidas sean utilizables. Establezca el presupuesto de aceptación a partir de los requisitos reales de datos de la carga de trabajo, la latencia de inicio y la cadencia de muestreo. Por ejemplo, una ventana de entrada de cinco minutos puede requerir un minuto completo adicional en el límite. Un tiempo de espera de salud genérico de cuatro minutos forzaría una reversión innecesaria y crearía una segunda brecha en esa entrada.

Registre la última comprobación pendiente, su motivo y el tiempo de espera transcurrido. Una conexión exitosa posterior reemplaza un error de socket anterior en el diagnóstico; no informe ese error obsoleto cuando la salud del dominio es el bloqueo real. Conserve el resultado de salud original y retenga las salidas dependientes hasta que sea aprobado. Nunca fabrique completitud, no reproduzca un pronóstico perdido ni reinicie repetidamente un recopilador saludable para limpiar una advertencia de ventana de datos. Incluya los mismos requisitos de disponibilidad en la verificación de reversión. Si la restauración del runtime tuvo éxito pero la disponibilidad de los datos está pendiente, informe esos estados por separado y verifique la recuperación antes de cerrar el registro de mantenimiento.

La reversión restaura la propiedad del servicio, la configuración y el runtime retenido. Primero debe demostrar que el nuevo propietario y sus procesos de aplicación se han detenido. Conserve los registros recién escritos, las confirmaciones de replicación y los datos de la aplicación: no restaure sobre ellos una instantánea de SQLite previa a la transición. Conserve los diarios de runtime y ejecución de la transición fallida para su diagnóstico.

El despliegue remoto de aplicaciones reconoce un backend gestionado, sellado y estabilizado mediante su runtime seleccionado, su proceso padre guardián nativo y los cgroups separados de propietario y backend. Se rechaza una selección obsoleta o un proceso que no coincida. El flujo de trabajo acoplado `fleet upgrade` rechaza un nodo supervisado de forma independiente antes de detener o revincular cualquier aplicación. Utilice `fleet rollout` para los backends gestionados remotos registrados y `backend upgrade <sealed-runtime>/packages/0/dist` para el supervisor local. Conserve los paquetes de framework a los que aún hagan referencia las aplicaciones.

## Metadatos de suma de comprobación en migraciones existentes {#checksum-metadata-on-existing-migrations}

Agregar una suma de comprobación declarada a una migración procedimental existente no cambia su operación de esquema. La comprobación de compatibilidad compartida que utilizan la selección en frío y el reemplazo del backend admite este cambio únicamente cuando todos los archivos y carpetas de migración permanecen sin cambios y la sintaxis ejecutable del registro es idéntica después de eliminar esas propiedades literales de suma de comprobación. Los nombres, el orden, los enlaces importados `up`/`down` y las referencias de migración SQL deben permanecer sin cambios. Se rechazan las entradas dinámicas, los cuerpos modificados, los hooks, las sentencias adicionales y el reemplazo de una suma de comprobación ya declarada. La inspección analiza los registros sin importarlos ni ejecutar código de migración.

Un guardian más antiguo sigue comparando el registro completo byte a byte. La CLI candidata explica esta limitación antes de drenar nada. Utilice la [transición de guardian existente](#updating-the-guardian) para instalar un guardian con `migrationChecksumMetadata: 1`, conservando el backend seleccionado, el propietario de ejecución y los procesos de la aplicación. Luego repita `backend upgrade --check` y la transición de backend revisada. Esto no requiere un reemplazo de propietario; otros cambios de capacidad del propietario siguen siendo una operación de mantenimiento separada.

Esta comprobación de compatibilidad no reescribe ni adopta ninguna fila del historial de migraciones. Las sumas de comprobación nulas históricas permanecen desconocidas, incluidos sus tiempos de ejecución originales. La reversión a un registro anterior puede eliminar declaraciones de suma de comprobación, pero nunca elimina de la base de datos las sumas de comprobación registradas. Ese entorno de ejecución anterior puede ser incapaz de verificar esas declaraciones; no debe notificarse como una prueba de integridad reciente. Un cambio de SQL o de esquema sigue requiriendo el plan de esquema separado que se describe a continuación.

## Expansión compatible de esquema {#compatible-schema-expansion}

Los cambios de esquema y el reemplazo del backend son operaciones separadas. `omnitron backend schema prepare` lee la base de datos del maestro en ejecución y guarda un plan privado; `omnitron backend schema apply` aplica o reanuda ese plan bajo el mismo bloqueo consultivo de Kysera que las migraciones normales de Omnitron.

Si el lanzador activo es anterior a estos comandos, invoque directamente el candidato verificado: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar un artefacto por sí solo no lo selecciona ni actualiza el lanzador en ejecución. Tras activar el backend correctamente, el lanzador estable utiliza la versión seleccionada.

Antes de preparar, active un puente de compatibilidad que admita el protocolo de expansión de esquema 1 manteniendo el registro de migraciones existente. Para servicios independientes, actualice el guardian a una versión que comprenda los planes de esquema. Ambos pasos conservan el propietario de ejecución y los procesos de la aplicación. Se rechaza un backend heredado sin el protocolo de compatibilidad.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparación instala el candidato sellado sin seleccionarlo ni ejecutarlo como backend. A partir de Omnitron 0.4.13, utiliza la misma revisión reciente de propiedad que la transferencia del backend: una copia de seguridad conocida de propiedad local puede continuar mientras se inspecciona la base de datos. Esta revisión ni cancela la copia de seguridad ni certifica la recuperación. Aplicar el esquema sigue requiriendo un certificado vigente de recuperación inactiva; la preparación por sí sola no autoriza ninguna operación DDL. El plan identifica ambos hashes completos del entorno de ejecución, la instancia, la identidad real de la base de datos PostgreSQL y del esquema, los cuerpos de migración sin cambios, el registro ordenado, las nuevas sumas de comprobación exactas, el historial actual y el propietario retenido. No contiene ninguna contraseña de base de datos. Solo califican las migraciones declaradas explícitamente como expansiones retrocompatibles en la política revisada del candidato. Un nuevo nombre de archivo por sí solo no es suficiente. La política publicada de la versión 0.4.13 cubre los resultados de recibos de replicación, el historial de métricas, los arrendamientos de clúster y los registros anulables de admisión de canalizaciones. Cada candidato declara sus expansiones admitidas en `schema-expansion-policy.ts`. Una reversión del entorno de ejecución conserva las columnas aditivas y sus datos. No debe ejecutar una migración descendente destructiva para borrar solicitudes revisadas o historial de recuperación. Califique el entorno de ejecución de reversión retenido frente al esquema expandido y su proyección pública de DTO.

La aplicación vuelve a verificar la instancia activa y la selección. Publica de forma duradera el recibo de compatibilidad exacto **antes** de ejecutar DDL y, a continuación, comprueba nuevamente el historial en la conexión bloqueada de Kysera. La adquisición de bloqueos de base de datos está limitada a cinco segundos por bloqueo y las sentencias individuales a sesenta segundos; una base de datos bloqueada produce un error, no una espera de esquema ilimitada. Una interrupción del coordinador puede dejar un plan aprobado: vuelva a ejecutar el mismo comando `apply`. Las adiciones confirmadas se reconocen por sus sumas de comprobación registradas y no se vuelven a reproducir. Cambios no relacionados en el historial, desviaciones, definiciones faltantes o una base de datos diferente detienen la operación.

El diario del demonio ahora almacena nuevas sumas de comprobación de contenido a través de la columna anulable de suma de comprobación de Kysera. Los nombres existentes, las marcas de tiempo y las sumas de comprobación heredadas desconocidas permanecen sin cambios; esto no certifica el código fuente antiguo de forma retroactiva. La inspección de solo lectura nunca crea la columna. Durante la configuración de la migración, Kysera la añade mientras mantiene su bloqueo existente. Se conservan el diario implementado y la identidad del bloqueo.

Un entorno de ejecución compatible acepta el historial de migraciones futuras únicamente cuando un recibo privado coincide con su propio artefacto inmutable, los cuerpos de migración originales, la identidad de la base de datos y cada suma de comprobación futura observada. Esto también admite un reinicio en frío después de que una migración se confirme pero el coordinador muera antes de marcar el plan como completo. Se rechazan las filas futuras desconocidas o sin suma de comprobación. Un entorno de ejecución compatible no puede revertir migraciones que no le pertenecen.

En las compilaciones que contienen `d52ccdde`, la alerta **Linux storage degraded** añade la migración de PostgreSQL `018_host_storage_alert` en el maestro y la migración `002_host_storage_alert` en los nodos SQLite. Antes de la expansión, ejecute un backend compatible que pueda distinguir las alertas generadas localmente de los eventos recibidos de un nodo autenticado. Omnitron verifica el escritor retenido y el cuerpo exacto de la migración. Un evento previo cuyo origen no pueda establecerse permanece en el historial como no verificado. El maestro vincula el nuevo esquema a ambos entornos de ejecución sellados en su recibo local. Un nodo SQLite aplica su migración al iniciar y puede volver a ese backend compatible con su historial local intacto.
[Diagnóstico de almacenamiento del host](./diagnostics.md#host-storage-health)

Para volver al puente retenido, utilice `backend upgrade <bridge-dist> --schema-plan <same-plan>`. El esquema permanece expandido. Tanto la actualización como la reversión vuelven a validar el plan aplicado y la base de datos; `--schema-plan` no es una anulación general de compatibilidad. Conserve su plan, el recibo, el índice de recibos y ambas versiones selladas mientras siga siendo necesaria la posibilidad de reversión.

A partir de Omnitron 0.4.13, una instancia gestionada detenida puede seleccionar un entorno de ejecución instalado utilizando la misma evidencia aplicada:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

La base de datos se inspecciona a través del entorno gestionado privado. El binario de reversión original permanece fijado; un candidato corregido debe conservar el árbol completo de migraciones de maestro y de nodo del destino. Se vuelven a validar la aprobación publicada, la identidad de la base de datos, el orden del registro, las sumas de comprobación y el historial. La inspección utiliza sesiones PostgreSQL de solo lectura. No implica ninguna operación DDL ni una nueva aprobación. Siguen aplicándose el requisito habitual de servicio detenido y la revisión de infraestructura. Otros formatos persistidos, como una copia de seguridad desconocida revisada, pueden prohibir de forma independiente un backend más antiguo incluso cuando su esquema SQL sea compatible.

Después de una reversión a nivel de aplicación, es posible que el esquema aditivo ya esté confirmado. Para un candidato corregido con **definiciones de migración idénticas**, prepare un nuevo vínculo a partir del plan aplicado y retenido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparación verifica los entornos de ejecución sellados originales, la identidad de la base de datos, el orden del registro, los cuerpos de migración, las sumas de comprobación y el historial de ejecución completo. Conserva la línea base original; las sumas de comprobación heredadas desconocidas permanecen desconocidas. Aplicar el nuevo vínculo toma el mismo bloqueo de migración y no realiza ninguna operación DDL cuando la expansión revisada ya está completa. Un plan inconcluso debe reanudarse primero; se rechazan una nueva migración, un historial modificado o un entorno de ejecución de reversión ajeno. El plan original y el recibo permanecen disponibles para auditoría y reversión.

Este flujo de trabajo cubre actualmente las expansiones de PostgreSQL del maestro. Las transiciones locales de SQLite en nodos, los cambios destructivos de esquema, los cambios de orden y las ediciones en los cuerpos de migración implementados requieren un despliegue por separado. Ningún endpoint público de Console puede ejecutar planes de esquema ni artefactos locales.

## Actualización del guardián {#updating-the-guardian}

`omnitron backend guardian` gestiona el guardián de forma independiente de la selección de backend y del propietario de ejecución. Para los servicios de usuario compatibles y los servicios del sistema Linux pertenecientes a root cualificados, `omnitron backend guardian prepare` guarda un plan y `omnitron backend guardian apply` lo aplica o reanuda:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Pase la raíz del entorno de ejecución sellado a `guardian prepare`, no su subdirectorio `packages/0/dist`. Ese directorio compilado es la entrada para `backend upgrade`; el instalador del guardián resuelve sus propios archivos a partir del manifiesto del entorno de ejecución. La reversión revisada utiliza el artefacto registrado de cada rol cuando estas versiones difieren.

Utilice un entorno de ejecución de gestión que proporcione `--check`. Lee el plan preparado y vuelve a comprobar el backend seleccionado, el propietario, el inventario, las operaciones pendientes, la unidad nativa y el límite de detención de Linux sin iniciar la transición. Revise `phase: prepared` y `checked: true` antes de la aprobación. Un plan completado devuelve su recibo anterior con `checked: false`, lo cual no constituye una comprobación de preparación reciente. La aplicación realiza las comprobaciones nuevamente bajo el arrendamiento de instalación.

Después de revisar la evidencia actual, aplique el mismo plan por separado.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Si el lanzador instalado es anterior a estos comandos, invoque directamente el ejecutable `node` del candidato y `packages/0/dist/cli/omnitron.js`. La preparación verifica e instala el entorno de ejecución de gestión sellado, registra el archivo de unidad cargado y las identidades actuales del propietario/aplicación, y guarda un plan privado. No detiene los servicios. El registro contiene la configuración de supervisión y la unidad originales para la recuperación; no publique su contenido.

El backend en servicio proporciona su ruta de socket pública a través de su servicio de control privado autenticado. Leer esta configuración no requiere un certificado de recuperación. Con `backupHandoffProtocol: 1`, el plan también registra los intentos de copia de seguridad exactos de propiedad local que la transición puede cancelar. La preparación y `--check` solo inspeccionan estas operaciones. Las restauraciones, los resultados desconocidos y las operaciones sin propiedad local confirmada siguen siendo bloqueadores.

La aplicación pasa las referencias revisadas al traspaso ordinario del backend. Antes de preparar, y de nuevo frente al punto de control congelado antes de retirar el antiguo guardián, la transición revalida el artefacto de backend seleccionado y el contrato de adopción. Un intento que ya finalizó se observa sin repetición; un intento activo nuevo o modificado requiere un nuevo plan. Después de drenar las copias de seguridad aprobadas, el backend obtiene su punto de control estricto y registra una intención de activación. Solo entonces Omnitron detiene la tarea nativa del sistema operativo del guardián, reemplaza su unidad y su configuración privada, e inicia el nuevo guardián. La versión existente del backend se restaura con una nueva época de controlador. El propietario y los procesos de la aplicación permanecen en su tarea separada. Las solicitudes de la CLI y de Console se pausan mientras se restaura el control del backend.

Si se pierde la respuesta de preparación, el plan permanece en `preparing` con un `prepareBinding` SHA-256 persistido que fija el ID del plan, el hash del entorno de ejecución, el PID, la revisión de selección, la concesión del controlador y los resúmenes de configuración (borrados al abortar). Continuar el mismo plan debe observar su ticket de controlador original y la vinculación coincidente; nunca repite una preparación no confirmada ni infiere el éxito a partir de una respuesta faltante.

Un grupo de procesos puede reciclar un trabajador mientras un plan espera revisión. Si la comprobación de solo lectura rechaza un inventario modificado antes del retiro, prepare un nuevo plan y revise su nuevo PID y la evidencia del inventario. Conserve el recibo anterior. Un cambio después de que la transición haya comenzado requiere inspeccionar su fase y punto de control originales.

El plan es reanudable: ejecute el mismo comando `apply` tras una interrupción del coordinador. Rechaza unidades modificadas, un propietario diferente, un inventario de aplicaciones modificado o una activación en conflicto. Un plan completado devuelve su recibo original sin iniciar otro proceso; utilice `omnitron backend status` para conocer el estado actual. Para volver a un guardián anterior, prepare un nuevo plan para su entorno de ejecución sellado retenido. No se realiza ninguna migración de base de datos, y las comprobaciones de compatibilidad de candidatos de backend siguen vigentes.

El reemplazo del guardián admite servicios de usuario de launchd/systemd y servicios del sistema Linux pertenecientes a root con una unidad cargada y detenible de forma independiente. Para el ámbito del sistema, la preparación comprueba la unidad instalada, su ejecutable, la propagación de detención, los hooks y los archivos drop-in. La aplicación vuelve a comprobar estas propiedades y conserva la cuenta, el entorno y el directorio de trabajo de la unidad. Prepare y revise un plan de guardián separado para las instalaciones anteriores al traspaso de flota cercado. Actualizar el entorno de ejecución del propietario de ejecución sigue requiriendo una ventana de mantenimiento de la aplicación.

En Linux, el cgroup completo del guardián debe contener únicamente el guardián y el backend registrados, sin descendientes ocupados. Un rechazo informa el grupo relativo y los PID esperados/observados por separado del estado congelado o ambiguo del grupo. Una inspección de estado puede iniciar brevemente otro proceso en el grupo raíz. Durante la preparación y en la comprobación de límite de detención posterior al drenaje en `applySupervisorTransition`, Omnitron puede esperar hasta 1,5 segundos entre inspecciones completas cuando ambos procesos originales están presentes (`observeServiceFence` con una función de retorno `revalidate`). Verifica los mismos tiempos de vida de los procesos y revalida el inventario del propietario, el registro de arranque, el plan de transición, la selección y la activación después de que finalice el proceso hijo transitorio antes de detener la unidad del guardián (sin repetir nunca la preparación, activación o retiro). Si el rechazo persiste, inspeccione los PID informados. Un proceso faltante, un descendiente ocupado o un estado de grupo ambiguo hacen que la inspección falle. La revisión y la aplicación comprueban el ámbito actual de inmediato, incluida la comprobación antes de detener la unidad.

El kernel define `cgroup.procs` como un conjunto de procesos no ordenado y puede repetir un PID durante una lectura. El lector normaliza el orden y las entradas repetidas mientras mantiene el rechazo estricto de procesos adicionales o faltantes. Los tiempos de vida de los procesos, las identidades ejecutables y la pertenencia al cgroup se comprueban dos veces de forma independiente; la normalización no exime esas comprobaciones. Consulte la [interfaz de cgroup v2 de Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

El monitor de puntos de control de recuperación reintenta una instantánea ocupada una vez después de 250 ms. Esto evita muestrear repetidamente un breve drenaje de métricas en la misma fase de un período compartido de cinco segundos. Un propietario ocupado nunca se certifica: la generación del controlador, las operaciones en curso y la revisión de propiedad deben seguir coincidiendo. El estado persistentemente ocupado permanece en `pending`, y detener el monitor cancela el reintento programado.

## Límites de apagado del propietario {#owner-shutdown-boundaries}

Una actualización del propietario es una operación de mantenimiento independiente de un traspaso del backend. Drene las aplicaciones a través del servicio de control privado del propietario, verifique que sus PID hayan salido, solicite el apagado ordenado del propietario y espere su recibo limpio y duradero antes de descargar o reemplazar el servicio nativo. Un tiempo de espera agotado es una transición fallida; no inicie un segundo propietario ni continúe con el siguiente host.

Las nuevas unidades systemd del propietario utilizan `SendSIGKILL=no` manteniendo su cgroup y `Restart=no`. Un tiempo de espera de detención agotado deja procesos sin resolver para una recuperación explícita; no autoriza una terminación forzada. Las unidades instaladas existentes conservan su configuración anterior hasta una actualización de unidad revisada. launchd conserva su tiempo de espera finito del sistema operativo: complete el apagado ordenado privado antes de descargar su tarea, en lugar de establecer un tiempo de espera de apagado del sistema infinito.

El propietario registra las etapas de apagado (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Los errores al detener aplicaciones no omiten el intento final de terminación del gestor de procesos. Cualquier fallo al detener una aplicación, drenar el gestor, terminar o persistir impide un recibo limpio; las llamadas repetidas de apagado conservan ese resultado fallido. Los tiempos de vida de los PID nativos y los grupos de procesos vacíos deben seguir verificándose de forma independiente. La llamada pública `stopAll` de la aplicación deja el gestor utilizable; solo el propietario/ciclo de vida realiza su apagado terminal. Conserve un recibo no limpio y el diario nativo. La recuperación requiere pruebas sobre el tiempo de vida registrado del propietario, el inventario de aplicaciones detenidas y los grupos de procesos del sistema operativo vacíos; cambiar un recibo por sí solo nunca es una prueba. Conserve esa evidencia y el recibo original al registrar una conciliación explícita.

La conciliación explícita de fallos admite launchd en macOS y los servicios del sistema systemd en Linux. La CLI sella la observación nativa antes de un drenaje aprobado por separado, y luego la verifica nuevamente antes de emitir un acuse de recibo de un solo uso. La preparación requiere demostrar que todas las identidades registradas del propietario anterior han desaparecido y que no hay ningún socket de propietario activo. Un backend/guardián superviviente y su socket permanecen en el inventario sellado; no impiden preparar un plan revisable. Deben detenerse, junto con todos los procesos de aplicación y sockets registrados, antes del acuse de recibo. La preparación nunca autoriza un drenaje ni inicia un nuevo propietario. El propietario de reemplazo comprueba la misma evidencia bajo un bloqueo del kernel de descriptor heredado (`lockf` en macOS, `flock` en Linux). La salida del asistente deja el bloqueo retenido por Node; la muerte del proceso lo libera sin eliminar archivos de bloqueo obsoletos. El recibo no limpio original permanece intacto, y un registro de consumo duradero evita la repetición entre publicaciones interrumpidas del acuse de recibo.

La evidencia de macOS vincula el dominio de launchd y el UUID de sesión de arranque, las identidades de nacimiento de PID, los descendientes observados, los grupos de procesos retenidos y los sockets Unix del directorio de ejecución. Incluye trabajadores que no son de Node. Las barreras del host y del tiempo de vida del proceso comparten el `kern.bootsessionuuid` estable; el cambio de texto del `kern.boottime` heredado nunca es evidencia de un reinicio. Un recibo heredado sucio se conserva y solo puede vincularse al UUID actual mediante una conciliación sellada explícita. Los recibos de apagado limpios heredados siguen siendo válidos para el inicio ordinario; el ensamblaje de registros conserva los escritores heredados activos incomparables. Los nacimientos de procesos se recopilan en UTC a través de un contrato de identidad compartido para la recuperación de registros, la evidencia nativa del propietario y la coordinación de despliegues. Una identidad de hora local heredada permanece ambigua mientras su PID esté activo; cambiar la zona horaria del observador no puede demostrar la muerte del proceso ni liberar una barrera de actualización. Los nuevos planes de recuperación de macOS utilizan el protocolo 2, por lo que las herramientas de recuperación anteriores los rechazan en lugar de malinterpretar la identidad UTC. Utilice la herramienta de recuperación y el propietario actuales para dicho plan; un propietario heredado requiere un procedimiento de recuperación compatible revisado por separado. Los diarios de despliegue conservan un campo de nacimiento heredado nulo junto con el tiempo de vida canónico para que los backends más antiguos retengan de forma conservadora a un escritor activo durante la reversión. A diferencia de los cgroups de Linux, los grupos de procesos no pueden revelar un proceso no registrado que se desvinculó y cambió de padre antes de la observación. Proporcione la cohorte registrada completa y audite de forma independiente el drenaje; las observaciones nativas incompletas rechazan la recuperación. La recuperación nunca envía señales a los procesos ni adopta sus identificadores. Consulte el [procedimiento de recuperación de la CLI](./cli.md#recover-after-an-execution-owner-crash).

## Cambio del enrutamiento de registros del propietario {#changing-owner-log-routing}

Una unidad de launchd generada por el Omnitron actual conserva stdout estructurado junto con stderr; systemd utiliza el diario nativo. Consulte los [diarios del propietario y del supervisor](./observability.md#owner-and-supervisor-journals) para conocer las rutas y los límites de retención. Las unidades de launchd generadas anteriormente aún pueden contener `StandardOutPath=/dev/null`.

Para una corrección únicamente de registro, conserve exactamente el mismo entorno de ejecución del propietario, el ejecutable de Node, los argumentos, el entorno y la política de reinicio. Haga una copia de seguridad de la unidad instalada y cambie solo su destino de stdout. Prepare la reversión antes de descargar la tarea: cambiar un plist en disco por sí solo no repara la salida estándar del propietario en ejecución. Detenga el backend y el propietario de forma ordenada, verifique el recibo limpio de apagado del propietario, vuelva a cargar la tarea corregida y luego restaure el backend y el inventario exacto de aplicaciones. Confirme que los nuevos registros JSON y stderr lleguen al destino. Si el inicio o el estado de las aplicaciones fallan, detenga las tareas candidatas de forma ordenada y vuelva a cargar la unidad guardada con el mismo entorno de ejecución fijado. Conserve las bases de datos y los datos de experimentos; no restaure una instantánea de base de datos obsoleta sobre nuevas escrituras. Un apagado incierto del propietario requiere conciliación, no un segundo propietario automático.

## Clientes RPC de larga duración {#long-lived-rpc-clients}

El backend también se reconecta al propietario de ejecución residente tras la ruptura de un socket privado. Cada conexión vuelve a comprobar la propiedad y los permisos del socket y, a continuación, verifica la identidad del propietario antes de enviar cursores de eventos retenidos, confirmaciones o mutaciones. Nunca se adopta automáticamente a un propietario distinto. El sondeo de observación utiliza su propio transporte con un plazo de solicitud de cuatro segundos; una solicitud de supervisión lenta no puede acumular sondeos abandonados ni interrumpir una operación de aplicación de larga duración. Un fallo de confirmación genera un diagnóstico independiente del de un fallo de observación. Ambos se resuelven una vez que la operación correspondiente se completa con éxito.

Las solicitudes de observación concurrentes comparten la misma operación pendiente. Activar la reproducción espera a que esa operación concluya, incluidas la persistencia y la confirmación, en lugar de retornar de forma anticipada porque ya haya un sondeo periódico en curso. Una escritura o confirmación fallida igualmente deja registros en el diario del propietario y genera el diagnóstico de entrega; la simple finalización de una observación no constituye prueba de entrega duradera.

Los clientes devueltos por `createDaemonClient()` y el cliente TCP de flota se reconectan en la siguiente llamada tras una desconexión del backend. Los manejadores de servicio obtenidos con `client.service(name)` siguen siendo utilizables: cada llamada resuelve el servicio contra la conexión actual. Netron sigue encargándose del descubrimiento, la serialización, las propiedades remotas y el transporte de flujos.

Las llamadas repetidas o concurrentes a `Netron.connect(address)` comparten un único par persistente en esa instancia. Un reemplazo explícito cancela una reconexión programada obsoleta. Los principales independientes o las conexiones con propiedad independiente requieren instancias de Netron separadas con IDs únicos.

Los apretones de manos del transporte binario tienen un tiempo de vida acotado. Una desconexión rechaza de inmediato una conexión inacabada; detener Netron cancela los apretones de manos pendientes y los temporizadores de reconexión. Una desconexión tardía de una conexión anterior no puede eliminar un par de reemplazo con la misma identidad.

Una invocación ya enviada cuando la conexión falla se rechaza de inmediato con `TransportLostError`, incluyendo su `pendingPacketId`. Se trata de un resultado desconocido, no de un tiempo de espera agotado de la solicitud. **Nunca se vuelve a reproducir automáticamente:** la ausencia de respuesta no demuestra que una mutación no se haya confirmado. Inspecciona el ID de operación o el estado actual antes de decidir si volver a enviarla. Los flujos en vivo y las referencias que pertenecían a la conexión anterior deben ser reabiertos por su consumidor.

Durante un traspaso ordenado, las nuevas solicitudes y tareas reciben un rechazo explícito `SHUTTING_DOWN` mientras el trabajo admitido se vacía. Una desconexión forzada aún puede dejar una respuesta no disponible. La entrega de registros y métricas persistidos sigue un protocolo independiente: los diarios/bandejas de salida conservan los IDs originales hasta confirmar la escritura en la base de datos, por lo que las confirmaciones perdidas pueden reproducirse de forma segura. Consulta [captura, persistencia y reproducción](./observability.md#capture-persistence-and-replay). Las llamadas RPC genéricas, los flujos en vivo y los manejadores de eventos arbitrarios no adquieren entrega duradera por una reconexión de transporte.

Actualiza los consumidores de larga duración a este cliente antes de depender del reemplazo del backend. Actualizar el backend no puede reemplazar el código de cliente que ya está cargado en otro proceso; los consumidores antiguos que conservan un proxy de servicio sin procesar necesitan un reinicio controlado independiente con la dependencia actualizada. Fija esa dependencia independientemente del backend, especialmente en aplicaciones con comprobaciones de integridad en tiempo de ejecución registradas.

## Sondeos de socket de corta duración {#short-lived-socket-probes}

Titan PM comprueba los archivos de socket Unix antiguos antes de considerar su eliminación. Una conexión activa permanece abierta hasta el primer saludo del servidor, EOF o un plazo acotado de 250 ms; solo un `ECONNREFUSED` explícito en una ruta antigua sin propietario permite su eliminación. Esto evita cerrar inmediatamente antes de que una aplicación retenida envíe su saludo durante el arranque del backend.

Netron también cancela un saludo no enviado cuando la conexión se cierra y observa el resultado de la escritura. Un cierre esperado previo al apretón de manos es un evento de depuración; un fallo de escritura en una conexión abierta es un error con `connectionId`, transporte y `phase: handshake`. No suprimas todos los errores de escritura de transporte: una llamada RPC de aplicación fallida requiere su propia evaluación de entrega.

## Operación interrumpida {#interrupted-operation}

Comprueba el error del comando original y el directorio privado de ejecución antes de actuar. Nunca imprimas ni publiques el contenido de los puntos de control: incluyen configuración resuelta y variables de entorno.

| Estado | Acción |
| --- | --- |
| Se necesita el estado de solo lectura mientras el RPC público está caído | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa la fase, `previousAdoptionChecked` y `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) sin mutar el estado |
| Preparado, el backend original no se ha retirado | `omnitron backend abort /absolute/private/handoff-ID.json` lo reanuda |
| Backend retirado o candidato fallido; no hay ningún backend vivo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura el artefacto anterior con una nueva época |
| El sucesor está listo, pero la publicación de la selección se interrumpió | `backend recover` valida su artefacto, propietario, época e inventario y, luego, confirma ese proceso existente |
| Retención `prepared` de usuario gestionado en macOS después de que el origen restaurado publicara `ready` y finalizara | `omnitron --json backend recover --certified-source --check`, y luego `--review <sha256>` para archivar la retención sin confirmar y autorizar la continuación de la misma versión |
| El marcador del backend pertenece a un proceso vivo no relacionado o al backend activo original | La recuperación rechaza la toma de control; inspecciónalo o aborta una preparación que no se haya retirado |
| El propietario murió, el inventario cambió o el punto de control está obsoleto | Se rechaza la recuperación automática; concilia el estado real de la aplicación antes de planificar el mantenimiento |
| La confirmación en el diario es incierta | La recuperación lee la concesión duradera antes de preparar otra época |

Los puntos de control de recuperación describen un reemplazo concreto, no una copia de seguridad continuamente actualizada del estado del proyecto. No deben reproducirse después de cambios de configuración o de aplicación no relacionados.

En instalaciones gestionadas de usuario en macOS donde el backend anterior finalizó mientras el propietario permanecía en `prepared`, la recuperación de origen preparado requiere un guardián de reemplazo que anuncie `preparedSourceRecoveryProtocol: 1`. El reemplazo del guardián verifica tanto el PID finalizado como la supervisión launchd descargada entre `bootout` y `bootstrap`, y registra `started` antes de `bootstrap` para que reanudar un paso interrumpido nunca emita llamadas duplicadas a `bootout` o `bootstrap`. Bajo una retención duradera, el guardián cancela únicamente el ticket original exacto no confirmado y solicita un único ticket de reemplazo con su `controllerId` persistido en lugar de reintentar una confirmación perdida.

Al verificar la infraestructura recuperada en un traspaso `preparedSource`, una sonda de salud de Docker congelada por tiempo agotado (`exitCode: -1`) solo puede ser reemplazada por una sonda posterior aprobada (`exitCode: 0`) cuando coincidan exactamente el ID de contenedor, `startedAt`, el estado en ejecución/saludable y marcas de tiempo estrictamente crecientes. `omnitron backend installation --recovery` separa las comprobaciones de entorno de las comprobaciones de escritura e informa las categorías exactas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuación con `--certified-source`, la rotación del grupo de trabajadores solo se permite cuando coinciden la pertenencia de aplicaciones, las generaciones, las observaciones y los recuentos de trabajadores, y la adopción nativa de infraestructura se vuelve a verificar.

## Diagnósticos y acceso {#diagnostics-and-access}

`omnitron status --json` incluye `execution`; `omnitron backend status --json` informa el PID/identidad del propietario, la época del controlador, la fase, la antigüedad de la observación y los bloqueadores. La ausencia de conexión con el propietario hace que el estado de la aplicación sea desconocido. El backend no infiere que las aplicaciones se hayan detenido a partir de un fallo del canal de control. `execution.connection` informa `connected`, `unavailable` o `owner-changed`, la marca de tiempo de la última observación exitosa y un error concreto. Una observación con más de cinco segundos de antigüedad no está disponible incluso antes de que retorne una solicitud fallida. `omnitron backend status` utiliza el endpoint independiente de estado de control si no se puede leer el inventario de aplicaciones. Configuración de Console → General muestra la misma información de conexión y el PID del guardián de supervisión independiente; su barra de estado etiqueta los recuentos de aplicaciones retenidas como obsoletos y comprueba la accesibilidad del backend de forma independiente.

Cuando tanto el propietario como el backend contienen `df0cf685`, los sondeos de estado rutinarios y las comprobaciones de traspaso intercambian identidades de proceso, estado de salud y cursores de eventos. Una solicitud de la salida reciente de una aplicación lee su cola bajo demanda. Durante una actualización continua, un par más antiguo continúa utilizando el inventario completo. El comando habitual `omnitron logs` sigue leyendo los registros capturados, incluido el historial retenido.

El búfer acotado de observación en vivo del propietario retiene 10 000 eventos. No es el archivo de registros duradero. Los pares propietario/backend actualizados capturan registros completos de la aplicación en un diario privado de SQLite y, luego, confirman los IDs exactos y el contenido solo después de la confirmación en la base de datos y la proyección en archivo. `capture: legacy-owner` identifica la ruta volátil anterior, cuyos mensajes de registro en vivo pueden truncarse a 4096 caracteres; una actualización solo del backend no puede repararlo. Las observaciones en vivo sin confirmar pueden volver a reproducirse tras un reemplazo, y el desbordamiento del búfer sigue siendo un diagnóstico visible. Utiliza [estado de ingesta](./observability.md#interpreting-diagnostics) y los recibos de replicación para evaluar la entrega duradera independientemente del búfer en vivo.

Los roles humanos de visor, operador y administrador, además de la identidad explícita de observador de malla, pueden leer el estado del backend. La activación de artefactos requiere el socket Unix de administrador local. Los administradores HTTP no pueden obtener esa dirección de control privada. Netron aplica la política de métodos para la identidad del invocador. La CLI local utiliza la identidad de administrador autorizada por el sistema operativo en el socket Unix. Console utiliza la cuenta con sesión iniciada sobre HTTP y WebSocket. Las rutas de artefactos ejecutables solo se aceptan a través de la interfaz administrativa local.

La topología local de aplicaciones permanece en el propietario. Los transportes públicos del backend se reconectan a través de una actualización. Los consumidores externos directos de servicios de aplicación expuestos en el antiguo transporte Netron del demonio no se reenvían automáticamente al propietario; valida esas integraciones antes de habilitar la ejecución residente.

`OMNITRON_HOME=/absolute/instance` selecciona un directorio de estado del demonio aislado para pruebas o una instancia configurada por separado. Los contenedores de Console tienen un nombre específico de instancia y una etiqueta de propiedad; la instancia predeterminada conserva `omnitron-nginx`. Un contenedor heredado debe demostrar la propiedad mediante su montaje de configuración antes de poder ser reemplazado o detenido. El apagado de una instancia sin Console habilitado nunca elimina un contenedor de Console. Las rutas de aplicación y la infraestructura del stack no se reasignan; siguen siendo necesarios escuchas distintos y configuración de infraestructura separada. No cambies el `HOME` del shell para aislar un demonio.

## Actualizar una flota de backends gestionados {#upgrade-a-fleet-of-managed-backends}

Un controlador independiente puede distribuir y activar un backend de Omnitron en hasta 128 servidores Linux remotos registrados con supervisión systemd independiente. Todos los destinos deben tener una clave de host SSH fijada, un propietario de ejecución en buen estado y un guardián que anuncie `kernelHandoff@1`. El controlador actualiza los servidores en el orden solicitado y verifica cada traspaso antes de contactar con el siguiente servidor para la activación. Los procesos de la aplicación permanecen con su propietario existente.

La planificación de la flota ejecuta el comando ordinario `backend upgrade --check` del candidato en cada nodo. Por lo tanto, la CLI, Console y una actualización local utilizan los mismos contratos de propietario, alcance de base de datos atestiguado y reglas de compatibilidad de migraciones. Un trabajador independiente comprueba su registro SQLite; un controlador o un trabajador inscrito también comprueba el registro PostgreSQL. Los metadatos de suma de verificación compatibles requieren un guardián que pueda verificarlos. Los cambios reales de esquema siguen requiriendo la transición de base de datos por separado; la flota no aplica migraciones ni omite un rechazo del guardián. El supervisor vuelve a validar las identidades del candidato y en ejecución al aplicar el plan revisado.

Para un guardián anterior, califique su transición en Linux nativo antes de la ventana de mantenimiento. Ejecute el entorno de pruebas del repositorio en un host nativo aislado o utilice el flujo de trabajo **Qualify a managed backend handoff** con los commits completos en servicio y candidato y la versión exacta de Node de destino. La publicación en GitHub y npm no es necesaria para la calificación desde fuentes locales verificadas. El resultado debe identificar los artefactos exactos y los roles de tiempo de ejecución que se están probando; una prueba solo en contenedor no califica la supervisión nativa de servicios. La prueba inicia una aplicación, reemplaza el guardián, verifica la identidad del propietario y ejercita una actualización y reversión de backend mientras comprueba las solicitudes y los registros de la aplicación.
El escenario nativo completo actualiza primero el guardián y luego verifica el reemplazo y la reversión del backend bajo ese guardián, la recuperación ante fallos y la reversión del guardián con un coordinador interrumpido. El escenario separado `--backend-only` conserva deliberadamente el guardián original y califica únicamente esa operación más acotada.

El mismo entorno nativo también califica un reemplazo del propietario de ejecución con `--owner-roundtrip`. Verifica que la huella revisada contenga exactamente su aplicación privada de contador y ningún contenedor en propiedad, y luego utiliza la detención ordinaria de pila vinculada al resumen. La misma operación funciona con el backend anterior conservado y el candidato; este entorno no califica la extensión separada de retención de infraestructura. Confirma el apagado limpio del propietario anterior, selecciona el candidato a través de la CLI pública y reinicia servicios únicos del sistema operativo de prueba. La pila debe permanecer detenida hasta un inicio explícito. El entorno repite la secuencia para la reversión, compara exactamente el diario de migraciones existente y comprueba que todos los procesos de prueba registrados hayan finalizado. El diario del productor se compara con las filas de registro durables de SQLite en ambos cambios de propietario: las marcas de tiempo y el texto multilínea deben coincidir, sin pérdidas ni duplicados. Cada servicio privado de propietario/guardián en Linux está limitado a 2 GiB de memoria, una CPU y 128 tareas, incluidos sus descendientes. Este escenario requiere una pausa de la aplicación en una instalación real; un traspaso de backend exitoso no califica el reemplazo del propietario.

El propietario de ejecución, el guardián y el backend en servicio pueden usar tres entornos de ejecución diferentes. Observe cada rol de forma independiente y califique la combinación exacta con `--initial-guardian` y `--initial-backend`; ambos toman por defecto el artefacto del propietario cuando se omiten. La reversión restaura cada rol original. Por ejemplo, desde la raíz del repositorio:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para probar una pila de desarrollo y una versión de aplicación fijada mediante el mismo reemplazo de propietario, añada `--application-sdk <installed-package>` y `--application-sdk-commit <full-sha>` al comando. Tome el SHA de la versión revisada de la aplicación. Antes de crear los servicios, el entorno de pruebas verifica el nombre del paquete instalado, la marca de compilación limpia y el commit. El resultado registra el commit del marco de la aplicación junto con el commit y el hash del artefacto del propietario de ejecución. Esto permite usar un SDK de aplicación publicado de forma independiente del controlador.

Utilice artefactos desechables sellados compilados para el host y su versión exacta de Node. El entorno de pruebas utiliza datos privados de la aplicación y trabajos únicos de launchd/systemd. Linux requiere permisos para crear sus servicios del sistema aislados. La calificación nativa de GitHub incluye el reemplazo y la reversión del propietario con las versiones anterior y candidata seleccionadas; un propietario en servicio con versionado independiente aún necesita que se compruebe su combinación exacta de roles antes de la activación.

Para un proyecto que necesite un controlador MASTER, utilice el mismo entorno de pruebas con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Este es un modo distinto de `--owner-roundtrip` y `--backend-only`. El archivo JSON debe ser propiedad del usuario, un archivo regular, tener permisos 0600 y contener valores explícitos de `port` y `httpPort`. Prepare una base de datos PostgreSQL de bucle invertido independiente y pase su URL como `OMNITRON_DATABASE_URL`. El escenario exporta `managedMasterScenario(context)`, utiliza `context.createClient()` para los servicios públicos, registra sus PID hijos con `context.track(...)` y devuelve `{ success: true }` únicamente después de que pasen sus aserciones. El entorno común gestiona el ciclo de vida nativo del propietario/guardián y la limpieza; el escenario no debe iniciar otro demonio anónimo ni duplicar migraciones. Los entornos de bases de datos/almacenes externos siguen siendo responsabilidad del invocador. Un `DOCKER_HOST` Unix explícito se reenvía al entorno de ejecución nativo tras limpiar los selectores de contexto/TLS de Docker en conflicto.

Los archivos de unidad del sistema operativo del entorno de pruebas se crean de forma exclusiva y se rastrean por identidad, contenido y permisos. Un plan de guardián verificado autoriza únicamente su reemplazo exacto; la limpieza rechaza un archivo sustituido. Esto protege los servicios no relacionados incluso cuando se interrumpe la configuración o la transición. Estas son herramientas de calificación aisladas, no una ruta alternativa de activación en producción.

Una sonda de disponibilidad fallida registra su fase de transición, los resultados y duraciones separados de HTTP y RPC del propietario, las identidades de proceso devueltas y el retardo del bucle de eventos del observador. Inspeccione `availability-probe-failed` en la salida de ejecución y `probe-failures.jsonl` en el directorio retenido del entorno de pruebas. La aplicación también informa de escrituras lentas de la evidencia de registro esperada del entorno. `availability-final` y el archivo retenido `availability-summary.json` conservan los recuentos de sondas incluso cuando falla una fase posterior. El coordinador interrumpido guarda su stdout, stderr y error terminal en `coordinator-result.json`; su presupuesto de punto de control de 180 segundos incluye la verificación completa de artefactos. Un fallo de un proceso hijo se notifica de inmediato en lugar de reintentarse como disponibilidad. Los plazos límite de las sondas HTTP y RPC permanecen sin cambios. Un fallo de disponibilidad sigue rechazando la calificación incluso cuando las transiciones del ciclo de vida tienen éxito; la retención completa de registros es una comprobación independiente.
Utilice el [procedimiento de transición del guardián](#updating-the-guardian) para la instalación única. El traspaso de flota solo comienza después de que el guardián admita el protocolo. El primer entorno de ejecución de gestión debe instalarse a través de una ruta nativa calificada por separado, en lugar de pedir a un guardián anterior que realice un traspaso de flota no compatible.

### Publicar el lote en el controlador {#publish-the-batch-to-the-controller}

Compile y califique el mismo commit limpio de Git para cada arquitectura de Linux distinta y cada versión exacta de Node en la flota. Importe los directorios sellados bajo la cuenta de demonio del controlador. Un pipeline de lanzamiento puede realizar este paso una vez por variante. Varios servidores pueden reutilizar una misma compilación.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

El catálogo privado registra el commit de origen, la plataforma de destino y la versión de Node, el SHA-256 del runtime, el SHA-256 del archivo comprimido y el recuento de bytes. Una importación repetida de la misma compilación es segura. Un runtime diferente para el mismo commit y destino requiere resolver la discrepancia de compilación. El publicador puede admitir arquitecturas externas sin ejecutar el binario de Node contenido. Solo el publicador local puede proporcionar rutas del sistema de archivos.

El nodo receptor valida las entradas del archivo comprimido antes de la extracción y restaura los permisos de cada archivo regular validado antes de verificar el hash del runtime sellado. Los bits de ejecución permanecen idénticos incluso cuando el servicio utiliza `umask 077`; el receptor no modifica la máscara de todo el proceso. Se rechazan los bits de modo especial, las entradas con permiso de escritura para grupo u otros, los enlaces fuera de la estructura validada del archivo comprimido y los cambios de propiedad. La distribución no cambia el runtime seleccionado ni inicia un backend.

### Distribuir, revisar y activar {#distribute-review-and-activate}

Para un despliegue canary seguido de producción, sustituya el commit real de 40 caracteres y los nombres de nodo registrados. Sin argumentos de nodo, el controlador selecciona todos los nodos remotos registrados por orden de nombre. El controlador local tiene su propio procedimiento de traspaso.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para un lote calificado en una ventana programada, la distribución, la calificación y la activación se pueden solicitar desde un solo comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, el controlador empareja cada runtime en servicio con una variante exacta del catálogo, la transfiere a través de la conexión SSH inscrita y solicita a la instalación receptora que la verifique y la almacene. La preparación en etapa de staging conserva la selección activa. Omita `--stage` para inspeccionar compilaciones ya instaladas mediante `omnitron backend install <runtime>`. Un solo destino bloqueado impide la activación de todo el plan. Un plan exitoso registra el artefacto exacto de reversión, el candidato, la revisión de selección actual (`preflightSelectionRevision`, impresa por `fleet rollout status` y mostrada en Console en **Detalles del propietario y de la reversión**), el PID del backend, el propietario y el inventario de aplicaciones.
También vincula el resumen de configuración efectivo y los ID y revisiones exactos de las operaciones de respaldo. La CLI y Console muestran esos permisos de cancelación antes de aplicar; los archivos de respaldo completados se conservan. Si una transición del sistema Linux con esquema 5 no intentada se completó de forma independiente mediante una instalación directa, reconcíliela con `fleet rollout system-transition observe-external <inboxId> --review <sha256>` y retire una entrada obsoleta del diario `pending: 'prepare'` con `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

En Console, abra **Nodos → Actualizaciones de backend administradas → Planificar actualización**. Elija un commit del catálogo y seleccione los servidores en orden canary, o elija explícitamente **Todos los nodos remotos registrados**. Una selección vacía no autoriza a toda la flota. Habilite **Preparar desde el catálogo del controlador** si se requiere distribución. Revise los resultados por servidor y elija **Aplicar plan revisado**. El parámetro `?rollout=<plan-id>` de la URL de Nodos y `fleet rollout status <plan-id>` hacen referencia a la misma operación persistida. La CLI y Console muestran el estado general del lote y el resultado de cada destino. Si la preparación está bloqueada, inspeccione el destino afectado en Console o su campo `data.targets[].reason` en `omnitron --json fleet rollout status <plan-id>`. El motivo describe la comprobación que falló. Por ejemplo, si el guardián informa de una operación en curso, inspeccione esa operación antes de preparar un plan nuevo. El recibo original permanece disponible bajo su ID.

El panel avanzado de paquetes fuente del espacio de trabajo informa sobre una operación heredada independiente.
Después de cada traspaso exitoso, el controlador comprueba la disponibilidad de la aplicación y la identidad del propietario y continúa con el siguiente servidor. Si su procedimiento de aceptación también requiere que avance una marca de agua de replicación, que una transacción pública tenga éxito o que un operador inspeccione el resultado, utilice un plan para el despliegue canary. Complete esa comprobación antes de enviar un segundo plan para los servidores restantes. Las sesiones administrativas pueden preparar, iniciar y reconciliar un despliegue. El acceso de lectura permite a operadores y observadores seguir el progreso. Cada operación de servidor vuelve a comprobar la autoridad del administrador iniciador.

Una rotación de pool saludable puede cambiar un PID o un resumen de inventario después de la calificación. Si el envío no ha comenzado, cree un nuevo plan y revise sus nuevas identidades. Conserve el recibo original para auditoría. Un rechazo por estado obsoleto no es evidencia de que haya ocurrido una activación ni de que se haya ejecutado una reversión. Después del envío, inspeccione el ID original. Haga seguimiento de una operación que aún esté en ejecución y reconcilie un resultado incierto antes de crear otro plan.

La recuperación automática sigue la concesión comprobada del controlador del sucesor y conserva la configuración revisada. Su lista de cancelación está vacía: la reversión no puede cancelar respaldos iniciados después de la revisión original. Un nuevo intento activo debe finalizar antes de que la reversión pueda drenarse. Los planes históricos sin admisión de respaldo revisada siguen siendo legibles, pero no pueden activarse; prepare un nuevo plan para el protocolo actual.

### Revertir un nodo aceptado {#reverse-an-accepted-node}

Revierta un destino saludable aceptado con éxito mediante un nuevo ID de plan. Indique exactamente un nodo y utilice su commit de origen completo anterior. Su runtime retenido ya está instalado, por lo que debe omitir `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspeccione el JSON antes de aplicar. Confirme exactamente un destino listo y la identidad del propietario y el PID sin cambios. Su `previous` debe coincidir con el runtime aceptado. Su `candidate` debe coincidir con el SHA-256 completo guardado para ese nodo en el recibo de avance. El JSON expone los hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Si la disponibilidad se ha degradado, detenga las actualizaciones adicionales e inspeccione la selección, el propietario y el inventario. Reconcilie primero un recibo incierto. La reconciliación observa el resultado sin revertirlo. Un plan de reversión rechazado requiere un procedimiento de recuperación cercado revisado por separado.

### Seguir un lote o recuperar un traspaso interrumpido {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La planificación devuelve un ID mientras continúa la calificación. Con `--apply`, la CLI espera la calificación antes de enviar la identidad revisada. Utilice `--json` para automatización y `--request-id <uuid>` cuando un invocador necesite una planificación idempotente. El mismo ID vincula el commit solicitado, la selección de nodos y la opción de staging. Cerrar un cliente después del envío deja el trabajo aceptado en el controlador.

En caso de fallo de activación, el controlador deja de enviar a nodos posteriores y registra el resultado observado. Antes del envío, un rechazo deja en su lugar al proceso vigente. Un destino `failed` puede describir un runtime original, un PID y una revisión de selección sin cambios. Un destino `rolled-back` requiere evidencia de activación seguida del retorno al runtime anterior fijado. El simple hecho de ver el artefacto anterior no demuestra una reversión.

Un candidato confirmado con disponibilidad fallida puede devolverse cuando el guardián aún verifica la propiedad. Los nodos previamente exitosos conservan sus versiones aceptadas. Por lo tanto, un lote puede estar en estado `failed` mientras que un destino anterior figura como `succeeded` y los destinos posteriores nunca se enviaron. La CLI y Console conservan estos resultados por destino, incluido el resultado autoritativo de reconciliación mientras una lectura de seguimiento no esté disponible.

Un recibo `uncertain` posterior al envío bloquea un nuevo despliegue hasta que la reconciliación compruebe la evidencia en vivo. La reconciliación observa el nodo sin volver a reproducir el traspaso ni reparar una aplicación en mal estado. Si no se puede demostrar la identidad, la operación permanece incierta. Después de revisar un resultado terminal, cree un nuevo plan para los nodos restantes.

Los clústeres multicontrolador elegidos requieren cercado en el lado receptor entre líderes; este flujo de trabajo rechaza el envío en esa configuración. Actualizar el propietario de ejecución, cambiar las versiones de Node o aplicar cambios de esquema requiere cada uno una transición calificada por separado. El contenedor local de Console sigue el procedimiento de publicación de su controlador.

### Preservación del archivo de unidad de servicio {#service-unit-file-preservation}

La recuperación de systemd conserva el propietario y los bits de permisos del archivo de servicio revisado, incluso bajo una máscara umask restrictiva del proceso. Escribe un archivo regular temporal exclusivo, vacía los búferes en disco, vuelve a comprobar la identidad y el contenido originales, y luego reemplaza atómicamente el archivo y vacía los búferes de su directorio. Un enlace simbólico en cualquiera de las rutas o un cambio concurrente rechaza el reemplazo en lugar de seguir el enlace.
