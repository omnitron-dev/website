---
id: "es/omnitron/backend-handoff"
slug: "/es/docs/omnitron/backend-handoff"
title: "Reemplazo del backend"
description: "Reemplace un plano de control mientras un propietario residente conserva los procesos de aplicación."
locale: "es"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Reemplazo del backend {#backend-replacement}

La ejecución residente separa el backend del proceso que posee las aplicaciones. `omnitron backend upgrade` reemplaza el backend mientras el propietario residente conserva los PID de aplicación, los pools, las rutas de topología local, los observadores y la captura de registros en disco. Las solicitudes de la CLI y de Console se pausan durante el reemplazo y se reconectan después; esto no constituye una disponibilidad ininterrumpida del plano de control.

La ejecución residente es opcional (opt-in) en POSIX. Admite la operación no gestionada y servicios de sistema operativo independientes para el propietario de ejecución y el guardián del backend. Se rechaza una disposición heredada de un solo servicio: desvincular un proceso hijo no establece una propiedad de servicio independiente. Reemplazar el propietario o su entorno de ejecución Node sigue requiriendo una ventana de mantenimiento de aplicaciones.

Para obtener una introducción visual al propietario, al guardián, a la topología de nodos y a la terminología de Console, comience con [la guía de arquitectura](./architecture.md).

## Elegir el mecanismo de actualización {#choose-the-update-mechanism}

| Propósito | Punto de entrada | Límite |
| --- | --- | --- |
| Actualizar la supervisión local, Console y los stacks registrados | `runtime update prepare` / `apply` | Revisa el plan local completo y puede reiniciar sus aplicaciones listadas; consulte [actualizaciones locales del runtime](./cli.md#local-runtime-updates). |
| Reemplazar el backend residente local | `backend upgrade <sealed-dist>` a través de su supervisor local | Conserva el propietario y los procesos de aplicación. La flota no puede actualizar su controlador iniciador. |
| Reemplazar backends gestionados remotos | `fleet rollout` o Console **Nodos → Actualizaciones de backend gestionadas** | Utiliza compilaciones selladas y un único recibo compartido y duradero entre la CLI y Console. |
| Inicializar un guardián independiente más antiguo | `backend guardian prepare` nativo y `apply` revisado | Una ventana separada y calificada antes de usar `kernelHandoff@1`. Conserva el backend y el propietario seleccionados. |
| Reemplazar el paquete del espacio de trabajo de un host acoplado | `fleet upgrade` o Console **Avanzado · actualizaciones del paquete fuente del espacio de trabajo** | Utiliza el contrato heredado de host/aplicación y puede reiniciar aplicaciones. Los hosts supervisados de forma independiente requieren la ruta de backend gestionado. |

La primera transición de un daemon acoplado a un propietario independiente sigue requiriendo una ventana de mantenimiento de aplicaciones. Ni un plan de flota ni una actualización del guardián transfieren la propiedad de las aplicaciones a un nuevo proceso propietario.

Para una actualización local del runtime, la salud de cada aplicación registrada por `prepare` sigue siendo el piso de aceptación durante `apply` y la aceptación final. Volver a comprobar una salud peor rechaza la actualización antes de la admisión o de cambios en los procesos y deja intacto el plan revisado. Una mejor salud por sí sola no cambia el resumen de revisión. Siguen aplicándose las comprobaciones de generación, configuración, rol de runtime e infraestructura; una rotación de workers aún puede invalidar la generación o el inventario revisados.

La aceptación final abarca todos los roles, la disponibilidad de las aplicaciones, los observadores de origen, los lanzamientos retenidos, Console y la infraestructura nativa bajo un único plazo de observación. La disponibilidad transitoria de inicio difiere de una propiedad en conflicto y de un resultado desconocido. Una observación agotada por tiempo o perdida conserva el recibo sin confirmar; utilice `runtime update reconcile <digest>` para aceptar un candidato en servicio completamente observado sin otro reinicio. Consulte [actualizaciones locales del runtime](./cli.md#local-runtime-updates) para conocer la decisión de recuperación y los comandos.

La instalación del servicio nativo retorna antes de que el RPC del backend esté listo. Durante la observación de inicio revisada, `status` en JSON informa `DAEMON_UNAVAILABLE` y una ausencia estructurada (`stopped`, `stale`, `silent` o `unknown`). Los tres primeros permanecen pendientes dentro del plazo compartido; los fallos de transporte desconocidos y las identidades en conflicto detienen la aceptación. Un RPC ausente nunca se trata como éxito ni como permiso para iniciar otro propietario.

En la rama `main` actual, el inicio en frío posee la creación de Console a través del mismo servicio de ciclo de vida que los comandos explícitos de la CLI. El plan revisado selecciona el Console objetivo para una actualización y el Console anterior exacto para la restauración, incluso cuando el backend temporal de recuperación tiene otra versión. Un Console previamente deshabilitado permanece deshabilitado. La actualización del runtime observa este resultado en lugar de lanzar un `webapp start` en competencia. Los traspasos en caliente del backend conservan el Console en servicio. Cuando la recuperación necesita recursos de Console de una versión diferente, el iniciador en frío debe anunciar `coldConsoleProtocol: 1`. La recuperación verifica esa capacidad y el artefacto de Console retenido antes de detener al candidato; un iniciador más antiguo no compatible deja el recibo y los procesos disponibles para inspección.

La recuperación también debe funcionar cuando el backend nunca llegó a estar listo. `xec update local-stage` compila e instala una CLI de reparación sellada sin seleccionarla ni requerir un backend en servicio. Esta CLI puede recuperar un recibo exacto anterior sin activar su propio runtime. En macOS, una ruta de recuperación estrecha verifica de forma independiente un propietario candidato vacío, inactivo y no reclamado, su guardián, el artefacto seleccionado y la evidencia de procesos nativos. Registra ese propietario saliente antes de detener sus servicios y luego utiliza la restauración del plan original. Un backend vivo, una aplicación, un worker, una operación pendiente o una identidad de proceso desconocida rechazan esta ruta. El recibo nunca se edita manualmente, y las comprobaciones normales de recuperación de un backend en servicio siguen vigentes.

La admisión de copias de seguridad de la actualización local sigue el recibo nativo duradero a través del reemplazo y la restauración del backend. Los horarios programados se reanudan después de que se persiste un recibo terminal, sin una notificación de liberación separada. Las operaciones de copia de seguridad desconocidas conservan sus reclamos de recursos; una actualización del runtime finalizada no las resuelve.

Verifique que la herramienta de actualización en ejecución implemente este contrato e inspeccione los roles de runtime observados de forma independiente; preparar o instalar un artefacto por sí solo no lo activa.

## Compatibilidad del propietario {#owner-compatibility}

Un sobre RPC compatible no implica un comportamiento de ciclo de vida compatible. Un backend sellado declara los contratos de propietario que requiere; el propietario anuncia los contratos que implementa. El contrato actual `stackControl@1` incluye intención duradera de stack, barreras de admisión y terminación confirmada de procesos. La detención de stack y la admisión de lanzamiento cubren el mismo prefijo completo de stack, incluidas las aplicaciones retenidas con nombres anidados heredados. La observación y la recuperación no pueden reiniciar una aplicación de este tipo mientras su stack padre esté cercado.

El contrato opcional `executionScopes@1` reutiliza ese mecanismo duradero para `{ project, stack, application? }`. Las operaciones privadas de Netron `inspectExecution`, `stopExecution` y `enableExecution` vinculan la detención de una aplicación a su generación de lanzamiento y a la revisión del stack padre. Una barrera hija sobrevive al reinicio del propietario; habilitar el padre no puede borrarla. Reanudar el hijo requiere su revisión de intención observada. La recuperación de stacks instalados rechaza un hijo cercado por separado antes de lanzar cualquier proceso. Los propietarios más antiguos se rechazan antes de cualquier RPC o cambio de estado de recuperación.

Este contrato es una primitiva del propietario. La operación pública nombrada `stop` sigue controlando la ejecución actual sin confirmar esta barrera hija duradera; no debe usarse para prometer exclusión después de la recuperación de arranque. Tampoco existe un selector en Console ni en la CLI para cambiar una aplicación entre su árbol de trabajo y una versión. Activarlo requiere una transición de propietario, independientemente de una actualización del backend. Antes de degradar el propietario, concilie las barreras hijas explícitamente: un propietario heredado no las entiende.

El contrato opcional `stoppedStackReconciliation@1` permite que un inicio explícito de stack local concilie el grafo completo de aplicaciones de un stack detenido, ya sea que su origen sea una versión seleccionada o la configuración de desarrollo registrada. El propietario valida la revisión padre actual, cada generación retenida y la ausencia de identificadores de procesos vivos. Revoca los observadores de origen obsoletos y retira únicamente los registros ausentes del grafo seleccionado. Los registros, archivos de versiones, infraestructura y otros stacks permanecen intactos. La detención y la conciliación comparten un único límite de ejecución en curso; un inicio paralelo no puede reabrir el stack.

El controlador confirma su selección existente de versión en SQLite detrás de la barrera duradera de detención. Una escritura fallida, una respuesta perdida o un fallo del observador deja el stack cercado para inspección y reintento o reversión explícitos. El arranque/reanudación automático nunca retira registros retenidos. Este contrato es opcional para el traspaso de backend; los propietarios más antiguos siguen admitiendo la pertenencia sin cambios del stack y rechazan un cambio de grafo antes de que el controlador cambie la selección. Actualizar el propietario en sí sigue necesitando una ventana de mantenimiento de aplicaciones. Consulte [cambiar las aplicaciones de un stack local](./releases.md#changing-a-local-stacks-applications).

Ejecute la **CLI del candidato** con `backend upgrade <sealed-dist> --check` antes de planificar la activación. Valida la identidad y los contratos del propietario de la instancia seleccionada antes de delegar a un guardián o drenar el backend. La comprobación se ejecuta de nuevo antes de preparar un traspaso, y el candidato verifica de forma independiente su propietario antes de adquirir el control. Un propietario más antiguo sin declaración de capacidades no puede satisfacer un nuevo requisito. También se rechaza una discrepancia de versiones; no se asume que un número de versión mayor sea retrocompatible.

`backend status --json` expone `execution.ownerCapabilities`. Un campo ausente significa que el backend no informa estos contratos; un objeto vacío significa que su propietario no anunció ninguno. `handoffSupported: true` describe el mecanismo de transferencia, no la compatibilidad con cada backend futuro. Si falta un contrato requerido, mantenga en ejecución el backend actual y prepare una transición controlada del propietario con inventario de aplicaciones, presupuestos de disponibilidad y reversión. Nunca omita el rechazo reemplazando los archivos activos o cambiando una capacidad anunciada.

La verificación previa del candidato tiene un plazo de 30 segundos. Los fallos conservan un código estructurado `BACKEND_PREFLIGHT_*` con el hash del runtime, el PID hijo, el tiempo transcurrido, la última fase de carga informada, el estado de salida y el stderr acotado. El JSON de la CLI conserva los mismos detalles de error transportados sobre Netron. Un mensaje de progreso de carga es solo diagnóstico: la admisión sigue requiriendo una respuesta de protocolo exitosa. Un agotamiento de tiempo con fase `not-reported` significa que no se recibió ningún progreso válido; no establece una causa particular ni justifica activar el candidato.

Una actualización en caliente requiere `backendHandoffReviewProtocol: 1` en el backend en servicio y su guardián. `--check --json` devuelve una admisión de solo lectura que contiene la identidad del controlador, el resumen de configuración efectiva y los intentos exactos de copia de seguridad. Puede inspeccionar una copia de seguridad propia conocida mientras la recuperación está en `pending`; no publica un certificado de disponibilidad, no cancela trabajo ni autoriza el retiro. Los resultados desconocidos, las restauraciones y las operaciones ajenas siguen bloqueando la revisión.

Un `backend upgrade` independiente es una operación inmediata: obtiene una admisión nueva en esa invocación. Un `--check` separado es una inspección, no una aprobación guardada. Los planes de flota y `local-sync` conservan su admisión revisada entre llamadas.

La aplicación de la admisión utiliza las comprobaciones de revisión de comparación e intercambio (compare-and-set) del diario de operaciones de copia de seguridad. Un intento revisado completado se observa sin repetición. Un intento nuevo o una revisión activa modificada requiere un plan nuevo. Después del drenaje, el controlador congela su punto de control y compara el registro, las definiciones efectivas, las declaraciones de infraestructura resueltas y los ID nativos, el entorno de ejecución, la concesión del propietario y el inventario de aplicaciones con la revisión. El candidato comprueba la infraestructura nativa frente a ese punto de control congelado exacto antes del retiro. Una confirmación de preparación perdida no se reintenta: inspeccione el ticket original y el punto de control antes de continuar.

## Primera transición {#first-transition}

Ejecute `omnitron backend status --json` antes de planificar una actualización. `mode: coupled` significa que el backend es propietario directo de sus workers. Esos forks e hilos activos no pueden transferirse a otro proceso padre sin cambiar su ciclo de vida. **La primera transición requiere un reinicio controlado de la aplicación.** El comando de actualización rechaza un daemon heredado antes de drenar o detener nada.

Durante una ventana de mantenimiento aprobada, conserve la configuración actual, los registros de proyectos, el inventario en ejecución y la compilación anterior. Fusione lo siguiente en la configuración existente del daemon; no reemplace su configuración de autenticación ni de acceso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

El directorio debe pertenecer al usuario del daemon, tener permisos `0700` y ser lo suficientemente corto para las rutas de sockets Unix (el socket generado más largo debe caber en 100 bytes). Los puntos de control (checkpoints) y los sockets utilizan `0600`. La configuración debe ser serializable; los hooks ejecutables pertenecen a los módulos de arranque de la aplicación.

Parta de un artefacto de backend sellado y verifique la salud de la aplicación, la disponibilidad (readiness), los PID hijos, la pertenencia al pool y la integridad del runtime registrado. Los workers de arranque de la aplicación utilizan el adaptador de Omnitron y la instancia de Titan instalados en su aplicación, preservando la identidad de DI de forma independiente al árbol de dependencias del backend (las entradas de módulos de clase también reciben el constructor exacto `RootModule` cargado en `afterCreate(app, RootModule)`, y los propietarios de confianza adjuntan ejecutores de almacenamiento dedicados de un único reclamo mediante `@omnitron-dev/omnitron/storage-bootstrap`). Un adaptador incompatible o ausente se rechaza con un error explícito.

## Compilación y sellado {#build-and-seal}

Compile y pruebe en un checkout separado o en un directorio de staging. Nunca recompile dependencias debajo de una aplicación en ejecución. El árbol de código fuente debe estar limpio y el backend debe contener un `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

El congelador (freezer) copia el cierre de dependencias de runtime instalado y el ejecutable de Node actual en un nuevo árbol perteneciente a la cuenta de la instancia (copiando paquetes numerados con concurrencia de 4 vías mientras preserva el binario de Node 22 y rechaza fusionarse en un directorio raíz existente), reescribe los enlaces de paquetes dentro del artefacto y registra los hashes de los archivos en `RUNTIME.json`. No ejecuta scripts de instalación, actualizaciones de paquetes ni operaciones de red. Los argumentos opcionales `package=compiled-package-directory` seleccionan paquetes del workspace compilados explícitamente; sus versiones deben coincidir con el grafo instalado. Conserve el artefacto sellado actual para realizar rollback. Si el paquete incluye Console, su salida completa debe estar presente en `webapp/dist/index.html`; un directorio `webapp` parcial es rechazado. Los paquetes headless omiten ese directorio. Incluya el frontend antes de sellar en lugar de modificar un artefacto ya instalado.

Utilice el ejecutable de Node y la CLI del artefacto al iniciar esa versión:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalación permanente y arranque en frío {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto la versión candidata como la de rollback en el almacén permanente de la instancia antes de drenar el backend. Cada directorio se direcciona por su SHA-256 completo bajo `$OMNITRON_HOME/runtime/releases/`. La copia nunca mueve ni reescribe una versión en ejecución. El ejecutable de Node, el backend y el cierre de dependencias copiados se revalidan antes de su publicación y ejecución; cualquier directorio existente con contenido diferente es rechazado.

El selector de arranque se almacena de forma transaccional en `runtime/state.db`, utilizando el almacén de estado del daemon existente con durabilidad completa de SQLite. Registra la versión actual, la versión anterior, la revisión del selector y una versión de lanzador fijada por separado. Un arrendamiento (lease) exclusivo de instalación evita actualizadores o selectores concurrentes; el arrendamiento de un instalador caído puede recuperarse. El arranque en frío comparte ese arrendamiento hasta que el daemon se haya inicializado, cerrando la condición de carrera entre la selección de versión y el archivo PID.

Después de la primera actualización exitosa, utilice el punto de entrada estable:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para un `OMNITRON_HOME` diferente, el lanzador reside en el directorio `runtime/bin` de esa instancia y conserva la ruta de la instancia. Sigue la versión seleccionada y utiliza el propio Node de esa versión. Las rutas normales de arranque en segundo plano (detached) y en primer plano también respetan el selector. Un artefacto seleccionado ausente, modificado o incompatible constituye un error, nunca un repliegue implícito hacia un checkout de código fuente.

El arranque en primer plano libera el arrendamiento de instalación después de la inicialización mientras mantiene el proceso del daemon en ejecución. Un lanzador que reenvía la ejecución al runtime seleccionado espera a ese proceso y preserva su código de salida. La cualificación de la CLI nativa cubre el arranque en segundo plano, el arranque instalado en primer plano y el reenvío desde otro runtime, incluido el apagado por RPC y una invocación repetida contra un daemon que ya está en ejecución.

Para preparar una instalación mientras el backend y el propietario de ejecución están detenidos:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` únicamente copia y verifica. `select` rechaza un backend o propietario en ejecución, una activación inconclusa y una transición de migración incompatible. Utilice `upgrade` para una instalación residente en ejecución. Seleccionar una versión no reproduce un antiguo punto de control de traspaso (handoff): un arranque en frío normal lee el registro de proyectos y la configuración actuales. Un propietario vivo con aplicaciones existentes sigue requiriendo una recuperación validada en lugar de una reconciliación en el arranque.

La intención de activación es durable antes del retiro; el selector confirma (commit) únicamente después de las comprobaciones públicas de disponibilidad y de identidad de las aplicaciones. Si el coordinador muere o la publicación falla, la activación inconclusa bloquea el arranque en frío. `backend recover` puede verificar y confirmar un sucesor que ya esté listo sin lanzar un segundo controlador; de lo contrario, restaura el rollback verificado tras demostrar que el backend está ausente y que el inventario del propietario no ha cambiado. Los diagnósticos administrativos y la recuperación siguen siendo accesibles mediante el lanzador estable durante este estado. Tras una activación exitosa, la versión de gestión probada se convierte en el arranque de recuperación; una versión candidata fallida no puede reemplazarla. Un rollback heredado posterior conserva esa versión de gestión capacitada.

`execution/active-backend.json` sigue siendo un recibo de diagnóstico. La base de datos de instalación es el selector de arranque. No existe eliminación automática de versiones: conserve las versiones seleccionada, de rollback y del lanzador, así como todo artefacto que siga siendo utilizado por un propietario o aplicación. En particular, instalar un backend permanente no reubica a un propietario que ya está en ejecución desde su artefacto original.

## Reemplazar el backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto el artefacto candidato como el de reversión sin drenar solicitudes.
Siempre que haya infraestructura preservada presente (incluidas las generaciones de
gateway retenidas del checkout del proyecto), el reemplazo verifica **tanto** la
adopción del candidato como la de reversión antes de delegar en un guardián existente y
nuevamente contra el punto de control congelado antes del retiro, distinguiendo los
rechazos de contenedor frente a los de par mediante códigos de incidencia tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`,
`probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante la aceptación posterior
al inicio en una asignación en ejecución sin cambios y totalmente coincidente,
`probe-pending` (sonda nativa obsoleta o fallida en una generación aún saludable)
difiere la aceptación dentro del plazo de observación en lugar de fallar de inmediato.
`omnitron backend select <sha256> --check` admite además
`--check-return <selected-sha256>` (incompatible con `--schema-plan`) para verificar
los runtimes de despliegue y retorno, las migraciones bidireccionales y las vistas
previas en vivo de infraestructura de arranque en frío en una sola inspección de solo
lectura (`returnCheck`), e informa `directPairRestartProtocol: 1` cuando se admite el
reemplazo directo en frío A→C e `infrastructure.ownerActions` (`redeliver` /
`inspect-receipt`) para aplicaciones gestionadas por controlador en servicio de usuario
que requieren una nueva entrega o inspección de recibo antes de un cambio de
propietario. `omnitron --json backend install` informa
`receiverRetentionProtocol: 1` en instalaciones administrativas del receptor y emite
`RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) cuando las comprobaciones previas
de reserva rechazan la operación antes de copiar. La activación repite la validación
antes del retiro. Los archivos de migración de base de datos modificados se rechazan de
forma predeterminada. Una expansión compatible del esquema maestro requiere el plan
exacto y separado que se describe a continuación. Un reemplazo también inspecciona el
registro de migraciones existente a través del ejecutor Kysera compartido de Omnitron
antes de abrir el ingreso público. Las migraciones pendientes, modificadas o
desconocidas no aprobadas rechazan la disponibilidad; esta comprobación nunca crea
historial ni aplica migraciones. Los registros heredados sin sumas de verificación
permanecen explícitamente sin verificar por `omnitron migrate verify --daemon`. Aplicar
una migración por separado no omite la comprobación de compatibilidad del artefacto.

El reemplazo avanza a través de estos límites:

1. Rechazar sesiones SSH activas, transferencias de archivos, pipelines y compilaciones de lanzamiento. Drenar las llamadas RPC admitidas, operaciones de propiedades, tareas de Netron y reconciliación de infraestructura hasta sus respuestas.
2. Verificar e instalar los artefactos candidato y de reversión; validar la identidad y las especificaciones nativas del contenedor. Capturar la propiedad del proyecto, el retroceso de reintentos, la configuración de monitoreo y las identidades de las aplicaciones en un punto de control privado.
3. Pausar el sondeo de métricas y la evaluación de alertas. Terminar de recopilar las muestras secundarias solicitadas y persistir el lote aceptado. Esperar a que se estabilice el trabajo de alertas que ya está en curso. Una vez que estos pasos tengan éxito, registrar la nueva concesión del controlador antes de permitir su primera mutación. El propietario comprueba la época en las escrituras y los acuses de recibo.
4. Retirar únicamente los servicios del backend. El propietario continúa ejecutando las aplicaciones y capturando los registros.
5. Iniciar el candidato y adoptar la infraestructura existente. Abrir la RPC pública y reanudar el sondeo de métricas una vez que el candidato esté listo.
6. Verificar la disponibilidad pública, la identidad del propietario, la época, los PID de las aplicaciones, los tiempos de inicio y los recuentos de reinicios. Solo entonces completar el retiro.

**Si el traspaso agota el tiempo de espera antes del retiro.** El backend en servicio
reanuda el sondeo. Comprueba `omnitron --json backend installation` para ver si hay una
activación inconclusa y `omnitron --json status` para las generaciones del propietario y
de las aplicaciones. `omnitron --json metrics` muestra la última escritura confirmada,
las muestras en cola y el recuento descartado en este proceso.

Un backend en servicio compilado a partir de `0f4b697b` o un descendiente informa qué
estaba esperando al cumplirse el límite de 30 segundos. Por ejemplo,
`child metric sampling` identifica una extracción pendiente, `metric storage flush`
identifica la persistencia y `writing the firing delivery receipt` identifica una
escritura en base de datos después de enviar una alerta. `pendingSamples` y `writing`
muestran la cola de métricas en ese instante. La persistencia de métricas puede
finalizar mientras una notificación aún se está entregando. Las compilaciones
anteriores informaban un único tiempo de espera de métricas para todas estas esperas.

Un grupo puede reemplazar un worker después del traspaso conforme a su política normal de reciclaje. Compara primero el inventario capturado en el momento de la transferencia. Para un cambio de PID posterior, empareja el ID del worker en el registro del propietario con su motivo de reciclaje (por ejemplo, `max_lifetime`) y su código de salida.

Un candidato fallido se detiene y el artefacto anterior se inicia bajo una nueva época. La reversión no reutiliza una concesión antigua. Una falla al demostrar la identidad o la preservación del inventario detiene la recuperación automática en lugar de adivinar qué procesos terminar o relanzar.

Un servicio que falló antes de crear un contenedor puede transferir su estado fallido cuando la inspección nativa de Docker confirma que el contenedor está ausente. El punto de control vincula esa ausencia por separado del servicio deseado y su error; el candidato vuelve a verificarlo y preserva el fallo. Un demonio de Docker no disponible no constituye evidencia de ausencia. Un contenedor observado previamente que falta, una identidad o especificación de contenedor modificada o un punto de control heredado sin esta evidencia siguen rechazando la transferencia. El traspaso no repara la infraestructura ni vuelve saludable a un servicio fallido.

### Verificar un recibo de montaje anterior {#historical-mounts}

Algunos backends más antiguos registraban los montajes en el orden devuelto por Docker.
Durante el traspaso, el candidato comprueba cada contenedor retenido una vez. Si la
comparación canónica difiere, el candidato puede comparar el recibo anterior completo con
las mismas observaciones en su orden original. No puede mezclar formatos de comparación
entre servicios ni probar ordenamientos alternativos.

Después de una coincidencia, el monitor utiliza comparaciones canónicas. Conserva la
aprobación original para la recuperación y vuelve a comprobar los recursos al regresar.
Si falta evidencia requerida, el traspaso se detiene. Un archivo de gateway modificado
necesita una [actualización de configuración revisada](./releases.md#prepare-gateway) por
separado. Un contenedor en ejecución por sí solo no puede demostrar qué configuración
cargaron sus workers.

## Recuperación tras una caída del backend {#recovery-after-a-backend-crash}

Un backend residente sellado mantiene un diario privado de recuperación junto al socket del propietario, en `execution/recovery.db`. Reutiliza el almacén SQLite del demonio con `synchronous=FULL`. Antes de modificar la contabilidad de propiedad, invalida de forma duradera el certificado anterior; una escritura fallida rechaza la mutación. La última instantánea permanece disponible de forma privada para diagnóstico, pero nunca se acepta como un certificado de recuperación actual.

Cada cinco segundos, un backend en reposo lee su propietario, el registro de proyectos y la contabilidad de infraestructura sin drenar el ingreso, aprovisionar contenedores ni pausar aplicaciones. Publica únicamente una generación estable sin mutaciones de ejecución ni operaciones de ciclo de vida inconclusas. Las sesiones SSH activas, las transferencias, los pipelines y las compilaciones impiden la certificación. Las instantáneas sin cambios no se reescriben. `execution.recovery` informa `pending`, `ready` o `unavailable` junto con el motivo; una operación pendiente no es un fallo de salud de la aplicación.

Ejecuta `omnitron backend recover` sin un punto de control para restaurar un backend caído a partir de su certificado actual. Rechaza un controlador vivo, una activación inconclusa, un artefacto seleccionado diferente o no verificado, un registro de proyectos modificado externamente, una concesión de propietario/controlador modificada o cualquier diferencia en el inventario de aplicaciones registrado. La adopción de infraestructura comprueba las especificaciones reales de los contenedores antes de la disponibilidad pública. La recuperación obtiene una nueva concesión cercada y utiliza la misma ruta de reemplazo validada que una actualización planificada; nunca reproduce el inicio de aplicaciones ni las migraciones.

Una caída durante una mutación puede dejar la recuperación sin certificar. Un inventario de procesos modificado, incluido un reinicio de aplicación posterior al certificado, también requiere reconciliación en lugar de adopción automática. Utiliza el motivo informado y el diario privado para investigar; no detengas un propietario vivo para hacer pasar la comprobación. Si la propia recuperación se interrumpe después de preparar su concesión, la instalación del runtime registra el punto de control de traspaso explícito para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionales de recuperación dirigida y actualización:

- **Reversión de candidato certificado:** si un backend candidato ya publicó su
  propio certificado de recuperación antes de que fallara una comprobación final de
  inventario, previsualiza y aplica la reversión con
  `omnitron backend recover <checkpoint> --certified-candidate --check` y
  `--review <sha256>`.
- **Recuperación en frío del estado actual:** después de que un escritor revisado salga
  bajo una retención `unconfirmed`, inspecciona
  `omnitron backend installation --recovery` (`userServiceBinding`) y revisa la
  recuperación con `omnitron backend recover --current-state --check` seguido de
  `--review <digest>`.
- **Punto de control del guardián y actualización precomprobada:** prepara un reemplazo
  de guardián a partir de un punto de control de recuperación existente con
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, o ejecuta
  una actualización vinculada a un archivo de comprobación guardado con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Informe de progreso, revalidación y sincronización local automatizada:** establece
  `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progreso delimitados por saltos
  de línea en stderr durante `omnitron --json runtime update`. Para un ámbito de
  desarrollo local sin cambios, usa `pnpm exec xec update local-auto --status` y
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (espera hasta 60s en cada
  lado por certificados de recuperación `pending` transitorios con
  `code: 'execution-busy'` durante el apagado/inicio; reutiliza un runtime instalado
  verificado y un plan preparado coincidente de un `--dry-run` anterior, compila el
  controlador de forma incremental mediante Turbo mientras resuelve el verificador del
  controlador desde su propio paquete, respeta `OMNITRON_DEV_BUILD_ENV` para variables de
  entorno del compilador incluidas explícitamente en la lista de permitidos y, tras la
  aceptación, delega la limpieza a un worker desacoplado en segundo plano registrado en
  `runtime/accepted-cleanup.json`, liberando referencias de rol obsoletas en
  `runtime/local-updates/` solo a lo largo de una cadena ininterrumpida de traspasos de
  propietario aceptados),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) al tender un puente con un backend local
  anterior que precede a la recuperación de reinicio del gateway de checkout, o
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` para
  actualizaciones de host (incluidos los traspasos residentes del gestor de usuarios de
  Linux `kind: 'user'` preparados con `xec host-operator --user-pair`, donde
  `verifyManagedBoot` vuelve a demostrar los recibos instalados, ejecutables,
  infraestructura y árboles de lanzamiento entre reinicios residentes).
- **Compatibilidad de reversión de Studio y Flows:** antes de revertir un controlador a
  una versión sellada anterior, comprueba `shared/controller-journal-formats.json`
  (`studioProviders: 1`) y drena o cerca los turnos activos de equipos de Studio, las
  sesiones de adaptador concurrentes y las transferencias de flujo entre pares; un
  controlador más antiguo que precede a un formato de diario no puede reabrir de forma
  segura registros más recientes de salas o de transferencias de flujo.

El diario no instala por sí mismo un supervisor del sistema operativo ni garantiza la recuperación ante un fallo del propietario o del host. El modo no gestionado sigue necesitando un operador o un controlador externo que invoque la recuperación tras comprobar que el backend está muerto.

## Supervisión independiente del sistema operativo {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` escribe un plan revisable en `runtime/supervision-plan` sin detener procesos ni cargar servicios del sistema operativo. El plan contiene la configuración privada del tiempo de ejecución y ambas definiciones de servicio. Para un backend activo, la preparación requiere su certificado de recuperación actual y toma el entorno de ese proceso. Espera hasta 15 segundos por un certificado pendiente, liberando el arrendamiento de instalación entre intentos para que el publicador pueda avanzar. Cada intento repite las comprobaciones de admisión; el certificado debe coincidir tanto con el PID del backend actual como con el tiempo de ejecución seleccionado. Una espera expirada informa el rechazo concreto y no publica ningún plan parcial. Esta espera nunca detiene procesos ni omite la validación de recuperación. La instalación conserva el entorno preparado durante la pausa en lugar de reemplazarlo con los valores del shell que ejecuta la instalación. Un propietario activo no gestionado no puede cambiar la propiedad del servicio del sistema operativo en el lugar: complete un apagado inicial controlado antes de `omnitron service install`. La instalación rechaza un backend o propietario en ejecución en lugar de detenerlos implícitamente.

El plan predeterminado fija ambos roles al tiempo de ejecución seleccionado. Para preparar un propietario instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. El verificador ordinario de artefactos comprueba sus bytes sellados, la compatibilidad nativa y las capacidades de ejecución frente al backend seleccionado. El plan registra ambos hashes y renderiza cada rol desde su propio ejecutable; la instalación requiere los mismos hashes de propietario y backend seleccionado, y el mismo alcance de servicio. Esto permite una combinación de recuperación explícitamente calificada sin editar los archivos de servicio generados. No establece compatibilidad de aplicaciones ni de esquemas de datos: califíquelas por separado, incluida cualquier limitación de observación de código fuente.

Después de detener la instancia, repita `omnitron service install --prepare` para revisar un propietario instalado diferente o un backend recién seleccionado. La preparación valida la estructura del plan guardado, la instancia, el directorio de ejecución, el alcance del servicio y las identidades nativas de los roles. Copia exactamente el entorno privado guardado, incluidos sus secretos, incluso cuando el shell que prepara no tiene las variables correspondientes. Se rechaza un registro guardado inválido; la preparación no lo reemplaza con los valores predeterminados del shell. Revise el nuevo plan antes de instalar. La instalación sigue rechazando selecciones modificadas de propietario o backend hasta que una preparación explícita haya registrado esas vinculaciones.

La preparación y la instalación comparten el bloqueo de operación del tiempo de ejecución. La instalación también requiere que los trabajos de launchd estén descargados, o que las unidades de systemd estén inactivas sin ningún trabajo en cola, y vuelve a comprobar la evidencia de procesos antes de escribir los archivos activos. Los resultados desconocidos de consultas al sistema operativo rechazan la instalación. Para una ventana planificada del propietario, primero exija un certificado de recuperación listo, un guardián listo sin operaciones pendientes y una selección de tiempo de ejecución asentada; un certificado puede estar listo antes de que finalice un traspaso.

Para una ventana de mantenimiento del propietario, revise y detenga cada stack de aplicaciones con `stack stop <project> <stack> --keep-infrastructure --dry-run` y luego ejecute el mismo modo con su digest de revisión. Esto conserva bases de datos, cachés, otros contenedores del stack, la propiedad y las versiones seleccionadas mientras deshabilita de forma duradera la reanudación de aplicaciones y bloquea los inicios de observadores y de recuperación. Confirme la salida de los procesos y cada recibo por nodo antes de apagar los servicios nativos del propietario. No lo sustituya por una detención completa del stack cuando el plan requiera que la infraestructura permanezca disponible. Los contenedores retenidos por sí solos no demuestran la seguridad de recuperación de la aplicación o del esquema de datos; califique por separado las versiones exactas y la recuperación del dominio. Después de verificar el nuevo propietario, inicie explícitamente las versiones revisadas y compruebe su estado de salud. Un reinicio del backend o del propietario no debe deshacer silenciosamente la detención de mantenimiento.

El propietario se ejecuta en `dev.omnitron.owner` en macOS o en `omnitron-owner.service` en Linux. El servicio daemon existente ejecuta un guardián, que es propietario de todas las generaciones del backend. Utiliza las mismas funciones de reemplazo y recuperación certificada que la CLI. Las actualizaciones y recuperaciones de la CLI delegan a través de su socket Unix privado, de modo que un sucesor lanzado desde el shell no pueda escapar a la supervisión del sistema operativo. La identidad de control privada del backend seleccionado determina el directorio principal de su instancia antes de buscar el supervisor; un socket público personalizado nunca se redirige a la instancia predeterminada del shell invocador. La recuperación obtiene la instancia del punto de control validado o del diario certificado y comprueba su directorio de ejecución. Un guardián rechaza la actualización o recuperación de otra instancia. Ningún endpoint HTTP público expone este socket.

Una inspección periódica de salud del guardián no representa una operación de operador. Un comando puede reservar la admisión mientras finaliza esa inspección de solo lectura, durante un máximo de diez segundos. Un segundo comando, una recuperación activa o un apagado se rechazan. La admisión repite las comprobaciones de aislamiento antes de comenzar el trabajo. Un comando cuyo tiempo de espera expiró nunca se ejecuta más tarde, y `operationPending` incluye el comando reservado. La corrección reside en el guardián: reemplazar solo el backend no puede actualizar el comportamiento de admisión de un guardián más antiguo.

Antes de aceptar al propietario gestionado, el backend verifica los PID principales nativos de launchd/systemd, su padre guardián y, en Linux, cgroups separados de propietario y backend. La configuración o las banderas de entorno por sí solas no pueden establecer el aislamiento. Los puntos de entrada del servicio verifican su artefacto fijado antes de importar el tiempo de ejecución. Los candidatos de backend permanecen en el grupo de procesos del guardián; el propietario y los procesos de aplicación permanecen en su servicio separado.

Si un backend muere, el guardián lo restaura únicamente desde un punto de control certificado o una activación interrumpida registrada. Si el guardián muere, el sistema operativo lo reinicia y se aplican las mismas comprobaciones de propiedad. Los reintentos de recuperación utilizan un retroceso acotado y conservan el motivo cuando no se puede demostrar el estado. `omnitron service status` lee los diagnósticos del guardián incluso mientras el backend no está disponible; los archivos privados `execution/supervisor.log`, `supervisor-state.json` y `backend-startup.log` proporcionan la evidencia subyacente. Un backend activo no verificado nunca se duplica ni se termina automáticamente.

El servicio del propietario deliberadamente no se reinicia tras un fallo en el mismo arranque del host. Algunas aplicaciones clásicas utilizan grupos de procesos separados, por lo que un propietario nuevo no puede asumir que todos los procesos de su predecesor desaparecieron. Un recibo duradero distingue entre un apagado limpio, un nuevo arranque del host y una propiedad incierta. Reconcilie los procesos supervivientes antes de la recuperación del propietario; cambiar el recibo por sí solo no constituye reconciliación. Un `omnitron down` normal detiene tanto los servicios como las aplicaciones, y `omnitron up` los inicia de nuevo. Los reinicios del sistema operativo solo del backend conservan las aplicaciones cuando hay un punto de control certificado disponible.

Para el alcance de sistema, realice la preparación como el propietario no root de la instancia con `omnitron service install --scope system --prepare` y luego pida a un administrador que instale los archivos de unidad revisados en sus rutas informadas. Las unidades del sistema nombran esa cuenta explícitamente. No prepare el tiempo de ejecución de la aplicación como root ni copie secretos en las directivas de entorno de la unidad. El registro privado de supervisión conserva los valores de entorno de ejecución requeridos; las definiciones de unidad solo llevan la ruta de la instancia.

### Migración de un nodo Linux existente {#migrating-an-existing-linux-node}

Un daemon acoplado es propietario de sus procesos de aplicación. Su primera transición a servicios independientes del sistema requiere un reinicio controlado de las aplicaciones. Los reemplazos posteriores del **backend** conservan al propietario, los PID de las aplicaciones y las vinculaciones de dependencias en tiempo de ejecución. Reemplazar al propio propietario sigue requiriendo una ventana de mantenimiento.

Prepare una copia sellada usando el ejecutable de Node y las dependencias instaladas de ese nodo. Antes de detener nada, valide sus lectores de arranque de aplicaciones, la salud operativa, los permisos del socket privado, la identidad del supervisor nativo y el entorno guardado. Guarde la configuración anterior, las definiciones de unidad, los registros de proyectos y las copias de seguridad en línea de SQLite; prepare las nuevas unidades de propietario y backend junto con un procedimiento concreto de reversión en paralelo a la instalación en ejecución.

Un reemplazo del propietario también requiere comprobaciones de recuperación en frío de las aplicaciones en ambas direcciones. Ejecute la admisión ordinaria de versiones contra los registros de proyectos reales, las entradas de configuración y los archivos seleccionados tanto para la versión candidata como para la de reversión. El identificador de lanzamiento retenido de una aplicación en ejecución no demuestra que un propietario nuevo pueda cargar su versión después de que cambien esas entradas. Las comprobaciones exitosas de traspaso del backend por sí solas no califican esa recuperación. Resuelva la deriva de declaraciones antes de la ventana; no omita la verificación de digests durante la recuperación.

Los procesos hijos de arranque y los pools utilizan el `cwd` declarado de la aplicación, recurriendo como alternativa a su directorio de proyecto. Los archivos persistentes pertenecen allí o a un directorio de datos configurado explícitamente, nunca al tiempo de ejecución sellado del propietario. Valide este límite con procesos hijos reales; un hash de paquete sin cambios no justifica escrituras inesperadas en un árbol de tiempo de ejecución instalado.

Conserve la cuenta de instancia existente, su directorio principal y las vinculaciones de dependencias de las aplicaciones. Cambiar una instalación heredada propiedad de root a otra cuenta es una migración independiente: puede afectar a los archivos de aplicación, credenciales y acceso a contenedores. El flujo automático de `service install --prepare` sigue requiriendo una cuenta no root para las nuevas instalaciones de sistema. Una migración revisada por un administrador de una instancia existente propiedad de root debe conservar explícitamente esa identidad y las rutas de control privadas; no autoriza un segundo daemon ni sockets compartidos.

Durante la ventana aprobada, deshabilite la observación de archivos, detenga las aplicaciones de forma controlada, verifique que sus procesos hayan finalizado y luego retire el daemon anterior. Habilite la ejecución residente, seleccione el tiempo de ejecución sellado e instale los dos servicios supervisados de forma independiente. Inicie el propietario antes que el backend. Confirme el inventario original de aplicaciones, la salud operativa, el certificado de recuperación listo, los cgroups nativos separados y la entrega duradera de registros antes de continuar con otro nodo.

Planifique por separado el inicio del proceso y la disponibilidad del dominio. Un procesador de flujos puede estar en línea mientras reconstruye una ventana de observación completa; una conexión saludable o un PID en ejecución no es evidencia de que sus salidas sean utilizables. Establezca el presupuesto de aceptación a partir de los requisitos reales de datos de la carga de trabajo, la latencia de inicio y la cadencia de muestreo. Por ejemplo, una ventana de entrada de cinco minutos puede requerir un minuto completo adicional en el límite. Un tiempo de espera de salud genérico de cuatro minutos forzaría una reversión innecesaria y crearía una segunda brecha en esa entrada.

Registre la última comprobación pendiente, su motivo y el tiempo de espera transcurrido. Una conexión exitosa posterior reemplaza un error de socket anterior en el diagnóstico; no informe ese error obsoleto cuando el bloqueo real es la salud del dominio. Conserve el resultado de salud original y retenga las salidas dependientes hasta que sea aprobado. Nunca fabrique completitud, reproduzca un pronóstico omitido ni reinicie repetidamente un recolector saludable para limpiar una advertencia de ventana de datos. Incluya los mismos requisitos de disponibilidad en la verificación de reversión. Si la restauración del tiempo de ejecución tuvo éxito pero la disponibilidad de datos está pendiente, informe esos estados por separado y verifique la recuperación antes de cerrar el registro de mantenimiento.

La reversión restaura la propiedad del servicio, la configuración y el tiempo de ejecución retenido. Primero debe demostrar que el nuevo propietario y sus procesos de aplicación se han detenido. Conserve los registros recién escritos, los acuses de recibo de replicación y los datos de aplicación: no restaure una instantánea de SQLite previa a la transición sobre ellos. Conserve los diarios de tiempo de ejecución y ejecución de la transición fallida para el diagnóstico.

El despliegue remoto de aplicaciones reconoce un backend gestionado sellado y asentado mediante su tiempo de ejecución seleccionado, su padre guardián nativo y cgroups separados de propietario y backend. Se rechaza una selección obsoleta o un proceso que no coincida. El flujo de trabajo acoplado `fleet upgrade` rechaza un nodo supervisado de forma independiente antes de detener o revincular cualquier aplicación. Use `fleet rollout` para los backends gestionados remotos registrados y `backend upgrade <sealed-runtime>/packages/0/dist` para el supervisor local. Conserve los paquetes de framework a los que aún hagan referencia las aplicaciones.

## Metadatos de suma de verificación en migraciones existentes {#checksum-metadata-on-existing-migrations}

Agregar una suma de verificación declarada a una migración procedimental existente no cambia su operación de esquema. La comprobación de compatibilidad compartida que utilizan la selección en frío y el reemplazo del backend admite este cambio únicamente cuando todos los archivos y carpetas de migración permanecen sin cambios y la sintaxis ejecutable del registro es idéntica después de eliminar esas propiedades literales de suma de verificación. Los nombres, el orden, los enlaces importados `up`/`down` y las referencias de migración SQL deben permanecer sin cambios. Se rechazan las entradas dinámicas, los cuerpos modificados, los hooks, las sentencias adicionales y el reemplazo de una suma de verificación ya declarada. La inspección analiza los registros sin importarlos ni ejecutar código de migración.

Un guardian más antiguo sigue comparando el registro completo byte por byte. La CLI candidata explica esta limitación antes de drenar nada. Utilice la [transición de guardian existente](#updating-the-guardian) para instalar un guardian con `migrationChecksumMetadata: 1`, conservando el backend seleccionado, el propietario de ejecución y los procesos de aplicación. Luego repita `backend upgrade --check` y la transición de backend revisada. Esto no requiere un reemplazo de propietario; otros cambios de capacidad del propietario siguen siendo una operación de mantenimiento separada.

Esta comprobación de compatibilidad no reescribe ni adopta ninguna fila del historial de migraciones. Las sumas de verificación históricas nulas permanecen desconocidas, incluidos sus tiempos de ejecución originales. La reversión a un registro anterior puede eliminar declaraciones de suma de verificación, pero nunca elimina las sumas de verificación registradas de la base de datos. Es posible que ese entorno de ejecución anterior no pueda verificar esas declaraciones; no debe notificarse como una prueba de integridad reciente. Un cambio en SQL o en el esquema sigue requiriendo el plan de esquema separado que se describe a continuación.

## Expansión de esquema compatible {#compatible-schema-expansion}

Los cambios de esquema y el reemplazo del backend son operaciones separadas. `omnitron backend schema prepare` lee la base de datos del maestro en ejecución y guarda un plan privado; `omnitron backend schema apply` aplica o reanuda ese plan bajo el mismo bloqueo consultivo de Kysera que las migraciones normales de Omnitron.

Si el lanzador activo es anterior a estos comandos, invoque directamente al candidato verificado: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar un artefacto por sí solo no lo selecciona ni actualiza el lanzador en ejecución. Tras una activación exitosa del backend, el lanzador estable utiliza la versión seleccionada.

Antes de preparar, active un puente de compatibilidad que admita el protocolo de expansión de esquema 1 mientras conserva el registro de migración existente. Para servicios independientes, actualice el guardian a una versión que comprenda los planes de esquema. Ambos pasos conservan el propietario de ejecución y los procesos de aplicación. Se rechaza un backend heredado sin el protocolo de compatibilidad.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparación instala el candidato sellado sin seleccionarlo ni ejecutarlo como el backend. A partir de Omnitron 0.4.13, utiliza la misma revisión reciente de propiedad que la transferencia del backend: una copia de seguridad conocida de propiedad local puede continuar mientras se inspecciona la base de datos. Esta revisión ni cancela la copia de seguridad ni certifica la recuperación. Aplicar el esquema sigue requiriendo un certificado actual de recuperación inactiva; la preparación por sí sola no autoriza ningún DDL. El plan identifica ambos hashes completos del entorno de ejecución, la instancia, la base de datos PostgreSQL real y la identidad del esquema, los cuerpos de migración sin cambios, el registro ordenado, las nuevas sumas de verificación exactas, el historial actual y el propietario retenido. No contiene ninguna contraseña de base de datos. Solo califican las migraciones declaradas explícitamente como expansiones compatibles hacia atrás en la política revisada del candidato. Un nuevo nombre de archivo por sí solo es insuficiente. La política publicada de 0.4.13 cubre los resultados de recibos de replicación, el historial de métricas, los arrendamientos de clúster y los registros anulables de admisión de canalización. Cada candidato declara sus expansiones admitidas en `schema-expansion-policy.ts`. Una reversión del entorno de ejecución conserva las columnas aditivas y sus datos. No debe ejecutar una migración destructiva de bajada para borrar solicitudes revisadas ni historial de recuperación. Califique el entorno de ejecución de reversión retenido frente al esquema expandido y su proyección pública de DTO.

La aplicación vuelve a verificar la instancia en vivo y la selección. Publica de forma duradera el recibo de compatibilidad exacto **antes** de ejecutar el DDL, y luego vuelve a comprobar el historial en la conexión bloqueada de Kysera. La adquisición de bloqueos de base de datos está limitada a cinco segundos por bloqueo y las sentencias individuales a sesenta segundos; una base de datos bloqueada produce un error, no una espera de esquema ilimitada. Una interrupción del coordinador puede dejar un plan aprobado: vuelva a ejecutar el mismo comando `apply`. Las adiciones confirmadas se reconocen por sus sumas de verificación registradas y no se vuelven a reproducir. Cambios de historial no relacionados, desviaciones, definiciones faltantes o una base de datos diferente detienen la operación.

El diario del demonio ahora almacena nuevas sumas de verificación de contenido a través de la columna de suma de verificación anulable de Kysera. Los nombres existentes, las marcas de tiempo y las sumas de verificación heredadas desconocidas permanecen sin cambios; esto no certifica código fuente antiguo de forma retroactiva. La inspección de solo lectura nunca crea la columna. Durante la configuración de la migración, Kysera la agrega mientras mantiene su bloqueo existente. Se conservan el diario desplegado y la identidad de bloqueo.

Un entorno de ejecución de compatibilidad acepta historial de migración futuro solo cuando un recibo privado coincide con su propio artefacto inmutable, los cuerpos de migración originales, la identidad de la base de datos y cada suma de verificación futura observada. Esto también admite un reinicio en frío después de que se confirma una migración, pero el coordinador falla antes de marcar el plan como completo. Se rechazan las filas futuras desconocidas o sin suma de verificación. Un entorno de ejecución de compatibilidad no puede revertir migraciones que no posee.

En compilaciones que contienen `d52ccdde`, la alerta **Linux storage degraded** agrega la migración de PostgreSQL `018_host_storage_alert` en el maestro y la migración `002_host_storage_alert` en los nodos SQLite. Antes de la expansión, ejecute un backend compatible que pueda distinguir las alertas generadas localmente de los eventos recibidos desde un nodo autenticado. Omnitron verifica el escritor retenido y el cuerpo exacto de la migración. Un evento previo cuyo origen no pueda establecerse permanece en el historial como no verificado. El maestro vincula el nuevo esquema a ambos entornos de ejecución sellados en su recibo local. Un nodo SQLite aplica su migración al iniciar y puede volver a ese backend compatible con su historial local intacto.
[Diagnóstico de almacenamiento del host](./diagnostics.md#host-storage-health)

Para volver al puente retenido, utilice `backend upgrade <bridge-dist> --schema-plan <same-plan>`. El esquema permanece expandido. Tanto la actualización como la reversión revalidan el plan aplicado y la base de datos; `--schema-plan` no es una anulación general de compatibilidad. Conserve su plan, el recibo, el índice de recibos y ambas versiones selladas mientras siga siendo necesaria la reversión.

A partir de Omnitron 0.4.13, una instancia administrada detenida puede seleccionar un entorno de ejecución instalado utilizando la misma evidencia aplicada:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

La base de datos se inspecciona a través del entorno administrado privado. El binario de reversión original permanece fijado; un candidato corregido debe conservar el árbol completo de migración del maestro y de los nodos del objetivo. Se revalidan la aprobación publicada, la identidad de la base de datos, el orden del registro, las sumas de verificación y el historial. La inspección utiliza sesiones de PostgreSQL de solo lectura. No se implica ningún DDL ni nueva aprobación. Siguen aplicándose el requisito normal de servicio detenido y la revisión de infraestructura. Otros formatos persistidos, como una copia de seguridad desconocida revisada, pueden prohibir de forma independiente un backend anterior incluso cuando su esquema SQL sea compatible.

Después de una reversión a nivel de aplicación, es posible que el esquema aditivo ya esté confirmado. Para un candidato corregido con **definiciones de migración idénticas**, prepare un nuevo enlace a partir del plan retenido y aplicado:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparación verifica los entornos de ejecución sellados originales, la identidad de la base de datos, el orden del registro, los cuerpos de migración, las sumas de verificación y el historial completo de ejecución. Conserva la línea base original; las sumas de verificación heredadas desconocidas permanecen desconocidas. Aplicar el nuevo enlace toma el mismo bloqueo de migración y no realiza ningún DDL cuando la expansión revisada ya está completa. Un plan sin terminar debe reanudarse primero; se rechaza una nueva migración, un historial modificado o un entorno de ejecución de reversión externo. El plan y el recibo originales permanecen disponibles para auditoría y reversión.

Este flujo de trabajo cubre actualmente las expansiones de PostgreSQL del maestro. Las transiciones locales de SQLite de nodos, los cambios destructivos de esquema, los cambios de orden y las ediciones a cuerpos de migración desplegados necesitan un despliegue separado. Ningún endpoint público de Console puede ejecutar planes de esquema ni artefactos locales.

## Actualización del guardian {#updating-the-guardian}

`omnitron backend guardian` gestiona el guardian de forma independiente a la selección del backend y al propietario de ejecución. Para los servicios de usuario compatibles y los servicios del sistema Linux calificados propiedad de root, `omnitron backend guardian prepare` guarda un plan y `omnitron backend guardian apply` lo aplica o lo reanuda:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Pase la raíz del entorno de ejecución sellado a `guardian prepare`, no su subdirectorio `packages/0/dist`. Ese directorio compilado es la entrada para `backend upgrade`; el instalador del guardian resuelve sus propios archivos a partir del manifiesto del entorno de ejecución. La reversión revisada utiliza el artefacto registrado de cada rol cuando estas versiones difieren.

Utilice un entorno de ejecución de administración que proporcione `--check`. Este lee el plan preparado y vuelve a comprobar el backend seleccionado, el propietario, el inventario, las operaciones pendientes, la unidad nativa y el límite de detención en Linux sin iniciar la transición. Revise `phase: prepared` y `checked: true` antes de la aprobación. Un plan completado devuelve su recibo anterior con `checked: false`, lo cual no constituye una comprobación reciente de preparación. La aplicación realiza las comprobaciones de nuevo bajo el arrendamiento de instalación.

Después de revisar la evidencia actual, aplique el mismo plan por separado.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Si el lanzador instalado es anterior a estos comandos, invoque directamente el ejecutable `node` del candidato y `packages/0/dist/cli/omnitron.js`. La preparación verifica e instala el entorno de ejecución de administración sellado, registra el archivo de unidad cargado y las identidades actuales del propietario y de las aplicaciones, y guarda un plan privado. No detiene servicios. El registro contiene la configuración de supervisión y la unidad originales para la recuperación; no publique su contenido.

El backend en servicio proporciona la ruta de su socket público a través de su servicio privado de control autenticado. La lectura de esta configuración no requiere un certificado de recuperación. Con `backupHandoffProtocol: 1`, el plan también registra los intentos de copia de seguridad exactos de propiedad local que la transición puede cancelar. La preparación y `--check` solo inspeccionan estas operaciones. Las restauraciones, los resultados desconocidos y las operaciones sin propiedad local confirmada siguen siendo bloqueadores.

La aplicación pasa las referencias revisadas al traspaso ordinario del backend. Antes de preparar, y de nuevo frente al punto de control congelado antes de retirar el guardian anterior, la transición revalida el artefacto de backend seleccionado y el contrato de adopción. Un intento que ya finalizó se observa sin repetición; un intento activo nuevo o modificado requiere un nuevo plan. Después de drenar las copias de seguridad aprobadas, el backend obtiene su punto de control estricto y registra una intención de activación. Solo entonces Omnitron detiene el trabajo nativo del sistema operativo del guardian, reemplaza su unidad y configuración privada, e inicia el nuevo guardian. La versión de backend existente se restaura con una nueva época de controlador. Los procesos del propietario y de las aplicaciones permanecen en su trabajo separado. Las solicitudes de CLI y Console se pausan mientras se restaura el control del backend.

Si se pierde la respuesta de preparación, el plan permanece en estado `preparing` con un `prepareBinding` SHA-256 persistido que fija el ID del plan, el hash del entorno de ejecución, el PID, la revisión de selección, la concesión del controlador y los resúmenes de configuración (que se borran al abortar). Para continuar el mismo plan se debe observar su ticket de controlador original y una vinculación coincidente; nunca se repite una preparación no confirmada ni se infiere éxito a partir de una respuesta faltante.

Un grupo puede reciclar un trabajador mientras un plan espera revisión. Si la comprobación de solo lectura rechaza un inventario modificado antes del retiro, prepare un nuevo plan y revise la nueva evidencia de PID e inventario. Conserve el recibo anterior. Un cambio después de iniciada la transición requiere inspeccionar su fase y punto de control originales.

El plan es reanudable: ejecute el mismo comando `apply` después de una interrupción del coordinador. Rechaza unidades modificadas, un propietario diferente, un inventario de aplicaciones modificado o una activación en conflicto. Un plan completado devuelve su recibo original sin iniciar otro proceso; utilice `omnitron backend status` para conocer el estado actual. Para volver a un guardian anterior, prepare un nuevo plan para su entorno de ejecución sellado conservado. No se realiza ninguna migración de base de datos, y las comprobaciones de compatibilidad del candidato de backend siguen vigentes.

El reemplazo del guardian admite servicios de usuario de launchd/systemd y servicios del sistema Linux propiedad de root con una unidad cargada que pueda detenerse de forma independiente. Para el ámbito del sistema, la preparación comprueba la unidad instalada, su ejecutable, la propagación de detención, los hooks y los drop-ins. La aplicación vuelve a comprobar estas propiedades y conserva la cuenta, el entorno y el directorio de trabajo de la unidad. Prepare y revise un plan de guardian independiente para las instalaciones anteriores al traspaso cercado de la flota. Actualizar el entorno de ejecución del propietario de ejecución sigue requiriendo una ventana de mantenimiento de aplicaciones.

En Linux, el cgroup completo del guardian debe contener únicamente al guardian y al backend registrados, sin descendientes ocupados. Un rechazo informa el grupo relativo y los PID esperados/observados por separado del estado de grupo congelado o ambiguo. Una inspección de estado puede iniciar brevemente otro proceso en el grupo raíz. Durante la preparación y en la comprobación del límite de detención posterior al drenaje en `applySupervisorTransition`, Omnitron puede esperar hasta 1,5 segundos entre inspecciones completas cuando ambos procesos originales están presentes (`observeServiceFence` con una devolución de llamada `revalidate`). Verifica los mismos tiempos de vida de los procesos y revalida el inventario del propietario, el registro de arranque, el plan de transición, la selección y la activación después de que el proceso hijo transitorio finalice y antes de detener la unidad del guardian (sin repetir nunca la preparación, la activación ni el retiro). Si el rechazo persiste, inspeccione los PID informados. Un proceso faltante, un descendiente ocupado o un estado de grupo ambiguo hacen que la inspección falle. La revisión y la aplicación comprueban el ámbito actual de inmediato, incluida la comprobación previa a la detención de la unidad.

El kernel define `cgroup.procs` como un conjunto de procesos sin orden y puede repetir un PID durante una lectura. El lector normaliza el orden y las entradas repetidas mientras mantiene el rechazo estricto de procesos adicionales o faltantes. Los tiempos de vida de los procesos, las identidades de los ejecutables y la pertenencia al cgroup se comprueban de forma independiente dos veces; la normalización no exime de esas comprobaciones. Consulte la [interfaz cgroup v2 de Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

El monitor de puntos de control de recuperación reintenta una instantánea ocupada una vez después de 250 ms. Esto evita muestrear repetidamente un drenaje breve de métricas en la misma fase de un período compartido de cinco segundos. Un propietario ocupado nunca se certifica: la generación del controlador, las operaciones en curso y la revisión de propiedad deben seguir coincidiendo. Un estado persistentemente ocupado permanece en `pending`, y detener el monitor cancela el reintento programado.

## Límites de cierre del propietario {#owner-shutdown-boundaries}

Una actualización del propietario es una operación de mantenimiento independiente de un traspaso de backend. Drene las aplicaciones a través del servicio privado de control del propietario, verifique que sus PID hayan finalizado, solicite el cierre ordenado del propietario y espere su recibo limpio duradero antes de descargar o reemplazar el servicio nativo. Un tiempo de espera agotado es una transición fallida; no inicie un segundo propietario ni continúe con el siguiente host.

Las nuevas unidades de propietario de systemd utilizan `SendSIGKILL=no` mientras conservan su cgroup y `Restart=no`. Un tiempo de espera de detención agotado deja procesos sin resolver para una recuperación explícita; no autoriza una terminación forzada. Las unidades ya instaladas conservan su configuración anterior hasta una actualización de unidad revisada. launchd conserva su tiempo de espera finito del sistema operativo: complete el cierre ordenado privado antes de descargar su trabajo, en lugar de establecer un tiempo de espera infinito para el cierre del sistema.

El propietario registra las etapas de cierre (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Los errores al detener aplicaciones no omiten el intento final de terminación del gestor de procesos. Cualquier error al detener una aplicación, drenar el gestor, terminar procesos o persistir el estado impide obtener un recibo limpio; las llamadas repetidas de cierre conservan ese resultado fallido. Los tiempos de vida de los PID nativos y los grupos de procesos vacíos deben seguir verificándose de forma independiente. El método público `stopAll` de la aplicación deja al gestor utilizable; solo el propietario/ciclo de vida realiza su cierre terminal. Conserve un recibo no limpio y el registro nativo. La recuperación requiere pruebas sobre el tiempo de vida registrado del propietario, el inventario de aplicaciones detenidas y los grupos de procesos del sistema operativo vacíos; modificar un recibo por sí solo nunca es una prueba. Conserve esa evidencia y el recibo original al registrar una conciliación explícita.

La conciliación explícita ante fallos es compatible con launchd en macOS y con servicios del sistema systemd en Linux. La CLI sella la observación nativa antes de un drenaje aprobado por separado y luego la verifica de nuevo antes de emitir una confirmación de un solo uso. La preparación requiere que se demuestre que todas las identidades anteriores registradas del propietario han desaparecido y que no haya ningún socket de propietario activo. Un backend/guardian sobreviviente y su socket permanecen en el inventario sellado; no impiden preparar un plan revisable. Deben detenerse, junto con todos los procesos de aplicación y sockets registrados, antes de la confirmación. La preparación nunca autoriza un drenaje ni inicia un nuevo propietario. El propietario de reemplazo comprueba la misma evidencia bajo un bloqueo de kernel por descriptor heredado (`lockf` en macOS, `flock` en Linux). La salida del asistente deja el bloqueo en manos de Node; la muerte del proceso lo libera sin eliminar archivos de bloqueo obsoletos. El recibo no limpio original permanece intacto y un registro duradero de consumo evita la repetición ante una publicación de confirmación interrumpida.

La evidencia en macOS vincula el dominio de launchd y el UUID de la sesión de arranque, las identidades de nacimiento de los PID, los descendientes observados, los grupos de procesos retenidos y los sockets Unix del directorio de ejecución. Incluye trabajadores que no son de Node. Las cercas del host y del tiempo de vida del proceso comparten el `kern.bootsessionuuid` estable; el cambio del texto heredado `kern.boottime` nunca es evidencia de un reinicio. Un recibo heredado sucio se conserva y solo puede vincularse al UUID actual mediante una conciliación sellada explícita. Los recibos heredados de cierre limpio siguen siendo válidos para el inicio ordinario; el ensamblado de registros conserva escritores heredados activos incomparables. Los nacimientos de procesos se recopilan en UTC mediante un único contrato de identidad compartido para la recuperación de registros, la evidencia nativa del propietario y la coordinación de despliegues. Una identidad heredada en hora local permanece ambigua mientras su PID esté activo; cambiar la zona horaria del observador no puede demostrar la muerte del proceso ni liberar una cerca de actualización. Los nuevos planes de recuperación de macOS utilizan el protocolo 2, por lo que las herramientas de recuperación anteriores los rechazan en lugar de malinterpretar la identidad UTC. Utilice la herramienta de recuperación y el propietario actuales para dicho plan; un propietario heredado requiere un procedimiento de recuperación compatible revisado por separado. Los diarios de despliegue conservan un campo de nacimiento heredado nulo junto con el tiempo de vida canónico para que los backends anteriores conserven de forma conservadora a un escritor activo durante la reversión. A diferencia de los cgroups de Linux, los grupos de procesos no pueden revelar un proceso no registrado que se haya desvinculado y reasignado a otro padre antes de la observación. Proporcione la cohorte registrada completa y audite el drenaje de forma independiente; las observaciones nativas incompletas rechazan la recuperación. La recuperación nunca envía señales a los procesos ni adopta sus identificadores. Consulte el [procedimiento de recuperación de la CLI](./cli.md#recover-after-an-execution-owner-crash).

## Cambio del enrutamiento de registros del propietario {#changing-owner-log-routing}

Una unidad de launchd generada por el Omnitron actual conserva la salida estándar estructurada junto con stderr; systemd utiliza el diario nativo. Consulte [los diarios del propietario y del supervisor](./observability.md#owner-and-supervisor-journals) para ver las rutas y los límites de retención. Las unidades de launchd generadas anteriormente aún pueden contener `StandardOutPath=/dev/null`.

Para una corrección exclusiva de registro, conserve exactamente el entorno de ejecución del propietario, el ejecutable de Node, los argumentos, el entorno y la política de reinicio. Haga una copia de seguridad de la unidad instalada y cambie únicamente su destino de stdout. Prepare la reversión antes de descargar el trabajo: modificar un archivo plist en disco por sí solo no repara el stdout del propietario activo. Detenga el backend y el propietario de forma ordenada, verifique el recibo de cierre limpio del propietario, vuelva a cargar el trabajo corregido y luego restaure el backend y el inventario exacto de aplicaciones. Confirme que los nuevos registros JSON y stderr lleguen al destino. Si falla el inicio o el estado de las aplicaciones, detenga de forma ordenada los trabajos candidatos y vuelva a cargar la unidad guardada con el mismo entorno de ejecución fijado. Conserve las bases de datos y los datos de experimentos; no restaure una instantánea obsoleta de la base de datos sobre escrituras nuevas. Un cierre incierto del propietario requiere conciliación, no un segundo propietario automático.

## Clientes RPC de larga duración {#long-lived-rpc-clients}

El backend también se reconecta al propietario de ejecución residente después de un socket privado roto. Cada conexión vuelve a comprobar la propiedad y los permisos del socket y luego verifica la identidad del propietario antes de enviar cursores de eventos retenidos, confirmaciones o mutaciones. Nunca se adopta automáticamente un propietario diferente. El sondeo de observación utiliza su propio transporte con un plazo límite de solicitud de cuatro segundos; una solicitud de monitoreo lenta no puede acumular sondeos abandonados ni interrumpir una operación de aplicación de larga duración. Un fallo de confirmación genera un diagnóstico separado de un fallo de observación. Ambos se resuelven después de que la operación correspondiente tiene éxito.

Las solicitudes de observación concurrentes comparten la misma operación pendiente. Al activar la reproducción se espera a esa operación, incluidas la persistencia y la confirmación, en lugar de retornar anticipadamente porque ya esté en ejecución un sondeo periódico. Una escritura o confirmación fallida aún deja registros en el diario del propietario y genera el diagnóstico de entrega; la finalización de una observación por sí sola no es prueba de entrega durable.

Los clientes devueltos por `createDaemonClient()` y el cliente TCP de flota se reconectan en la siguiente llamada después de una desconexión del backend. Los manejadores de servicio obtenidos con `client.service(name)` siguen siendo utilizables: cada llamada resuelve el servicio contra la conexión actual. Netron sigue encargándose del descubrimiento, la serialización, las propiedades remotas y el transporte de flujos.

Las llamadas repetidas o concurrentes a `Netron.connect(address)` comparten un único par persistente en esa instancia. Un reemplazo explícito cancela una reconexión programada obsoleta. Los principales separados o las conexiones de propiedad independiente requieren instancias de Netron separadas con ID únicos.

Los saludos de transporte binario tienen un tiempo de vida acotado. La desconexión rechaza inmediatamente una conexión inacabada; detener Netron cancela los saludos pendientes y los temporizadores de reconexión. Una desconexión tardía de una conexión anterior no puede eliminar un par de reemplazo con la misma identidad.

Una invocación ya enviada cuando falla la conexión se rechaza inmediatamente con `TransportLostError`, incluyendo su `pendingPacketId`. Este es un resultado desconocido, no un tiempo de espera agotado de solicitud. **Nunca se reproduce automáticamente:** una respuesta faltante no demuestra que una mutación no se haya confirmado. Inspecciona el ID de operación o el estado actual antes de decidir si se vuelve a enviar. Los flujos en vivo y las referencias propiedad de la conexión anterior deben ser reabiertos por su consumidor.

Durante un traspaso ordenado, las nuevas solicitudes y tareas reciben un rechazo explícito `SHUTTING_DOWN` mientras el trabajo admitido se drena. Una desconexión forzada aún puede dejar una respuesta no disponible. La entrega de registros y métricas persistidos es un protocolo separado: los diarios/bandejas de salida retienen los ID originales hasta que se confirma un commit en la base de datos, de modo que las confirmaciones perdidas puedan reproducirse de forma segura. Consulta [captura, persistencia y reproducción](./observability.md#capture-persistence-and-replay). Las llamadas RPC genéricas, los flujos en vivo y los manejadores de eventos arbitrarios no adquieren entrega durable a partir de una reconexión de transporte.

Actualiza los consumidores de larga duración a este cliente antes de depender del reemplazo del backend. Actualizar el backend no puede reemplazar código de cliente ya cargado en otro proceso; los consumidores más antiguos que retienen un proxy de servicio sin procesar necesitan un reinicio controlado separado con la dependencia actualizada. Fija esa dependencia independientemente del backend, especialmente para aplicaciones con comprobaciones de integridad en tiempo de ejecución registradas.

## Sondeos de socket de corta duración {#short-lived-socket-probes}

Titan PM comprueba los archivos de socket Unix antiguos antes de considerar su eliminación. Una conexión activa permanece abierta hasta el primer saludo del servidor, EOF o un plazo acotado de 250 ms; solo un `ECONNREFUSED` explícito en una ruta antigua sin propietario permite su eliminación. Esto evita cerrar inmediatamente antes de que una aplicación retenida envíe su saludo durante el inicio del backend.

Netron también cancela un saludo no enviado cuando la conexión se cierra y observa el resultado de la escritura. Un cierre previo al saludo esperado es un evento de depuración; un fallo de escritura en una conexión abierta es un error con `connectionId`, transporte y `phase: handshake`. No suprimas todos los errores de escritura de transporte: una RPC de aplicación fallida requiere su propia evaluación de entrega.

## Operación interrumpida {#interrupted-operation}

Comprueba el error del comando original y el directorio de ejecución privado antes de tomar medidas. Nunca imprimas ni publiques el contenido del punto de control: incluye configuración resuelta y variables de entorno.

| Estado | Acción |
| --- | --- |
| Se necesita estado de solo lectura mientras el RPC público está caído | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa la fase, `previousAdoptionChecked` y `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) sin mutar el estado |
| Preparado, el backend original no se ha retirado | `omnitron backend abort /absolute/private/handoff-ID.json` lo reanuda |
| El backend se retiró o el candidato falló; no hay ningún backend vivo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura el artefacto anterior con una nueva época |
| El sucesor está listo, pero la publicación de la selección fue interrumpida | `backend recover` valida su artefacto, propietario, época e inventario y luego confirma ese proceso existente |
| Retención `prepared` gestionada de usuario en macOS después de que el origen restaurado publicó `ready` y salió | `omnitron --json backend recover --certified-source --check`, luego `--review <sha256>` para archivar la retención sin confirmar y autorizar la continuación de la misma versión |
| El marcador del backend pertenece a un proceso vivo no relacionado o al backend activo original | La recuperación rechaza tomar el control; inspecciónalo o aborta una preparación que no se haya retirado |
| El propietario murió, el inventario cambió o el punto de control está obsoleto | Se rechaza la recuperación automática; concilia el estado real de la aplicación antes de planificar el mantenimiento |
| El commit del diario es incierto | La recuperación lee la concesión durable antes de preparar otra época |

Los puntos de control de recuperación describen un reemplazo particular, no una copia de seguridad continuamente actualizada del estado del proyecto. No deben reproducirse después de cambios de configuración o de aplicación no relacionados.

Para instalaciones gestionadas de usuario en macOS donde el backend anterior salió mientras el propietario permanecía en `prepared`, la recuperación de origen preparado requiere un guardián de reemplazo que anuncie `preparedSourceRecoveryProtocol: 1`. El reemplazo del guardián verifica tanto el PID terminado como la supervisión de launchd descargada entre `bootout` y `bootstrap`, y registra `started` antes de `bootstrap` para que reanudar un paso interrumpido nunca emita llamadas duplicadas a `bootout` o `bootstrap`. Bajo una retención durable, el guardián cancela solo el ticket original exacto sin confirmar y solicita un ticket de reemplazo con su `controllerId` persistido en lugar de reintentar una confirmación perdida.

Al verificar la infraestructura recuperada en un traspaso `preparedSource`, un sondeo de salud de Docker congelado por tiempo de espera agotado (`exitCode: -1`) puede ser sustituido por un sondeo aprobado posterior (`exitCode: 0`) solo para el mismo ID de contenedor, `startedAt`, estado en ejecución/saludable y marcas de tiempo estrictamente crecientes. `omnitron backend installation --recovery` separa las comprobaciones de entorno de las comprobaciones de escritura e informa categorías exactas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuación de `--certified-source`, la rotación del grupo de trabajadores se permite solo cuando la pertenencia de aplicaciones, las generaciones, los observadores y los recuentos de trabajadores coinciden y la adopción de infraestructura nativa vuelve a verificarse.

## Diagnósticos y acceso {#diagnostics-and-access}

`omnitron status --json` incluye `execution`; `omnitron backend status --json` informa el PID/identidad del propietario, la época del controlador, la fase, la antigüedad de la observación y los bloqueadores. Una conexión faltante del propietario hace que el estado de la aplicación sea desconocido. El backend no infiere que las aplicaciones se detuvieron a partir de un fallo del canal de control. `execution.connection` informa `connected`, `unavailable` o `owner-changed`, la marca de tiempo de la última observación exitosa y un error concreto. Una observación con más de cinco segundos de antigüedad no está disponible incluso antes de que retorne una solicitud fallida. `omnitron backend status` utiliza el endpoint independiente de estado de control si no se puede leer el inventario de aplicaciones. Configuración → General de Console muestra la misma información de conexión y el PID del guardián de supervisión independiente; su barra de estado etiqueta los recuentos de aplicaciones retenidas como obsoletos y comprueba la accesibilidad del backend de forma independiente.

Cuando tanto el propietario como el backend contienen `df0cf685`, los sondeos rutinarios de estado y las comprobaciones de traspaso intercambian identidades de proceso, estado de salud y cursores de eventos. Una solicitud de la salida reciente de una aplicación lee su cola bajo demanda. Durante una actualización gradual, un par más antiguo continúa utilizando el inventario completo. El comando ordinario `omnitron logs` sigue leyendo los registros capturados, incluido el historial retenido.

El búfer acotado de observación en vivo del propietario retiene 10,000 eventos. No es el archivo durable de registros. Los pares de propietario y backend actualizados capturan registros completos de la aplicación en un diario privado de SQLite y luego confirman los ID exactos y el contenido solo después del commit en la base de datos y la proyección en archivo. `capture: legacy-owner` identifica la ruta volátil más antigua, cuyos mensajes de registro en vivo pueden truncarse a 4,096 caracteres; una actualización solo del backend no puede repararlo. Las observaciones en vivo no confirmadas pueden reproducirse después del reemplazo, y el desbordamiento del búfer sigue siendo un diagnóstico visible. Utiliza [estado de ingesta](./observability.md#interpreting-diagnostics) y los recibos de replicación para evaluar la entrega durable independientemente del búfer en vivo.

Los roles humanos de lector, operador y administrador, además de la identidad explícita de observador de malla, pueden leer el estado del backend. La activación de artefactos requiere el socket Unix local de administrador. Los administradores HTTP no pueden obtener esa dirección de control privada. Netron aplica la política de métodos para la identidad del llamante. La CLI local utiliza la identidad de administrador autorizada por el sistema operativo en el socket Unix. Console utiliza la cuenta con sesión iniciada en HTTP y WebSocket. Las rutas de artefactos ejecutables se aceptan únicamente a través de la interfaz administrativa local.

La topología local de aplicaciones permanece en el propietario. Los transportes públicos del backend se reconectan a través de una actualización. Los consumidores externos directos de servicios de aplicación expuestos en el transporte Netron anterior del daemon no se reenvían automáticamente al propietario; valida esas integraciones antes de habilitar la ejecución residente.

`OMNITRON_HOME=/absolute/instance` selecciona un directorio de estado de daemon aislado para pruebas o una instancia configurada por separado. Los contenedores de Console tienen un nombre específico de instancia y una etiqueta de propiedad; la instancia predeterminada conserva `omnitron-nginx`. Un contenedor heredado debe demostrar propiedad mediante su montaje de configuración antes de poder ser reemplazado o detenido. El apagado de una instancia sin Console habilitada nunca elimina un contenedor de Console. Las rutas de aplicación y la infraestructura de pila no se reasignan; siguen siendo necesarios puntos de escucha y configuración de infraestructura distintos. No cambies el `HOME` del shell para aislar un daemon.

## Actualizar una flota de backends gestionados {#upgrade-a-fleet-of-managed-backends}

Un controlador independiente puede distribuir y activar un backend de Omnitron en hasta
128 servidores Linux remotos registrados con supervisión independiente mediante systemd. Todos
los objetivos deben tener una clave de host SSH fijada, un propietario de ejecución saludable y un guardián
que anuncie `kernelHandoff@1`. El controlador actualiza los servidores en el orden
solicitado y verifica cada transferencia antes de contactar al siguiente servidor para la activación.
Los procesos de aplicación permanecen con su propietario existente.

La planificación de flota ejecuta el comando habitual `backend upgrade --check` del candidato en cada
nodo. Por lo tanto, la CLI, Console y una actualización local usan los mismos contratos de propietario,
ámbito de base de datos atestiguado y reglas de compatibilidad de migración. Un worker independiente
comprueba su registro SQLite; un controlador o un worker inscrito también comprueba el
registro PostgreSQL. Los metadatos de suma de comprobación compatibles requieren un guardián que pueda
verificarlos. Los cambios reales de esquema siguen requiriendo la transición de base de datos separada;
la flota no aplica migraciones ni elude un rechazo del guardián. El supervisor
vuelve a validar las identidades del candidato y en ejecución al aplicar el plan revisado.

En el caso de un guardián anterior, califique su transición en Linux nativo antes de la ventana
de mantenimiento. Ejecute el entorno de prueba del repositorio en un host nativo aislado o utilice el
flujo de trabajo **Qualify a managed backend handoff** con los commits completos en servicio y
candidato, así como la versión exacta de Node de destino. No se requiere publicación en GitHub ni en npm
para la calificación desde fuentes locales verificadas. El resultado debe identificar los
artefactos exactos y los roles de tiempo de ejecución evaluados; una prueba solo en contenedor no califica
la supervisión de servicios nativos. La prueba inicia una aplicación, reemplaza el guardián,
verifica la identidad del propietario y ejecuta una actualización de backend y su reversión mientras comprueba
las solicitudes y los registros de la aplicación.
El escenario nativo completo actualiza primero el guardián y luego verifica el reemplazo y la reversión del backend bajo ese guardián, la recuperación ante fallos y la reversión del guardián con un coordinador interrumpido. El escenario separado `--backend-only` conserva deliberadamente el guardián original y califica únicamente esa operación más acotada.

El mismo entorno de prueba nativo también califica un reemplazo de propietario de ejecución con
`--owner-roundtrip`. Verifica que el alcance revisado contenga exactamente su
aplicación privada de contador y ningún contenedor en propiedad, y luego utiliza la detención
habitual de la pila vinculada al resumen criptográfico. La misma operación funciona con el backend anterior conservado
y el candidato; este entorno de prueba no califica la extensión separada de retención de infraestructura.
Confirma el apagado limpio del propietario anterior, selecciona el candidato
mediante la CLI pública y reinicia servicios únicos del SO de prueba. La pila debe permanecer
detenida hasta un inicio explícito. El entorno de prueba repite la secuencia para la reversión,
compara exactamente el diario de migración existente y comprueba que todos los procesos
de prueba registrados hayan finalizado. El diario del productor se compara con las filas de registro duraderas de SQLite
en ambos cambios de propietario: las marcas de tiempo y el texto multilínea deben coincidir,
sin pérdidas ni duplicados. Cada servicio privado de propietario/guardián en Linux está limitado
a 2 GiB de memoria, una CPU y 128 tareas, incluidos sus descendientes.
Este escenario requiere una pausa de la aplicación en una instalación real;
una transferencia de backend exitosa no califica el reemplazo del propietario.

El propietario de ejecución, el guardián y el backend en servicio pueden usar tres tiempos de ejecución
diferentes. Observe cada rol de forma independiente y califique la combinación exacta con
`--initial-guardian` e `--initial-backend`; ambos toman por defecto el artefacto del propietario
si se omiten. La reversión restaura cada rol original. Por ejemplo, desde la raíz del
repositorio:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para probar una pila de desarrollo y una versión de aplicación fijada a través del
mismo reemplazo de propietario, añada `--application-sdk <installed-package>` y
`--application-sdk-commit <full-sha>` al comando. Tome el SHA de la
versión de aplicación revisada. Antes de crear los servicios, el entorno de prueba verifica el
nombre del paquete instalado, la marca de compilación limpia y el commit. El resultado registra el
commit del framework de aplicación junto con el commit del propietario de ejecución y el hash del
artefacto. Esto permite utilizar un SDK de aplicación publicado de forma independiente al controlador.

Utilice artefactos desechables sellados, compilados para el host y su versión exacta de Node.
El entorno de prueba usa datos de aplicación privados y trabajos únicos de launchd/systemd. Linux
requiere permisos para crear sus servicios de sistema aislados. La calificación nativa de GitHub
incluye el reemplazo y la reversión del propietario con las versiones anterior y
candidata seleccionadas; un propietario en servicio con versionado independiente sigue necesitando que se
compruebe su combinación exacta de roles antes de la activación.

Para un proyecto que necesite un controlador MASTER, utilice el mismo entorno de prueba con
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Este es un modo distinto de
`--owner-roundtrip` y `--backend-only`. El archivo JSON debe ser de su propiedad, un archivo regular,
con permisos 0600 y contener valores explícitos de `port` y `httpPort`. Prepare una base de datos
PostgreSQL de loopback separada y pase su URL como `OMNITRON_DATABASE_URL`.
El escenario exporta `managedMasterScenario(context)`, utiliza `context.createClient()`
para los servicios públicos, registra sus PID hijos con `context.track(...)` y devuelve
`{ success: true }` solo después de que pasen sus aserciones. El entorno de prueba común gestiona el
ciclo de vida nativo de propietario/guardián y la limpieza; el escenario no debe iniciar otro
demonio anónimo ni duplicar migraciones. Los entornos de bases de datos/almacenes externos siguen siendo
responsabilidad del invocador. Un `DOCKER_HOST` de Unix explícito se reenvía al
tiempo de ejecución nativo con los selectores de contexto/TLS de Docker en conflicto despejados.

Los archivos de unidad del SO del entorno de prueba se crean de forma exclusiva y se rastrean por identidad, contenido
y permisos. Un plan de guardián verificado autoriza únicamente su reemplazo exacto;
la limpieza rechaza cualquier archivo sustituido. Esto protege los servicios no relacionados incluso cuando
se interrumpe la configuración o la transición. Se trata de herramientas de calificación aisladas,
no de una vía alternativa de activación en producción.

Una sonda de disponibilidad fallida registra su fase de transición, los resultados y duraciones separados de HTTP y RPC del propietario, las identidades de proceso devueltas y el retardo del bucle de eventos del observador. Inspeccione `availability-probe-failed` en la salida de ejecución y `probe-failures.jsonl` en el directorio del entorno de prueba conservado. La aplicación también informa las escrituras lentas de la evidencia de registro esperada del entorno de prueba. `availability-final` y el archivo conservado `availability-summary.json` mantienen los recuentos de sondas incluso cuando falla una fase posterior. El coordinador interrumpido conserva su stdout, stderr y error terminal en `coordinator-result.json`; su presupuesto de punto de control de 180 segundos incluye la verificación completa de artefactos. Un fallo de un proceso hijo se informa de inmediato en lugar de reintentarse como comprobación de preparación. Los plazos de las sondas HTTP y RPC permanecen sin cambios. Un fallo de disponibilidad sigue rechazando la calificación incluso cuando las transiciones del ciclo de vida tienen éxito; la retención completa de registros es una comprobación independiente.
Utilice el [procedimiento de transición del guardián](#updating-the-guardian) para la
instalación única. La transferencia de flota comienza solo después de que el guardián soporte el
protocolo. El primer tiempo de ejecución de gestión debe instalarse mediante una vía nativa
calificada por separado, en lugar de pedir a un guardián anterior que realice una
transferencia de flota no soportada.

### Publicar el lote en el controlador {#publish-the-batch-to-the-controller}

Compile y califique el mismo commit limpio de Git para cada arquitectura Linux distinta y versión exacta de Node en la flota. Importe los directorios sellados bajo la cuenta de demonio del controlador. Un pipeline de lanzamiento puede realizar este paso una vez por variante. Varios servidores pueden reutilizar una misma compilación.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

El catálogo privado registra el commit de origen, la plataforma de destino y la versión de Node, el SHA-256 del entorno de ejecución, el SHA-256 del archivo comprimido y el recuento de bytes. Una importación repetida de la misma compilación es segura. Un entorno de ejecución diferente para el mismo commit y destino requiere resolver la discrepancia de compilación. El publicador puede admitir arquitecturas externas sin ejecutar el binario de Node contenido. Solo el publicador local puede proporcionar rutas del sistema de archivos.

El nodo receptor valida las entradas del archivo comprimido antes de la extracción y restaura los permisos de cada archivo regular validado antes de verificar el hash del entorno de ejecución sellado. Los bits de ejecución permanecen idénticos incluso cuando el servicio utiliza `umask 077`; el receptor no cambia la máscara global del proceso. Se rechazan los bits de modo especiales, las entradas con permiso de escritura para grupo u otros, los enlaces fuera de la estructura de archivo validada y los cambios de propiedad. La distribución no cambia el entorno de ejecución seleccionado ni inicia un backend.

### Distribuir, revisar y activar {#distribute-review-and-activate}

Para un despliegue canary seguido de producción, sustituya el commit real de 40 caracteres y los nombres de nodos registrados. Sin argumentos de nodo, el controlador selecciona todos los nodos remotos registrados en orden alfabético por nombre. El controlador local tiene su propio procedimiento de transferencia.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para un lote calificado en una ventana programada, se puede solicitar la distribución, calificación y activación desde un único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, el controlador empareja cada entorno de ejecución activo con una variante exacta del catálogo, lo transfiere a través de la conexión SSH inscrita y solicita a la instalación receptora que lo verifique y lo almacene. La preparación conserva la selección activa. Omita `--stage` para inspeccionar compilaciones ya instaladas mediante `omnitron backend install <runtime>`. Un solo destino bloqueado impide la activación de todo el plan. Un plan exitoso registra el artefacto exacto de reversión, el candidato, la revisión de selección actual (`preflightSelectionRevision`, impresa por `fleet rollout status` y mostrada en Console en **Detalles del propietario y de la reversión**), el PID del backend, el propietario y el inventario de aplicaciones. También vincula el resumen de configuración efectiva y los ID y revisiones exactos de las operaciones de respaldo. La CLI y Console muestran esos permisos de cancelación antes de aplicar; los archivos de respaldo completados se conservan. Si una transición del sistema Linux con esquema 5 no intentada se completó de forma independiente mediante una instalación directa, reconcíliela con `fleet rollout system-transition observe-external <inboxId> --review <sha256>` y retire una entrada de diario obsoleta `pending: 'prepare'` con `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

En Console, abra **Nodos → Actualizaciones gestionadas del backend → Planificar actualización**. Elija un commit del catálogo y seleccione los servidores en orden canary, o elija explícitamente **Todos los nodos remotos registrados**. Una selección vacía no autoriza a toda la flota. Habilite **Preparar desde el catálogo del controlador** si se requiere distribución. Revise los resultados por servidor y elija **Aplicar plan revisado**. El parámetro `?rollout=<plan-id>` de la URL de Nodos y `fleet rollout status <plan-id>` se refieren a la misma operación persistida. La CLI y Console muestran el estado general del lote y el resultado de cada destino. Si la preparación está bloqueada, inspeccione el destino afectado en Console o su `data.targets[].reason` en `omnitron --json fleet rollout status <plan-id>`. El motivo describe la comprobación fallida. Por ejemplo, si el guardián informa de una operación en curso, inspeccione esa operación antes de preparar un plan nuevo. El recibo original permanece disponible bajo su ID.

El panel avanzado del paquete de código fuente del espacio de trabajo informa de una operación heredada independiente. Después de cada transferencia exitosa, el controlador comprueba la disponibilidad de la aplicación y la identidad del propietario, y continúa con el siguiente servidor. Si su procedimiento de aceptación también requiere que avance una marca de agua de replicación, que tenga éxito una transacción pública o que un operador inspeccione el resultado, utilice un plan para el canary. Complete esa comprobación antes de enviar un segundo plan para los servidores restantes. Las sesiones administrativas pueden preparar, iniciar y reconciliar un despliegue. El acceso de lectura permite a los operadores y observadores seguir el progreso. Cada operación de servidor vuelve a comprobar la autoridad del administrador iniciador.

Una rotación saludable del grupo puede cambiar un PID o un resumen de inventario después de la calificación. Si el despacho no ha comenzado, cree un nuevo plan y revise sus nuevas identidades. Conserve el recibo original para auditoría. Un rechazo por obsolescencia no es evidencia de que haya ocurrido una activación o de que se haya ejecutado una reversión. Después del despacho, inspeccione el ID original. Haga seguimiento de una operación que aún esté en ejecución y reconcilie un resultado incierto antes de crear otro plan.

La recuperación automática sigue la concesión comprobada del controlador del sucesor y conserva la configuración revisada. Su lista de cancelación está vacía: la reversión no puede cancelar copias de seguridad iniciadas después de la revisión original. Un nuevo intento activo debe finalizar antes de que la reversión pueda drenarse. Los planes históricos sin admisión de respaldo revisada siguen siendo legibles, pero no pueden activarse; prepare un nuevo plan para el protocolo actual.

### Revertir un nodo aceptado {#reverse-an-accepted-node}

Revierta un destino saludable aceptado con éxito utilizando un nuevo ID de plan. Nombre exactamente un nodo y utilice su commit de origen completo anterior. Su entorno de ejecución retenido ya está instalado, por lo que debe omitir `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspeccione el JSON antes de aplicar. Confirme exactamente un destino listo y una identidad de propietario y un PID sin cambios. Su `previous` debe coincidir con el entorno de ejecución aceptado. Su `candidate` debe coincidir con el SHA-256 completo guardado para ese nodo en el recibo de avance. El JSON expone los hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Si la disponibilidad se ha degradado, detenga más actualizaciones e inspeccione la selección, el propietario y el inventario. Reconcilie primero un recibo incierto. La reconciliación observa el resultado sin revertirlo. Un plan de reversión rechazado requiere un procedimiento de recuperación cercado revisado por separado.

### Seguir un lote o recuperar una transferencia interrumpida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La planificación devuelve un ID mientras continúa la calificación. Con `--apply`, la CLI espera la calificación antes de enviar la identidad revisada. Utilice `--json` para automatización y `--request-id <uuid>` cuando un invocador necesite una planificación idempotente. El mismo ID vincula el commit solicitado, la selección de nodos y la opción de preparación. Cerrar un cliente después del envío deja el trabajo aceptado en el controlador.

En caso de fallo de activación, el controlador detiene el despacho a nodos posteriores y registra el resultado observado. Antes del despacho, un rechazo deja en su lugar al titular actual. Un destino `failed` puede describir un entorno de ejecución original, PID y revisión de selección sin cambios. Un destino `rolled-back` requiere evidencia de activación seguida del retorno al entorno de ejecución anterior fijado. Ver simplemente el artefacto anterior no demuestra una reversión.

Un candidato confirmado con disponibilidad fallida puede devolverse cuando el guardián aún verifica la propiedad. Los nodos previamente exitosos conservan sus versiones aceptadas. Por lo tanto, un lote puede estar en estado `failed` mientras que un destino anterior está en `succeeded` y los destinos posteriores nunca fueron despachados. La CLI y Console conservan estos resultados por destino, incluido el resultado autoritativo de reconciliación mientras no esté disponible una lectura de seguimiento.

Un recibo `uncertain` posterior al despacho bloquea un nuevo despliegue hasta que la reconciliación compruebe la evidencia en vivo. La reconciliación observa el nodo sin volver a reproducir la transferencia ni reparar una aplicación en mal estado. Si no se puede demostrar la identidad, la operación permanece incierta. Después de revisar un resultado terminal, cree un nuevo plan para los nodos restantes.

Los clústeres multicontrolador elegidos requieren cercado del lado del receptor entre líderes; este flujo de trabajo rechaza el despacho en esa configuración. Actualizar el propietario de ejecución, cambiar las versiones de Node o aplicar cambios de esquema requiere en cada caso una transición calificada por separado. El contenedor local de Console sigue el procedimiento de publicación de su controlador.

### Preservación del archivo de unidad de servicio {#service-unit-file-preservation}

La recuperación de systemd conserva el propietario y los bits de permisos del archivo de servicio revisado, incluso bajo una máscara umask de proceso restrictiva. Escribe un archivo regular temporal exclusivo, vacía su búfer a disco, vuelve a comprobar la identidad y el contenido originales, y luego reemplaza atómicamente el archivo y vacía el búfer de su directorio. Un enlace simbólico en cualquiera de las rutas o un cambio concurrente rechaza el reemplazo en lugar de seguir el enlace.
