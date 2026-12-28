---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Consulte comandos por tarea, inspeccione qué autoriza una revisión y encuentre la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión utilizan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración
y migración se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden
ejecutarse sin un daemon en ejecución.

Utilice `omnitron <group> <command> --help` para consultar las opciones en su instalación. Esta página sigue la [revisión de origen en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprobar un nodo en ejecución {#check-a-running-node}

Comience con comprobaciones de solo lectura. Reemplace `edge` por un nombre de la lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Qué desea saber | Dónde mirar |
| --- | --- |
| ¿Qué código emitió la solicitud? | La versión de la CLI pertenece a la máquina que ejecuta el comando, incluso para una solicitud remota. |
| ¿Se actualizó todo el nodo? | Compare el paquete y el commit de Git en cada fila de backend, propietario y guardián. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿Es reciente la observación? | Compruebe **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplíe su terminal y lea las filas de procesos sangradas para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está la aplicación lista para atender solicitudes? | Utilice `omnitron stack status <project> <stack>` para confirmar el estado de salud y el lanzamiento. Un proceso en línea puede seguir esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o los procesos secundarios. Trate `not reported` como evidencia faltante. Para automatización, solicite `omnitron --json remote status edge` e inspeccione los roles y las generaciones de aplicaciones devueltos.

## Inspeccionar un stack {#inspect-one-stack}

Elija una pregunta e introduzca los nombres de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen
en su navegador. Ejecute usted mismo el comando resultante contra el controlador correspondiente.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comience con una instantánea y luego espere dos observaciones
saludables de los mismos procesos. Cambie `reports` y `dev` por su proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia del lanzamiento, el arranque y la infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta un requisito previo, [inspeccione los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compare la operación
con el [registro de despliegue](#trace-a-deployment). También puede
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime los indicadores de progreso y el estilo |
| `--version`                               | Imprime la versión de la CLI                                             |
| `--help`                                  | Ayuda por comando                                                        |

Los comandos que admiten `--json` devuelven un resultado `{ "ok": true, "data": ... }`
en stdout; los errores utilizan `{ "ok": false, "error": ... }` en stderr. La salida
legible por máquina es un contrato de acción explícito. Los comandos no compatibles
rechazan la bandera **antes de cargar o ejecutar su acción**, con código de salida `2`,
código `JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la operación
para luego reclamar por su salida. Esto también se aplica a `OMNITRON_OUTPUT=json`,
comandos anidados y alias.

Un comando JSON declarado que finaliza sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Su operación puede haberse
completado: inspeccione el estado antes de reintentar. Los comandos finitos validan
su salida y vacían stdout y stderr antes de salir, de modo que las exportaciones de
registros grandes permanezcan completas cuando se canalizan a otro proceso.
Compruebe tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del daemon** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Actualizaciones locales del tiempo de ejecución** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisión del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Compilaciones y lanzamientos del controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisión de lanzamientos** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topología** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de aplicaciones y vigilancia** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Información y sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalado** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [entrega del sistema Linux](./cluster.md#linux-system-delivery), [preparación de puerta de enlace](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Despliegue** | `deploy [project]`, `deploy build` |
| **Infraestructura e ingreso** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Copias de seguridad** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso y archivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH y Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimientos** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones
de dependencias de arranque en SQLite privado sin iniciar aplicaciones. Requiere permisos
de administrador, utiliza procesos lectores independientes acotados y devuelve fallos por
aplicación mientras conserva los últimos metadatos correctos. Las lecturas de grafos siguen
estando disponibles para los observadores. Actualice después de recompilar aplicaciones o
dependencias; inspeccione los tiempos de origen/captura y las advertencias de cobertura
con `project topology` o `topology show`.

Utilice `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras el lanzamiento anterior sigue en ejecución.
Consulte [preparación de lanzamiento local](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y
observada. `export` escribe JSON portátil; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese destino. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulte [revisión de topología, permisos y límites](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` utiliza `omnitron.migrations.ts` por
defecto. `--config` selecciona una configuración; `--daemon` selecciona explícitamente
la base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un
prefijo y `down --steps N` revierte un sufijo. `verify` finaliza con código 2 cuando la
integridad es desconocida o no coincide. `up` y `down` directos requieren una instalación
independiente. Para un cambio de esquema del controlador en clúster, utilice el flujo de
trabajo revisado del esquema del backend. Consulte [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo de backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> --check` valida un artefacto candidato y uno de reversión. Sin `--check`, solo reemplaza un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado y puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pase `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no esté disponible; `--check` nunca otorga control, escribe recibos ni inicia un backend. En el caso de una instalación de usuario gestionada en macOS cuyo origen preparado restaurado publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`, ejecute `omnitron --json backend recover --certified-source --check` para inspeccionar el registro certificado y `omnitron --json backend recover --certified-source --review <sha256>` para autorizar la continuación de la misma versión sin combinarlo con un argumento de punto de control ni con otras banderas de recuperación. Pasar `--review` junto con un punto de control posicional se rechaza para que una inspección no pueda ejecutar la recuperación accidentalmente.

`omnitron backend install <sealed-runtime>` copia una versión verificada en almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y cualquier activación inconclusa. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución utilizan `backend upgrade`, que confirma la selección tras alcanzar el estado de disponibilidad y conserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de gestión independiente para recuperación. Si una actualización previa dejó el lanzador en una versión anterior, ejecute `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza de forma atómica el lanzador bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza una activación inconclusa. Las llamadas habituales de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los arranques y las transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instale la versión candidata y luego ejecute su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta, así como el alcance de la migración. Puede ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación una vez que el backend y el propietario se han detenido. Un trabajador supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los trabajadores inscritos y las instalaciones sin un rol gestionado comprobado comparan ambos registros. Las migraciones de trabajadores modificadas requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece la compatibilidad con el propietario activo; utilice `backend upgrade --check` para tomar esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen de configuración y los intentos exactos de respaldo. Al aplicar, solo se pueden cancelar esos intentos propios mediante sus revisiones de diario. El candidato sigue validando el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente toma una admisión nueva en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y de `local-sync` conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o reanuda manteniendo el propietario de ejecución y los procesos de las aplicaciones. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo compartido de migración. Tras una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a una versión candidata corregida, comprobando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan exacto ya aplicado para actualizar o revertir entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos ajenas y las transiciones de esquema de nodos locales.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Comprueba el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; ni aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión habitual de infraestructura y puede rechazar la operación mientras otra siga sin resolverse.

Utilice la CLI de la versión candidata para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados del propietario antes de drenar o delegar; un propietario incompatible requiere una transición planificada del propietario. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend los informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar procesos de aplicaciones activos. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos y el arranque ordinario rechaza un recibo anómalo del mismo arranque. Conserve la evidencia del fallo y prepare un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios del sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporcione cada PID registrado previo al fallo de aplicación, trabajador y descendiente como una lista separada por comas, incluidos los procesos que no son de Node. El plan vincula los tiempos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo de salida anómala del propietario. Linux también registra los cgroups configurados; macOS registra el dominio launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando escribe únicamente registros privados de plan y sellado; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Tras el drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que las antiguas identidades del propietario hayan finalizado, que ambos servicios configurados estén detenidos, que los grupos de propiedad observados estén vacíos, que cada tiempo de vida registrado haya desaparecido y que los sockets de ejecución estén ausentes del kernel. Las observaciones desconocidas o incompletas, o los cambios en la configuración, el diario, la sesión de arranque o el plan, rechazan la recuperación. Solo se puede eliminar un socket de propietario cuya obsolescencia esté demostrada. El recibo original de salida anómala se archiva; nunca se modifica para simular un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no disponen de un aislamiento equivalente a cgroups: un proceso ya desvinculado y reasignado a otro padre que nunca se registró en esa cohorte no puede descubrirse de forma fiable. Incluya los descendientes registrados de forma independiente y audite el drenaje; no considere una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben tener éxito.

La barrera de arranque de macOS utiliza `kern.bootsessionuuid`, compartida con la inspección del tiempo de vida de los procesos. El texto histórico de `kern.boottime` puede desviarse mientras el mismo kernel sigue en ejecución; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio requiere una conciliación explícita incluso cuando su texto difiere. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en el texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo aptos para el arranque normal. Las identidades heredadas o malformadas de escritores de registros permanecen sin confirmar mientras su PID esté activo; los diagnósticos explican la incertidumbre y la recuperación solo continúa una vez establecida la terminación nativa.

Un propietario de reemplazo compatible consume el acuse de recibo una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node conserva el descriptor de archivo bloqueado después de que el auxiliar finaliza; la terminación del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro duradero de consumo también evita la repetición cuando falla la publicación final del acuse de recibo. Estos registros privados protegen frente a condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones frente a otro proceso con el mismo UID del sistema de archivos.

Un arranque fallido requiere un plan nuevo y nueva evidencia nativa. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometa una reversión incondicional a un binario antiguo tras otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulte [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación de artefactos nativos. `omnitron runtime update`
gestiona una transición revisada de la supervisión local, Console y los stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits ejecutables y la compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de stack, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica ese plan SHA-256 exacto una sola vez |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Si se proporciona un digest, también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni repetir una operación |
| `omnitron runtime update recover <digest>` | Libera la admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de proceso |
| `omnitron runtime update reserve <directory>` | Registra un espacio de trabajo de compilación temporal bajo el bloqueo de limpieza local antes de compilar |
| `omnitron runtime update discard <directory>` | Libera y elimina un espacio de trabajo de compilación temporal registrado cuando ya no es necesario |

Establezca `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progreso delimitados
por saltos de línea en stderr durante `omnitron --json runtime update`. Para un
ámbito de desarrollo sin cambios en un checkout limpio de Omnitron,
`pnpm exec xec update local-auto --status` inspecciona el recibo actual y
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` previsualiza o
aplica el siguiente commit calificado mediante `local-sync`.

Para consultar el progreso durante una actualización local, ejecute `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el recibo incluso cuando el daemon está caído o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta de ejecutable verificada, solicite `omnitron --json runtime update status <digest>`.

Ejecute Xec desde un checkout limpio de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise el alcance devuelto, las condiciones de preparación y las limitaciones de
recuperación antes de aplicarlo. `pnpm exec xec update local-sync --review <digest>`
realiza la transición y puede reiniciar las aplicaciones enumeradas. Inspeccione
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repita una operación incierta. Si el candidato ya está sirviendo el estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un
runtime verificado para el mismo commit y productor nativo de Node; un checkout
modificado requiere una nueva preparación. En el checkout de desarrollo, también
descubre la compilación de lanzamiento local completada para ese commit, plataforma,
arquitectura y versión de Node exactos. Los bytes se verifican localmente antes
de su uso, sin otra compilación, copia de archivo ni solicitud de CI. Un artefacto
seleccionado no válido falla la verificación en lugar de recurrir silenciosamente
a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba del sistema
de archivos local del proceso de su destino verificado. La reutilización comprueba
la identidad, los permisos, la propiedad y la hora de cambio de cada entrada sin
volver a leer el mismo contenido. Un archivo, enlace o manifiesto modificado invalida
esa prueba; restaurar los bytes anteriores no puede reactivarla. Un proceso nuevo
o una copia distinta se verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes de forma conjunta. La
instalación vacía en disco hasta 16 archivos regulares juntos y, posteriormente,
los directorios después de sus descendientes. Cada fase espera a su E/S admitida
antes de devolver un fallo, y la instalación se publica únicamente después de que
la verificación y la durabilidad tengan éxito. Estos límites reducen el trabajo en
serie sin cambiar la admisión de copias de seguridad, estado en vivo ni reversión.

En las compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage`
devuelve el recibo de instalación en cuanto se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso independiente recupera el
directorio de compilación temporal. Mantenga el mismo `OMNITRON_DEV_CACHE` al
inspeccionar la limpieza.

Ejecute `pnpm exec xec update local-cleanup --status` para ver cada espacio de
trabajo registrado, su último intento de eliminación y cualquier error. Después de
una interrupción, ejecute `pnpm exec xec update local-cleanup` para reanudar. El
worker comprueba la identidad del directorio y el bloqueo de compilación antes de
la eliminación. El runtime instalado y el recibo de actualización permanecen
disponibles durante toda la limpieza.

La preparación es de solo lectura respecto al trabajo en ejecución. Su plan nombra
los intentos exactos de copia de seguridad de propiedad local que la aplicación de
la actualización puede cancelar. Las restauraciones, los resultados desconocidos y
las operaciones sin propiedad local confirmada siguen bloqueando la admisión; nunca
se tratan como cancelaciones exitosas.

El estado de salud de la aplicación preparada sigue siendo el nivel mínimo de
aceptación hasta la verificación final. En `apply`, un estado de salud peor se
rechaza antes de la admisión o de cambios en los procesos; el plan revisado no se
reemplaza por una línea base más débil. La mejora por sí sola conserva el digest.
Otros cambios, incluidos la generación de la aplicación, la configuración, los roles
y la infraestructura, siguen requiriendo las comprobaciones existentes. Esto no hace
que una rotación de workers sea compatible con un plan anterior. Consulte
[los límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. La
comparación de su intención de reinicio excluye únicamente las marcas de tiempo
`loadedAt` del proyecto, por lo que recargar definiciones idénticas no invalida
un plan. La configuración, el orden de lanzamiento, el entorno, las selecciones de
lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa roles, aplicaciones, estado de salud, vigilancias de
fuentes, definiciones de lanzamiento retenidas, Console y contenedores nativos bajo
un único plazo de 15 minutos. Una observación de inicio o disponibilidad
explícitamente pendiente puede estabilizarse dentro de ese presupuesto. Una
intención modificada o propiedad ajena provoca un rechazo inmediato. Una lectura
perdida o una observación caducada registra `recovery-required` sin retirar
automáticamente a un candidato posiblemente saludable. Inspeccione el recibo y
concilie el estado de servicio completo, o solicite la recuperación; ninguna de
las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto caducado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID reportado. El mismo motivo aparece en
`receipt.error` cuando inspecciona la actualización sin conexión. Una observación
`console` puede identificar una publicación pendiente de Console. Una observación
`applications` puede nombrar la aplicación que espera una nueva generación de proceso.

La aplicación del digest revisado registra primero `draining`. En las compilaciones
que contienen `d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor
nginx mientras Console y las aplicaciones actuales siguen sirviendo. Su ID nativo,
puerto, configuración y compilación montada deben coincidir con el plan. El recibo
registra cuándo comenzó y finalizó la asignación en `consoleAllocation.target`.
Una vez que el antiguo Console libera su dirección, el controlador inicia ese mismo
contenedor y lee su sello de compilación sobre HTTP. Una respuesta perdida de
Docker se concilia con el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener
el servicio mientras su contenedor nginx original aún posee el nombre y el puerto
de Console. En ese caso, la actualización informa `The canonical Console belongs to another
allocation` y detiene el inicio de la aplicación. El mismo error puede bloquear la
recuperación en esta compilación. Inspeccione el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida por HTTP antes de programar una
recuperación asistida por el operador. Conserve el contenedor existente y su
configuración hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor mantiene el nombre
público después del apagado supervisado. Libera al predecesor revisado mediante su
ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor distinto en el nombre público bloquea la operación. Volver a comprobar
una asignación lista conserva el momento en que pasó a estar lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar
los intentos sin finalizar enumerados en el plan. Un intento que ya finalizó se
observa sin volver a ejecutarlo. A continuación, el controlador exige un certificado
de recuperación reciente y una intención de reinicio sin cambios antes de detener
cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa
modificada requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo
recibo de actualización nativo antes de restaurar las programaciones y admitir
efectos de copia de seguridad. Las programaciones guardadas se reanudan después de
persistir `accepted`, `rolled-back` o `aborted`, incluso si se perdió la respuesta
de la CLI. Mientras permanece retenida, un único observador con ámbito vuelve a
comprobar el recibo tras un segundo. Nunca borra reclamaciones de copia de seguridad
desconocidas ni reescribe las programaciones del operador. `omnitron backup schedules`
informa la pausa; su campo JSON `admission` incluye el digest/fase de la
actualización o un motivo `unconfirmed` si la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y
registra `aborted`; las aplicaciones continúan sin un reinicio de reversión. Un
acuse de liberación perdido deja `draining` en el recibo. La recuperación de esa
fase solo libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores
de recuperación.

El backend de reversión también debe admitir el arranque de stack revisado, a
menos que todos los stacks ya tengan exactamente la revisión de preservación de
infraestructura guardada. Instalar un nuevo candidato no añade esta capacidad al
runtime anterior. Para una instalación más antigua, compruebe primero una transición
solo del backend con `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, prepare `local-sync` de nuevo. El
paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión
del propietario. Consulte [traspaso de backend](./backend-handoff.md) para conocer
su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una
instantánea verificada del sistema de archivos (`RuntimeArtifact`). Una instantánea
modificada invalida la prueba; no es una autorización duradera para ejecutar ni activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Proyectos → Despliegues** y selecciona el stack de destino. Haz coincidir el ID de release y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Verifica el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida en privado. Usa `omnitron pipeline status <runId>` para consultar una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` utiliza la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado sobre esa copia privada. |
| Probar un retorno después de escrituras | `omnitron stack plan-recovery <project> <stack> <release>` genera una definición vinculada al release de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Verificar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este release. Revisa sus bloqueadores antes de detener cualquier cosa. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La reconciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarte si el destinatario ya actuó.

- Para un release seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release`, el digest de `--manifest` y el `--node-id` originales. Esto comprueba las aplicaciones en ejecución sin lanzar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` muestra una vista previa de las aplicaciones omitidas tras el fallo de un requisito previo. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando correspondiente para el administrador de Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica la evidencia del host y del reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador caído y su concesión (lease). Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo administrado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente
`omnitron.config.ts` en el directorio de trabajo actual o en cualquier
directorio superior.

| Opción                       | Efecto                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                 |
| `-p, --project <name>`       | Nombre inicial del proyecto (predeterminado: detección automática desde CWD) |
| `-f, --foreground`           | Ejecuta el daemon adjunto a la terminal o al supervisor |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker  |
| `--no-watch`                 | Desactiva la observación de archivos en todo el daemon |
| `--master`                   | Primera ejecución: configura como maestro en un clúster |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección opcional del maestro |
| `--webapp` / `--no-webapp`   | Activa o desactiva el inicio automático de la interfaz de consola |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y regresa sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon: detiene de forma ordenada cada proyecto, stack y
contenedor de infraestructura administrado que pertenezca a esta instalación independiente. Admite el parámetro global
`--json` y sale con un código distinto de cero si el apagado falla o no se puede contactar con el daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los trabajos activos y en cola,
y el soporte para la publicación en almacén compartido. Admite `--json` para puertas de CI o
pipelines.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, restringidos opcionalmente a un `[project]` registrado.
Admite `--json` para agentes o clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un único trabajo de compilación por ID, incluidas sus puertas, progreso y último error.
Pasa `--follow` para observar las transiciones de fase hasta que el trabajo se estabilice; admite
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por ID sin afectar los espacios ocupados por
otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para un stack local o remoto utilizando el
mismo método de solo lectura que el diálogo de despliegue de Console. Admite `--json` y
sale con un código distinto de cero en caso de rechazo.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación sobre el mismo propietario y los contenedores retenidos |
| `--prepared <digest>` | Vuelve a verificar una fuente de reemplazo preparada exacta |
| `--recovery-release <id>` | Revisa un release de retorno cualificado para escrituras sobre el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de cualificación nativa para el release de recuperación |
| `--recovery-probe <commit>` | Commit completo de Git de la sonda de recuperación de aplicación cualificada |
| `--first-write` | Inspecciona las aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. Un código de salida `0` significa que es accesible;
un código distinto de cero significa que el daemon está caído o inaccesible. Admite `--json`.

### `omnitron kill` {#omnitron-kill}

Fuerza la finalización del proceso del daemon local cuando `omnitron down` no responde. No
realiza un drenaje ordenado de las aplicaciones; inspecciona después los procesos en ejecución y los recibos del propietario.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente,
el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa
el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su
fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de aplicaciones tienen
responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes de propietario y backend sin detener procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión de propietario instalada por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par dedicado de systemd. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué reporta |

La preparación asigna por defecto ambos roles al runtime sellado seleccionado. `--owner-runtime`
selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable
nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Realiza la instalación
con el mismo hash de propietario, hash de backend seleccionado y alcance de servicio después del apagado
revisado. Repite `service install --prepare` mientras esté detenido para revisar diferentes
roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de
ejecución, alcance y servicios nativos; su entorno privado validado se conserva
de forma exacta, incluidos los secretos ausentes en el shell actual. Los registros guardados no válidos
rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de operación
en tiempo de ejecución y requiere procesos detenidos y servicios nativos inactivos; la mera ausencia de un PID no es suficiente. No detiene servicios, no elige un respaldo ni
actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend utilizan `backend upgrade` y conservan
el propietario actual.

| Plataforma | Alcance (`--scope user\|system`) | Qué se escribe |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (predeterminado para maestro) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |
| Linux | `system` (predeterminado para esclavo) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |

**Los reinicios solo ocurren ante fallos**, por lo que `up` y `down` conservan su significado
original. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un
fallo inesperado o un `SIGKILL` sale de forma anómala y se vuelve a iniciar
(`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure`
en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que bifurca `omnitron up`
—una única ruta de código del daemon con dos lanzadores— y ese punto de entrada
mantiene una protección de PID de instancia única, por lo que ambos nunca pueden
vincularse a la vez.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación desde el código fuente actualiza
sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquetes reparada se
vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC
informan éxito únicamente para las aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o
en curso antes de reintentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm del espacio de trabajo consumidor y el archivo de bloqueo de distribución |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de las aplicaciones locales observadas; `--reuse-only <digest>` reutiliza una compilación verificada sin volver a compilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido sobre la infraestructura revisada y continúa observando. Añade `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>]` | Verifica las importaciones y muestra el origen activo. Para un stack, compara las salidas de su SDK y las generaciones actuales del propietario con los recibos de actualización registrados. Admite el parámetro global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Comprueba si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omite `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento de SDK registrado frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y conserva el intento incierto anterior en el historial. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura o prepara una transición revisada de SDK de registro congelado con artefactos explícitos de reversión |
| `omnitron sdk vendored` | Restaura los archivos comprimidos del SDK confirmados en el repositorio y verifica la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes del SDK conservados y los enlaces de dependencias sin recompilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición conservada con propiedad de archivos verificada y aplicaciones
fuente detenidas. Con `--stack`, también comprueba el stack local indicado. Se
niega a sobrescribir ediciones no relacionadas o salidas cuya propiedad no se registró
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces;
no reinicia las aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status`
y el estado del stack revisado antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas de compilación de Turbo
actuales, el productor nativo de Node y los resúmenes de salida. Solo informa de una compilación actualizada
cuando coinciden con el punto de control de compilación guardado. Los orígenes o dependencias modificados, una
compilación incompleta o un punto de control anterior requieren `sdk dev` para recompilar; la inspección
nunca instala, compila ni reinicia aplicaciones.

La observación del SDK utiliza Xec Loader para supervisar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no compatibles o sin límites producen un error explícito. Se detectan los guardados atómicos, los cambios se fusionan y las ediciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no activan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa finalice.
Consulta [desarrollo local de SDK y despliegues de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un único repositorio con muchos stacks con nombre. Registra el repositorio
una vez; las configuraciones de subdirectorios aportan stacks a ese propietario. Consulta
[proyectos y stacks](./projects.md) para ver la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una vez |
| `omnitron project configuration list <project>` | Lista los orígenes de configuración en propiedad |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origen; el parámetro opcional `--registration` conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura un origen importado como un registro independiente sin reiniciar las aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite el parámetro global `--json` |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Anula el registro (no elimina archivos) |
| `omnitron project scan` | Escanea los arranques de las aplicaciones e informa sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores típicos:
`dev`, `staging`, `prod`). Los stacks delimitan los despliegues y la
infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crear un nuevo stack (`-t, --type local\|remote\|cluster`, por defecto `local`; `-a, --apps` nombres separados por comas o `all`, por defecto `all`) |
| `omnitron stack delete <project> <stack>` | Eliminar un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Estado por aplicación dentro del stack (y espera opcional de confirmación de despliegue remoto) |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluyendo su ID de operación y cualquier ID de versión |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Vista previa o confirmación de administrador de [observaciones de contenedores preservados](#revalidate-local). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Vista previa o confirmación de administrador de una [recarga local de Lua del gateway](#reload-local-gateway) en un stack local en ejecución desde el árbol de trabajo con contenedores preservados (`--revalidate` comprueba tras un reinicio de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise los cambios de la puerta de enlace local después de un arranque en frío sin iniciar las aplicaciones.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtener una versión faltante del almacén configurado, comprobar la admisión del destino y preparar archivos en un stack local o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Iniciar el stack. Una versión explícita se convierte en la selección local duradera. Los inicios posteriores la reutilizan. |
| `omnitron stack start <project> <stack> --working-tree` | Iniciar un stack local detenido desde su código fuente registrado y limpiar su selección de versión. Los stacks de solo versión rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanudar la versión retenida en los nodos tras una detención de clúster confirmada. Los resultados parciales y no confirmados salen con código distinto de cero. Inspecciona cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeccionar cada destino con `--dry-run`. El comportamiento por defecto detiene aplicaciones y contenedores, conservando los volúmenes. Añade `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y la propiedad. Usa el mismo modo y digest para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Mostrar detalles del entorno de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también deshabilita la reanudación
automática de aplicaciones y preserva la versión seleccionada. Un reinicio del backend o del propietario
no la vuelve a iniciar; usa un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no pueda
confirmar la retención bloquea la preparación en lugar de recibir un respaldo destructivo.
Consulta [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops).

### Tras un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación retenida y una aprobación existente de inicio preservado.

```bash
omnitron --json stack revalidate sample dev
```

Compara el proyecto, el stack, los IDs de contenedor y los cambios en la vista previa.
Inspecciona `data.launch` antes de decidir si confirmar.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pasa el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto inspecciona los
contenedores nuevamente. Un contenedor reemplazado o un cambio de propietario, configuración
o enlace de ingreso bloquea la confirmación. Ninguno de los pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una versión ni ejecuta migraciones.

### Recargar un módulo Lua de gateway local {#reload-local-gateway}

En un stack local de árbol de trabajo en ejecución, con propiedad independiente y con un contenedor
de gateway preservado, un administrador puede revisar y recargar un único archivo existente
`lua/*.lua` (modo `0644`) modificado entre dos commits de Git distintos de 40 caracteres
sin detener las aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde los objetos Git locales, verifica que HEAD, el índice
de Git y los archivos montados en vivo coincidan con `--to`, valida los cuatro montajes de gateway
de solo lectura (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga previamente confirmada
solo espera la reconciliación del monitor) junto con un `digest` SHA-256 de 64 caracteres.
Confirma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

La recarga prueba la configuración de OpenResty, registra un recibo de intención privado en
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envía una señal `HUP`,
espera a los workers de reemplazo bajo el mismo proceso maestro y renueva la aprobación
de inicio guardada solo cuando `launch` es `renew`. Si el acuse de recibo RPC se pierde
durante la confirmación, la CLI sale con código distinto de cero con `outcome: "unknown"` y no
reintenta automáticamente; inspecciona el stack y vuelve a previsualizar antes de realizar otra acción.

En una pila local desactivada, use `--retained-stop <uuid>` con el UUID de la parada vigente ya completada con `--keep-infrastructure`. Omita `--revalidate`. Verifique los identificadores y las horas de inicio de todos los contenedores conservados y los hashes de Lua. Para confirmar, añada `--review <digest>` con los mismos commits y UUID de parada. Las aplicaciones seguirán detenidas. El comprobante de la puerta de enlace no autoriza la migración del SDK ni de la base de datos.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una versión retenida, inspecciona el inicio preservado antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la detención revisada, usa el digest devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio preservado vuelve a comprobar la admisión de la versión y la evidencia de infraestructura nativa.
Omite el aprovisionamiento, la configuración, las migraciones, las subidas estáticas y el aprovisionamiento
de entorno; cualquier discrepancia rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta
instalada puede invalidar el digest anterior, requiriendo una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación. Un inicio
simple o un autoinicio no pueden reemplazarla silenciosamente por una reconciliación. La opción explícita
`--infrastructure reconcile` es una operación de aprovisionamiento, configuración y migración revisada
por separado. Consulta [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer el límite de responsabilidad.

Antes de un primer inicio o después de cambiar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. El JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` significa que las comprobaciones de requisitos previos pasaron, posiblemente con
creaciones/descargas planificadas; `1` significa que se encontraron bloqueadores; `2` significa que la evidencia está incompleta
o la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones de base de datos
ni el inicio de la aplicación. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de contenedores, cambios de especificación,
salud, disponibilidad de imágenes y volúmenes con nombre, montajes bind y conflictos de puertos del host.
Las comprobaciones remotas del host de destino permanecen explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración
cargada por el daemon; recárgala después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturar declaraciones portables de despliegue en la máquina de compilación calificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Leer la configuración pública del host y los digests de unidad para la versión y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestar una configuración privada instalada y autorizar una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalar las configuraciones de host revisadas utilizando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprobar las subdirecciones emitidas de la red principal de Monero frente a una cartera usando huellas con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisar la versión y el destinatario de un stack detenido. Pasar el digest devuelto a `--review` registra esa ubicación (confirma los lanzamientos con `stack confirm-start --journal-run <ids...>`). |

Una decisión de ubicación identifica el destino. Verifica la salud del entorno de ejecución y los datos de la aplicación después del lanzamiento. [Ciclo de vida de las versiones](./releases.md)

## Ciclo de vida de aplicaciones {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro, `omnitron watch suspend <app>` para pausarla mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro para futuros cambios.

Estos comandos aceptan un argumento `[app]`. Sin ninguna aplicación,
operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` emiten únicamente salida de texto y rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Iniciar una aplicación con nombre a través del daemon en ejecución. Un inicio global también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detener las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recargar una aplicación supervisada con nombre, un proceso hijo a la vez. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre de aplicación completo como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de una recarga de proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, `start` y `restart` aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede alcanzar el daemon, sale con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Confirma siempre el estado observado de la aplicación con `omnitron list --json` después de un mensaje de daemon no disponible o una conexión interrumpida en lugar de reintentar a ciegas. Usa `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste una
exclusión de aplicación en un stack habilitado. Un inicio de stack posterior o una recuperación de arranque
puede volver a iniciar esa aplicación. No uses un recibo de detención exitoso como una
promesa de que un puerto o identidad de carga de trabajo permanezca disponible para un reemplazo.
`stack stop` registra una intención duradera para **todo el stack**; no es un sustituto
para excluir una aplicación mientras sus hermanas permanecen activas. El
[contrato de propietario con alcance limitado](./backend-handoff.md#owner-compatibility) proporciona la
barrera de nivel inferior, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por cada proceso de la topología |
| `omnitron status` | Vista general de todo el daemon (aplicaciones, tiempo activo, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para su registro. |

Al cancelar la confirmación de sobrescritura con Ctrl+C se conserva la configuración existente y el comando finaliza con el estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para una nueva [plantilla inicial de proyecto](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía paso a paso de registro](./projects.md#bring-an-existing-project).

**Cómo leer las filas secundarias de `omnitron list`.** Cada fila con sangría representa una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan algo que un único número no puede reflejar.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios procesos y la fila imprime uno de sus PID, por lo que también muestra su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha desviado de lo que declara la topología, se muestra como `×1/2` en amarillo; `doctor` informa la misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada lleva la cuenta de los reinicios de esa fila. El supervisor mantiene un contador de reinicios por cada proceso hijo, y un pool no es un hijo del supervisor, así que para una fila de pool la respuesta honesta es que no se realiza seguimiento. Mostrar `0` haría que «nunca reiniciado» y «sin conteo» parecieran idénticos.

`UPTIME` es el tiempo activo del proceso cuyo PID imprime la fila, no el de la aplicación. Un proceso hijo que se reinició hace una hora dentro de una aplicación que lleva una semana activa mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que **System** en Console. Un nodo con nombre se consulta a través de la malla autenticada. La salida JSON incluye el destino, los tiempos de recolección, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, todas las aplicaciones reportadas en línea y ninguna infraestructura ni nodo faltante. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado en el transporte deja el resultado sin confirmar. Inspecciona el historial del stack y de los despliegues antes de repetir la solicitud.

## Monitoreo {#monitoring}

El modo residente utiliza servicios guardianes independientes para el propietario y para el backend. Consulta el [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros. Omite `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas en tiempo real |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra mediante expresión regular sobre el mensaje |
| `--file` | Lee desde archivos de registro (respaldo automático cuando el daemon está desconectado) |
| `--node <name-or-id>` | Lee registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Usa el identificador completo de la aplicación para diagnósticos en producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o un prefijo de ID único a través del registro y utiliza el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file` son mutuamente excluyentes. Omite `--node` para la máquina local. La salida JSON registra el origen y el nodo; un resultado vacío no demuestra que no se haya producido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel interactivo en terminal que muestra el estado en vivo por proceso, la CPU, la memoria RSS y los contadores de reinicios. Pulsa `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del daemon y de la aplicación a partir de los indicadores de `titan-health`. Omite `[app]` para obtener el resumen completo del daemon; admite `--json` y finaliza con un código distinto de cero cuando el estado general es degradado o no saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de la CPU actual, memoria, latencia, contadores RPC y confirmación del almacenamiento de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspecciona las esperas agregadas y los contadores de tablas utilizando el perfil local de PostgreSQL del plano de control |

### `omnitron telemetry reset` {#telemetry-reset}

Los administradores pueden borrar por separado las métricas y los registros operativos desde la CLI o la Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Con `--dry-run` (opción predeterminada), el administrador comprueba el tamaño del historial seleccionado. `--scope` admite `metrics`, `logs` o `both`. El borrado elimina de forma permanente ese historial de todas las aplicaciones en la base PostgreSQL del controlador, incluidas las copias sincronizadas. Se conservan los registros de auditoría, los archivos y las bases remotas. Después pueden aparecer entradas nuevas o en cola.

Confirme una sola vez con `--review <uuid>` en la misma sesión y con el mismo ámbito en un plazo de dos minutos. Si se pierde la respuesta, consulte el comprobante con `--receipt <uuid>` y el mismo ámbito. No repita el borrado.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud reportada por la aplicación, la disponibilidad declarada (readiness) y la disponibilidad HTTP/TCP. Un proceso activo o un HTTP 200 no pueden anular una comprobación fallida de la aplicación. Sin un nombre de aplicación, incluye cada aplicación local y la infraestructura declarada del stack.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto el modo legible por humanos como el modo JSON finalizan con estado 1 cuando cualquier comprobación está degradada o no saludable; la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea contenedores Docker locales y hosts SSH registrados mediante `OmnitronDiscovery.scanAll` para detectar procesos y contenedores gestionados por Omnitron que aún no están registrados en el registro. Resulta útil al adoptar una flota existente.

## Escalamiento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar. El recuento debe ser un entero positivo seguro. Un pool fijo acepta desde 1 hasta su `maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado). Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto cambia la membresía en tiempo de ejecución hasta el reinicio. No reescribe la configuración de la aplicación; al reiniciar se restaura el tamaño declarado y el escalamiento automático permanece activo. El resultado informa el recuento observado del pool seleccionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` devuelve la solicitud, la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota el tiempo de espera o su resultado es desconocido, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario más antiguo rechaza la solicitud sin modificar la aplicación. Actualizar únicamente el backend no añade esta capacidad a un propietario en ejecución.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una pasada sobre toda la instalación que informa los problemas junto con la evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del daemon, porque un daemon cuyo esquema ha desaparecido sigue respondiendo perfectamente a las RPC.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que proviene, por lo que esta tabla corresponde a la misma lista que utiliza la salida:

| Área | Qué analiza |
| ---- | ----------- |
| `daemon` | Si responde, con qué rapidez, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de Linux RAID o NVMe. [Inspecciona una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, su salud, sus puertos publicados y contenedores desvinculados del stack |
| `db` | Accesibilidad, las tablas que necesita el daemon, migraciones pendientes y si una tabla está inflada en lugar de simplemente ser grande |
| `build` | Fuentes más recientes que su salida de compilación, fuentes nunca compiladas y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si se está sirviendo la consola y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición dominante sin que un único mensaje destaque; líneas almacenadas dos veces; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede dispararse |
| `metrics` | Si llega alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible desde fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, para que un vacío nunca pase desapercibido |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que funciona como puerta de control en CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible deja fuera de servicio a cinco comprobaciones y un daemon que no responde deja fuera a siete. Sin esa sección, una omisión silenciosa y un resultado limpio se imprimirían de forma idéntica, pero orientan al operador en direcciones opuestas.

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

`ok` significa «no se encontró nada»; `complete` significa «se examinó todo». Una puerta de control que solo lea `ok` no puede distinguir una instalación saludable de una sin examinar.

Los hallazgos llevan un `id` estable: `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, entre otros. Una entrada en `skipped` indica el `id` bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo: el daemon se niega a arrancar frente a una configuración que no puede cargar, en lugar de iniciarse sin aplicaciones, por lo que este hallazgo es lo que te habría indicado un `omnitron up` fallido en el directorio de ese proyecto. La comprobación lee los archivos en lugar de consultar al daemon, porque un daemon que conserva una configuración cargada hace horas no puede saber si el archivo se ha editado desde entonces.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos detallados de una aplicación: servicios expuestos, desglose de memoria y solicitudes pendientes.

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

Los argumentos se analizan como JSON cuando parecen JSON; de lo contrario, como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras combinar los ajustes de proyecto, stack y anulaciones por aplicación) con los valores secretos ocultados por defecto. Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Muestra los valores secretos en texto claro (solo `admin`; llama a `OmnitronDaemon.revealEnv` y registra una entrada en la pista de auditoría) |

## Daemons remotos {#remote-daemons}

Utiliza las mismas [comprobaciones de rol y proceso](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Elimina el registro |
| `omnitron remote list` | Lista los remotos registrados |
| `omnitron remote status <alias>` | Inspecciona los roles en ejecución, las observaciones del propietario y los procesos de aplicación |

## Operaciones de flota {#fleet-operations}

Agregan datos de todos los nodos remotos (y del daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |

Para un sistema Linux registrado, siga [entrega y transición](./cluster.md#linux-system-delivery).
Para los activos de aplicación, consulte [preparación y publicación en gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, vigencia del lease, época y operaciones delimitadas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Liberar el lease actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la
configuración del daemon.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacenar un secreto mediante entrada oculta en terminal o stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Leer un secreto descifrado |
| `omnitron secret list` | Listar todas las claves (valores ocultos) |
| `omnitron secret delete <key>` | Eliminar un secreto |

El daemon almacena un sobre cifrado en su almacén de estado SQLite; el anterior
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un daemon en ejecución es propietario de
las escrituras en el almacén de secretos. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omita el valor para introducirlo sin eco en una terminal, o proporciónelo desde una fuente
segura por stdin. La entrada está limitada a 64 KiB; se elimina un LF o CRLF final.
Se rechazan la entrada vacía y las fuentes posicional/`--stdin` en conflicto. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los
argumentos de proceso pueden exponerlos. `secret get` imprime deliberadamente el valor; úselo
únicamente cuando esa salida sea intencionada.

Mantenga las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No coloque credenciales en archivos fuente,
paquetes de frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña del almacén, las copias de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través
del canal stdin SSH de Xec, en lugar de incrustar credenciales en los argumentos de comandos.
El lease de despliegue existente sigue delimitando esas operaciones. La configuración del nodo
se materializa en archivos privados (0600) para que las aplicaciones puedan reiniciarse con independencia
del controlador; un administrador de ese host puede leerla. La salida de la migración
usa el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspeccione su registro antes de decidir si ejecutarlas de nuevo.

## Despliegue {#deployment}

### Despliegue de proyecto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ejecuta o bien una canalización de despliegue de un solo paso registrada
(comprobada contra `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar un recibo de despliegue](./releases.md#deployment-target)) o bien un reemplazo
nativo revisado de release inmutable:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

También puede desplegar o revertir directamente una release compilada mediante
`omnitron stack start <project> <stack> --release <id>`. Volver a una release
anterior usa el mismo flujo de trabajo revisado con el ID anterior. Para un stack local,
consulte [Fijar un stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` y `omnitron rollback` son rechazos conservados: terminan con código
distinto de cero sin modificar aplicaciones porque su antigua ruta por aplicación no podía
ni instalar una versión solicitada ni restaurar un artefacto anterior. Las
mutaciones RPC correspondientes también se rechazan antes de cualquier cambio en la base de datos o en los procesos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin enviarlo ni iniciarlo. Para compilar una release
con commits fuente, manifiestos y compuertas de verificación, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de servicios ocultos de Tor para cada contenedor Tor en esta máquina,
o limita la consulta a un único `[project]` y `[stack]`. Admite la opción global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestructura {#infrastructure}

Administra contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisionar e iniciar todos los servicios de infraestructura |
| `omnitron infra down` | Eliminar los contenedores propiedad de la configuración independiente actual y conservar sus volúmenes. La opción heredada `--volumes` se rechaza. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeccionar este host o resolver un stack registrado y mostrar sus contenedores locales o las observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Ver los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abrir la shell de PostgreSQL del stack local o ejecutar SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abrir la shell de Redis del stack local o ejecutar un comando Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisar (`--dry-run`), ejecutar (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspeccionar (`--status`) migraciones a través del propietario registrado del stack (`OmnitronProject`). Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulte [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrear los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utilice el ciclo de vida de proyecto y stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo de ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y usan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización con Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validar sin conexión una definición JSON y su grafo de dependencias |
| `omnitron pipeline list` | Listar todos los pipelines |
| `omnitron pipeline show <id>` | Inspeccionar una definición y su revisión actual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crear una definición JSON o reemplazar su revisión aprobada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persistir una solicitud revisada estable sin ejecutarla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reclamar e iniciar una vez una solicitud preparada |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continuar un punto de control revisado sin repetir trabajo completado |
| `omnitron pipeline reconcile <runId>` | Inspeccionar los recibos de lanzamiento remotos sin despachar trabajo nuevo |
| `omnitron pipeline run <id> [--params-file <file>]` | Leer la revisión actual y enviarla para ejecución |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeccionar pasos, intentos, estado, salida conservada y verificación opcional del recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicitar la cancelación y esperar la finalización de la ejecución propia |

Todos los métodos RPC de pipeline requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulte [Automatización con Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos, o de cada base de datos de pila aprovisionada localmente si no se indica argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de los objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de una pila |
| `omnitron backup full` | Recorre las bases de datos de la pila, los buckets de MinIO declarados, las claves de Tor y el estado del demonio en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, pila, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, todas las bases de datos (`all`) o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configura una
[exclusión programada de base de datos](./configuration.md#scheduled-database-exclusions)
en el demonio propietario de su programación. `omnitron backup schedules` identifica las
bases de datos disponibles únicamente para copias de seguridad manuales. Su salida JSON incluye las
`scheduledDatabaseExclusions` cargadas y los `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Usa el proyecto y la pila explícitos para las copias de seguridad de recursos. La infraestructura retenida
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El demonio verifica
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

Una pasada `full` informa de cada destino de forma independiente, incluidos los inventarios de buckets
no declarados y los fallos. Cubre los recursos aprovisionados en el demonio receptor;
no contacta automáticamente con demonios remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados en la pila. La captura explícita de artefactos puede indicar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos se transmite a través de la canalización compartida de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en
los argumentos de los comandos del host. Una instantánea se publica solo después de la transferencia y la validación
del archivo. Los cambios de inventario durante la copia, los nombres de objetos no compatibles y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Detén los escritores (quiesce) cuando se requiera coherencia de la aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilia el destino antes de reanudar los escritores.

Los volcados de bases de datos usan un archivo de almacenamiento temporal privado y un único plazo límite para el proceso local,
la compresión, las escrituras de archivos y la publicación. El presupuesto de transferencia predeterminado para bases de datos es de
30 minutos por volcado o restauración. Configúralo en cada demonio, tal como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
indica el archivo y la incertidumbre. Inspecciona esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite
confirme de forma duradera la misma identidad y los metadatos. Un error de base de datos, un registro en conflicto o
un fallo al eliminar el archivo conservan el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un código de salida distinto de cero en la CLI.
Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen los datos de diagnóstico faltantes de un índice vacío y siguen
mostrando las pilas sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada fallida anteriormente
permanece como advertencia en una consulta de estado que por lo demás sea exitosa.

`omnitron backup schedules` informa del presupuesto efectivo de transferencia de bases de datos junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos personales de inicio de `psql` y se detienen ante el primer error
SQL. Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantén detenidos los escritores e
inspecciona el destino antes de decidir si restaurar de nuevo o recuperar de
otra forma.

El cierre de un cliente Docker local no demuestra que su comando dentro del contenedor se haya
detenido. La canalización informa de la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este demonio;
las transferencias S3 y los archivos de Tor tienen límites separados. Las anulaciones por base de datos y
la terminación verificada de exec dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operaciones
`OmnitronBackups` existente. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos separado para la CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista los intentos de copia de seguridad y restauración sin finalizar. Con un UUID completo
lee ese intento, incluido su historial terminal. La inspección es de solo lectura.
La cancelación y la reconciliación requieren un administrador y la revisión exacta
que se inspeccionó. Una revisión obsoleta falla sin obtener una más reciente ni
repetir la acción.

`reconcile` observa la misma ejecución; nunca repite un volcado ni una restauración.
`cancel` solicita al propietario que detenga ese intento y espera su confirmación acotada.
Una reconciliación exitosa puede devolver una copia de seguridad **fallida**: eso significa que se confirmó
su ejecución detenida, no que se haya creado un archivo. Un resultado sin finalizar o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo
completo en el error JSON. Un intento sin revisar conserva su reclamo de recurso. Ninguno de los dos comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos vencida lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lee su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución finalizó. Un recibo `unknown` significa que el plazo límite
transcurrió y la ejecución aún necesita reconciliación. El UUID de operación vincula el
recibo con el diagnóstico del demonio con la fase de transferencia y el recuento de bytes del archivo.
En compilaciones anteriores, consulta la pasada programada correspondiente o el error del demonio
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
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de almacenamiento temporal sin resolver
permanecen intactos. El ID de operación antiguo no puede volver a ejecutarse. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución antigua se ha detenido o está ausente.
El controlador rechaza la revisión mientras aún es propietario del intento o está preparando un
traspaso de entorno de ejecución. `backup operations` sigue mostrando los intentos desconocidos revisados.

Un código de salida cero confirma únicamente que la revisión se confirmó. Después de una respuesta
interrumpida, inspecciona el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la reconciliación conservan sus propias comprobaciones de resultado.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios gestionados se detengan mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia de proceso nativo, y un entorno de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepara
la ventana de mantenimiento y la reversión antes de usar esta vía; el comando normal en línea
no requiere ningún apagado en un controlador compatible.

Una vez registrada una revisión, la selección del entorno de ejecución, el reemplazo del backend y la recuperación
rechazan cualquier controlador que no pueda preservar su historial y su restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de la ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del demonio; no se ejecutan mientras el demonio está inactivo.
La captura activa, la restauración y la retención programada bloquean el traspaso del backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a armar las programaciones persistidas.

Omnitron 0.4.9 también protege con aislamiento (fencing) las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que el borrado de archivos grandes no detiene
las llamadas RPC ni los latidos (heartbeats). La restauración y la eliminación de un archivo se serializan; los archivos
independientes siguen siendo independientes. Una eliminación se confirma solo después de eliminar sus archivos y su
entrada de índice. En caso de fallo, inspecciona el ID informado antes de reintentar:
es posible que los archivos ya estén ausentes mientras el índice conserva una limpieza sin finalizar.
El listado nunca finaliza esa eliminación de forma implícita.

## Kubernetes {#kubernetes}

| Comando | Efecto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista los pods de Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala un despliegue |

## Nodos (máquinas de infraestructura) {#nodes-infrastructure-machines}

Registra máquinas físicas o virtuales para operaciones de flota y
despliegues remotos. A diferencia de `remote daemons`, los nodos son destinos SSH
que pueden o no ejecutar un daemon.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta los flags más abajo) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker registrado. Requiere un administrador. |

Usa `omnitron --json node list` para la automatización de flotas. Cada nodo incluye su ID completo, endpoints, runtime, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene ninguna observación. El mismo comando funciona con controladores anteriores.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de comprobación de nodos pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Esto clasifica
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que los tiempos de espera de SSH o las salidas mal formadas nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación con clave SSH, el registro de nodos conserva una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una elección explícita de credenciales. Las claves en línea existentes se mueven al almacén (vault) durante el inicio. Si el almacén no está disponible, se conserva la credencial original para su recuperación y el controlador informa la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras de origen
retenidas con PostgreSQL usando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la transacción
de almacenamiento duradero de Titan. El origen acepta la prueba solo después de esa confirmación (commit).

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` toma `1` por defecto y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye conteos, filas de origen sin resolver y un objeto `continuation`.
Reanuda sus valores `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Tras un acuse de recibo fallido, reintenta el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo anterior sin
entradas sin verificar responde como una operación nula (no-op). Para un nodo anterior con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta código SSH
de forma silenciosa. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obligatorio | Valor predeterminado |
| ---- | ----------- | -------------------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Solicitud oculta en terminal o lectura desde una tubería (pipe) |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, una terminal interactiva muestra una solicitud enmascarada: **Enter**
envía la contraseña o frase de paso de la clave, y **Ctrl+C** cancela sin modificar el nodo.
Una tubería se lee hasta EOF; se elimina un LF/CRLF final, mientras que los espacios se conservan.
La entrada está limitada a 64 KiB. Los secretos nunca son argumentos de línea de comandos.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

En `node update`, el secreto pertenece al método de autenticación registrado del nodo, a menos que
`--ssh-auth` lo cambie explícitamente. Por lo tanto, un nodo existente autenticado por clave recibe la frase de paso de una clave
sin necesidad de repetir `--ssh-auth key`.

## Webapp (interfaz de consola) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el daemon. El inicio utiliza
el socket de administrador local del daemon en servicio y sus puertos configurados y
política de publicación. El estado y la detención inspeccionan Docker de forma independiente, por lo que un backend
con fallos no impide detener su Console. Una actualización de runtime revisada y activa
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales de ciclo de vida utilizan bloqueos nativos de macOS/Linux.

Los cinco comandos admiten el flag global `--json`. La salida de compilación incluye `distPath` y
`durationMs`; la salida del subproceso del compilador se captura. El inicio informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; la detención informa `stopped` y
`autoStart`. Un valor `autoStart` nulo significa que no existía ninguna configuración guardada del daemon que
actualizar. La apertura espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició Console primero.

Los errores de ciclo de vida distinguen entre `outcome: "not-started"` (por ejemplo, el daemon
está ausente), `"unknown"` (la operación del contenedor falló y puede haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero un paso posterior,
como abrir el navegador del sistema, falló). Un resultado aplicado
no es una reversión (rollback). Inspecciona `omnitron --json webapp status` antes de reintentar.


## Base de conocimiento (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP por stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimiento |
| `omnitron kb status` | Estado de salud y estadísticas del índice de la base de conocimiento |
| `omnitron kb query <question>` | Prueba una consulta contra la base de conocimiento |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Éxito |
| `1`  | Fallo general (error de RPC, error de configuración, puerta fallida o bloqueador) |
| `2`  | Daemon inaccesible, `JSON_OUTPUT_UNSUPPORTED`, discrepancia de suma de comprobación en `migrate verify` o evidencia incompleta en `stack diagnose` / `release status` |
| `3`  | Fallo de autorización |
| `130` | Interrumpido por `Ctrl+C` (`SIGINT`) |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige a jq para cualquier
  comprobación automatizable mediante scripts.
- **`omnitron logs my-app -f --grep error`** — seguimiento acotado sobre un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — observa la cadena
  JSON entrecomillada para el argumento.
- **`omnitron status` before `up`** — comprobar qué se está ejecutando ya
  evita arranques dobles accidentales.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con estilos; no es estable.

## Publicaciones (releases) {#releases}

`omnitron release` compila y verifica artefactos a partir de commits de proyecto y de runtime.
Consulta [Releases y verificación](./releases.md) para ver los comandos de compilación, atestación,
transferencia de almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales del stack, la accesibilidad de los nodos
y los conteos de aplicaciones junto a sus últimos despliegues registrados.
`--json` transporta la misma evidencia. El código de salida `2` señala una respuesta incompleta,
incluida una identidad de release actual no informada; no debe interpretarse como
"nada desplegado". `release list` y `show` describen los artefactos del controlador
y el historial de auditoría, no una afirmación de que esos artefactos se estén ejecutando actualmente.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo lectura
de los archivos retenidos de cada stack, el arranque (bootstrap) y la compilación de framework informada.
No reinicia las aplicaciones ni cambia su evidencia de lanzamiento. El SHA-256 del archivo
y el conteo de bytes identifican cada release coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodos no disponibles permanecen visibles. JSON guarda estos
resultados en `installed`, separados de los recibos de lanzamiento verificados y del historial de auditoría.
Un arranque coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para visores (viewers) y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y almacena la contraseña generada en el vault; `--show` y `--census` la inspeccionan. `--remove` requiere el ID de la cuenta. El proyecto proporciona su modelo de roles e implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee el bloqueo de mantenimiento del gateway por defecto. `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones de Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y digests. Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la cualificación. `--stage` distribuye las compilaciones del catálogo coincidentes. `--apply` envía el plan después de que cada nodo se cualifique. `--wait` sigue la cualificación o activación. Usa `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización gestionada del backend revisada en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Comprueba un resultado incierto frente a la evidencia actual del nodo (usa `--superseded-by` al reconciliar frente a un commit sellado más reciente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retiene grupos de activos estáticos inmutables entre despliegues en un nodo remoto o localmente (`--local`). Consulta [Grupos de activos estáticos inmutables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flujo de trabajo de custodio por socket Unix local para la aprobación bilateral Ed25519 + X25519 de enlaces de infraestructura heredados. Consulta [Enlaces de infraestructura retenidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecciona las CLI de proveedores de Agent Studio instaladas localmente y la disponibilidad del adaptador. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta un adaptador de suscripción local a un espacio de trabajo de proyecto o sala de planificación. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto del vault sin imprimir su valor. `--bytes` acepta de 16 a 1024, por defecto 32; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves del vault sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC emparejada y un valor de autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Se rechazan las claves de configuración de credenciales. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines las dos opciones de cursor. `--limit` acepta de 1 a 500, por defecto 50. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un
censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas
y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la
política del proyecto antes de aplicar la limpieza.

Los recibos de planes de flota exponen el campo `backupOperations` de cada destino. La CLI y Console
muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados
siguen disponibles. Un intento finalizado no requiere cancelación; los intentos activos modificados o
nuevos requieren una nueva revisión. La reversión automática no conlleva permiso
para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere una
activación de paquete a partir de su recibo. Usa el recibo generado por la operación
correspondiente; la recuperación no es una nueva publicación ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a los stacks
de aplicaciones. Las operaciones basadas en manifiestos utilizan `expectedGeneration` para comprobaciones
de comparación e intercambio (compare-and-swap), de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente:

- `omnitron --json infra ingress configure <host.json>` — configuración inmutable única del proxy del host
- `omnitron --json infra ingress status` — lee las generaciones configuradas y observadas, `ownerRevisions` y `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — comprobación de admisión de solo lectura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparación inmutable + `nginx -t` real (`nativeConfigValidated: true`, devuelve `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicación atómica de enlace simbólico + confirmación de loopback (admite `preparedOwnerRevision` y `takeover` inicial heredado)
- `omnitron --json infra ingress remove <manifest.json>` — elimina un propietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — revierte un propietario usando `fromGeneration`, `expectedGeneration` y `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — revierte un traspaso de origen heredado inicial de secuencia 1 antes de que se una otro inquilino
- `omnitron --json infra ingress recover` — reconcilia un diario de publicación o traspaso interrumpido

Consulta [Ingress público propiedad del host](./infrastructure.md#host-owned-public-ingress) para ver los esquemas de manifiesto y los requisitos previos de traspaso.

Para una ventana de mantenimiento controlada, conserva los dominios, TLS y
puertos reservados del propietario y usa `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta.
Valida y aplica antes de cambiar sus servicios o montajes estáticos. HTTPS devuelve
`503`, `Retry-After: 60` y `Cache-Control: no-store`; los demás propietarios mantienen sus
rutas. Conserva la generación anterior y la revisión del propietario de mantenimiento para
`infra ingress restore`. Abre el tráfico solo después de que pasen las comprobaciones de disponibilidad privadas.
Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento
persiste entre reinicios del daemon hasta que haya una publicación o restauración explícita.

## Acceso a Console y SSH interactivo {#console-access-and-interactive-ssh}

`omnitron access` y `omnitron terminal` utilizan los mismos servicios y políticas que Console.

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

Consulta [Acceso a Console](./access.md) para la entrada de contraseñas, paginación de cuentas y cambios de rol atómicos. Consulta [Espacio de trabajo SSH](./terminal.md) para pines de host verificados de forma independiente, propiedad de sesiones y desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporciona `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o stdin |
| `omnitron access role` | Cambio de rol mediante comparación e intercambio y revocación de sesión |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en la huella digital de un host |
| `omnitron node ssh` | Shell interactiva a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este llamante |
| `omnitron terminal close` | Cierra una terminal propia |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones comprobadas utilizan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulta [Espacio de trabajo de archivos](./files.md) para ver indicadores, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado de stack incluye un campo `stopOperation` duradero con confirmación por nodo.
Una respuesta perdida no está confirmada, y la CLI sale con error hasta que cada nodo requerido
confirme la detención. Consulta [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops)
para ver reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada
  comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
