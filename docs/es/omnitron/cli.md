---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Consulta comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión usan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración
se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un
daemon en funcionamiento.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión de código fuente en el índice de API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprobar un nodo en ejecución {#check-a-running-node}

Empieza con comprobaciones de solo lectura. Sustituye `edge` por un nombre de la lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Qué quieres saber | Dónde mirar |
| --- | --- |
| ¿Qué código emitió la solicitud? | La versión de la CLI pertenece a la máquina que ejecuta el comando, incluso para una solicitud remota. |
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, propietario y guardián. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿La observación es reciente? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una app en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos sangradas para ver sus nombres, estados y PID. Un guion indica que no se proporcionó ningún PID para esa fila. |
| ¿La app está lista para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y la versión. Un proceso en línea puede seguir esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o los procesos hijos. Trata `not reported` como falta de evidencia. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y las generaciones de aplicación devueltas.

## Inspeccionar un stack {#inspect-one-stack}

Elige una pregunta e introduce los nombres obtenidos de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador.
Ejecuta tú mismo el comando resultante contra el controlador correspondiente.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, empieza con una instantánea y luego espera dos observaciones saludables
de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede ponerse en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de la versión, el lanzamiento y la infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta un prerrequisito, [inspecciona los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo ámbito en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Entorno | Efecto |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | JSON legible por máquinas; suprime indicadores de carga y estilos |
| `--version` | Imprime la versión de la CLI |
| `--help` | Ayuda por comando |

Los comandos que admiten `--json` devuelven un resultado `{ "ok": true, "data": ... }`
en stdout; los errores usan `{ "ok": false, "error": ... }` en stderr. La salida legible por máquinas
es un contrato de acción explícito. Los comandos no compatibles rechazan el indicador **antes
de cargar o ejecutar su acción**, con salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Su operación puede haber
concluido: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones de registros grandes permanezcan completas
al canalizarse hacia otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del daemon** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Compilaciones del controlador** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admisión de versiones** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topología** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo de vida de aplicaciones** | `start`, `stop`, `restart`, `reload` |
| **Información** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalado** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [entrega del sistema Linux](./cluster.md#linux-system-delivery), [preparación del gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Despliegue** | `deploy app`, `deploy build`, `rollback` |
| **Infraestructura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Copias de seguridad** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones de dependencias
de arranque en SQLite privado sin iniciar aplicaciones. Requiere permisos de administrador,
usa procesos lectores separados acotados y devuelve fallos por aplicación mientras
conserva los últimos metadatos exitosos. Las lecturas del grafo siguen disponibles para los visualizadores.
Actualiza después de recompilar aplicaciones o dependencias; inspecciona las horas de origen y captura, así como
las advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras se ejecuta la versión anterior. Consulta
[preparación de versiones locales](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada.
`export` escribe JSON portátil; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese objetivo. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma
predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` sale con 2 cuando la integridad es
desconocida o no coincide. `up` y `down` directos requieren una instalación autónoma. Para un cambio de esquema de un controlador en clúster, usa el flujo de trabajo revisado de esquema de backend. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo del backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> --check` valida un candidato y un artefacto de reversión. Sin `--check`, reemplaza únicamente a un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado y puede reconciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pase `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no está disponible; `--check` nunca otorga control, escribe recibos ni inicia un backend. En una instalación administrada de usuario en macOS cuya fuente preparada restaurada publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`, ejecute `omnitron --json backend recover --certified-source --check` para inspeccionar el registro certificado y `omnitron --json backend recover --certified-source --review <sha256>` para autorizar la continuación de la misma versión sin combinarlo con un argumento de punto de control ni con otras marcas de recuperación. Pasar `--review` junto con un punto de control posicional se rechaza para que una inspección no pueda ejecutar la recuperación accidentalmente.

`omnitron backend install <sealed-runtime>` copia una versión verificada en el almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y cualquier activación sin finalizar. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; este confirma la selección una vez que está lista y conserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de administración independiente para recuperación. Si una actualización previa dejó el lanzador en una versión anterior, ejecute `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza el lanzador de forma atómica bajo el bloqueo de instalación. No selecciona un backend distinto ni reinicia servicios o aplicaciones, y rechaza cualquier activación sin finalizar. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los inicios y las transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instale el candidato y luego ejecute su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta, así como el alcance de la migración. Puede ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un worker supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los workers inscritos y las instalaciones sin un rol administrado comprobado comparan ambos registros. Las migraciones modificadas de worker requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece la compatibilidad del propietario activo; utilice `backend upgrade --check` para tomar esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen criptográfico de la configuración y los intentos de respaldo exactos. Al aplicar la actualización, solo se pueden cancelar esos intentos propios a través de sus revisiones del diario. El candidato aún valida el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` por separado es una inspección, no una aprobación persistente. Los planes de flota y de local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o reanuda manteniendo el propietario de ejecución y los procesos de aplicación. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo compartido de migración. Tras una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, verificando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan exacto aplicado para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos ajenas y las transiciones de esquema de nodos locales.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Verifica el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; no aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión ordinaria de infraestructura y puede rechazarla mientras otra operación siga sin resolverse.

Utilice la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados del propietario antes de drenar o delegar; un propietario incompatible requiere una transición planificada del propietario. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend los informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar vivos los procesos de aplicación. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el inicio ordinario rechaza un recibo anómalo del mismo arranque. Conserve la evidencia del fallo y prepare un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios del sistema de systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporcione cada PID registrado previo al fallo de aplicación, worker y descendiente como una lista separada por comas, incluidos los procesos que no sean de Node. El plan vincula los tiempos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando escribe únicamente registros privados de plan/sellado; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del propietario anterior hayan muerto, que ambos servicios configurados estén detenidos, que los grupos de propiedad observados estén vacíos, que cada tiempo de vida registrado haya terminado y que los sockets de ejecución estén ausentes del kernel. Las observaciones desconocidas o incompletas, o los cambios en la configuración, el diario, la sesión de arranque o el plan rechazan la recuperación. Solo se puede eliminar un socket de propietario obsoleto comprobado. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no cuentan con un aislamiento equivalente a cgroups: un proceso ya desvinculado y reasignado a otro padre que nunca se registró en esa cohorte no puede descubrirse de forma fiable. Incluya los descendientes registrados de forma independiente y audite el drenaje; no trate una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben completarse con éxito.

La barrera de arranque en macOS utiliza `kern.bootsessionuuid`, compartido con la inspección de tiempos de vida de procesos. El texto histórico de `kern.boottime` puede variar mientras el mismo kernel sigue en ejecución; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita una reconciliación explícita incluso cuando su texto difiere. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para el inicio normal. Las identidades de escritores de registros heredadas o malformadas permanecen sin confirmar mientras su PID esté vivo; los diagnósticos explican la incertidumbre y la recuperación solo continúa una vez que se establece la terminación nativa del proceso.

Un propietario de reemplazo compatible consume el acuse de recibo una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node conserva el descriptor de archivo bloqueado después de que el asistente finaliza; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro de consumo duradero también evita la repetición cuando falla la publicación final del acuse de recibo. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones contra otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y evidencia nativa nueva. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometa una reversión incondicional al binario anterior después de otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulte [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación nativa de artefactos. `omnitron runtime update`
se encarga de una transición revisada de la supervisión local, Console y las pilas registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits ejecutables y compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de pilas, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Indicar un digest también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni reproducir una operación |
| `omnitron runtime update recover <digest>` | Libera la admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de proceso |

Para consultar el progreso durante una actualización local, ejecuta `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el recibo incluso mientras el demonio está detenido o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicita `omnitron --json runtime update status <digest>`.

Ejecuta Xec desde un checkout limpio de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revisa el alcance devuelto, las condiciones de disponibilidad y las limitaciones de recuperación antes
de aplicarlo. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones enumeradas. Inspecciona
`pnpm exec xec update local-sync --status` después de una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya atiende el estado revisado,
usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un
runtime verificado para el mismo commit y productor nativo de Node; un checkout modificado requiere
una nueva preparación. En el checkout de desarrollo, también descubre la compilación
de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba del sistema de archivos
local al proceso de su destino verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la hora de cambio de cada entrada sin volver a leer los mismos contenidos. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un nuevo proceso o una copia distinta verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes juntos. La instalación vacía en disco
hasta 16 archivos regulares juntos y luego los directorios después de sus descendientes. Cada
fase espera su E/S admitida antes de devolver un fallo, y la instalación se publica solo
después de que la verificación y la durabilidad tengan éxito. Estos límites reducen el
trabajo en serie sin cambiar la admisión de copias de seguridad, estado en vivo o reversión.

En compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
recibo de instalación tan pronto como se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso separado reclama el directorio de
compilación temporal. Mantén el mismo `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación y cualquier error. Después de una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. El trabajador comprueba la identidad del
directorio y el bloqueo de compilación antes de la eliminación. El runtime instalado y el recibo
de actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura con respecto al trabajo en ejecución. Su plan nombra los intentos
exactos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar. Las restauraciones, los resultados
desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando la admisión; nunca se tratan como una cancelación exitosa.

El estado de salud de la aplicación preparada sigue siendo el umbral de aceptación durante la verificación
final. En `apply`, un estado de salud peor se rechaza antes de la admisión o de cambios en
los procesos; el plan revisado no se sustituye por una línea base más débil. La mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de la aplicación, la
configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Esto no hace que una rotación de trabajadores sea compatible con un plan anterior. Consulta
[límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. Al comparar su
intención de reinicio solo se excluyen las marcas de tiempo `loadedAt` del proyecto, de modo que recargar definiciones
idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa los roles, las aplicaciones, el estado de salud, los observadores de origen, las
definiciones de lanzamiento retenidas, Console y los contenedores nativos bajo un único plazo límite de 15 minutos.
Una observación de inicio o disponibilidad explícitamente pendiente puede estabilizarse dentro de ese
presupuesto. Una intención modificada o propiedad externa se rechaza de inmediato. Una lectura perdida o una
observación expirada registra `recovery-required` sin retirar automáticamente a un
candidato posiblemente saludable. Inspecciona el recibo y reconcilia el estado de servicio completo,
o solicita la recuperación; ninguna operación repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID reportado. El mismo motivo aparece en
`receipt.error` cuando inspeccionas la actualización sin conexión. Una observación de `console`
puede identificar una publicación pendiente de Console. Una observación de `applications` puede
nombrar la aplicación que espera una nueva generación de proceso.

Aplicar el digest revisado primero registra `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras la Console actual y las aplicaciones están atendiendo solicitudes. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El recibo registra cuándo
comenzó y terminó la asignación en `consoleAllocation.target`. Una vez que la Console
anterior libera su dirección, el controlador inicia ese mismo contenedor y lee su
sello de compilación sobre HTTP. Una respuesta de Docker perdida se reconcilia con el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original todavía posee el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y retiene el inicio de las aplicaciones. El mismo error puede bloquear la recuperación
en esta compilación. Inspecciona el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida sobre HTTP antes de programar la
recuperación asistida por el operador. Conserva el contenedor existente y su configuración
hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor posee el
nombre público después del apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a comprobar una asignación
lista conserva el momento en que estuvo lista por primera vez.

Al admitirse, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos
sin finalizar enumerados en el plan. Un intento que ya finalizó se observa sin volver a reproducirlo. Luego, el controlador
requiere un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo recibo de
actualización nativo antes de restaurar las programaciones y admitir efectos de copia de seguridad. Las programaciones
guardadas se reanudan después de persistir `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras se mantiene retenida, un único observador con ámbito vuelve a comprobar el
recibo después de un segundo. Nunca borra reclamos de copia de seguridad desconocidos ni reescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación perdida
deja `draining` en el recibo. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque de pilas revisado, a menos que cada pila
ya tenga la revisión exacta guardada de preservación de infraestructura. Instalar un nuevo
candidato no añade esta capacidad al runtime anterior. Para una instalación más antigua,
comprueba primero una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, vuelve a preparar `local-sync`.
El paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión del propietario.
Consulta [traspaso del backend](./backend-handoff.md) para conocer su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact` o `inspectRuntimeArtifact`
desde `@omnitron-dev/omnitron/runtime-artifact`. Este último devuelve una comprobación
`assertUnchanged()` para una instantánea verificada del sistema de archivos. Una instantánea modificada
invalida la prueba; no constituye una autorización duradera para ejecutar o activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona la pila de destino. Haz coincidir el ID de lanzamiento y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Verifica el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida privada. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado sobre esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` produce una definición vinculada al lanzamiento de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revisa sus bloqueadores antes de detener nada. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La reconciliación lee los recibos. Una respuesta ausente por sí sola no puede indicarte si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release`, el resumen `--manifest` y el `--node-id` originales. Esto comprueba las aplicaciones en ejecución sin iniciar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas después de que fallara un prerrequisito. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando correspondiente de administrador en Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica el host y la evidencia de reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador inactivo y su concesión. Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente
`omnitron.config.ts` en el directorio de trabajo actual o en cualquier
directorio superior.

| Opción                       | Efecto                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                 |
| `-p, --project <name>`       | Nombre inicial del proyecto (por defecto: detección automática desde CWD) |
| `-f, --foreground`           | Ejecuta el daemon adjunto al terminal o al supervisor |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker  |
| `--no-watch`                 | Desactiva la observación de archivos en todo el daemon |
| `--master`                   | Primera ejecución: configura como maestro en un clúster |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección opcional del maestro |
| `--webapp` / `--no-webapp`   | Activa o desactiva el inicio automático de la interfaz de consola |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y retorna sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon: detiene de forma ordenada cada proyecto, pila y
contenedor de infraestructura.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas, la capacidad configurada del compilador, los trabajos activos y en cola, y el soporte para publicación en almacén compartido. Usa `--json` en un pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Lista los trabajos del controlador, opcionalmente restringidos a un proyecto. Usa `--json` en un agente o cliente de CI.

### `omnitron release job` {#omnitron-release-job}

Lee un único trabajo por ID. Usa `--follow` para observar las fases hasta que se estabilice.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Cancela el trabajo en cola o en ejecución especificado. Otros proyectos conservan sus ranuras.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Comprueba la admisión para un proyecto, pila e ID de lanzamiento especificados. Esto utiliza el mismo método de solo lectura que el diálogo de despliegue de la Consola. El estado de salida es distinto de cero en caso de rechazo.

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon está activo. Código de salida `0` = activo, distinto de cero =
inactivo.

### `omnitron kill` {#omnitron-kill}

Fuerza la terminación del proceso del daemon. Úsalo solo cuando `down` no
responda.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente,
el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa
el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su
fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de aplicaciones tienen
responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes de propietario/backend sin detener procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión comprobado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par dedicado de systemd. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué informa |

La preparación asigna de forma predeterminada ambos roles al entorno de ejecución sellado seleccionado. `--owner-runtime`
selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable
nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala
con el mismo hash de propietario, el hash de backend seleccionado y el alcance de servicio después del apagado
revisado. Repite `service install --prepare` mientras esté detenido para revisar distintos
roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de
ejecución, alcance y servicios nativos; su entorno privado validado se conserva
con exactitud, incluidos los secretos ausentes en el shell actual. Los registros guardados no válidos
rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de
operación del entorno de ejecución y requiere procesos detenidos y servicios nativos inactivos; la mera ausencia de un
PID es insuficiente. No detiene servicios, no elige una alternativa ni
actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend usan `backend upgrade` y mantienen
el propietario actual.

| Plataforma | Qué se escribe |
| -------- | --------------- |
| macOS | LaunchAgent en `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidad de usuario systemd en `~/.config/systemd/user/omnitron-daemon.service` |

**Los reinicios son solo tras fallos**, por lo que `up` y `down` conservan su
significado. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un
fallo inesperado o un `SIGKILL` termina de forma anómala y se reinicia automáticamente
(`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure`
en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que `omnitron up`
bifurca — una sola ruta de código del daemon con dos lanzadores — y ese punto de
entrada mantiene una guarda de PID de instancia única, por lo que ambos nunca pueden
enlazar a la vez.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación desde código fuente actualiza sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquetes reparada se vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC informan éxito únicamente para aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o en curso antes de reintentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Preparar el hook de pnpm del espacio de trabajo consumidor y el archivo de bloqueo de distribución |
| `omnitron sdk dev [checkout]` | Seleccionar un SDK local y observar sus cambios; `--stack <name>` habilita la actualización de las aplicaciones locales observadas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compilar el SDK, iniciar un árbol de trabajo local detenido sobre infraestructura revisada y continuar observando. Añade `--no-watch` para una única ejecución. |
| `omnitron sdk status [--stack <name>]` | Verificar las importaciones y mostrar la fuente activa. Para un stack, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. Admite la opción global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Comprobar si la siguiente selección de desarrollo requiere una instantánea de recuperación. Omite `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeccionar un lanzamiento registrado del SDK frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisar los archivos actuales. `--review <digest>` acepta el estado revisado y conserva en el historial el intento incierto anterior. |
| `omnitron sdk registry` | Restaurar la instalación congelada del registro |
| `omnitron sdk vendored` | Restaurar los archivos del SDK confirmados en el repositorio y verificar la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaurar los bytes del SDK retenidos y los enlaces de dependencias sin recompilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina. El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y las aplicaciones fuente detenidas. Con `--stack`, también comprueba el stack local indicado. Rechaza sobrescribir ediciones no relacionadas o salidas cuya propiedad no se haya registrado antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces; no reinicia las aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status` y el estado del stack revisado antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas de compilación actuales de Turbo, el productor nativo de Node y los resúmenes de salida. Solo informa que la compilación está actualizada cuando coinciden con el punto de control de compilación guardado. Las fuentes o dependencias modificadas, una compilación incompleta o un punto de control anterior requieren ejecutar `sdk dev` para recompilar; la inspección nunca instala, compila ni reinicia aplicaciones.

La observación del SDK utiliza Xec Loader para supervisar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no admitidas o no acotadas producen un error explícito. Se detectan los guardados atómicos, se consolidan los cambios y las ediciones realizadas durante una compilación se procesan después. Las salidas generadas y las dependencias instaladas no provocan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa finalice.
Consulta [desarrollo local del SDK y despliegues desde el registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con múltiples stacks con nombre. Registra el repositorio una sola vez; las configuraciones en subdirectorios aportan stacks a ese propietario. Consulta [proyectos y stacks](./projects.md) para ver la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registrar un repositorio una sola vez |
| `omnitron project configuration list <project>` | Listar las fuentes de configuración propias |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importar cada stack de origen; la opción `--registration` conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaurar una fuente importada como un registro independiente sin reiniciar las aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite la opción global `--json` |
| `omnitron project list` (alias `proj list`) | Listar los proyectos registrados |
| `omnitron project remove <name>` | Anular el registro (no elimina archivos) |
| `omnitron project scan` | Escanear los arranques de las aplicaciones e informar sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores
habituales: `dev`, `staging`, `prod`). Los stacks delimitan los despliegues y
la infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuevo stack (`-t, --type local\|remote\|cluster`, por defecto `local`; `-a, --apps` nombres separados por comas o `all`, por defecto `all`) |
| `omnitron stack delete <project> <stack>` | Elimina un stack |
| `omnitron stack status <project> <stack>` | Estado por aplicación dentro del stack |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluyendo su ID de operación y cualquier ID de release |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Vista previa o confirmación de administrador de [observaciones de contenedores preservados](#revalidate-local). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Vista previa o confirmación de administrador de una [recarga Lua del gateway local](#reload-local-gateway) en un stack local en ejecución basado en árbol de trabajo con contenedores preservados. |
| `omnitron stack prepare-release <project> <stack> <release>` | Obtiene una release faltante del almacén configurado, comprueba la admisión de destino y prepara los archivos en un stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia el stack. Una release explícita se convierte en la selección local persistente. Los inicios posteriores la reutilizan. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia un stack local detenido desde su origen registrado y borra su selección de release. Los stacks exclusivos de release rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanuda la release retenida en los nodos tras una detención confirmada de clúster. Los resultados parciales o no confirmados finalizan con código distinto de cero. Inspecciona cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecciona cada destino con `--dry-run`. El modo predeterminado detiene aplicaciones y contenedores, conservando los volúmenes. Añade `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y la propiedad. Usa el mismo modo y resumen para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Muestra detalles de tiempo de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también desactiva la reanudación automática de aplicaciones
y preserva la release seleccionada. Un reinicio del backend o del propietario no vuelve a
iniciarlo; utiliza un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no pueda
confirmar la retención bloquea la preparación en lugar de recibir una alternativa destructiva.
Consulta [detenciones confirmadas de stacks](./projects.md#confirmed-stack-stops).

### Después de un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación retenida y una aprobación previa de inicio con preservación.

```bash
omnitron --json stack revalidate sample dev
```

Compara el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspecciona `data.launch` antes de decidir si confirmas.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pasa el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto vuelve a inspeccionar
los contenedores. Un contenedor de reemplazo o un cambio de propietario, configuración
o enlace de ingreso bloquea la confirmación. Ninguno de los dos pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una release ni ejecuta migraciones.

### Recargar un módulo Lua de gateway local {#reload-local-gateway}

En un stack local en ejecución basado en árbol de trabajo, de propiedad independiente y con un contenedor
de gateway preservado, un administrador puede revisar y recargar un único archivo
`lua/*.lua` existente (modo `0644`) modificado entre dos commits de Git distintos
de 40 caracteres, sin detener las aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde los objetos locales de Git, verifica que HEAD, el índice
de Git y los archivos montados en vivo coincidan con `--to`, valida los cuatro montajes de solo lectura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga previamente confirmada
solo espera la reconciliación del monitor) junto con un `digest` SHA-256 de 64 caracteres.
Confirma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

La recarga comprueba la configuración de OpenResty, registra un recibo de intención privado en
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envía una señal `HUP`,
espera a los workers de reemplazo bajo el mismo proceso maestro y renueva la aprobación de inicio
guardada únicamente cuando `launch` es `renew`. Si se pierde el acuse de recibo RPC
durante la confirmación, la CLI finaliza con código distinto de cero y `outcome: "unknown"` y no
reintenta automáticamente; inspecciona el stack y vuelve a generar la vista previa antes de realizar otra
acción.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una release retenida, inspecciona el inicio con preservación antes de ejecutarlo:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la detención revisada, utiliza el resumen devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión de la release y la evidencia de infraestructura nativa.
Omite el aprovisionamiento, la configuración inicial, las migraciones, las cargas estáticas y el aprovisionamiento
del entorno; cualquier discrepancia rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta instalada
puede invalidar el resumen anterior, lo que requiere una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma persistente la política de preservación. Un inicio
normal o un inicio automático no pueden sustituirla silenciosamente por una reconciliación. La opción explícita
`--infrastructure reconcile` es una operación de aprovisionamiento, configuración inicial y
migración que se revisa por separado. Consulta [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer los límites de responsabilidad.

Antes de un primer inicio o después de modificar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. El formato JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` significa que las comprobaciones de requisitos previos pasaron, posiblemente con
creaciones o descargas planificadas; `1` significa que se encontraron bloqueadores; `2` significa que la evidencia está incompleta
o que la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones
de base de datos ni el inicio de la aplicación. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada del contenedor, cambios de especificación,
estado de salud, disponibilidad de imágenes y volúmenes con nombre, montajes de enlace (`bind mounts`) y conflictos de puertos en el host.
Las comprobaciones en hosts de destino remotos permanecen explícitamente incompletas; `infra inspect` y
`node check` aportan evidencia complementaria. La configuración del proyecto es la configuración cargada por
el demonio; recárgala después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lee la configuración pública del host y los resúmenes de unidades para la release y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Certifica una configuración privada instalada y autoriza una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala las configuraciones de host revisadas utilizando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprueba las subdirecciones emitidas de la red principal de Monero frente a una cartera usando huellas con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack>` | Revisa la release y el destinatario de un stack detenido. Pasar el resumen devuelto a `--review` registra esa ubicación. |

Una decisión de ubicación identifica el destino. Verifica la salud en tiempo de ejecución y los datos de la aplicación después del lanzamiento. [Ciclo de vida de las releases](./releases.md)

## Ciclo de vida de las aplicaciones {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro, `omnitron watch suspend <app>` para pausarlo mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro ante futuros cambios.

Estos comandos aceptan un argumento `[app]`. Sin ninguna aplicación especificada,
operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` utilizan salida de texto en 0.4.9. Rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación con nombre a través del demonio en ejecución. Un inicio de toda la flota también puede iniciar un demonio detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recarga una aplicación supervisada con nombre, un proceso hijo a la vez. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre de aplicación completo como `omnitron start project/test/api` u `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de recargar el proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, start y restart aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede comunicarse con el demonio, finaliza con un error. Iniciar el demonio con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un demonio que responda. Start y stop informan un fallo de conexión con un código de salida distinto de cero. En 0.4.9, restart puede devolver el código de salida 0 después de informar que el demonio no está disponible; confirma el estado observado de la aplicación en lugar de confiar únicamente en ese código de salida. Si la conexión se interrumpe después de enviar la solicitud, inspecciona `omnitron list` antes de reintentar. Usa `omnitron down` para apagar el demonio de forma explícita.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste una
exclusión de la aplicación en un stack habilitado. Un inicio posterior del stack o una recuperación tras arranque
puede volver a iniciar esa aplicación. No utilices un recibo de detención exitoso como una
promesa de que un puerto o una identidad de carga de trabajo permanecerán disponibles para un reemplazo.
`stack stop` registra una intención persistente para **todo el stack**; no sustituye a
la exclusión de una aplicación mientras sus hermanas siguen activas. El
[contrato de propietario con alcance limitado](./backend-handoff.md#owner-compatibility) proporciona la
barrera de nivel inferior, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por proceso de la topología |
| `omnitron status` | Vista general de todo el daemon (aplicaciones, tiempo de actividad, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones del framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para el registro. |

Cancelar el aviso de sobrescritura con Ctrl+C conserva la configuración existente y sale con estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para una nueva [plantilla inicial de proyecto](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía paso a paso de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas hijas de `omnitron list`.** Cada fila con sangría es una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan algo que un solo número no puede.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios procesos y la fila muestra uno de sus PID, por lo que también imprime su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento difiere de lo que declara la topología, se muestra como `×1/2` en amarillo; `doctor` informa esa misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada contabiliza los reinicios de esa fila. El supervisor mantiene un recuento de reinicios por cada hijo, y un pool no es un hijo del supervisor, por lo que para una fila de pool la respuesta precisa es que no se rastrea. Mostrar `0` haría que «nunca reiniciado» y «no contabilizado» parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID muestra la fila, no el de la aplicación. Un hijo que se reinició hace una hora dentro de una aplicación que lleva una semana activa mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que **System** de Console. Un nodo con nombre se consulta a través de la malla autenticada. El JSON incluye el destino, los tiempos de recolección, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver los fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, todas las aplicaciones reportadas en línea y que no falte infraestructura ni nodos. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado de transporte deja el resultado sin confirmar. Inspecciona el stack y el historial de despliegues antes de repetir la solicitud.

## Supervisión {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián del backend. Consulta [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros en tiempo real. Omite `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite las entradas nuevas en tiempo real |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra mediante una expresión regular sobre el mensaje |
| `--file` | Lee desde los archivos de registro (respaldo automático cuando el daemon está desconectado) |
| `--node <name-or-id>` | Lee registros replicados desde un nodo remoto registrado; nunca recurre a archivos locales |

Usa el identificador completo de la aplicación para diagnósticos en producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o un prefijo de ID único a través del registro y utiliza el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file` son mutuamente excluyentes. Omite `--node` para la máquina local. La salida JSON registra el origen y el nodo; un resultado vacío no demuestra que no se haya producido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel TUI en vivo: aplicación de terminal que muestra el uso de CPU, RSS y los recuentos de reinicios por proceso en tiempo real. Sal con `q`.

### `omnitron health [app]` {#omnitron-health-app}

Informe de salud compuesto a partir de los indicadores de `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de los contadores actuales de CPU, memoria, latencia y RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud reportada por la aplicación, la disponibilidad declarada (readiness) y la conectividad HTTP/TCP. Un proceso activo o un HTTP 200 no pueden anular una comprobación fallida de la aplicación. Sin un nombre de aplicación, incluye todas las aplicaciones locales y la infraestructura declarada del stack.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto el modo legible para humanos como el modo JSON salen con estado 1 cuando alguna comprobación está degradada o no saludable; la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea Docker y SSH en hosts conocidos para detectar procesos gestionados por Omnitron que aún no están en el registro. Útil al migrar una flota existente.

## Escalamiento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar. El recuento debe ser un entero seguro positivo. Un pool fijo acepta desde 1 hasta su `maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado). Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto modifica la composición en tiempo de ejecución hasta el reinicio. No reescribe la configuración de la aplicación; al reiniciar se restaura el tamaño declarado y el escalamiento automático permanece activo. El resultado informa el recuento observado del pool seleccionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` devuelve la solicitud, la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota el tiempo de espera o se desconoce su resultado, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud sin modificar la aplicación. Actualizar únicamente el backend no agrega esta capacidad a un propietario en ejecución.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una pasada por toda la instalación, informando los problemas junto con la evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del daemon, porque un daemon cuyo esquema haya desaparecido sigue respondiendo a las RPC perfectamente.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que proviene, por lo que esta tabla corresponde a la misma lista que utiliza la salida:

| Área | Qué inspecciona |
| ---- | --------------- |
| `daemon` | Si responde, con qué rapidez, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que reclaman frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de Linux RAID o NVMe. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, su estado de salud, sus puertos publicados y contenedores desvinculados del stack |
| `db` | Accesibilidad, las tablas que necesita el daemon, migraciones pendientes y si una tabla está inflada en lugar de simplemente ser grande |
| `build` | Archivos fuente más recientes que su salida de compilación, fuentes nunca compiladas y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si se está sirviendo la consola y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición dominante sin que un único mensaje lo sea; líneas almacenadas por duplicado; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede dispararse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible desde fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, de modo que una omisión nunca sea silenciosa |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (ver más abajo) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que funciona como puerta de validación en CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inalcanzable deja fuera cinco comprobaciones y un daemon que no responde deja fuera siete. Sin esa sección, una omisión silenciosa y un resultado limpio se imprimirían igual, y apuntan al operador en direcciones opuestas.

En `--json` la misma distinción se representa mediante dos campos:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` significa «no se encontró nada»; `complete` significa «se examinó todo». Una validación que solo lea `ok` no puede distinguir una instalación saludable de una no examinada.

Los hallazgos llevan un `id` estable: `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, etcétera. Una entrada de `skipped` indica el identificador bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo: el daemon se niega a iniciarse con una configuración que no puede cargar, en lugar de iniciarse sin aplicaciones, por lo que este hallazgo es lo que te habría indicado un `omnitron up` fallido en el directorio de ese proyecto. La comprobación lee los archivos en lugar de consultar al daemon, porque un daemon que conserva una configuración cargada hace horas no puede saber si el archivo fue editado desde entonces.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico profundo para una aplicación: servicios expuestos, desglose de memoria y solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderiza el grafo de dependencias de DI en vivo en lugar de memoria y servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (por defecto `mermaid`) |
| `--focus <token>` | Restringe el grafo a un token y su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (por defecto `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando tienen apariencia de JSON; de lo contrario, se interpretan como cadenas.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (después de combinar las anulaciones de proyecto, stack y por aplicación).

## Daemons remotos {#remote-daemons}

Usa las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Elimina del registro |
| `omnitron remote list` | Lista los remotos registrados |
| `omnitron remote status <alias>` | Inspecciona roles en ejecución, observaciones del propietario y procesos de aplicación |

## Operaciones de flota {#fleet-operations}

Agrega información de todos los remotos (y del daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |

Para un sistema Linux registrado, sigue [entrega y transición](./cluster.md#linux-system-delivery).
Para los recursos de aplicaciones, consulta [preparación y publicación del gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, vigencia del lease, época y operaciones protegidas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Libera el lease actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la configuración del daemon.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacena un secreto mediante entrada oculta en terminal o stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Lee un secreto descifrado |
| `omnitron secret list` | Lista todas las claves (con los valores ocultos) |
| `omnitron secret delete <key>` | Elimina un secreto |

El demonio almacena un sobre cifrado en su almacén de estado SQLite; el anterior
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un demonio en ejecución
es propietario de las escrituras en la bóveda. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omite el valor para introducirlo sin eco en una terminal, o proporciónalo desde una
fuente segura por stdin. La entrada está limitada a 64 KiB; se elimina un salto de línea LF o CRLF final.
Se rechazan la entrada vacía y las fuentes posicionales/`--stdin` en conflicto. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los argumentos
del proceso pueden exponerlos. `secret get` imprime deliberadamente el valor; úsalo
solo cuando esa salida sea intencionada.

Mantén las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No incluyas credenciales en archivos fuente,
paquetes frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña de la bóveda, las copias de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través
del canal stdin SSH de Xec, en lugar de incrustar credenciales en los argumentos de los comandos.
El lease de despliegue existente sigue acotando esas operaciones. La configuración del nodo
se materializa en archivos privados (0600) para que las aplicaciones puedan reiniciarse con independencia
del controlador; un administrador de ese host puede leerla. La salida de la migración
utiliza el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
los valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspecciona su registro antes de decidir si ejecutarlas de nuevo.

## Despliegue {#deployment}

### Despliegue y reversión de stacks {#stack-deployment-and-rollback}

Despliega una release compilada con `omnitron stack start <project> <stack> --release <id>`.
Volver a una release anterior utiliza ese mismo flujo de trabajo con el ID anterior
revisado. Siguen aplicándose la admisión, las comprobaciones de transferencia aplicables y la disponibilidad. Para un stack local, consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para la preparación, el cambio controlado y la reversión.

`omnitron deploy app` y `omnitron rollback` son rechazos conservados: terminan con un
código distinto de cero sin modificar las aplicaciones. Su antigua ruta por aplicación podía reiniciar
el código actual, pero no podía instalar una versión solicitada ni restaurar un artefacto
anterior. Las mutaciones RPC correspondientes también rechazan la operación antes de realizar
cambios en la base de datos o en los procesos. Aceptar una etiqueta de estrategia en un registro histórico no implica un despliegue rolling, blue-green ni canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin distribuirlo ni iniciarlo. Para compilar una release
con commits de origen, manifiestos y compuertas de validación, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Muestra las direcciones onion del servicio oculto de Tor para el stack en
ejecución. Comando de nivel superior; sin opciones.

## Infraestructura {#infrastructure}

Gestiona contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona e inicia todos los servicios de infraestructura |
| `omnitron infra down` | Elimina los contenedores pertenecientes a la configuración independiente actual y conserva sus volúmenes. La opción heredada `--volumes` es rechazada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecciona este host o resuelve un stack registrado y muestra sus contenedores locales u observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Consulta los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre el shell de PostgreSQL del stack local o ejecuta SQL una sola vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre el shell de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--dry-run]` | En un ecosistema independiente, resuelve las aplicaciones seleccionadas a scripts de migración de paquetes y ejecuta cada paquete una vez en orden de dependencias. Previsualiza los paquetes con `--dry-run`. Un script con fallo detiene la secuencia e identifica su aplicación. |
| `omnitron infra reset --yes` | Recrea los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utiliza el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo de ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización de Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida una definición JSON y su grafo de dependencias sin conexión. |
| `omnitron pipeline list` | Lista todos los pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definición JSON o reemplaza su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lee la revisión actual y la envía para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspecciona pasos, intentos, estado y, opcionalmente, la salida conservada |
| `omnitron pipeline cancel <runId>` | Solicita la cancelación y espera a la ejecución propia |

Todos los métodos RPC de pipeline requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulta [Automatización de Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos o, sin argumentos, de cada base de datos de pila aprovisionada localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido de objetos actual de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de una pila |
| `omnitron backup full` | Recorre las bases de datos de la pila, los buckets de MinIO declarados, las claves de Tor y el estado del daemon en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, pila, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, `all` bases de datos o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configure una
[exclusión de base de datos programada](./configuration.md#scheduled-database-exclusions)
en el daemon propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles solo para copia de seguridad manual. Su salida JSON incluye
`scheduledDatabaseExclusions` cargado y `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Utilice el proyecto y la pila explícitos para las copias de seguridad de recursos. La infraestructura conservada
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El daemon verifica
la propiedad del contenedor y usa su ID inmutable. El índice de archivos registra el
proyecto, la pila y el bucket; una restauración rechaza un origen no disponible en lugar de
elegir otra pila. Los archivos heredados sin metadatos de origen requieren exactamente
un destino local elegible. Los archivos de objetos heredados hacen referencia al bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

La creación y la restauración requieren un administrador. Los clientes de CLI y Console comparten el
contrato de Netron `OmnitronBackups`; `createArtifactBackup` acepta
`{ project, stack, kind: 'storage-objects', bucket }` o
`{ project, stack, kind: 'tor-keys' }`.

Una pasada `full` informa cada destino de forma independiente, incluidos los inventarios de buckets
no declarados y los fallos. Cubre los recursos aprovisionados en el daemon receptor;
no contacta automáticamente con daemons remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados de la pila. La captura explícita de artefactos puede nombrar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos se transmite por flujo continuo a través del pipeline de copias de seguridad compartido con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en
los argumentos de comandos del host. Una instantánea se publica solo después de la transferencia y la validación
del archivo. Los cambios de inventario durante la copia, los nombres de objetos no admitidos y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Ponga en reposo los escritores cuando se requiera coherencia de aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilie el destino antes de reanudar los escritores.

Los volcados de bases de datos usan un archivo de preparación privado y un único plazo límite para el proceso local,
la compresión, la escritura de archivos y la publicación. El presupuesto predeterminado de transferencia de base de datos es de
30 minutos por volcado o restauración. Configúrelo en cada daemon, como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si la publicación
o la indexación no pueden confirmarse, se conserva un destino completo y el error
indica el archivo y la incertidumbre. Inspeccione esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite confirme de forma duradera
la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o un
fallo en la eliminación del archivo conserva el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un código de salida
de la CLI distinto de cero. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen la ausencia de datos de diagnóstico de un índice vacío y siguen
mostrando las pilas sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada
que haya fallado previamente permanece como advertencia en una consulta de estado por lo demás exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de base de datos junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos de inicio personales de `psql` y se detienen en el primer error
de SQL. Ni un error de SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantenga los escritores detenidos e
inspeccione el destino antes de decidir si restaurar de nuevo o recuperar de
otra manera.

La salida de un cliente local de Docker no demuestra que su comando dentro del contenedor se haya
detenido. El pipeline informa la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este daemon;
las transferencias de S3 y los archivos de Tor tienen límites separados. Las anulaciones por base de datos y la
terminación verificada de ejecución dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operaciones
`OmnitronBackups` existente. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos de CLI separado.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista los intentos de copia de seguridad y restauración sin finalizar. Con un UUID completo,
lee ese intento, incluido su historial terminal. La inspección es de solo lectura.
La cancelación y la reconciliación requieren un administrador y la revisión exacta
que se inspeccionó. Una revisión obsoleta falla sin obtener una más reciente ni
repetir la acción.

`reconcile` observa la misma ejecución; nunca repite un volcado ni una restauración.
`cancel` solicita al propietario detener ese intento y espera su confirmación acotada.
Una reconciliación exitosa puede devolver una copia de seguridad **fallida** (`failed`): eso significa que se confirmó
su ejecución detenida, no que se haya creado un archivo. Un resultado sin finalizar o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo
completo en el error JSON. Un intento sin revisar conserva su reclamo sobre el recurso. Ninguno de los dos comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos vencida lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lea su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución terminó. Un recibo `unknown` significa que el plazo límite
transcurrió y la ejecución aún necesita reconciliación. El UUID de la operación vincula el
recibo con el diagnóstico del daemon junto con la fase de transferencia y el recuento de bytes
del archivo. En compilaciones anteriores, busque la pasada programada coincidente o el error del daemon
cuando un recibo solo informe `BACKUP_FAILED`.

### Revisar una copia de seguridad desconocida {#backup-unknown-review}

**Disponible desde Omnitron 0.4.13.** Cuando la reconciliación del ejecutor no puede establecer el
resultado de una copia de seguridad de base de datos, un administrador puede usar `omnitron backup acknowledge`
para permitir una nueva copia de seguridad sin afirmar que la anterior tuvo éxito, falló o se detuvo:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

El comando registra el actor autenticado, el motivo, la marca de tiempo y la revisión
revisada en el recibo original. Su estado sigue siendo `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación sin resolver
permanecen intactos. El ID de operación anterior no puede ejecutarse de nuevo. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución anterior se ha detenido o está ausente.
El controlador rechaza la revisión mientras aún posee el intento o está preparando un
traspaso de entorno de ejecución. `backup operations` sigue mostrando los intentos desconocidos revisados.

Un código de salida cero confirma únicamente que la revisión quedó confirmada. Tras una respuesta
interrumpida, inspeccione el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la reconciliación conservan sus propias comprobaciones de resultado.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios gestionados se detengan mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y la evidencia nativa de procesos, y un entorno de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepare
la ventana de mantenimiento y la reversión antes de usar esta vía; el comando normal en línea
no requiere ningún apagado en un controlador compatible.

Una vez registrada una revisión, la selección del entorno de ejecución, el reemplazo del backend y la recuperación
rechazan un controlador que no pueda conservar su historial y su restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del daemon; no se ejecutan mientras el daemon está inactivo.
La captura activa, la restauración y la retención programada bloquean el traspaso del backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a armar las programaciones persistidas.

Omnitron 0.4.9 también aísla las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que la eliminación de archivos grandes no detiene
el RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes siguen siendo independientes. Una eliminación se confirma solo después de eliminar sus archivos y
su entrada del índice. En caso de fallo, inspeccione el ID informado antes de reintentar:
es posible que los archivos ya estén ausentes mientras el índice conserva una limpieza inconclusa.
Listar nunca finaliza esa eliminación de forma implícita.

## Kubernetes {#kubernetes}

| Comando | Efecto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista los pods de Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala un despliegue |

## Nodos (máquinas de infraestructura) {#nodes-infrastructure-machines}

Registra máquinas físicas o virtuales para operaciones de flota y
despliegues remotos. A diferencia de `remote daemons`, los nodos son objetivos
SSH que pueden o no ejecutar un demonio.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta las opciones a continuación) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Pone en cola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker inscrito. Requiere un administrador. |

Usa `omnitron --json node list` para automatización de flotas. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene observaciones. El mismo comando funciona con controladores más antiguos.

Para la autenticación con clave SSH, el registro de nodos conserva una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, puerto o cuenta SSH de un nodo requiere una elección explícita de credenciales. Las claves en línea existentes se trasladan al almacén (vault) durante el inicio. Si el almacén no está disponible, se conserva la credencial original para su recuperación y el controlador informa la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las
muestras retenidas en el origen con PostgreSQL utilizando la marca de tiempo original,
el valor y las etiquetas normalizadas. Las muestras coincidentes se reutilizan; las
muestras faltantes se restauran mediante la transacción de almacenamiento durable de
Titan. El origen acepta la prueba solo después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tiene el valor predeterminado `1` y acepta `1..2000`; una página contiene
como máximo 256 entradas y 2 MiB. La salida JSON incluye conteos, filas de origen sin
resolver y un objeto `continuation`. Reanuda su `after`, `through` y `epoch` usando
`--after`, `--through` y `--epoch`. Tras un acuse de recibo fallido, vuelve a intentar
con el mismo cursor. Repetir una reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo más antiguo sin entradas
no verificadas responde sin realizar operaciones (no-op). Para un nodo más antiguo con
brechas, prepara una actualización compatible o un worker de mantenimiento revisado; el
comando no ejecuta código SSH de forma silenciosa. Consulta la [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Opciones de `omnitron node add` {#omnitron-node-add-flags}

| Opción | Obligatorio | Valor predeterminado |
| ---- | -------- | ------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Solicitud oculta en terminal, o lectura desde una tubería (pipe) |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, una terminal interactiva muestra un indicador enmascarado:
**Enter** envía la contraseña o frase de paso de la clave, y **Ctrl+C** cancela sin
modificar el nodo. Una tubería se lee hasta EOF; se elimina un LF/CRLF final, mientras
que los espacios se conservan. La entrada está limitada a 64 KiB. Los secretos nunca son
argumentos de línea de comandos.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

En `node update`, el secreto pertenece al método de autenticación registrado del nodo a
menos que `--ssh-auth` lo cambie explícitamente. De este modo, un nodo existente
autenticado por clave recibe la frase de paso de una clave sin necesidad de repetir
`--ssh-auth key`.

## Webapp (interfaz de consola) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene la Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el demonio.
Start utiliza el socket de administrador local del demonio en servicio y sus puertos y
política de publicación configurados. Status y stop inspeccionan Docker de forma
independiente, por lo que un backend con fallos no impide detener su Console. Una
actualización de entorno de ejecución activa y revisada reserva los cambios de Console
hasta que su recibo alcance un estado terminal. Estas operaciones locales de ciclo de
vida utilizan bloqueos nativos de macOS/Linux.

Los cinco comandos admiten el indicador global `--json`. La salida de build incluye
`distPath` y `durationMs`; se captura la salida del subproceso del compilador. Start
informa los valores observados `running`, `healthy`, `port`, `url` y `autoStart`; stop
informa `stopped` y `autoStart`. Un `autoStart` nulo significa que no existía ninguna
configuración de demonio guardada para actualizar. Open espera al lanzador del navegador
del sistema e informa `browserOpened` y si inició primero la Console.

Los errores de ciclo de vida distinguen `outcome: "not-started"` (por ejemplo, el
demonio está ausente), `"unknown"` (la operación del contenedor falló y pudo haber
realizado cambios parciales) y `"applied"` (la acción de Console se completó, pero falló
un paso posterior, como abrir el navegador del sistema). Un resultado applied no
constituye una reversión (rollback). Inspecciona `omnitron --json webapp status` antes
de volver a intentarlo.


## Base de conocimientos (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimientos |
| `omnitron kb status` | Estado y estadísticas del índice de la KB |
| `omnitron kb query <question>` | Prueba una consulta contra la KB |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ---- | ------- |
| `0`  | Éxito |
| `1`  | Fallo general (error de RPC, error de configuración, etc.) |
| `2`  | Demonio no accesible |
| `3`  | Error de autorización |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline
de CI o de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — canaliza la salida hacia jq para cualquier
  comprobación automatizable mediante scripts.
- **`omnitron logs my-app -f --grep error`** — acota el seguimiento continuo a un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — ten en cuenta la cadena JSON
  entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar lo que ya se está ejecutando evita
  inicios dobles accidentales.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la salida con
  formato visual; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits de proyecto y de
entorno de ejecución. Consulta [Lanzamientos y verificación](./releases.md) para ver los
comandos de compilación, atestación, transferencia de almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales de los stacks, la
accesibilidad de los nodos y el recuento de aplicaciones junto con sus últimos
despliegues registrados. `--json` incluye la misma evidencia. El código de salida `2`
señala una respuesta incompleta, incluida una identidad de lanzamiento actual no
informada; no debe interpretarse como «nada desplegado». `release list` y `show`
describen artefactos del controlador e historial de auditoría, no una afirmación de que
esos artefactos se estén ejecutando actualmente.

`omnitron release status <project> --inspect-installed` agrega una inspección explícita
de solo lectura de los archivos retenidos, el bootstrap y la compilación de framework
informada de cada stack. No reinicia aplicaciones ni modifica su evidencia de
lanzamiento. El SHA-256 del archivo y la cantidad de bytes identifican cada lanzamiento
coincidente del catálogo; las modificaciones, las coincidencias ambiguas y los backends
de nodos no disponibles permanecen visibles. JSON mantiene estos resultados en
`installed`, separados de los recibos de lanzamiento verificados y del historial de
auditoría. Un bootstrap coincidente es una comprobación parcial, no una prueba de todo
el código instalado o cargado. La operación está disponible para visores (viewers) y
está acotada por límites de nodos, archivos y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y almacena su contraseña generada en el almacén; `--show` y `--census` la inspeccionan. `--remove` requiere el ID de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee de forma predeterminada el bloqueo de mantenimiento de la pasarela (gateway). `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación nombrada en un demonio remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones selladas de Linux bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y resúmenes (digests). Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la calificación. `--stage` distribuye las compilaciones coincidentes del catálogo. `--apply` envía el plan después de que cada nodo califique. `--wait` sigue la calificación o la activación. Usa `--request-id <uuid>` para envíos idempotentes. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización revisada del backend administrado en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id>` | Comprueba un resultado incierto frente a la evidencia actual del nodo. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo sucio requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto del almacén sin imprimir su valor. `--bytes` acepta 16–1024, valor predeterminado 32; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves del almacén sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC emparejada y un valor de autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Las claves de configuración de credenciales son rechazadas. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines las dos opciones de cursor. `--limit` acepta 1–500, valor predeterminado 50. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers`
realiza un censo, `--leftovers rehearse` previsualiza la eliminación en transacciones
revertidas y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el
censo y la política del proyecto antes de aplicar la limpieza.

Los recibos de los planes de flota exponen el campo `backupOperations` de cada objetivo.
La CLI y Console muestran sus ID, revisiones y recursos antes de aplicar el plan. Los
archivos completados siguen estando disponibles. Un intento finalizado no requiere
cancelación; los intentos activos nuevos o modificados requieren una nueva revisión. La
reversión automática no tiene permiso para cancelar copias de seguridad iniciadas después
de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere la activación de un paquete a partir de su recibo. Use el recibo generado por la operación correspondiente; la recuperación no es una nueva versión ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a los stacks de aplicaciones. `status` lee la generación configurada y la observada; `recover` recupera una publicación interrumpida. Las operaciones basadas en manifiestos usan la generación esperada para comprobaciones compare-and-swap, de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente. Consulte `omnitron infra ingress --help` para ver las operaciones disponibles y proporcione el manifiesto JSON perteneciente al host y al propietario previstos.

Para una ventana de mantenimiento controlada, conserve los dominios, TLS y puertos reservados del propietario y use `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta. Valide y aplique antes de modificar sus servicios o montajes estáticos. HTTPS devuelve `503`, `Retry-After: 60` y `Cache-Control: no-store`; los demás propietarios mantienen sus rutas. Conserve la generación anterior y la revisión del propietario de mantenimiento para `infra ingress restore`. Abra el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad. Restaurar el ingress cambia el enrutamiento, no los procesos de la aplicación ni los datos. El mantenimiento persiste entre reinicios del daemon hasta que se realice una publicación o restauración explícita.

## Acceso a Console y SSH interactivo {#console-access-and-interactive-ssh}

`omnitron access` y `omnitron terminal` usan los mismos servicios y políticas que Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Consulte [Acceso a Console](./access.md) para ver la introducción de contraseñas, la paginación de cuentas y los cambios atómicos de rol. Consulte [Espacio de trabajo SSH](./terminal.md) para ver las fijaciones de host verificadas de forma independiente, la propiedad de sesiones y la desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporcione `--key-file` y `--output` para escribir la inscripción firmada pública. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o stdin |
| `omnitron access role` | Cambio de rol compare-and-swap y revocación de sesiones |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en una huella digital de host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este llamador |
| `omnitron terminal close` | Cierra una terminal propia |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones comprobadas usan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulte [Espacio de trabajo de archivos](./files.md) para ver las opciones, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado del stack incluye un `stopOperation` duradero con confirmación por nodo. Una respuesta perdida no queda confirmada y la CLI finaliza con error hasta que cada nodo requerido confirme la detención. Consulte [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops) para ver los reintentos, los enlaces de asignación existentes y los requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
